

"use client";

import * as React from "react";
import * as ReactDOM from "react-dom";
import { Button } from "@/components/ui/button";
import { PlusCircle, FilePlus, DollarSign, ListFilter, FileInput, RefreshCcw, Trash2, Printer, Edit, CalendarPlus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"


// Firestore
import {
  collection,
  query,
  Timestamp,
  QueryDocumentSnapshot,
  addDoc,
  updateDoc,
  doc,
  DocumentData,
  where,
  deleteDoc,
  writeBatch,
  orderBy,
  onSnapshot,
  getDocs,
  limit,
  runTransaction,
  getDoc
} from "firebase/firestore";
import { db } from "@/lib/firebase";

import { Task, getTaskStatus, statusConfig, DailyProgress } from "../lib/types";
import { GanttBudgetCards } from "./gantt-budget-cards";
import { GanttTaskDialog } from "./gantt-task-dialog";
import { GanttTimeline } from "./gantt-timeline";
import { GanttTable } from "./gantt-table";
import { useToast } from "@/hooks/use-toast";
import type { Obra } from "../page";
import { ProgressChart } from "@/components/shared/progress-chart";
import { eachDayOfInterval, differenceInDays, format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { PrintableReport } from "./printable-report";
import jsPDF from "jspdf";
import html2canvas from 'html2canvas';
import autoTable from "jspdf-autotable";
import { createRoot } from "react-dom/client";
import { Icons } from "@/components/icons";
import { Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/shared/date-picker";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";


interface GanttChartProps {
  obra: Obra | null;
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
}

type ChartDataPoint = {
  date: string;
  projected: number | null;
  real: number | null;
};

type TaskFilter = "all" | "additional";

type ApprovedBudget = {
    id: string;
    name: string;
    version: number;
};

type BudgetItem = {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  total: number;
  isParent: boolean;
  itemNumber: string;
};

function assertId(id: unknown, label: string): string {
    if (typeof id !== "string" || !id.trim()) {
      throw new Error(`${label} inválido o vacío`);
    }
    return id;
}


export function GanttChart({ obra, tasks, setTasks }: GanttChartProps) {
  const [tasksState, setTasksState] = React.useState<Task[]>([]);
  const [isTaskDialogOpen, setIsTaskDialogOpen] = React.useState(false);
  const [isProgressDialogOpen, setIsProgressDialogOpen] = React.useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = React.useState(false);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = React.useState(false);
  const [approvedBudgets, setApprovedBudgets] = React.useState<ApprovedBudget[]>([]);
  const [selectedBudgetId, setSelectedBudgetId] = React.useState<string | undefined>();
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [deletingTaskId, setDeletingTaskId] = React.useState<string | null>(null);
  const [chartData, setChartData] = React.useState<ChartDataPoint[]>([]);
  const [filter, setFilter] = React.useState<TaskFilter>("all");
  
  const [progressDate, setProgressDate] = React.useState<Date | undefined>(new Date());
  const [editingProgress, setEditingProgress] = React.useState<DailyProgress | null>(null);
  const [currentPartialProgress, setCurrentPartialProgress] = React.useState<number | string>('');
  const [deletingProgressId, setDeletingProgressId] = React.useState<string | null>(null);

  const { toast } = useToast();

  const [startDate, setStartDate] = React.useState<Date | undefined>();
  const [endDate, setEndDate] = React.useState<Date | undefined>();
  
  const timelineRef = React.useRef<HTMLDivElement>(null);
  const printRef = React.useRef<HTMLDivElement>(null);


  const filteredTasks = React.useMemo(() => {
    if (filter === "additional") {
      return tasksState.filter(task => task.isAdditional);
    }
    return tasksState;
  }, [tasksState, filter]);

  const additionalWorksSummary = React.useMemo(() => {
    const additionalTasks = tasksState.filter(task => task.isAdditional);
    const totalCost = additionalTasks.reduce((sum, task) => sum + task.cost, 0);
    const count = additionalTasks.length;
    return { totalCost, count };
  }, [tasksState]);


  const generateChartData = React.useCallback((currentObra: Obra, allTasks: Task[]) => {
    if (!currentObra.startDate || !currentObra.endDate || allTasks.length === 0) {
      setChartData([]);
      return;
    }
  
    const tasksToChart = filter === 'additional' ? allTasks.filter(t => t.isAdditional) : allTasks;
    const totalProjectCost = tasksToChart.reduce((sum, task) => sum + task.cost, 0);

    if (totalProjectCost === 0) {
      setChartData([]);
      return;
    }
  
    const projectInterval = eachDayOfInterval({
      start: startOfDay(currentObra.startDate.toDate()),
      end: startOfDay(currentObra.endDate.toDate()),
    });
  
    const data = projectInterval.map(date => {
      const dateString = format(date, "yyyy-MM-dd");
  
      // --- Projected Progress Calculation ---
      let cumulativeProjectedValue = 0;
      tasksToChart.forEach(task => {
        const taskStart = startOfDay(task.start.toDate());
        const taskEnd = startOfDay(task.end.toDate());
  
        let taskPlannedProgress = 0;
        const duration = differenceInDays(taskEnd, taskStart) + 1;
        const daysPassed = differenceInDays(date, taskStart) + 1;
  
        if (date >= taskStart && duration > 0) {
          if (date >= taskEnd) {
            taskPlannedProgress = 100;
          } else {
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
      tasksToChart.forEach(task => {
        let taskRealProgress = 0;
        if (task.dailyProgress && task.dailyProgress.length > 0) {
          const relevantProgressEntries = task.dailyProgress
              .filter(p => startOfDay(p.date.toDate()) <= date);

          if (relevantProgressEntries.length > 0) {
            // Find the latest entry for that day or before
            const latestEntry = relevantProgressEntries.sort((a,b) => b.date.toMillis() - a.date.toMillis())[0];
            taskRealProgress = latestEntry.progress;
          }
        }
        cumulativeRealValue += task.cost * (taskRealProgress / 100);
      });

      const realProgress = (cumulativeRealValue / totalProjectCost) * 100;
      
      return {
        date: dateString,
        projected: projectedProgress > 100 ? 100 : projectedProgress,
        real: realProgress > 100 ? 100 : realProgress,
      };
    });
  
    setChartData(data);
  }, [filter]);


  React.useEffect(() => {
    if (obra?.id) {
      const tasksCol = collection(db, "tasks");
      const q = query(tasksCol, where("obraId", "==", obra.id));
      
      const unsubscribe = onSnapshot(q, async (querySnapshot) => {
        const tasksListPromises = querySnapshot.docs.map(
            async (doc: QueryDocumentSnapshot<DocumentData>) => {
                const data = doc.data();
                
                const progressHistoryQuery = query(
                    collection(db, "tasks", doc.id, "dailyProgress"),
                    orderBy("date", "desc")
                );

                const progressHistorySnapshot = await getDocs(progressHistoryQuery);
                const dailyProgress = progressHistorySnapshot.docs.map(
                    (progressDoc) => ({ id: progressDoc.id, ...progressDoc.data() } as DailyProgress)
                );

                const taskData = {
                    id: doc.id,
                    obraId: data.obraId,
                    name: data.name,
                    itemNumber: data.itemNumber,
                    start: data.start as Timestamp,
                    end: data.end as Timestamp,
                    cost: data.cost,
                    quantity: data.quantity || 0,
                    unit: data.unit || '',
                    isAdditional: data.isAdditional || false,
                    dailyProgress: dailyProgress,
                } as Omit<Task, 'status' | 'progress'>;
                
                const { status, progress } = getTaskStatus(taskData);
                
                return {
                    ...taskData,
                    progress: progress,
                    status: status,
                } as Task;
            }
        );

        const tasksList = await Promise.all(tasksListPromises);
        const sortedTasks = tasksList.sort((a, b) => a.start.toMillis() - b.start.toMillis());
        setTasksState(sortedTasks);
        setTasks(sortedTasks); // Update parent component

        const budgetsQuery = query(
            collection(db, "budgets"),
            where("obraId", "==", obra.id),
            where("status", "in", ["Aprobado", "Presentado"])
        );
        const budgetsSnapshot = await getDocs(budgetsQuery);
        const budgetsList = budgetsSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()})) as ApprovedBudget[];
        setApprovedBudgets(budgetsList);

      });

      return () => unsubscribe();
    } else {
      setTasksState([]);
      setTasks([]);
      setApprovedBudgets([]);
    }
  }, [obra, setTasks]);

  React.useEffect(() => {
    if(obra && tasksState) {
        generateChartData(obra, tasksState);
    }
  }, [obra, tasksState, filter, generateChartData]);


  const openTaskDialog = (task: Task | null = null) => {
    setEditingTask(task);
    setStartDate(task?.start.toDate());
    setEndDate(task?.end.toDate());
    setIsTaskDialogOpen(true);
  };
  
  const openProgressDialog = (task: Task) => {
    setEditingTask(task);
    setIsProgressDialogOpen(true);
  }

  const openDeleteDialog = (taskId: string) => {
    setDeletingTaskId(taskId);
    setIsDeleteDialogOpen(true);
  }

  const handleTaskFormSubmit = React.useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!obra?.id) {
      toast({ title: "Error", description: "Por favor, selecciona una obra primero.", variant: "destructive" });
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const itemNumber = formData.get("itemNumber") as string;
    const cost = Number(formData.get("cost") as string);
    const quantity = Number(formData.get("quantity") as string);
    const unit = formData.get("unit") as string;
    const isAdditional = formData.get("isAdditional") === 'on';

    if (!name || !startDate || !endDate || cost === null || quantity === null || !unit) {
      toast({ title: "Error", description: "Por favor complete todos los campos requeridos, incluyendo las fechas.", variant: "destructive" });
      return;
    };
    
    if (endDate < startDate) {
      toast({ title: "Error", description: "La fecha de fin no puede ser anterior a la fecha de inicio.", variant: "destructive" });
      return;
    }

    const startTimestamp = Timestamp.fromDate(startDate);
    const endTimestamp = Timestamp.fromDate(endDate);

    const taskData = {
        name,
        itemNumber,
        start: startTimestamp,
        end: endTimestamp,
        cost,
        quantity,
        unit,
        isAdditional
    };

    try {
      if (editingTask) {
        const taskRef = doc(db, "tasks", editingTask.id);
        await updateDoc(taskRef, taskData);
         toast({ title: "Éxito", description: "Tarea actualizada correctamente." });
      } else {
        const newTaskData = {
          obraId: obra.id,
          ...taskData,
          progress: 0,
        };
        await addDoc(collection(db, "tasks"), newTaskData);
        toast({ title: "Éxito", description: "Nueva tarea creada correctamente." });
      }
      
      setIsTaskDialogOpen(false);
      setEditingTask(null);
    } catch (error) {
      console.error("Error saving task:", error);
      toast({ title: "Error", description: "Hubo un error al guardar la tarea. Inténtalo de nuevo.", variant: "destructive" });
    }
  }, [editingTask, obra, startDate, endDate, toast]);
  
  const handleImportFromBudget = async () => {
    if (!selectedBudgetId || !obra?.id || !obra.startDate || !obra.endDate) {
        toast({ title: "Error", description: "Selecciona un presupuesto y asegúrate de que la obra tenga fechas definidas.", variant: "destructive" });
        return;
    }

    try {
        const itemsQuery = query(collection(db, "budgets", selectedBudgetId, "items"));
        const itemsSnapshot = await getDocs(itemsQuery);
        const budgetItems = itemsSnapshot.docs.map(d => d.data() as BudgetItem).filter(item => !item.isParent);

        const batch = writeBatch(db);
        budgetItems.forEach(item => {
            const taskRef = doc(collection(db, "tasks"));
            batch.set(taskRef, {
                obraId: obra.id,
                name: item.name,
                itemNumber: item.itemNumber,
                start: obra.startDate, 
                end: obra.endDate,
                progress: 0,
                cost: item.total,
                quantity: item.quantity,
                unit: item.unit,
                isAdditional: false,
            });
        });
        
        await batch.commit();
        toast({ title: "Éxito", description: `${budgetItems.length} partidas importadas a la programación.`});
        setIsImportDialogOpen(false);
    } catch (error) {
        console.error("Error importing budget items:", error);
        toast({ title: "Error", description: "No se pudieron importar las partidas del presupuesto.", variant: "destructive"});
    }

  };

  const handleUpdateFromBudget = async () => {
    const latestBudget = approvedBudgets.sort((a,b) => b.version - a.version)[0];
    if (!latestBudget || !obra?.id) {
        toast({ title: "Error", description: "No se encontró un presupuesto aprobado para esta obra.", variant: "destructive" });
        return;
    }

    try {
        // 1. Get all items from the latest budget
        const itemsQuery = query(collection(db, "budgets", latestBudget.id, "items"));
        const itemsSnapshot = await getDocs(itemsQuery);
        const budgetItems = itemsSnapshot.docs.map(d => d.data() as BudgetItem).filter(item => !item.isParent);
        
        const batch = writeBatch(db);

        // 2. Delete all existing tasks for this project
        tasksState.forEach(task => {
            const taskRef = doc(db, "tasks", task.id);
            batch.delete(taskRef);
        });
        
        // 3. Create new tasks from the budget items
        budgetItems.forEach(item => {
            const taskRef = doc(collection(db, "tasks"));
            batch.set(taskRef, {
                obraId: obra.id,
                name: item.name,
                itemNumber: item.itemNumber,
                start: obra.startDate || Timestamp.now(), // Fallback to now
                end: obra.endDate || Timestamp.now(), // Fallback to now
                progress: 0,
                cost: item.total,
                quantity: item.quantity,
                unit: item.unit,
                isAdditional: false, 
            });
        });

        await batch.commit();
        toast({ title: "Éxito", description: `La programación ha sido completamente reemplazada con las partidas del último presupuesto aprobado v${latestBudget.version}.`});
        setIsUpdateDialogOpen(false);

    } catch (error) {
        console.error("Error updating from budget:", error);
        toast({ title: "Error", description: "No se pudo actualizar la programación desde el presupuesto.", variant: "destructive"});
    }
  }

  const handleDeleteTask = async () => {
    if (!deletingTaskId || !obra?.id) return;
    try {
      await deleteDoc(doc(db, "tasks", deletingTaskId));
      toast({ title: "Éxito", description: "La tarea ha sido eliminada." });
    } catch (error) {
       console.error("Error deleting task:", error);
       toast({ title: "Error", description: "No se pudo eliminar la tarea.", variant: "destructive" });
    } finally {
        setIsDeleteDialogOpen(false);
        setDeletingTaskId(null);
    }
  }

  const handlePrint = async () => {
    if (!obra || !timelineRef.current) {
        toast({ title: "Error", description: "No hay datos para generar el informe.", variant: "destructive" });
        return;
    }
    
    const doc = new jsPDF('l', 'mm', 'a4'); // 'l' for landscape
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 15;

    // --- Header ---
    const logoImg = new Image();
    logoImg.src = '/logoips.png';
    await new Promise(resolve => { logoImg.onload = resolve; });
    doc.addImage(logoImg, 'PNG', margin, margin, 25, 25);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("IPS Constructora", margin + 30, margin + 15);
    doc.setFontSize(12);
    doc.text(`Informe de Avance: ${obra.name}`, margin + 30, margin + 22);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Fecha del Informe: ${format(new Date(), "PPP", { locale: es })}`, pageWidth - margin, margin + 10, { align: 'right'});

    // --- Summary Cards ---
    // This is tricky to do with jspdf, so we will use autoTable for a simplified version
    const summaryData = [
        ['Presupuesto Total', `$${(obra.amount || 0).toLocaleString("es-CL")}`],
        ['Costo Ejecutado', `$${tasksState.reduce((sum, task) => sum + task.cost * (task.progress / 100), 0).toLocaleString("es-CL")}`],
        ['Plazo del Proyecto', `${obra.startDate ? format(obra.startDate.toDate(), "dd-MM-yy") : 'N/A'} a ${obra.endDate ? format(obra.endDate.toDate(), "dd-MM-yy") : 'N/A'}`]
    ];
    autoTable(doc, {
        startY: margin + 35,
        body: summaryData,
        theme: 'plain',
        styles: { fontSize: 9 }
    });

    let lastY = (doc as any).lastAutoTable.finalY + 10;
    
    // --- Gantt Chart Image ---
    try {
        const canvas = await html2canvas(timelineRef.current, {
            scale: 2,
            useCORS: true,
            width: timelineRef.current.scrollWidth,
            height: timelineRef.current.scrollHeight
        });
        const imgData = canvas.toDataURL('image/jpeg', 0.7); // Use jpeg and lower quality
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        const ratio = imgWidth / imgHeight;

        const pdfImgWidth = pageWidth - (margin * 2);
        const pdfImgHeight = pdfImgWidth / ratio;
        
        doc.setFontSize(12);
        doc.text("Línea de Tiempo (Gantt)", margin, lastY);
        lastY += 5;

        if (lastY + pdfImgHeight > pageHeight) {
            doc.addPage();
            lastY = margin;
        }

        doc.addImage(imgData, 'JPEG', margin, lastY, pdfImgWidth, pdfImgHeight, undefined, 'FAST');
        lastY += pdfImgHeight + 10;

    } catch (e) {
        console.error("Error generating gantt image", e);
        toast({ title: "Error", description: "No se pudo generar la imagen del Gantt.", variant: "destructive"});
    }

    // --- Task Table ---
    const tableBody = tasksState.map(task => [
        task.itemNumber || '',
        task.name,
        `${task.progress}%`,
        format(task.start.toDate(), "dd-MM-yy"),
        format(task.end.toDate(), "dd-MM-yy"),
        statusConfig[task.status].label,
    ]);
    
    autoTable(doc, {
        startY: lastY,
        head: [['Item', 'Partida', 'Avance', 'Inicio', 'Fin', 'Estado']],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: '#333', textColor: '#FFF' },
    });

    doc.save(`Informe_Avance_${obra.name.replace(/ /g, '_')}.pdf`);
  };

  const handleProgressFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTask || !progressDate) return;

    const taskId = assertId(editingTask.id, "Task ID");
  
    const form = event.currentTarget;
    const formData = new FormData(form);
    const partialProgress = Number(formData.get("progress") as string);
    const notes = formData.get("notes") as string | undefined;
  
    if (isNaN(partialProgress) || partialProgress < 0) {
      toast({ title: "Error", description: "El avance debe ser un número positivo.", variant: "destructive" });
      return;
    }
  
    const finalDate = startOfDay(progressDate);
  
    try {
      const taskRef = doc(db, "tasks", taskId);
      const progressColRef = collection(taskRef, "dailyProgress");
  
      await runTransaction(db, async (transaction) => {
        const progressQuery = query(progressColRef, orderBy("date", "asc"));
        const progressSnapshot = await transaction.get(progressQuery);
        const allProgressEntries = progressSnapshot.docs.map(d => ({ id: d.id, ...d.data() } as DailyProgress));
  
        const newEntryData = {
          date: Timestamp.fromDate(finalDate),
          partialProgress: partialProgress,
          notes: notes || ""
        };
  
        let updatedEntries;
        const existingEntryIndex = editingProgress ? allProgressEntries.findIndex(p => p.id === editingProgress.id) : -1;
  
        if (existingEntryIndex > -1) {
          updatedEntries = [...allProgressEntries];
          updatedEntries[existingEntryIndex] = { ...updatedEntries[existingEntryIndex], ...newEntryData };
        } else {
          const sameDateIndex = allProgressEntries.findIndex(p => startOfDay(p.date.toDate()).getTime() === finalDate.getTime());
          if (sameDateIndex > -1) {
            updatedEntries = [...allProgressEntries];
            updatedEntries[sameDateIndex] = { ...updatedEntries[sameDateIndex], ...newEntryData };
          } else {
            updatedEntries = [...allProgressEntries, { ...newEntryData, id: 'new', progress: 0 }].sort((a, b) => a.date.toMillis() - b.date.toMillis());
          }
        }
  
        let accumulatedProgress = 0;
        const finalEntriesToSave = updatedEntries.map(entry => {
          accumulatedProgress += entry.partialProgress || 0;
          if (accumulatedProgress > 100) accumulatedProgress = 100;
          return { ...entry, progress: accumulatedProgress };
        });
  
        // Here we must get the full list of docs again to delete the ones not present in finalEntriesToSave
        const currentDocsIds = finalEntriesToSave.map(e => e.id).filter(id => id !== 'new');
        allProgressEntries.forEach(existingEntry => {
            if (!currentDocsIds.includes(existingEntry.id)) {
                transaction.delete(doc(progressColRef, existingEntry.id));
            }
        });

        finalEntriesToSave.forEach(entry => {
          const { id, ...dataToSave } = entry;
          const docRef = id === 'new' ? doc(progressColRef) : doc(progressColRef, id);
          transaction.set(docRef, dataToSave);
        });
      });
  
      toast({ title: "Éxito", description: "Avance guardado correctamente." });
      setIsProgressDialogOpen(false);
  
    } catch (error: any) {
      console.error("Error saving daily progress:", error);
      toast({ title: "Error", description: `Hubo un error al guardar el avance: ${error.message}`, variant: "destructive" });
    }
  };

  const confirmDeleteProgress = async () => {
    if (!deletingProgressId || !editingTask) return;
    try {
        await deleteDoc(doc(db, "tasks", editingTask.id, "dailyProgress", deletingProgressId));
        toast({ title: "Éxito", description: "El registro de avance ha sido eliminado."});
        const updatedTask = { ...editingTask, dailyProgress: editingTask.dailyProgress?.filter(p => p.id !== deletingProgressId) };
        setEditingTask(updatedTask);
    } catch (error) {
        console.error("Error deleting progress entry:", error);
        toast({ title: "Error", description: "No se pudo eliminar el registro de avance.", variant: "destructive" });
    } finally {
        setDeletingProgressId(null);
    }
}


  const hasTasks = tasksState.length > 0;
  const latestBudget = approvedBudgets.sort((a,b) => b.version - a.version)[0];

  return (
    <div className="space-y-4">
        {/* Div para la impresión, oculto en la vista normal */}
        <div className="absolute top-0 left-0 -z-50 opacity-0">
             <PrintableReport ref={printRef} obra={obra} tasks={tasksState} />
        </div>
        
        {obra ? (
            filter === "additional" ? (
                 <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Costo Total Adicionales</CardTitle>
                            <DollarSign className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                ${additionalWorksSummary.totalCost.toLocaleString("es-CL")}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Suma de costos de obras adicionales.
                            </p>
                        </CardContent>
                    </Card>
                     <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">N° de Partidas Adicionales</CardTitle>
                            <FilePlus className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {additionalWorksSummary.count}
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Total de tareas marcadas como adicionales.
                            </p>
                        </CardContent>
                    </Card>
                 </div>
            ) : (
                <GanttBudgetCards tasks={tasksState} obra={obra} />
            )
        ) : (
          <div className="flex flex-col items-center justify-center text-center text-muted-foreground h-96 rounded-lg border border-dashed">
            <p className="font-semibold">
              {obra?.id ? "Esta obra aún no tiene tareas." : "Selecciona una obra para ver su programación."}
            </p>
            <p className="text-sm mt-1">
              {obra?.id ? "Comienza agregando la primera tarea o importando desde un presupuesto." : "Usa el menú de arriba para empezar."}
            </p>
          </div>
        )}
      
      {hasTasks && (
        <Card>
          <CardHeader>
              <CardTitle>Curva S de Avance del Proyecto</CardTitle>
              <CardDescription>
                {filter === "all" 
                    ? "Comparación del avance físico programado versus el avance real ejecutado." 
                    : "Curva S de avance exclusiva para las obras adicionales."}
                </CardDescription>
          </CardHeader>
          <CardContent>
              <ProgressChart data={chartData} />
          </CardContent>
        </Card>
      )}


      <div className="flex justify-between items-center mt-4">
        <div className="flex items-center gap-4">
          {hasTasks && (
            <>
              <h3 className="text-lg font-medium">Simbología:</h3>
              <div className="flex items-center gap-4 text-sm flex-wrap">
                {Object.values(statusConfig).map(({ label, color }) => (
                  <div key={label} className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full ${color}`}></div>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        
        <div className="flex items-center gap-2">
             <Button onClick={handlePrint} variant="outline" disabled={!hasTasks}>
                <Printer className="mr-2 h-4 w-4" />
                Exportar Informe
            </Button>
             <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="outline">
                        <ListFilter className="mr-2 h-4 w-4" />
                        {filter === 'all' ? 'Todas las Partidas' : 'Solo Adicionales'}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                    <DropdownMenuItem onSelect={() => setFilter('all')}>Todas las Partidas</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setFilter('additional')}>Solo Adicionales</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
                <DialogTrigger asChild>
                    <Button variant="secondary" disabled={!obra?.id || hasTasks}>
                        <FileInput className="mr-2 h-4 w-4" />
                        Importar desde Presupuesto
                    </Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Importar Partidas desde Presupuesto</DialogTitle>
                        <DialogDescription>
                            Selecciona un presupuesto aprobado para esta obra. Todas sus partidas se agregarán a la programación.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <Select onValueChange={setSelectedBudgetId} value={selectedBudgetId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Selecciona un presupuesto aprobado..." />
                            </SelectTrigger>
                            <SelectContent>
                                {approvedBudgets.map(b => (
                                    <SelectItem key={b.id} value={b.id}>{b.name} (v{b.version})</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <p className="text-sm text-muted-foreground">
                            Nota: Esta acción solo puede realizarse una vez sobre una programación vacía.
                        </p>
                    </div>
                     <DialogFooter>
                        <Button variant="outline" onClick={() => setIsImportDialogOpen(false)}>Cancelar</Button>
                        <Button onClick={handleImportFromBudget} disabled={!selectedBudgetId}>Importar Partidas</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

             <Dialog open={isUpdateDialogOpen} onOpenChange={setIsUpdateDialogOpen}>
                <DialogTrigger asChild>
                     <Button variant="secondary" disabled={!hasTasks || !latestBudget}>
                        <RefreshCcw className="mr-2 h-4 w-4" />
                        Actualizar desde Presupuesto
                    </Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Reemplazar Programación</DialogTitle>
                        <DialogDescription>
                            Esta acción <span className="font-bold text-destructive">eliminará todas las tareas actuales</span> y las reemplazará con las partidas del último presupuesto aprobado: <span className="font-bold">{latestBudget?.name} (v{latestBudget?.version})</span>. Esta acción no se puede deshacer.
                        </DialogDescription>
                    </DialogHeader>
                     <DialogFooter>
                        <Button variant="outline" onClick={() => setIsUpdateDialogOpen(false)}>Cancelar</Button>
                        <Button onClick={handleUpdateFromBudget} variant="destructive">Confirmar Reemplazo</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>


            <GanttTaskDialog
                isOpen={isTaskDialogOpen}
                onOpenChange={setIsTaskDialogOpen}
                editingTask={editingTask}
                onFormSubmit={handleTaskFormSubmit}
                setEditingTask={setEditingTask}
                startDate={startDate}
                endDate={endDate}
                setStartDate={setStartDate}
                setEndDate={setEndDate}
            >
                <Button onClick={() => openTaskDialog()} disabled={!obra?.id}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Agregar Tarea
                </Button>
            </GanttTaskDialog>
        </div>
      </div>

      {hasTasks && (
        <div className="space-y-4">
            <Card>
                <CardHeader>
                    <CardTitle>Línea de Tiempo</CardTitle>
                </CardHeader>
                <CardContent>
                   <div ref={timelineRef} className="overflow-x-auto">
                     <GanttTimeline tasks={filteredTasks} obraStartDate={obra?.startDate} obraEndDate={obra?.endDate} />
                   </div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Listado de Partidas</CardTitle>
                </CardHeader>
                <CardContent>
                  <GanttTable tasks={filteredTasks} onEditTask={openTaskDialog} onDeleteTask={openDeleteDialog} onLogProgress={openProgressDialog}/>
                </CardContent>
            </Card>
        </div>
      )}
      
      <Dialog open={isProgressDialogOpen} onOpenChange={(open) => { if (!open) setEditingTask(null); setIsProgressDialogOpen(open); }}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editingProgress ? "Editar" : "Registrar"} Avance Diario</DialogTitle>
            <DialogDescription>Tarea: <span className="font-semibold">{editingTask?.name}</span></DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="md:border-r pr-8">
              <h4 className="font-semibold mb-4 text-center">Historial de Avances</h4>
              <ScrollArea className="h-72">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>% Parcial</TableHead>
                      <TableHead>% Acum.</TableHead>
                      <TableHead className="text-right">Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {editingTask?.dailyProgress?.map(p => (
                      <TableRow key={p.id}>
                        <TableCell>{format(p.date.toDate(), 'dd-MM-yyyy', { locale: es })}</TableCell>
                        <TableCell>{p.partialProgress || 0}%</TableCell>
                        <TableCell className="font-bold">{p.progress}%</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingProgress(p); setProgressDate(p.date.toDate()); setCurrentPartialProgress(p.partialProgress || 0); }}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeletingProgressId(p.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>
            <form onSubmit={handleProgressFormSubmit} key={editingProgress?.id || 'new'}>
              <div className="grid gap-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="date">Fecha del Avance</Label>
                  <DatePicker name="date" selected={progressDate} onSelect={setProgressDate} className="w-full" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="progress">% Avance Parcial del Día</Label>
                  <Input id="progress" name="progress" type="number" min="0" max="100" value={currentPartialProgress} onChange={(e) => setCurrentPartialProgress(e.target.value)} required placeholder="Ej: 10 para un 10%" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Notas (Opcional)</Label>
                  <Textarea id="notes" name="notes" defaultValue={editingProgress?.notes ?? ''} placeholder="Ej: Se completó el hormigonado de la viga V-101..." />
                </div>
              </div>
              <DialogFooter className="mt-4">
                <Button type="button" variant="outline" onClick={() => setIsProgressDialogOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={!progressDate}>Guardar Avance</Button>
              </DialogFooter>
            </form>
          </div>
        </DialogContent>
      </Dialog>


      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará la tarea permanentemente de la programación.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteTask}>Eliminar Tarea</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

        <AlertDialog open={!!deletingProgressId} onOpenChange={(open) => !open && setDeletingProgressId(null)}>
            <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>¿Eliminar este registro de avance?</AlertDialogTitle>
                <AlertDialogDescription>
                Esta acción no se puede deshacer. El registro de avance será eliminado permanentemente.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDeletingProgressId(null)}>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={confirmDeleteProgress}>Eliminar</AlertDialogAction>
            </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </div>
  );
}
