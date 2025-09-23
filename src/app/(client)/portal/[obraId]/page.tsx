

"use client";

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { collection, getDocs, query, where, Timestamp, doc, getDoc, orderBy } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import type { Task, DailyProgress } from '@/app/(app)/programacion/lib/types';
import { getTaskStatus, statusConfig } from '@/app/(app)/programacion/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';
import { format, differenceInDays, eachDayOfInterval, startOfDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { ProgressChart } from '@/components/shared/progress-chart';
import { Badge } from '@/components/ui/badge';
import { CommunicationChannel } from '@/app/(app)/obras/[obraId]/components/communication-channel';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, CalendarClock, Target, Hourglass, Bell, Printer } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { PrintableReport } from '@/app/(app)/programacion/components/printable-report';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { createRoot } from 'react-dom/client';

type Obra = {
    id: string;
    name: string;
    description: string;
    clientName: string;
    clientEmail: string;
    startDate?: Timestamp;
    endDate?: Timestamp;
    amount?: number;
}

type Person = {
  id: string;
  name: string;
  position: string;
  company: string;
};


type ChartDataPoint = {
  date: string;
  projected: number | null;
  real: number | null;
};

type AlertItem = {
    message: string;
    date: Date;
    type: 'warning' | 'info';
}


