

"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  doc,
  DocumentData,
  QueryDocumentSnapshot,
  Timestamp,
  writeBatch,
  getDoc,
  serverTimestamp,
  addDoc,
  updateDoc,
  runTransaction,
  collectionGroup
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/shared/date-picker";
import { useToast } from "@/hooks/use-toast";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader2, PlusCircle, Trash2, Save, FileDown, Plus, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Icons } from "@/components/icons";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, parseCurrency } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";


const IVA_RATE = 0.19;

type Obra = {
  id: string;
  name: string;
  clientName: string;
  address?: string;
};

type BudgetItem = {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
  isParent: boolean;
  parentId: string | null;
  itemNumber: string;
};

type MasterPriceItem = {
    value: string; // name
    label: string; // name
    unit: string;
    unitPrice: number;
};

const naturalSort = (a: BudgetItem, b: BudgetItem) => {
    const aParts = a.itemNumber.split('.').map(Number);
    const bParts = b.itemNumber.split('.').map(Number);

    for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
        const aPart = aParts[i] || 0;
        const bPart = bParts[i] || 0;
        if (aPart !== bPart) {
            return aPart - bPart;
        }
    }
    return 0;
};


export default function NuevoPresupuestoPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [items, setItems] = React.useState<BudgetItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isMassUploadOpen, setIsMassUploadOpen] = React.useState(false);
  
  const [attn, setAttn] = React.useState("");
  const [oferta, setOferta] = React.useState("");
  const [direccion, setDireccion] = React.useState("");
  const [plazo, setPlazo] = React.useState("");
  const [condicion, setCondicion] = React.useState("");
  const [notas, setNotas] = React.useState("");


  const [name, setName] = React.useState("");
  const [correlative, setCorrelative] = React.useState(0);
  const [version, setVersion] = React.useState(1);
  const [status, setStatus] = React.useState<"Borrador" | "Presentado" | "Aprobado" | "Rechazado">("Borrador");
  const [budgetDate, setBudgetDate] = React.useState<Date | undefined>(new Date());
  
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user: userProfile, loading: authLoading } = useAuth();


  const editId = searchParams.get('id');
  const obraIdFromUrl = searchParams.get('obraId');
  const isSimpleEditMode = searchParams.get('edit') === 'true';

  const [masterPrices, setMasterPrices] = React.useState<MasterPriceItem[]>([]);

  const fetchObrasYPrecios = React.useCallback(async (orgIds: string[]) => {
      try {
        const obrasRef = collection(db, "obras");
        const qObras = query(obrasRef, where("orgId", "in", orgIds), orderBy("name"));
        
        const budgetItemsQuery = query(collectionGroup(db, 'items'));

        const [obrasSnap, budgetItemsSnapshot] = await Promise.all([
          getDocs(qObras),
          getDocs(budgetItemsQuery)
        ]);

        const obrasList = obrasSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Obra));
        setObras(obrasList);

        const prices = new Map<string, { unit: string; unitPrice: number; date: Timestamp }>();
        for (const itemDoc of budgetItemsSnapshot.docs) {
            const item = itemDoc.data() as BudgetItem;
            const budgetDocRef = itemDoc.ref.parent.parent;
            if (budgetDocRef && item.name && item.unitPrice > 0 && !item.isParent) {
                const budgetDoc = await getDoc(budgetDocRef);
                if (budgetDoc.exists()) {
                    const budgetData = budgetDoc.data();
                    const key = `${item.name.toLowerCase().trim()}#${item.unit.toLowerCase().trim()}`;
                    const existing = prices.get(key);
                    if (!existing || budgetData.createdAt.toMillis() > existing.date.toMillis()) {
                        prices.set(key, { 
                            unit: item.unit, 
                            unitPrice: item.unitPrice, 
                            date: budgetData.createdAt 
                        });
                    }
                }
            }
        }
        
        const masterPriceList = Array.from(prices.entries()).map(([key, value]) => {
            const [name] = key.split('#');
            const capitalizedName = name.charAt(0).toUpperCase() + name.slice(1);
            return { value: capitalizedName, label: capitalizedName, unit: value.unit, unitPrice: value.unitPrice };
        });

        setMasterPrices(masterPriceList);

        return { obrasList };

      } catch (error: any) {
        console.error("Error fetching data:", error);
        toast({
          title: "Error al cargar datos iniciales",
          description: error.message ?? "No se pudieron cargar obras y precios.",
          variant: "destructive",
        });
        return { obrasList: [] };
      }
    },
    [toast]
  );
  
  React.useEffect(() => {
    if (authLoading) return;

    if (!userProfile) {
      toast({
        title: "Sesión requerida",
        description: "Vuelve a iniciar sesión para crear un presupuesto.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    if (!userProfile.orgIds || userProfile.orgIds.length === 0) {
      toast({
        title: "Error de organización",
        description: "Tu usuario no tiene ninguna organización asignada en la base de datos. Pídele al administrador que te asigne una.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    const loadData = async () => {
        setLoading(true);
        const { obrasList } = await fetchObrasYPrecios(userProfile.orgIds!);
        
        if (editId) {
            const docRef = doc(db, "presupuestos", editId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data();
                setSelectedObraId(data.obraId);
                setName(data.name);
                setCorrelative(data.correlative);
                setStatus(data.status);
                setVersion(data.version || 1);
                setAttn(data.attn || '');
                setOferta(data.oferta || '');
                setDireccion(data.direccion || '');
                setPlazo(data.plazo || '');
                setCondicion(data.condicion || '');
                setNotas(data.notas || '');
                setBudgetDate(data.budgetDate?.toDate());
                setItems((await getDocs(query(collection(docRef, "items")))).docs.map(d => ({ id: d.id, ...d.data() } as BudgetItem)).sort(naturalSort));
            } else {
                toast({ title: "Error", description: "Presupuesto no encontrado.", variant: "destructive" });
            }
        } else if (obraIdFromUrl) {
            setSelectedObraId(obraIdFromUrl);
            const obra = obrasList.find(o => o.id === obraIdFromUrl);
            if (obra) {
                setAttn(obra.clientName);
                setOferta(obra.name);
                setDireccion(obra.address || '');
            }
            setPlazo("");
            setCondicion("");
        } else {
            if (items.length === 0) handleAddItem(true);
        }
        setLoading(false);
    }

    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, userProfile, editId, obraIdFromUrl]);
  
  const handleAddItem = (isParent = false, parentId: string | null = null) => {
    let newItemNumber = '1';
    if(isParent) {
        const parentItems = items.filter(i => i.isParent);
        newItemNumber = (parentItems.length + 1).toString();
    } else if (parentId) {
        const parentItem = items.find(i => i.id === parentId);
        if(parentItem){
            const childItems = items.filter(i => i.parentId === parentId);
            newItemNumber = `${parentItem.itemNumber}.${childItems.length + 1}`;
        }
    }

    const newItem: BudgetItem = {
      id: `new-${Date.now()}-${Math.random()}`,
      name: '',
      unit: '',
      quantity: 0,
      unitPrice: 0,
      total: 0,
      isParent,
      parentId,
      itemNumber: newItemNumber,
    };
    setItems(prevItems => [...prevItems, newItem].sort(naturalSort));
  };

  const handleItemChange = (index: number, field: keyof BudgetItem, value: any) => {
    const newItems = [...items];
    const currentItem = newItems[index];
    
    if (field === 'unitPrice') {
        (currentItem[field] as any) = parseCurrency(value);
    } else {
        (currentItem[field] as any) = value;
    }
    
    if (field === 'quantity' || field === 'unitPrice') {
        currentItem.total = currentItem.quantity * currentItem.unitPrice;
    }

    setItems(newItems);
  };
  
  const handleItemSelect = (index: number, value: string) => {
      const newItems = [...items];
      const currentItem = newItems[index];
      
      const selectedMasterItem = masterPrices.find(mp => mp.label.toLowerCase() === value.toLowerCase());

      currentItem.name = value;
      if (selectedMasterItem) {
          currentItem.unit = selectedMasterItem.unit;
          currentItem.unitPrice = selectedMasterItem.unitPrice;
          currentItem.total = currentItem.quantity * currentItem.unitPrice;
      }

      setItems(newItems);
  };

  const handleRemoveItem = (id: string) => {
    setItems(prevItems => {
        const itemToRemove = prevItems.find(i => i.id === id);
        if (itemToRemove && itemToRemove.isParent) {
            // Also remove children
            return prevItems.filter(i => i.id !== id && i.parentId !== id);
        }
        return prevItems.filter(i => i.id !== id);
    });
  }


  const handleSave = async (asNewVersion = false) => {
    if (!selectedObraId) {
        toast({ title: "Error", description: "Debe seleccionar una obra.", variant: "destructive" });
        return;
    }
    if (!name) {
        toast({ title: "Faltan datos", description: "Debe asignar un nombre al presupuesto.", variant: "destructive"});
        return;
    }
    
    setIsSaving(true);
    
    const totalAmount = items.reduce((sum, item) => sum + (item.total || 0), 0);
    const budgetData = {
        obraId: selectedObraId,
        name,
        totalAmount,
        status,
        version: asNewVersion ? version + 1 : version,
        attn,
        oferta,
        direccion,
        plazo,
        condicion,
        notas,
        budgetDate: budgetDate ? Timestamp.fromDate(budgetDate) : serverTimestamp(),
        updatedAt: serverTimestamp(),
        orgId: userProfile?.orgIds?.[0]
    };

    try {
        if (editId && !asNewVersion) { // Simple edit, update in place
            const batch = writeBatch(db);
            const budgetRef = doc(db, "presupuestos", editId);
            batch.update(budgetRef, budgetData);

            const itemsCollectionRef = collection(db, "presupuestos", editId, "items");
            const existingItemsSnapshot = await getDocs(itemsCollectionRef);
            const existingItemsMap = new Map(existingItemsSnapshot.docs.map(d => [d.id, d]));

            for(const item of items) {
                const { id, ...itemData } = item;
                if (id.startsWith('new-')) {
                    const newItemRef = doc(collection(db, "presupuestos", editId, "items"));
                    batch.set(newItemRef, itemData);
                } else {
                    const itemRef = doc(db, "presupuestos", editId, "items", id);
                    batch.update(itemRef, itemData);
                    existingItemsMap.delete(id);
                }
            }
            existingItemsMap.forEach(docToDelete => batch.delete(docToDelete.ref));
            await batch.commit();
            toast({ title: "Éxito", description: "Presupuesto actualizado correctamente." });
        } else { // New budget or new version
             await runTransaction(db, async (transaction) => {
                // Update obra amount only if the budget is approved or presented
                if (status === 'Aprobado' || status === 'Presentado') {
                    const obraRef = doc(db, "obras", selectedObraId);
                    transaction.update(obraRef, { amount: totalAmount * (1 + IVA_RATE) });
                }

                let newCorrelative = correlative;
                if (!editId || asNewVersion) {
                    const budgetsCol = collection(db, "presupuestos");
                    const q = query(budgetsCol, where("obraId", "==", selectedObraId));
                    const snapshot = await getDocs(q);
                    newCorrelative = snapshot.size + 1;
                }

                const newBudgetRef = doc(collection(db, "presupuestos"));
                transaction.set(newBudgetRef, { 
                    ...budgetData, 
                    correlative: newCorrelative,
                    createdAt: serverTimestamp() 
                });

                for (const item of items) {
                   const newItemRef = doc(collection(newBudgetRef, "items"));
                   const { id, ...itemData } = item;
                   transaction.set(newItemRef, itemData);
                }
            });

            if (asNewVersion) {
                 toast({ title: "Éxito", description: `Nueva versión ${budgetData.version} del presupuesto creada.` });
            } else {
                 toast({ title: "Éxito", description: "Presupuesto guardado y monto de obra actualizado." });
            }
        }
        
        router.push("/presupuestos");

    } catch (error) {
         console.error("Error saving budget:", error);
         toast({ title: "Error", description: `No se pudo guardar el presupuesto. ${error}`, variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  }

  const handleExportPDF = async () => {
    const doc = new jsPDF({
      orientation: 'p',
      unit: 'mm',
      format: 'a4'
    });

    const logoImg = new Image();
    logoImg.src = '/logoips.png'; // Make sure the logo is in the public folder
    
    logoImg.onload = () => {
        doc.addImage(logoImg, 'PNG', 15, 15, 30, 30);
        
        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.text("IPS Constructora", 50, 30);

        doc.setFontSize(10);
        autoTable(doc, {
            body: [
                [{content: `Versión: ${version}`, styles: {halign: 'center'}}],
                [{content: `Fecha: ${format(budgetDate || new Date(), 'dd-MM-yyyy')}`, styles: {halign: 'center'}}]
            ],
            startY: 15,
            tableWidth: 40,
            margin: { left: 155 },
            theme: 'grid'
        });
        
        autoTable(doc, {
             body: [[`Att: ${attn}`]],
             startY: 40,
             theme: 'grid'
        });

        autoTable(doc, {
            body: [
                ['OFERTA PRESUPUESTO DETALLADO', oferta],
                ['CLIENTE', selectedObra?.clientName || ''],
                ['DIRECCIÓN', direccion],
                ['PLAZO DE EJECUCIÓN', plazo],
                ['CONDICIÓN COMERCIAL', condicion]
            ],
            startY: (doc as any).lastAutoTable.finalY + 2,
            theme: 'grid',
            styles: {
                fontStyle: 'bold',
                cellPadding: 1.5,
            },
             columnStyles: {
                0: { fontStyle: 'bold' },
                1: { fontStyle: 'normal' }
            }
        });

        const tableBody = items.map(item => {
            if(item.isParent) {
                return [{ content: item.itemNumber, styles: {fontStyle: 'bold'}}, {content: item.name, colSpan: 5, styles: {fontStyle: 'bold', fillColor: '#E0E0E0'}}];
            }
            return [
                item.itemNumber,
                item.name,
                item.unit,
                item.quantity,
                `$${item.unitPrice.toLocaleString('es-CL')}`,
                `$${item.total.toLocaleString('es-CL')}`,
            ];
        });
        
        autoTable(doc, {
            head: [['ITEM', 'ACTIVIDAD', 'UNIDAD', 'CANTIDAD', 'P.U. $', 'P. TOTAL $']],
            body: tableBody,
            startY: (doc as any).lastAutoTable.finalY + 5,
            theme: 'grid',
            headStyles: { fillColor: '#333', textColor: '#FFF' },
            columnStyles: {
                0: {halign: 'center'},
                2: {halign: 'center'},
                3: {halign: 'right'},
                4: {halign: 'right'},
                5: {halign: 'right'}
            }
        });
        
        const totalsBody = [
            ['TOTALES NETO', `$${totals.subtotal.toLocaleString("es-CL")}`],
            ['IVA (19%)', `$${totals.iva.toLocaleString("es-CL")}`],
            ['TOTAL', `$${totals.totalGeneral.toLocaleString("es-CL")}`]
        ];

        autoTable(doc, {
            body: totalsBody,
            startY: (doc as any).lastAutoTable.finalY,
            tableWidth: 80,
            margin: { left: doc.internal.pageSize.getWidth() - 95 },
            theme: 'grid',
            styles: { fontStyle: 'bold' },
            columnStyles: { 1: { halign: 'right' }}
        });

        autoTable(doc, {
            body: [['Notas', notas]],
            startY: (doc as any).lastAutoTable.finalY + 5,
            theme: 'grid',
            styles: { cellPadding: 1.5 },
        });

        const finalY = (doc as any).lastAutoTable.finalY;
        doc.setFontSize(10);
        doc.text("SALUDOS CORDIALES", 15, finalY + 15);
        doc.text("Paulo Córdova", 15, finalY + 30);
        doc.text("Gerente General", 15, finalY + 35);
        doc.text("+56 9 41245316", 15, finalY + 40);
        doc.text("paulo@ipsconstruccion.cl", 15, finalY + 45);

        doc.save(`Presupuesto_${name.replace(/ /g, "_")}_V${version}.pdf`);
    };
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const text = e.target?.result as string;
        try {
            const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
            // Skip header if it exists
            const dataLines = lines[0].toLowerCase().includes('actividad') ? lines.slice(1) : lines;
            
            const newItems: BudgetItem[] = dataLines.map((line, index) => {
                const parts = line.split(',');
                const [activity, unit, quantity, unitPrice] = parts;

                const newItemNumber = (items.filter(i => !i.isParent).length + index + 1).toString();

                const parsedQuantity = parseFloat(quantity?.replace('.', '').replace(',', '.') || '0');
                const parsedUnitPrice = parseCurrency(unitPrice || '0');

                return {
                    id: `new-mass-${Date.now()}-${index}`,
                    name: activity || '',
                    unit: unit || '',
                    quantity: isNaN(parsedQuantity) ? 0 : parsedQuantity,
                    unitPrice: isNaN(parsedUnitPrice) ? 0 : parsedUnitPrice,
                    total: (isNaN(parsedQuantity) || isNaN(parsedUnitPrice)) ? 0 : parsedQuantity * parsedUnitPrice,
                    isParent: false,
                    parentId: null,
                    itemNumber: `1.${newItemNumber}`
                };
            }).filter(item => item.name); // Filter out empty lines

            if (newItems.length > 0) {
                 // Remove placeholder item if it's the only one
                const placeholderIndex = items.findIndex(i => i.isParent && i.name === '');
                if (items.length === 1 && placeholderIndex !== -1) {
                    setItems(newItems);
                } else {
                    setItems(prev => [...prev, ...newItems]);
                }
                toast({ title: "Éxito", description: `${newItems.length} partidas han sido cargadas.`});
                setIsMassUploadOpen(false);
            } else {
                 toast({ title: "Error", description: "No se pudieron encontrar partidas válidas en el archivo.", variant: "destructive" });
            }

        } catch (error) {
             toast({ title: "Error de Formato", description: "El archivo no tiene el formato CSV esperado (Actividad,Unidad,Cantidad,P.U.).", variant: "destructive" });
        }
    };
    reader.readAsText(file);
  }

  const totals = React.useMemo(() => {
    const subtotal = items.reduce((sum, item) => sum + (item.total || 0), 0);
    const iva = subtotal * IVA_RATE;
    const totalGeneral = subtotal + iva;
    return { subtotal, iva, totalGeneral };
  }, [items]);
  
  const selectedObra = React.useMemo(() => {
    return obras.find(o => o.id === selectedObraId);
  }, [selectedObraId, obras]);

  const masterUnits = React.useMemo(() => {
      const units = new Set(masterPrices.map(p => p.unit));
      return Array.from(units).map(unit => ({ value: unit, label: unit }));
  }, [masterPrices]);


  if (loading) {
      return (
          <div className="flex h-96 w-full items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin"/>
          </div>
      );
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
       <Card>
         <CardHeader className="flex flex-row justify-between items-start">
           <div>
            <CardTitle>{editId ? "Editar" : "Nuevo"} Presupuesto</CardTitle>
            <CardDescription>{editId ? `Editando Presupuesto N°${correlative.toString().padStart(4,'0')}` : 'Crea un nuevo presupuesto para una obra.'}</CardDescription>
           </div>
            <div className="flex gap-2">
                <Button variant="outline" onClick={() => router.push('/presupuestos')}>Cancelar</Button>
                 <Dialog open={isMassUploadOpen} onOpenChange={setIsMassUploadOpen}>
                    <DialogTrigger asChild>
                        <Button variant="secondary">
                            <Upload className="mr-2 h-4 w-4"/>
                            Carga Masiva de Items
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Carga Masiva desde CSV</DialogTitle>
                            <DialogDescription>
                                Selecciona un archivo CSV con las columnas: Actividad, Unidad, Cantidad, P.U. (sin encabezado).
                            </DialogDescription>
                        </DialogHeader>
                        <div className="py-4">
                            <Input type="file" accept=".csv" onChange={handleFileUpload} />
                            <p className="text-xs text-muted-foreground mt-2">
                                Ejemplo de una línea en el archivo: <br/>
                                <code className="bg-muted p-1 rounded">Instalación de faenas,un,1,500000</code>
                            </p>
                        </div>
                    </DialogContent>
                </Dialog>
                <Button onClick={handleExportPDF} variant="secondary">
                  <FileDown className="mr-2 h-4 w-4"/>
                  Exportar PDF
                </Button>
                {editId && isSimpleEditMode ? (
                  <Button onClick={() => handleSave(false)} disabled={isSaving}>
                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>}
                    Guardar Cambios
                  </Button>
                ) : (
                  <Button onClick={() => handleSave(!!editId)} disabled={isSaving}>
                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>}
                    {editId ? `Guardar como Nueva Versión (${version + 1})` : 'Guardar Presupuesto'}
                  </Button>
                )}

            </div>
         </CardHeader>
         <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                 <div className="space-y-2">
                    <Label>Nombre del Presupuesto</Label>
                    <Input value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Presupuesto Inicial, Adicional N°1..."/>
                 </div>
                 <div className="space-y-2">
                    <Label>Obra</Label>
                     <Select onValueChange={(value) => {
                        setSelectedObraId(value);
                        const obra = obras.find(o => o.id === value);
                        if (obra) {
                             setAttn(obra.clientName);
                             setOferta(obra.name);
                             setDireccion(obra.address || '');
                        }
                     }} value={selectedObraId} disabled={!!editId}>
                        <SelectTrigger>
                        <SelectValue placeholder="Seleccionar una obra" />
                        </SelectTrigger>
                        <SelectContent>
                        {obras.map((obra) => (
                            <SelectItem key={obra.id} value={obra.id}>
                            {obra.name}
                            </SelectItem>
                        ))}
                        </SelectContent>
                    </Select>
                 </div>
                 <div className="space-y-2">
                    <Label>Estado</Label>
                     <Select onValueChange={(value) => setStatus(value as any)} value={status}>
                        <SelectTrigger>
                        <SelectValue placeholder="Seleccionar estado" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="Borrador">Borrador</SelectItem>
                            <SelectItem value="Presentado">Presentado</SelectItem>
                            <SelectItem value="Aprobado">Aprobado</SelectItem>
                            <SelectItem value="Rechazado">Rechazado</SelectItem>
                        </SelectContent>
                    </Select>
                 </div>
                  <div className="space-y-2">
                    <Label>Fecha del Presupuesto</Label>
                    <DatePicker name="budgetDate" defaultDate={budgetDate} onSelect={setBudgetDate}/>
                 </div>
            </div>

            <div className="border rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4">Información del Presupuesto (para PDF)</h3>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div className="space-y-2">
                        <Label>Att:</Label>
                        <Input value={attn} onChange={e => setAttn(e.target.value)} />
                     </div>
                     <div className="space-y-2">
                        <Label>Oferta Presupuesto Detallado:</Label>
                        <Input value={oferta} onChange={e => setOferta(e.target.value)} />
                     </div>
                     <div className="space-y-2">
                        <Label>Dirección:</Label>
                        <Input value={direccion} onChange={e => setDireccion(e.target.value)} />
                     </div>
                     <div className="space-y-2">
                        <Label>Plazo de Ejecución:</Label>
                        <Input value={plazo} onChange={e => setPlazo(e.target.value)} placeholder="Ej: 30 días hábiles" />
                     </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label>Condición Comercial:</Label>
                        <Input value={condicion} onChange={e => setCondicion(e.target.value)} placeholder="Ej: 50% anticipo, 50% contra entrega" />
                     </div>
                 </div>
            </div>

            <div className="mt-6">
                <Table>
                  <TableHeader>
                      <TableRow>
                          <TableHead className="w-[8%]">ITEM</TableHead>
                          <TableHead className="w-[35%]">ACTIVIDAD</TableHead>
                          <TableHead className="w-[10%]">UNIDAD</TableHead>
                          <TableHead className="w-[10%]">CANTIDAD</TableHead>
                          <TableHead className="w-[15%]">P.U. $</TableHead>
                          <TableHead className="w-[15%]">P. TOTAL $</TableHead>
                          <TableHead className="w-[7%]"></TableHead>
                      </TableRow>
                  </TableHeader>
                  <TableBody>
                     {items.map((item, index) => (
                        <TableRow key={item.id}>
                            <TableCell className="font-bold p-1">{item.itemNumber}</TableCell>
                            <TableCell className={`p-0 ${item.isParent ? 'font-bold bg-muted/50' : ''}`}>
                                {item.isParent ? (
                                    <Input className="h-full w-full bg-transparent p-1 font-bold" value={item.name} onChange={e => handleItemChange(index, 'name', e.target.value)} placeholder="Título de la Actividad..."/>
                                ) : (
                                    <div className="flex items-center">
                                      <Select
                                          onValueChange={(value) => {
                                              if (value === '__otra__') {
                                                  handleItemChange(index, 'name', '');
                                              } else {
                                                  handleItemSelect(index, value);
                                              }
                                          }}
                                          value={masterPrices.some(mp => mp.label.toLowerCase() === item.name.toLowerCase()) ? item.name : '__otra__'}
                                      >
                                          <SelectTrigger className="rounded-none border-0 h-full">
                                              <SelectValue placeholder="Selecciona o crea una actividad..." />
                                          </SelectTrigger>
                                          <SelectContent>
                                              <SelectItem value="__otra__">Otra Actividad...</SelectItem>
                                              {masterPrices.map(option => (
                                                  <SelectItem key={option.value} value={option.label}>{option.label}</SelectItem>
                                              ))}
                                          </SelectContent>
                                      </Select>
                                      {(!masterPrices.some(mp => mp.label.toLowerCase() === item.name.toLowerCase()) || item.name === '') && (
                                          <Input 
                                              value={item.name} 
                                              onChange={e => handleItemChange(index, 'name', e.target.value)} 
                                              className="rounded-none border-0 h-full"
                                              placeholder="Escribe la nueva actividad"
                                          />
                                      )}
                                    </div>
                                )}
                            </TableCell>
                            <TableCell className="p-0">
                                <Input disabled={item.isParent} className="h-full w-full bg-transparent p-1 text-center" value={item.unit} onChange={e => handleItemChange(index, 'unit', e.target.value)}/>
                            </TableCell>
                            <TableCell className="p-0">
                                <Input disabled={item.isParent} type="number" step="any" className="h-full w-full bg-transparent p-1 text-right" value={item.quantity} onChange={e => handleItemChange(index, 'quantity', Number(e.target.value))}/>
                            </TableCell>
                             <TableCell className="p-0">
                                <Input 
                                    disabled={item.isParent} 
                                    type="text" 
                                    className="h-full w-full bg-transparent p-1 text-right" 
                                    value={formatCurrency(item.unitPrice)} 
                                    onChange={e => handleItemChange(index, 'unitPrice', e.target.value)}
                                />
                            </TableCell>
                            <TableCell className="font-bold p-1 text-right">
                                {!item.isParent && item.total > 0 ? `$${item.total.toLocaleString("es-CL")}`: ''}
                            </TableCell>
                             <TableCell className="p-1 text-right">
                                <div className="flex gap-1">
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleRemoveItem(item.id)}>
                                        <Trash2 className="h-3 w-3 text-destructive"/>
                                    </Button>
                                {item.isParent &&
                                    <Button variant="outline" size="icon" className="h-6 w-6" onClick={() => handleAddItem(false, item.id)}>
                                        <Plus className="h-3 w-3"/>
                                    </Button>
                                }
                                </div>
                            </TableCell>
                        </TableRow>
                     ))}
                  </TableBody>
                   <TableFooter>
                    <TableRow>
                        <TableCell colSpan={7}>
                            <Button variant="outline" onClick={() => handleAddItem(true)}>
                                <PlusCircle className="mr-2 h-4 w-4"/>
                                Agregar Título de Actividad
                            </Button>
                        </TableCell>
                    </TableRow>
                   </TableFooter>
                </Table>
            </div>
                
            <div className="flex justify-end mt-4">
                 <div className="w-full md:w-1/3">
                    <Table>
                        <TableBody>
                            <TableRow>
                                <TableCell className="font-medium">Subtotal Neto</TableCell>
                                <TableCell className="text-right font-bold">${totals.subtotal.toLocaleString("es-CL")}</TableCell>
                            </TableRow>
                             <TableRow>
                                <TableCell className="font-medium">IVA (19%)</TableCell>
                                <TableCell className="text-right font-bold">${totals.iva.toLocaleString("es-CL")}</TableCell>
                            </TableRow>
                            <TableRow className="bg-muted/80">
                                <TableCell className="font-bold text-base">TOTAL</TableCell>
                                <TableCell className="text-right font-bold text-base">${totals.totalGeneral.toLocaleString("es-CL")}</TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                 </div>
            </div>

            <div className="mt-4">
                <Label className="font-semibold">Notas</Label>
                <Textarea 
                    className="w-full text-sm mt-2"
                    value={notas}
                    onChange={e => setNotas(e.target.value)}
                    rows={5}
                    placeholder="Ej: Valores no incluyen obras adicionales. Precios válidos por 30 días..."
                />
            </div>
         </CardContent>
       </Card>
    </div>
  );
}
