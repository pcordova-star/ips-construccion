

"use client";

import * as React from "react";
import { format, eachDayOfInterval, differenceInDays, startOfDay, isToday } from "date-fns";
import { es } from "date-fns/locale";
import { Icons } from "@/components/icons";
import { ProgressChart } from "@/components/shared/progress-chart";
import { GanttTable } from "./gantt-table";
import { GanttTimeline } from "./gantt-timeline";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Obra, Task } from "../page";
import { DollarSign, CheckCircle, CalendarDays, Hourglass, Target } from 'lucide-react';


type ChartDataPoint = {
  date: string;
  projected: number | null;
  real: number | null;
};

interface PrintableReportProps {
  obra: Obra | null;
  tasks: Task[];
  totalProgress: number;
}

export const PrintableReport = React.forwardRef<HTMLDivElement, PrintableReportProps>(({ obra, tasks, totalProgress }, ref) => {

    const projectSummary = React.useMemo(() => {
        if (!obra || tasks.length === 0) {
            return {
                daysRemaining: 0,
                delayedTasks: 0,
            };
        }
        
        const daysRemaining = obra.endDate ? differenceInDays(obra.endDate.toDate(), new Date()) : 0;
        const delayedTasks = tasks.filter(t => t.status === 'delayed').length;
            
        return {
            daysRemaining: Math.max(0, daysRemaining),
            delayedTasks,
        };

    }, [obra, tasks]);

    if (!obra) {
      return null;
    }

    return (
      <div ref={ref} className="p-8 bg-white" style={{ width: '1280px' }}>
        <header className="flex items-center justify-between mb-8 border-b pb-4">
          <div className="flex items-center gap-4">
            <Icons.logo width={80} height={80} />
            <div>
              <h1 className="text-3xl font-bold font-headline text-primary">{obra.name}</h1>
              <p className="text-muted-foreground">Informe de Avance del Proyecto</p>
            </div>
          </div>
          <div className="text-right text-sm">
            <p className="font-bold">Constructora IPS</p>
            <p>Fecha del Informe: {format(new Date(), "PPP", { locale: es })}</p>
          </div>
        </header>

        <main className="space-y-8">
           <div className="grid grid-cols-4 gap-6">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Progreso General</CardTitle>
                        <Target className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{totalProgress.toFixed(2)}%</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Días Restantes</CardTitle>
                        <Hourglass className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{projectSummary.daysRemaining}</div>
                    </CardContent>
                </Card>
           </div>
           
          <Card>
            <CardHeader>
              <CardTitle>Curva S de Avance</CardTitle>
              <CardDescription>Comparación del avance físico programado versus el avance real ejecutado.</CardDescription>
            </CardHeader>
            <CardContent>
              {obra.startDate && obra.endDate && (
                 <ProgressChart
                    plannedStart={obra.startDate.toDate()}
                    plannedEnd={obra.endDate.toDate()}
                    tasks={tasks}
                    totalProgress={totalProgress}
                 />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Línea de Tiempo (Gantt)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto border rounded-lg">
                <GanttTimeline tasks={tasks} obraStartDate={obra.startDate} obraEndDate={obra.endDate} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Detalle de Partidas</CardTitle>
            </CardHeader>
            <CardContent>
              <GanttTable tasks={tasks} onEditTask={() => {}} onDeleteTask={() => {}} onLogProgress={() => {}} />
            </CardContent>
          </Card>
        </main>

        <footer className="mt-12 text-center text-xs text-gray-500">
          <p>Informe generado automáticamente por la Plataforma de Gestión de Construcción (PCG) de IPS.</p>
        </footer>
      </div>
    );
});

PrintableReport.displayName = "PrintableReport";
