

"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { collection, getDocs, query, where, orderBy, Timestamp, addDoc, serverTimestamp, getDoc, doc, limit } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Building2, PlusCircle, Send, Loader2, ArrowRight, Bell, FileText, Download, CheckCircle, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from '@/components/shared/date-picker';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';
import { formatCurrency, parseCurrency } from '@/lib/utils';
import { communes } from '@/lib/communes';
import { BudgetRequestItemizer, type Item as ItemizerItem } from './components/budget-request-itemizer';
import Link from 'next/link';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Icons } from '@/components/icons';

type Obra = {
    id: string;
    name: string;
    description: string;
    clientName: string;
    status: string;
    startDate?: Timestamp;
    endDate?: Timestamp;
    solicitaAnticipo?: boolean;
    anticipoPorcentaje?: number;
}

type ClientRequest = {
  id: string;
  requestType: string;
  status: "Recibido" | "En Revisión" | "Aprobado";
  createdAt: Timestamp;
}

type PaymentStatusTask = {
    id: string;
    name: string;
    cost: number;
    progress: number;
};

type PaymentStatus = {
    id: string;
    obraId: string;
    obraName: string;
    correlative: number;
    cutoffDate: Timestamp;
    totalAmount: number;
    status: "Generado" | "Aprobado" | "Observado" | "Cancelado";
    tasks: PaymentStatusTask[];
}

type CompletedTask = {
    id: string;
    name: string;
    obraId: string;
    obraName: string;
    end: Timestamp;
}

const IVA_RATE = 0.19;

const statusVariant: { [key in PaymentStatus['status']]: { variant: "default" | "secondary" | "destructive" | "outline" } } = {
  "Generado": { variant: "outline" },
  "Aprobado": { variant: "default" },
  "Observado": { variant: "destructive" },
  "Cancelado": { variant: "secondary" },
};


