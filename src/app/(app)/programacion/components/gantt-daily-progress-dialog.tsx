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
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Edit, Trash2 } from 'lucide-react';

interface GanttDailyProgressDialogProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    task: Task | null;
    editingProgress: DailyProgress | null;
    onFormSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
    onEditProgress: (task: Task, progress: DailyProgress) => void;
    onDeleteProgress: (taskId: string, progressId: string) => void;
    progressDate: Date | undefined;
    setProgressDate: (date: Date | undefined) => void;
}

export function GanttDailyProgressDialog({ 
    isOpen, 
    onOpenChange, 
    task,
    editingProgress,
    onFormSubmit,
    onEditProgress,
    onDeleteProgress,
    progressDate,
    setProgressDate,
}: GanttDailyProgressDialogProps) {
    const [currentPartialProgress, setCurrentPartialProgress] = React.useState<number | string>('');

    React.useEffect(() => {
        if(isOpen) {
             if (editingProgress) {
                setProgressDate(editingProgress.date.toDate());
                setCurrentPartialProgress(editingProgress.partialProgress || 0);
            } else {
                setProgressDate(new Date());
                setCurrentPartialProgress('');
            }
        }
    }, [isOpen, editingProgress, setProgressDate]);
    
    const sortedDailyProgress = React.useMemo(() => {
        return task?.dailyProgress?.slice().sort((a, b) => a.date.toMillis() - b.date.toMillis());
    }, [task?.dailyProgress]);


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
                                    {sortedDailyProgress && sortedDailyProgress.map(p => (
                                        <TableRow key={p.id}>
                                            <TableCell>{format(p.date.toDate(), 'dd-MM-yyyy', { locale: es })}</TableCell>
                                            <TableCell>{p.partialProgress || 0}%</TableCell>
                                            <TableCell className="font-bold">{p.progress}%</TableCell>
                                            <TableCell className="text-right">
                                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => task && onEditProgress(task, p)}>
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => task && onDeleteProgress(task.id, p.id)}>
                                                    <Trash2 className="h-4 w-4 text-destructive" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    </div>
                    <form onSubmit={onFormSubmit} key={editingProgress?.id || 'new'}>
                        <div className="grid gap-4 py-4">
                            <div className="space-y-2">
                                <Label htmlFor="date">
                                    Fecha del Avance
                                </Label>
                                <DatePicker
                                    name="date"
                                    defaultDate={progressDate}
                                    onSelect={setProgressDate}
                                    className="w-full"
                                    disabled={{ after: new Date() }}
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
            </DialogContent>
        </Dialog>
    )
}
