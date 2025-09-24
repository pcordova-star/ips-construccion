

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
}

export const PrintableReport = React.forwardRef<HTMLDivElement, PrintableReportProps>(({ obra, tasks }, ref) => {
    const [chartData, setChartData] = React.useState<ChartDataPoint[]>([]);
    const [summary, setSummary] = React.useState({
      projectedToday: 0,
      realToday: 0,
      totalProgress: 0,
      daysRemaining: 0,
    });


    const generateChartData = React.useCallback((currentObra: Obra | null, allTasks: Task[]) => {
      if (!currentObra || !currentObra.startDate || !currentObra.endDate || allTasks.length === 0) {
        setChartData([]);
        return;
      }
    
      const totalProjectCost = allTasks.reduce((sum, task) => sum + task.cost, 0);
      if (totalProjectCost === 0) {
          setChartData([]);
          return;
      }
    
      const projectInterval = eachDayOfInterval({
        start: startOfDay(currentObra.startDate.toDate()),
        end: startOfDay(currentObra.endDate.toDate()),
      });
      
      let projectedToday = 0;
      let realToday = 0;
    
      const data = projectInterval.map(date => {
        const dateString = format(date, "yyyy-MM-dd");
    
        let cumulativeProjectedValue = 0;
        allTasks.forEach(task => {
          const taskStart = startOfDay(task.start.toDate());
          const taskEnd = startOfDay(task.end.toDate());
          let taskPlannedProgress = 0;
          if (date >= taskStart) {
            const duration = differenceInDays(taskEnd, taskStart) + 1;
            if (date >= taskEnd) {
              taskPlannedProgress = 100;
            } else if (duration > 0) {
              const daysPassed = differenceInDays(date, taskStart) + 1;
              taskPlannedProgress = (daysPassed / duration) * 100;
            }
          }
          if(taskPlannedProgress < 0) taskPlannedProgress = 0;
          if(taskPlannedProgress > 100) taskPlannedProgress = 100;
          cumulativeProjectedValue += task.cost * (taskPlannedProgress / 100);
        });
        const projectedProgress = (cumulativeProjectedValue / totalProjectCost) * 100;
    
        let cumulativeRealValue = 0;
        allTasks.forEach(task => {
          let taskRealProgress = 0;
          if (task.dailyProgress && task.dailyProgress.length > 0) {
            const relevantProgressEntry = task.dailyProgress
              .filter(p => startOfDay(p.date.toDate()) <= date)
              .sort((a,b) => b.date.toMillis() - a.date.toMillis())[0];
            if(relevantProgressEntry) {
              taskRealProgress = relevantProgressEntry.progress;
            }
          }
          cumulativeRealValue += task.cost * (taskRealProgress / 100);
        });
        const realProgress = (cumulativeRealValue / totalProjectCost) * 100;

        if (isToday(date)) {
            projectedToday = projectedProgress;
            realToday = realProgress;
        }
    
        return {
          date: dateString,
          projected: projectedProgress > 100 ? 100 : projectedProgress,
          real: realProgress > 0 ? (realProgress > 100 ? 100 : realProgress) : null,
        };
      });
      
      const weightedProgress = allTasks.reduce((sum, task) => sum + (task.cost * (task.progress / 100)), 0);
      const totalProgress = totalProjectCost > 0 ? (weightedProgress / totalProjectCost) * 100 : 0;
      const daysRemaining = currentObra.endDate ? differenceInDays(currentObra.endDate.toDate(), new Date()) : 0;

      setSummary({
          projectedToday,
          realToday,
          totalProgress,
          daysRemaining: Math.max(0, daysRemaining)
      });
    
      setChartData(data);
    }, []);

    React.useEffect(() => {
      generateChartData(obra, tasks);
    }, [obra, tasks, generateChartData]);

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
                        <CardTitle className="text-sm font-medium">Av. Proyectado a la Fecha</CardTitle>
                        <CalendarDays className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.projectedToday.toFixed(2)}%</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Av. Real a la Fecha</CardTitle>
                        <CheckCircle className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.realToday.toFixed(2)}%</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Progreso General</CardTitle>
                        <Target className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.totalProgress.toFixed(2)}%</div>
                    </CardContent>
                </Card>
                 <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Días Restantes</CardTitle>
                        <Hourglass className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.daysRemaining}</div>
                    </CardContent>
                </Card>
           </div>
           
          <Card>
            <CardHeader>
              <CardTitle>Curva S de Avance</CardTitle>
              <CardDescription>Comparación del avance físico programado versus el avance real ejecutado.</CardDescription>
            </CardHeader>
            <CardContent>
              <ProgressChart data={chartData} />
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
