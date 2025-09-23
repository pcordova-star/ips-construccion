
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
import { Edit } from 'lucide-react';

interface GanttDailyProgressDialogProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    task: Task | null;
    editingProgress: DailyProgress | null;
    onFormSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
    onEditProgress: (task: Task, progress: DailyProgress) => void;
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
    progressDate,
    setProgressDate,
}: GanttDailyProgressDialogProps) {
    
    const [progress, setProgress] = React.useState<number>(0);
    const [notes, setNotes] = React.useState<string>('');

    React.useEffect(() => {
        if(isOpen) {
             if (editingProgress) {
                setProgressDate(editingProgress.date.toDate());
                setProgress(editingProgress.progress);
                setNotes(editingProgress.notes || '');
            } else {
                setProgressDate(new Date());
                setProgress(task?.progress || 0);
                setNotes('');
            }
        }
    }, [isOpen, editingProgress, task, setProgressDate]);
    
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
                                        <TableHead>%</TableHead>
                                        <TableHead>Acción</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {sortedDailyProgress && sortedDailyProgress.map(p => (
                                        <TableRow key={p.id}>
                                            <TableCell>{format(p.date.toDate(), 'dd-MM-yyyy', { locale: es })}</TableCell>
                                            <TableCell>{p.progress}%</TableCell>
                                            <TableCell>
                                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => task && onEditProgress(task, p)}>
                                                    <Edit className="h-4 w-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    </div>
                    <form onSubmit={onFormSubmit}>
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
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="progress">
                                    % Avance Acumulado
                                </Label>
                                <Input
                                    id="progress"
                                    name="progress"
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={progress}
                                    onChange={(e) => setProgress(Number(e.target.value))}
                                    required
                                    placeholder="Ingrese el % total completado"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="notes">
                                    Notas (Opcional)
                                </Label>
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
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                            <Button type="submit" disabled={!progressDate}>Guardar Avance</Button>
                        </DialogFooter>
                    </form>
                </div>
            </DialogContent>
        </Dialog>
    )
}
