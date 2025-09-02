"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";

// Firestore
import {
  collection,
  getDocs,
  query,
  Timestamp,
  QueryDocumentSnapshot,
  addDoc,
  updateDoc,
  doc,
  DocumentData,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

import { Task, TaskStatus, getTaskStatus, statusConfig } from "../lib/types";
import { GanttBudgetCards } from "./gantt-budget-cards";
import { GanttTaskDialog } from "./gantt-task-dialog";
import { GanttTimeline } from "./gantt-timeline";
import { GanttTable } from "./gantt-table";

export function GanttChart() {
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);

  const fetchTasks = React.useCallback(async () => {
    try {
      const tasksCol = collection(db, "tasks");
      const taskSnapshot = await getDocs(query(tasksCol));
      const tasksList = taskSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => {
          const data = doc.data();
          const taskData = {
            id: doc.id,
            name: data.name,
            start: data.start as Timestamp,
            end: data.end as Timestamp,
            progress: data.progress,
            cost: data.cost,
          };
          return {
            ...taskData,
            status: getTaskStatus(taskData),
          } as Task;
        }
      ).sort((a, b) => a.start.toMillis() - b.start.toMillis());
      setTasks(tasksList);
    } catch (error) {
      console.error("Error fetching tasks:", error);
    }
  }, []);

  React.useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const openDialog = (task: Task | null = null) => {
    setEditingTask(task);
    setIsDialogOpen(true);
  };

  const handleFormSubmit = React.useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const startString = formData.get("start") as string;
    const endString = formData.get("end") as string;
    const progress = Number(formData.get("progress") as string);
    const cost = Number(formData.get("cost") as string);

    if (!name || !startString || !endString || cost === null || progress === null) return;

    const startTimestamp = Timestamp.fromDate(new Date(startString));
    const endTimestamp = Timestamp.fromDate(new Date(endString));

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
      } else {
        const newTaskData = {
          name,
          start: startTimestamp,
          end: endTimestamp,
          progress,
          cost,
        };
        await addDoc(collection(db, "tasks"), newTaskData);
      }

      await fetchTasks();
      setIsDialogOpen(false);
      setEditingTask(null);
    } catch (error) {
      console.error("Error saving task:", error);
      alert("Hubo un error al guardar la tarea. Inténtalo de nuevo.");
    }
  }, [editingTask, fetchTasks]);

  return (
    <div className="space-y-4">
      <GanttBudgetCards tasks={tasks} />

      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <h3 className="text-lg font-medium">Simbología:</h3>
          <div className="flex items-center gap-4 text-sm flex-wrap">
            {Object.values(statusConfig).map(({ label, color, badgeVariant }) => (
               <div key={label} className="flex items-center gap-2">
                 <div className={`w-3 h-3 rounded-full ${color}`}></div>
                 <span>{label}</span>
               </div>
            ))}
          </div>
        </div>
        
        <GanttTaskDialog
            isOpen={isDialogOpen}
            onOpenChange={setIsDialogOpen}
            editingTask={editingTask}
            onFormSubmit={handleFormSubmit}
            setEditingTask={setEditingTask}
        >
            <Button onClick={() => openDialog()}>
                <PlusCircle className="mr-2 h-4 w-4" />
                Agregar Tarea
            </Button>
        </GanttTaskDialog>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <div className="relative grid grid-cols-[minmax(300px,2fr),3fr] overflow-x-auto">
          <div className="overflow-y-hidden">
            <GanttTable tasks={tasks} onEditTask={openDialog} />
          </div>
          <div className="overflow-y-scroll">
             <GanttTimeline tasks={tasks} />
          </div>
        </div>
      </div>
    </div>
  );
}
