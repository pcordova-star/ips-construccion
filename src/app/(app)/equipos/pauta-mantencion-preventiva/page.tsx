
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
import { Calendar, dateFnsLocalizer, Event, Views } from 'react-big-calendar';
import { format, getDay, parse, startOfWeek, add } from 'date-fns';
import { es } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/shared/date-picker";
import { Loader2 } from "lucide-react";
import { suggestMaintenancePlan, SuggestMaintenanceOutput } from "@/ai/flows/suggest-maintenance";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";


const locales = {
  'es': es,
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

type Equipment = {
  id: string;
  detail: string;
  category: string;
  nextMaintenance?: Timestamp;
  hours?: number;
  mileage?: number;
  maintenanceHistory: MaintenanceRecord[];
};

type MaintenanceRecord = {
    id: string;
    date: Timestamp;
    realizedBy: string;
    description: string;
};

interface MaintenanceEvent extends Event {
  resource: Equipment;
}

export default function PautaMantencionPage() {
  const [events, setEvents] = React.useState<MaintenanceEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = React.useState<MaintenanceEvent | null>(null);
  const [isAiLoading, setIsAiLoading] = React.useState(false);
  const [maintenanceSuggestions, setMaintenanceSuggestions] = React.useState<SuggestMaintenanceOutput['suggestions']>([]);
  const { toast } = useToast();

  const fetchEquipos = React.useCallback(async () => {
    try {
      const equipoSnapshot = await getDocs(query(collection(db, "equipos"), orderBy("category")));
      const maintenanceEvents: MaintenanceEvent[] = [];
      
      const equiposListPromises = equipoSnapshot.docs.map(
        async (doc: QueryDocumentSnapshot<DocumentData>) => {
          const data = doc.data();
           const historyQuery = query(collection(db, "equipos", doc.id, "maintenanceHistory"), orderBy("date", "desc"));
          const historySnapshot = await getDocs(historyQuery);
          const maintenanceHistory = historySnapshot.docs.map(d => ({ id: d.id, ...d.data() })) as MaintenanceRecord[];

          return {
            id: doc.id,
            ...data,
            maintenanceHistory,
          } as Equipment;
        }
      );
      const equiposList = await Promise.all(equiposListPromises);

      equiposList.forEach(equipo => {
        if (equipo.nextMaintenance) {
          const nextMaintenanceDate = equipo.nextMaintenance.toDate();
          const today = new Date();
          today.setHours(0,0,0,0);
          
          let eventStyle: React.CSSProperties = {};
          const diffDays = (nextMaintenanceDate.getTime() - today.getTime()) / (1000 * 3600 * 24);

          if (diffDays < 0) {
             eventStyle.backgroundColor = 'hsl(var(--destructive))';
          } else if (diffDays <= 7) {
            eventStyle.backgroundColor = 'hsl(var(--accent))';
          } else {
             eventStyle.backgroundColor = 'hsl(var(--primary))';
          }

          maintenanceEvents.push({
            title: equipo.detail,
            start: nextMaintenanceDate,
            end: nextMaintenanceDate,
            allDay: true,
            resource: equipo,
            style: eventStyle,
          });
        }
      });
      setEvents(maintenanceEvents);
    } catch (error) {
      console.error("Error fetching equipos:", error);
      toast({ title: "Error", description: "No se pudieron cargar los datos de mantenimiento.", variant: "destructive" });
    }
  }, [toast]);
  
  React.useEffect(() => {
    fetchEquipos();
  }, [fetchEquipos]);

  const handleSelectEvent = async (event: MaintenanceEvent) => {
    setSelectedEvent(event);
    setIsAiLoading(true);
    try {
        const result = await suggestMaintenancePlan({ equipmentType: event.resource.category });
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
    if (!selectedEvent) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const realizedBy = formData.get('realizedBy') as string;
    const date = formData.get('date') ? new Date(formData.get('date') as string) : new Date();
    const hours = formData.get('hours') ? Number(formData.get('hours')) : selectedEvent.resource.hours;
    const mileage = formData.get('mileage') ? Number(formData.get('mileage')) : selectedEvent.resource.mileage;
    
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
        const equipoRef = doc(db, "equipos", selectedEvent.resource.id);
        
        await addDoc(collection(db, "equipos", selectedEvent.resource.id, "maintenanceHistory"), {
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
        setSelectedEvent(null);
        await fetchEquipos();

    } catch (error) {
        console.error("Error saving maintenance: ", error);
        toast({ title: "Error", description: "No se pudo guardar el registro de mantención.", variant: "destructive" });
    }
  }


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
       <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Pauta de Mantención Preventiva
        </h2>
        <p className="text-muted-foreground">
          Calendario de mantenimiento para todos los equipos registrados.
        </p>
      </div>

       <Card>
           <CardHeader>
               <CardTitle>Calendario de Mantenimiento</CardTitle>
               <CardDescription>Haz clic en un evento para ver detalles y registrar una mantención.</CardDescription>
           </CardHeader>
           <CardContent>
                <div style={{ height: '70vh' }}>
                    <Calendar
                        localizer={localizer}
                        events={events}
                        startAccessor="start"
                        endAccessor="end"
                        messages={{
                            next: "Siguiente",
                            previous: "Anterior",
                            today: "Hoy",
                            month: "Mes",
                            week: "Semana",
                            day: "Día",
                            agenda: "Agenda",
                        }}
                        onSelectEvent={handleSelectEvent}
                        eventPropGetter={(event) => ({ style: event.style })}
                        views={[Views.MONTH, Views.WEEK, Views.AGENDA]}
                    />
                </div>
           </CardContent>
       </Card>

        <Dialog open={!!selectedEvent} onOpenChange={(isOpen) => !isOpen && setSelectedEvent(null)}>
            <DialogContent className="sm:max-w-4xl">
                 <DialogHeader>
                    <DialogTitle>Registrar Mantención</DialogTitle>
                    <DialogDescription>Equipo: <span className="font-semibold">{selectedEvent?.resource.detail}</span></DialogDescription>
                </DialogHeader>
                 <form onSubmit={handleMaintenanceSubmit}>
                    <ScrollArea className="max-h-[70vh] p-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Maintenance Form */}
                            <div className="space-y-4">
                                <h4 className="font-semibold border-b pb-2">Registrar Nueva Mantención</h4>
                                <div className="space-y-2">
                                    <Label htmlFor="date">Fecha de Mantención</Label>
                                    <DatePicker name="date" defaultDate={new Date()} className="w-full"/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="realizedBy">Realizada por</Label>
                                    <Input id="realizedBy" name="realizedBy" required placeholder="Nombre o empresa"/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="hours">Horas de uso actuales</Label>
                                    <Input id="hours" name="hours" type="number" defaultValue={selectedEvent?.resource.hours}/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="mileage">Kilometraje actual</Label>
                                    <Input id="mileage" name="mileage" type="number" defaultValue={selectedEvent?.resource.mileage}/>
                                </div>
                                
                                <div className="space-y-4 border-t pt-4">
                                    <h4 className="font-semibold">Tareas de Mantenimiento Realizadas</h4>
                                    <p className="text-sm text-muted-foreground">La IA sugiere las siguientes tareas para un(a) <span className="font-bold">{selectedEvent?.resource.category}</span>. Selecciona las que apliquen.</p>
                                    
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
                            </div>
                            {/* Maintenance History */}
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
                                            {selectedEvent?.resource.maintenanceHistory?.map(record => (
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
                        <Button type="button" variant="outline" onClick={() => setSelectedEvent(null)}>Cancelar</Button>
                        <Button type="submit">Guardar Registro</Button>
                    </DialogFooter>
                 </form>
            </DialogContent>
        </Dialog>
    </div>
  );
}
