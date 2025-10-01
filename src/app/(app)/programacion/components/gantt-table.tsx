
"use client";

import * as React from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, MoreVertical, Trash2, CalendarPlus } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { Task } from '../lib/types';
import { statusConfig } from '../lib/types';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';

interface GanttTableProps {
    tasks: Task[];
    onEditTask: (task: Task) => void;
    onDeleteTask: (taskId: string) => void;
    onLogProgress: (task: Task) => void;
}

export function GanttTable({ tasks, onEditTask, onDeleteTask, onLogProgress }: GanttTableProps) {
    return (
        <div className="flex justify-start">
        <div className="border rounded-lg overflow-x-auto">
        <Table>
            <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="px-2 py-3">Item</TableHead>
                    <TableHead className="px-2 py-3">Partida</TableHead>
                    <TableHead className="px-2 py-3">Inicio</TableHead>
                    <TableHead className="px-2 py-3">Fin</TableHead>
                    <TableHead className="px-2 py-3">Cantidad</TableHead>
                    <TableHead className="px-2 py-3">Unidad</TableHead>
                    <TableHead className="px-2 py-3">Av. Físico</TableHead>
                    <TableHead className="px-2 py-3">Estado</TableHead>
                    <TableHead className="px-2 py-3">Costo</TableHead>
                    <TableHead className="text-right px-2 py-3">Acciones</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {tasks.map((task) => (
                    <TableRow key={task.id} className="hover:bg-muted/30">
                        <TableCell className="font-mono text-xs px-2 py-2">{task.itemNumber}</TableCell>
                        <TableCell className="font-medium px-2 py-2 max-w-xs whitespace-normal">
                            <div className="flex items-center gap-2">
                                <span>{task.name}</span>
                                {task.isAdditional && <Badge variant="outline">Adicional</Badge>}
                            </div>
                        </TableCell>
                        <TableCell className="px-2 py-2">{format(task.start.toDate(), "dd-MMM-yy", { locale: es })}</TableCell>
                        <TableCell className="px-2 py-2">{format(task.end.toDate(), "dd-MMM-yy", { locale: es })}</TableCell>
                        <TableCell className="px-2 py-2">{task.quantity}</TableCell>
                        <TableCell className="px-2 py-2">{task.unit}</TableCell>
                        <TableCell className="px-2 py-2">{task.progress}%</TableCell>
                        <TableCell className="px-2 py-2">
                            <Badge variant={statusConfig[task.status].badgeVariant}>{statusConfig[task.status].label}</Badge>
                        </TableCell>
                        <TableCell className="px-2 py-2">${task.cost.toLocaleString('es-CL')}</TableCell>
                        <TableCell className="text-right px-2 py-2">
                           <DropdownMenu>
                               <DropdownMenuTrigger asChild>
                                   <Button variant="ghost" size="icon" className="h-8 w-8">
                                       <MoreVertical className="h-4 w-4"/>
                                       <span className="sr-only">Abrir menú</span>
                                   </Button>
                               </DropdownMenuTrigger>
                               <DropdownMenuContent align="end">
                                   <DropdownMenuItem onSelect={() => onLogProgress(task)}>
                                       <CalendarPlus className="mr-2 h-4 w-4"/>
                                       Registrar Avance Diario
                                   </DropdownMenuItem>
                                   <DropdownMenuSeparator />
                                   <DropdownMenuItem onSelect={() => onEditTask(task)}>
                                       <Edit className="mr-2 h-4 w-4"/>
                                       Editar Tarea
                                   </DropdownMenuItem>
                                   <DropdownMenuItem onSelect={() => onDeleteTask(task.id)} className="text-destructive focus:text-destructive">
                                       <Trash2 className="mr-2 h-4 w-4"/>
                                       Eliminar Tarea
                                   </DropdownMenuItem>
                               </DropdownMenuContent>
                           </DropdownMenu>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
        </div>
        </div>
    );
}
