

"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";


import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PlusCircle, MoreVertical, Edit, Trash2, FileClock, Banknote, GanttChartSquare, Loader2 } from "lucide-react";
import { collection, getDocs, query, addDoc, updateDoc, deleteDoc, doc, Timestamp, DocumentData, QueryDocumentSnapshot, orderBy, serverTimestamp, writeBatch, where, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/shared/date-picker";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { Switch } from "@/components/ui/switch";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, parseCurrency } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type ObraStatus = "En Estudio" | "Presupuestada" | "Adjudicada";

type DateHistoryItem = {
    id: string;
    changeDate: Timestamp;
    previousStartDate?: Timestamp;
    newStartDate?: Timestamp;
    previousEndDate?: Timestamp;
    newEndDate?: Timestamp;
    user: string;
    reason?: string;
};

export type Obra = {
  id: string;
  name: string;
  description: string;
  clientName: string; // Mandante
  clientEmail: string;
  address?: string;
  city?: string;
  amount: number; // Monto Bruto
  startDate?: Timestamp;
  endDate?: Timestamp;
  status: ObraStatus;
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
  dateHistory?: DateHistoryItem[];
  latitude?: number;
  longitude?: number;
};


const IVA_RATE = 0.19;

const statusVariant: { [key in ObraStatus]: { variant: "secondary" | "outline" | "default" } } = {
  "En Estudio": { variant: "secondary" },
  "Presupuestada": { variant: "outline" },
  "Adjudicada": { variant: "default" },
};


export default function ObrasPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [selectedObra, setSelectedObra] = React.useState<Obra | null>(null);
  const [isNavigating, setIsNavigating] = React.useState<string | null>(null);
  
  const [startDate, setStartDate] = React.useState<Date | undefined>();
  const [endDate, setEndDate] = React.useState<Date | undefined>();
  const [solicitaAnticipo, setSolicitaAnticipo] = React.useState(false);
  const [montoBruto, setMontoBruto] = React.useState("");

  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = React.useState(false);
  const [currentObraForHistory, setCurrentObraForHistory] = React.useState<Obra | null>(null);
  const [isEditHistoryDialogOpen, setIsEditHistoryDialogOpen] = React.useState(false);
  const [isDeleteHistoryDialogOpen, setIsDeleteHistoryDialogOpen] = React.useState(false);
  const [selectedHistoryItem, setSelectedHistoryItem] = React.useState<DateHistoryItem | null>(null);
  const [historyReason, setHistoryReason] = React.useState("");
  
  const router = useRouter();
  const { toast } = useToast();

  const hasDateChanged = React.useMemo(() => {
    if (!selectedObra) return false;
    const startChanged = startDate?.getTime() !== selectedObra.startDate?.toDate().getTime();
    const endChanged = endDate?.getTime() !== selectedObra.endDate?.toDate().getTime();
    return startChanged || endChanged;
  }, [selectedObra, startDate, endDate]);


  const fetchObras = React.useCallback(async () => {
    try {
      const obrasCol = collection(db, "obras");
      const obraSnapshot = await getDocs(query(obrasCol, orderBy("name")));
      
      const obrasListPromises = obraSnapshot.docs.map(
        async (doc: QueryDocumentSnapshot<DocumentData>) => {
            const obraData = {
                id: doc.id,
                ...doc.data(),
            } as Obra;

            const dateHistoryCol = collection(db, "obras", doc.id, "dateHistory");
            const historySnapshot = await getDocs(query(dateHistoryCol, orderBy("changeDate", "desc")));
            obraData.dateHistory = historySnapshot.docs.map(d => ({id: d.id, ...d.data()}) as DateHistoryItem);
            
            return obraData;
        }
      );

      const obrasList = await Promise.all(obrasListPromises);
      setObras(obrasList);

    } catch (error) {
      console.error("Error fetching obras:", error);
    }
  }, []);

  React.useEffect(() => {
    fetchObras();
  }, [fetchObras]);

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = (form.elements.namedItem("name") as HTMLInputElement).value;
    const description = (form.elements.namedItem("description") as HTMLTextAreaElement).value;
    const clientName = (form.elements.namedItem("clientName") as HTMLInputElement).value;
    const clientEmail = (form.elements.namedItem("clientEmail") as HTMLInputElement).value;
    const address = (form.elements.namedItem("address") as HTMLInputElement).value;
    const city = (form.elements.namedItem("city") as HTMLInputElement).value;
    const amount = parseCurrency((form.elements.namedItem("amount") as HTMLInputElement).value);
    const status = (form.elements.namedItem("status") as HTMLSelectElement).value as ObraStatus;
    const reason = (form.elements.namedItem("reason") as HTMLTextAreaElement)?.value || "";
    const latitude = parseFloat((form.elements.namedItem("latitude") as HTMLInputElement).value) || undefined;
    const longitude = parseFloat((form.elements.namedItem("longitude") as HTMLInputElement).value) || undefined;
    
    // Read from state for Switch component
    const solicitaAnticipoValue = solicitaAnticipo;
    
    const anticipoPorcentaje = Number((form.elements.namedItem("anticipoPorcentaje") as HTMLInputElement)?.value || "0");
    

    if (!name || !description || !clientName || !clientEmail || isNaN(amount) || !status ) {
        alert("Por favor complete todos los campos requeridos.");
        return;
    };
    
    if (startDate && endDate && endDate < startDate) {
      alert("La fecha de fin no puede ser anterior a la fecha de inicio.");
      return;
    }

    const obraData: any = {
      name,
      description,
      clientName,
      clientEmail,
      address,
      city,
      amount,
      status,
      solicitaAnticipo: solicitaAnticipoValue,
      anticipoPorcentaje: solicitaAnticipoValue ? anticipoPorcentaje : 0,
      latitude,
      longitude,
    };
    
    // Conditionally add dates to avoid saving undefined
    if (startDate) {
        obraData.startDate = Timestamp.fromDate(startDate);
    }
     if (endDate) {
        obraData.endDate = Timestamp.fromDate(endDate);
    }
    
    try {
        if(selectedObra) {
            const batch = writeBatch(db);
            const obraRef = doc(db, "obras", selectedObra.id);
            
            if (hasDateChanged) {
                const historyEntry: Partial<DateHistoryItem> = { user: "Admin", reason }; // Placeholder
                
                if (startDate?.getTime() !== selectedObra.startDate?.toDate().getTime()) {
                    historyEntry.previousStartDate = selectedObra.startDate;
                    historyEntry.newStartDate = Timestamp.fromDate(startDate!);
                }
                if (endDate?.getTime() !== selectedObra.endDate?.toDate().getTime()) {
                    historyEntry.previousEndDate = selectedObra.endDate;
                    historyEntry.newEndDate = Timestamp.fromDate(endDate!);
                }

                historyEntry.changeDate = serverTimestamp() as Timestamp;
                const historyRef = doc(collection(db, "obras", selectedObra.id, "dateHistory"));
                batch.set(historyRef, historyEntry);
            }
            
            batch.update(obraRef, obraData);
            await batch.commit();

        } else {
            const newObraRef = await addDoc(collection(db, "obras"), obraData);
            
            if(startDate && endDate) {
                 const masterTask = {
                    obraId: newObraRef.id,
                    name: `Proyecto General: ${name}`,
                    start: Timestamp.fromDate(startDate),
                    end: Timestamp.fromDate(endDate),
                    progress: 0,
                    cost: 0,
                };
                await addDoc(collection(db, "tasks"), masterTask);
            }
        }
      await fetchObras();
      setIsFormDialogOpen(false);
      setSelectedObra(null);
    } catch (e) {
      console.error("Error saving obra: ", e);
    }
  };
  
  const handleDeleteObra = async () => {
    if (!selectedObra) return;
    try {
        await deleteDoc(doc(db, "obras", selectedObra.id));
        await fetchObras();
        setIsDeleteDialogOpen(false);
        setSelectedObra(null);
    } catch (error) {
        console.error("Error deleting obra: ", error);
        alert("Hubo un error al eliminar la obra.");
    }
  }

  const openFormDialog = (obra: Obra | null = null) => {
    setSelectedObra(obra);
    setStartDate(obra?.startDate?.toDate());
    setEndDate(obra?.endDate?.toDate());
    setSolicitaAnticipo(obra?.solicitaAnticipo || false);
    setMontoBruto(obra ? formatCurrency(obra.amount.toString()) : "");
    setIsFormDialogOpen(true);
  }

  const openDeleteDialog = (obra: Obra) => {
    setSelectedObra(obra);
    setIsDeleteDialogOpen(true);
  }

  const handleViewBudget = async (obraId: string) => {
      setIsNavigating(obraId);
      try {
          const budgetsCol = collection(db, "budgets");
          const q = query(
              budgetsCol,
              where("obraId", "==", obraId),
              orderBy("createdAt", "desc"),
              limit(1)
          );
          const snapshot = await getDocs(q);

          if (!snapshot.empty) {
              const latestBudgetId = snapshot.docs[0].id;
              router.push(`/presupuestos/nuevo?id=${latestBudgetId}`);
          } else {
              toast({
                  title: "Sin Presupuestos",
                  description: "No se encontraron presupuestos para esta obra. Redirigiendo para crear uno nuevo.",
              });
              router.push(`/presupuestos/nuevo?obraId=${obraId}`);
          }
      } catch (error) {
          console.error("Error finding latest budget:", error);
          toast({
              title: "Error",
              description: "No se pudo encontrar el presupuesto.",
              variant: "destructive",
          });
          setIsNavigating(null);
      }
  };
  
  const openHistoryDialog = (obra: Obra) => {
    setCurrentObraForHistory(obra);
    setIsHistoryDialogOpen(true);
  }
  
  const openEditHistoryDialog = (item: DateHistoryItem) => {
    setSelectedHistoryItem(item);
    setHistoryReason(item.reason || "");
    setIsEditHistoryDialogOpen(true);
  };
  
  const handleEditHistorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentObraForHistory || !selectedHistoryItem) return;
    
    try {
        const historyRef = doc(db, "obras", currentObraForHistory.id, "dateHistory", selectedHistoryItem.id);
        await updateDoc(historyRef, { reason: historyReason });
        toast({ title: "Éxito", description: "El motivo del cambio ha sido actualizado." });
        await fetchObras();
        setIsEditHistoryDialogOpen(false);
        setIsHistoryDialogOpen(false);
    } catch (error) {
        console.error("Error updating history reason:", error);
        toast({ title: "Error", description: "No se pudo actualizar el registro.", variant: "destructive"});
    }
  };

  const openDeleteHistoryDialog = (item: DateHistoryItem) => {
    setSelectedHistoryItem(item);
    setIsDeleteHistoryDialogOpen(true);
  };

  const handleDeleteHistory = async () => {
    if (!currentObraForHistory || !selectedHistoryItem) return;
    try {
        const historyRef = doc(db, "obras", currentObraForHistory.id, "dateHistory", selectedHistoryItem.id);
        await deleteDoc(historyRef);
        toast({ title: "Éxito", description: "El registro de historial ha sido eliminado." });
        await fetchObras();
        setIsDeleteHistoryDialogOpen(false);
        setIsHistoryDialogOpen(false);
    } catch (error) {
        console.error("Error deleting history entry:", error);
        toast({ title: "Error", description: "No se pudo eliminar el registro.", variant: "destructive"});
    }
  };


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Gestión de Obras
          </h2>
          <p className="text-muted-foreground">
            Crea, visualiza y gestiona tus proyectos.
          </p>
        </div>
        <Dialog open={isFormDialogOpen} onOpenChange={(isOpen) => {
            if(!isOpen) setSelectedObra(null);
            setIsFormDialogOpen(isOpen);
        }}>
          <DialogTrigger asChild>
            <Button onClick={() => openFormDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Agregar Obra
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>{selectedObra ? 'Editar Obra' : 'Agregar Nueva Obra'}</DialogTitle>
              <DialogDescription>
                {selectedObra ? 'Modifica los detalles del proyecto.' : 'Completa los detalles del nuevo proyecto.'}
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[70vh] p-1">
            <form onSubmit={handleFormSubmit} className="p-4">
              <div className="grid gap-6 py-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Nombre de la Obra</Label>
                      <Input id="name" name="name" required placeholder="Ej: Edificio Central, Torre Oriente" defaultValue={selectedObra?.name} />
                    </div>
                     <div className="space-y-2">
                      <Label htmlFor="status">Estado</Label>
                      <Select name="status" required defaultValue={selectedObra?.status}>
                        <SelectTrigger>
                            <SelectValue placeholder="Selecciona un estado" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="En Estudio">En Estudio</SelectItem>
                            <SelectItem value="Presupuestada">Presupuestada</SelectItem>
                            <SelectItem value="Adjudicada">Adjudicada</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Descripción del Proyecto</Label>
                  <Textarea id="description" name="description" required placeholder="Breve descripción del alcance del proyecto." defaultValue={selectedObra?.description}/>
                </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="clientName">Nombre del Mandante (Cliente)</Label>
                        <Input id="clientName" name="clientName" required placeholder="Nombre de la empresa o persona cliente" defaultValue={selectedObra?.clientName}/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="clientEmail">Correo del Mandante (para acceso al portal)</Label>
                        <Input id="clientEmail" name="clientEmail" type="email" required placeholder="cliente@ejemplo.com" defaultValue={selectedObra?.clientEmail}/>
                    </div>
                 </div>

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="address">Dirección</Label>
                        <Input id="address" name="address" placeholder="Ej: Av. Apoquindo 5000" defaultValue={selectedObra?.address}/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="city">Ciudad</Label>
                        <Input id="city" name="city" placeholder="Ej: Las Condes" defaultValue={selectedObra?.city}/>
                    </div>
                 </div>


                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startDate">Fecha de Inicio</Label>
                    <DatePicker name="startDate" className="w-full" onSelect={setStartDate} selected={startDate} defaultDate={selectedObra?.startDate?.toDate()} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endDate">Fecha de Término</Label>
                    <DatePicker name="endDate" className="w-full" onSelect={setEndDate} selected={endDate} defaultDate={selectedObra?.endDate?.toDate()} />
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2 md:col-span-3">
                        <Label htmlFor="amount">Monto Bruto (CLP)</Label>
                        <Input 
                          id="amount" 
                          name="amount"
                          value={montoBruto}
                          onChange={(e) => setMontoBruto(formatCurrency(e.target.value))}
                          required 
                          placeholder="250.000.000"
                        />
                    </div>
                 </div>

                <div className="border-t pt-4 mt-4 space-y-4">
                    <Label className="font-semibold">Datos para el Mapa de Logística</Label>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                         <div className="space-y-2">
                            <Label htmlFor="latitude">Latitud (Opcional)</Label>
                            <Input id="latitude" name="latitude" type="number" step="any" placeholder="-33.45694" defaultValue={selectedObra?.latitude} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="longitude">Longitud (Opcional)</Label>
                            <Input id="longitude" name="longitude" type="number" step="any" placeholder="-70.64827" defaultValue={selectedObra?.longitude} />
                        </div>
                     </div>
                </div>


                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center border-t pt-4">
                    <div className="flex items-center space-x-2">
                        <Switch id="solicitaAnticipo" name="solicitaAnticipo" checked={solicitaAnticipo} onCheckedChange={setSolicitaAnticipo}/>
                        <Label htmlFor="solicitaAnticipo">¿Se solicitó anticipo para esta obra?</Label>
                    </div>
                    {solicitaAnticipo && (
                         <div className="space-y-2">
                            <Label htmlFor="anticipoPorcentaje">% de Anticipo</Label>
                            <Input 
                                id="anticipoPorcentaje" 
                                name="anticipoPorcentaje" 
                                type="number"
                                min="0" max="100"
                                required 
                                placeholder="Ej: 10" 
                                defaultValue={selectedObra?.anticipoPorcentaje}
                            />
                        </div>
                    )}
                 </div>

                {hasDateChanged && selectedObra && (
                    <div className="space-y-2">
                      <Label htmlFor="reason">Razón de la Modificación de Fechas (Opcional)</Label>
                      <Textarea id="reason" name="reason" placeholder="Ej: Ampliación de plazo solicitada por el mandante debido a..." />
                    </div>
                )}
              </div>
              <DialogFooter className="mt-4">
                <Button type="button" variant="outline" onClick={() => setIsFormDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar Obra</Button>
              </DialogFooter>
            </form>
            </ScrollArea>
          </DialogContent>
        </Dialog>
      </div>
      <TooltipProvider>
      <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3">
        {obras.map((obra) => {
           const netAmount = obra.amount / (1 + IVA_RATE);
           const ivaAmount = obra.amount - netAmount;
           const statusInfo = statusVariant[obra.status as ObraStatus] || { variant: "secondary" };

           return (
            <Card key={obra.id} className="flex flex-col">
                <CardHeader className="flex flex-row items-start justify-between">
                    <div className="space-y-1.5">
                        <CardTitle>{obra.name}</CardTitle>
                        <CardDescription className="line-clamp-2">{obra.clientName || obra.description}</CardDescription>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Abrir menú</span>
                              {isNavigating === obra.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <MoreVertical className="h-4 w-4" />}
                              </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => openFormDialog(obra)}><Edit className="mr-2 h-4 w-4" /> Editar Obra</DropdownMenuItem>
                              <DropdownMenuSeparator />
                               <DropdownMenuItem onSelect={() => handleViewBudget(obra.id)}>
                                    <Banknote className="mr-2 h-4 w-4" />
                                    Ver Presupuesto
                               </DropdownMenuItem>
                               <DropdownMenuItem asChild>
                                <Link href={`/programacion?obraId=${obra.id}`}>
                                  <GanttChartSquare className="mr-2 h-4 w-4" />
                                  Ver Programación
                                </Link>
                               </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => openDeleteDialog(obra)} className="text-destructive focus:text-destructive focus:bg-destructive/10"><Trash2 className="mr-2 h-4 w-4" /> Eliminar Obra</DropdownMenuItem>
                          </DropdownMenuContent>
                      </DropdownMenu>
                      <Badge variant={statusInfo.variant}>
                          {obra.status || "Sin Estado"}
                      </Badge>
                    </div>
                </CardHeader>
                <CardContent className="grid gap-2 text-sm flex-grow">
                     {obra.solicitaAnticipo && (
                        <div className="grid grid-cols-2 gap-x-4 text-accent-foreground font-semibold">
                            <p>Anticipo Solicitado:</p>
                            <p className="text-right">{obra.anticipoPorcentaje}%</p>
                        </div>
                    )}
                    <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Inicio:</p> 
                        <p className="font-semibold text-right">{obra.startDate ? format(obra.startDate.toDate(), "dd-MM-yyyy", { locale: es }) : "N/A"}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Término:</p> 
                        <p className="font-semibold text-right">{obra.endDate ? format(obra.endDate.toDate(), "dd-MM-yyyy", { locale: es }) : "N/A"}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Valor Neto:</p> 
                        <p className="font-semibold text-right">${netAmount.toLocaleString('es-CL', { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">IVA (19%):</p> 
                        <p className="font-semibold text-right">${ivaAmount.toLocaleString('es-CL', { maximumFractionDigits: 0 })}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4 border-t pt-2 mt-1">
                        <p className="font-bold text-base">Monto Bruto:</p> 
                        <p className="font-bold text-base text-right">${obra.amount.toLocaleString('es-CL')}</p>
                    </div>
                </CardContent>
                <CardFooter className="flex justify-between items-center">
                    <Button asChild className="w-full" disabled={obra.status !== 'Adjudicada'}>
                        <Link href={`/obras/${obra.id}`}>Ir a la Obra</Link>
                    </Button>
                    {obra.dateHistory && obra.dateHistory.length > 0 && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="ml-2 flex-shrink-0" onClick={() => openHistoryDialog(obra)}>
                                    <FileClock className="h-4 w-4"/>
                                    <span className="sr-only">Historial de Plazos</span>
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent align="end" className="p-2">
                                <p className="text-sm font-medium">Ver historial de cambios</p>
                            </TooltipContent>
                        </Tooltip>
                    )}
                </CardFooter>
            </Card>
           )
        })}
      </div>
      </TooltipProvider>

       <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro de que quieres eliminar esta obra?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Esto eliminará permanentemente la obra <span className="font-bold">{selectedObra?.name}</span> y todos sus datos asociados (presupuestos, programación, etc).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSelectedObra(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteObra}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

       {/* Date History Dialog */}
      <Dialog open={isHistoryDialogOpen} onOpenChange={setIsHistoryDialogOpen}>
        <DialogContent className="max-w-4xl">
            <DialogHeader>
                <DialogTitle>Historial de Cambios de Plazo</DialogTitle>
                <DialogDescription>
                    Registro de todas las modificaciones en las fechas de inicio y término para la obra: <span className="font-bold">{currentObraForHistory?.name}</span>.
                </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[60vh]">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Fecha de Cambio</TableHead>
                            <TableHead>Fechas Anteriores</TableHead>
                            <TableHead>Fechas Nuevas</TableHead>
                            <TableHead>Motivo</TableHead>
                            <TableHead>Usuario</TableHead>
                            <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {currentObraForHistory?.dateHistory?.map((item) => (
                            <TableRow key={item.id}>
                                <TableCell>{item.changeDate ? format(item.changeDate.toDate(), "dd-MM-yy HH:mm") : 'N/A'}</TableCell>
                                <TableCell>
                                    {item.previousStartDate && `I: ${format(item.previousStartDate.toDate(), "dd-MM-yy")}`}
                                    {item.previousEndDate && ` / T: ${format(item.previousEndDate.toDate(), "dd-MM-yy")}`}
                                </TableCell>
                                 <TableCell>
                                    {item.newStartDate && `I: ${format(item.newStartDate.toDate(), "dd-MM-yy")}`}
                                    {item.newEndDate && ` / T: ${format(item.newEndDate.toDate(), "dd-MM-yy")}`}
                                </TableCell>
                                <TableCell className="max-w-xs truncate">{item.reason}</TableCell>
                                <TableCell>{item.user}</TableCell>
                                <TableCell className="text-right">
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                             <Button variant="ghost" className="h-8 w-8 p-0">
                                                <MoreVertical className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent>
                                            <DropdownMenuItem onSelect={() => openEditHistoryDialog(item)}>
                                                <Edit className="mr-2 h-4 w-4" /> Editar Motivo
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onSelect={() => openDeleteHistoryDialog(item)} className="text-destructive">
                                                <Trash2 className="mr-2 h-4 w-4" /> Eliminar Registro
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </ScrollArea>
        </DialogContent>
      </Dialog>
      
      {/* Edit History Reason Dialog */}
      <Dialog open={isEditHistoryDialogOpen} onOpenChange={setIsEditHistoryDialogOpen}>
          <DialogContent>
              <form onSubmit={handleEditHistorySubmit}>
                  <DialogHeader>
                      <DialogTitle>Editar Motivo del Cambio</DialogTitle>
                      <DialogDescription>Modifica la razón para el cambio de fecha seleccionado.</DialogDescription>
                  </DialogHeader>
                  <div className="py-4">
                      <Label htmlFor="historyReason">Motivo</Label>
                      <Textarea id="historyReason" value={historyReason} onChange={(e) => setHistoryReason(e.target.value)} />
                  </div>
                  <DialogFooter>
                      <Button variant="outline" type="button" onClick={() => setIsEditHistoryDialogOpen(false)}>Cancelar</Button>
                      <Button type="submit">Guardar Motivo</Button>
                  </DialogFooter>
              </form>
          </DialogContent>
      </Dialog>

      {/* Delete History Confirmation Dialog */}
      <AlertDialog open={isDeleteHistoryDialogOpen} onOpenChange={setIsDeleteHistoryDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este registro del historial?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. El registro será eliminado permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteHistory}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