const NewRequestForm = ({ user, clientName }: { user: User, clientName: string }) => {
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const [montoAprox, setMontoAprox] = React.useState("");
    const [itemizedRequest, setItemizedRequest] = React.useState<ItemizerItem[]>([]);
    const { toast } = useToast();

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSubmitting(true);

        const formData = new FormData(event.currentTarget);
        const data = Object.fromEntries(formData.entries());
        
        if (!data.solicitante) {
            toast({
                title: "Campo requerido",
                description: "Por favor, indica quién realiza la solicitud.",
                variant: "destructive",
            });
            setIsSubmitting(false);
            return;
        }
        
        const validItems = itemizedRequest.filter(item => item.activity.trim() !== '' && item.unit.trim() !== '' && item.quantity > 0);
        const requestType = validItems.length > 0 ? "Cotización Detallada" : data.requestType;


        try {
            const requestData: any = {
                clientId: user.email,
                clientName: clientName,
                solicitante: data.solicitante,
                requestType: requestType,
                description: data.description,
                region: data.region,
                commune: data.commune,
                address: data.address,
                estimatedDeadline: data.estimatedDeadline,
                estimatedAmount: parseCurrency(data.estimatedAmount as string),
                status: "Recibido",
                createdAt: serverTimestamp(),
            };
            
            if (validItems.length > 0) {
                 requestData.itemizedRequest = validItems.map(({ id, ...rest }) => rest);
            }

            if (data.visitDate && data.visitDate.toString().length > 0) {
                requestData.visitDate = Timestamp.fromDate(new Date(data.visitDate as string));
            }
             if (data.responseDate && data.responseDate.toString().length > 0) {
                requestData.responseDate = Timestamp.fromDate(new Date(data.responseDate as string));
            }

            const requestsCol = collection(db, "clientRequests");
            await addDoc(requestsCol, requestData);

            await addDoc(collection(db, "mail"), {
                to: ['admin@example.com'], // Replace with actual admin emails
                message: {
                  subject: `Nueva Solicitud de Cliente: ${requestType}`,
                  html: `
                    <h1>Nueva Solicitud de Cliente Recibida</h1>
                    <p>Se ha recibido una nueva solicitud desde el portal de clientes.</p>
                    <ul>
                        <li><strong>Cliente:</strong> ${clientName} (${user.email})</li>
                        <li><strong>Solicitante:</strong> ${data.solicitante}</li>
                        <li><strong>Tipo de Solicitud:</strong> ${requestType}</li>
                        <li><strong>Descripción:</strong> ${data.description}</li>
                        <li><strong>Ubicación:</strong> ${data.address}, ${data.commune}, ${data.region}</li>
                        ${data.visitDate ? `<li><strong>Fecha de Visita Solicitada:</strong> ${format(new Date(data.visitDate as string), 'PPP', {locale: es})}</li>` : ''}
                    </ul>
                    <p>Por favor, ingrese a la plataforma para revisar y gestionar esta solicitud.</p>
                  `,
                },
            });

            toast({
                title: "Solicitud Enviada",
                description: "Hemos recibido tu requerimiento. Nos pondremos en contacto a la brevedad.",
            });
            (event.target as HTMLFormElement).reset();
            setMontoAprox("");
            setItemizedRequest([]);
        } catch (error) {
            console.error("Error submitting request:", error);
            toast({
                title: "Error",
                description: "No se pudo enviar tu solicitud. Por favor, inténtalo de nuevo.",
                variant: "destructive",
            });
        } finally {
            setIsSubmitting(false);
        }
    };


    return (
         <Card>
            <CardHeader>
                <CardTitle>Solicitud de Nuevo Trabajo</CardTitle>
                <CardDescription>¿Necesitas una cotización o una visita técnica? Completa el formulario.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                         <div className="space-y-1">
                            <Label htmlFor="solicitante">Contacto Solicitante</Label>
                            <Input name="solicitante" required placeholder="Tu nombre" />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="requestType">Tipo de Solicitud</Label>
                            <Select name="requestType" required defaultValue="Cotización de Nuevo Proyecto">
                                <SelectTrigger>
                                    <SelectValue placeholder="Selecciona un tipo" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Cotización de Nuevo Proyecto">Cotización de Nuevo Proyecto</SelectItem>
                                    <SelectItem value="Visita Técnica">Visita Técnica</SelectItem>
                                    <SelectItem value="Post-Venta">Post-Venta / Garantía</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                     <div className="space-y-1">
                        <Label htmlFor="description">Describe tu Requerimiento</Label>
                        <Textarea name="description" required placeholder="Ej: Necesito cotizar la pavimentación de un estacionamiento de 500 m²..." />
                    </div>
                    
                    {/* Itemizer Section */}
                    <div className="border-t pt-4">
                        <h3 className="text-sm font-medium text-muted-foreground mb-2">Itemizado para Presupuesto (Opcional)</h3>
                        <p className="text-xs text-muted-foreground mb-4">Si necesitas un presupuesto detallado, añade las partidas que necesitas valorizar aquí.</p>
                        <BudgetRequestItemizer items={itemizedRequest} setItems={setItemizedRequest} />
                    </div>


                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label htmlFor="region">Región</Label>
                            <Input name="region" required defaultValue="Metropolitana de Santiago" />
                        </div>
                         <div className="space-y-1">
                            <Label htmlFor="commune">Comuna</Label>
                            <Select name="commune" required>
                                <SelectTrigger>
                                    <SelectValue placeholder="Selecciona una comuna" />
                                </SelectTrigger>
                                <SelectContent>
                                    {communes.map(commune => (
                                        <SelectItem key={commune} value={commune}>{commune}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div className="space-y-1">
                        <Label htmlFor="address">Dirección (para mapa)</Label>
                        <Input name="address" required placeholder="Ej: Av. Apoquindo 3000" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label htmlFor="visitDate">Fecha Estimada de Visita</Label>
                            <DatePicker name="visitDate" className="w-full"/>
                        </div>
                         <div className="space-y-1">
                            <Label htmlFor="responseDate">Fecha de Respuesta Requerida</Label>
                            <DatePicker name="responseDate" className="w-full"/>
                        </div>
                    </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label htmlFor="estimatedDeadline">Plazo Estimado</Label>
                            <Input name="estimatedDeadline" placeholder="Ej: 30 días" />
                        </div>
                         <div className="space-y-1">
                            <Label htmlFor="estimatedAmount">Monto Aprox. (CLP)</Label>
                             <Input 
                                name="estimatedAmount" 
                                value={montoAprox} 
                                onChange={(e) => setMontoAprox(formatCurrency(e.target.value))} 
                                placeholder="5.000.000" 
                            />
                        </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={isSubmitting}>
                        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                        Enviar Solicitud
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}


export default function ClientPortalPage() {
    const [obras, setObras] = React.useState<Obra[]>([]);
    const [requests, setRequests] = React.useState<ClientRequest[]>([]);
    const [paymentStatuses, setPaymentStatuses] = React.useState<PaymentStatus[]>([]);
    const [completedTasks, setCompletedTasks] = React.useState<CompletedTask[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [user, setUser] = React.useState<User | null>(null);
    const [isPaymentDetailOpen, setIsPaymentDetailOpen] = React.useState(false);
    const [selectedPaymentStatus, setSelectedPaymentStatus] = React.useState<PaymentStatus | null>(null);

    React.useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
        });
        return () => unsubscribe();
    }, []);

    React.useEffect(() => {
        const fetchClientData = async () => {
            if (!user?.email) {
                setLoading(false);
                return;
            }

            try {
                setLoading(true);
                const clientEmail = user.email;

                // Fetch Obras
                const obrasQuery = query(collection(db, "obras"), where("clientEmail", "==", clientEmail), orderBy("name"));
                const obraSnapshot = await getDocs(obrasQuery);
                const obrasList = obraSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Obra));
                setObras(obrasList);

                // Fetch Client Requests
                const requestsQuery = query(collection(db, "clientRequests"), where("clientId", "==", clientEmail), orderBy("createdAt", "desc"));
                const requestsSnapshot = await getDocs(requestsQuery);
                const requestsList = requestsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ClientRequest));
                setRequests(requestsList);

                // Fetch Payment Statuses and Completed Tasks
                if (obrasList.length > 0) {
                    const obraIds = obrasList.map(o => o.id);
                    
                    const paymentStatusQuery = query(collection(db, "estadosDePago"), where("obraId", "in", obraIds), orderBy("createdAt", "desc"));
                    const paymentStatusSnapshot = await getDocs(paymentStatusQuery);
                    const paymentStatusList = paymentStatusSnapshot.docs.map(doc => {
                        const data = doc.data() as Omit<PaymentStatus, 'obraName'>;
                        const obraName = obrasList.find(o => o.id === data.obraId)?.name || "N/A";
                        return { ...data, obraName, id: doc.id };
                    });
                    setPaymentStatuses(paymentStatusList);
                    
                    const tasksQuery = query(
                        collection(db, "tasks"),
                        where("obraId", "in", obraIds),
                        where("progress", "==", 100),
                        orderBy("end", "desc"),
                        limit(5)
                    );
                    const tasksSnapshot = await getDocs(tasksQuery);
                    const completedTasksList = tasksSnapshot.docs.map(doc => {
                         const data = doc.data() as Omit<CompletedTask, 'obraName'>;
                         const obraName = obrasList.find(o => o.id === data.obraId)?.name || "N/A";
                         return { ...data, obraName, id: doc.id };
                    });
                    setCompletedTasks(completedTasksList);
                }
                
            } catch (error) {
                console.error("Error fetching client data:", error);
            } finally {
                setLoading(false);
            }
        };

        if(user) {
            fetchClientData();
        }
    }, [user]);
    
    const openPaymentDetailDialog = async (statusId: string) => {
        const status = paymentStatuses.find(ps => ps.id === statusId);
        if (status) {
            setSelectedPaymentStatus(status);
            setIsPaymentDetailOpen(true);
        }
    };

    const handleExportPDF = () => {
        if (!selectedPaymentStatus) return;
        
        const selectedObra = obras.find(o => o.id === selectedPaymentStatus.obraId);
        if (!selectedObra) return;

        const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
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
            doc.text(`N°: ${selectedPaymentStatus.correlative.toString().padStart(4, '0')}`, 195, 30, { align: 'right'});
            doc.text(`Fecha: ${format(selectedPaymentStatus.cutoffDate.toDate(), 'PPP', { locale: es })}`, 195, 35, { align: 'right'});

            autoTable(doc, {
                startY: 45,
                theme: 'grid',
                headStyles: { fillColor: '#f8f9fa', textColor: '#212529', fontStyle: 'bold' },
                body: [[{ content: 'Cliente:', styles: { fontStyle: 'bold'}}, selectedObra.clientName, { content: 'Obra:', styles: { fontStyle: 'bold'}}, selectedObra.name]]
            });
            
            const tableBody = selectedPaymentStatus.tasks.map(task => [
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
                columnStyles: { 1: { halign: 'right' }, 2: { halign: 'center' }, 3: { halign: 'right', fontStyle: 'bold' } }
            });

            const totalsData = calculateTotals(selectedPaymentStatus.tasks, selectedObra);
            let totalsBody = [['Subtotal Neto', `$${totalsData.subtotalNeto.toLocaleString("es-CL", {maximumFractionDigits: 0})}`]];
            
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
            
            doc.save(`Estado_de_Pago_N${selectedPaymentStatus.correlative.toString().padStart(4, '0')}_${selectedObra.name.replace(/ /g, '_')}.pdf`);
        };
    };

    const calculateTotals = (tasks: PaymentStatusTask[], obra: Obra) => {
        const subtotalNeto = tasks.reduce((sum, task) => sum + (task.cost * (task.progress / 100)), 0);
        let descuentoAnticipo = 0;
        if (obra?.solicitaAnticipo && obra.anticipoPorcentaje) {
            descuentoAnticipo = subtotalNeto * (obra.anticipoPorcentaje / 100);
        }
        const montoImponible = subtotalNeto - descuentoAnticipo;
        const totalIva = montoImponible * IVA_RATE;
        const totalGeneral = montoImponible + totalIva;
        return { subtotalNeto, descuentoAnticipo, montoImponible, totalIva, totalGeneral };
    };

    const totalsForSelectedPayment = React.useMemo(() => {
        if (!selectedPaymentStatus) return null;
        const obra = obras.find(o => o.id === selectedPaymentStatus.obraId);
        if (!obra) return null;
        return calculateTotals(selectedPaymentStatus.tasks, obra);
    }, [selectedPaymentStatus, obras]);

    if (loading) {
        return (
            <div className="container mx-auto p-4 md:p-8">
                <Skeleton className="h-10 w-1/2 mb-4" />
                <Skeleton className="h-6 w-3/4 mb-8" />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-8">
                        <Skeleton className="h-80 w-full" />
                    </div>
                    <div className="space-y-8">
                        <Skeleton className="h-96 w-full" />
                    </div>
                </div>
            </div>
        );
    }
    
    if (!user) return null; // Should be handled by layout redirect

    return (
        <>
            <div className="relative h-64 md:h-80 w-full">
                <Image
                    data-ai-hint="cityscape architecture"
                    src="https://picsum.photos/seed/cityscape/1600/400"
                    alt="Banner de ciudad"
                    fill
                    objectFit="cover"
                    className="brightness-50"
                />
                <div className="absolute inset-0 flex flex-col justify-center items-center text-center text-white p-4">
                    <h1 className="text-4xl md:text-5xl font-bold tracking-tight font-headline shadow-lg">Portal de Cliente</h1>
                    <p className="mt-4 text-lg md:text-xl max-w-2xl shadow-md">Bienvenido, {obras.length > 0 ? obras[0].clientName : user.email}. Aquí puedes ver tus proyectos y solicitar nuevos trabajos.</p>
                </div>
            </div>

            <div className="container mx-auto p-4 md:p-8 -mt-24">
                 <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                    <div className="lg:col-span-2 space-y-8">
                        <Card className="bg-card/90 backdrop-blur-sm">
                            <CardHeader>
                                <CardTitle>Mis Proyectos</CardTitle>
                                <CardDescription>Listado de todos tus proyectos con IPS Constructora.</CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-6 md:grid-cols-2">
                                {obras.length > 0 ? obras.map(obra => (
                                    <Card key={obra.id} className="flex flex-col">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Building2 className="h-6 w-6 text-primary"/>
                                                {obra.name}
                                            </CardTitle>
                                            <CardDescription>{obra.description}</CardDescription>
                                        </CardHeader>
                                        <CardContent className="flex-grow space-y-2 text-sm">
                                            <p><span className="font-semibold">Estado:</span> {obra.status}</p>
                                            <p><span className="font-semibold">Inicio:</span> {obra.startDate ? format(obra.startDate.toDate(), 'PPP', { locale: es }) : 'Por definir'}</p>
                                            <p><span className="font-semibold">Término:</span> {obra.endDate ? format(obra.endDate.toDate(), 'PPP', { locale: es }) : 'Por definir'}</p>
                                        </CardContent>
                                        <CardFooter>
                                            <Button asChild className="w-full" disabled={obra.status !== 'Adjudicada'}>
                                                <Link href={`/portal/${obra.id}`}>
                                                    Ver Panel de la Obra
                                                    <ArrowRight className="ml-2 h-4 w-4"/>
                                                </Link>
                                            </Button>
                                        </CardFooter>
                                    </Card>
                                )) : (
                                    <p className="text-muted-foreground md:col-span-2 text-center p-8">Aún no tienes proyectos registrados.</p>
                                )}
                                 <Card className="flex flex-col items-center justify-center text-center border-dashed hover:border-primary transition-colors">
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2 text-primary">
                                            <Star className="h-6 w-6"/>
                                            Evalúa Nuestro Servicio
                                        </CardTitle>
                                        <CardDescription>Tu opinión nos ayuda a mejorar. Completa nuestra encuesta de satisfacción.</CardDescription>
                                    </CardHeader>
                                    <CardFooter>
                                        <Button asChild>
                                            <Link href="/portal/evaluacion">
                                                Iniciar Evaluación
                                                <ArrowRight className="ml-2 h-4 w-4"/>
                                            </Link>
                                        </Button>
                                    </CardFooter>
                                </Card>
                            </CardContent>
                        </Card>
                        
                        <Card className="bg-card/90 backdrop-blur-sm">
                            <CardHeader>
                                <CardTitle>Estados de Pago</CardTitle>
                                <CardDescription>Revisa el historial de tus estados de pago.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>N°</TableHead>
                                            <TableHead>Obra</TableHead>
                                            <TableHead>Fecha</TableHead>
                                            <TableHead>Monto</TableHead>
                                            <TableHead>Estado</TableHead>
                                            <TableHead className="text-right">Acción</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {paymentStatuses.map(ps => (
                                            <TableRow key={ps.id}>
                                                <TableCell>{ps.correlative.toString().padStart(4, '0')}</TableCell>
                                                <TableCell>{ps.obraName}</TableCell>
                                                <TableCell>{format(ps.cutoffDate.toDate(), 'dd-MM-yyyy')}</TableCell>
                                                <TableCell>${ps.totalAmount.toLocaleString('es-CL')}</TableCell>
                                                <TableCell><Badge variant={statusVariant[ps.status]?.variant || 'secondary'}>{ps.status}</Badge></TableCell>
                                                <TableCell className="text-right">
                                                     <Button variant="outline" size="sm" onClick={() => openPaymentDetailDialog(ps.id)}>
                                                        <Download className="mr-2 h-3 w-3" />Ver/Descargar
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>

                        <Card className="bg-card/90 backdrop-blur-sm">
                            <CardHeader>
                                <CardTitle>Avances de Obra Recientes</CardTitle>
                                <CardDescription>Últimas partidas completadas en tus proyectos.</CardDescription>
                            </CardHeader>
                             <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Fecha Fin</TableHead>
                                            <TableHead>Partida Completada</TableHead>
                                            <TableHead>Obra</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {completedTasks.length > 0 ? completedTasks.map(task => (
                                            <TableRow key={task.id}>
                                                <TableCell>{format(task.end.toDate(), 'dd-MM-yyyy')}</TableCell>
                                                <TableCell className="font-medium">{task.name}</TableCell>
                                                <TableCell><Badge variant="secondary">{task.obraName}</Badge></TableCell>
                                            </TableRow>
                                        )) : (
                                            <TableRow>
                                                <TableCell colSpan={3} className="text-center h-24 text-muted-foreground">
                                                    Aún no hay tareas completadas para mostrar.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>


                    </div>

                     <div className="lg:sticky lg:top-24 space-y-8">
                         <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Bell className="h-5 w-5" />
                                    Actividad Reciente
                                </CardTitle>
                                <CardDescription>Últimas actualizaciones de tus solicitudes.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {requests.length > 0 ? requests.slice(0, 5).map(req => (
                                    <div key={req.id} className="flex items-start gap-3">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                                            <FileText className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium">Tu solicitud "{req.requestType}" ahora está <span className="font-bold text-primary">{req.status}</span>.</p>
                                            <p className="text-xs text-muted-foreground">{format(req.createdAt.toDate(), "PPP", { locale: es })}</p>
                                        </div>
                                    </div>
                                )) : (
                                    <p className="text-sm text-center text-muted-foreground py-4">No hay actividad reciente.</p>
                                )}
                            </CardContent>
                         </Card>
                         <NewRequestForm user={user} clientName={obras.length > 0 ? obras[0].clientName : user.email!} />
                    </div>
                </div>
            </div>

            <Dialog open={isPaymentDetailOpen} onOpenChange={setIsPaymentDetailOpen}>
                <DialogContent className="sm:max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>Detalle de Estado de Pago N°{selectedPaymentStatus?.correlative.toString().padStart(4, '0')}</DialogTitle>
                        <DialogDescription>Obra: {selectedPaymentStatus?.obraName}</DialogDescription>
                    </DialogHeader>
                    {selectedPaymentStatus && totalsForSelectedPayment && (
                        <div className="border rounded-lg p-4 bg-white text-black">
                            {/* PDF Content here */}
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
                                        <p className="text-sm font-semibold">N°: {selectedPaymentStatus.correlative.toString().padStart(4, '0')}</p>
                                        <p className="text-sm">Fecha: {format(selectedPaymentStatus.cutoffDate.toDate() || new Date(), 'PPP', { locale: es })}</p>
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
                                    {selectedPaymentStatus.tasks.map((task) => (
                                        <TableRow key={task.id}>
                                            <TableCell className="font-medium">{task.name}</TableCell>
                                            <TableCell>${task.cost.toLocaleString("es-CL")}</TableCell>
                                            <TableCell>{task.progress}%</TableCell>
                                            <TableCell className="text-right font-semibold">
                                                ${(task.cost * (task.progress / 100)).toLocaleString("es-CL", {maximumFractionDigits: 0})}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    </TableBody>
                                    <TableFooter className="text-sm">
                                        <TableRow><TableCell colSpan={3} className="text-right font-medium">Subtotal Neto</TableCell><TableCell className="text-right font-bold">${totalsForSelectedPayment.subtotalNeto.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell></TableRow>
                                        {obras.find(o=>o.id === selectedPaymentStatus.obraId)?.solicitaAnticipo && (<>
                                            <TableRow><TableCell colSpan={3} className="text-right font-medium text-red-600">Descuento Anticipo ({obras.find(o=>o.id === selectedPaymentStatus.obraId)?.anticipoPorcentaje}%)</TableCell><TableCell className="text-right font-bold text-red-600">-${totalsForSelectedPayment.descuentoAnticipo.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell></TableRow>
                                            <TableRow><TableCell colSpan={3} className="text-right font-medium">Monto Imponible</TableCell><TableCell className="text-right font-bold">${totalsForSelectedPayment.montoImponible.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell></TableRow>
                                        </>)}
                                        <TableRow><TableCell colSpan={3} className="text-right font-medium">IVA (19%)</TableCell><TableCell className="text-right font-bold">${totalsForSelectedPayment.totalIva.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell></TableRow>
                                        <TableRow className="bg-gray-100"><TableCell colSpan={3} className="text-right font-bold text-base">TOTAL ESTADO DE PAGO</TableCell><TableCell className="text-right font-bold text-base">${totalsForSelectedPayment.totalGeneral.toLocaleString("es-CL", {maximumFractionDigits: 0})}</TableCell></TableRow>
                                    </TableFooter>
                                </Table>
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsPaymentDetailOpen(false)}>Cerrar</Button>
                        <Button onClick={handleExportPDF}><Download className="mr-2 h-4 w-4"/>Exportar a PDF</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
