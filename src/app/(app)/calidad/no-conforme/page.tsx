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
  MoreVertical,
  Eye,
  Edit,
  CheckSquare,
  AlertOctagon,
  CalendarIcon,
  DollarSign,
  FilePlus,
  TriangleAlert,
  Wrench,
  Archive,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";


type NonConformityStatus = "Abierta" | "En Tratamiento" | "Cerrada";

type NonConformity = {
  id: string;
  correlative: number;
  detectionDate: string;
  description: string;
  element: string;
  location: string;
  detectedBy: string;
  status: NonConformityStatus;
  disposition: string;
  cost: number;
};

const initialNonConformities: NonConformity[] = [
  {
    id: "PNC-001",
    correlative: 1,
    detectionDate: "2024-07-22",
    description: "Fisuras en muro de hormigón del sector A-3, segundo nivel. No cumple con la resistencia especificada.",
    element: "Muro de Hormigón",
    location: "Sector A-3",
    detectedBy: "Jefe de Calidad",
    status: "En Tratamiento",
    disposition: "Reparación con mortero epóxico",
    cost: 350000,
  },
  {
    id: "PNC-002",
    correlative: 2,
    detectionDate: "2024-07-20",
    description: "Instalación de ventanas con descuadre mayor al permitido por EETT.",
    element: "Ventanas",
    location: "Fachada Norte",
    detectedBy: "Supervisor de Terreno",
    status: "Abierta",
    disposition: "Pendiente de definición",
    cost: 0,
  },
   {
    id: "PNC-003",
    correlative: 3,
    detectionDate: "2024-07-15",
    description: "Lote de cerámica para baños no corresponde al color especificado.",
    element: "Cerámica",
    location: "Bodega Central",
    detectedBy: "Bodeguero",
    status: "Cerrada",
    disposition: "Rechazado y devuelto al proveedor",
    cost: 0,
  },
];

const statusVariant: { [key in NonConformityStatus]: { variant: "destructive" | "outline" | "secondary"; icon: React.ElementType } } = {
  Abierta: { variant: "destructive", icon: TriangleAlert },
  "En Tratamiento": { variant: "outline", icon: Wrench },
  Cerrada: { variant: "secondary", icon: Archive },
};


