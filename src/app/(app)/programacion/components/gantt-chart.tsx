

"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { PlusCircle, FilePlus, DollarSign, ListFilter, FileInput, RefreshCcw, Trash2, Printer, Edit } from "lucide-react";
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
} from "firebase/firestore";
import { db } from "@/lib/firebase";

import { Task, getTaskStatus, statusConfig, DailyProgress } from "../lib/types";
import { GanttBudgetCards } from "./gantt-budget-cards";
import { GanttTaskDialog } from "./gantt-task-dialog";
import { GanttTimeline } from "./gantt-timeline";
import { GanttTable } from "./gantt-table";
import { useToast } from "@/hooks/use-toast";
import type { Site } from "../page";
import { ProgressChart } from "@/components/shared/progress-chart";
import { PrintableReport } from "./printable-report";
import jsPDF from "jspdf";
import html2canvas from 'html2canvas';
import { GanttDailyProgressDialog } from "./gantt-daily-progress-dialog";

type ProjectPhoto = {
    id: string;
    siteId: string;
    fileName: string;
    fileUrl: string;
    description: string;
    photoDate: any; // Timestamp
    createdAt: any; // Timestamp
}
interface GanttChartProps {
  obra: Site | null;
  tasks: Task[];
  photos: ProjectPhoto[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
}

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

export function GanttChart({ obra, tasks, photos, setTasks }: GanttChartProps) {
  const [tasksState, setTasksState] = React.useState<Task[]>([]);
  const [isTaskDialogOpen, setIsTaskDialogOpen] = React.useState(false);
  const [isProgressDialogOpen, setIsProgressDialogOpen] = React.useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = React.useState(false);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = React.useState(false);
  const [approvedBudgets, setApprovedBudgets] = React.useState<ApprovedBudget[]>([]);
  const [selectedBudgetId, setSelectedBudgetId] = React.useState<string | undefined>();
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [editingTaskId, setEditingTaskId] = React.useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [deletingTaskId, setDeletingTaskId] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<TaskFilter>("all");
  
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
  
  const totalProgress = React.useMemo(() => {
    if (tasks.length === 0) return 0;
    const totalCost = tasks.reduce((sum, task) => sum + task.cost, 0);
    if (totalCost === 0) return 0;
    
    if (tasks.every(t => t.progress >= 100)) {
        return 100;
    }
    
    const weightedProgress = tasks.reduce((sum, task) => {
        return sum + (task.cost * (task.progress / 100));
    }, 0);
    
    return (weightedProgress / totalCost) * 100;
  }, [tasks]);

  const additionalWorksSummary = React.useMemo(() => {
    const additionalTasks = tasksState.filter(task => task.isAdditional);
    const totalCost = additionalTasks.reduce((sum, task) => sum + task.cost, 0);
    const count = additionalTasks.length;
    return { totalCost, count };
  }, [tasksState]);


  React.useEffect(() => {
    if (obra?.id) {
      const tasksCol = collection(db, "tasks");
      const q = query(tasksCol, where("siteId", "==", obra.id));
      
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
                    siteId: data.siteId,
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
        const sortedTasks = tasksList.sort((a, b) => {
             if (a.itemNumber && b.itemNumber) {
                const aParts = a.itemNumber.split('.').map(Number);
                const bParts = b.itemNumber.split('.').map(Number);
                for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
                    if ((aParts[i] || 0) !== (bParts[i] || 0)) {
                        return (aParts[i] || 0) - (bParts[i] || 0);
                    }
                }
            }
            return a.start.toMillis() - b.start.toMillis();
        });
        setTasksState(sortedTasks);
        setTasks(sortedTasks); // Update parent component

        const budgetsQuery = query(
            collection(db, "presupuestos"),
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


  const openTaskDialog = (task: Task | null = null) => {
    setEditingTask(task);
    setStartDate(task?.start.toDate());
    setEndDate(task?.end.toDate());
    setIsTaskDialogOpen(true);
  };
  
  const openProgressDialog = (task: Task) => {
    setEditingTaskId(task.id);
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
          siteId: obra.id,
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
        const itemsQuery = query(collection(db, "presupuestos", selectedBudgetId, "items"));
        const itemsSnapshot = await getDocs(itemsQuery);
        const budgetItems = itemsSnapshot.docs.map(d => d.data() as BudgetItem).filter(item => !item.isParent);

        const batch = writeBatch(db);
        budgetItems.forEach(item => {
            const taskRef = doc(collection(db, "tasks"));
            batch.set(taskRef, {
                siteId: obra.id,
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
                siteId: obra.id,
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
    const margin = 15;

    // ... Rest of the PDF generation logic from the original file ...
    // Using autoTable to create the report
     autoTable(doc, {
        head: [['Item', 'Partida', 'Avance', 'Inicio', 'Fin', 'Estado']],
        body: tasksState.map(task => [
            task.itemNumber || '',
            task.name,
            `${task.progress}%`,
            task.start ? (task.start.toDate().toLocaleDateString('es-CL')) : 'N/A',
            task.end ? (task.end.toDate().toLocaleDateString('es-CL')) : 'N/A',
            statusConfig[task.status].label,
        ]),
        startY: 50, // Adjust as needed
    });
    
    doc.save(`Informe_Avance_${obra.name.replace(/ /g, '_')}.pdf`);
  };

  const hasTasks = tasksState.length > 0;
  const latestBudget = approvedBudgets.sort((a,b) => b.version - a.version)[0];

  return (
    <div className="space-y-4">
        {/* Div para la impresión, oculto en la vista normal */}
        <div className="absolute top-0 left-0 -z-50 opacity-0">
             <PrintableReport ref={printRef} obra={obra} tasks={tasksState} photos={photos} totalProgress={totalProgress}/>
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
      
      {obra && hasTasks && obra.startDate && obra.endDate && (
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
              <ProgressChart
                plannedStart={obra.startDate.toDate()}
                plannedEnd={obra.endDate.toDate()}
                tasks={filteredTasks}
                totalProgress={totalProgress}
              />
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
      
      {isProgressDialogOpen && editingTaskId && (
        <GanttDailyProgressDialog
            isOpen={isProgressDialogOpen}
            onOpenChange={setIsProgressDialogOpen}
            taskId={editingTaskId}
            onSave={() => {
                // No need to fetch all data again, onSnapshot will do the work
                setIsProgressDialogOpen(false);
                setEditingTaskId(null);
            }}
        />
      )}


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
    </div>
  );
}
