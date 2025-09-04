
"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DollarSign, CheckCircle } from 'lucide-react';
import type { Task } from '../lib/types';

interface GanttBudgetCardsProps {
    tasks: Task[];
    obraAmount: number;
}

export function GanttBudgetCards({ tasks, obraAmount }: GanttBudgetCardsProps) {

    const spentBudget = React.useMemo(() => {
        return tasks.reduce(
            (sum, task) => sum + task.cost * (task.progress / 100),
            0
        );
    }, [tasks]);

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Presupuesto Total</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">
                        ${obraAmount.toLocaleString("es-CL")}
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
        </div>
    )
}
