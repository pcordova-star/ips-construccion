
"use client";

import * as React from "react";
import {
  collection,
  getDocs,
  query,
  Timestamp,
  QueryDocumentSnapshot,
  updateDoc,
  doc,
  DocumentData,
  where,
  addDoc,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Wrench,
  MoreVertical,
  History,
  Filter,
  Truck,
  CheckCircle,
  AlertCircle,
  Settings2,
  PlusCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { format, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import { DatePicker } from "@/components/shared/date-picker";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Obra } from "../obras/page";


type EquipmentStatus = "Operativo" | "En Mantención" | "Fuera de Servicio";
type FuelType = "Diesel" | "Gasolina" | "Eléctrico" | "No Aplica";

type Equipment = {
  id: string;
  detail: string;
  category: string;
  status: EquipmentStatus;
  obraId?: string;
  // New detailed fields
  patent?: string; // Inscripción
  brand?: string;
  model?: string;
  motorNumber?: string;
  chassisNumber?: string;
  color?: string;
  fuelType?: FuelType;
  mileage?: number;
  hours?: number;
  year?: string;
  // Maintenance
  lastMaintenance?: Timestamp;
  nextMaintenance?: Timestamp;
  // Enriched data
  obraName?: string;
};

const getDynamicStatus = (equipment: Omit<Equipment, 'status'>): EquipmentStatus => {
    if (equipment.status !== 'Operativo') return equipment.status;
    if (!equipment.nextMaintenance) return "Operativo";
    const daysUntilMaintenance = differenceInDays(equipment.nextMaintenance.toDate(), new Date());
    if (daysUntilMaintenance < 0) return "En Mantención"; // Or a new status like "Mantenimiento Vencido"
    if (daysUntilMaintenance <= 7) return "Operativo"; // Could be "Próximo a Mantención"
    return "Operativo";
}

const statusVariant: { [key in EquipmentStatus]: { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ElementType, label: string } } = {
  "Operativo": { variant: "default", icon: CheckCircle, label: "Operativo" },
  "En Mantención": { variant: "outline", icon: Wrench, label: "En Mantención" },
  "Fuera de Servicio": { variant: "secondary", icon: XCircle, label: "Fuera de Servicio" },
};

const equipmentCategories = ["Equipos", "Vehículos", "Maquinaria"];
const fuelTypes: FuelType[] = ["Diesel", "Gasolina", "Eléctrico", "No Aplica"];


export default function EquiposPage() {
  const [equipos, setEquipos] = React.useState<Equipment[]>([]);
  const [obras, setObras] = React.useState<Pick<Obra, 'id' | 'name'>[]>([]);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [editingEquipo, setEditingEquipo] = React.useState<Equipment | null>(null);
  const { toast } = useToast();

  const fetchAllData = React.useCallback(async () => {
    try {
      const obrasQuery = query(collection(db, "obras"), orderBy("name"));
      const obrasSnapshot = await getDocs(obrasQuery);
      const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name })) as Pick<Obra, 'id' | 'name'>[];
      setObras(obrasList);

      const equipoSnapshot = await getDocs(query(collection(db, "equipos"), orderBy("category")));
      const equiposList = equipoSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => {
          const data = doc.data();
          const obraName = obrasList.find(o => o.id === data.obraId)?.name;
          return {
            id: doc.id,
            ...data,
            obraName: obraName || 'Bodega Central',
          };
        }
      ) as Equipment[];
      setEquipos(equiposList);

    } catch (error) {
      console.error("Error fetching data:", error);
      toast({ title: "Error", description: "No se pudieron cargar los datos.", variant: "destructive" });
    }
  }, [toast]);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const openFormDialog = (equipo: Equipment | null = null) => {
    setEditingEquipo(equipo);
    setIsFormDialogOpen(true);
  }
  
  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    const data = Object.fromEntries(formData.entries());

    if (!data.category || !data.detail) {
        toast({title: "Error", description: "Categoría y Detalle son campos requeridos.", variant: "destructive"});
        return;
    }

    const equipoData: Partial<Equipment> = {
        category: data.category as string,
        detail: data.detail as string,
        status: data.status as EquipmentStatus,
        obraId: data.obraId as string || undefined,
        patent: data.patent as string,
        brand: data.brand as string,
        model: data.model as string,
        motorNumber: data.motorNumber as string,
        chassisNumber: data.chassisNumber as string,
        color: data.color as string,
        fuelType: data.fuelType as FuelType,
        year: data.year as string,
        mileage: Number(data.mileage) || 0,
        hours: Number(data.hours) || 0,
        lastMaintenance: data.lastMaintenance ? Timestamp.fromDate(new Date(data.lastMaintenance as string)) : undefined,
        nextMaintenance: data.nextMaintenance ? Timestamp.fromDate(new Date(data.nextMaintenance as string)) : undefined,
    };

    try {
        if (editingEquipo) {
            const equipoRef = doc(db, "equipos", editingEquipo.id);
            await updateDoc(equipoRef, equipoData);
            toast({ title: "Éxito", description: "El equipo ha sido actualizado." });
        } else {
            await addDoc(collection(db, "equipos"), { ...equipoData, createdAt: Timestamp.now() });
            toast({ title: "Éxito", description: "Nuevo equipo registrado correctamente." });
        }
        await fetchAllData();
        setIsFormDialogOpen(false);
        setEditingEquipo(null);
    } catch (error) {
        console.error("Error saving equipo: ", error);
        toast({ title: "Error", description: "No se pudo guardar el equipo.", variant: "destructive" });
    }
  };


  const statusCounts = React.useMemo(() => {
    return equipos.reduce((acc, eq) => {
        const status = eq.status;
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {} as Record<EquipmentStatus, number>);
  }, [equipos]);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Gestión de Equipos y Maquinaria
        </h2>
        <p className="text-muted-foreground">
          Control, mantención y asignación de los activos de la obra.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Object.entries(statusVariant).map(([status, config]) => (
            <Card key={status}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{config.label}</CardTitle>
                <config.icon className="h-4 w-4 text-muted-foreground"/>
                </CardHeader>
                <CardContent>
                <div className="text-2xl font-bold">{statusCounts[status as EquipmentStatus] || 0}</div>
                </CardContent>
            </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
                <CardTitle>Listado Maestro de Equipos</CardTitle>
                <CardDescription>Inventario de toda la maquinaria, vehículos y equipos.</CardDescription>
            </div>
             <div className="flex flex-col md:flex-row md:items-center gap-2">
                <div className="relative">
                    <Filter className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Filtrar equipo..." className="pl-8 w-full md:w-64"/>
                </div>
                 <Button onClick={() => openFormDialog()}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Agregar Equipo
                 </Button>
            </div>
        </CardHeader>
        <CardContent>
            <Table>
            <TableHeader>
                <TableRow>
                <TableHead>Equipo</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead>Obra Asignada</TableHead>
                <TableHead>Próximo Mant.</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {equipos.map((equipo) => {
                const statusInfo = statusVariant[equipo.status];
                return (
                    <TableRow key={equipo.id}>
                    <TableCell className="font-medium">{equipo.detail}</TableCell>
                    <TableCell>{equipo.category}</TableCell>
                    <TableCell>
                        <Badge variant={equipo.obraId ? 'default' : 'secondary'}>{equipo.obraName}</Badge>
                    </TableCell>
                    <TableCell>{equipo.nextMaintenance ? format(equipo.nextMaintenance.toDate(), "dd-MM-yyyy", { locale: es }) : 'N/A'}</TableCell>
                    <TableCell>
                        <Badge variant={statusInfo.variant}>
                        <statusInfo.icon className="mr-1 h-3 w-3" />
                        {statusInfo.label}
                        </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Abrir menú</span>
                                <MoreVertical className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onSelect={() => openFormDialog(equipo)}><Wrench className="mr-2 h-4 w-4"/>Ver / Editar Ficha</DropdownMenuItem>
                                <DropdownMenuItem><History className="mr-2 h-4 w-4"/>Ver Historial</DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                    </TableRow>
                );
                })}
            </TableBody>
            </Table>
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={isFormDialogOpen} onOpenChange={(isOpen) => { if (!isOpen) setEditingEquipo(null); setIsFormDialogOpen(isOpen); }}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>{editingEquipo ? "Editar Ficha de Equipo" : "Registrar Nuevo Equipo"}</DialogTitle>
            <DialogDescription>
              Complete todos los campos para mantener un registro detallado del activo.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[70vh] p-1">
            <form onSubmit={handleFormSubmit} className="p-4" key={editingEquipo?.id || 'new'}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-4">
                <div className="space-y-2 lg:col-span-2">
                  <Label htmlFor="detail">Nombre / Detalle del Equipo</Label>
                  <Input id="detail" name="detail" required defaultValue={editingEquipo?.detail}/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="category">Categoría</Label>
                  <Select name="category" required defaultValue={editingEquipo?.category}>
                    <SelectTrigger><SelectValue placeholder="Selecciona..."/></SelectTrigger>
                    <SelectContent>{equipmentCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="patent">Inscripción / Patente</Label>
                  <Input id="patent" name="patent" defaultValue={editingEquipo?.patent} />
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="brand">Marca</Label>
                  <Input id="brand" name="brand" defaultValue={editingEquipo?.brand}/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="model">Modelo</Label>
                  <Input id="model" name="model" defaultValue={editingEquipo?.model}/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="year">Año</Label>
                  <Input id="year" name="year" type="number" defaultValue={editingEquipo?.year}/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="chassisNumber">N° Chasis</Label>
                  <Input id="chassisNumber" name="chassisNumber" defaultValue={editingEquipo?.chassisNumber}/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="motorNumber">N° Motor</Label>
                  <Input id="motorNumber" name="motorNumber" defaultValue={editingEquipo?.motorNumber}/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="color">Color</Label>
                  <Input id="color" name="color" defaultValue={editingEquipo?.color}/>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fuelType">Combustible</Label>
                  <Select name="fuelType" defaultValue={editingEquipo?.fuelType}>
                    <SelectTrigger><SelectValue placeholder="Selecciona..."/></SelectTrigger>
                    <SelectContent>{fuelTypes.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="mileage">Kilometraje</Label>
                  <Input id="mileage" name="mileage" type="number" defaultValue={editingEquipo?.mileage}/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="hours">Horas de Uso</Label>
                  <Input id="hours" name="hours" type="number" defaultValue={editingEquipo?.hours}/>
                </div>
                
                <div className="lg:col-span-3 border-t pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                     <div className="space-y-2">
                        <Label htmlFor="obraId">Obra Asignada</Label>
                        <Select name="obraId" defaultValue={editingEquipo?.obraId}>
                            <SelectTrigger><SelectValue placeholder="Bodega Central"/></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="">Bodega Central</SelectItem>
                                {obras.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="status">Estado Operativo</Label>
                        <Select name="status" required defaultValue={editingEquipo?.status || "Operativo"}>
                            <SelectTrigger><SelectValue/></SelectTrigger>
                            <SelectContent>
                                {Object.entries(statusVariant).map(([status, config]) => 
                                    <SelectItem key={status} value={status}>{config.label}</SelectItem>
                                )}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="lg:col-span-3 border-t pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                   <div className="space-y-2">
                    <Label htmlFor="lastMaintenance">Última Mantención</Label>
                    <DatePicker name="lastMaintenance" defaultDate={editingEquipo?.lastMaintenance?.toDate()} className="w-full"/>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nextMaintenance">Próxima Mantención</Label>
                    <DatePicker name="nextMaintenance" defaultDate={editingEquipo?.nextMaintenance?.toDate()} className="w-full"/>
                  </div>
                </div>

              </div>
              <DialogFooter className="mt-4">
                <Button type="button" variant="outline" onClick={() => setIsFormDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar Equipo</Button>
              </DialogFooter>
            </form>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}