export default function ClientObraDashboardPage() {
    const [tasks, setTasks] = React.useState<Task[]>([]);
    const [obra, setObra] = React.useState<Obra | null>(null);
    const [personnel, setPersonnel] = React.useState<Person[]>([]);
    const [chartData, setChartData] = React.useState<ChartDataPoint[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [user, setUser] = React.useState<User | null>(null);
    const params = useParams();
    const router = useRouter();
    const obraId = params.obraId as string;
    const { toast } = useToast();

    React.useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
        });
        return () => unsubscribe();
    }, []);

    React.useEffect(() => {
        if (!user || !obraId) return;

        const fetchObraData = async () => {
            try {
                setLoading(true);
                setError(null);

                const obraRef = doc(db, "obras", obraId);
                const obraSnap = await getDoc(obraRef);

                if (!obraSnap.exists() || obraSnap.data().clientEmail !== user.email) {
                    setError("No tienes permiso para ver esta obra o no existe.");
                    setLoading(false);
                    return;
                }
                
                const obraData = { id: obraSnap.id, ...obraSnap.data() } as Obra;
                setObra(obraData);

                // Fetch Tasks
                const tasksQuery = query(collection(db, "tasks"), where("obraId", "==", obraId), orderBy("start"));
                const tasksSnap = await getDocs(tasksQuery);
                const tasksListPromises = tasksSnap.docs.map(async (taskDoc) => {
                    const data = taskDoc.data();
                    const progressHistoryQuery = query(collection(taskDoc.ref, "dailyProgress"), orderBy("date", "asc"));
                    const progressSnap = await getDocs(progressHistoryQuery);
                    const dailyProgress = progressSnap.docs.map(p => ({id: p.id, ...p.data()} as DailyProgress));
                    
                    const taskData = { ...data, id: taskDoc.id, dailyProgress } as Omit<Task, 'status' | 'progress'>;
                    const { status, progress } = getTaskStatus(taskData);
                    return { ...taskData, status, progress };
                });
                const fetchedTasks = (await Promise.all(tasksListPromises)).sort((a, b) => a.start.toMillis() - b.start.toMillis());
                setTasks(fetchedTasks);
                
                // Fetch Personnel
                const personnelQuery = query(collection(db, "personnel"), where("status", "==", "Activo"));
                const personnelSnap = await getDocs(personnelQuery);
                const personnelList = personnelSnap.docs.map(p => ({ id: p.id, ...p.data() } as Person));
                // In a real app, you'd have a linking table obra <-> personnel. We simulate it here.
                setPersonnel(personnelList.slice(0, 5 + Math.floor(Math.random() * 5)));


                if (obraData.startDate && obraData.endDate && fetchedTasks.length > 0) {
                    generateChartData(obraData, fetchedTasks);
                }

            } catch (err) {
                console.error("Error fetching obra data:", err);
                setError("Ocurrió un error al cargar los datos del proyecto.");
            } finally {
                setLoading(false);
            }
        };

        fetchObraData();

    }, [obraId, user]);
    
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
    };

    const projectSummary = React.useMemo(() => {
        if (!obra || tasks.length === 0) {
            return {
                totalProgress: 0,
                daysRemaining: 0,
                delayedTasks: 0,
                alerts: [],
            };
        }

        const totalCost = tasks.reduce((sum, task) => sum + task.cost, 0);
        const weightedProgress = tasks.reduce((sum, task) => sum + (task.cost * (task.progress / 100)), 0);
        const totalProgress = totalCost > 0 ? (weightedProgress / totalCost) * 100 : 0;

        const daysRemaining = obra.endDate ? differenceInDays(obra.endDate.toDate(), new Date()) : 0;
        
        const delayedTasks = tasks.filter(t => t.status === 'delayed').length;
        
        const alerts: AlertItem[] = tasks
            .filter(t => t.status === 'delayed' || t.status === 'at-risk')
            .map(t => ({
                message: `La tarea "${t.name}" está ${t.status === 'delayed' ? 'retrasada' : 'en riesgo'}.`,
                date: t.end.toDate(),
                type: 'warning'
            }))
            .sort((a,b) => a.date.getTime() - b.date.getTime())
            .slice(0, 3);
            
        return {
            totalProgress,
            daysRemaining: Math.max(0, daysRemaining),
            delayedTasks,
            alerts
        };

    }, [obra, tasks]);

    const handlePrint = () => {
        const printContainer = document.createElement('div');
        document.body.appendChild(printContainer);
        const root = createRoot(printContainer);

        // This function will be called by ReactDOM.render's callback
        const captureAndPrint = async () => {
          try {
            const canvas = await html2canvas(printContainer, { scale: 2 });
            const imgData = canvas.toDataURL('image/png');
            if (imgData.length < 100) { // Simple check for empty image
                throw new Error("html2canvas returned an empty image.");
            }
            
            const pdf = new jsPDF('l', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            
            const imgProps = pdf.getImageProperties(imgData);
            const imgWidth = imgProps.width;
            const imgHeight = imgProps.height;
            
            const ratio = imgWidth / imgHeight;
            const pageRatio = pdfWidth / pdfHeight;
            
            let imgPdfWidth = pdfWidth - 20; // with margin
            let imgPdfHeight = imgPdfWidth / ratio;
            
            let heightLeft = imgHeight;
            let position = 0;

            pdf.addImage(imgData, 'PNG', 10, 10, imgPdfWidth, imgPdfHeight);
            heightLeft -= pdfHeight * (imgWidth / imgPdfWidth);

            while (heightLeft > 0) {
                position -= pdfHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 10, (position / imgHeight * imgPdfHeight) + 10, imgPdfWidth, imgPdfHeight);
                heightLeft -= pdfHeight * (imgWidth / imgPdfWidth);
            }

            pdf.save(`Informe_Avance_${obra?.name.replace(/ /g, '_') || 'Proyecto'}.pdf`);

          } catch (e) {
            console.error("Error during PDF generation:", e);
            toast({
                title: "Error de Exportación",
                description: "No se pudo generar el PDF. Intente de nuevo.",
                variant: "destructive"
            });
          } finally {
            root.unmount();
            document.body.removeChild(printContainer);
          }
        };

        root.render(
          <React.StrictMode>
            <PrintableReport obra={obra} tasks={tasks} onRendered={captureAndPrint}/>
          </React.StrictMode>
        );
    };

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
    
    if (error) {
        return (
            <div className="container flex flex-col items-center justify-center flex-1 p-4 text-center">
                 <Alert variant="destructive" className="max-w-lg">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Acceso Denegado</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
                <Button onClick={() => router.push('/portal')} className="mt-4">Volver a mis proyectos</Button>
            </div>
        )
    }

    if (!obra || !user) return null;

    return (
        <>
            <div className="relative h-64 md:h-80 w-full">
                <Image
                    src="https://picsum.photos/seed/blueprint/1600/400"
                    alt="Banner de obra con planos de ingeniería"
                    fill
                    objectFit="cover"
                    className="brightness-50"
                    data-ai-hint="engineering plans"
                />
                <div className="absolute inset-0 flex flex-col justify-center items-center text-center text-white p-4">
                     <h1 className="text-4xl md:text-5xl font-bold tracking-tight font-headline shadow-lg">{obra.name}</h1>
                     <p className="mt-4 text-lg md:text-xl max-w-2xl shadow-md">{obra.description}</p>
                      <Button onClick={handlePrint} variant="outline" className="mt-6 bg-transparent text-white border-white hover:bg-white hover:text-primary">
                        <Printer className="mr-2 h-4 w-4" />
                        Imprimir Informe de Avance
                      </Button>
                </div>
            </div>

            <div className="container mx-auto p-4 md:p-8 -mt-24">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                     <Card className="bg-card/90 backdrop-blur-sm">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Progreso General</CardTitle>
                            <Target className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{projectSummary.totalProgress.toFixed(1)}%</div>
                             <Progress value={projectSummary.totalProgress} className="h-2 mt-2" />
                        </CardContent>
                    </Card>
                     <Card className="bg-card/90 backdrop-blur-sm">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Días Restantes</CardTitle>
                            <Hourglass className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{projectSummary.daysRemaining}</div>
                            <p className="text-xs text-muted-foreground">Para la fecha de término.</p>
                        </CardContent>
                    </Card>
                    <Card className="bg-card/90 backdrop-blur-sm">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Tareas Críticas</CardTitle>
                            <AlertTriangle className="h-4 w-4 text-destructive" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{projectSummary.delayedTasks}</div>
                            <p className="text-xs text-muted-foreground">Tareas actualmente retrasadas.</p>
                        </CardContent>
                    </Card>
                     <Card className="bg-card/90 backdrop-blur-sm">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Alertas y Notificaciones</CardTitle>
                            <Bell className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent className="pt-2">
                            {projectSummary.alerts.length > 0 ? (
                                <ul className="space-y-2 text-xs">
                                    {projectSummary.alerts.map((alert, i) => (
                                        <li key={i} className="flex items-start gap-2">
                                            <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-orange-500 flex-shrink-0"/>
                                            <span>{alert.message}</span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-sm text-muted-foreground text-center pt-4">No hay alertas importantes.</p>
                            )}
                        </CardContent>
                    </Card>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                   <div className="lg:col-span-2 space-y-8">
                       <Card>
                           <CardHeader>
                               <CardTitle>Curva S de Avance del Proyecto</CardTitle>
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
                         <Card>
                            <CardHeader>
                                <CardTitle>Personal en Obra</CardTitle>
                                <CardDescription>Equipo de IPS y subcontratos asignados a tu proyecto.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                 <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nombre</TableHead>
                                            <TableHead>Cargo</TableHead>
                                            <TableHead>Empresa</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {personnel.map(person => (
                                            <TableRow key={person.id}>
                                                <TableCell className="font-medium">{person.name}</TableCell>
                                                <TableCell>{person.position}</TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary">{person.company}</Badge>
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
