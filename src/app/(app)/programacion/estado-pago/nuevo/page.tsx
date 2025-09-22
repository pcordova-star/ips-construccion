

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
  Timestamp,
  writeBatch,
  getDoc,
  serverTimestamp
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/shared/date-picker";
import { useToast } from "@/hooks/use-toast";
import type { Task } from "../../lib/types";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Icons } from "@/components/icons";
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useSearchParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

const IVA_RATE = 0.19;

type Obra = {
  id: string;
  name: string;
  clientName: string;
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
}

type PaymentStatus = {
    id: string;
    obraId: string;
    correlative: number;
    cutoffDate: Timestamp;
    totalAmount: number;
    status: "Generado" | "Aprobado" | "Observado" | "Cancelado";
    tasks: Task[]; // Snapshot of tasks at the moment of creation
};

export default function NuevoEstadoDePagoPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | undefined>();
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [cutoffDate, setCutoffDate] = React.useState<Date | undefined>(new Date());
  const [correlative, setCorrelative] = React.useState<number>(0);
  const { toast } = useToast();
  const pdfRef = React.useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const router = useRouter();

  const editId = searchParams.get('id');
  const isEditMode = !!editId;

  const fetchTasksForObra = async (obraId: string) => {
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
        toast({ title: "Error", description: "No se pudieron cargar los datos de la obra.", variant: "destructive" });
    } finally {
        setLoading(false);
    }
  }

  React.useEffect(() => {
    const fetchInitialData = async () => {
        setLoading(true);
        const obrasCol = collection(db, "obras");
        const q = query(obrasCol, orderBy("name"));
        const obrasSnapshot = await getDocs(q);
        const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Obra[];
        setObras(obrasList);

        if (isEditMode) {
            const docRef = doc(db, "estadosDePago", editId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data() as PaymentStatus;
                setSelectedObraId(data.obraId);
                setCutoffDate(data.cutoffDate.toDate());
                setCorrelative(data.correlative);
                // When editing, fetch the LATEST tasks from the programming, not the snapshot
                await fetchTasksForObra(data.obraId);
            } else {
                toast({ title: "Error", description: "No se encontró el estado de pago a editar.", variant: "destructive"});
                setLoading(false);
            }
        } else {
            setLoading(false);
        }
    };
    fetchInitialData();
  }, [editId, isEditMode, toast]);

  const handleObraSelection = async (obraId: string) => {
    if (isEditMode) return; // Don't re-fetch if we are editing

    setSelectedObraId(obraId);
    await fetchTasksForObra(obraId);
  };
  
  const handleExportPDF = () => {
      if (!selectedObra || !cutoffDate || tasks.length === 0) {
        toast({ title: "Datos incompletos", description: "Asegúrate de seleccionar una obra y que tenga partidas.", variant: "destructive"});
        return;
      }

      const doc = new jsPDF({
          orientation: 'p',
          unit: 'mm',
          format: 'a4'
      });

      const logoImg = new Image();
      logoImg.src = '/logoips.png';
      
      logoImg.onload = () => {
          doc.addImage(logoImg, 'PNG', 15, 15, 25, 25);
          
          doc.setFont("helvetica", "bold");
          doc.setFontSize(16);
          doc.text("Constructora IPS", 45, 25);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.text("Los Limoneros 7480 – Cerrillos – Santiago", 45, 30);
          doc.text("www.ipsconstruccion.cl", 45, 35);
          
          doc.setFont("helvetica", "bold");
          doc.setFontSize(12);
          doc.text("ESTADO DE PAGO", 195, 25, { align: 'right'});
          doc.setFont("helvetica", "normal");
          doc.setFontSize(10);
          doc.text(`N°: ${correlative.toString().padStart(4, '0')}`, 195, 30, { align: 'right'});
          doc.text(`Fecha: ${format(cutoffDate, 'PPP', { locale: es })}`, 195, 35, { align: 'right'});

          autoTable(doc, {
            startY: 45,
            theme: 'grid',
            headStyles: { fillColor: '#f8f9fa', textColor: '#212529', fontStyle: 'bold' },
            body: [
              [{ content: 'Cliente:', styles: { fontStyle: 'bold'}}, selectedObra.clientName, { content: 'Obra:', styles: { fontStyle: 'bold'}}, selectedObra.name]
            ]
          });
          
          const tableBody = tasks.map(task => [
              task.name,
              `$${task.cost.toLocaleString("es-CL")}`,
              `${task.progress}%`,
              `$${(task.cost * (task.progress / 100)).toLocaleString("es-CL", {maximumFractionDigits: 0})}`
          ]);

          autoTable(doc, {
              startY: (doc as any).lastAutoTable.finalY + 5,
              head: [['Actividad / Partida', 'Costo Total Partida', 'Avance Físico', 'Monto a Cobrar']],
              body: tableBody,
              theme: 'striped',
              headStyles: { fillColor: '#343a40', textColor: '#fff' },
              columnStyles: {
                  1: { halign: 'right' },
                  2: { halign: 'center' },
                  3: { halign: 'right', fontStyle: 'bold' },
              }
          });

          const totalsData = calculateTotals();
          let totalsBody = [
              ['Subtotal Neto', `$${totalsData.subtotalNeto.toLocaleString("es-CL", {maximumFractionDigits: 0})}`]
          ];
          
          if(selectedObra.solicitaAnticipo){
              totalsBody.push(['Descuento Anticipo (' + selectedObra.anticipoPorcentaje + '%)', `-$${totalsData.descuentoAnticipo.toLocaleString("es-CL", {maximumFractionDigits: 0})}`]);
              totalsBody.push(['Monto Imponible', `$${totalsData.montoImponible.toLocaleString("es-CL", {maximumFractionDigits: 0})}`]);
          }

          totalsBody.push(['IVA (19%)', `$${totalsData.totalIva.toLocaleString("es-CL", {maximumFractionDigits: 0})}`]);
          totalsBody.push([{content: 'TOTAL ESTADO DE PAGO', styles: {fontStyle: 'bold'}}, {content: `$${totalsData.totalGeneral.toLocaleString("es-CL", {maximumFractionDigits: 0})}`, styles: {fontStyle: 'bold'}}]);

          autoTable(doc, {
              body: totalsBody,
              startY: (doc as any).lastAutoTable.finalY,
              theme: 'grid',
              tableWidth: 90,
              margin: { left: doc.internal.pageSize.getWidth() - 105 },
              styles: { fontStyle: 'bold' },
              columnStyles: { 1: { halign: 'right' }}
          });
          
          const finalY = (doc as any).lastAutoTable.finalY;
          doc.setFontSize(8);
          doc.setTextColor(108, 117, 125);
          doc.text("Agradecemos su preferencia y confianza en nuestros servicios.", doc.internal.pageSize.getWidth() / 2, finalY + 15, { align: 'center'});
          doc.text("Constructora IPS - Comprometidos con la Calidad y la Excelencia.", doc.internal.pageSize.getWidth() / 2, finalY + 20, { align: 'center'});


          doc.save(`Estado_de_Pago_N${correlative.toString().padStart(4, '0')}_${selectedObra.name.replace(/ /g, '_')}.pdf`);
      };
  };


  const handleSave = async () => {
    if (!selectedObraId || !cutoffDate) {
        toast({ title: "Faltan datos", description: "Debe seleccionar una obra y una fecha de corte.", variant: "destructive"});
        return;
    }
    
    setIsSaving(true);
    const batch = writeBatch(db);

    try {
        const totals = calculateTotals();
        const paymentStatusData = {
            obraId: selectedObraId,
            cutoffDate: Timestamp.fromDate(cutoffDate),
            totalAmount: totals.totalGeneral,
            tasks: tasks.map(({ id, name, cost, progress }) => ({ id, name, cost, progress })), // Snapshot
            status: "Generado",
            updatedAt: serverTimestamp(),
        };

        if (isEditMode) {
            const docRef = doc(db, "estadosDePago", editId);
            batch.update(docRef, paymentStatusData);
        } else {
             const paymentStatusCol = collection(db, "estadosDePago");
             const q = query(paymentStatusCol, where("obraId", "==", selectedObraId), where("status", "!=", "Cancelado"));
             const snapshot = await getDocs(q);
             const newCorrelative = snapshot.size + 1;
            
            const docRef = doc(collection(db, "estadosDePago"));
            batch.set(docRef, { ...paymentStatusData, correlative: newCorrelative, createdAt: serverTimestamp() });
        }

        await batch.commit();
        toast({ title: "Éxito", description: "Estado de Pago guardado correctamente." });
        router.push("/programacion/estado-pago");

    } catch (error) {
         console.error("Error saving payment status:", error);
         toast({ title: "Error", description: "No se pudo guardar el estado de pago.", variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  }

  const selectedObra = React.useMemo(() => {
    return obras.find(o => o.id === selectedObraId);
  }, [selectedObraId, obras]);

  const calculateTotals = React.useCallback(() => {
    const subtotalNeto = tasks.reduce((sum, task) => sum + (task.cost * (task.progress / 100)), 0);
    
    let descuentoAnticipo = 0;
    if (selectedObra?.solicitaAnticipo && selectedObra.anticipoPorcentaje) {
        descuentoAnticipo = subtotalNeto * (selectedObra.anticipoPorcentaje / 100);
    }
    
    const montoImponible = subtotalNeto - descuentoAnticipo;
    const totalIva = montoImponible * IVA_RATE;
    const totalGeneral = montoImponible + totalIva;

    return { subtotalNeto, descuentoAnticipo, montoImponible, totalIva, totalGeneral };
  }, [tasks, selectedObra]);


  if (loading && !isEditMode) {
      return (
          <div className="flex h-96 w-full items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin"/>
          </div>
      );
  }

  const totals = calculateTotals();


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          {isEditMode ? "Editar" : "Generar"} Estado de Pago
        </h2>
        <p className="text-muted-foreground">
          Selecciona una obra para {isEditMode ? "editar" : "generar"} el estado de pago basado en el avance físico.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <Label>Obra</Label>
              <Select onValueChange={handleObraSelection} value={selectedObraId} disabled={isEditMode}>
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
              <DatePicker name="cutoffDate" defaultDate={cutoffDate} onSelect={setCutoffDate}/>
            </div>
          </div>
        </CardHeader>
        <CardContent>
            <div ref={pdfRef} className="p-8 bg-white text-black hidden">
                <div className="mb-8">
                    <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                            <Icons.logo width={48} height={48} />
                            <div>
                                <h1 className="text-2xl font-bold text-primary">Constructora IPS</h1>
                                <p className="text-xs">Los Limoneros 7480 – Cerrillos – Santiago</p>
                                <p className="text-xs">www.ipsconstruccion.cl</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <h2 className="text-xl font-bold">ESTADO DE PAGO</h2>
                            <p className="text-sm font-semibold">N°: {correlative.toString().padStart(4, '0')}</p>
                            <p className="text-sm">Fecha: {format(cutoffDate || new Date(), 'PPP', { locale: es })}</p>
                        </div>
                    </div>
                    <div className="border-t border-b py-2 px-4 bg-gray-50 rounded-md">
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="font-semibold">Cliente:</p>
                                <p>{selectedObra?.clientName || 'No seleccionado'}</p>
                            </div>
                            <div>
                                <p className="font-semibold">Obra:</p>
                                <p>{selectedObra?.name || 'No seleccionada'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="border rounded-lg overflow-hidden text-sm">
                    <Table>
                    <TableHeader className="bg-gray-100">
                        <TableRow>
                        <TableHead className="w-[40%] text-black font-semibold">Actividad / Partida</TableHead>
                        <TableHead className="text-black font-semibold">Costo Total Partida</TableHead>
                        <TableHead className="text-black font-semibold">Avance Físico</TableHead>
                        <TableHead className="text-right text-black font-semibold">Monto a Cobrar</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading && !isEditMode ? (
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
                                ${(task.cost * (task.progress / 100)).toLocaleString("es-CL", {maximumFractionDigits: 0})}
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
                        <TableFooter className="text-sm">
                            <TableRow>
                                <TableCell colSpan={3} className="text-right font-medium">Subtotal Neto</TableCell>
                                <TableCell className="text-right font-bold">${totals.subtotalNeto.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                            {selectedObra?.solicitaAnticipo && (
                                <>
                                    <TableRow>
                                        <TableCell colSpan={3} className="text-right font-medium text-red-600">Descuento Anticipo ({selectedObra.anticipoPorcentaje}%)</TableCell>
                                        <TableCell className="text-right font-bold text-red-600">-${totals.descuentoAnticipo.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                                    </TableRow>
                                     <TableRow>
                                        <TableCell colSpan={3} className="text-right font-medium">Monto Imponible</TableCell>
                                        <TableCell className="text-right font-bold">${totals.montoImponible.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                                    </TableRow>
                                </>
                            )}
                            <TableRow>
                                <TableCell colSpan={3} className="text-right font-medium">IVA (19%)</TableCell>
                                <TableCell className="text-right font-bold">${totals.totalIva.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                            <TableRow className="bg-gray-100">
                                <TableCell colSpan={3} className="text-right font-bold text-base">TOTAL ESTADO DE PAGO</TableCell>
                                <TableCell className="text-right font-bold text-base">${totals.totalGeneral.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                        </TableFooter>
                    )}
                    </Table>
                </div>
                 <div className="mt-12 text-center text-xs text-gray-500">
                    <p>Agradecemos su preferencia y confianza en nuestros servicios.</p>
                    <p>Constructora IPS - Comprometidos con la Calidad y la Excelencia.</p>
                </div>
            </div>
            
             <div className="border rounded-lg p-4 bg-white text-black">
                 <div className="mb-8">
                    <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                            <Icons.logo width={48} height={48} />
                            <div>
                                <h1 className="text-2xl font-bold text-primary">Constructora IPS</h1>
                                <p className="text-xs">Los Limoneros 7480 – Cerrillos – Santiago</p>
                                <p className="text-xs">www.ipsconstruccion.cl</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <h2 className="text-xl font-bold">ESTADO DE PAGO</h2>
                            <p className="text-sm font-semibold">N°: {correlative.toString().padStart(4, '0')}</p>
                            <p className="text-sm">Fecha: {format(cutoffDate || new Date(), 'PPP', { locale: es })}</p>
                        </div>
                    </div>
                    <div className="border-t border-b py-2 px-4 bg-gray-50 rounded-md">
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="font-semibold">Cliente:</p>
                                <p>{selectedObra?.clientName || 'No seleccionado'}</p>
                            </div>
                            <div>
                                <p className="font-semibold">Obra:</p>
                                <p>{selectedObra?.name || 'No seleccionada'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="border rounded-lg overflow-hidden text-sm">
                    <Table>
                    <TableHeader className="bg-gray-100">
                        <TableRow>
                        <TableHead className="w-[40%] text-black font-semibold">Actividad / Partida</TableHead>
                        <TableHead className="text-black font-semibold">Costo Total Partida</TableHead>
                        <TableHead className="text-black font-semibold">Avance Físico</TableHead>
                        <TableHead className="text-right text-black font-semibold">Monto a Cobrar</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading && !isEditMode ? (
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
                                ${(task.cost * (task.progress / 100)).toLocaleString("es-CL", {maximumFractionDigits: 0})}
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
                        <TableFooter className="text-sm">
                            <TableRow>
                                <TableCell colSpan={3} className="text-right font-medium">Subtotal Neto</TableCell>
                                <TableCell className="text-right font-bold">${totals.subtotalNeto.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                            {selectedObra?.solicitaAnticipo && (
                                <>
                                    <TableRow>
                                        <TableCell colSpan={3} className="text-right font-medium text-red-600">Descuento Anticipo ({selectedObra.anticipoPorcentaje}%)</TableCell>
                                        <TableCell className="text-right font-bold text-red-600">-${totals.descuentoAnticipo.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                                    </TableRow>
                                     <TableRow>
                                        <TableCell colSpan={3} className="text-right font-medium">Monto Imponible</TableCell>
                                        <TableCell className="text-right font-bold">${totals.montoImponible.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                                    </TableRow>
                                </>
                            )}
                            <TableRow>
                                <TableCell colSpan={3} className="text-right font-medium">IVA (19%)</TableCell>
                                <TableCell className="text-right font-bold">${totals.totalIva.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                            <TableRow className="bg-gray-100">
                                <TableCell colSpan={3} className="text-right font-bold text-base">TOTAL ESTADO DE PAGO</TableCell>
                                <TableCell className="text-right font-bold text-base">${totals.totalGeneral.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                        </TableFooter>
                    )}
                    </Table>
                </div>
                 <div className="mt-12 text-center text-xs text-gray-500">
                    <p>Agradecemos su preferencia y confianza en nuestros servicios.</p>
                    <p>Constructora IPS - Comprometidos con la Calidad y la Excelencia.</p>
                </div>
            </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => router.push('/programacion/estado-pago')}>Cancelar</Button>
            <Button onClick={handleExportPDF} disabled={tasks.length === 0}>Exportar como PDF</Button>
            <Button onClick={handleSave} disabled={tasks.length === 0 || isSaving}>
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                {isEditMode ? 'Guardar Cambios' : 'Guardar Estado de Pago'}
            </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

