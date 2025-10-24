"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collection, getDocs, query, where, orderBy, setDoc, doc, getDoc, Timestamp, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { Loader2, Save, FileDown, ChevronLeft, ChevronRight, Check, X, Hand, Hourglass, Info } from "lucide-react";
import { format, getDaysInMonth, startOfMonth, addMonths, subMonths, isWeekend, setDate, isFuture, startOfToday, isSameMonth } from "date-fns";
import { es } from "date-fns/locale";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { holidays } from "@/lib/holidays";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Icons } from "@/components/icons";


type Obra = {
    id: string;
    name: string;
};

type Person = {
  id: string;
  name: string;
  rut: string;
};

type AttendanceStatus = "Presente" | "Ausente" | "Licencia" | "Permiso";

type DailyAttendanceRecord = {
    status: AttendanceStatus;
    hours?: number;
    notes?: string;
};

type DailyAttendance = {
    [personId: string]: DailyAttendanceRecord;
};

const statusMap: Record<AttendanceStatus, { icon: React.ElementType, label: string, symbol: string, color: string }> = {
    'Presente': { icon: Check, label: 'Presente', symbol: 'P', color: 'text-green-600' },
    'Ausente': { icon: X, label: 'Ausente', symbol: 'A', color: 'text-red-600' },
    'Licencia': { icon: Hand, label: 'Licencia Médica', symbol: 'L.M', color: 'text-yellow-600' },
    'Permiso': { icon: Hourglass, label: 'Permiso', symbol: 'P*', color: 'text-blue-600' },
};


