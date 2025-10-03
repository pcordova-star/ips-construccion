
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { DatePicker } from "@/components/shared/date-picker";
import { collection, getDocs, query, where, orderBy, addDoc, serverTimestamp, Timestamp, doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Label } from "@/components/ui/label";
import { Loader2, Save, FileDown } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type Obra = {
    id: string;
    name: string;
};

type Person = {
  id: string;
  name: string;
  rut: string;
};

type AttendanceStatus = "Presente" | "Ausente" | "Licencia";

type AttendanceRecord = {
    personId: string;
    status: AttendanceStatus;
}

export default function AsistenciaPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(new Date());
  const [attendance, setAttendance] = React.useState<Map<string, AttendanceStatus>>(new Map());
  const [loading, setLoading] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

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
    if (!selectedObraId || !selectedDate) return;

    setLoading(true);
    try {
        const personnelQuery = query(collection(db, "personnel"), where("obraId", "==", selectedObraId));
        const personnelSnapshot = await getDocs(personnelQuery);
        const personnelList = personnelSnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id })) as Person[];
        setPersonnel(personnelList);

        const attendanceId = `${selectedObraId}_${format(selectedDate, "yyyy-MM-dd")}`;
        const attendanceDocRef = doc(db, "attendanceRecords", attendanceId);
        const attendanceDoc = await getDoc(attendanceDocRef);
        
        const newAttendanceMap = new Map<string, AttendanceStatus>();
        if(attendanceDoc.exists()) {
            const records = attendanceDoc.data().records as AttendanceRecord[];
            records.forEach(rec => newAttendanceMap.set(rec.personId, rec.status));
        } else {
             personnelList.forEach(p => newAttendanceMap.set(p.id, "Presente"));
        }
        setAttendance(newAttendanceMap);

    } catch (error) {
        console.error("Error fetching data:", error);
        toast({ title: "Error", description: "No se pudieron cargar los datos de asistencia.", variant: "destructive" });
    } finally {
        setLoading(false);
    }
  }, [selectedObraId, selectedDate, toast]);


  React.useEffect(() => {
    fetchPersonnelAndAttendance();
  }, [selectedObraId, selectedDate, fetchPersonnelAndAttendance]);


  const handleStatusChange = (personId: string, status: AttendanceStatus) => {
    setAttendance(prev => new Map(prev).set(personId, status));
  };
  
  const handleSaveAttendance = async () => {
    if (!selectedObraId || !selectedDate) {
        toast({ title: "Faltan datos", description: "Selecciona una obra y una fecha.", variant: "destructive" });
        return;
    }

    setIsSaving(true);
    const attendanceId = `${selectedObraId}_${format(selectedDate, "yyyy-MM-dd")}`;
    const attendanceDocRef = doc(db, "attendanceRecords", attendanceId);

    const records: AttendanceRecord[] = Array.from(attendance.entries()).map(([personId, status]) => ({ personId, status }));

    try {
        await setDoc(attendanceDocRef, {
            obraId: selectedObraId,
            date: Timestamp.fromDate(selectedDate),
            records: records,
            lastUpdated: serverTimestamp(),
        }, { merge: true });
        
        toast({ title: "Éxito", description: "La asistencia ha sido guardada correctamente." });

    } catch (error) {
        console.error("Error saving attendance:", error);
        toast({ title: "Error", description: "No se pudo guardar la asistencia.", variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  };
  
  const handleGenerateReport = () => {
    if (!selectedObraId || !selectedDate || personnel.length === 0) {
        toast({ title: "Datos insuficientes", description: "No hay datos para generar el informe.", variant: "destructive" });
        return;
    }
    const obra = obras.find(o => o.id === selectedObraId);
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Informe de Asistencia Diario", 14, 22);
    doc.setFontSize(12);
    doc.text(`Obra: ${obra?.name}`, 14, 32);
    doc.text(`Fecha: ${format(selectedDate, 'PPP', { locale: es })}`, 14, 38);

    const tableBody = personnel.map(p => [
        p.name,
        p.rut,
        attendance.get(p.id) || 'No registrado'
    ]);

    autoTable(doc, {
        startY: 45,
        head: [['Nombre Trabajador', 'RUT', 'Estado']],
        body: tableBody,
        theme: 'striped',
        headStyles: { fillColor: '#333', textColor: '#FFF' },
    });
    
    doc.save(`Asistencia_${obra?.name?.replace(/ /g, '_')}_${format(selectedDate, 'yyyy-MM-dd')}.pdf`);
  };

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Control de Asistencia
          </h2>
          <p className="text-muted-foreground">
            Registra la asistencia diaria del personal por cada obra.
          </p>
        </div>
      </div>
      
      <Card>
          <CardHeader>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                    <Label htmlFor="obra">Obra</Label>
                    <Select onValueChange={setSelectedObraId} value={selectedObraId}>
                        <SelectTrigger><SelectValue placeholder="Selecciona una obra..."/></SelectTrigger>
                        <SelectContent>
                            {obras.map(obra => <SelectItem key={obra.id} value={obra.id}>{obra.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="fecha">Fecha</Label>
                    <DatePicker name="fecha" onSelect={setSelectedDate} selected={selectedDate}/>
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
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nombre</TableHead>
                            <TableHead>RUT</TableHead>
                            <TableHead className="w-1/3">Estado</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {personnel.map(person => (
                            <TableRow key={person.id}>
                                <TableCell className="font-medium">{person.name}</TableCell>
                                <TableCell>{person.rut}</TableCell>
                                <TableCell>
                                    <RadioGroup
                                        value={attendance.get(person.id)}
                                        onValueChange={(value) => handleStatusChange(person.id, value as AttendanceStatus)}
                                        className="flex gap-4"
                                    >
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="Presente" id={`presente-${person.id}`} />
                                            <Label htmlFor={`presente-${person.id}`}>Presente</Label>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="Ausente" id={`ausente-${person.id}`} />
                                            <Label htmlFor={`ausente-${person.id}`}>Ausente</Label>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <RadioGroupItem value="Licencia" id={`licencia-${person.id}`} />
                                            <Label htmlFor={`licencia-${person.id}`}>Licencia</Label>
                                        </div>
                                    </RadioGroup>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            )}
             <div className="flex justify-end gap-2 mt-6">
                <Button variant="outline" onClick={handleGenerateReport} disabled={personnel.length === 0 || loading}>
                    <FileDown className="mr-2 h-4 w-4"/>
                    Generar Informe
                </Button>
                <Button onClick={handleSaveAttendance} disabled={isSaving || loading || personnel.length === 0}>
                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>}
                    Guardar Asistencia
                </Button>
             </div>
          </CardContent>
      </Card>
    </div>
  );
}
