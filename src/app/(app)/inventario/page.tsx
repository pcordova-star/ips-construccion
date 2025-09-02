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
  Droplets,
  History,
  ArrowRightLeft,
  DollarSign,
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
  getCountFromServer,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { es } from "date-fns/locale";
import { format } from "date-fns";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { seedMaterials } from "@/lib/seed";

type Material = {
  id: string;
  name: string;
  unit: string;
  stock: number;
  lastMovement: Timestamp;
};

type Movement = {
  id: string;
  materialId: string;
  materialName: string;
  type: "Entrada" | "Salida";
  quantity: number;
  unit: string;
  date: Timestamp;
  user: string;
  sector?: string;
  etapa?: string;
  balance: number;
};

export default function InventarioPage() {
  const [materials, setMaterials] = React.useState<Material[]>([]);
  const [movements, setMovements] = React.useState<Movement[]>([]);
  const [isMovementDialogOpen, setIsMovementDialogOpen] = React.useState(false);

  const fetchAllData = React.useCallback(async () => {
    // Check if materials collection is empty and seed if necessary
    const materialsCol = collection(db, "materials");
    const snapshot = await getCountFromServer(materialsCol);
    if (snapshot.data().count === 0) {
      await seedMaterials();
    }
    
    // Fetch materials
    const materialSnapshot = await getDocs(query(materialsCol, orderBy("name")));
    const materialsList = materialSnapshot.docs.map(
      (doc: QueryDocumentSnapshot<DocumentData>) => ({
        id: doc.id,
        ...doc.data(),
      })
    ) as Material[];
    setMaterials(materialsList);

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
    const materialId = formData.get("materialId") as string;
    const quantity = Number(formData.get("quantity") as string);
    const unit = formData.get("unit") as string;
    const user = formData.get("user") as string;
    const sector = formData.get("sector") as string | undefined;
    const etapa = formData.get("etapa") as string | undefined;

    if (!type || !materialId || !quantity || !user || !unit) return;

    const material = materials.find((m) => m.id === materialId);
    if (!material) return;

    let newStock = material.stock;
    if (type === "Entrada") {
      newStock += quantity;
    } else {
      if (material.stock < quantity) {
        alert("No hay stock suficiente para esta salida.");
        return;
      }
      newStock -= quantity;
    }
    
    const newMovementData = {
      materialId,
      materialName: material.name,
      type,
      quantity,
      user,
      unit,
      sector: sector || '',
      etapa: etapa || '',
      date: Timestamp.now(),
      balance: newStock,
    };

    try {
        // Create new movement in Firestore
        await addDoc(collection(db, "movements"), newMovementData);
        
        // Update stock of material in Firestore
        const materialRef = doc(db, "materials", materialId);
        await updateDoc(materialRef, {
          stock: newStock,
          lastMovement: Timestamp.now(),
        });
    
        // Refrescar datos en estado
        await fetchAllData();
    
        setIsMovementDialogOpen(false);
        form.reset();

    } catch (error) {
        console.error("Error processing movement: ", error);
        alert("Hubo un error al registrar el movimiento.");
    }
  };

  const petroleumLevel = materials.find(m => m.name === "Petróleo")?.stock || 0;
  const petroleumPercentage = (petroleumLevel / 2000) * 100;

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      {/* encabezado */}
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Gestión de Inventario
        </h2>
        <p className="text-muted-foreground">
          Control de entradas, salidas y stock de materiales en bodega.
        </p>
      </div>

      {/* indicadores rápidos */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Nivel de Petróleo</CardTitle>
            <Droplets className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{petroleumLevel.toLocaleString('es-CL')} L</div>
            <p className="text-xs text-muted-foreground">
              {petroleumPercentage.toFixed(1)}% de la capacidad total
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Valor del Inventario</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">$9.850.000</div>
            <p className="text-xs text-muted-foreground">
              Calculado en base a costos promedio
            </p>
          </CardContent>
        </Card>
      </div>

      {/* botón registrar movimiento */}
      <div className="flex items-center justify-end space-x-2">
        <Dialog open={isMovementDialogOpen} onOpenChange={setIsMovementDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <ArrowRightLeft className="mr-2 h-4 w-4" />
              Registrar Movimiento
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Registrar Movimiento de Material</DialogTitle>
              <DialogDescription>
                Completa el formulario para registrar una entrada o salida de material.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleMovement}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                {/* tipo */}
                <div className="space-y-4">
                  <Label>Tipo de Movimiento</Label>
                  <RadioGroup defaultValue="Entrada" name="type" className="flex gap-4">
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Entrada" id="type-entrada" />
                      <Label htmlFor="type-entrada">Entrada</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Salida" id="type-salida" />
                      <Label htmlFor="type-salida">Salida</Label>
                    </div>
                  </RadioGroup>
                </div>

                {/* material */}
                <div className="space-y-2">
                  <Label htmlFor="materialId">Material</Label>
                  <Select name="materialId" required>
                    <SelectTrigger id="materialId">
                      <SelectValue placeholder="Selecciona un material" />
                    </SelectTrigger>
                    <SelectContent>
                      {materials.map(m => (
                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* cantidad */}
                <div className="space-y-2">
                  <Label htmlFor="quantity">Cantidad</Label>
                  <Input id="quantity" name="quantity" type="number" required placeholder="0"/>
                </div>

                {/* unidad */}
                <div className="space-y-2">
                  <Label htmlFor="unit">Unidad de Medida</Label>
                  <Select name="unit" required>
                    <SelectTrigger id="unit">
                      <SelectValue placeholder="Selecciona una unidad"/>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Litros">Litros</SelectItem>
                      <SelectItem value="Sacos">Sacos</SelectItem>
                      <SelectItem value="Kg">Kg</SelectItem>
                      <SelectItem value="Cajas">Cajas</SelectItem>
                      <SelectItem value="Unidad">Unidad</SelectItem>
                      <SelectItem value="Otro">Otro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* responsable */}
                <div className="space-y-2">
                  <Label htmlFor="user">Responsable</Label>
                  <Input id="user" name="user" required placeholder="Nombre del responsable"/>
                </div>

                {/* sector */}
                <div className="space-y-2">
                  <Label htmlFor="sector">Sector</Label>
                  <Input id="sector" name="sector" placeholder="Ej: Bodega Central"/>
                </div>

                {/* etapa */}
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="etapa">Etapa</Label>
                  <Select name="etapa">
                    <SelectTrigger id="etapa">
                      <SelectValue placeholder="Etapa del proyecto (opcional)"/>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="excavaciones">Excavaciones</SelectItem>
                      <SelectItem value="trazados">Trazados</SelectItem>
                      <SelectItem value="obra gruesa">Obra Gruesa</SelectItem>
                      <SelectItem value="terminaciones">Terminaciones</SelectItem>
                      <SelectItem value="instalaciones">Instalaciones</SelectItem>
                    </SelectContent>
                  </Select>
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

      {/* stock y movimientos */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Stock de Materiales</CardTitle>
            <CardDescription>
              Listado de materiales y su cantidad actual en bodega.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Material</TableHead>
                  <TableHead>Unidad</TableHead>
                  <TableHead className="text-right">Stock Actual</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {materials.map((material) => (
                  <TableRow key={material.id}>
                    <TableCell className="font-medium">{material.name}</TableCell>
                    <TableCell>{material.unit}</TableCell>
                    <TableCell className="text-right font-bold">{material.stock.toLocaleString('es-CL')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <History className="h-5 w-5" />
              <CardTitle>Historial de Movimientos</CardTitle>
            </div>
            <CardDescription>
              Últimas entradas y salidas de materiales.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Material</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Cantidad</TableHead>
                  <TableHead>Fecha</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.slice(0, 10).map((mov) => (
                  <TableRow key={mov.id}>
                    <TableCell className="font-medium">{mov.materialName}</TableCell>
                    <TableCell>
                      <Badge variant={mov.type === "Entrada" ? "default" : "secondary"}>
                        {mov.type}
                      </Badge>
                    </TableCell>
                    <TableCell>{mov.type === "Entrada" ? "+" : "-"}{mov.quantity.toLocaleString('es-CL')} {mov.unit}</TableCell>
                    <TableCell>{format(mov.date.toDate(), "P p", { locale: es })}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