export default function AsistenciaPage() {
  const router = useRouter();
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [currentMonth, setCurrentMonth] = React.useState(new Date());
  const [attendance, setAttendance] = React.useState<Map<string, DailyAttendance>>(new Map()); // Key: yyyy-MM-dd
  const [loading, setLoading] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [openPopover, setOpenPopover] = React.useState<string | null>(null);

  const { toast } = useToast();

  React.useEffect(() => {
    const fetchObras = async () => {
        const obrasSnapshot = await getDocs(query(collection(db, "obras"), orderBy("name")));
        const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name })) as Obra[];
        setObras(obrasList);
    };
    fetchObras();
  }, []);
  
  const fetchPersonnelAndAttendance = React.useCallback(async () => {
    if (!selectedObraId) return;
    
    setLoading(true);
    try {
      const personnelQuery = query(collection(db, "personnel"), where("obraId", "==", selectedObraId));
      const personnelSnapshot = await getDocs(personnelQuery);
      const personnelList = personnelSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as Person[];
      setPersonnel(personnelList);
      
      const monthStr = format(currentMonth, "yyyy-MM");
      const attendanceDocRef = doc(db, "attendanceRecords", `${selectedObraId}_${monthStr}`);
      const attendanceDoc = await getDoc(attendanceDocRef);
      
      const newAttendanceMap = new Map<string, DailyAttendance>();
      if (attendanceDoc.exists()) {
        const data = attendanceDoc.data() as { days: { [day: string]: DailyAttendance } };
        Object.entries(data.days).forEach(([day, dailyAtt]) => {
          newAttendanceMap.set(`${monthStr}-${day.padStart(2, '0')}`, dailyAtt);
        });
      }
      setAttendance(newAttendanceMap);

    } catch (error) {
      console.error("Error fetching data:", error);
      toast({ title: "Error", description: "No se pudieron cargar los datos de asistencia.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [selectedObraId, currentMonth, toast]);

  React.useEffect(() => {
    fetchPersonnelAndAttendance();
  }, [selectedObraId, currentMonth, fetchPersonnelAndAttendance]);


  const handleStatusChange = (personId: string, day: number, newRecord: Partial<DailyAttendanceRecord>) => {
    const dateKey = format(setDate(currentMonth, day), "yyyy-MM-dd");
    setAttendance(prev => {
        const newMap = new Map(prev);
        const dayAttendance = newMap.get(dateKey) || {};
        const currentRecord = dayAttendance[personId] || { status: 'Presente' };
        
        dayAttendance[personId] = { ...currentRecord, ...newRecord };
        
        newMap.set(dateKey, dayAttendance);
        return newMap;
    });
  };

  const handleSaveAttendance = async () => {
    if (!selectedObraId) {
      toast({ title: "Faltan datos", description: "Selecciona una obra.", variant: "destructive" });
      return;
    }
    setIsSaving(true);
    const monthStr = format(currentMonth, "yyyy-MM");
    const attendanceDocRef = doc(db, "attendanceRecords", `${selectedObraId}_${monthStr}`);

    const daysData: { [day: string]: DailyAttendance } = {};
    attendance.forEach((dailyAtt, dateKey) => {
      const day = format(new Date(dateKey + 'T12:00:00'), 'd'); // Avoid timezone issues
      daysData[day] = dailyAtt;
    });

    try {
      await setDoc(attendanceDocRef, {
        obraId: selectedObraId,
        month: monthStr,
        days: daysData,
        lastUpdated: serverTimestamp(),
      }, { merge: true });
      
      toast({ title: "Éxito", description: "La asistencia del mes ha sido guardada." });
    } catch (error) {
      console.error("Error saving attendance:", error);
      toast({ title: "Error", description: "No se pudo guardar la asistencia.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateReport = () => {
    if (!selectedObraId || personnel.length === 0) {
      toast({ title: "Datos insuficientes", description: "No hay datos para generar el informe.", variant: "destructive" });
      return;
    }
    const obra = obras.find(o => o.id === selectedObraId);
    const doc = new jsPDF('l', 'mm', 'a4'); // Landscape

    const today = new Date();
    const isCurrentMonthReport = isSameMonth(currentMonth, today);
    const lastDayOfMonth = isCurrentMonthReport ? today.getDate() : getDaysInMonth(currentMonth);

    const logoImg = new Image();
    logoImg.src = '/logoips.png';
    
    logoImg.onload = () => {
        doc.addImage(logoImg, 'PNG', 14, 10, 20, 20);
        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        doc.text("INFORME DE ASISTENCIA MENSUAL", doc.internal.pageSize.getWidth() / 2, 20, { align: 'center' });
        
        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        doc.text(`Obra: ${obra?.name}`, 14, 35);
        doc.text(`Periodo: ${format(currentMonth, 'MMMM yyyy', { locale: es })}`, doc.internal.pageSize.getWidth() - 14, 35, { align: 'right'});

        const daysOfMonth = Array.from({ length: lastDayOfMonth }, (_, i) => i + 1);
        const head = [["Trabajador", ...daysOfMonth.map(String), "P", "A", "L.M", "P*"]];
        
        const body = personnel.map(p => {
            let present = 0, absent = 0, license = 0, permission = 0;
            const attendanceRow = daysOfMonth.map(day => {
                const date = setDate(currentMonth, day);
                const holidayKey = format(date, 'MM-dd');
                if (isWeekend(date)) return 'S'; // Sábado/Domingo
                if (holidays[holidayKey]) return 'F';

                const dateKey = format(date, "yyyy-MM-dd");
                const record = attendance.get(dateKey)?.[p.id];
                const status = record?.status || 'Presente';
                
                switch(status) {
                    case 'Presente': present++; break;
                    case 'Ausente': absent++; break;
                    case 'Licencia': license++; break;
                    case 'Permiso': permission++; break;
                }
                const symbol = statusMap[status].symbol;
                return record?.notes ? `${symbol}*` : symbol;
            });
            return [p.name, ...attendanceRow, present, absent, license, permission];
        });

        autoTable(doc, {
            startY: 45,
            head: head,
            body: body,
            theme: 'grid',
            headStyles: { halign: 'center', fillColor: '#333', textColor: '#FFF', fontSize: 8 },
            styles: { fontSize: 7, cellPadding: 1, halign: 'center' },
            columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
        });

        let finalY = (doc as any).lastAutoTable.finalY + 10;
        
        doc.setFontSize(10);
        doc.text("Simbología:", 14, finalY);
        autoTable(doc, {
          startY: finalY + 2,
          theme: 'plain',
          body: [
            ['P: Presente', 'A: Ausente', 'L.M: Licencia Médica', 'P*: Permiso'],
            ['S: Sábado/Domingo', 'F: Feriado', '*: El registro tiene notas', ''],
          ],
          styles: { fontSize: 8 },
        });
        
        doc.save(`Asistencia_${obra?.name?.replace(/ /g, '_')}_${format(currentMonth, 'yyyy-MM')}.pdf`);
    }
  };
  
  const daysInMonth = getDaysInMonth(currentMonth);
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const today = startOfToday();
  
  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
           <Button variant="ghost" onClick={() => router.back()} className="mb-2 -ml-4">
                <ChevronLeft className="mr-2 h-4 w-4"/>
                Volver
            </Button>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Control de Asistencia Mensual
          </h2>
          <p className="text-muted-foreground">
            Registra la asistencia de todo el personal en una vista de calendario.
          </p>
        </div>
      </div>
      
      <Card>
          <CardHeader>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="obra">Obra</Label>
                        <Select onValueChange={setSelectedObraId} value={selectedObraId}>
                            <SelectTrigger className="w-full md:w-64"><SelectValue placeholder="Selecciona una obra..."/></SelectTrigger>
                            <SelectContent>
                                {obras.map(obra => <SelectItem key={obra.id} value={obra.id}>{obra.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                         <Label>Mes</Label>
                         <div className="flex items-center gap-2">
                             <Button variant="outline" size="icon" onClick={() => setCurrentMonth(prev => subMonths(prev, 1))}>
                                 <ChevronLeft className="h-4 w-4"/>
                             </Button>
                             <span className="font-semibold w-32 text-center capitalize">{format(currentMonth, 'MMMM yyyy', {locale: es})}</span>
                              <Button variant="outline" size="icon" onClick={() => setCurrentMonth(prev => addMonths(prev, 1))}>
                                 <ChevronRight className="h-4 w-4"/>
                             </Button>
                         </div>
                    </div>
                </div>
                 <div className="flex items-center gap-2">
                     <Button variant="outline" onClick={handleGenerateReport} disabled={personnel.length === 0 || loading}>
                        <FileDown className="mr-2 h-4 w-4"/>
                        Generar Informe Mensual
                    </Button>
                    <Button onClick={handleSaveAttendance} disabled={isSaving || loading || personnel.length === 0}>
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>}
                        Guardar Cambios
                    </Button>
                 </div>
              </div>
          </CardHeader>
          <CardContent>
            {loading ? (
                 <div className="flex justify-center items-center h-48"><Loader2 className="h-8 w-8 animate-spin"/></div>
            ) : personnel.length === 0 && selectedObraId ? (
                 <p className="text-center text-muted-foreground py-10">No hay personal asignado a esta obra.</p>
            ) : !selectedObraId ? (
                <p className="text-center text-muted-foreground py-10">Por favor, selecciona una obra para comenzar.</p>
            ) : (
              <TooltipProvider>
                <div className="overflow-x-auto border rounded-lg">
                <Table className="min-w-full">
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="sticky left-0 bg-muted/50 z-10 w-48 min-w-48">Trabajador</TableHead>
                            {daysArray.map(day => {
                                const date = setDate(currentMonth, day);
                                const isWknd = isWeekend(date);
                                const holidayKey = format(date, "MM-dd");
                                const holidayName = holidays[holidayKey];
                                
                                return (
                                  <Tooltip key={day}>
                                    <TooltipTrigger asChild>
                                      <TableHead className={cn("text-center p-1 h-16 w-12 min-w-12", (isWknd || holidayName) && 'bg-muted')}>
                                          <div className="flex flex-col items-center">
                                              <span className="text-xs text-muted-foreground">{format(date, 'EEE', {locale: es})}</span>
                                              <span className="font-bold text-lg">{day}</span>
                                          </div>
                                      </TableHead>
                                    </TooltipTrigger>
                                    {holidayName && <TooltipContent><p>{holidayName}</p></TooltipContent>}
                                  </Tooltip>
                                );
                            })}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {personnel.map(person => (
                            <TableRow key={person.id}>
                                <TableCell className="sticky left-0 bg-background font-medium w-48 min-w-48">{person.name}</TableCell>
                                {daysArray.map(day => {
                                     const date = setDate(currentMonth, day);
                                     const dateKey = format(date, "yyyy-MM-dd");
                                     const record = attendance.get(dateKey)?.[person.id] || { status: 'Presente' };
                                     const isWknd = isWeekend(date);
                                     const holidayKey = format(date, 'MM-dd');
                                     const holidayName = holidays[holidayKey];
                                     const isFutureDay = isFuture(date) && !isSameMonth(date, today);
                                     const StatusIcon = statusMap[record.status]?.icon || Check;
                                     const popoverKey = `${person.id}-${day}`;
                                     
                                     if(isWknd || holidayName) {
                                         return <TableCell key={day} className="bg-muted" />;
                                     }

                                     return (
                                        <TableCell key={day} className={cn("text-center p-1", isFutureDay && "bg-slate-50")}>
                                            <Popover open={openPopover === popoverKey} onOpenChange={(open) => setOpenPopover(open ? popoverKey : null)}>
                                                <PopoverTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full relative">
                                                        <StatusIcon className={cn(statusMap[record.status]?.color)} />
                                                        {record.notes && <Info className="absolute -top-1 -right-1 h-3 w-3 text-blue-500 fill-blue-500"/>}
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-64 p-4 space-y-4">
                                                    <div className="space-y-2">
                                                      <h4 className="font-medium leading-none">Editar Asistencia</h4>
                                                      <p className="text-sm text-muted-foreground">{person.name} - {format(date, "dd/MM/yyyy")}</p>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label>Estado</Label>
                                                        <Select value={record.status} onValueChange={(value) => handleStatusChange(person.id, day, { status: value as AttendanceStatus })}>
                                                            <SelectTrigger><SelectValue/></SelectTrigger>
                                                            <SelectContent>
                                                                {Object.entries(statusMap).map(([key, value]) => (
                                                                    <SelectItem key={key} value={key}>{value.label}</SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label>Horas Trabajadas</Label>
                                                        <Input type="number" defaultValue={record.hours} onBlur={(e) => handleStatusChange(person.id, day, { hours: Number(e.target.value) })} placeholder="Ej: 9"/>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label>Notas</Label>
                                                        <Textarea defaultValue={record.notes} onBlur={(e) => handleStatusChange(person.id, day, { notes: e.target.value })} placeholder="Ej: 2 horas extras"/>
                                                    </div>
                                                    <Button size="sm" className="w-full" onClick={() => setOpenPopover(null)}>Cerrar</Button>
                                                </PopoverContent>
                                            </Popover>
                                        </TableCell>
                                     )
                                })}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                </div>
              </TooltipProvider>
            )}
          </CardContent>
      </Card>
    </div>
  );
}
