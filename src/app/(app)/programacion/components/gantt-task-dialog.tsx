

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
import { Switch } from '@/components/ui/switch';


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
            <DialogContent className="sm:max-w-2xl">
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
                    <div className="grid gap-6 py-4">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="space-y-2 md:col-span-3">
                                <Label htmlFor="name">
                                    Nombre de la Partida
                                </Label>
                                <Input
                                    id="name"
                                    name="name"
                                    required
                                    defaultValue={editingTask?.name}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="itemNumber">
                                    Número de Item
                                </Label>
                                <Input
                                    id="itemNumber"
                                    name="itemNumber"
                                    defaultValue={editingTask?.itemNumber || ''}
                                    placeholder="Ej: 1.2.3"
                                />
                            </div>
                        </div>

                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="start">
                                    Fecha de Inicio
                                </Label>
                                <DatePicker
                                    name="start"
                                    selected={startDate}
                                    onSelect={setStartDate}
                                    className="w-full"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="end">
                                    Fecha de Fin
                                </Label>
                                <DatePicker
                                    name="end"
                                    selected={endDate}
                                    onSelect={setEndDate}
                                    className="w-full"
                                />
                            </div>
                         </div>
                       
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="quantity">
                                    Cantidad
                                </Label>
                                <Input
                                    id="quantity"
                                    name="quantity"
                                    type="number"
                                    min="0"
                                    defaultValue={editingTask?.quantity || 0}
                                    required
                                />
                            </div>
                             <div className="space-y-2">
                                <Label htmlFor="unit">
                                    Unidad
                                </Label>
                                <Input
                                    id="unit"
                                    name="unit"
                                    defaultValue={editingTask?.unit || ''}
                                    required
                                    placeholder="m2, m3, kg, un"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="cost">
                                    Costo Directo (CLP)
                                </Label>
                                <Input
                                    id="cost"
                                    name="cost"
                                    type="number"
                                    min="0"
                                    defaultValue={editingTask?.cost || 0}
                                    required
                                />
                            </div>
                        </div>

                        <div className="flex items-center space-x-2 border-t pt-4">
                            <Switch id="isAdditional" name="isAdditional" defaultChecked={editingTask?.isAdditional}/>
                            <Label htmlFor="isAdditional">Marcar como Obra Adicional</Label>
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
