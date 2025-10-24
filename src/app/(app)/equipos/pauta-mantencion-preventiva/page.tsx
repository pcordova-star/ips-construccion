
"use client";

import * as React from "react";
import {
  collection,
  getDocs,
  query,
  Timestamp,
  QueryDocumentSnapshot,
  DocumentData,
  orderBy,
  updateDoc,
  doc,
  addDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { format, differenceInDays, add, startOfDay, endOfDay, eachMonthOfInterval, startOfMonth, endOfMonth, eachDayOfInterval, subMonths, addMonths, eachWeekOfInterval, startOfWeek, endOfWeek, isWithinInterval } from 'date-fns';
import { es } from 'date-fns/locale';
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/shared/date-picker";
import { Loader2, Wrench, Printer } from "lucide-react";
import { suggestMaintenancePlan, SuggestMaintenanceOutput } from "@/ai/flows/suggest-maintenance";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type EquipmentStatus = "Operativo" | "En Mantención" | "Fuera de Servicio";

type Equipment = {
  id: string;
  detail: string;
  category: string;
  status: EquipmentStatus;
  obraId?: string;
  lastMaintenance?: Timestamp;
  nextMaintenance?: Timestamp;
  hours?: number;
  mileage?: number;
  maintenanceHistory: MaintenanceRecord[];
  obraName?: string;
};

type MaintenanceRecord = {
    id: string;
    date: Timestamp;
    realizedBy: string;
    description: string;
};

type Obra = {
    id: string;
    name: string;
}

const WEEK_WIDTH = 30; // px for each week cell

export default function PautaMantencionPage() {
  const [equipos, setEquipos] = React.useState<Equipment[]>([]);
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [selectedEquipo, setSelectedEquipo] = React.useState<Equipment | null>(null);
  const [isAiLoading, setIsAiLoading] = React.useState(false);
  const [maintenanceSuggestions, setMaintenanceSuggestions] = React.useState<SuggestMaintenanceOutput['suggestions']>([]);
  const [maintenanceDate, setMaintenanceDate] = React.useState<Date | undefined>(new Date());
  const { toast } = useToast();
  
  const timelineRange = React.useMemo(() => {
    const today = new Date();
    return {
      start: startOfMonth(subMonths(today, 3)),
      end: endOfMonth(addMonths(today, 3)),
    };
  }, []);

  const fetchAllData = React.useCallback(async () => {
    try {
        const [obrasSnapshot, equipoSnapshot] = await Promise.all([
             getDocs(query(collection(db, "obras"), orderBy("name"))),
             getDocs(query(collection(db, "equipos"), orderBy("category")))
        ]);

      const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Obra[];
      setObras(obrasList);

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
            lastMaintenance,
          } as Equipment;
        }
      );
      const equiposList = await Promise.all(equiposListPromises);
      setEquipos(equiposList.sort((a,b) => a.detail.localeCompare(b.detail)));
    } catch (error) {
      console.error("Error fetching equipos:", error);
      toast({ title: "Error", description: "No se pudieron cargar los datos de mantenimiento.", variant: "destructive" });
    }
  }, [toast]);
  
  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleSelectEquipo = async (equipo: Equipment) => {
    setSelectedEquipo(equipo);
    setMaintenanceDate(new Date());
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
  };
  
  const handleMaintenanceSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedEquipo) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const realizedBy = formData.get('realizedBy') as string;
    const date = maintenanceDate || new Date();

    const hours = formData.get('hours') ? Number(formData.get('hours')) : selectedEquipo.hours;
    const mileage = formData.get('mileage') ? Number(formData.get('mileage')) : selectedEquipo.mileage;
    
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
        const equipoRef = doc(db, "equipos", selectedEquipo.id);
        
        await addDoc(collection(db, "equipos", selectedEquipo.id, "maintenanceHistory"), {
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
            nextMaintenance: nextMaintenanceDate ? Timestamp.fromDate(nextMaintenanceDate) : null,
        };

        await updateDoc(equipoRef, updateData);

        toast({ title: "Éxito", description: "Mantención registrada y equipo actualizado."});
        setSelectedEquipo(null);
        await fetchAllData();

    } catch (error) {
        console.error("Error saving maintenance: ", error);
        toast({ title: "Error", description: "No se pudo guardar el registro de mantención.", variant: "destructive" });
    }
  }

  const handlePrint = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Pauta de Mantenimiento Preventivo", 14, 22);
    doc.setFontSize(10);
    doc.text(`Fecha del Informe: ${format(new Date(), 'PPP', { locale: es })}`, 14, 28);
    
    const tableBody = equipos.map(equipo => [
        equipo.detail,
        equipo.category,
        equipo.obraName,
        equipo.status,
        equipo.lastMaintenance ? format(equipo.lastMaintenance.toDate(), 'dd-MM-yyyy') : 'N/A',
        equipo.nextMaintenance ? format(equipo.nextMaintenance.toDate(), 'dd-MM-yyyy') : 'N/A',
    ]);

    autoTable(doc, {
        startY: 35,
        head: [['Equipo', 'Categoría', 'Ubicación', 'Estado', 'Última Mant.', 'Próxima Mant.']],
        body: tableBody,
        theme: 'striped',
        headStyles: { fillColor: '#333', textColor: '#FFF' },
    });

    doc.save(`Pauta_Mantenimiento_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };
  
  const months = eachMonthOfInterval(timelineRange);
  const weeks = eachWeekOfInterval(timelineRange, { weekStartsOn: 1 });
  const totalDaysInTimeline = differenceInDays(timelineRange.end, timelineRange.start);
  const todayIndex = differenceInDays(startOfDay(new Date()), timelineRange.start);


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
       <div className="flex items-center justify-between space-y-2">
            <div>
                <h2 className="text-3xl font-bold tracking-tight font-headline">
                Pauta de Mantención Preventiva
                </h2>
                <p className="text-muted-foreground">
                Línea de tiempo de mantenimientos para todos los equipos registrados.
                </p>
            </div>
            <Button onClick={handlePrint} variant="outline">
                <Printer className="mr-2 h-4 w-4"/>
                Imprimir Pauta
            </Button>
      </div>

       <Card>
           <CardHeader>
               <CardTitle>Línea de Tiempo de Mantenimiento</CardTitle>
               <CardDescription>Haz clic en un equipo o en un ícono de llave para registrar una mantención.</CardDescription>
           </CardHeader>
           <CardContent className="overflow-x-auto">
                <div className="relative" style={{ width: `${weeks.length * WEEK_WIDTH}px` }}>
                    {/* Header */}
                    <div className="sticky top-0 z-10 bg-muted/50 h-16 flex flex-col">
                        <div className="flex-1 flex">
                            {months.map(month => {
                                const start = startOfWeek(startOfMonth(month));
                                const end = endOfWeek(endOfMonth(month));
                                const weeksInMonth = Math.ceil((differenceInDays(end, start) + 1) / 7);
                                const monthWidth = weeksInMonth * WEEK_WIDTH;
                                
                                return (
                                    <div key={month.toISOString()} className="flex-shrink-0 text-center border-r border-b text-sm font-semibold flex items-center justify-center" style={{ width: `${monthWidth}px` }}>
                                        {format(month, 'MMMM yyyy', { locale: es })}
                                    </div>
                                )
                            })}
                        </div>
                         <div className="flex-1 flex">
                             {weeks.map(week => (
                                 <div key={week.toISOString()} className={cn("flex-shrink-0 text-center border-r text-xs flex items-center justify-center")} style={{ width: `${WEEK_WIDTH}px`}}>
                                     {format(week, 'w', {locale: es})}
                                 </div>
                             ))}
                         </div>
                    </div>
                    {/* Body */}
                    <TooltipProvider>
                    <div className="relative" style={{ height: `${equipos.length * 40}px`}}>
                       {/* Today line */}
                        <div className="absolute top-0 h-full w-px bg-destructive z-20" style={{ left: `${(todayIndex / 7) * WEEK_WIDTH}px` }}>
                             <div className="absolute top-0 -translate-x-1/2 bg-destructive text-white text-[10px] font-bold px-1 rounded-full">Hoy</div>
                        </div>

                        {equipos.map((equipo, index) => {
                            const lastMaintDays = equipo.lastMaintenance ? differenceInDays(startOfDay(equipo.lastMaintenance.toDate()), timelineRange.start) : -1;
                            const nextMaintDays = equipo.nextMaintenance ? differenceInDays(startOfDay(equipo.nextMaintenance.toDate()), timelineRange.start) : -1;
                            
                            const barStart = lastMaintDays >= 0 ? lastMaintDays / 7 * WEEK_WIDTH : 0;
                            const barEnd = nextMaintDays >= 0 ? nextMaintDays / 7 * WEEK_WIDTH : (todayIndex / 7) * WEEK_WIDTH;
                            
                            const diffDays = equipo.nextMaintenance ? differenceInDays(equipo.nextMaintenance.toDate(), new Date()) : 999;
                            let colorClass = 'bg-primary/70';
                            if (diffDays < 0) colorClass = 'bg-destructive/70';
                            else if (diffDays <= 7) colorClass = 'bg-orange-400/70';
                            
                            return(
                                <div key={equipo.id} className="absolute w-full h-10 border-t flex items-center group" style={{top: `${index * 40}px`}}>
                                    <div className="sticky left-0 z-20 bg-background group-hover:bg-muted w-48 px-2 py-1 border-r h-full flex items-center cursor-pointer" onClick={() => handleSelectEquipo(equipo)}>
                                        <p className="font-medium truncate text-sm">{equipo.detail}</p>
                                    </div>

                                    {/* Maintenance bar */}
                                    <div 
                                        className={cn("absolute h-2 rounded", colorClass)}
                                        style={{ left: `${barStart}px`, width: `${barEnd - barStart}px` }}
                                    ></div>
                                    
                                     {/* Past Maintenance Markers */}
                                    {equipo.maintenanceHistory.map(record => {
                                        if(!isWithinInterval(record.date.toDate(), timelineRange)) return null;
                                        const recordDays = differenceInDays(startOfDay(record.date.toDate()), timelineRange.start);
                                        return (
                                            <Tooltip key={record.id}>
                                                <TooltipTrigger asChild>
                                                    <div 
                                                        className="absolute z-10 flex items-center justify-center cursor-pointer"
                                                        style={{ left: `${(recordDays / 7) * WEEK_WIDTH}px`, width: `${WEEK_WIDTH}px`, height: '100%' }}
                                                        onClick={() => handleSelectEquipo(equipo)}
                                                    >
                                                        <Wrench className="h-4 w-4 text-muted-foreground" />
                                                    </div>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <p>Mant. Realizada: {format(record.date.toDate(), 'dd-MM-yyyy')}</p>
                                                    <p className="text-xs text-muted-foreground">{record.description.substring(0, 50)}...</p>
                                                </TooltipContent>
                                            </Tooltip>
                                        )
                                    })}

                                    {/* Next Maintenance Marker */}
                                    {nextMaintDays >= 0 && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <div 
                                                    className="absolute z-10 flex items-center justify-center cursor-pointer"
                                                    style={{ left: `${(nextMaintDays / 7) * WEEK_WIDTH}px`, width: `${WEEK_WIDTH}px`, height: '100%' }}
                                                    onClick={() => handleSelectEquipo(equipo)}
                                                >
                                                     <Wrench className={cn("h-5 w-5", colorClass.replace('/70', ''))} />
                                                </div>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{equipo.detail}</p>
                                                <p>Próx. Mant: {format(equipo.nextMaintenance!.toDate(), 'dd-MM-yyyy')}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                    </TooltipProvider>
                </div>
           </CardContent>
       </Card>

        <Dialog open={!!selectedEquipo} onOpenChange={(isOpen) => !isOpen && setSelectedEquipo(null)}>
            <DialogContent className="sm:max-w-4xl">
                 <DialogHeader>
                    <DialogTitle>Registrar Mantención</DialogTitle>
                    <DialogDescription>Equipo: <span className="font-semibold">{selectedEquipo?.detail}</span></DialogDescription>
                </DialogHeader>
                 <form onSubmit={handleMaintenanceSubmit}>
                    <ScrollArea className="max-h-[70vh] p-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                                <h4 className="font-semibold border-b pb-2">Registrar Nueva Mantención</h4>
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
                                    <Input id="hours" name="hours" type="number" defaultValue={selectedEquipo?.hours}/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="mileage">Kilometraje actual</Label>
                                    <Input id="mileage" name="mileage" type="number" defaultValue={selectedEquipo?.mileage}/>
                                </div>
                                
                                <div className="space-y-4 border-t pt-4">
                                    <h4 className="font-semibold">Tareas Realizadas</h4>
                                    <p className="text-sm text-muted-foreground">La IA sugiere las siguientes tareas para un(a) <span className="font-bold">{selectedEquipo?.category}</span>.</p>
                                    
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
                                        <Textarea id="otherTasks" name="otherTasks" placeholder="Describe cualquier otra tarea realizada."/>
                                    </div>
                                    <div className="space-y-2 pt-2">
                                        <Label htmlFor="nextMaintenance">Establecer Próxima Mantención (Opcional)</Label>
                                        <DatePicker name="nextMaintenance" className="w-full"/>
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-4">
                                <h4 className="font-semibold border-b pb-2">Historial de Mantenciones</h4>
                                <ScrollArea className="h-96">
                                     <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Fecha</TableHead>
                                                <TableHead>Realizado Por</TableHead>
                                                <TableHead>Descripción</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {selectedEquipo?.maintenanceHistory?.map(record => (
                                                <TableRow key={record.id}>
                                                    <TableCell>{format(record.date.toDate(), 'dd-MM-yyyy')}</TableCell>
                                                    <TableCell>{record.realizedBy}</TableCell>
                                                    <TableCell className="whitespace-pre-wrap">{record.description}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </ScrollArea>
                            </div>
                        </div>

                    </ScrollArea>
                    <DialogFooter className="mt-4">
                        <Button type="button" variant="outline" onClick={() => setSelectedEquipo(null)}>Cancelar</Button>
                        <Button type="submit">Guardar Registro</Button>
                    </DialogFooter>
                 </form>
            </DialogContent>
        </Dialog>
    </div>
  );
}

    