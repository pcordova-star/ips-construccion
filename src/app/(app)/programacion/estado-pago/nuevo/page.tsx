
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
  serverTimestamp,
  addDoc,
  updateDoc,
  runTransaction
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
import { Loader2, ChevronLeft } from "lucide-react";

const IVA_RATE = 0.19;

type Site = {
  id: string;
  name: string;
  clientName: string;
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
}

type PaymentStatusTask = {
    id: string;
    name: string;
    cost: number;
    progress: number;
};


type PaymentStatus = {
    id: string;
    siteId: string;
    correlative: number;
    cutoffDate: Timestamp;
    totalAmount: number;
    status: "Generado" | "Aprobado" | "Observado" | "Cancelado";
    tasks: PaymentStatusTask[];
};

export default function NuevoEstadoDePagoPage() {
  const [sites, setSites] = React.useState<Site[]>([]);
  const [selectedSiteId, setSelectedSiteId] = React.useState<string | undefined>();
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [cutoffDate, setCutoffDate] = React.useState<Date | undefined>(new Date());
  const [correlative, setCorrelative] = React.useState<number>(0);
  const [previousPayments, setPreviousPayments] = React.useState<PaymentStatus[]>([]);
  const [previousProgressMap, setPreviousProgressMap] = React.useState<Map<string, number>>(new Map());
  
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();

  const editId = searchParams.get('id');
  const isEditMode = !!editId;

  const fetchTasksForSite = async (siteId: string) => {
    setLoading(true);
    try {
        const tasksCol = collection(db, "tasks");
        const q = query(tasksCol, where("siteId", "==", siteId), orderBy("start"));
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
        const sitesCol = collection(db, "obras");
        const q = query(sitesCol, orderBy("name"));
        const sitesSnapshot = await getDocs(q);
        const sitesList = sitesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Site[];
        setSites(sitesList);

        if (isEditMode) {
            const docRef = doc(db, "estadosDePago", editId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data() as PaymentStatus;
                setSelectedSiteId(data.siteId);
                setCutoffDate(data.cutoffDate.toDate());
                setCorrelative(data.correlative);
                await handleSiteSelection(data.siteId, data.correlative); 
            } else {
                toast({ title: "Error", description: "No se encontró el estado de pago a editar.", variant: "destructive"});
                setLoading(false);
            }
        } else {
            setLoading(false);
        }
    };
    fetchInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, isEditMode, toast]);

  const handleSiteSelection = async (siteId: string, currentCorrelative?: number) => {
    if (isEditMode && selectedSiteId === siteId) {
        await fetchTasksForSite(siteId);
        return;
    };

    setSelectedSiteId(siteId);
    setLoading(true);
    try {
        const tasksCol = collection(db, "tasks");
        const tasksQuery = query(tasksCol, where("siteId", "==", siteId), orderBy("start"));
        
        const paymentStatusCol = collection(db, "estadosDePago");
        // Simplified query to avoid composite index requirement
        const allPaymentsQuery = query(paymentStatusCol, where("siteId", "==", siteId), orderBy("correlative"));

        const [taskSnapshot, allPaymentsSnapshot] = await Promise.all([
            getDocs(tasksQuery),
            getDocs(allPaymentsQuery)
        ]);

        const tasksList = taskSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Task);
        setTasks(tasksList);
        
        const allPayments = allPaymentsSnapshot.docs.map(doc => doc.data() as PaymentStatus);
        
        const prevPaymentsList = allPayments
            .filter(p => p.status !== 'Cancelado' && (!currentCorrelative || p.correlative < currentCorrelative));
            
        setPreviousPayments(prevPaymentsList);
        
        const newProgressMap = new Map<string, number>();
        if (prevPaymentsList.length > 0) {
            // The list is already sorted by correlative
            const latestPayment = prevPaymentsList[prevPaymentsList.length - 1];
            latestPayment.tasks.forEach(task => {
                newProgressMap.set(task.id, task.progress);
            });
        }
        setPreviousProgressMap(newProgressMap);

        if (!isEditMode) {
             const newCorrelative = allPayments.filter(p => p.status !== 'Cancelado').length + 1;
             setCorrelative(newCorrelative);
        }

    } catch (error) {
        console.error("Error fetching site data:", error);
        toast({ title: "Error", description: "No se pudieron cargar los datos de la obra.", variant: "destructive" });
    } finally {
        setLoading(false);
    }
  };
  
  const handleExportPDF = () => {
      if (!selectedSite || !cutoffDate || tasks.length === 0) {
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
              [{ content: 'Cliente:', styles: { fontStyle: 'bold'}}, selectedSite.clientName, { content: 'Obra:', styles: { fontStyle: 'bold'}}, selectedSite.name]
            ]
          });
          
          const tableBody = tasks.map(task => {
              const prevProgress = previousProgressMap.get(task.id) || 0;
              return [
                task.name,
                `$${task.cost.toLocaleString("es-CL")}`,
                `${prevProgress}%`,
                `${task.progress}%`,
                `$${(task.cost * (task.progress / 100)).toLocaleString("es-CL", {maximumFractionDigits: 0})}`
              ]
          });

          autoTable(doc, {
              startY: (doc as any).lastAutoTable.finalY + 5,
              head: [['Actividad / Partida', 'Costo Total Partida', '% Av. Anterior', '% Av. Actual', 'Monto Avance']],
              body: tableBody,
              theme: 'striped',
              headStyles: { fillColor: '#343a40', textColor: '#fff' },
              columnStyles: {
                  1: { halign: 'right' },
                  2: { halign: 'center' },
                  3: { halign: 'center' },
                  4: { halign: 'right', fontStyle: 'bold' },
              }
          });

          const totalsData = calculateTotals();
          let totalsBody = [
              ['Subtotal a la fecha', `$${totalsData.subtotalNeto.toLocaleString("es-CL", {maximumFractionDigits: 0})}`],
              ['Descuento E.P. Anteriores', `-$${totalsData.previousPaymentsTotal.toLocaleString("es-CL", {maximumFractionDigits: 0})}`],
              [{content: 'Monto a Pagar (Neto)', styles: {fontStyle: 'bold'}}, {content: `$${totalsData.montoAPagar.toLocaleString("es-CL", {maximumFractionDigits: 0})}`, styles: {fontStyle: 'bold'}}],
          ];
          
          if(selectedSite.solicitaAnticipo){
              totalsBody.push(['Descuento Anticipo (' + selectedSite.anticipoPorcentaje + '%)', `-$${totalsData.descuentoAnticipo.toLocaleString("es-CL", {maximumFractionDigits: 0})}`]);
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


          doc.save(`Estado_de_Pago_N${correlative.toString().padStart(4, '0')}_${selectedSite.name.replace(/ /g, '_')}.pdf`);
      };
  };


  const handleSave = async () => {
    if (!selectedSiteId || !cutoffDate) {
        toast({ title: "Faltan datos", description: "Debe seleccionar una obra y una fecha de corte.", variant: "destructive"});
        return;
    }
    
    setIsSaving(true);
    const batch = writeBatch(db);

    try {
        const totals = calculateTotals();
        const paymentStatusData = {
            siteId: selectedSiteId,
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
             const docRef = doc(collection(db, "estadosDePago"));
             batch.set(docRef, { ...paymentStatusData, correlative: correlative, createdAt: serverTimestamp() });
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

  const selectedSite = React.useMemo(() => {
    return sites.find(o => o.id === selectedSiteId);
  }, [selectedSiteId, sites]);

  const calculateTotals = React.useCallback(() => {
    const subtotalNeto = tasks.reduce((sum, task) => sum + (task.cost * (task.progress / 100)), 0);
    
    const previousPaymentsTotal = previousPayments.reduce((sum, payment) => {
        const paymentSubtotal = payment.tasks.reduce((s, t) => s + (t.cost * (t.progress / 100)), 0);
        return sum + paymentSubtotal;
    }, 0);

    const montoAPagar = subtotalNeto - previousPaymentsTotal;

    let descuentoAnticipo = 0;
    if (selectedSite?.solicitaAnticipo && selectedSite.anticipoPorcentaje) {
        descuentoAnticipo = montoAPagar * (selectedSite.anticipoPorcentaje / 100);
    }
    
    const montoImponible = montoAPagar - descuentoAnticipo;
    const totalIva = montoImponible * IVA_RATE;
    const totalGeneral = montoImponible + totalIva;

    return { subtotalNeto, previousPaymentsTotal, montoAPagar, descuentoAnticipo, montoImponible, totalIva, totalGeneral };
  }, [tasks, selectedSite, previousPayments]);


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
        <Button variant="ghost" onClick={() => router.back()} className="mb-2 w-fit -ml-4">
            <ChevronLeft className="mr-2 h-4 w-4"/>
            Volver
        </Button>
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
              <Select onValueChange={(siteId) => handleSiteSelection(siteId)} value={selectedSiteId} disabled={isEditMode}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar una obra" />
                </SelectTrigger>
                <SelectContent>
                  {sites.map((site) => (
                    <SelectItem key={site.id} value={site.id}>
                      {site.name}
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
            
             <div className="border rounded-lg p-4 bg-white text-black">
                 <div className="mb-8">
                    <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                            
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
                                <p>{selectedSite?.clientName || 'No seleccionado'}</p>
                            </div>
                            <div>
                                <p className="font-semibold">Obra:</p>
                                <p>{selectedSite?.name || 'No seleccionada'}</p>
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
                        <TableHead className="text-black font-semibold">% Av. Anterior</TableHead>
                        <TableHead className="text-black font-semibold">% Av. Actual</TableHead>
                        <TableHead className="text-right text-black font-semibold">Monto Avance</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading && !isEditMode ? (
                        <TableRow>
                            <TableCell colSpan={5} className="h-24 text-center">
                            Cargando partidas...
                            </TableCell>
                        </TableRow>
                        ) : tasks.length > 0 ? (
                        tasks.map((task) => (
                            <TableRow key={task.id}>
                            <TableCell className="font-medium">{task.name}</TableCell>
                            <TableCell>${task.cost.toLocaleString("es-CL")}</TableCell>
                            <TableCell>{previousProgressMap.get(task.id) || 0}%</TableCell>
                            <TableCell>{task.progress}%</TableCell>
                            <TableCell className="text-right font-semibold">
                                ${(task.cost * (task.progress / 100)).toLocaleString("es-CL", {maximumFractionDigits: 0})}
                            </TableCell>
                            </TableRow>
                        ))
                        ) : (
                        <TableRow>
                            <TableCell colSpan={5} className="h-24 text-center">
                            Selecciona una obra para ver sus partidas.
                            </TableCell>
                        </TableRow>
                        )}
                    </TableBody>
                    {tasks.length > 0 && (
                        <TableFooter className="text-sm">
                             <TableRow>
                                <TableCell colSpan={4} className="text-right font-medium">Subtotal a la fecha</TableCell>
                                <TableCell className="text-right font-bold">${totals.subtotalNeto.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                             <TableRow>
                                <TableCell colSpan={4} className="text-right font-medium text-red-600">Descuento E.P. Anteriores</TableCell>
                                <TableCell className="text-right font-bold text-red-600">-${totals.previousPaymentsTotal.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                             <TableRow className="bg-gray-100">
                                <TableCell colSpan={4} className="text-right font-bold">Monto a Pagar (Neto)</TableCell>
                                <TableCell className="text-right font-bold">${totals.montoAPagar.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>

                            {selectedSite?.solicitaAnticipo && (
                                <>
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-right font-medium text-red-600">Descuento Anticipo ({selectedSite.anticipoPorcentaje}%)</TableCell>
                                        <TableCell className="text-right font-bold text-red-600">-${totals.descuentoAnticipo.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                                    </TableRow>
                                     <TableRow>
                                        <TableCell colSpan={4} className="text-right font-medium">Monto Imponible</TableCell>
                                        <TableCell className="text-right font-bold">${totals.montoImponible.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                                    </TableRow>
                                </>
                            )}
                            <TableRow>
                                <TableCell colSpan={4} className="text-right font-medium">IVA (19%)</TableCell>
                                <TableCell className="text-right font-bold">${totals.totalIva.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell>
                            </TableRow>
                            <TableRow className="bg-gray-200">
                                <TableCell colSpan={4} className="text-right font-bold text-base">TOTAL ESTADO DE PAGO</TableCell>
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

    