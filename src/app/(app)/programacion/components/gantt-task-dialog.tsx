
"use client";

import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Task } from '../lib/types';
import { DatePicker } from '@/components/shared/date-picker';
import { ScrollArea } from '@/components/ui/scroll-area';


interface GanttTaskDialogProps {
    children: React.ReactNode;
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    editingTask: Task | null;
    onFormSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
    setEditingTask: (task: Task | null) => void;
    startDate: Date | undefined;
    endDate: Date | undefined;
    setStartDate: (date: Date | undefined) => void;
    setEndDate: (date: Date | undefined) => void;
    obraStartDate?: Date;
    obraEndDate?: Date;
}

export function GanttTaskDialog({ 
    children, 
    isOpen, 
    onOpenChange, 
    editingTask, 
    onFormSubmit, 
    setEditingTask,
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    obraStartDate,
    obraEndDate
}: GanttTaskDialogProps) {

    const handleOpenChange = (open: boolean) => {
        onOpenChange(open);
        if (!open) {
            setEditingTask(null);
        }
    }
    
    const formKey = React.useMemo(() => editingTask?.id || 'new-task', [editingTask]);

    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                {children}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>
                        {editingTask ? "Editar Tarea" : "Agregar Nueva Tarea"}
                    </DialogTitle>
                    <DialogDescription>
                        {editingTask
                            ? "Modifica los detalles de la tarea."
                            : "Completa los detalles de la nueva tarea para agregarla al cronograma."}
                    </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[70vh] p-1">
                <form key={formKey} onSubmit={onFormSubmit} className="p-4">
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="name" className="text-right">
                                Nombre
                            </Label>
                            <Input
                                id="name"
                                name="name"
                                className="col-span-3"
                                required
                                defaultValue={editingTask?.name}
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="start" className="text-right">
                                Inicio
                            </Label>
                            <DatePicker
                                name="start"
                                defaultDate={editingTask?.start.toDate()}
                                onSelect={setStartDate}
                                className="col-span-3"
                                disabled={{ before: obraStartDate, after: obraEndDate }}
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="end" className="text-right">
                                Fin
                            </Label>
                            <DatePicker
                                name="end"
                                defaultDate={editingTask?.end.toDate()}
                                onSelect={setEndDate}
                                className="col-span-3"
                                disabled={{ before: obraStartDate, after: obraEndDate }}
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="progress" className="text-right">
                                Avance Físico (%)
                            </Label>
                            <Input
                                id="progress"
                                name="progress"
                                type="number"
                                min="0"
                                max="100"
                                defaultValue={editingTask?.progress || 0}
                                className="col-span-3"
                                required
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="cost" className="text-right">
                                Costo (CLP)
                            </Label>
                            <Input
                                id="cost"
                                name="cost"
                                type="number"
                                min="0"
                                defaultValue={editingTask?.cost || 0}
                                className="col-span-3"
                                required
                            />
                        </div>
                    </div>
                    <DialogFooter className="mt-4">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                        <Button type="submit" disabled={!startDate || !endDate}>Guardar Tarea</Button>
                    </DialogFooter>
                </form>
                </ScrollArea>
            </DialogContent>
        </Dialog>
    )
}
