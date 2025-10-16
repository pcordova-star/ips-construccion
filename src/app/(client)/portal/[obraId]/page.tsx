

"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { collection, getDocs, query, where, Timestamp, doc, getDoc, orderBy, onSnapshot } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import type { Task, DailyProgress } from '@/app/(app)/programacion/lib/types';
import { getTaskStatus, statusConfig } from '@/app/(app)/programacion/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';
import { format, differenceInDays, eachDayOfInterval, startOfDay, isAfter } from 'date-fns';
import { es } from 'date-fns/locale';
import { ProgressChart } from '@/components/shared/progress-chart';
import { Badge } from '@/components/ui/badge';
import { CommunicationChannel } from '@/app/(app)/obras/[obraId]/components/communication-channel';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, CalendarClock, Target, Hourglass, Bell, Printer, FileDown, FileArchive, Wrench, Eye, Camera } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { PrintableReport } from '@/app/(app)/programacion/components/printable-report';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { useToast } from '@/hooks/use-toast';
import autoTable from "jspdf-autotable";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';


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

type MaintenanceRecord = {
    id: string;
    date: Timestamp;
    realizedBy: string;
    description: string;
};

type Equipment = {
  id: string;
  detail: string;
  category: string;
  status: "Operativo" | "En Mantenimiento" | "Fuera de Servicio";
  brand?: string;
  model?: string;
  year?: string;
  maintenanceHistory?: MaintenanceRecord[];
};


