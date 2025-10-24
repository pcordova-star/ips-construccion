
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
  serverTimestamp,
  deleteDoc,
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
  CheckCircle,
  XCircle,
  PlusCircle,
  Loader2,
  CalendarDays,
  Trash2,
  Printer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { format, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import { DatePicker } from "@/components/shared/date-picker";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Obra } from "../obras/page";
import { suggestMaintenancePlan, SuggestMaintenanceOutput } from "@/ai/flows/suggest-maintenance";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";


type EquipmentStatus = "Operativo" | "En Mantención" | "Fuera de Servicio";
type FuelType = "Diesel" | "Gasolina" | "Eléctrico" | "No Aplica";

type MaintenanceRecord = {
    id: string;
    date: Timestamp;
    realizedBy: string;
    description: string;
    hours?: number;
    mileage?: number;
};

type Equipment = {
  id: string;
  detail: string;
  category: string;
  status: EquipmentStatus;
  obraId?: string;
  patent?: string; 
  brand?: string;
  model?: string;
  motorNumber?: string;
  chassisNumber?: string;
  color?: string;
  fuelType?: FuelType;
  mileage?: number;
  hours?: number;
  year?: string;
  lastMaintenance?: Timestamp;
  nextMaintenance?: Timestamp;
  maintenanceHistory?: MaintenanceRecord[];
  obraName?: string;
};

const statusVariant: { [key in EquipmentStatus]: { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ElementType, label: string } } = {
  "Operativo": { variant: "default", icon: CheckCircle, label: "Operativo" },
  "En Mantención": { variant: "outline", icon: Wrench, label: "En Mantención" },
  "Fuera de Servicio": { variant: "secondary", icon: XCircle, label: "Fuera de Servicio" },
};

const equipmentCategories = ["Equipos", "Vehículos", "Maquinaria", "Excavadora", "Retroexcavadora", "Rodillo Vibratorio", "Camioneta", "Camión Tolva"];
const fuelTypes: FuelType[] = ["Diesel", "Gasolina", "Eléctrico", "No Aplica"];


