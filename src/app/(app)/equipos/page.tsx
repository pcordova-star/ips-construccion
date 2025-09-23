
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

type EquipmentStatus = "Operativo" | "En Mantenimiento" | "Requiere Calibración" | "Fuera de Servicio" | "Próximo a Mantención";

type Equipment = {
  id: string;
  detail: string;
  category: string;
  year?: string;
  machineType?: string;
  status: EquipmentStatus;
  lastMaintenance?: Timestamp;
  nextMaintenance?: Timestamp;
  patent?: string;
  brand?: string;
};

const getStatus = (equipment: Omit<Equipment, 'status'>): EquipmentStatus => {
    if (!equipment.nextMaintenance) return "Operativo";

    const daysUntilMaintenance = differenceInDays(equipment.nextMaintenance.toDate(), new Date());

    if (daysUntilMaintenance < 0) return "Requiere Calibración";
    if (daysUntilMaintenance <= 7) return "Próximo a Mantención";
    
    return "Operativo";
}


const statusVariant: { [key in EquipmentStatus]: { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ElementType, label: string } } = {
  "Operativo": { variant: "default", icon: CheckCircle, label: "Operativo" },
  "En Mantenimiento": { variant: "outline", icon: Wrench, label: "En Mantenimiento" },
  "Requiere Calibración": { variant: "destructive", icon: AlertCircle, label: "Requiere Mantención" },
  "Próximo a Mantención": { variant: "outline", icon: Wrench, label: "Próximo a Mantención" },
  "Fuera de Servicio": { variant: "secondary", icon: AlertCircle, label: "Fuera de Servicio" },
};

const equipmentCategories = [
    "Equipos",
    "Vehículos",
    "Maquinaria",
];

const machineTypes = [
    "Retroexcavadora",
    "Excavadora",
    "Camión",
    "Minicargador"
];