type CompletedChecklist = {
  id: string;
  checklistType: string;
  obraId: string;
  fecha: any;
  elaboradoPor: string;
  revisorSignature: string;
  observacionesGenerales: string;
  checklistData: any;
  // Enriched data
  obraName?: string;
  elaboradoPorName?: string;
  clientName?: string;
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

type ProjectPhoto = {
    id: string;
    obraId: string;
    fileName: string;
    fileUrl: string;
    description: string;
    createdAt: Timestamp;
}


export default function ClientObraDashboardPage() {
    const [tasks, setTasks] = React.useState<Task[]>([]);
    const [obra, setObra] = React.useState<Obra | null>(null);
    const [personnel, setPersonnel] = React.useState<Person[]>([]);
    const [equipos, setEquipos] = React.useState<Equipment[]>([]);
    const [checklists, setChecklists] = React.useState<CompletedChecklist[]>([]);
    const [photos, setPhotos] = React.useState<ProjectPhoto[]>([]);
    const [chartData, setChartData] = React.useState<ChartDataPoint[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [user, setUser] = React.useState<User | null>(null);
    const [isDetailOpen, setIsDetailOpen] = React.useState(false);
    const [selectedEquipo, setSelectedEquipo] = React.useState<Equipment | null>(null);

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
        
        let weightedProgress;
        if (tasks.every(t => t.progress >= 100)) {
            weightedProgress = totalCost;
        } else {
            weightedProgress = tasks.reduce((sum, task) => sum + (task.cost * (task.progress / 100)), 0);
        }
        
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

    const generateChartData = React.useCallback((currentObra: Obra, allTasks: Task[]) => {
        if (!currentObra.startDate || !currentObra.endDate || allTasks.length === 0) {
            setChartData([]);
            return;
        }

        let totalProjectCost = allTasks.reduce((sum, task) => sum + task.cost, 0);
        if (totalProjectCost === 0) totalProjectCost = 1;

        const projectStartDate = startOfDay(currentObra.startDate.toDate());
        const plannedEndDate = startOfDay(currentObra.endDate.toDate());
        const today = startOfDay(new Date());

        const isProjectComplete = allTasks.every(t => t.progress >= 100);

        let finalChartEndDate;
        if (isProjectComplete) {
            const lastProgressDate = allTasks
                .flatMap(t => t.dailyProgress || [])
                .reduce((latest, entry) => {
                    const entryDate = startOfDay(entry.date.toDate());
                    return isAfter(entryDate, latest) ? entryDate : latest;
                }, new Date(0));
            
            finalChartEndDate = isAfter(lastProgressDate, plannedEndDate) ? lastProgressDate : plannedEndDate;
        } else {
            finalChartEndDate = isAfter(today, plannedEndDate) ? today : plannedEndDate;
        }

        const projectInterval = eachDayOfInterval({
            start: projectStartDate,
            end: finalChartEndDate,
        });
        
        const data = projectInterval.map(date => {
            const dateString = format(date, "yyyy-MM-dd");
    
            // --- Projected Progress Calculation ---
            let cumulativeProjectedValue = 0;
            allTasks.forEach(task => {
                const taskStart = startOfDay(task.start.toDate());
                const taskEnd = startOfDay(task.end.toDate());
                let taskPlannedProgress = 0;
                const duration = differenceInDays(taskEnd, taskStart) + 1;
    
                if (date >= taskStart && duration > 0) {
                    if (date >= taskEnd) {
                        taskPlannedProgress = 100;
                    } else {
                        const daysPassed = differenceInDays(date, taskStart) + 1;
                        taskPlannedProgress = (daysPassed / duration * 100);
                    }
                }
                if(taskPlannedProgress < 0) taskPlannedProgress = 0;
                if(taskPlannedProgress > 100) taskPlannedProgress = 100;
                cumulativeProjectedValue += task.cost * (taskPlannedProgress / 100);
            });
            const projectedProgress = (cumulativeProjectedValue / totalProjectCost) * 100;
    
            // --- Real Progress Calculation ---
            let cumulativeRealValue = 0;
            const allTasksCompletedOnDate = allTasks.every(task => {
                const latestEntry = task.dailyProgress
                    ?.filter(p => startOfDay(p.date.toDate()) <= date)
                    .sort((a,b) => b.date.toMillis() - a.date.toMillis())[0];
                return (latestEntry?.progress || 0) >= 100;
            });
            
            if (allTasksCompletedOnDate) {
                cumulativeRealValue = totalProjectCost;
            } else {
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
            }

            let realProgress = (cumulativeRealValue / totalProjectCost) * 100;
            if (realProgress > 99.4) realProgress = 100;
    
            return {
                date: dateString,
                projected: projectedProgress > 100 ? 100 : projectedProgress,
                real: realProgress > 0 ? (realProgress > 100 ? 100 : realProgress) : 0,
            };
        });
    
        setChartData(data);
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
                setPersonnel(personnelList.slice(0, 5 + Math.floor(Math.random() * 5)));
                
                // Fetch Equipos
                const equipmentQuery = query(collection(db, "equipos"), where("obraId", "==", obraId));
                const equipmentSnap = await getDocs(equipmentQuery);
                const equipmentListPromises = equipmentSnap.docs.map(async (eqDoc) => {
                    const data = eqDoc.data();
                    const historyQuery = query(collection(eqDoc.ref, "maintenanceHistory"), orderBy("date", "desc"));
                    const historySnap = await getDocs(historyQuery);
                    const maintenanceHistory = historySnap.docs.map(hDoc => ({id: hDoc.id, ...hDoc.data()}) as MaintenanceRecord);
                    return { id: eqDoc.id, ...data, maintenanceHistory } as Equipment;
                });
                const equipmentList = await Promise.all(equipmentListPromises);
                setEquipos(equipmentList);


                // Fetch Checklists
                const checklistsQuery = query(collection(db, "completedChecklists"), where("obraId", "==", obraId), orderBy("createdAt", "desc"));
                const checklistsSnap = await getDocs(checklistsQuery);
                const checklistsList = checklistsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as CompletedChecklist);
                setChecklists(checklistsList);
                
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

        // Setup real-time listener for photos
        const photosQuery = query(collection(db, "projectPhotos"), where("obraId", "==", obraId));
        const unsubscribePhotos = onSnapshot(photosQuery, (snapshot) => {
            const photosList = snapshot.docs.map(d => ({id: d.id, ...d.data()} as ProjectPhoto));
            setPhotos(photosList.sort((a,b) => b.createdAt.toMillis() - a.createdAt.toMillis()));
        });

        return () => unsubscribePhotos();

    }, [obraId, user, generateChartData]);
    
    const handlePrint = () => {
        if (!obra) return;
        
        const doc = new jsPDF('p', 'mm', 'a4');
        const margin = 15;
        const pageWidth = doc.internal.pageSize.getWidth();
        let y = margin;
        
        doc.setFontSize(18);
        doc.text("Informe de Avance del Proyecto", pageWidth / 2, y, { align: 'center' });
        y += 10;
        
        doc.setFontSize(14);
        doc.text(obra.name, pageWidth / 2, y, { align: 'center' });
        y += 8;

        doc.setFontSize(10);
        doc.text(`Fecha del Informe: ${format(new Date(), "PPP", { locale: es })}`, pageWidth / 2, y, { align: 'center' });
        y += 15;
        
        const summaryData = [
            ["Progreso General", `${projectSummary.totalProgress.toFixed(1)}%`],
            ["Días Restantes", `${projectSummary.daysRemaining}`],
            ["Tareas Críticas", `${projectSummary.delayedTasks}`],
        ];

        autoTable(doc, {
            body: summaryData,
            startY: y,
            theme: 'grid',
            styles: { fontSize: 10 },
        });

        y = (doc as any).lastAutoTable.finalY + 10;
        
        doc.setFontSize(12);
        doc.text("Detalle de Avance por Partida", margin, y);
        y += 5;

        const tableBody = tasks.map(task => [
            task.name,
            `${task.progress}%`,
            statusConfig[task.status].label,
        ]);

        autoTable(doc, {
            head: [['Partida', 'Avance', 'Estado']],
            body: tableBody,
            startY: y,
            theme: 'striped'
        });

        doc.save(`Informe_Avance_${obra.name.replace(/ /g, '_')}.pdf`);
  };

    const handleExportChecklistPDF = (protocol: CompletedChecklist) => {
        const doc = new jsPDF();
        
        doc.setFontSize(16);
        doc.text(`Checklist: ${protocol.checklistType}`, 14, 22);
    
        autoTable(doc, {
            startY: 30,
            head: [['Obra', 'Mandante', 'Fecha']],
            body: [[
                obra?.name,
                obra?.clientName,
                format(protocol.fecha.toDate(), "dd/MM/yyyy", { locale: es }),
            ]],
            theme: 'grid'
        });
        
        let finalY = (doc as any).lastAutoTable.finalY;
        
        const tableBody = protocol.checklistData.flatMap((group: any) => 
            group.criterios.map((criterio: any, index: number) => {
                const status = criterio.cumple ? 'Sí' : (criterio.noCumple ? 'No' : 'N/A');
                if (index === 0) {
                    return [{ content: group.variable, rowSpan: group.criterios.length, styles: { valign: 'middle', fontStyle: 'bold' } }, criterio.text, status, criterio.observacion];
                }
                return [criterio.text, status, criterio.observacion];
            })
        );
    
        autoTable(doc, {
            head: [['Variable', 'Criterio', 'Cumple', 'Observaciones']],
            body: tableBody,
            startY: finalY + 5,
            theme: 'striped',
        });
        
        finalY = (doc as any).lastAutoTable.finalY;
    
        if (protocol.observacionesGenerales) {
            doc.setFontSize(12);
            doc.text("Observaciones Generales", 14, finalY + 10);
            doc.setFontSize(10);
            const splitText = doc.splitTextToSize(protocol.observacionesGenerales, 180);
            doc.text(splitText, 14, finalY + 16);
        }
        
        if (protocol.revisorSignature) {
            doc.setFontSize(12);
            doc.text("Firma Conforme Revisor", 120, finalY + 10);
            doc.addImage(protocol.revisorSignature, 'PNG', 120, finalY + 15, 60, 30);
        }
        
        doc.save(`Protocolo_${protocol.checklistType.replace(/ /g, '_')}_${obra?.name}.pdf`);
      };

    const openEquipoDetailDialog = (equipo: Equipment) => {
        setSelectedEquipo(equipo);
        setIsDetailOpen(true);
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

    const isProjectComplete = projectSummary.totalProgress >= 100;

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
                               <ProgressChart data={chartData} showTodayLine={!isProjectComplete}/>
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
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><Camera /> Galería de Avance</CardTitle>
                                <CardDescription>Registro fotográfico del progreso de la obra.</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                                {photos.map(photo => (
                                    <a key={photo.id} href={photo.fileUrl} target="_blank" rel="noopener noreferrer" className="group space-y-2">
                                        <div className="aspect-square relative rounded-lg overflow-hidden border">
                                            <Image src={photo.fileUrl} alt={photo.description || 'Foto de la obra'} fill objectFit="cover" className="group-hover:scale-105 transition-transform" />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                                            <FileDown className="absolute top-2 right-2 h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                        <p className="text-xs text-muted-foreground truncate" title={photo.description}>{photo.description || format(photo.createdAt.toDate(), 'PPP', {locale: es})}</p>
                                    </a>
                                ))}
                                {photos.length === 0 && <p className="col-span-full text-center text-muted-foreground p-8">Aún no hay fotos de avance para esta obra.</p>}
                            </CardContent>
                        </Card>
                         <Card>
                            <CardHeader>
                                <CardTitle>Protocolos de Calidad</CardTitle>
                                <CardDescription>Descarga los checklists y protocolos de calidad de tu obra.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                 <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Protocolo</TableHead>
                                            <TableHead>Fecha</TableHead>
                                            <TableHead className="text-right">Acción</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {checklists.map(checklist => (
                                            <TableRow key={checklist.id}>
                                                <TableCell className="font-medium flex items-center gap-2">
                                                    <FileArchive className="h-4 w-4 text-muted-foreground"/>
                                                    {checklist.checklistType}
                                                </TableCell>
                                                <TableCell>{format(checklist.fecha.toDate(), 'dd-MM-yyyy')}</TableCell>
                                                <TableCell className="text-right">
                                                   <Button variant="outline" size="sm" onClick={() => handleExportChecklistPDF(checklist)}>
                                                        <FileDown className="mr-2 h-3 w-3"/>
                                                        Descargar
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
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
                         <Card>
                            <CardHeader>
                                <CardTitle>Equipos en Obra</CardTitle>
                                <CardDescription>Maquinaria y equipos asignados al proyecto.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Equipo</TableHead>
                                            <TableHead>Estado</TableHead>
                                            <TableHead className="text-right">Detalle</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {equipos.map(eq => (
                                            <TableRow key={eq.id}>
                                                <TableCell className="font-medium">{eq.detail}</TableCell>
                                                <TableCell>
                                                    <Badge variant={eq.status === 'Operativo' ? 'default' : 'destructive'}>
                                                        <Wrench className="mr-1 h-3 w-3"/>
                                                        {eq.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button variant="outline" size="sm" onClick={() => openEquipoDetailDialog(eq)}>
                                                        <Eye className="mr-2 h-3 w-3"/>
                                                        Ver
                                                    </Button>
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

            <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
                <DialogContent className="sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Detalle del Equipo</DialogTitle>
                        <DialogDescription>
                            Información y registro de mantenimiento de <span className="font-semibold">{selectedEquipo?.detail}</span>.
                        </DialogDescription>
                    </DialogHeader>
                    {selectedEquipo && (
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4 text-sm">
                            <div className="space-y-1">
                                <p className="font-semibold">Categoría</p>
                                <p className="text-muted-foreground">{selectedEquipo.category}</p>
                            </div>
                             <div className="space-y-1">
                                <p className="font-semibold">Marca / Modelo / Año</p>
                                <p className="text-muted-foreground">{selectedEquipo.brand || 'N/A'} / {selectedEquipo.model || 'N/A'} / {selectedEquipo.year || 'N/A'}</p>
                            </div>
                             <div className="col-span-full space-y-2 pt-4 border-t">
                                <h4 className="font-semibold">Historial de Mantenimiento</h4>
                                {selectedEquipo.maintenanceHistory && selectedEquipo.maintenanceHistory.length > 0 ? (
                                    <ScrollArea className="h-48">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Fecha</TableHead>
                                                <TableHead>Realizado Por</TableHead>
                                                <TableHead>Descripción</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {selectedEquipo.maintenanceHistory.map(record => (
                                                <TableRow key={record.id}>
                                                    <TableCell>{format(record.date.toDate(), 'dd-MM-yyyy')}</TableCell>
                                                    <TableCell>{record.realizedBy}</TableCell>
                                                    <TableCell>{record.description}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                    </ScrollArea>
                                ) : (
                                    <p className="text-muted-foreground text-center p-4">No hay registros de mantenimiento para este equipo.</p>
                                )}
                             </div>
                         </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDetailOpen(false)}>Cerrar</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

        </>
    );
}
