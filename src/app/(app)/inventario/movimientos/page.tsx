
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
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  PlusCircle,
  MoreVertical,
  ChevronLeft,
  Loader2,
  Trash2,
  Send,
  Truck,
  FileDown,
  Check,
} from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  addDoc,
  DocumentData,
  QueryDocumentSnapshot,
  orderBy,
  Timestamp,
  where,
  serverTimestamp,
  runTransaction,
  doc,
  writeBatch,
  updateDoc
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/shared/date-picker";
import { Combobox } from "@/components/shared/combobox";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";

type Obra = {
  id: string;
  name: string;
};

type Person = {
  id: string;
  name: string;
  position: string;
};

type Vehicle = {
    id: string;
    detail: string;
    patent: string;
};

type InventoryItem = {
    value: string; // ID
    label: string; // detail
    unit: string;
};

type DispatchItem = {
    id: string;
    itemId: string;
    itemName: string;
    unit: string;
    quantity: number;
}

type DispatchStatus = 'Pendiente' | 'En Ruta' | 'Recibido';

type DispatchNote = {
    id: string;
    correlative: number;
    obraId: string;
    obraName: string;
    driverId: string;
    driverName: string;
    vehicleId: string;
    vehicleName: string;
    dispatchDate: Timestamp;
    status: DispatchStatus;
    items: Omit<DispatchItem, 'id'>[];
};

const statusVariant: { [key in DispatchStatus]: { variant: "secondary" | "outline" | "default"; icon: React.ElementType } } = {
  "Pendiente": { variant: "secondary", icon: Loader2 },
  "En Ruta": { variant: "outline", icon: Truck },
  "Recibido": { variant: "default", icon: Check },
};


