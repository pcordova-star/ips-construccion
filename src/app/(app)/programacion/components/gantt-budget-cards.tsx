
"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DollarSign, CheckCircle, CalendarDays, Hourglass } from 'lucide-react';
import type { Task } from '../lib/types';
import type { Obra } from '../page';
import { differenceInDays, format } from 'date-fns';
import { es } from 'date-fns/locale';

interface GanttBudgetCardsProps {
    tasks: Task[];
    obra: Obra | null;
}

export function GanttBudgetCards({ tasks, obra }: GanttBudgetCardsProps) {

    const spentBudget = React.useMemo(() => {
        return tasks.reduce(
            (sum, task) => sum + task.cost * (task.progress / 100),
            0
        );
    }, [tasks]);

    const projectDuration = React.useMemo(() => {
        if (!obra?.startDate || !obra?.endDate) return 0;
        return differenceInDays(obra.endDate.toDate(), obra.startDate.toDate()) + 1;
    }, [obra]);

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Presupuesto Total</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">
                        ${(obra?.amount || 0).toLocaleString("es-CL")}
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Monto bruto total de la obra.
                    </p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Costo Ejecutado</CardTitle>
                    <CheckCircle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">
                        ${spentBudget.toLocaleString("es-CL")}
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Suma del % de avance por costo de partida.
                    </p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Plazo del Proyecto</CardTitle>
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-lg font-bold">
                        {obra?.startDate ? format(obra.startDate.toDate(), "dd MMM yyyy", { locale: es }) : "N/A"}
                    </div>
                    <p className="text-xs text-muted-foreground">
                        hasta el {obra?.endDate ? format(obra.endDate.toDate(), "dd MMM yyyy", { locale: es }) : "N/A"}
                    </p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Duración Total</CardTitle>
                    <Hourglass className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">
                        {projectDuration} días
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Total de días corridos del proyecto.
                    </p>
                </CardContent>
            </Card>
        </div>
    )
}