export default function ProductoNoConformePage() {
    const [nonConformities, setNonConformities] = React.useState<NonConformity[]>(initialNonConformities);
    const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);

    const handleAddNonConformity = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);

        const description = formData.get("description") as string;
        const element = formData.get("element") as string;
        const location = formData.get("location") as string;
        const detectedBy = formData.get("detectedBy") as string;
        const disposition = formData.get("disposition") as string;
        const cost = Number(formData.get("cost") as string);
        
        if (!description || !element || !location || !detectedBy || !disposition) return;

        const nextCorrelative = nonConformities.length > 0 ? Math.max(...nonConformities.map(nc => nc.correlative)) + 1 : 1;

        const newNonConformity: NonConformity = {
            id: `PNC-${nextCorrelative.toString().padStart(3, '0')}`,
            correlative: nextCorrelative,
            detectionDate: new Date().toISOString().split('T')[0],
            description,
            element,
            location,
            detectedBy,
            status: "Abierta",
            disposition,
            cost,
        };

        setNonConformities(prev => [...prev, newNonConformity].sort((a,b) => b.correlative - a.correlative));
        setIsAddDialogOpen(false);
        form.reset();
    };
    
    const openNonConformities = React.useMemo(() => nonConformities.filter(nc => nc.status === 'Abierta').length, [nonConformities]);
    const totalCost = React.useMemo(() => nonConformities.reduce((acc, nc) => acc + nc.cost, 0), [nonConformities]);

    return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="flex items-center justify-between space-y-2">
            <div>
                <h2 className="text-3xl font-bold tracking-tight font-headline">
                    Gestión de Producto No Conforme
                </h2>
                <p className="text-muted-foreground">
                    Detección, control y seguimiento de no conformidades según ISO 9001.
                </p>
            </div>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Registrar No Conformidad
                </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>Registrar Producto No Conforme</DialogTitle>
                        <DialogDescription>
                         Complete el formulario para documentar una nueva no conformidad.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddNonConformity}>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 py-4">
                            <div className="lg:col-span-3 space-y-2">
                                <Label htmlFor="description">Descripción detallada de la No Conformidad</Label>
                                <Textarea id="description" name="description" required className="min-h-24" placeholder="Ej: Las dimensiones de las vigas en el eje C no corresponden a las especificadas en el plano E-02..."/>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="element">Elemento/Partida Afectada</Label>
                                <Input id="element" name="element" required placeholder="Ej: Vigas, Losa, Tabiques"/>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="location">Ubicación / Sector</Label>
                                <Input id="location" name="location" required placeholder="Ej: Eje C, Nivel 2"/>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="detectedBy">Detectado Por</Label>
                                <Input id="detectedBy" name="detectedBy" required placeholder="Nombre y Cargo"/>
                            </div>

                             <div className="lg:col-span-3 space-y-2">
                                <Label htmlFor="cause">Análisis de Causa Raíz (si se conoce)</Label>
                                <Textarea id="cause" name="cause" placeholder="Ej: Error en la interpretación de planos por parte del contratista..."/>
                            </div>
                            
                            <div className="space-y-2">
                                <Label htmlFor="disposition">Disposición Inicial Propuesta</Label>
                                <Select name="disposition" required>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Seleccione una disposición" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Reparar">Reparar</SelectItem>
                                        <SelectItem value="Rehacer">Rehacer (Rework)</SelectItem>
                                        <SelectItem value="Rechazar">Rechazar / Desechar (Scrap)</SelectItem>
                                        <SelectItem value="Usar tal cual">Usar tal cual (Concesión)</SelectItem>
                                        <SelectItem value="Pendiente">Pendiente de definición</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="cost">Costo Estimado (CLP)</Label>
                                <Input id="cost" name="cost" type="number" defaultValue="0" required/>
                            </div>
                            <div className="space-y-2">
                               <Label>Evidencia</Label>
                               <Button type="button" variant="outline" className="w-full justify-start text-left font-normal">
                                  <FilePlus className="mr-2 h-4 w-4" />
                                  Adjuntar Fotos/Documentos
                               </Button>
                            </div>

                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
                            <Button type="submit">Guardar No Conformidad</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">No Conformidades Abiertas</CardTitle>
                    <AlertOctagon className="h-4 w-4 text-muted-foreground"/>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{openNonConformities}</div>
                    <p className="text-xs text-muted-foreground">Requieren acción inmediata.</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Costo Total Asociado</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground"/>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">${totalCost.toLocaleString('es-CL')}</div>
                    <p className="text-xs text-muted-foreground">Suma de costos de NCs tratadas.</p>
                </CardContent>
            </Card>
        </div>
        
        <Card>
            <CardHeader>
                <CardTitle>Listado Maestro de No Conformidades</CardTitle>
                <CardDescription>Historial de todos los productos no conformes detectados en el proyecto.</CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>N°</TableHead>
                            <TableHead>Fecha Detección</TableHead>
                            <TableHead className="min-w-[300px]">Descripción</TableHead>
                            <TableHead>Elemento</TableHead>
                            <TableHead>Ubicación</TableHead>
                            <TableHead>Estado</TableHead>
                            <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {nonConformities.map((nc) => {
                            const statusInfo = statusVariant[nc.status];
                            return (
                            <TableRow key={nc.id}>
                                <TableCell className="font-medium">{nc.correlative.toString().padStart(3, '0')}</TableCell>
                                <TableCell>{format(new Date(`${nc.detectionDate}T00:00:00`), "dd-MM-yyyy")}</TableCell>
                                <TableCell>{nc.description}</TableCell>
                                <TableCell>{nc.element}</TableCell>
                                <TableCell>{nc.location}</TableCell>
                                <TableCell>
                                     <Badge variant={statusInfo.variant}>
                                        <statusInfo.icon className="mr-1 h-3 w-3" />
                                        {nc.status}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" className="h-8 w-8 p-0">
                                                <span className="sr-only">Abrir menú</span>
                                                <MoreVertical className="h-4 w-4"/>
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                                            <DropdownMenuItem><Eye className="mr-2 h-4 w-4"/>Ver Ficha Completa</DropdownMenuItem>
                                            <DropdownMenuItem><Edit className="mr-2 h-4 w-4"/>Editar</DropdownMenuItem>
                                            <DropdownMenuItem><CheckSquare className="mr-2 h-4 w-4"/>Actualizar Tratamiento</DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        )})}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    </div>
    )
}