export default function EquiposPage() {
  const [equipos, setEquipos] = React.useState<Equipment[]>([]);
  const [isMaintenanceDialogOpen, setIsMaintenanceDialogOpen] = React.useState(false);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [selectedEquipo, setSelectedEquipo] = React.useState<Equipment | null>(null);
  const [lastMaintenanceDate, setLastMaintenanceDate] = React.useState<Date | undefined>();
  const [nextMaintenanceDate, setNextMaintenanceDate] = React.useState<Date | undefined>();
  const [selectedCategory, setSelectedCategory] = React.useState<string>("");

  const { toast } = useToast();

  const fetchEquipos = React.useCallback(async () => {
    try {
      const itemsCol = collection(db, "inventoryItems");
      const q = query(itemsCol, where("category", "in", ["Equipos", "Maquinaria", "Vehículos"]));
      const equipoSnapshot = await getDocs(q);
      
      const equiposList = equipoSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => {
          const data = doc.data() as Omit<Equipment, 'id' | 'status'>;
          return {
            id: doc.id,
            ...data,
            status: getStatus(data),
          };
        }
      ) as Equipment[];
      setEquipos(equiposList.sort((a,b) => (a.nextMaintenance?.toMillis() || 0) - (b.nextMaintenance?.toMillis() || 0) ));
    } catch (error) {
      console.error("Error fetching equipos:", error);
    }
  }, []);

  React.useEffect(() => {
    fetchEquipos();
  }, [fetchEquipos]);

  const openMaintenanceDialog = (equipo: Equipment) => {
    setSelectedEquipo(equipo);
    setLastMaintenanceDate(equipo.lastMaintenance?.toDate());
    setNextMaintenanceDate(equipo.nextMaintenance?.toDate());
    setIsMaintenanceDialogOpen(true);
  }
  
    const handleAddEquipo = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    const category = formData.get("category") as string;
    const detail = formData.get("detail") as string;
    const patent = formData.get("patent") as string | undefined;
    const brand = formData.get("brand") as string | undefined;
    const year = formData.get("year") as string | undefined;
    const machineType = formData.get("machineType") as string | undefined;
    
    const lastMaintenanceString = formData.get("lastMaintenance") as string;
    const nextMaintenanceString = formData.get("nextMaintenance") as string;
    
    if (!category || !detail) {
        alert("Por favor, completa todos los campos requeridos.");
        return;
    }

    const newEquipoData: any = {
        category,
        detail,
        stock: 1, // Equipment is always unique
        unit: 'un', // unit is always 1 for equipment
        unitCost: 0, // Cost is handled differently
        createdAt: Timestamp.now(),
    };
    
    if (category === 'Vehículos') {
        newEquipoData.patent = patent || "";
        newEquipoData.brand = brand || "";
        newEquipoData.year = year || "";
    }
    if (category === 'Maquinaria') {
        newEquipoData.year = year || "";
        newEquipoData.machineType = machineType || "";
    }

    if(lastMaintenanceString) newEquipoData.lastMaintenance = Timestamp.fromDate(new Date(lastMaintenanceString));
    if(nextMaintenanceString) newEquipoData.nextMaintenance = Timestamp.fromDate(new Date(nextMaintenanceString));


    try {
        await addDoc(collection(db, "inventoryItems"), newEquipoData);
        await fetchEquipos();
        setIsAddDialogOpen(false);
        form.reset();
        setSelectedCategory("");
    } catch (error) {
        console.error("Error adding equipo: ", error);
        alert("Hubo un error al registrar el equipo.");
    }
  };


  const handleMaintenanceSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedEquipo || !lastMaintenanceDate || !nextMaintenanceDate) return;

    try {
        const equipoRef = doc(db, "inventoryItems", selectedEquipo.id);
        await updateDoc(equipoRef, {
            lastMaintenance: Timestamp.fromDate(lastMaintenanceDate),
            nextMaintenance: Timestamp.fromDate(nextMaintenanceDate),
        });

        // Enviar notificación por correo
        await addDoc(collection(db, "mail"), {
            to: ['admin@example.com'], // Reemplazar con el correo del encargado de mantenciones
            message: {
                subject: `Alerta de Mantención Programada: ${selectedEquipo.detail}`,
                html: `
                    <h1>Alerta de Mantención de Equipo</h1>
                    <p>Se ha registrado o actualizado una fecha de mantención para el siguiente equipo:</p>
                    <ul>
                        <li><strong>Equipo:</strong> ${selectedEquipo.detail}</li>
                        <li><strong>Categoría:</strong> ${selectedEquipo.category}</li>
                        <li><strong>Última Mantención:</strong> ${format(lastMaintenanceDate, 'dd-MM-yyyy')}</li>
                        <li><strong>Próxima Mantención:</strong> ${format(nextMaintenanceDate, 'dd-MM-yyyy')}</li>
                    </ul>
                    <p>Por favor, coordine las acciones necesarias.</p>
                `,
            },
        });
        
        await fetchEquipos();
        setIsMaintenanceDialogOpen(false);
        setSelectedEquipo(null);
        toast({
            title: "Mantención Registrada",
            description: "Se ha actualizado la fecha de mantención y enviado una notificación.",
        });

    } catch (error) {
        console.error("Error updating maintenance:", error);
        toast({
            title: "Error",
            description: "No se pudo registrar la mantención.",
            variant: "destructive"
        });
    }
  }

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
        {Object.entries(statusVariant)
            .filter(([status]) => status !== 'En Mantenimiento' && status !== 'Fuera de Servicio' )
            .map(([status, config]) => (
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
                 <Dialog open={isAddDialogOpen} onOpenChange={(isOpen) => {
                    if(!isOpen) setSelectedCategory("");
                    setIsAddDialogOpen(isOpen);
                 }}>
                    <DialogTrigger asChild>
                        <Button>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Agregar Equipo
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-2xl">
                        <DialogHeader>
                        <DialogTitle>Registrar Nuevo Equipo o Maquinaria</DialogTitle>
                        <DialogDescription>
                            Completa el formulario para agregar un nuevo activo.
                        </DialogDescription>
                        </DialogHeader>
                        <ScrollArea className="max-h-[70vh] p-1">
                        <form onSubmit={handleAddEquipo} className="p-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                                <div className="space-y-2 md:col-span-2">
                                    <Label htmlFor="category">Categoría</Label>
                                    <Select name="category" required onValueChange={setSelectedCategory}>
                                        <SelectTrigger id="category">
                                            <SelectValue placeholder="Selecciona una categoría" />
                                        </SelectTrigger>
                                        <SelectContent>
                                        {equipmentCategories.map(cat => (
                                            <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                        ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2 md:col-span-2">
                                    <Label htmlFor="detail">Detalle / Nombre del Equipo</Label>
                                    <Input id="detail" name="detail" required placeholder="Ej: Retroexcavadora CAT 420F, Camioneta Toyota Hilux..."/>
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
                                
                                <div className="space-y-2">
                                    <Label htmlFor="lastMaintenance">Última Mantención</Label>
                                    <DatePicker name="lastMaintenance" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="nextMaintenance">Próxima Mantención</Label>
                                    <DatePicker name="nextMaintenance" />
                                </div>

                            </div>
                            <DialogFooter className="mt-4">
                                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
                                <Button type="submit">Guardar Equipo</Button>
                            </DialogFooter>
                        </form>
                        </ScrollArea>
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
                    <TableCell className="font-medium">{equipo.detail}</TableCell>
                    <TableCell>{equipo.category}</TableCell>
                    <TableCell>{equipo.lastMaintenance ? format(equipo.lastMaintenance.toDate(), "dd-MM-yyyy", { locale: es }) : 'N/A'}</TableCell>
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
                                <DropdownMenuItem onSelect={() => openMaintenanceDialog(equipo)}><Wrench className="mr-2 h-4 w-4"/>Registrar Mantención</DropdownMenuItem>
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

      <Dialog open={isMaintenanceDialogOpen} onOpenChange={setIsMaintenanceDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Registrar Mantención</DialogTitle>
                <DialogDescription>
                  Equipo: {selectedEquipo?.detail}
                </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[70vh] p-1">
            <form onSubmit={handleMaintenanceSubmit} className="p-4">
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="lastMaintenance" className="text-right">
                        Última Mantención
                        </Label>
                        <DatePicker name="lastMaintenance" defaultDate={selectedEquipo?.lastMaintenance?.toDate()} onSelect={setLastMaintenanceDate} className="col-span-3"/>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="nextMaintenance" className="text-right">
                        Próxima Mantención
                        </Label>
                         <DatePicker name="nextMaintenance" defaultDate={selectedEquipo?.nextMaintenance?.toDate()} onSelect={setNextMaintenanceDate} className="col-span-3"/>
                    </div>
                </div>
                <DialogFooter className="mt-4">
                    <Button type="button" variant="outline" onClick={() => setIsMaintenanceDialogOpen(false)}>Cancelar</Button>
                    <Button type="submit" disabled={!lastMaintenanceDate || !nextMaintenanceDate}>Guardar</Button>
                </DialogFooter>
            </form>
            </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );
}

    