export default function MovimientosInventarioPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [vehicles, setVehicles] = React.useState<Vehicle[]>([]);
  const [inventoryItems, setInventoryItems] = React.useState<InventoryItem[]>([]);
  
  const [dispatchNotes, setDispatchNotes] = React.useState<DispatchNote[]>([]);

  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [selectedDriverId, setSelectedDriverId] = React.useState<string | undefined>();
  const [selectedVehicleId, setSelectedVehicleId] = React.useState<string | undefined>();
  const [dispatchDate, setDispatchDate] = React.useState<Date | undefined>(new Date());
  const [itemsToDispatch, setItemsToDispatch] = React.useState<DispatchItem[]>([{ id: `item-1`, itemId: '', itemName: '', unit: '', quantity: 1}]);
  
  const [loading, setLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);

  const router = useRouter();
  const { toast } = useToast();
  
  const fetchAllData = React.useCallback(async () => {
       setLoading(true);
        try {
            const [obrasSnap, personnelSnap, vehiclesSnap, inventorySnap, dispatchSnap] = await Promise.all([
                getDocs(query(collection(db, "obras"), orderBy("name"))),
                getDocs(query(collection(db, "personnel"), where("status", "==", "Activo"), orderBy("name"))),
                getDocs(query(collection(db, "equipos"), where("category", "in", ["Vehículos", "Camioneta", "Camión Tolva"]), orderBy("detail"))),
                getDocs(query(collection(db, "inventoryItems"), orderBy("detail"))),
                getDocs(query(collection(db, "dispatchNotes"), orderBy("dispatchDate", "desc")))
            ]);

            setObras(obrasSnap.docs.map(d => ({ id: d.id, ...d.data() } as Obra)));
            setPersonnel(personnelSnap.docs.map(d => ({ id: d.id, ...d.data() } as Person)));
            setVehicles(vehiclesSnap.docs.map(d => ({ id: d.id, ...d.data() } as Vehicle)));
            setInventoryItems(inventorySnap.docs.map(d => ({ value: d.id, label: d.data().detail, unit: d.data().unit } as InventoryItem)));
            setDispatchNotes(dispatchSnap.docs.map(d => ({ id: d.id, ...d.data() } as DispatchNote)));

        } catch (error) {
            console.error("Error fetching data:", error);
            toast({ title: "Error", description: "No se pudieron cargar los datos necesarios.", variant: "destructive"});
        } finally {
            setLoading(false);
        }
  }, [toast]);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);
  
  const handleAddItemRow = () => {
    setItemsToDispatch(prev => [...prev, { id: `item-${Date.now()}`, itemId: '', itemName: '', unit: '', quantity: 1 }]);
  };
  
  const handleRemoveItemRow = (id: string) => {
    setItemsToDispatch(prev => prev.filter(item => item.id !== id));
  };
  
  const handleItemChange = (id: string, field: keyof DispatchItem, value: any) => {
    setItemsToDispatch(prev => prev.map(item => {
        if (item.id === id) {
            if (field === "itemId") {
                const selected = inventoryItems.find(i => i.value === value);
                return { ...item, itemId: value, itemName: selected?.label || '', unit: selected?.unit || ''};
            }
            return { ...item, [field]: value };
        }
        return item;
    }));
  };
  
  const handleSaveDispatch = async () => {
    if (!selectedObraId || !selectedDriverId || !selectedVehicleId || !dispatchDate || itemsToDispatch.some(i => !i.itemId || i.quantity <= 0)) {
        toast({ title: "Datos Incompletos", description: "Completa todos los campos de la guía de despacho y asegúrate que los items y cantidades sean válidos.", variant: "destructive"});
        return;
    }
    
    setIsSaving(true);
    try {
        const obraName = obras.find(o => o.id === selectedObraId)?.name;
        const driverName = personnel.find(p => p.id === selectedDriverId)?.name;
        const vehicleName = vehicles.find(v => v.id === selectedVehicleId)?.detail;
        
        const q = query(collection(db, "dispatchNotes"), where("obraId", "==", selectedObraId));
        const snapshot = await getDocs(q);
        const newCorrelative = snapshot.size + 1;


        const dispatchRef = doc(collection(db, "dispatchNotes"));
        
        await runTransaction(db, async (transaction) => {
            // 1. Create the new dispatch note
            const noteData = {
                correlative: newCorrelative,
                obraId: selectedObraId,
                obraName,
                driverId: selectedDriverId,
                driverName,
                vehicleId: selectedVehicleId,
                vehicleName,
                dispatchDate: Timestamp.fromDate(dispatchDate),
                status: 'Pendiente' as DispatchStatus,
                items: itemsToDispatch.map(({ id, ...rest }) => rest),
                createdAt: serverTimestamp(),
            };
            transaction.set(dispatchRef, noteData);
            
            // 2. Update stock for each item in main inventory
            for (const item of itemsToDispatch) {
                const itemRef = doc(db, "inventoryItems", item.itemId);
                const itemDoc = await transaction.get(itemRef);

                if (!itemDoc.exists()) {
                    throw new Error(`El ítem "${item.itemName}" no fue encontrado en el inventario.`);
                }

                const currentStock = itemDoc.data().stock || 0;
                const newStock = currentStock - item.quantity;

                if (newStock < 0) {
                     throw new Error(`Stock insuficiente para "${item.itemName}". Stock actual: ${currentStock}, se necesitan: ${item.quantity}.`);
                }
                
                transaction.update(itemRef, { stock: newStock });
            }
        });
        
        toast({ title: "Guía Creada", description: "La guía de despacho se ha registrado y el stock ha sido actualizado." });
        
        // Reset form and refetch data
        setSelectedObraId(undefined);
        setSelectedDriverId(undefined);
        setSelectedVehicleId(undefined);
        setItemsToDispatch([{ id: `item-1`, itemId: '', itemName: '', unit: '', quantity: 1}]);
        await fetchAllData();

    } catch (error: any) {
        console.error("Error saving dispatch note: ", error);
        toast({ title: "Error", description: error.message || "No se pudo guardar la guía de despacho.", variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  }

  const handleUpdateStatus = async (noteId: string, newStatus: DispatchStatus) => {
    const noteRef = doc(db, "dispatchNotes", noteId);
    
    try {
        if (newStatus === 'Recibido') {
            await runTransaction(db, async (transaction) => {
                const noteDoc = await transaction.get(noteRef);
                if (!noteDoc.exists()) {
                    throw new Error("La guía de despacho no existe.");
                }
                const noteData = noteDoc.data() as DispatchNote;
                
                // Update obra inventory
                for (const item of noteData.items) {
                    const obraInventoryRef = doc(db, "obras", noteData.obraId, "inventory", item.itemId);
                    const obraItemDoc = await transaction.get(obraInventoryRef);
                    if (obraItemDoc.exists()) {
                        const currentStock = obraItemDoc.data().stock || 0;
                        transaction.update(obraInventoryRef, { stock: currentStock + item.quantity });
                    } else {
                         const masterItemDoc = await getDoc(doc(db, "inventoryItems", item.itemId));
                         const masterItemData = masterItemDoc.data();
                         transaction.set(obraInventoryRef, {
                            ...masterItemData,
                            stock: item.quantity,
                         });
                    }
                }

                // Update dispatch note status
                transaction.update(noteRef, { status: newStatus });
            });
             toast({ title: "Guía Recibida", description: "El inventario de la obra ha sido actualizado." });
        } else {
            await updateDoc(noteRef, { status: newStatus });
            toast({ title: "Estado Actualizado", description: `La guía ahora está "${newStatus}".` });
        }
        
        await fetchAllData();

    } catch (error: any) {
         console.error("Error updating status: ", error);
         toast({ title: "Error", description: error.message || "No se pudo actualizar el estado.", variant: "destructive" });
    }
  }


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
           <Button variant="ghost" onClick={() => router.back()} className="mb-2 -ml-4">
                <ChevronLeft className="mr-2 h-4 w-4"/>
                Volver a Inventario
            </Button>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Asignación de Recursos y Guías de Despacho
          </h2>
          <p className="text-muted-foreground">
            Registra la salida de materiales y herramientas de la bodega a las obras.
          </p>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
            <Card>
                <CardHeader>
                    <CardTitle>Historial de Guías de Despacho</CardTitle>
                    <CardDescription>Movimientos de recursos registrados en el sistema.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>N°</TableHead>
                                <TableHead>Fecha</TableHead>
                                <TableHead>Obra Destino</TableHead>
                                <TableHead>Conductor</TableHead>
                                <TableHead>Estado</TableHead>
                                <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow><TableCell colSpan={6} className="h-24 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto"/></TableCell></TableRow>
                            ) : dispatchNotes.length === 0 ? (
                                <TableRow><TableCell colSpan={6} className="h-24 text-center">No hay guías de despacho registradas.</TableCell></TableRow>
                            ) : (
                                dispatchNotes.map(note => {
                                    const statusInfo = statusVariant[note.status];
                                    return(
                                    <TableRow key={note.id}>
                                        <TableCell className="font-medium">{note.correlative}</TableCell>
                                        <TableCell>{format(note.dispatchDate.toDate(), "dd-MM-yyyy")}</TableCell>
                                        <TableCell>{note.obraName}</TableCell>
                                        <TableCell>{note.driverName}</TableCell>
                                        <TableCell><Badge variant={statusInfo.variant}><statusInfo.icon className="mr-1 h-3 w-3"/>{note.status}</Badge></TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" className="h-8 w-8 p-0"><MoreVertical className="h-4 w-4"/></Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent>
                                                    <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                                                    <DropdownMenuItem><FileDown className="mr-2 h-4 w-4"/>Ver Guía</DropdownMenuItem>
                                                    <DropdownMenuItem onSelect={() => handleUpdateStatus(note.id, 'En Ruta')} disabled={note.status !== 'Pendiente'}><Truck className="mr-2 h-4 w-4"/>Marcar En Ruta</DropdownMenuItem>
                                                    <DropdownMenuItem onSelect={() => handleUpdateStatus(note.id, 'Recibido')} disabled={note.status !== 'En Ruta'}><Check className="mr-2 h-4 w-4"/>Marcar Recibido</DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                )})
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
        <div>
            <Card>
                <CardHeader>
                    <CardTitle>Nueva Guía de Despacho</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label>Obra de Destino</Label>
                        <Select value={selectedObraId} onValueChange={setSelectedObraId}><SelectTrigger><SelectValue placeholder="Seleccionar obra..."/></SelectTrigger><SelectContent>{obras.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent></Select>
                    </div>
                     <div className="space-y-2">
                        <Label>Conductor</Label>
                        <Select value={selectedDriverId} onValueChange={setSelectedDriverId}><SelectTrigger><SelectValue placeholder="Seleccionar conductor..."/></SelectTrigger><SelectContent>{personnel.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
                    </div>
                     <div className="space-y-2">
                        <Label>Vehículo</Label>
                        <Select value={selectedVehicleId} onValueChange={setSelectedVehicleId}><SelectTrigger><SelectValue placeholder="Seleccionar vehículo..."/></SelectTrigger><SelectContent>{vehicles.map(v => <SelectItem key={v.id} value={v.id}>{v.detail} ({v.patent})</SelectItem>)}</SelectContent></Select>
                    </div>
                     <div className="space-y-2">
                        <Label>Fecha de Despacho</Label>
                        <DatePicker name="dispatchDate" selected={dispatchDate} onSelect={setDispatchDate} className="w-full" />
                    </div>
                    
                    <div className="space-y-2 border-t pt-4">
                        <Label className="font-semibold">Items a Despachar</Label>
                        <div className="space-y-2">
                            {itemsToDispatch.map((item, index) => (
                                <div key={item.id} className="flex gap-2 items-center">
                                    <div className="flex-1">
                                        <Combobox options={inventoryItems} value={item.itemName} onChange={(value) => handleItemChange(item.id, 'itemId', value)} placeholder="Buscar item..."/>
                                    </div>
                                    <Input type="number" value={item.quantity} onChange={e => handleItemChange(item.id, 'quantity', Number(e.target.value))} className="w-20" min="1"/>
                                    <Input value={item.unit} disabled className="w-20 bg-muted"/>
                                    <Button variant="ghost" size="icon" onClick={() => handleRemoveItemRow(item.id)} disabled={itemsToDispatch.length <= 1}><Trash2 className="h-4 w-4 text-destructive"/></Button>
                                </div>
                            ))}
                        </div>
                        <Button variant="outline" size="sm" onClick={handleAddItemRow}><PlusCircle className="h-4 w-4 mr-2"/>Añadir Item</Button>
                    </div>
                </CardContent>
                <CardFooter>
                    <Button className="w-full" onClick={handleSaveDispatch} disabled={isSaving}>
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Send className="mr-2 h-4 w-4"/>}
                        Registrar Guía de Despacho
                    </Button>
                </CardFooter>
            </Card>
        </div>
      </div>
    </div>
  );
}

    