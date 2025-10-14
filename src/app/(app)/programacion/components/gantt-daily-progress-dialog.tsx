

"use client";

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Task, DailyProgress } from '../lib/types';
import { DatePicker } from '@/components/shared/date-picker';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format, startOfDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { Edit, Loader2, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { collection, doc, runTransaction, Timestamp, query, orderBy, getDocs, getDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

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
    const [loadingTask, setLoadingTask] = React.useState(true);
    const [editingProgress, setEditingProgress] = React.useState<DailyProgress | null>(null);
    const [progressDate, setProgressDate] = React.useState<Date | undefined>(new Date());
    const [currentPartialProgress, setCurrentPartialProgress] = React.useState<number | string>('');
    const [deletingProgressId, setDeletingProgressId] = React.useState<string | null>(null);

    const { toast } = useToast();

    React.useEffect(() => {
        const fetchTask = async () => {
            if (taskId) {
                setLoadingTask(true);
                const taskRef = doc(db, "tasks", taskId);
                const progressColRef = collection(taskRef, "dailyProgress");

                try {
                    const [taskSnap, progressSnap] = await Promise.all([
                        getDoc(taskRef),
                        getDocs(query(progressColRef, orderBy("date", "asc")))
                    ]);

                    if (taskSnap.exists()) {
                        const dailyProgress = progressSnap.docs.map(d => ({ id: d.id, ...d.data() } as DailyProgress));
                        setTask({ ...taskSnap.data(), id: taskSnap.id, dailyProgress } as Task);
                    }
                } catch (error) {
                    console.error("Error fetching task details:", error);
                    toast({ title: "Error", description: "No se pudieron cargar los detalles de la tarea.", variant: "destructive"});
                } finally {
                    setLoadingTask(false);
                }
            }
        };

        if (isOpen) {
            fetchTask();
        } else {
            setTask(null);
            setLoadingTask(true);
        }
    }, [isOpen, taskId, toast]);
    
    const handleEditProgress = (progressEntry: DailyProgress) => {
        setEditingProgress(progressEntry);
        setProgressDate(progressEntry.date.toDate());
        setCurrentPartialProgress(progressEntry.partialProgress || 0);
    }
    
    const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!taskId || !progressDate) return;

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
                    if(sameDateIndex > -1) {
                         // If an entry for the same date exists, update it.
                        updatedEntries = [...allProgressEntries];
                        updatedEntries[sameDateIndex] = {...updatedEntries[sameDateIndex], ...newEntryData};
                    } else {
                         // Otherwise, add a new one and re-sort.
                        updatedEntries = [...allProgressEntries, { ...newEntryData, id: 'new', progress: 0 }].sort((a,b) => a.date.toMillis() - b.date.toMillis());
                    }
                }

                let accumulatedProgress = 0;
                const finalEntriesToSave = updatedEntries.map(entry => {
                    accumulatedProgress += entry.partialProgress || 0;
                    if (accumulatedProgress > 100) accumulatedProgress = 100;
                    return { ...entry, progress: accumulatedProgress };
                });
                
                finalEntriesToSave.forEach(entry => {
                    const { id, ...dataToSave } = entry;
                    const docRef = id === 'new' ? doc(progressColRef) : doc(progressColRef, id);
                    transaction.set(docRef, dataToSave);
                });
            });

            toast({ title: "Éxito", description: "Avance guardado correctamente." });
            onSave();
            setEditingProgress(null);
            setProgressDate(new Date());
            setCurrentPartialProgress('');


        } catch (error: any) {
            console.error("Error saving daily progress:", error);
            toast({ title: "Error", description: `Hubo un error al guardar el avance: ${error.message}`, variant: "destructive" });
        }
    };
    
    const confirmDeleteProgress = async () => {
      if (!deletingProgressId || !taskId) return;
      try {
          await deleteDoc(doc(db, "tasks", taskId, "dailyProgress", deletingProgressId));
          toast({ title: "Éxito", description: "El registro de avance ha sido eliminado."});
          onSave(); // This will trigger a re-fetch in the parent
      } catch (error) {
          console.error("Error deleting progress entry:", error);
          toast({ title: "Error", description: "No se pudo eliminar el registro de avance.", variant: "destructive" });
      } finally {
          setDeletingProgressId(null);
      }
  }


    if (loadingTask) {
        return (
            <Dialog open={isOpen} onOpenChange={onOpenChange}>
                 <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Cargando...</DialogTitle>
                         <DialogDescription>
                            Cargando detalles de la tarea y su historial de avance.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex justify-center items-center h-48">
                        <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                </DialogContent>
            </Dialog>
        )
    }

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>
                        {editingProgress ? "Editar" : "Registrar"} Avance Diario
                    </DialogTitle>
                    <DialogDescription>
                        Tarea: <span className="font-semibold">{task?.name}</span>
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
                                    {task?.dailyProgress?.map(p => (
                                        <TableRow key={p.id}>
                                            <TableCell>{format(p.date.toDate(), 'dd-MM-yyyy', { locale: es })}</TableCell>
                                            <TableCell>{p.partialProgress || 0}%</TableCell>
                                            <TableCell className="font-bold">{p.progress}%</TableCell>
                                            <TableCell className="text-right">
                                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEditProgress(p)}>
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
                    <form onSubmit={handleFormSubmit} key={editingProgress?.id || 'new'}>
                        <div className="grid gap-4 py-4">
                            <div className="space-y-2">
                                <Label htmlFor="date">
                                    Fecha del Avance
                                </Label>
                                <DatePicker
                                    name="date"
                                    selected={progressDate}
                                    onSelect={setProgressDate}
                                    className="w-full"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="progress">
                                    % Avance Parcial del Día
                                </Label>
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
                                <Label htmlFor="notes">
                                    Notas (Opcional)
                                </Label>
                                <Textarea
                                    id="notes"
                                    name="notes"
                                    defaultValue={editingProgress?.notes ?? ''}
                                    placeholder="Ej: Se completó el hormigonado de la viga V-101..."
                                />
                            </div>
                        </div>
                        <DialogFooter className="mt-4">
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                            <Button type="submit" disabled={!progressDate}>Guardar Avance</Button>
                        </DialogFooter>
                    </form>
                </div>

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

            </DialogContent>
        </Dialog>
    )
}
