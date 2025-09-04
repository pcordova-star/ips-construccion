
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
import type { Task } from '../lib/types';
import { DatePicker } from '@/components/shared/date-picker';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';

interface GanttDailyProgressDialogProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    task: Task | null;
    onFormSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
    progressDate: Date | undefined;
    setProgressDate: (date: Date | undefined) => void;
}

export function GanttDailyProgressDialog({ 
    isOpen, 
    onOpenChange, 
    task, 
    onFormSubmit,
    progressDate,
    setProgressDate
}: GanttDailyProgressDialogProps) {

    const formKey = React.useMemo(() => task?.id || 'new-progress', [task]);

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>
                        Registrar Avance Diario
                    </DialogTitle>
                    <DialogDescription>
                        Tarea: <span className="font-semibold">{task?.name}</span>
                    </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[70vh] p-1">
                <form key={formKey} onSubmit={onFormSubmit} className="p-4">
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="date">
                                Fecha del Avance
                            </Label>
                            <DatePicker
                                name="date"
                                defaultDate={new Date()}
                                onSelect={setProgressDate}
                                className="w-full"
                                disabled={{ after: new Date() }}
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
                                defaultValue={task?.progress || 0}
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
                                placeholder="Ej: Se completó el hormigonado de la viga V-101..."
                            />
                        </div>
                    </div>
                    <DialogFooter className="mt-4">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                        <Button type="submit" disabled={!progressDate}>Guardar Avance</Button>
                    </DialogFooter>
                </form>
                </ScrollArea>
            </DialogContent>
        </Dialog>
    )
}
