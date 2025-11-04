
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
  writeBatch,
  getDoc,
  serverTimestamp,
  addDoc,
  deleteDoc,
  WriteBatch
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
import { assertId } from "@/lib/firestore-utils";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";

interface GanttDailyProgressDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  taskId: string | null;
  onSave: () => void;
}


const updateProgressInTransaction = async (transaction: any, taskRef: any, progressDate: Date, partialProgress: number, notes: string, editingProgress: DailyProgress | null) => {
    const progressColRef = collection(taskRef, "dailyProgress");

    if (editingProgress) {
        const docToUpdateRef = doc(progressColRef, editingProgress.id);
        transaction.update(docToUpdateRef, {
            date: Timestamp.fromDate(progressDate),
            partialProgress,
            notes,
        });
    } else {
        const newDocRef = doc(progressColRef);
        transaction.set(newDocRef, {
            date: Timestamp.fromDate(progressDate),
            partialProgress,
            notes,
            progress: 0, // Placeholder, will be updated below
        });
    }

    const progressQuery = query(progressColRef, orderBy("date", "asc"));
    const progressSnapshot = await getDocs(progressQuery);
    
    let accumulatedProgress = 0;
    const allProgressEntries = progressSnapshot.docs.map(d => ({id: d.id, ...d.data()}) as DailyProgress);

    // This logic needs to be careful with the yet-uncommitted transaction
    // A better approach is to recalculate from scratch based on what will exist
    const tempEntries = [...allProgressEntries];
    if (editingProgress) {
      const index = tempEntries.findIndex(p => p.id === editingProgress.id);
      if(index > -1) tempEntries[index] = {...tempEntries[index], date: Timestamp.fromDate(progressDate), partialProgress, notes};
    } else {
      tempEntries.push({ id: 'temp', date: Timestamp.fromDate(progressDate), partialProgress, notes, progress: 0 });
    }
    tempEntries.sort((a,b) => a.date.toMillis() - b.date.toMillis());

    for (const entry of tempEntries) {
        accumulatedProgress += entry.partialProgress || 0;
        const finalProgress = Math.min(100, accumulatedProgress);
        const entryRef = doc(progressColRef, entry.id);
        
        // Check if the doc reference is valid before updating
        if(entry.id !== 'temp') {
            transaction.update(entryRef, { progress: finalProgress });
        }
    }
    
    const latestProgress = Math.min(100, accumulatedProgress);
    transaction.update(taskRef, { progress: latestProgress });
};

const recalculateProgressAfterDelete = async (batch: WriteBatch, taskRef: any, deletedId: string) => {
    const progressColRef = collection(taskRef, "dailyProgress");
    const progressQuery = query(progressColRef, orderBy("date", "asc"));
    const progressSnapshot = await getDocs(progressQuery);

    const remainingEntries = progressSnapshot.docs
        .map(d => ({ id: d.id, ...d.data() }) as DailyProgress)
        .filter(p => p.id !== deletedId);

    let accumulatedProgress = 0;
    for (const entry of remainingEntries) {
        accumulatedProgress += entry.partialProgress || 0;
        const finalProgress = Math.min(100, accumulatedProgress);
        if (entry.progress !== finalProgress) {
            const entryRef = doc(progressColRef, entry.id);
            batch.update(entryRef, { progress: finalProgress });
        }
    }

    const latestProgress = remainingEntries.length > 0 ? accumulatedProgress : 0;
    batch.update(taskRef, { progress: Math.min(100, latestProgress) });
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
    if (!progressDate || isNaN(partialProgress) || partialProgress < 0) {
      toast({ title: "Datos inválidos", description: "El avance debe ser un número positivo y la fecha es obligatoria.", variant: "destructive" });
      return;
    }
    setIsSaving(true);
    try {
      const currentTaskId = assertId(taskId, "Task ID");
      const taskRef = doc(db, "tasks", currentTaskId);
      
      await updateProgressInTransaction(writeBatch(db), taskRef, progressDate, partialProgress, notes, editingProgress);

      await runTransaction(db, async (transaction) => {
        await updateProgressInTransaction(transaction, taskRef, progressDate, partialProgress, notes, editingProgress);
      });

      toast({ title: "Éxito", description: "Avance guardado correctamente." });
      handleCancelEdit();
      onSave();

    } catch (error: any) {
      console.error("Error saving daily progress:", error);
      errorEmitter.emit('permission-error', new FirestorePermissionError({
          operation: 'write',
          path: `tasks/${taskId}/dailyProgress`,
          requestResourceData: { partialProgress: currentPartialProgress, notes }
      }));
      toast({ title: "Error", description: `Hubo un error al guardar el avance: ${error.message}`, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };
  
   const confirmDeleteProgress = async () => {
    if (!deletingProgressId || !task) return;
    
    try {
        const batch = writeBatch(db);
        const docToDeleteRef = doc(db, "tasks", task.id, "dailyProgress", deletingProgressId);
        batch.delete(docToDeleteRef);
        
        await recalculateProgressAfterDelete(batch, doc(db, "tasks", task.id), deletingProgressId);
        
        await batch.commit();

        toast({ title: "Éxito", description: "El registro de avance ha sido eliminado."});
    } catch (error: any) {
        errorEmitter.emit('permission-error', new FirestorePermissionError({
            operation: 'delete',
            path: `tasks/${task.id}/dailyProgress/${deletingProgressId}`
        }));
        toast({ title: "Error", description: "No se pudo eliminar el registro.", variant: "destructive" });
    }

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
