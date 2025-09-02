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
  Timestamp,
  QueryDocumentSnapshot,
  addDoc,
  updateDoc,
  doc,
  DocumentData,
  orderBy,
  runTransaction
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { es } from "date-fns/locale";
import { format } from "date-fns";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type InventoryItem = {
  id: string;
  category: string;
  detail: string;
  patent?: string;
  stock: number;
  unit: string;
};

type Movement = {
  id: string;
  itemId: string;
  itemName: string;
  type: "Entrada" | "Salida";
  quantity: number;
  unit: string;
  date: Timestamp;
  user: string;
  balance: number;
};

export default function MovimientosInventarioPage() {
  const [items, setItems] = React.useState<InventoryItem[]>([]);
  const [movements, setMovements] = React.useState<Movement[]>([]);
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

    // Fetch movements
    const movementsCol = collection(db, "movements");
    const movementSnapshot = await getDocs(query(movementsCol, orderBy("date", "desc")));
    const movementsList = movementSnapshot.docs.map(
      (doc: QueryDocumentSnapshot<DocumentData>) => ({
        id: doc.id,
        ...doc.data(),
      })
    ) as Movement[];
    setMovements(movementsList);
  }, []);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleMovement = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    const type = formData.get("type") as "Entrada" | "Salida";
    const itemId = formData.get("itemId") as string;
    const quantity = Number(formData.get("quantity") as string);
    const user = formData.get("user") as string;
    
    if (!type || !itemId || !quantity || !user) return;

    try {
        await runTransaction(db, async (transaction) => {
            const itemRef = doc(db, "inventoryItems", itemId);
            const itemDoc = await transaction.get(itemRef);

            if (!itemDoc.exists()) {
                throw "El item no existe!";
            }

            const currentStock = itemDoc.data().stock;
            let newStock = currentStock;

            if (type === "Entrada") {
                newStock += quantity;
            } else {
                if (currentStock < quantity) {
                    throw "No hay stock suficiente para esta salida.";
                }
                newStock -= quantity;
            }

            transaction.update(itemRef, { stock: newStock });

            const newMovementRef = doc(collection(db, "movements"));
            transaction.set(newMovementRef, {
                itemId,
                itemName: itemDoc.data().detail,
                type,
                quantity,
                user,
                unit: itemDoc.data().unit,
                date: Timestamp.now(),
                balance: newStock,
            });
        });

        await fetchAllData();
        setIsMovementDialogOpen(false);
        form.reset();

    } catch (error) {
        console.error("Error processing movement: ", error);
        alert(`Hubo un error al registrar el movimiento: ${error}`);
    }
  };


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-2">
        <div>
            <h2 className="text-3xl font-bold tracking-tight font-headline">
            Movimientos de Inventario
            </h2>
            <p className="text-muted-foreground">
            Registra entradas y salidas de los items de bodega.
            </p>
        </div>
        <Dialog open={isMovementDialogOpen} onOpenChange={setIsMovementDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <ArrowRightLeft className="mr-2 h-4 w-4" />
              Registrar Movimiento
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Registrar Movimiento de Item</DialogTitle>
              <DialogDescription>
                Completa el formulario para registrar una entrada o salida.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleMovement}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                <div className="space-y-4 md:col-span-2">
                  <Label>Tipo de Movimiento</Label>
                  <RadioGroup defaultValue="Salida" name="type" className="flex gap-4">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Entrada" id="type-entrada" />
                      <Label htmlFor="type-entrada">Entrada (Compra / Devolución)</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Salida" id="type-salida" />
                      <Label htmlFor="type-salida">Salida (Uso en obra)</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="itemId">Item</Label>
                  <Select name="itemId" required>
                    <SelectTrigger id="itemId">
                      <SelectValue placeholder="Selecciona un item" />
                    </SelectTrigger>
                    <SelectContent>
                      {items.map(i => (
                        <SelectItem key={i.id} value={i.id}>{i.detail} ({i.unit})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="quantity">Cantidad</Label>
                  <Input id="quantity" name="quantity" type="number" required placeholder="0" min="1"/>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="user">Responsable / Quien retira</Label>
                  <Input id="user" name="user" required placeholder="Nombre del responsable"/>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsMovementDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar Movimiento</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
            <CardTitle>Historial de Movimientos</CardTitle>
            <CardDescription>
                Últimas entradas y salidas de materiales.
            </CardDescription>
        </CardHeader>
        <CardContent>
        <Table>
            <TableHeader>
            <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Cantidad</TableHead>
                <TableHead>Responsable</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Balance</TableHead>
            </TableRow>
            </TableHeader>
            <TableBody>
            {movements.map((mov) => (
                <TableRow key={mov.id}>
                <TableCell className="font-medium">{mov.itemName}</TableCell>
                <TableCell>
                    <Badge variant={mov.type === "Entrada" ? "default" : "secondary"}>
                    {mov.type}
                    </Badge>
                </TableCell>
                <TableCell className={mov.type === 'Entrada' ? 'text-green-600' : 'text-red-600'}>
                    {mov.type === "Entrada" ? "+" : "-"}{mov.quantity.toLocaleString('es-CL')} {mov.unit}
                </TableCell>
                <TableCell>{mov.user}</TableCell>
                <TableCell>{format(mov.date.toDate(), "P p", { locale: es })}</TableCell>
                <TableCell className="text-right font-mono">{mov.balance.toLocaleString('es-CL')} {mov.unit}</TableCell>
                </TableRow>
            ))}
            </TableBody>
        </Table>
        </CardContent>
    </Card>
    </div>
  );
}