export default function EquiposPage() {
  const [equipos, setEquipos] = React.useState<Equipment[]>([]);
  const [obras, setObras] = React.useState<Pick<Obra, 'id' | 'name'>[]>([]);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [isMaintenanceDialogOpen, setIsMaintenanceDialogOpen] = React.useState(false);
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [editingEquipo, setEditingEquipo] = React.useState<Equipment | null>(null);
  const [maintenanceSuggestions, setMaintenanceSuggestions] = React.useState<SuggestMaintenanceOutput['suggestions']>([]);
  const [isAiLoading, setIsAiLoading] = React.useState(false);
  const [lastMaintenanceDate, setLastMaintenanceDate] = React.useState<Date | undefined>();
  const [nextMaintenanceDate, setNextMaintenanceDate] = React.useState<Date | undefined>();
  const [maintenanceDate, setMaintenanceDate] = React.useState<Date | undefined>(new Date());
  
  const { toast } = useToast();

  const fetchAllData = React.useCallback(async () => {
    try {
      const obrasQuery = query(collection(db, "obras"), orderBy("name"));
      const obrasSnapshot = await getDocs(obrasQuery);
      const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name })) as Pick<Obra, 'id' | 'name'>[];
      setObras(obrasList);

      const equipoSnapshot = await getDocs(query(collection(db, "equipos"), orderBy("category")));
      const equiposListPromises = equipoSnapshot.docs.map(
        async (doc: QueryDocumentSnapshot<DocumentData>) => {
          const data = doc.data();
          const obraName = obrasList.find(o => o.id === data.obraId)?.name;

          const historyQuery = query(collection(db, "equipos", doc.id, "maintenanceHistory"), orderBy("date", "desc"));
          const historySnapshot = await getDocs(historyQuery);
          const maintenanceHistory = historySnapshot.docs.map(d => ({ id: d.id, ...d.data() })) as MaintenanceRecord[];
          const lastMaintenance = maintenanceHistory.length > 0 ? historySnapshot.docs[0].data().date : data.lastMaintenance;


          return {
            id: doc.id,
            ...data,
            obraName: obraName || 'Bodega Central',
            maintenanceHistory,
            lastMaintenance
          } as Equipment;
        }
      );
      const equiposList = await Promise.all(equiposListPromises);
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
    setLastMaintenanceDate(equipo?.lastMaintenance?.toDate());
    setNextMaintenanceDate(equipo?.nextMaintenance?.toDate());
    setIsFormDialogOpen(true);
  }

  const openDeleteDialog = (equipo: Equipment) => {
    setEditingEquipo(equipo);
    setIsDeleteDialogOpen(true);
  };

  const openMaintenanceDialog = async (equipo: Equipment) => {
    setEditingEquipo(equipo);
    setMaintenanceDate(new Date());
    setIsMaintenanceDialogOpen(true);
    setIsAiLoading(true);
    try {
        const result = await suggestMaintenancePlan({ equipmentType: equipo.category });
        setMaintenanceSuggestions(result.suggestions);
    } catch (error) {
        console.error("AI suggestion error:", error);
        toast({ title: "Error de IA", description: "No se pudieron obtener las sugerencias de mantenimiento.", variant: "destructive" });
    } finally {
        setIsAiLoading(false);
    }
  }

  const openHistoryDialog = (equipo: Equipment) => {
      setEditingEquipo(equipo);
      setIsHistoryDialogOpen(true);
  }
  
  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    
    const equipoData: Partial<Omit<Equipment, 'id' | 'lastMaintenance' | 'nextMaintenance'>> & { [key: string]: any } = {
        category: (form.elements.namedItem("category") as HTMLSelectElement).value,
        detail: (form.elements.namedItem("detail") as HTMLInputElement).value,
        status: (form.elements.namedItem("status") as HTMLSelectElement).value as EquipmentStatus,
        obraId: (form.elements.namedItem("obraId") as HTMLSelectElement).value === 'bodega' ? undefined : (form.elements.namedItem("obraId") as HTMLSelectElement).value,
        patent: (form.elements.namedItem("patent") as HTMLInputElement).value,
        brand: (form.elements.namedItem("brand") as HTMLInputElement).value,
        model: (form.elements.namedItem("model") as HTMLInputElement).value,
        motorNumber: (form.elements.namedItem("motorNumber") as HTMLInputElement).value,
        chassisNumber: (form.elements.namedItem("chassisNumber") as HTMLInputElement).value,
        color: (form.elements.namedItem("color") as HTMLInputElement).value,
        fuelType: (form.elements.namedItem("fuelType") as HTMLSelectElement).value as FuelType,
        year: (form.elements.namedItem("year") as HTMLInputElement).value,
        mileage: Number((form.elements.namedItem("mileage") as HTMLInputElement).value) || 0,
        hours: Number((form.elements.namedItem("hours") as HTMLInputElement).value) || 0,
    };
    
    if (!equipoData.category || !equipoData.detail) {
        toast({title: "Error", description: "Categoría y Detalle son campos requeridos.", variant: "destructive"});
        return;
    }
    
    const finalData: Partial<Equipment> = { ...equipoData };
    if (lastMaintenanceDate) {
        finalData.lastMaintenance = Timestamp.fromDate(lastMaintenanceDate);
    }
    if (nextMaintenanceDate) {
        finalData.nextMaintenance = Timestamp.fromDate(nextMaintenanceDate);
    }


    try {
        if (editingEquipo) {
            const equipoRef = doc(db, "equipos", editingEquipo.id);
            await updateDoc(equipoRef, finalData);
            toast({ title: "Éxito", description: "El equipo ha sido actualizado." });
        } else {
            await addDoc(collection(db, "equipos"), { ...finalData, createdAt: Timestamp.now() });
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

  const handleMaintenanceSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingEquipo) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const realizedBy = formData.get('realizedBy') as string;
    const date = maintenanceDate || new Date();

    const hours = formData.get('hours') ? Number(formData.get('hours')) : editingEquipo.hours;
    const mileage = formData.get('mileage') ? Number(formData.get('mileage')) : editingEquipo.mileage;
    
    const nextMaintenanceDateStr = formData.get('nextMaintenance') as string;
    const nextMaintenanceDate = nextMaintenanceDateStr ? new Date(nextMaintenanceDateStr) : undefined;
    
    const selectedTasks = maintenanceSuggestions
        .filter((_, index) => formData.has(`task-${index}`))
        .map(s => s.task);
    
    const otherTasks = formData.get('otherTasks') as string;
    
    const description = [...selectedTasks, otherTasks].filter(Boolean).join('; ');

    if (!realizedBy || !description) {
        toast({title: "Error", description: "Debes indicar quién realizó la mantención y qué tareas se hicieron.", variant: "destructive"});
        return;
    }

    try {
        const equipoRef = doc(db, "equipos", editingEquipo.id);
        
        await addDoc(collection(db, "equipos", editingEquipo.id, "maintenanceHistory"), {
            date: Timestamp.fromDate(date),
            realizedBy,
            description,
            hours,
            mileage
        });

        const updateData: any = { 
            lastMaintenance: Timestamp.fromDate(date),
            hours,
            mileage,
        };
        if(nextMaintenanceDate) {
            updateData.nextMaintenance = Timestamp.fromDate(nextMaintenanceDate);
        }

        await updateDoc(equipoRef, updateData);

        toast({ title: "Éxito", description: "Mantención registrada correctamente."});
        setIsMaintenanceDialogOpen(false);
        setEditingEquipo(null);
        await fetchAllData();

    } catch (error) {
        console.error("Error saving maintenance: ", error);
        toast({ title: "Error", description: "No se pudo guardar el registro de mantención.", variant: "destructive" });
    }
  }
  
  const handleDeleteEquipo = async () => {
    if (!editingEquipo) return;
    try {
      await deleteDoc(doc(db, "equipos", editingEquipo.id));
      toast({ title: "Éxito", description: `El equipo "${editingEquipo.detail}" ha sido eliminado.` });
      await fetchAllData();
    } catch (error) {
      console.error("Error deleting equipo:", error);
      toast({ title: "Error", description: "No se pudo eliminar el equipo.", variant: "destructive" });
    } finally {
      setIsDeleteDialogOpen(false);
      setEditingEquipo(null);
    }
  };

  const handlePrintEquipo = () => {
    if (!editingEquipo) return;
    
    const doc = new jsPDF();
    const obraName = obras.find(o => o.id === editingEquipo.obraId)?.name || 'Bodega Central';

    doc.setFontSize(18);
    doc.text("Ficha de Equipo y Mantención", 14, 22);

    doc.setFontSize(12);
    doc.text(editingEquipo.detail, 14, 32);

    autoTable(doc, {
        startY: 40,
        head: [['Propiedad', 'Valor']],
        body: [
            ['Categoría', editingEquipo.category],
            ['Marca', editingEquipo.brand || 'N/A'],
            ['Modelo', editingEquipo.model || 'N/A'],
            ['Año', editingEquipo.year || 'N/A'],
            ['Patente', editingEquipo.patent || 'N/A'],
            ['N° Motor', editingEquipo.motorNumber || 'N/A'],
            ['N° Chasis', editingEquipo.chassisNumber || 'N/A'],
            ['Kilometraje', editingEquipo.mileage ? `${editingEquipo.mileage.toLocaleString('es-CL')} km` : 'N/A'],
            ['Horas de Uso', editingEquipo.hours ? `${editingEquipo.hours.toLocaleString('es-CL')} hrs` : 'N/A'],
            ['Obra Asignada', obraName],
            ['Estado Actual', editingEquipo.status],
            ['Última Mantención', editingEquipo.lastMaintenance ? format(editingEquipo.lastMaintenance.toDate(), 'dd-MM-yyyy') : 'N/A'],
            ['Próxima Mantención', editingEquipo.nextMaintenance ? format(editingEquipo.nextMaintenance.toDate(), 'dd-MM-yyyy') : 'N/A'],
        ],
        theme: 'striped'
    });

    let finalY = (doc as any).lastAutoTable.finalY + 10;
    
    if (editingEquipo.maintenanceHistory && editingEquipo.maintenanceHistory.length > 0) {
        doc.setFontSize(14);
        doc.text("Historial de Mantenciones", 14, finalY);

        autoTable(doc, {
            startY: finalY + 5,
            head: [['Fecha', 'Realizado Por', 'Descripción de Tareas']],
            body: editingEquipo.maintenanceHistory.map(record => [
                format(record.date.toDate(), 'dd-MM-yyyy'),
                record.realizedBy,
                record.description
            ]),
            theme: 'grid',
        });
    }

    doc.save(`Ficha_${editingEquipo.detail.replace(/ /g, '_')}.pdf`);
  }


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
                 <Button asChild variant="outline">
                    <Link href="/equipos/pauta-mantencion-preventiva">
                        <CalendarDays className="mr-2 h-4 w-4"/>
                        Ver Pauta de Mantención
                    </Link>
                 </Button>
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
                                <DropdownMenuItem onSelect={() => openMaintenanceDialog(equipo)}><PlusCircle className="mr-2 h-4 w-4"/>Registrar Mantención</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => openHistoryDialog(equipo)}><History className="mr-2 h-4 w-4"/>Ver Historial</DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onSelect={() => openDeleteDialog(equipo)} className="text-destructive focus:text-destructive">
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Eliminar Equipo
                                </DropdownMenuItem>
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
                        <Select name="obraId" defaultValue={editingEquipo?.obraId || 'bodega'}>
                            <SelectTrigger><SelectValue placeholder="Bodega Central"/></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="bodega">Bodega Central</SelectItem>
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
                    <DatePicker name="lastMaintenance" selected={lastMaintenanceDate} onSelect={setLastMaintenanceDate} className="w-full"/>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nextMaintenance">Próxima Mantención</Label>
                    <DatePicker name="nextMaintenance" selected={nextMaintenanceDate} onSelect={setNextMaintenanceDate} className="w-full"/>
                  </div>
                </div>

              </div>
              <DialogFooter className="mt-4 sm:justify-between">
                <Button type="button" variant="outline" onClick={handlePrintEquipo} disabled={!editingEquipo}>
                  <Printer className="mr-2 h-4 w-4"/>
                  Imprimir Ficha
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsFormDialogOpen(false)}>Cancelar</Button>
                  <Button type="submit">Guardar Equipo</Button>
                </div>
              </DialogFooter>
            </form>
          </ScrollArea>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isMaintenanceDialogOpen} onOpenChange={(isOpen) => { if (!isOpen) setEditingEquipo(null); setIsMaintenanceDialogOpen(isOpen); }}>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
                <DialogTitle>Registrar Nueva Mantención</DialogTitle>
                <DialogDescription>Equipo: <span className="font-semibold">{editingEquipo?.detail}</span></DialogDescription>
            </DialogHeader>
            <form onSubmit={handleMaintenanceSubmit}>
            <ScrollArea className="max-h-[60vh] p-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div className="space-y-2">
                        <Label htmlFor="date">Fecha de Mantención</Label>
                        <DatePicker name="date" selected={maintenanceDate} onSelect={setMaintenanceDate} className="w-full"/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="realizedBy">Realizada por</Label>
                        <Input id="realizedBy" name="realizedBy" required placeholder="Nombre o empresa"/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="hours">Horas de uso actuales</Label>
                        <Input id="hours" name="hours" type="number" defaultValue={editingEquipo?.hours}/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="mileage">Kilometraje actual</Label>
                        <Input id="mileage" name="mileage" type="number" defaultValue={editingEquipo?.mileage}/>
                    </div>
                 </div>
                 
                <div className="space-y-4 border-t pt-4">
                    <h4 className="font-semibold">Tareas de Mantenimiento Realizadas</h4>
                    <p className="text-sm text-muted-foreground">La IA sugiere las siguientes tareas para un(a) <span className="font-bold">{editingEquipo?.category}</span>. Selecciona las que apliquen.</p>
                    
                    {isAiLoading ? <Loader2 className="animate-spin" /> :
                        <div className="space-y-2">
                            {maintenanceSuggestions.map((suggestion, index) => (
                                <div key={index} className="flex items-center space-x-2">
                                    <Checkbox id={`task-${index}`} name={`task-${index}`} />
                                    <Label htmlFor={`task-${index}`} className="font-normal">{suggestion.task} <span className="text-muted-foreground">({suggestion.frequency})</span></Label>
                                </div>
                            ))}
                        </div>
                    }
                    
                    <div className="space-y-2 pt-2">
                        <Label htmlFor="otherTasks">Otras Tareas / Descripción General</Label>
                        <Textarea id="otherTasks" name="otherTasks" placeholder="Describe cualquier otra tarea realizada o un resumen general del mantenimiento."/>
                    </div>
                    <div className="space-y-2 pt-2">
                        <Label htmlFor="nextMaintenance">Establecer Próxima Mantención (Opcional)</Label>
                        <DatePicker name="nextMaintenance" className="w-full"/>
                    </div>
                </div>

            </ScrollArea>
             <DialogFooter className="mt-4">
                <Button type="button" variant="outline" onClick={() => setIsMaintenanceDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar Registro</Button>
            </DialogFooter>
            </form>
          </DialogContent>
      </Dialog>
      
      <Dialog open={isHistoryDialogOpen} onOpenChange={(isOpen) => { if (!isOpen) setEditingEquipo(null); setIsHistoryDialogOpen(isOpen); }}>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
                <DialogTitle>Historial de Mantenciones</DialogTitle>
                <DialogDescription>Equipo: <span className="font-semibold">{editingEquipo?.detail}</span></DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[60vh]">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Fecha</TableHead>
                            <TableHead>Realizado Por</TableHead>
                            <TableHead>Descripción</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {editingEquipo?.maintenanceHistory?.map(record => (
                            <TableRow key={record.id}>
                                <TableCell>{format(record.date.toDate(), 'dd-MM-yyyy')}</TableCell>
                                <TableCell>{record.realizedBy}</TableCell>
                                <TableCell className="whitespace-pre-wrap">{record.description}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </ScrollArea>
          </DialogContent>
      </Dialog>
      
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará permanentemente el equipo: <span className="font-bold">{editingEquipo?.detail}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setEditingEquipo(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteEquipo} className="bg-destructive hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


    </div>
  );
}

    