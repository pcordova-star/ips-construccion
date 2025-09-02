"use client";

import * as React from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { Task } from '../lib/types';
import { statusConfig } from '../lib/types';

interface GanttTableProps {
    tasks: Task[];
    onEditTask: (task: Task) => void;
}

export function GanttTable({ tasks, onEditTask }: GanttTableProps) {
    return (
        <Table className="min-w-full">
            <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="sticky left-0 bg-muted/50 w-[250px]">Partida</TableHead>
                    <TableHead>Inicio</TableHead>
                    <TableHead>Fin</TableHead>
                    <TableHead>Av. Físico</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Costo</TableHead>
                    <TableHead className="text-right">Editar</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {tasks.map((task) => (
                    <TableRow key={task.id} className="hover:bg-muted/30">
                        <TableCell className="font-medium sticky left-0 bg-background w-[250px]">{task.name}</TableCell>
                        <TableCell>{format(task.start.toDate(), "dd-MMM-yy", { locale: es })}</TableCell>
                        <TableCell>{format(task.end.toDate(), "dd-MMM-yy", { locale: es })}</TableCell>
                        <TableCell>{task.progress}%</TableCell>
                        <TableCell>
                            <Badge variant={statusConfig[task.status].badgeVariant}>{statusConfig[task.status].label}</Badge>
                        </TableCell>
                        <TableCell>${task.cost.toLocaleString('es-CL')}</TableCell>
                        <TableCell className="text-right">
                            <Button variant="ghost" size="icon" onClick={() => onEditTask(task)}>
                                <Edit className="h-4 w-4" />
                            </Button>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
