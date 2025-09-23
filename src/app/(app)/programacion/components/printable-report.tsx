

"use client";

import * as React from "react";
import { format, eachDayOfInterval, differenceInDays, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { Icons } from "@/components/icons";
import { ProgressChart } from "@/components/shared/progress-chart";
import { GanttTable } from "./gantt-table";
import { GanttTimeline } from "./gantt-timeline";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Obra, Task } from "../page";

type ChartDataPoint = {
  date: string;
  projected: number | null;
  real: number | null;
};

interface PrintableReportProps {
  obra: Obra | null;
  tasks: Task[];
  onRendered?: () => void;
}

export const PrintableReport = React.forwardRef<HTMLDivElement, PrintableReportProps>(({ obra, tasks, onRendered }, ref) => {
    const [chartData, setChartData] = React.useState<ChartDataPoint[]>([]);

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
    
        return {
          date: dateString,
          projected: projectedProgress > 100 ? 100 : projectedProgress,
          real: realProgress > 0 ? (realProgress > 100 ? 100 : realProgress) : null,
        };
      });
    
      setChartData(data);
    }, []);

    React.useEffect(() => {
      generateChartData(obra, tasks);
    }, [obra, tasks, generateChartData]);
    
    React.useEffect(() => {
        if(onRendered) {
            // A short delay to ensure all content, especially charts, are rendered
            const timer = setTimeout(() => {
                onRendered();
            }, 500); 
            return () => clearTimeout(timer);
        }
    }, [onRendered, chartData]);

    if (!obra) {
      return null;
    }

    return (
      <div ref={ref} className="p-8 bg-white">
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
