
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
import { Loader2, PlusCircle, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";

const IVA_RATE = 0.19;

type Obra = {
  id: string;
  name: string;
}

type BudgetItem = {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export default function NuevoPresupuestoPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [items, setItems] = React.useState<BudgetItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [name, setName] = React.useState("");
  const [correlative, setCorrelative] = React.useState(0);
  const [status, setStatus] = React.useState<"Borrador" | "Presentado" | "Aprobado" | "Rechazado">("Borrador");
  
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();

  const editId = searchParams.get('id');

  const [masterPrices, setMasterPrices] = React.useState<Map<string, number>>(new Map());

  React.useEffect(() => {
    const fetchMasterPrices = async () => {
        const budgetItemsQuery = query(collectionGroup(db, 'items'));
        const budgetItemsSnapshot = await getDocs(budgetItemsQuery);
        const prices = new Map<string, number>();

        for (const itemDoc of budgetItemsSnapshot.docs) {
             const item = itemDoc.data() as {name: string, unitPrice: number};
             if (item.name && item.unitPrice > 0) {
                 prices.set(item.name.toLowerCase(), item.unitPrice);
             }
        }
        setMasterPrices(prices);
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

        if (editId) {
            const docRef = doc(db, "budgets", editId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data();
                setSelectedObraId(data.obraId);
                setName(data.name);
                setCorrelative(data.correlative);
                setStatus(data.status);
                
                const itemsQuery = query(collection(db, "budgets", editId, "items"), orderBy("name"));
                const itemsSnapshot = await getDocs(itemsQuery);
                const itemsList = itemsSnapshot.docs.map(
                    d => ({ id: d.id, ...d.data()}) as BudgetItem
                );
                setItems(itemsList);

            } else {
                toast({ title: "Error", description: "No se encontró el presupuesto a editar.", variant: "destructive"});
            }
        }
        setLoading(false);
    };
    fetchInitialData();
  }, [editId, toast]);
  
  const handleAddItem = () => {
    setItems([...items, { id: `new-${Date.now()}`, name: '', unit: '', quantity: 1, unitPrice: 0, total: 0 }]);
  };

  const handleItemChange = (index: number, field: keyof BudgetItem, value: string | number) => {
    const newItems = [...items];
    const currentItem = newItems[index];
    
    (currentItem[field] as any) = value;

    if (field === 'name') {
        const suggestedPrice = masterPrices.get((value as string).toLowerCase());
        if (suggestedPrice) {
            currentItem.unitPrice = suggestedPrice;
        }
    }
    
    if (field === 'quantity' || field === 'unitPrice') {
        currentItem.total = currentItem.quantity * currentItem.unitPrice;
    }

    setItems(newItems);
  };
  
  const handleRemoveItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index);
    setItems(newItems);
  }

  const handleSave = async () => {
    if (!selectedObraId || !name || items.length === 0) {
        toast({ title: "Faltan datos", description: "Debe seleccionar una obra, asignar un nombre e incluir al menos una partida.", variant: "destructive"});
        return;
    }
    
    setIsSaving(true);
    
    const totalAmount = items.reduce((sum, item) => sum + item.total, 0);
    const budgetData = {
        obraId: selectedObraId,
        name,
        totalAmount,
        status,
        updatedAt: serverTimestamp(),
    };

    try {
        if (editId) {
            const budgetRef = doc(db, "budgets", editId);
            const batch = writeBatch(db);
            batch.update(budgetRef, budgetData);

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
            await runTransaction(db, async (transaction) => {
                const budgetsCol = collection(db, "budgets");
                const q = query(budgetsCol, where("obraId", "==", selectedObraId));
                const snapshot = await transaction.get(q);
                const newCorrelative = snapshot.size + 1;
                
                const newBudgetRef = doc(collection(db, "budgets"));
                transaction.set(newBudgetRef, { 
                    ...budgetData, 
                    correlative: newCorrelative,
                    createdAt: serverTimestamp() 
                });

                for (const item of items) {
                   const newItemRef = doc(collection(newBudgetRef, "items"));
                   transaction.set(newItemRef, { ...item, id: undefined });
                }
            });
        }

        toast({ title: "Éxito", description: "Presupuesto guardado correctamente." });
        router.push("/presupuestos");

    } catch (error) {
         console.error("Error saving budget:", error);
         toast({ title: "Error", description: `No se pudo guardar el presupuesto. ${error}`, variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  }

  const totals = React.useMemo(() => {
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const iva = subtotal * IVA_RATE;
    const totalGeneral = subtotal + iva;
    return { subtotal, iva, totalGeneral };
  }, [items]);


  if (loading) {
      return (
          <div className="flex h-96 w-full items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin"/>
          </div>
      );
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          {editId ? "Editar" : "Nuevo"} Presupuesto
        </h2>
        <p className="text-muted-foreground">
          {editId ? `Editando Presupuesto N°${correlative.toString().padStart(4,'0')}` : 'Crea un nuevo presupuesto para una obra.'}
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <Label>Obra</Label>
              <Select onValueChange={setSelectedObraId} value={selectedObraId} disabled={!!editId}>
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
                <Select value={status} onValueChange={(v) => setStatus(v as any)}>
                    <SelectTrigger>
                        <SelectValue/>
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
        </CardHeader>
        <CardContent>
            <div className="border rounded-lg overflow-hidden">
                <Table>
                <TableHeader className="bg-muted/50">
                    <TableRow>
                    <TableHead className="w-[40%]">Actividad / Partida</TableHead>
                    <TableHead>Unidad</TableHead>
                    <TableHead>Cantidad</TableHead>
                    <TableHead>Precio Unitario</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-12"></TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {items.map((item, index) => (
                        <TableRow key={item.id}>
                            <TableCell>
                                <Input 
                                    value={item.name} 
                                    onChange={e => handleItemChange(index, 'name', e.target.value)}
                                    placeholder="Nombre de la partida"
                                />
                            </TableCell>
                             <TableCell>
                                <Input 
                                    value={item.unit} 
                                    onChange={e => handleItemChange(index, 'unit', e.target.value)}
                                    placeholder="m2, m3, un..."
                                />
                            </TableCell>
                            <TableCell>
                                <Input 
                                    type="number" 
                                    value={item.quantity} 
                                    onChange={e => handleItemChange(index, 'quantity', Number(e.target.value))}
                                />
                            </TableCell>
                            <TableCell>
                                 <Input 
                                    type="number" 
                                    value={item.unitPrice} 
                                    onChange={e => handleItemChange(index, 'unitPrice', Number(e.target.value))}
                                />
                            </TableCell>
                            <TableCell className="text-right font-semibold">
                                ${item.total.toLocaleString("es-CL")}
                            </TableCell>
                            <TableCell>
                                <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(index)}>
                                    <Trash2 className="h-4 w-4 text-destructive"/>
                                </Button>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
                 <TableFooter>
                    <TableRow>
                        <TableCell colSpan={6}>
                            <Button variant="outline" onClick={handleAddItem}>
                                <PlusCircle className="mr-2 h-4 w-4"/>
                                Agregar Partida
                            </Button>
                        </TableCell>
                    </TableRow>
                    <TableRow>
                        <TableCell colSpan={4} className="text-right font-medium">Subtotal Neto</TableCell>
                        <TableCell className="text-right font-bold">${totals.subtotal.toLocaleString("es-CL")}</TableCell>
                        <TableCell></TableCell>
                    </TableRow>
                    <TableRow>
                        <TableCell colSpan={4} className="text-right font-medium">IVA (19%)</TableCell>
                        <TableCell className="text-right font-bold">${totals.iva.toLocaleString("es-CL")}</TableCell>
                         <TableCell></TableCell>
                    </TableRow>
                    <TableRow className="bg-muted/50">
                        <TableCell colSpan={4} className="text-right font-bold text-base">TOTAL PRESUPUESTO</TableCell>
                        <TableCell className="text-right font-bold text-base">${totals.totalGeneral.toLocaleString("es-CL")}</TableCell>
                         <TableCell></TableCell>
                    </TableRow>
                </TableFooter>
                </Table>
            </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => router.push('/presupuestos')}>Cancelar</Button>
            <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                Guardar Presupuesto
            </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
