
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  doc,
  DocumentData,
  QueryDocumentSnapshot,
  Timestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/shared/date-picker";
import { useToast } from "@/hooks/use-toast";
import type { Obra } from "../page";
import type { Task } from "../lib/types";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

const IVA_RATE = 0.19;

export default function EstadoDePagoPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const pdfRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const fetchObras = async () => {
      const obrasCol = collection(db, "obras");
      const q = query(obrasCol, orderBy("name"));
      const obrasSnapshot = await getDocs(q);
      const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Obra[];
      setObras(obrasList);
    };
    fetchObras();
  }, []);

  const handleFetchTasks = async (obraId: string) => {
    setSelectedObraId(obraId);
    setLoading(true);
    try {
        const tasksCol = collection(db, "tasks");
        const q = query(tasksCol, where("obraId", "==", obraId), orderBy("start"));
        const taskSnapshot = await getDocs(q);
        const tasksList = taskSnapshot.docs.map(
            (doc: QueryDocumentSnapshot<DocumentData>) => ({
            id: doc.id,
            ...doc.data(),
            })
        ) as Task[];
        setTasks(tasksList);
    } catch (error) {
        console.error("Error fetching tasks:", error);
        toast({ title: "Error", description: "No se pudieron cargar las partidas de la obra.", variant: "destructive" });
    } finally {
        setLoading(false);
    }
  };
  
  const handleExportPDF = async () => {
    const input = pdfRef.current;
    if (!input) {
        toast({ title: "Error", description: "No se encontró la tabla para exportar.", variant: "destructive" });
        return;
    }

    try {
        const canvas = await html2canvas(input, { scale: 2 });
        const imgData = canvas.toDataURL('image/png');
        
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        const ratio = imgWidth / imgHeight;
        
        let newImgWidth = pdfWidth - 20; // A4 width with margin
        let newImgHeight = newImgWidth / ratio;

        if (newImgHeight > pdfHeight - 20) {
            newImgHeight = pdfHeight - 20;
            newImgWidth = newImgHeight * ratio;
        }

        const x = (pdfWidth - newImgWidth) / 2;

        pdf.addImage(imgData, 'PNG', x, 10, newImgWidth, newImgHeight);
        pdf.save("Estado_de_Pago.pdf");
    } catch (error) {
        console.error("Error generando el PDF:", error);
        toast({ title: "Error", description: "No se pudo generar el PDF.", variant: "destructive" });
    }
};

  const totals = React.useMemo(() => {
    const totalNeto = tasks.reduce((sum, task) => sum + task.cost, 0);
    const totalAvance = tasks.reduce((sum, task) => sum + (task.cost * (task.progress / 100)), 0);
    const totalIva = totalAvance * IVA_RATE;
    const totalGeneral = totalAvance + totalIva;

    return { totalNeto, totalAvance, totalIva, totalGeneral };
  }, [tasks]);

  const selectedObra = React.useMemo(() => {
    return obras.find(o => o.id === selectedObraId);
  }, [selectedObraId, obras]);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Generación de Estado de Pago
        </h2>
        <p className="text-muted-foreground">
          Selecciona una obra para generar el estado de pago basado en el avance físico.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <Label>Obra</Label>
              <Select onValueChange={handleFetchTasks} value={selectedObraId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar una obra" />
                </SelectTrigger>
                <SelectContent>
                  {obras.map((obra) => (
                    <SelectItem key={obra.id} value={obra.id}>
                      {obra.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
             <div className="space-y-2">
              <Label>Fecha de Corte</Label>
              <DatePicker name="cutoffDate" defaultDate={new Date()} />
            </div>
          </div>
        </CardHeader>
        <CardContent ref={pdfRef} className="p-6">
            <CardTitle className="mb-2">Detalle del Estado de Pago</CardTitle>
            <CardDescription className="mb-4">
                Cliente: {selectedObra?.clientName || 'N/A'}
            </CardDescription>
          <div className="border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40%]">Actividad / Partida</TableHead>
                  <TableHead>Costo Total Partida</TableHead>
                  <TableHead>Avance Físico</TableHead>
                  <TableHead className="text-right">Monto a Cobrar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center">
                      Cargando partidas...
                    </TableCell>
                  </TableRow>
                ) : tasks.length > 0 ? (
                  tasks.map((task) => (
                    <TableRow key={task.id}>
                      <TableCell className="font-medium">{task.name}</TableCell>
                      <TableCell>${task.cost.toLocaleString("es-CL")}</TableCell>
                      <TableCell>{task.progress}%</TableCell>
                      <TableCell className="text-right font-semibold">
                        ${(task.cost * (task.progress / 100)).toLocaleString("es-CL")}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                   <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center">
                      Selecciona una obra para ver sus partidas.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
              {tasks.length > 0 && (
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={3} className="text-right font-medium">Subtotal Neto</TableCell>
                    <TableCell className="text-right font-bold">${totals.totalAvance.toLocaleString("es-CL")}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={3} className="text-right font-medium">IVA (19%)</TableCell>
                    <TableCell className="text-right font-bold">${totals.totalIva.toLocaleString("es-CL")}</TableCell>
                  </TableRow>
                  <TableRow className="text-base bg-muted/50">
                    <TableCell colSpan={3} className="text-right font-bold">TOTAL ESTADO DE PAGO</TableCell>
                    <TableCell className="text-right font-extrabold">${totals.totalGeneral.toLocaleString("es-CL")}</TableCell>
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          </div>
        </CardContent>
        <CardFooter className="flex justify-end">
            <Button onClick={handleExportPDF} disabled={tasks.length === 0}>Exportar como PDF</Button>
        </CardFooter>
      </Card>
    </div>
  );
}
