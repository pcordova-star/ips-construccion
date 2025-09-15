

"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { collection, getDocs, query, where, Timestamp, DocumentData, QueryDocumentSnapshot, orderBy, limit } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import type { Task, DailyProgress } from '@/app/(app)/programacion/lib/types';
import { getTaskStatus, statusConfig } from '@/app/(app)/programacion/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';
import { format, differenceInDays, eachDayOfInterval, startOfDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { ProgressChart } from '@/components/shared/progress-chart';
import { Badge } from '@/components/ui/badge';
import { Icons } from '@/components/icons';
import { CheckCircle, Edit, FileWarning, XCircle, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CommunicationChannel } from '@/app/(app)/obras/[obraId]/components/communication-channel';


type DateHistoryItem = {
    changeDate: Timestamp;
    previousStartDate?: Timestamp;
    newStartDate?: Timestamp;
    previousEndDate?: Timestamp;
    newEndDate?: Timestamp;
    user: string;
    reason?: string;
};

type Obra = {
    id: string;
    name: string;
    clientName: string;
    startDate: Timestamp;
    endDate: Timestamp;
}

type PaymentStatusType = "Generado" | "Aprobado" | "Observado" | "Cancelado";

type PaymentStatus = {
    id: string;
    correlative: number;
    cutoffDate: Timestamp;
    totalAmount: number;
    status: PaymentStatusType;
}

type ChartDataPoint = {
  date: string;
  projected: number | null;
  real: number | null;
};

const paymentStatusVariant: { [key in PaymentStatusType]: { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ElementType } } = {
  "Generado": { variant: "outline", icon: FileWarning },
  "Aprobado": { variant: "default", icon: CheckCircle },
  "Observado": { variant: "destructive", icon: Edit },
  "Cancelado": { variant: "secondary", icon: XCircle },
};

export default function ClientPortalPage() {
    const [tasks, setTasks] = React.useState<Task[]>([]);
    const [obra, setObra] = React.useState<Obra | null>(null);
    const [paymentStatuses, setPaymentStatuses] = React.useState<PaymentStatus[]>([]);
    const [dateHistory, setDateHistory] = React.useState<DateHistoryItem[]>([]);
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
                
                // Fetch Payment Statuses
                const paymentStatusCol = collection(db, "estadosDePago");
                const paymentStatusQuery = query(paymentStatusCol, where("obraId", "==", obraData.id), orderBy("correlative", "asc"));
                const paymentStatusSnapshot = await getDocs(paymentStatusQuery);
                const statusesList = paymentStatusSnapshot.docs.map(
                  (d) => ({ id: d.id, ...d.data() })
                ) as PaymentStatus[];
                setPaymentStatuses(statusesList);
                
                // Fetch Date History
                const dateHistoryCol = collection(db, "obras", obraData.id, "dateHistory");
                const historySnapshot = await getDocs(query(dateHistoryCol, orderBy("changeDate", "desc")));
                const historyList = historySnapshot.docs.map(d => d.data() as DateHistoryItem);
                setDateHistory(historyList);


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
            <div className="container flex-1 space-y-4 p-4 md:p-8 pt-6">
                <Skeleton className="h-8 w-1/2" />
                <Skeleton className="h-6 w-3/4" />
                <div className="grid gap-4 mt-6">
                    <Card><CardContent className="p-6"><Skeleton className="h-64 w-full"/></CardContent></Card>
                    <Card><CardContent className="p-6"><Skeleton className="h-48 w-full"/></CardContent></Card>
                </div>
            </div>
        );
    }
    
     if (!obra) {
        return (
            <div className="container flex-1 space-y-4 p-4 md:p-8 pt-6 text-center">
                <h2 className="text-2xl font-bold">No se encontró un proyecto activo</h2>
                <p className="text-muted-foreground">No hay una obra adjudicada y activa asociada a tu cuenta. Si crees que esto es un error, por favor contacta al administrador.</p>
            </div>
        )
    }


    return (
        <div className="container flex-1 space-y-6 p-4 md:p-8 pt-6">
            <div className="flex flex-col space-y-2">
                <h2 className="text-3xl font-bold tracking-tight font-headline">
                    Portal de Cliente: {obra?.name}
                </h2>
                <p className="text-muted-foreground">
                    Bienvenido. Aquí puede ver el estado y avance de su proyecto.
                </p>
            </div>
            
            <Card>
                <CardHeader>
                    <CardTitle>Curva S de Avance del Proyecto</CardTitle>
                    <CardDescription>Comparación del avance físico programado versus el avance real ejecutado.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ProgressChart data={chartData} />
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                 <Card>
                    <CardHeader>
                        <CardTitle>Detalle de Avance por Partida</CardTitle>
                        <CardDescription>Listado de todas las partidas del proyecto y su estado actual.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[40%]">Partida</TableHead>
                                    <TableHead>Avance</TableHead>
                                    <TableHead>Estado</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {tasks.map(task => (
                                    <TableRow key={task.id}>
                                        <TableCell className="font-medium">{task.name}</TableCell>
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

            
             <Card>
                <CardHeader>
                    <CardTitle>Resumen de Estados de Pago</CardTitle>
                    <CardDescription>Historial de los estados de pago emitidos para la obra.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>N°</TableHead>
                                <TableHead>Fecha de Corte</TableHead>
                                <TableHead>Monto</TableHead>
                                <TableHead>Estado</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                             {paymentStatuses.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                        Aún no se han generado estados de pago para esta obra.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paymentStatuses.map(status => {
                                    const statusInfo = paymentStatusVariant[status.status];
                                    return (
                                    <TableRow key={status.id}>
                                        <TableCell className="font-medium">{status.correlative.toString().padStart(4, '0')}</TableCell>
                                        <TableCell>{format(status.cutoffDate.toDate(), 'PPP', { locale: es })}</TableCell>
                                        <TableCell>${status.totalAmount.toLocaleString('es-CL')}</TableCell>
                                        <TableCell>
                                             <Badge variant={statusInfo.variant}>
                                                <statusInfo.icon className="mr-1 h-3 w-3" />
                                                {status.status}
                                            </Badge>
                                        </TableCell>
                                    </TableRow>
                                )})
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>


             <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2">
                
                {dateHistory.length > 0 && (
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle>Historial de Cambios de Plazo</CardTitle>
                            <CardDescription>Registro de las modificaciones en las fechas clave del proyecto.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Fecha de Cambio</TableHead>
                                        <TableHead>Modificación</TableHead>
                                        <TableHead>Razón</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {dateHistory.map((h, i) => (
                                        <TableRow key={i}>
                                            <TableCell className="font-medium">
                                                {h.changeDate ? format(h.changeDate.toDate(), 'PPP', { locale: es }) : 'N/A'}
                                            </TableCell>
                                            <TableCell>
                                                {h.previousStartDate && h.newStartDate && (
                                                    <div>Inicio: {format(h.previousStartDate.toDate(), 'dd/MM/yy')} → <strong>{format(h.newStartDate.toDate(), 'dd/MM/yy')}</strong></div>
                                                )}
                                                {h.previousEndDate && h.newEndDate && (
                                                    <div>Término: {format(h.previousEndDate.toDate(), 'dd/MM/yy')} → <strong>{format(h.newEndDate.toDate(), 'dd/MM/yy')}</strong></div>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground text-sm">{h.reason || 'No especificada.'}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}
