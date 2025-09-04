
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
} from "firebase/firestore";
import { db } from "@/lib/firebase";

import { Task, getTaskStatus, statusConfig, DailyProgress } from "../lib/types";
import { GanttBudgetCards } from "./gantt-budget-cards";
import { GanttTaskDialog } from "./gantt-task-dialog";
import { GanttTimeline } from "./gantt-timeline";
import { GanttTable } from "./gantt-table";
import { GanttOverviewChart } from "./gantt-overview-chart";
import { useToast } from "@/hooks/use-toast";
import type { Obra } from "../page";
import { GanttDailyProgressDialog } from "./gantt-daily-progress-dialog";

interface GanttChartProps {
  obra: Obra | null;
}

export function GanttChart({ obra }: GanttChartProps) {
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [isTaskDialogOpen, setIsTaskDialogOpen] = React.useState(false);
  const [isProgressDialogOpen, setIsProgressDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [deletingTaskId, setDeletingTaskId] = React.useState<string | null>(null);
  
  const { toast } = useToast();

  const [startDate, setStartDate] = React.useState<Date | undefined>();
  const [endDate, setEndDate] = React.useState<Date | undefined>();
  const [progressDate, setProgressDate] = React.useState<Date | undefined>(new Date());

  const fetchTasks = React.useCallback(async (obraId: string) => {
    const tasksCol = collection(db, "tasks");
    const q = query(tasksCol, where("obraId", "==", obraId));
    const taskSnapshot = await getDocs(q);
    
    const tasksListPromises = taskSnapshot.docs.map(
      async (doc: QueryDocumentSnapshot<DocumentData>) => {
        const data = doc.data();

        const progressHistoryQuery = query(
          collection(db, "tasks", doc.id, "dailyProgress"),
          orderBy("date", "desc")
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
          progress: data.progress, // Latest progress
          cost: data.cost,
          dailyProgress: dailyProgress,
        };

        const status = getTaskStatus(taskData);
        
        return {
          ...taskData,
          status: status,
        } as Task;
      }
    );
    
    const tasksList = (await Promise.all(tasksListPromises))
      .sort((a, b) => a.start.toMillis() - b.start.toMillis());

    setTasks(tasksList);
  }, []);


  React.useEffect(() => {
    if (!obra?.id) {
      setTasks([]);
      return;
    }

    const tasksCol = collection(db, "tasks");
    const q = query(tasksCol, where("obraId", "==", obra.id));

    const unsubscribe = onSnapshot(q, async (taskSnapshot) => {
        const tasksListPromises = taskSnapshot.docs.map(
            async (doc: QueryDocumentSnapshot<DocumentData>) => {
                const data = doc.data();

                const progressHistoryQuery = query(
                    collection(db, "tasks", doc.id, "dailyProgress"),
                    orderBy("date", "desc")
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

        const tasksList = (await Promise.all(tasksListPromises)).sort(
            (a, b) => a.start.toMillis() - b.start.toMillis()
        );

        setTasks(tasksList);
    }, (error) => {
        console.error("Error fetching tasks in real-time:", error);
        toast({ title: "Error", description: "No se pudieron cargar las tareas en tiempo real.", variant: "destructive" });
    });

    // Cleanup subscription on component unmount or when obra changes
    return () => unsubscribe();
  }, [obra, toast]);


  const openTaskDialog = (task: Task | null = null) => {
    setEditingTask(task);
    setStartDate(task?.start.toDate());
    setEndDate(task?.end.toDate());
    setIsTaskDialogOpen(true);
  };
  
  const openProgressDialog = (task: Task) => {
    setEditingTask(task);
    setProgressDate(new Date());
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
    const progress = Number(formData.get("progress") as string);
    const cost = Number(formData.get("cost") as string);

    if (!name || !startDate || !endDate || cost === null || progress === null) {
      toast({ title: "Error", description: "Por favor complete todos los campos requeridos, incluyendo las fechas.", variant: "destructive" });
      return;
    };
    
    if (endDate < startDate) {
      toast({ title: "Error", description: "La fecha de fin no puede ser anterior a la fecha de inicio.", variant: "destructive" });
      return;
    }

    const startTimestamp = Timestamp.fromDate(startDate);
    const endTimestamp = Timestamp.fromDate(endDate);

    try {
      if (editingTask) {
        const taskRef = doc(db, "tasks", editingTask.id);
        await updateDoc(taskRef, {
          name,
          start: startTimestamp,
          end: endTimestamp,
          progress,
          cost,
        });
         toast({ title: "Éxito", description: "Tarea actualizada correctamente." });
      } else {
        const newTaskData = {
          obraId: obra.id,
          name,
          start: startTimestamp,
          end: endTimestamp,
          progress,
          cost,
        };
        await addDoc(collection(db, "tasks"), newTaskData);
        toast({ title: "Éxito", description: "Nueva tarea creada correctamente." });
      }
      
      // No need to call fetchTasks here, onSnapshot will handle it.
      setIsTaskDialogOpen(false);
      setEditingTask(null);
    } catch (error) {
      console.error("Error saving task:", error);
      toast({ title: "Error", description: "Hubo un error al guardar la tarea. Inténtalo de nuevo.", variant: "destructive" });
    }
  }, [editingTask, obra, startDate, endDate, toast]);

  const handleProgressFormSubmit = React.useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTask || !progressDate) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const progress = Number(formData.get("progress") as string);
    const notes = formData.get("notes") as string | undefined;

    if (progress === null || progress < 0 || progress > 100) {
        toast({ title: "Error", description: "El porcentaje de avance debe estar entre 0 y 100.", variant: "destructive" });
        return;
    }

    const batch = writeBatch(db);

    // 1. Add to subcollection
    const dailyProgressRef = doc(collection(db, "tasks", editingTask.id, "dailyProgress"));
    batch.set(dailyProgressRef, {
        date: Timestamp.fromDate(progressDate),
        progress,
        notes: notes || ""
    });

    // 2. Update latest progress on parent task
    const taskRef = doc(db, "tasks", editingTask.id);
    batch.update(taskRef, { progress });

    try {
        await batch.commit();
        toast({ title: "Éxito", description: "Avance diario registrado correctamente." });
        // No need to call fetchTasks here, onSnapshot will handle it.
        setIsProgressDialogOpen(false);
        setEditingTask(null);
    } catch (error) {
        console.error("Error saving daily progress:", error);
        toast({ title: "Error", description: "Hubo un error al guardar el avance.", variant: "destructive" });
    }
  }, [editingTask, progressDate, toast]);


  const handleDeleteTask = async () => {
    if (!deletingTaskId) return;
    try {
      await deleteDoc(doc(db, "tasks", deletingTaskId));
      toast({ title: "Éxito", description: "La tarea ha sido eliminada." });
      // No need to call fetchTasks here, onSnapshot will handle it.
    } catch (error) {
       console.error("Error deleting task:", error);
       toast({ title: "Error", description: "No se pudo eliminar la tarea.", variant: "destructive" });
    } finally {
        setIsDeleteDialogOpen(false);
        setDeletingTaskId(null);
    }
  }

  const hasTasks = tasks.length > 0;

  return (
    <div className="space-y-4">
      <div className="inline-block min-w-full align-top">
        {obra ? (
          <>
            <GanttBudgetCards tasks={tasks} obra={obra} />
            {hasTasks && (
              <div className="mt-4">
              <Card>
                  <CardHeader>
                      <CardTitle>Visión General del Progreso (Curva S)</CardTitle>
                  </CardHeader>
                  <CardContent className="pl-2">
                      <GanttOverviewChart tasks={tasks} obraStartDate={obra.startDate?.toDate()} obraEndDate={obra.endDate?.toDate()} />
                  </CardContent>
              </Card>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-center text-muted-foreground h-96 rounded-lg border border-dashed">
            <p className="font-semibold">
              {obra?.id ? "Esta obra aún no tiene tareas." : "Selecciona una obra para ver su programación."}
            </p>
            <p className="text-sm mt-1">
              {obra?.id ? "Comienza agregando la primera tarea." : "Usa el menú de arriba para empezar."}
            </p>
          </div>
        )}
      </div>

      <div className="flex justify-between items-center">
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
            obraStartDate={obra?.startDate?.toDate()}
            obraEndDate={obra?.endDate?.toDate()}
        >
            <Button onClick={() => openTaskDialog()} disabled={!obra?.id}>
                <PlusCircle className="mr-2 h-4 w-4" />
                Agregar Tarea
            </Button>
        </GanttTaskDialog>
      </div>

      {hasTasks && (
        <div className="space-y-4 inline-block min-w-full align-top">
            <Card>
                <CardHeader>
                    <CardTitle>Línea de Tiempo</CardTitle>
                </CardHeader>
                <CardContent>
                   <div className="overflow-x-auto">
                     <GanttTimeline tasks={tasks} obraStartDate={obra?.startDate} obraEndDate={obra?.endDate} />
                   </div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Listado de Partidas</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex justify-start">
                        <div className="border rounded-lg overflow-x-auto">
                            <GanttTable tasks={tasks} onEditTask={openTaskDialog} onDeleteTask={openDeleteDialog} onLogProgress={openProgressDialog}/>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
      )}
      
      <GanttDailyProgressDialog
        isOpen={isProgressDialogOpen}
        onOpenChange={setIsProgressDialogOpen}
        task={editingTask}
        onFormSubmit={handleProgressFormSubmit}
        progressDate={progressDate}
        setProgressDate={setProgressDate}
      />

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
