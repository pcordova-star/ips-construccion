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
} from "@/components/ui/table";
import {
  ArrowRightLeft,
  Filter,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  QueryDocumentSnapshot,
  addDoc,
  doc,
  DocumentData,
  orderBy,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { ScrollArea } from "@/components/ui/scroll-area";

type Obra = {
  id: string;
  name: string;
}

type InventoryItem = {
  id: string;
  detail: string;
  unit: string;
  unitCost: number;
  stock: number;
};

type Movement = {
    id: string;
    type: string;
    obraId: string;
    itemId: string;
    quantity: number;
    user: string;
    date: Timestamp;
}

type EnrichedMovement = Movement & {
    obraName: string;
    itemName: string;
}


export default function MovimientosInventarioPage() {
  const [items, setItems] = React.useState<InventoryItem[]>([]);
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [movements, setMovements] = React.useState<EnrichedMovement[]>([]);
  const [isMovementDialogOpen, setIsMovementDialogOpen] = React.useState(false);
  const [filter, setFilter] = React.useState("");

  const fetchAllData = React.useCallback(async () => {
    // Fetch items, obras, and movements in parallel
    const itemsCol = collection(db, "inventoryItems");
    const obrasCol = collection(db, "obras");
    const movementsCol = collection(db, "movements");

    const [itemSnapshot, obraSnapshot, movementSnapshot] = await Promise.all([
        getDocs(query(itemsCol, where("category", "in", ["Equipos", "Maquinaria", "Vehículos", "Material", "Herramientas", "EPP"]), orderBy("detail"))),
        getDocs(query(obrasCol, orderBy("name"))),
        getDocs(query(movementsCol, orderBy("date", "desc")))
    ]);

    const itemsList = itemSnapshot.docs.map(
      (doc: QueryDocumentSnapshot<DocumentData>) => ({
        id: doc.id,
        ...doc.data(),
      })
    ) as InventoryItem[];
    setItems(itemsList);

    const obrasList = obraSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()})) as Obra[];
    setObras(obrasList);
    
    const movementsList = movementSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => {
            const data = doc.data() as Movement;
            const obra = obrasList.find(o => o.id === data.obraId);
            const item = itemsList.find(i => i.id === data.itemId);
            return {
                ...data,
                id: doc.id,
                obraName: obra?.name || 'N/A',
                itemName: item?.detail || 'N/A',
            }
        }
    ) as EnrichedMovement[];
    setMovements(movementsList);

  }, []);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleMovement = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    const obraId = formData.get("obraId") as string;
    const itemId = formData.get("itemId") as string;
    const quantity = Number(formData.get("quantity") as string);
    const user = formData.get("user") as string;
    
    if (!obraId || !itemId || !quantity || !user) return;

    try {
        await runTransaction(db, async (transaction) => {
            const itemRef = doc(db, "inventoryItems", itemId);
            const itemDoc = await transaction.get(itemRef);

            if (!itemDoc.exists()) {
                throw "El item no existe!";
            }

            const currentStock = itemDoc.data().stock;
            if (currentStock < quantity) {
                throw "No hay stock suficiente en la bodega principal para esta asignación.";
            }
            
            const newStock = currentStock - quantity;
            transaction.update(itemRef, { stock: newStock });

            const newMovementRef = doc(collection(db, "movements"));
            transaction.set(newMovementRef, {
                type: 'Asignación a Obra',
                obraId,
                itemId,
                quantity,
                user,
                unit: itemDoc.data().unit,
                date: serverTimestamp(),
            });
        });

        await fetchAllData();
        setIsMovementDialogOpen(false);
        form.reset();

    } catch (error) {
        console.error("Error processing movement: ", error);
        alert(`Hubo un error al registrar la asignación: ${error}`);
    }
  };
  
  const filteredMovements = React.useMemo(() => {
    if (!filter) return movements;
    return movements.filter(m => 
        m.obraName.toLowerCase().includes(filter.toLowerCase()) ||
        m.itemName.toLowerCase().includes(filter.toLowerCase()) ||
        m.user.toLowerCase().includes(filter.toLowerCase())
    );
  }, [filter, movements]);


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-2">
        <div>
            <h2 className="text-3xl font-bold tracking-tight font-headline">
            Movimientos y Asignaciones de Inventario
            </h2>
            <p className="text-muted-foreground">
            Transfiere items desde la bodega principal a los proyectos.
            </p>
        </div>
        <Dialog open={isMovementDialogOpen} onOpenChange={setIsMovementDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <ArrowRightLeft className="mr-2 h-4 w-4" />
              Asignar Item
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Asignar Item a Obra</DialogTitle>
              <DialogDescription>
                Selecciona el item, la obra de destino y la cantidad a transferir.
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[70vh] p-1">
            <form onSubmit={handleMovement} className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                 <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="obraId">Obra de Destino</Label>
                  <Select name="obraId" required>
                    <SelectTrigger id="obraId">
                      <SelectValue placeholder="Selecciona una obra" />
                    </SelectTrigger>
                    <SelectContent>
                      {obras.map(o => (
                        <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="itemId">Item</Label>
                  <Select name="itemId" required>
                    <SelectTrigger id="itemId">
                      <SelectValue placeholder="Selecciona un item a asignar" />
                    </SelectTrigger>
                    <SelectContent>
                      {items.filter(i => i.stock > 0).map(i => (
                        <SelectItem key={i.id} value={i.id}>{i.detail} (Stock: {i.stock} {i.unit})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="quantity">Cantidad a Asignar</Label>
                  <Input id="quantity" name="quantity" type="number" required placeholder="0" min="1"/>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="user">Responsable / Quien retira</Label>
                  <Input id="user" name="user" required placeholder="Nombre del responsable"/>
                </div>
              </div>
              <DialogFooter className="mt-4">
                <Button type="button" variant="outline" onClick={() => setIsMovementDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Confirmar Asignación</Button>
              </DialogFooter>
            </form>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>

       <Card>
            <CardHeader>
                <CardTitle>Planilla de Movimientos</CardTitle>
                <CardDescription>Historial de todos los movimientos de inventario registrados.</CardDescription>
                <div className="relative pt-4">
                    <Filter className="absolute left-2.5 top-6.5 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Filtrar por obra, item o responsable..." 
                        className="pl-8 w-full md:w-96"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    />
                </div>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Fecha</TableHead>
                            <TableHead>Obra</TableHead>
                            <TableHead>Item</TableHead>
                            <TableHead>Cantidad</TableHead>
                            <TableHead>Tipo</TableHead>
                            <TableHead>Usuario</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredMovements.map(m => (
                            <TableRow key={m.id}>
                                <TableCell>
                                    {m.date ? format(m.date.toDate(), 'dd-MM-yyyy HH:mm', { locale: es }) : 'Registrando...'}
                                </TableCell>
                                <TableCell className="font-medium">{m.obraName}</TableCell>
                                <TableCell>{m.itemName}</TableCell>
                                <TableCell>{m.quantity}</TableCell>
                                <TableCell>{m.type}</TableCell>
                                <TableCell>{m.user}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
       </Card>
    </div>
  );
}

    