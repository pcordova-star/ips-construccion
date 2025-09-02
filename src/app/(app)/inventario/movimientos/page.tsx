"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter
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
  ArrowRightLeft,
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
  where,
  serverTimestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";

type Obra = {
  id: string;
  name: string;
}

type InventoryItem = {
  id: string;
  detail: string;
  unit: string;
  unitCost: number;
};

type ObraStockItem = {
    id: string;
    itemName: string;
    quantity: number;
    unit: string;
    unitCost: number;
    totalValue: number;
}

type ObraStock = {
    obraId: string;
    obraName: string;
    items: ObraStockItem[];
    totalValue: number;
}


export default function MovimientosInventarioPage() {
  const [items, setItems] = React.useState<InventoryItem[]>([]);
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [obraStocks, setObraStocks] = React.useState<ObraStock[]>([]);
  const [isMovementDialogOpen, setIsMovementDialogOpen] = React.useState(false);

  const fetchAllData = React.useCallback(async () => {
    // Fetch items
    const itemsCol = collection(db, "inventoryItems");
    const itemSnapshot = await getDocs(query(itemsCol, orderBy("detail")));
    const itemsList = itemSnapshot.docs.map(
      (doc: QueryDocumentSnapshot<DocumentData>) => ({
        id: doc.id,
        ...doc.data(),
      })
    ) as InventoryItem[];
    setItems(itemsList);

    // Fetch obras
    const obrasCol = collection(db, "obras");
    const obraSnapshot = await getDocs(query(obrasCol, orderBy("name")));
    const obrasList = obraSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()})) as Obra[];
    setObras(obrasList);

    // Fetch and calculate stock per obra
    const movementsCol = collection(db, 'movements');
    const movementsSnapshot = await getDocs(query(movementsCol, where('type', '==', 'Asignación a Obra')));
    
    const stocks: Record<string, ObraStock> = {};

    obrasList.forEach(obra => {
        stocks[obra.id] = {
            obraId: obra.id,
            obraName: obra.name,
            items: [],
            totalValue: 0,
        };
    });

    movementsSnapshot.docs.forEach(movementDoc => {
        const movement = movementDoc.data();
        const obraId = movement.obraId;

        if (stocks[obraId]) {
            const itemDetails = itemsList.find(i => i.id === movement.itemId);
            if (!itemDetails) return;

            const existingItem = stocks[obraId].items.find(i => i.id === movement.itemId);
            if (existingItem) {
                existingItem.quantity += movement.quantity;
                existingItem.totalValue = existingItem.quantity * existingItem.unitCost;
            } else {
                stocks[obraId].items.push({
                    id: movement.itemId,
                    itemName: itemDetails.detail,
                    quantity: movement.quantity,
                    unit: itemDetails.unit,
                    unitCost: itemDetails.unitCost,
                    totalValue: movement.quantity * itemDetails.unitCost
                });
            }
        }
    });
    
    Object.values(stocks).forEach(obraStock => {
        obraStock.totalValue = obraStock.items.reduce((sum, item) => sum + item.totalValue, 0);
    });

    setObraStocks(Object.values(stocks).filter(os => os.items.length > 0));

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


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-2">
        <div>
            <h2 className="text-3xl font-bold tracking-tight font-headline">
            Asignación de Recursos a Obras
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
            <form onSubmit={handleMovement}>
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
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsMovementDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Confirmar Asignación</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

       <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
         {obraStocks.map(obraStock => (
            <Card key={obraStock.obraId}>
                <CardHeader>
                    <CardTitle>{obraStock.obraName}</CardTitle>
                    <CardDescription>Inventario de recursos asignados al proyecto.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Item</TableHead>
                                <TableHead className="text-right">Cantidad</TableHead>
                                <TableHead className="text-right">Valor Total</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {obraStock.items.map(item => (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">{item.itemName}</TableCell>
                                    <TableCell className="text-right">{item.quantity.toLocaleString('es-CL')} {item.unit}</TableCell>
                                    <TableCell className="text-right font-mono">${item.totalValue.toLocaleString('es-CL')}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
                <CardFooter className="bg-muted/50 p-4">
                    <div className="w-full flex justify-between items-center">
                        <span className="font-bold text-lg">Valor Total Stock</span>
                        <span className="font-bold text-lg font-mono">${obraStock.totalValue.toLocaleString('es-CL')}</span>
                    </div>
                </CardFooter>
            </Card>
         ))}
       </div>
    </div>
  );
}
