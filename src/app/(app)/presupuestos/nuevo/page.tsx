

"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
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
import { useToast } from "@/hooks/use-toast";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader2, PlusCircle, Trash2, Save, FileDown, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Icons } from "@/components/icons";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/shared/combobox";


const IVA_RATE = 0.19;

type Obra = {
  id: string;
  name: string;
  clientName: string;
  // It's better to add the address to the Obra model, but for now we'll keep it separate
  // to avoid more migrations/changes in other files.
  // address: string; 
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


export default function NuevoPresupuestoPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [items, setItems] = React.useState<BudgetItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  
  const [attn, setAttn] = React.useState("");
  const [oferta, setOferta] = React.useState("");
  const [direccion, setDireccion] = React.useState("");
  const [plazo, setPlazo] = React.useState("");
  const [condicion, setCondicion] = React.useState("");
  const [notas, setNotas] = React.useState("1.- Considera 1 Excavadora, 1 Retroexcavadora, 3 Camiones.\n2.- No incluye cierres provisorios.\n3.- No incluye instalación de faenas.\n4.- No incluye remoción en roca ni agotamiento.\n5.- Considera plataforma IPS central, para seguimiento en tiempo real de la obra.");


  const [name, setName] = React.useState("");
  const [correlative, setCorrelative] = React.useState(0);
  const [version, setVersion] = React.useState(1);
  const [status, setStatus] = React.useState<"Borrador" | "Presentado" | "Aprobado" | "Rechazado">("Borrador");
  
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pdfRef = React.useRef<HTMLDivElement>(null);


  const editId = searchParams.get('id');

  const [masterPrices, setMasterPrices] = React.useState<MasterPriceItem[]>([]);

  React.useEffect(() => {
    const fetchMasterPrices = async () => {
        const budgetItemsQuery = query(collectionGroup(db, 'items'), orderBy('name'));
        const budgetItemsSnapshot = await getDocs(budgetItemsQuery);
        
        const prices = new Map<string, { unit: string, unitPrice: number, date: Timestamp }>();

        for (const itemDoc of budgetItemsSnapshot.docs) {
             const item = itemDoc.data() as {name: string, unit: string, unitPrice: number, quantity: number};
             const budgetDocRef = itemDoc.ref.parent.parent;
             if (budgetDocRef) {
                 const budgetDocSnap = await getDoc(budgetDocRef);
                 const budgetData = budgetDocSnap.data();

                 if (item.name && item.unitPrice > 0 && budgetData && budgetData.createdAt) {
                     const key = `${item.name.toLowerCase()}#${item.unit.toLowerCase()}`;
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
            return {
                value: name,
                label: name.charAt(0).toUpperCase() + name.slice(1),
                unit: value.unit,
                unitPrice: value.unitPrice
            };
        });

        setMasterPrices(masterPriceList);
    };
    fetchMasterPrices();
  }, []);

  React.useEffect(() => {
    const fetchInitialData = async () => {
        setLoading(true);
        const obrasCol = collection(db, "obras");
        const q = query(obrasCol, orderBy("name"));
        const obrasSnapshot = await getDocs(q);
        const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Obra[];
        setObras(obrasList);

        const obraIdFromUrl = searchParams.get('obraId');

        if (editId) {
            const docRef = doc(db, "budgets", editId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data();
                setSelectedObraId(data.obraId);
                setName(data.name);
                setCorrelative(data.correlative);
                setStatus(data.status);
                setVersion(data.version || 1);
                setAttn(data.attn || "");
                setOferta(data.oferta || "");
                setDireccion(data.direccion || "");
                setPlazo(data.plazo || "");
                setCondicion(data.condicion || "");
                setNotas(data.notas || "");

                const itemsQuery = query(collection(db, "budgets", editId, "items"), orderBy("itemNumber"));
                const itemsSnapshot = await getDocs(itemsQuery);
                const itemsList = itemsSnapshot.docs.map(
                    d => ({ id: d.id, ...d.data()}) as BudgetItem
                );
                setItems(itemsList);

            } else {
                toast({ title: "Error", description: "No se encontró el presupuesto a editar.", variant: "destructive"});
            }
        } else if (obraIdFromUrl) {
            setSelectedObraId(obraIdFromUrl);
            const obra = obrasList.find(o => o.id === obraIdFromUrl);
            if (obra) {
                 setDireccion(obra.clientName); // Placeholder, assuming client name is the address
            }
            handleAddItem(true); // Add initial parent item
        } else {
             handleAddItem(true); // Add initial parent item
        }
        setLoading(false);
    };
    fetchInitialData();
  }, [editId, toast, searchParams]);
  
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
    setItems(prevItems => [...prevItems, newItem]);
  };

  const handleItemChange = (index: number, field: keyof BudgetItem, value: any) => {
    const newItems = [...items];
    const currentItem = newItems[index];
    
    (currentItem[field] as any) = value;
    
    if (field === 'quantity' || field === 'unitPrice') {
        currentItem.total = currentItem.quantity * currentItem.unitPrice;
    }

    setItems(newItems);
  };
  
  const handleItemSelect = (index: number, value: string) => {
      const newItems = [...items];
      const currentItem = newItems[index];
      
      const selectedMasterItem = masterPrices.find(mp => mp.value === value);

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


  const handleSave = async () => {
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
        version,
        attn,
        oferta,
        direccion,
        plazo,
        condicion,
        notas,
        updatedAt: serverTimestamp(),
    };

    try {
        if (editId) {
            const batch = writeBatch(db);
            
            // 1. Update Obra amount
            const obraRef = doc(db, "obras", selectedObraId);
            batch.update(obraRef, { amount: totalAmount });
            
            // 2. Update Budget and its items
            const budgetRef = doc(db, "budgets", editId);
            batch.update(budgetRef, { ...budgetData, version: version + 1 });

            // Sync items
            const itemsCollectionRef = collection(db, "budgets", editId, "items");
            const existingItemsSnapshot = await getDocs(itemsCollectionRef);
            const existingItemsMap = new Map(existingItemsSnapshot.docs.map(d => [d.id, d]));

            for(const item of items) {
                if (item.id.startsWith('new-')) {
                    const newItemRef = doc(collection(db, "budgets", editId, "items"));
                    batch.set(newItemRef, { ...item, id: undefined });
                } else {
                    const itemRef = doc(db, "budgets", editId, "items", item.id);
                    batch.update(itemRef, item);
                    existingItemsMap.delete(item.id);
                }
            }
            // Delete removed items
            existingItemsMap.forEach(docToDelete => {
                batch.delete(docToDelete.ref);
            });

            await batch.commit();

        } else {
            // New budget
            const budgetsCol = collection(db, "budgets");
            const q = query(budgetsCol, where("obraId", "==", selectedObraId));
            const snapshot = await getDocs(q);
            const newCorrelative = snapshot.size + 1;

            await runTransaction(db, async (transaction) => {
                const obraRef = doc(db, "obras", selectedObraId);
                transaction.update(obraRef, { amount: totalAmount });

                const newBudgetRef = doc(budgetsCol);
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
        }

        toast({ title: "Éxito", description: "Presupuesto guardado y monto de obra actualizado." });
        router.push("/presupuestos");

    } catch (error) {
         console.error("Error saving budget:", error);
         toast({ title: "Error", description: `No se pudo guardar el presupuesto. ${error}`, variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  }

  const handleExportPDF = async () => {
    const input = pdfRef.current;
    if (!input) return;

    try {
        const canvas = await html2canvas(input, {
            scale: 2,
            useCORS: true,
        });
        
        const imgData = canvas.toDataURL("image/png");
        const pdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4",
        });
        
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        
        const imgProps = pdf.getImageProperties(imgData);
        const imgWidth = imgProps.width;
        const imgHeight = imgProps.height;

        const ratio = imgWidth / imgHeight;
        let newImgWidth = pdfWidth;
        let newImgHeight = newImgWidth / ratio;
        
        let heightLeft = newImgHeight;
        let position = 0;

        pdf.addImage(imgData, 'PNG', 0, position, newImgWidth, newImgHeight);
        heightLeft -= pdfHeight;

        while (heightLeft > 0) {
            position = heightLeft - newImgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, newImgWidth, newImgHeight);
            heightLeft -= pdfHeight;
        }

        pdf.save(`Presupuesto_${name.replace(/ /g, "_")}_V${version}.pdf`);

    } catch (error) {
        console.error("Error generating PDF", error);
        toast({ title: "Error", description: "No se pudo generar el PDF.", variant: "destructive" });
    }
  };

  const totals = React.useMemo(() => {
    const subtotal = items.reduce((sum, item) => sum + (item.total || 0), 0);
    const iva = subtotal * IVA_RATE;
    const totalGeneral = subtotal + iva;
    return { subtotal, iva, totalGeneral };
  }, [items]);
  
  const selectedObra = React.useMemo(() => {
    return obras.find(o => o.id === selectedObraId);
  }, [selectedObraId, obras]);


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
                <Button onClick={handleExportPDF} variant="secondary">
                  <FileDown className="mr-2 h-4 w-4"/>
                  Exportar PDF
                </Button>
                <Button onClick={handleSave} disabled={isSaving}>
                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>}
                    {editId ? `Guardar Versión ${version + 1}` : 'Guardar Presupuesto'}
                </Button>
            </div>
         </CardHeader>
         <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="space-y-2">
                    <Label>Obra</Label>
                     <Select onValueChange={(value) => {
                        setSelectedObraId(value);
                        const obra = obras.find(o => o.id === value);
                        if (obra) {
                             setDireccion(obra.clientName); // Placeholder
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
                    <Label>Nombre del Presupuesto</Label>
                    <Input value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Presupuesto Inicial, Adicional N°1..."/>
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
            </div>

            <div ref={pdfRef} className="p-8 bg-white text-black text-xs">
                <header className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                        <Icons.logo width={192} height={192} />
                        <h1 className="text-xl font-bold text-primary">IPS Constructora</h1>
                    </div>
                     <table className="w-1/4 border-collapse text-xs">
                        <tbody>
                           <tr className="border">
                             <td className="border px-2 py-1 font-bold">Versión</td>
                             <td className="border px-2 py-1 text-center">{version}</td>
                           </tr>
                           <tr className="border">
                             <td className="border px-2 py-1 font-bold">Fecha</td>
                             <td className="border px-2 py-1 text-center">{format(new Date(), 'dd-MM-yyyy')}</td>
                           </tr>
                        </tbody>
                     </table>
                </header>
                <div className="border border-black p-2 mb-4">
                    <p>Att: <Input className="inline-block w-auto h-6 p-1 border-b border-gray-400 focus:border-b-2" value={attn} onChange={e => setAttn(e.target.value)} placeholder="MARCO LEIVA"/></p>
                </div>

                <table className="w-full border-collapse border border-black mb-4 text-xs">
                    <tbody>
                        <tr>
                            <td className="border border-black p-1 font-bold w-1/4">OFERTA PRESUPUESTO DETALLADO</td>
                            <td className="border border-black p-1"><Input className="w-full h-6 p-1" value={oferta} onChange={e => setOferta(e.target.value)} placeholder="MOVIMIENTO DE TIERRA / ASFALTO" /></td>
                        </tr>
                        <tr>
                            <td className="border border-black p-1 font-bold">CLIENTE</td>
                            <td className="border border-black p-1">
                                <Input className="w-full h-6 p-1" value={selectedObra?.clientName || ''} disabled placeholder="Seleccione una obra para ver el cliente"/>
                            </td>
                        </tr>
                        <tr>
                            <td className="border border-black p-1 font-bold">DIRECCIÓN</td>
                            <td className="border border-black p-1"><Input className="w-full h-6 p-1" value={direccion} onChange={e => setDireccion(e.target.value)} placeholder="MANQUEHUE ORIENTE 2481, LO BARNECHEA"/></td>
                        </tr>
                        <tr>
                            <td className="border border-black p-1 font-bold">PLAZO DE EJECUCIÓN</td>
                            <td className="border border-black p-1"><Input className="w-full h-6 p-1" value={plazo} onChange={e => setPlazo(e.target.value)} placeholder="15 Días, a coordinar según la interrupción de accesos."/></td>
                        </tr>
                        <tr>
                            <td className="border border-black p-1 font-bold">CONDICIÓN COMERCIAL</td>
                            <td className="border border-black p-1"><Input className="w-full h-6 p-1" value={condicion} onChange={e => setCondicion(e.target.value)} placeholder="POR ACORDAR"/></td>
                        </tr>
                    </tbody>
                </table>
                
                <Table className="border border-black text-xs">
                  <TableHeader className="bg-gray-800 text-white">
                      <TableRow>
                          <TableHead className="border border-black text-white w-16 text-center">ITEM</TableHead>
                          <TableHead className="border border-black text-white w-2/5">ACTIVIDAD</TableHead>
                          <TableHead className="border border-black text-white text-center">UNIDAD</TableHead>
                          <TableHead className="border border-black text-white text-center">CANTIDAD</TableHead>
                          <TableHead className="border border-black text-white text-right">P.U. $</TableHead>
                          <TableHead className="border border-black text-white text-right">P. TOTAL $</TableHead>
                          <TableHead className="border-r border-black"></TableHead>
                      </TableRow>
                  </TableHeader>
                  <TableBody>
                     {items.map((item, index) => (
                        <TableRow key={item.id}>
                            <TableCell className="border border-black font-bold p-1 text-center">{item.itemNumber}</TableCell>
                            <TableCell className={`border border-black p-0 ${item.isParent ? 'font-bold bg-gray-200' : ''}`}>
                                {item.isParent ? (
                                    <Input className="h-full w-full bg-transparent p-1 font-bold" value={item.name} onChange={e => handleItemChange(index, 'name', e.target.value)} placeholder="Título de la Actividad..."/>
                                ) : (
                                    <Combobox
                                        options={masterPrices}
                                        value={item.name}
                                        onChange={(value) => handleItemSelect(index, value)}
                                        placeholder="Selecciona o crea una actividad..."
                                        className="bg-transparent h-full"
                                    />
                                )}
                            </TableCell>
                            <TableCell className="border border-black p-0">
                                <Input disabled={item.isParent} className="h-full w-full bg-transparent p-1 text-center" value={item.unit} onChange={e => handleItemChange(index, 'unit', e.target.value)}/>
                            </TableCell>
                            <TableCell className="border border-black p-0">
                                <Input disabled={item.isParent} type="number" className="h-full w-full bg-transparent p-1 text-right" value={item.quantity} onChange={e => handleItemChange(index, 'quantity', Number(e.target.value))}/>
                            </TableCell>
                             <TableCell className="border border-black p-0">
                                <Input disabled={item.isParent} type="number" className="h-full w-full bg-transparent p-1 text-right" value={item.unitPrice} onChange={e => handleItemChange(index, 'unitPrice', Number(e.target.value))}/>
                            </TableCell>
                            <TableCell className="border border-black font-bold p-1 text-right">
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
                
                <div className="flex justify-end mt-4">
                     <table className="w-1/3 border-collapse text-xs">
                        <tbody>
                           <tr className="border border-black">
                             <td className="border-r border-black p-1 font-bold">TOTALES NETO</td>
                             <td className="p-1 text-right font-bold">${totals.subtotal.toLocaleString("es-CL")}</td>
                           </tr>
                           <tr className="border border-black">
                             <td className="border-r border-black p-1 font-bold">IVA</td>
                             <td className="p-1 text-right font-bold">${totals.iva.toLocaleString("es-CL")}</td>
                           </tr>
                             <tr className="border border-black">
                             <td className="border-r border-black p-1 font-bold">TOTAL</td>
                             <td className="p-1 text-right font-bold">${totals.totalGeneral.toLocaleString("es-CL")}</td>
                           </tr>
                        </tbody>
                     </table>
                </div>

                <div className="mt-4 border border-black p-2">
                    <Label className="font-bold text-black">Notas</Label>
                    <Textarea 
                        className="w-full text-xs bg-transparent border-none p-1 focus-visible:ring-0"
                        value={notas}
                        onChange={e => setNotas(e.target.value)}
                        rows={5}
                    />
                </div>

                <div className="mt-20">
                    <p className="font-bold">SALUDOS CORDIALES</p>
                    <div className="mt-16 border-t border-black w-64 pt-2">
                        <p>Paulo Córdova</p>
                        <p>Gerente General</p>
                        <p>+56 9 41245316</p>
                        <p>paulo@ipsconstruccion.cl</p>
                    </div>
                </div>

            </div>
         </CardContent>
       </Card>
    </div>
  );
}
