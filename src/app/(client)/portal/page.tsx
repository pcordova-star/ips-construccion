
"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { collection, getDocs, query, where, Timestamp, DocumentData, QueryDocumentSnapshot, orderBy, limit, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import type { Task, DailyProgress } from '@/app/(app)/programacion/lib/types';
import { getTaskStatus, statusConfig } from '@/app/(app)/programacion/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';
import { format, differenceInDays, eachDayOfInterval, startOfDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { ProgressChart } from '@/components/shared/progress-chart';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Edit, FileWarning, XCircle, MessageSquare, MapPin, Calendar, Clipboard, DollarSign, Send, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CommunicationChannel } from '@/app/(app)/obras/[obraId]/components/communication-channel';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from '@/components/shared/date-picker';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';
import { formatCurrency, parseCurrency } from '@/lib/utils';
import { communes } from '@/lib/communes';
import { BudgetRequestItemizer } from './components/budget-request-itemizer';

type Obra = {
    id: string;
    name: string;
    clientName: string;
    startDate: Timestamp;
    endDate: Timestamp;
}

type ChartDataPoint = {
  date: string;
  projected: number | null;
  real: number | null;
};

const NewRequestForm = ({ obra, user }: { obra: Obra, user: User }) => {
    const [isSubmitting, setIsSubmitting] = React.useState(false);
    const [montoAprox, setMontoAprox] = React.useState("");
    const { toast } = useToast();

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSubmitting(true);

        const formData = new FormData(event.currentTarget);
        const data = Object.fromEntries(formData.entries());

        try {
            const requestData: any = {
                clientId: user.email,
                clientName: obra.clientName,
                requestType: data.requestType,
                description: data.description,
                region: data.region,
                commune: data.commune,
                address: data.address,
                estimatedDeadline: data.estimatedDeadline,
                estimatedAmount: parseCurrency(data.estimatedAmount as string),
                status: "Recibido",
                createdAt: serverTimestamp(),
            };

            if (data.visitDate && data.visitDate.toString().length > 0) {
                requestData.visitDate = Timestamp.fromDate(new Date(data.visitDate as string));
            }

            const requestsCol = collection(db, "clientRequests");
            await addDoc(requestsCol, requestData);

            await addDoc(collection(db, "mail"), {
                to: ['admin@example.com'], // Replace with actual admin emails
                message: {
                  subject: `Nueva Solicitud de Cliente: ${data.requestType}`,
                  html: `
                    <h1>Nueva Solicitud de Cliente Recibida</h1>
                    <p>Se ha recibido una nueva solicitud desde el portal de clientes.</p>
                    <ul>
                        <li><strong>Cliente:</strong> ${obra.clientName} (${user.email})</li>
                        <li><strong>Tipo de Solicitud:</strong> ${data.requestType}</li>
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
                    <div className="space-y-1">
                        <Label htmlFor="requestType">Tipo de Solicitud</Label>
                        <Select name="requestType" required>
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
                     <div className="space-y-1">
                        <Label htmlFor="description">Describe tu Requerimiento</Label>
                        <Textarea name="description" required placeholder="Ej: Necesito cotizar la pavimentación de un estacionamiento de 500 m²..." />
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
                    <div className="space-y-1">
                        <Label htmlFor="visitDate">Fecha Estimada de Visita</Label>
                        <DatePicker name="visitDate" className="w-full"/>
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
    const [tasks, setTasks] = React.useState<Task[]>([]);
    const [obra, setObra] = React.useState<Obra | null>(null);
    const [chartData, setChartData] = React.useState<ChartDataPoint[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [user, setUser] = React.useState<User | null>(null);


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

            const clientEmail = user.email;

            try {
                setLoading(true);
                 const obrasQuery = query(
                    collection(db, "obras"),
                    where("clientEmail", "==", clientEmail),
                    where("status", "==", "Adjudicada"),
                    orderBy("name"),
                    limit(1)
                );
                const obraSnapshot = await getDocs(obrasQuery);

                if (obraSnapshot.empty) {
                    console.log("No awarded project found for this client email.");
                    setLoading(false);
                    return;
                }

                const obraDoc = obraSnapshot.docs[0];
                const obraData = { id: obraDoc.id, ...obraDoc.data() } as Obra;
                setObra(obraData);
                
                // Fetch Tasks
                const tasksCol = collection(db, "tasks");
                const q = query(tasksCol, where("obraId", "==", obraData.id), orderBy("start"));
                const taskSnapshot = await getDocs(q);
                
                const tasksListPromises = taskSnapshot.docs.map(
                    async (doc: QueryDocumentSnapshot<DocumentData>) => {
                        const data = doc.data();

                        const progressHistoryQuery = query(
                            collection(db, "tasks", doc.id, "dailyProgress"),
                            orderBy("date", "asc")
                        );
                        const progressHistorySnapshot = await getDocs(progressHistoryQuery);
                        const dailyProgress = progressHistorySnapshot.docs.map(
                            (progressDoc) => progressDoc.data() as DailyProgress
                        );

                        const taskData = {
                            id: doc.id,
                            obraId: data.obraId,
                            name: data.name,
                            start: data.start as Timestamp,
                            end: data.end as Timestamp,
                            progress: data.progress,
                            cost: data.cost,
                            dailyProgress: dailyProgress,
                        };
                        return {
                            ...taskData,
                            status: getTaskStatus(taskData),
                        } as Task;
                    }
                );
                const fetchedTasks = await Promise.all(tasksListPromises);
                setTasks(fetchedTasks.sort((a, b) => a.start.toMillis() - b.start.toMillis()));

                if (obraData && fetchedTasks.length > 0) {
                    generateChartData(obraData, fetchedTasks);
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

    const generateChartData = (currentObra: Obra, allTasks: Task[]) => {
        if (!currentObra.startDate || !currentObra.endDate) return;

        const totalProjectCost = allTasks.reduce((sum, task) => sum + task.cost, 0);
        if (totalProjectCost === 0) return;

        const projectInterval = eachDayOfInterval({
            start: startOfDay(currentObra.startDate.toDate()),
            end: startOfDay(currentObra.endDate.toDate()),
        });
        
        const data = projectInterval.map(date => {
            const dateString = format(date, "yyyy-MM-dd");

            // Calculate Projected Progress
            let cumulativeProjectedValue = 0;
            allTasks.forEach(task => {
                const taskStart = startOfDay(task.start.toDate());
                const taskEnd = startOfDay(task.end.toDate());
                
                let taskPlannedProgress = 0;
                if (date >= taskStart) {
                    const duration = differenceInDays(taskEnd, taskStart) + 1;
                    if (date >= taskEnd) {
                        taskPlannedProgress = 100;
                    } else if (duration > 0) {
                        const daysPassed = differenceInDays(date, taskStart) + 1;
                        taskPlannedProgress = (daysPassed / duration) * 100;
                    }
                }
                 if(taskPlannedProgress < 0) taskPlannedProgress = 0;
                 if(taskPlannedProgress > 100) taskPlannedProgress = 100;
                cumulativeProjectedValue += task.cost * (taskPlannedProgress / 100);
            });
            const projectedProgress = (cumulativeProjectedValue / totalProjectCost) * 100;

            // Calculate Real Progress
            let cumulativeRealValue = 0;
            allTasks.forEach(task => {
                let taskRealProgress = 0;
                if (task.dailyProgress && task.dailyProgress.length > 0) {
                     const relevantProgressEntry = task.dailyProgress
                      .filter(p => startOfDay(p.date.toDate()) <= date)
                      .sort((a,b) => b.date.toMillis() - a.date.toMillis())[0];
                    if(relevantProgressEntry) {
                        taskRealProgress = relevantProgressEntry.progress;
                    }
                }
                cumulativeRealValue += task.cost * (taskRealProgress / 100);
            });
            const realProgress = (cumulativeRealValue / totalProjectCost) * 100;

            return {
                date: dateString,
                projected: projectedProgress > 100 ? 100 : projectedProgress,
                real: realProgress > 0 ? (realProgress > 100 ? 100 : realProgress) : null, 
            };
        });

        setChartData(data);
    }

    if (loading) {
        return (
            <div className="container mx-auto p-4 md:p-8">
                <Skeleton className="h-10 w-1/2 mb-4" />
                <Skeleton className="h-6 w-3/4 mb-8" />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 space-y-8">
                        <Skeleton className="h-80 w-full" />
                        <Skeleton className="h-96 w-full" />
                    </div>
                    <div className="space-y-8">
                        <Skeleton className="h-96 w-full" />
                         <Skeleton className="h-64 w-full" />
                    </div>
                </div>
            </div>
        );
    }
    
     if (!obra || !user) {
        return (
            <div className="container flex-1 space-y-4 p-4 md:p-8 pt-6 text-center">
                <h2 className="text-2xl font-bold">No se encontró un proyecto activo</h2>
                <p className="text-muted-foreground">No hay una obra adjudicada y activa asociada a tu cuenta. Si crees que esto es un error, por favor contacta al administrador.</p>
            </div>
        )
    }

    return (
        <>
        <div className="relative h-64 md:h-80 w-full">
            <Image
                src="https://picsum.photos/seed/construction-site/1600/400"
                alt="Banner de maquinaria de construcción"
                layout="fill"
                objectFit="cover"
                className="brightness-50"
                data-ai-hint="construction site"
            />
            <div className="absolute inset-0 flex flex-col justify-center items-center text-center text-white p-4">
                 <h1 className="text-4xl md:text-5xl font-bold tracking-tight font-headline shadow-lg">Portal de Cliente</h1>
                 <p className="mt-4 text-lg md:text-xl max-w-2xl shadow-md">Bienvenido, {obra.clientName}. Aquí puedes seguir el pulso de tu proyecto y solicitar nuevos trabajos.</p>
            </div>
        </div>

        <div className="container mx-auto p-4 md:p-8 -mt-24">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
               <div className="lg:col-span-2 space-y-8">
                   <Card className="bg-card/90 backdrop-blur-sm">
                       <CardHeader>
                           <CardTitle>Curva S de Avance del Proyecto: {obra.name}</CardTitle>
                           <CardDescription>Comparación del avance físico programado versus el avance real ejecutado.</CardDescription>
                       </CardHeader>
                       <CardContent>
                           <ProgressChart data={chartData} />
                       </CardContent>
                   </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle>Canal de Comunicación</CardTitle>
                            <CardDescription>Realiza solicitudes y mantente en contacto con el equipo de IPS.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <CommunicationChannel 
                                obraId={obra.id} 
                                userType="client" 
                                userName={obra.clientName || "Cliente"} 
                            />
                        </CardContent>
                    </Card>
               </div>
               <div className="lg:sticky lg:top-24 space-y-8">
                    <BudgetRequestItemizer obra={obra} user={user} />
                    <NewRequestForm obra={obra} user={user} />
                     <Card>
                        <CardHeader>
                            <CardTitle>Avance por Partida</CardTitle>
                        </CardHeader>
                        <CardContent>
                             <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Partida</TableHead>
                                        <TableHead>%</TableHead>
                                        <TableHead>Estado</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {tasks.map(task => (
                                        <TableRow key={task.id}>
                                            <TableCell className="font-medium max-w-48 truncate">{task.name}</TableCell>
                                            <TableCell>{task.progress}%</TableCell>
                                            <TableCell>
                                                <Badge variant={statusConfig[task.status].badgeVariant}>{statusConfig[task.status].label}</Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
               </div>
            </div>
        </div>
        </>
    );
}
