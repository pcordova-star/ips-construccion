
"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/shared/date-picker";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  collection,
  query,
  Timestamp,
  doc,
  runTransaction,
  getDocs,
  onSnapshot,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Trash2, Edit, AlertTriangle } from "lucide-react";
import { format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import type { Task, DailyProgress } from "../lib/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { 
    AlertDialog, 
    AlertDialogAction, 
    AlertDialogCancel, 
    AlertDialogContent, 
    AlertDialogDescription, 
    AlertDialogFooter, 
    AlertDialogHeader,
    AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { assertId, safeDoc } from "@/lib/firestore-utils";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";
import { deleteDocumentNonBlocking } from "@/firebase";

interface GanttDailyProgressDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  taskId: string | null;
  onSave: () => void;
}


export function GanttDailyProgressDialog({
  isOpen,
  onOpenChange,
  taskId,
  onSave,
}: GanttDailyProgressDialogProps) {
  const [task, setTask] = React.useState<Task | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [editingProgress, setEditingProgress] = React.useState<DailyProgress | null>(null);
  const [progressDate, setProgressDate] = React.useState<Date | undefined>(new Date());
  const [currentPartialProgress, setCurrentPartialProgress] = React.useState<number | string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [deletingProgressId, setDeletingProgressId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const { toast } = useToast();

  React.useEffect(() => {
    if (!isOpen) {
        setTask(null);
        setEditingProgress(null);
        setCurrentPartialProgress("");
        setNotes("");
        setProgressDate(new Date());
        setError(null);
        return;
    }
    
    let currentTaskId: string;
    try {
        currentTaskId = assertId(taskId, "Task ID");
        setError(null);
    } catch (e: any) {
        setError(e.message);
        setLoading(false);
        return;
    }

    setLoading(true);
    const taskRef = doc(db, "tasks", currentTaskId);
    
    const unsubscribe = onSnapshot(taskRef, async (docSnap) => {
        if (docSnap.exists()) {
            const taskData = { id: docSnap.id, ...docSnap.data() } as Task;
            
            const progressColRef = collection(taskRef, "dailyProgress");
            const progressQuery = query(progressColRef, orderBy("date", "asc"));
            const progressSnapshot = await getDocs(progressQuery);
            const dailyProgress = progressSnapshot.docs.map(
                (d) => ({ id: d.id, ...d.data() } as DailyProgress)
            );
            
            setTask({ ...taskData, dailyProgress });
        } else {
            setError("La tarea no fue encontrada.");
        }
        setLoading(false);
    }, (err) => {
        const contextualError = new FirestorePermissionError({
            operation: 'get',
            path: taskRef.path,
        });
        setError(contextualError.message);
        errorEmitter.emit('permission-error', contextualError);
        setLoading(false);
    });
    
    return () => unsubscribe();
  }, [isOpen, taskId]);

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const partialProgress = Number(currentPartialProgress);
    const notesValue = notes;

    if (isNaN(partialProgress) || partialProgress < 0) {
      toast({ title: "Error", description: "El avance debe ser un número positivo.", variant: "destructive" });
      return;
    }
    
    if (!progressDate) {
      toast({ title: "Error", description: "Debes seleccionar una fecha para el avance.", variant: "destructive" });
      return;
    }

    setIsSaving(true);
    
    try {
        const currentTaskId = assertId(taskId, "ID de tarea para la transacción");
        const taskRef = safeDoc(db, "tasks", currentTaskId);
        const finalDate = startOfDay(progressDate);

        await runTransaction(db, async (transaction) => {
            const progressColRef = collection(taskRef, "dailyProgress");
            const progressQuery = query(progressColRef, orderBy("date", "asc"));
            
            // We need to fetch inside the transaction to get the most recent state
            const progressSnapshot = await getDocs(progressQuery, { source: 'server' });
            const currentProgressEntries = progressSnapshot.docs.map(d => ({ id: d.id, ...d.data() } as DailyProgress));
            
            const newEntryData = {
                date: Timestamp.fromDate(finalDate),
                partialProgress: partialProgress,
                notes: notesValue || ""
            };

            let updatedEntries;
            
            if (editingProgress) {
                const existingEntryIndex = currentProgressEntries.findIndex(p => p.id === editingProgress.id);
                if (existingEntryIndex > -1) {
                    updatedEntries = [...currentProgressEntries];
                    updatedEntries[existingEntryIndex] = { ...updatedEntries[existingEntryIndex], ...newEntryData };
                } else {
                    // This case is unlikely if UI is correct, but handles if the item was deleted in another session
                    updatedEntries = [...currentProgressEntries, { ...newEntryData, id: `new-${Date.now()}`, progress: 0 }];
                }
            } else {
                const sameDateIndex = currentProgressEntries.findIndex(p => startOfDay(p.date.toDate()).getTime() === finalDate.getTime());
                if (sameDateIndex > -1) {
                    updatedEntries = [...currentProgressEntries];
                    updatedEntries[sameDateIndex].partialProgress = (updatedEntries[sameDateIndex].partialProgress || 0) + partialProgress;
                    updatedEntries[sameDateIndex].notes = [updatedEntries[sameDateIndex].notes, notesValue].filter(Boolean).join('; ');
                } else {
                    updatedEntries = [...currentProgressEntries, { ...newEntryData, id: `new-${Date.now()}`, progress: 0 }];
                }
            }
            
            updatedEntries.sort((a, b) => a.date.toMillis() - b.date.toMillis());

            let accumulatedProgress = 0;
            const finalEntriesToSave = updatedEntries.map(entry => {
                accumulatedProgress += entry.partialProgress || 0;
                if (accumulatedProgress > 100) accumulatedProgress = 100;
                return { ...entry, progress: accumulatedProgress };
            });
            
            const existingIdsOnServer = new Set(currentProgressEntries.map(e => e.id));

            finalEntriesToSave.forEach(entry => {
                const { id, ...dataToSave } = entry;
                let docRef;
                if (id.startsWith('new-') || !existingIdsOnServer.has(id)) {
                     docRef = doc(collection(db, "tasks", currentTaskId, "dailyProgress"));
                } else {
                     docRef = doc(db, "tasks", currentTaskId, "dailyProgress", id);
                }
                transaction.set(docRef, dataToSave);
            });
            
            const newIds = new Set(finalEntriesToSave.map(e => e.id));
            currentProgressEntries.forEach(oldEntry => {
                if (!newIds.has(oldEntry.id)) {
                    const docToDeleteRef = doc(db, "tasks", currentTaskId, "dailyProgress", oldEntry.id);
                    transaction.delete(docToDeleteRef);
                }
            });

            const latestProgress = finalEntriesToSave.length > 0 ? finalEntriesToSave[finalEntriesToSave.length - 1].progress : 0;
            transaction.update(taskRef, { progress: latestProgress });
        });

        toast({ title: "Éxito", description: "Avance guardado correctamente." });
        handleCancelEdit();
        onSave();

    } catch (error: any) {
        console.error("Error saving daily progress:", error);
        errorEmitter.emit('permission-error', new FirestorePermissionError({
            operation: 'write',
            path: `tasks/${taskId}/dailyProgress`,
            requestResourceData: { date: progressDate, partialProgress: Number(currentPartialProgress) }
        }));
        toast({ title: "Error", description: `Hubo un error al guardar el avance: ${error.message}`, variant: "destructive" });
    } finally {
        setIsSaving(false);
    }
  };
  
   const confirmDeleteProgress = async () => {
    if (!deletingProgressId || !task) return;
    
    const docRef = doc(db, "tasks", task.id, "dailyProgress", deletingProgressId);
    
    deleteDocumentNonBlocking(docRef);

    toast({ title: "Éxito", description: "El registro de avance ha sido eliminado. El progreso total se recalculará en breve."});
    
    // Optimistic UI update
    setTask(prevTask => {
        if (!prevTask) return null;
        return {
            ...prevTask,
            dailyProgress: prevTask.dailyProgress?.filter(p => p.id !== deletingProgressId)
        };
    });

    setDeletingProgressId(null);
  };
  
  const handleEditClick = (progress: DailyProgress) => {
    setEditingProgress(progress);
    setProgressDate(progress.date.toDate());
    setCurrentPartialProgress(progress.partialProgress || "");
    setNotes(progress.notes || "");
  }

  const handleCancelEdit = () => {
    setEditingProgress(null);
    setCurrentPartialProgress("");
    setNotes("");
    setProgressDate(new Date());
  }


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        {loading ? (
          <DialogHeader>
             <DialogTitle>Cargando...</DialogTitle>
             <DialogDescription>Buscando información de la tarea.</DialogDescription>
            <div className="flex justify-center items-center h-96">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          </DialogHeader>
        ) : error ? (
            <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Error al Cargar</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        ) : !task ? (
             <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>No se encontró la tarea</AlertTitle>
                <AlertDescription>No se pudo encontrar la información para la tarea seleccionada.</AlertDescription>
            </Alert>
        ) : (
          <>
            <DialogHeader>
                <DialogTitle>{editingProgress ? "Editar" : "Registrar"} Avance Diario</DialogTitle>
                <DialogDescription>
                    Tarea: <span className="font-semibold">{task.name}</span>
                </DialogDescription>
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
                        {!task.dailyProgress || task.dailyProgress.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                    No hay avances registrados.
                                </TableCell>
                            </TableRow>
                        ) : (
                            task.dailyProgress.map((p) => (
                                <TableRow key={p.id}>
                                    <TableCell>{format(p.date.toDate(), "dd-MM-yyyy", { locale: es })}</TableCell>
                                    <TableCell>{p.partialProgress || 0}%</TableCell>
                                    <TableCell className="font-bold">{p.progress}%</TableCell>
                                    <TableCell className="text-right">
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEditClick(p)}>
                                        <Edit className="h-4 w-4" />
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDeletingProgressId(p.id)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </div>
              <form onSubmit={handleFormSubmit} key={editingProgress?.id || 'new'}>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="date">Fecha del Avance</Label>
                    <DatePicker name="date" selected={progressDate} onSelect={setProgressDate} className="w-full" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="progress">% Avance Parcial del Día</Label>
                    <Input
                      id="progress"
                      name="progress"
                      type="number"
                      min="0"
                      max="100"
                      value={currentPartialProgress}
                      onChange={(e) => setCurrentPartialProgress(e.target.value)}
                      required
                      placeholder="Ej: 10 para un 10%"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="notes">Notas (Opcional)</Label>
                    <Textarea
                      id="notes"
                      name="notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ej: Se completó el hormigonado de la viga V-101..."
                    />
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  {editingProgress && (
                    <Button type="button" variant="ghost" onClick={handleCancelEdit}>
                      Cancelar Edición
                    </Button>
                  )}
                  <Button type="submit" disabled={!progressDate || isSaving}>
                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}
                    {editingProgress ? "Actualizar Avance" : "Guardar Avance"}
                  </Button>
                </DialogFooter>
              </form>
            </div>
          </>
        )}
      </DialogContent>
      <AlertDialog
        open={!!deletingProgressId}
        onOpenChange={(open) => !open && setDeletingProgressId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este registro de avance?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. El registro de avance será
              eliminado permanentemente y el progreso acumulado se recalculará.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletingProgressId(null)}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteProgress}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
