"use client";

import * as React from "react";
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
  PlusCircle,
  Wrench,
  MoreVertical,
  History,
  Filter,
  Truck,
  CheckCircle,
  AlertCircle,
  Settings2,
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
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/shared/date-picker";

type EquipmentStatus = "Operativo" | "En Mantenimiento" | "Requiere Calibración" | "Fuera de Servicio";

type Equipment = {
  id: string;
  name: string;
  category: string;
  serialNumber: string;
  location: string;
  status: EquipmentStatus;
  lastMaintenance: Timestamp;
  nextMaintenance: Timestamp;
};

const statusVariant: { [key in EquipmentStatus]: { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ElementType, label: string } } = {
  "Operativo": { variant: "default", icon: CheckCircle, label: "Operativo" },
  "En Mantenimiento": { variant: "outline", icon: Wrench, label: "En Mantenimiento" },
  "Requiere Calibración": { variant: "destructive", icon: AlertCircle, label: "Requiere Calibración" },
  "Fuera de Servicio": { variant: "secondary", icon: AlertCircle, label: "Fuera de Servicio" },
};

export default function EquiposPage() {
  const [equipos, setEquipos] = React.useState<Equipment[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);

  const fetchEquipos = async () => {
    try {
      const equiposCol = collection(db, "equipos");
      const equipoSnapshot = await getDocs(query(equiposCol));
      const equiposList = equipoSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => ({
          id: doc.id,
          ...doc.data(),
          lastMaintenance: doc.data().lastMaintenance as Timestamp,
          nextMaintenance: doc.data().nextMaintenance as Timestamp,
        })
      ) as Equipment[];
      setEquipos(equiposList);
    } catch (error) {
      console.error("Error fetching equipos:", error);
    }
  };

  React.useEffect(() => {
    fetchEquipos();
  }, []);

  const handleAddEquipo = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const category = formData.get("category") as string;
    const serialNumber = formData.get("serialNumber") as string;
    const location = formData.get("location") as string;
    const lastMaintenanceString = formData.get("lastMaintenance") as string;
    const nextMaintenanceString = formData.get("nextMaintenance") as string;

    if (!name || !category || !serialNumber || !location || !lastMaintenanceString || !nextMaintenanceString) return;

    const lastMaintenanceTimestamp = Timestamp.fromDate(new Date(lastMaintenanceString));
    const nextMaintenanceTimestamp = Timestamp.fromDate(new Date(nextMaintenanceString));

    try {
      const newEquipoData = {
        name,
        category,
        serialNumber,
        location,
        status: "Operativo" as EquipmentStatus,
        lastMaintenance: lastMaintenanceTimestamp,
        nextMaintenance: nextMaintenanceTimestamp,
      };

      await addDoc(collection(db, "equipos"), newEquipoData);
      await fetchEquipos();

      setIsAddDialogOpen(false);
      form.reset();
    } catch (error) {
      console.error("Error adding equipo:", error);
      alert("Hubo un error al agregar el equipo. Inténtalo de nuevo.");
    }
  };

  const statusCounts = React.useMemo(() => {
    return equipos.reduce((acc, eq) => {
        acc[eq.status] = (acc[eq.status] || 0) + 1;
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
          Control, mantención y calibración de los activos de la obra.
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
                <CardDescription>Inventario de toda la maquinaria y equipos en faena.</CardDescription>
            </div>
             <div className="flex flex-col md:flex-row md:items-center gap-2">
                <div className="relative">
                    <Filter className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Filtrar equipo..." className="pl-8 w-full md:w-64"/>
                </div>
                <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Agregar Equipo
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>Agregar Nuevo Equipo</DialogTitle>
                            <DialogDescription>
                                Completa el formulario para registrar un nuevo equipo o maquinaria.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleAddEquipo}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nombre del Equipo</Label>
                                    <Input id="name" name="name" required placeholder="Ej: Betonera, Torre de Iluminación"/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="category">Categoría</Label>
                                    <Select name="category" required>
                                        <SelectTrigger id="category">
                                            <SelectValue placeholder="Selecciona una categoría" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Maquinaria Pesada">Maquinaria Pesada</SelectItem>
                                            <SelectItem value="Equipos Menores">Equipos Menores</SelectItem>
                                            <SelectItem value="Herramientas Eléctricas">Herramientas Eléctricas</SelectItem>
                                            <SelectItem value="Equipos de Medición">Equipos de Medición</SelectItem>
                                            <SelectItem value="Vehículos">Vehículos</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="serialNumber">N° Serie / Patente</Label>
                                    <Input id="serialNumber" name="serialNumber" required/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="location">Ubicación Actual</Label>
                                    <Input id="location" name="location" required placeholder="Ej: Bodega Central, Sector A..."/>
                                </div>
                                 <div className="space-y-2">
                                    <Label htmlFor="lastMaintenance">Último Mantenimiento</Label>
                                    <DatePicker name="lastMaintenance" />
                                </div>
                                 <div className="space-y-2">
                                    <Label htmlFor="nextMaintenance">Próximo Mantenimiento</Label>
                                    <DatePicker name="nextMaintenance" />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
                                <Button type="submit">Guardar Equipo</Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </CardHeader>
        <CardContent>
            <Table>
            <TableHeader>
                <TableRow>
                <TableHead>Equipo</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead>N° Serie</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Último Mant.</TableHead>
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
                    <TableCell className="font-medium">{equipo.name}</TableCell>
                    <TableCell>{equipo.category}</TableCell>
                    <TableCell>{equipo.serialNumber}</TableCell>
                    <TableCell>{equipo.location}</TableCell>
                    <TableCell>{format(equipo.lastMaintenance.toDate(), "dd-MM-yyyy", { locale: es })}</TableCell>
                    <TableCell>{format(equipo.nextMaintenance.toDate(), "dd-MM-yyyy", { locale: es })}</TableCell>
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
                                <DropdownMenuItem><Wrench className="mr-2 h-4 w-4"/>Registrar Mantención</DropdownMenuItem>
                                <DropdownMenuItem><Settings2 className="mr-2 h-4 w-4"/>Registrar Calibración</DropdownMenuItem>
                                <DropdownMenuItem><Truck className="mr-2 h-4 w-4"/>Actualizar Ubicación</DropdownMenuItem>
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
    </div>
  );
}
