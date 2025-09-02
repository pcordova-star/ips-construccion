"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DollarSign, CheckCircle } from 'lucide-react';
import type { Task } from '../lib/types';

interface GanttBudgetCardsProps {
    tasks: Task[];
}

export function GanttBudgetCards({ tasks }: GanttBudgetCardsProps) {

    const { totalBudget, spentBudget } = React.useMemo(() => {
        const totalBudget = tasks.reduce((sum, task) => sum + task.cost, 0);
        const spentBudget = tasks.reduce(
            (sum, task) => sum + task.cost * (task.progress / 100),
            0
        );
        return { totalBudget, spentBudget };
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
                        ${totalBudget.toLocaleString("es-CL")}
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Suma de costos de todas las partidas.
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
