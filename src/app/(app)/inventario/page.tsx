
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
    PlusCircle,
    Package,
    TriangleAlert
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
  addDoc,
  DocumentData,
  QueryDocumentSnapshot,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import Link from "next/link";
import { DatePicker } from "@/components/shared/date-picker";
import { format } from 'date-fns';
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatCurrency, parseCurrency } from "@/lib/utils";

type InventoryItem = {
  id: string;
  category: string;
  detail: string;
  patent?: string;
  brand?: string;
  year?: string;
  machineType?: string;
  stock: number;
  unit: string;
  unitCost: number;
  lastMaintenance?: Timestamp;
  nextMaintenance?: Timestamp;
};

const itemCategories = [
    "Herramientas",
    "Material",
    "Equipos",
    "EPP",
    "Herramientas Menores",
    "Vehículos",
    "Maquinaria",
    "Otro"
];

const machineTypes = [
    "Retroexcavadora",
    "Excavadora",
    "Camión",
    "Minicargador"
];

export default function InventarioPage() {
  const [items, setItems] = React.useState<InventoryItem[]>([]);
  const [isItemDialogOpen, setIsItemDialogOpen] = React.useState(false);
  const [selectedCategory, setSelectedCategory] = React.useState<string>("");
  const [unitCost, setUnitCost] = React.useState("");

  const fetchAllData = React.useCallback(async () => {
    const itemsCol = collection(db, "inventoryItems");
    const itemSnapshot = await getDocs(query(itemsCol, orderBy("category")));
    const itemsList = itemSnapshot.docs.map(
      (doc: QueryDocumentSnapshot<DocumentData>) => ({
        id: doc.id,
        ...doc.data(),
      })
    ) as InventoryItem[];
    setItems(itemsList);
  }, []);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleAddItem = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    const category = formData.get("category") as string;
    const detail = formData.get("detail") as string;
    const patent = formData.get("patent") as string | undefined;
    const brand = formData.get("brand") as string | undefined;
    const year = formData.get("year") as string | undefined;
    const machineType = formData.get("machineType") as string | undefined;
    const initialStock = Number(formData.get("stock") as string);
    const unit = formData.get("unit") as string;
    const parsedUnitCost = parseCurrency(formData.get("unitCost") as string);
    
    const lastMaintenanceString = formData.get("lastMaintenance") as string;
    const nextMaintenanceString = formData.get("nextMaintenance") as string;
    
    if (!category || !detail || isNaN(initialStock) || !unit || isNaN(parsedUnitCost)) {
        alert("Por favor, completa todos los campos requeridos.");
        return;
    }

    const newItemData: any = {
        category,
        detail,
        stock: initialStock,
        unit,
        unitCost: parsedUnitCost,
        createdAt: Timestamp.now(),
    };
    
    if (category === 'Vehículos') {
        newItemData.patent = patent || "";
        newItemData.brand = brand || "";
        newItemData.year = year || "";
    }
    if (category === 'Maquinaria') {
        newItemData.year = year || "";
        newItemData.machineType = machineType || "";
    }
    if (category === 'Equipos' || category === 'Maquinaria' || category === 'Vehículos') {
        if(lastMaintenanceString) newItemData.lastMaintenance = Timestamp.fromDate(new Date(lastMaintenanceString));
        if(nextMaintenanceString) newItemData.nextMaintenance = Timestamp.fromDate(new Date(nextMaintenanceString));
    }


    try {
        await addDoc(collection(db, "inventoryItems"), newItemData);
        await fetchAllData();
        setIsItemDialogOpen(false);
        form.reset();
        setSelectedCategory("");
        setUnitCost("");
    } catch (error) {
        console.error("Error adding item: ", error);
        alert("Hubo un error al registrar el item.");
    }
  };
  
  const lowStockItems = React.useMemo(() => items.filter(item => item.stock <= 5 && (item.category === "Material" || item.category === "EPP")), [items]);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Gestión de Inventario
        </h2>
        <p className="text-muted-foreground">
          Control de items, herramientas, equipos y materiales en bodega.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Items Totales en Inventario</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{items.length}</div>
            <p className="text-xs text-muted-foreground">
              Tipos de items únicos registrados.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Items con Bajo Stock</CardTitle>
            <TriangleAlert className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{lowStockItems.length}</div>
            <p className="text-xs text-muted-foreground">
              Materiales y EPP que requieren reposición.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-end space-x-2">
         <Button variant="outline" asChild>
            <Link href="/inventario/movimientos">Asignar Recursos a Obra</Link>
         </Button>
         <Dialog open={isItemDialogOpen} onOpenChange={(isOpen) => {
            if(!isOpen) {
                setSelectedCategory("");
                setUnitCost("");
            }
            setIsItemDialogOpen(isOpen);
         }}>
            <DialogTrigger asChild>
                <Button>
                <PlusCircle className="mr-2 h-4 w-4" />
                Registrar Nuevo Item
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                <DialogTitle>Registrar Nuevo Item en Inventario</DialogTitle>
                <DialogDescription>
                    Completa el formulario para agregar un nuevo tipo de item al sistema.
                </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[70vh] p-1">
                <form onSubmit={handleAddItem} className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="category">Categoría</Label>
                            <Select name="category" required onValueChange={setSelectedCategory}>
                                <SelectTrigger id="category">
                                    <SelectValue placeholder="Selecciona una categoría" />
                                </SelectTrigger>
                                <SelectContent>
                                {itemCategories.map(cat => (
                                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="detail">Detalle / Nombre del Item</Label>
                            <Input id="detail" name="detail" required placeholder="Ej: Martillo de bola 20oz, Cemento Polpaico..."/>
                        </div>
                        
                        {selectedCategory === "Vehículos" && (
                             <>
                                <div className="space-y-2">
                                    <Label htmlFor="patent">Patente</Label>
                                    <Input id="patent" name="patent" required placeholder="Ej: ABCD-12"/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="brand">Marca</Label>
                                    <Input id="brand" name="brand" required placeholder="Ej: Toyota"/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="year">Año</Label>
                                    <Input id="year" name="year" type="number" required placeholder="Ej: 2023"/>
                                </div>
                            </>
                        )}
                        
                        {selectedCategory === "Maquinaria" && (
                             <>
                                <div className="space-y-2">
                                    <Label htmlFor="machineType">Tipo</Label>
                                     <Select name="machineType" required>
                                        <SelectTrigger id="machineType">
                                            <SelectValue placeholder="Selecciona un tipo" />
                                        </SelectTrigger>
                                        <SelectContent>
                                        {machineTypes.map(type => (
                                            <SelectItem key={type} value={type}>{type}</SelectItem>
                                        ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="year">Año</Label>
                                    <Input id="year" name="year" type="number" required placeholder="Ej: 2020"/>
                                </div>
                            </>
                        )}
                        
                        {(selectedCategory === "Equipos" || selectedCategory === "Maquinaria" || selectedCategory === "Vehículos") && (
                            <>
                                <div className="space-y-2">
                                    <Label htmlFor="lastMaintenance">Última Mantención</Label>
                                    <DatePicker name="lastMaintenance" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="nextMaintenance">Próxima Mantención</Label>
                                    <DatePicker name="nextMaintenance" />
                                </div>
                            </>
                        )}


                        <div className="space-y-2">
                            <Label htmlFor="stock">Stock Inicial</Label>
                            <Input id="stock" name="stock" type="number" required defaultValue={1} min={0}/>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="unit">Unidad de Medida</Label>
                            <Input id="unit" name="unit" required placeholder="Ej: Un, Kg, Litro, Caja..."/>
                        </div>
                        
                         <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="unitCost">Costo Unitario (CLP)</Label>
                            <Input 
                                id="unitCost" 
                                name="unitCost" 
                                value={unitCost} 
                                onChange={(e) => setUnitCost(formatCurrency(e.target.value))}
                                required 
                                placeholder="15.000"
                            />
                        </div>

                    </div>
                    <DialogFooter className="mt-4">
                        <Button type="button" variant="outline" onClick={() => setIsItemDialogOpen(false)}>Cancelar</Button>
                        <Button type="submit">Guardar Item</Button>
                    </DialogFooter>
                </form>
                </ScrollArea>
            </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Listado Maestro de Inventario</CardTitle>
            <CardDescription>
              Items disponibles en bodega y sus cantidades.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Categoría</TableHead>
                  <TableHead>Detalle</TableHead>
                  <TableHead>Especificaciones</TableHead>
                  <TableHead>Unidad</TableHead>
                  <TableHead>Costo Unit.</TableHead>
                  <TableHead className="text-right">Stock Actual</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                        <Badge variant="secondary">{item.category}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">{item.detail}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                        {item.category === 'Vehículos' && `Patente: ${item.patent} / Marca: ${item.brand} / Año: ${item.year}`}
                        {item.category === 'Maquinaria' && `Tipo: ${item.machineType} / Año: ${item.year}`}
                        {(item.category === 'Equipos' || item.category === 'Vehículos') && item.nextMaintenance && ` / Próx. Mant: ${format(item.nextMaintenance.toDate(), 'dd-MM-yyyy')}`}
                    </TableCell>
                    <TableCell>{item.unit}</TableCell>
                    <TableCell>${item.unitCost?.toLocaleString('es-CL')}</TableCell>
                    <TableCell className="text-right font-bold">{item.stock.toLocaleString('es-CL')}</TableCell>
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
