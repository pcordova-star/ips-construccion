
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
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collection, getDocs, query, Timestamp, addDoc, updateDoc, doc, DocumentData, QueryDocumentSnapshot, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";


type NonConformityStatus = "Abierta" | "En Tratamiento" | "Cerrada";
type Disposition = "Reparar" | "Rehacer" | "Rechazar" | "Usar tal cual" | "Pendiente de definición";

type NonConformity = {
  id: string;
  correlative: number;
  detectionDate: Timestamp;
  description: string;
  element: string;
  location: string;
  detectedBy: string;
  status: NonConformityStatus;
  disposition: Disposition;
  cost: number;
  cause?: string;
  treatmentNotes?: string;
};

const statusVariant: { [key in NonConformityStatus]: { variant: "destructive" | "outline" | "secondary"; icon: React.ElementType } } = {
  Abierta: { variant: "destructive", icon: TriangleAlert },
  "En Tratamiento": { variant: "outline", icon: Wrench },
  Cerrada: { variant: "secondary", icon: Archive },
};

export default function ProductoNoConformePage() {
    const [nonConformities, setNonConformities] = React.useState<NonConformity[]>([]);
    const [isAddEditDialogOpen, setIsAddEditDialogOpen] = React.useState(false);
    const [isTreatmentDialogOpen, setIsTreatmentDialogOpen] = React.useState(false);
    const [selectedNC, setSelectedNC] = React.useState<NonConformity | null>(null);
    const { toast } = useToast();

    const fetchNCs = React.useCallback(async () => {
        try {
            const ncCol = collection(db, "nonConformities");
            const ncSnapshot = await getDocs(query(ncCol, orderBy("correlative", "desc")));
            const ncList = ncSnapshot.docs.map(
                (doc: QueryDocumentSnapshot<DocumentData>) => ({
                    id: doc.id,
                    ...doc.data(),
                })
            ) as NonConformity[];
            setNonConformities(ncList);
        } catch (error) {
            console.error("Error fetching non conformities:", error);
            toast({ title: "Error", description: "No se pudieron cargar las no conformidades.", variant: "destructive" });
        }
    }, [toast]);

    React.useEffect(() => {
        fetchNCs();
    }, [fetchNCs]);

    const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);

        const data = Object.fromEntries(formData.entries()) as {
            description: string;
            element: string;
            location: string;
            detectedBy: string;
            disposition: string;
            cost: string;
            cause?: string;
        };
        
        if (!data.description || !data.element || !data.location || !data.detectedBy || !data.disposition) return;
        
        try {
            if (selectedNC) {
                // Editing existing NC
                const ncRef = doc(db, "nonConformities", selectedNC.id);
                const updatedNCData = {
                    ...data,
                    cost: Number(data.cost),
                    disposition: data.disposition as Disposition
                };
                await updateDoc(ncRef, updatedNCData);
                toast({ title: "Éxito", description: "No Conformidad actualizada correctamente." });

            } else {
                // Adding new NC
                const nextCorrelative = nonConformities.length > 0 ? Math.max(...nonConformities.map(nc => nc.correlative)) + 1 : 1;
                const newNonConformityData = {
                    correlative: nextCorrelative,
                    detectionDate: Timestamp.now(),
                    description: data.description,
                    element: data.element,
                    location: data.location,
                    detectedBy: data.detectedBy,
                    status: "Abierta" as NonConformityStatus,
                    disposition: data.disposition as Disposition,
                    cost: Number(data.cost),
                    cause: data.cause || '',
                    treatmentNotes: ''
                };
                await addDoc(collection(db, "nonConformities"), newNonConformityData);
                
                // Add email notification to mail collection
                await addDoc(collection(db, "mail"), {
                    to: ['admin@example.com'], // Replace with actual admin/manager emails
                    message: {
                      subject: `Nueva No Conformidad Registrada: N° ${nextCorrelative}`,
                      html: `
                        <h1>Nueva No Conformidad Registrada</h1>
                        <p>Se ha registrado una nueva no conformidad en el sistema.</p>
                        <ul>
                            <li><strong>N° Correlativo:</strong> ${nextCorrelative}</li>
                            <li><strong>Descripción:</strong> ${data.description}</li>
                            <li>_Elemento:</strong> ${data.element}</li>
                            <li><strong>Ubicación:</strong> ${data.location}</li>
                            <li><strong>Detectado por:</strong> ${data.detectedBy}</li>
                            <li><strong>Disposición Inicial:</strong> ${data.disposition}</li>
                            <li><strong>Costo Estimado:</strong> $${Number(data.cost).toLocaleString('es-CL')}</li>
                        </ul>
                        <p>Por favor, ingrese a la plataforma para revisar y gestionar esta no conformidad.</p>
                      `,
                    },
                });

                toast({ title: "Éxito", description: "Nueva No Conformidad registrada y notificación enviada." });
            }
            
            await fetchNCs();
            setIsAddEditDialogOpen(false);
            setSelectedNC(null);
            form.reset();

        } catch (e) {
            console.error("Error saving Non Conformity: ", e);
            toast({ title: "Error", description: "Hubo un problema al guardar la no conformidad.", variant: "destructive" });
        }
    };

    const handleTreatmentSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!selectedNC) return;

      const form = event.currentTarget;
      const formData = new FormData(form);
      const status = formData.get("status") as NonConformityStatus;
      const treatmentNotes = formData.get("treatmentNotes") as string;

      try {
          const ncRef = doc(db, "nonConformities", selectedNC.id);
          await updateDoc(ncRef, { status, treatmentNotes });
          await fetchNCs();
          setIsTreatmentDialogOpen(false);
          setSelectedNC(null);
          toast({ title: "Éxito", description: "El tratamiento ha sido actualizado." });
      } catch (e) {
          console.error("Error updating treatment: ", e);
          toast({ title: "Error", description: "No se pudo actualizar el tratamiento.", variant: "destructive" });
      }
    }
    
    const openAddEditDialog = (nc: NonConformity | null = null) => {
        setSelectedNC(nc);
        setIsAddEditDialogOpen(true);
    };
    
    const openTreatmentDialog = (nc: NonConformity) => {
        setSelectedNC(nc);
        setIsTreatmentDialogOpen(true);
    }

    const openNonConformitiesCount = React.useMemo(() => nonConformities.filter(nc => nc.status === 'Abierta').length, [nonConformities]);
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
            <Button onClick={() => openAddEditDialog()}>
                <PlusCircle className="mr-2 h-4 w-4" />
                Registrar No Conformidad
            </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">No Conformidades Abiertas</CardTitle>
                    <AlertOctagon className="h-4 w-4 text-muted-foreground"/>
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{openNonConformitiesCount}</div>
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
                                <TableCell>{format(nc.detectionDate.toDate(), "dd-MM-yyyy", { locale: es })}</TableCell>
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
                                            <DropdownMenuItem onSelect={() => alert(`Viendo detalles de ${nc.description}`)}><Eye className="mr-2 h-4 w-4"/>Ver Ficha Completa</DropdownMenuItem>
                                            <DropdownMenuItem onSelect={() => openAddEditDialog(nc)}><Edit className="mr-2 h-4 w-4"/>Editar</DropdownMenuItem>
                                            <DropdownMenuItem onSelect={() => openTreatmentDialog(nc)}><CheckSquare className="mr-2 h-4 w-4"/>Actualizar Tratamiento</DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        )})}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>

        {/* Add/Edit Dialog */}
        <Dialog open={isAddEditDialogOpen} onOpenChange={(isOpen) => {
            setIsAddEditDialogOpen(isOpen);
            if (!isOpen) setSelectedNC(null);
        }}>
            <DialogContent className="sm:max-w-4xl">
                <DialogHeader>
                    <DialogTitle>{selectedNC ? 'Editar' : 'Registrar'} Producto No Conforme</DialogTitle>
                    <DialogDescription>
                        Complete el formulario para documentar una nueva no conformidad.
                    </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[70vh] p-1">
                <form onSubmit={handleFormSubmit} className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 py-4">
                        <div className="lg:col-span-3 space-y-2">
                            <Label htmlFor="description">Descripción detallada de la No Conformidad</Label>
                            <Textarea id="description" name="description" required className="min-h-24" placeholder="Ej: Las dimensiones de las vigas en el eje C no corresponden a las especificadas en el plano E-02..." defaultValue={selectedNC?.description} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="element">Elemento/Partida Afectada</Label>
                            <Input id="element" name="element" required placeholder="Ej: Vigas, Losa, Tabiques" defaultValue={selectedNC?.element}/>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="location">Ubicación / Sector</Label>
                            <Input id="location" name="location" required placeholder="Ej: Eje C, Nivel 2" defaultValue={selectedNC?.location}/>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="detectedBy">Detectado Por</Label>
                            <Input id="detectedBy" name="detectedBy" required placeholder="Nombre y Cargo" defaultValue={selectedNC?.detectedBy}/>
                        </div>

                         <div className="lg:col-span-3 space-y-2">
                            <Label htmlFor="cause">Análisis de Causa Raíz (si se conoce)</Label>
                            <Textarea id="cause" name="cause" placeholder="Ej: Error en la interpretación de planos por parte del contratista..." defaultValue={selectedNC?.cause}/>
                        </div>
                        
                        <div className="space-y-2">
                            <Label htmlFor="disposition">Disposición Inicial Propuesta</Label>
                            <Select name="disposition" required defaultValue={selectedNC?.disposition}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccione una disposición" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Reparar">Reparar</SelectItem>
                                    <SelectItem value="Rehacer">Rehacer (Rework)</SelectItem>
                                    <SelectItem value="Rechazar">Rechazar / Desechar (Scrap)</SelectItem>
                                    <SelectItem value="Usar tal cual">Usar tal cual (Concesión)</SelectItem>
                                    <SelectItem value="Pendiente de definición">Pendiente de definición</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="cost">Costo Estimado (CLP)</Label>
                            <Input id="cost" name="cost" type="number" defaultValue={selectedNC?.cost || 0} required/>
                        </div>
                        <div className="space-y-2">
                           <Label>Evidencia</Label>
                           <Button type="button" variant="outline" className="w-full justify-start text-left font-normal">
                              <FilePlus className="mr-2 h-4 w-4" />
                              Adjuntar Fotos/Documentos
                           </Button>
                        </div>

                    </div>
                    <DialogFooter className="mt-4">
                        <Button type="button" variant="outline" onClick={() => setIsAddEditDialogOpen(false)}>Cancelar</Button>
                        <Button type="submit">Guardar</Button>
                    </DialogFooter>
                </form>
                </ScrollArea>
            </DialogContent>
        </Dialog>
        
        {/* Treatment Dialog */}
        <Dialog open={isTreatmentDialogOpen} onOpenChange={(isOpen) => {
            setIsTreatmentDialogOpen(isOpen);
            if (!isOpen) setSelectedNC(null);
        }}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Actualizar Tratamiento de No Conformidad</DialogTitle>
                    <DialogDescription>
                        NC N°: {selectedNC?.correlative.toString().padStart(3, '0')} - {selectedNC?.element}
                    </DialogDescription>
                </DialogHeader>
                 <form onSubmit={handleTreatmentSubmit}>
                    <div className="space-y-6 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="status">Actualizar Estado</Label>
                            <Select name="status" required defaultValue={selectedNC?.status}>
                                <SelectTrigger id="status">
                                    <SelectValue placeholder="Seleccione un nuevo estado" />
                                </SelectTrigger>
                                <SelectContent>
                                  {Object.keys(statusVariant).map((status) => (
                                    <SelectItem key={status} value={status}>{status}</SelectItem>
                                  ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="treatmentNotes">Notas del Tratamiento / Cierre</Label>
                            <Textarea id="treatmentNotes" name="treatmentNotes" className="min-h-24" placeholder="Describe las acciones realizadas, la fecha y el responsable del cierre." defaultValue={selectedNC?.treatmentNotes}/>
                        </div>
                    </div>
                     <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setIsTreatmentDialogOpen(false)}>Cancelar</Button>
                        <Button type="submit">Actualizar Tratamiento</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    </div>
    )
}
