"use client";

import * as React from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { eachDayOfInterval, format, differenceInDays, isToday, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import type { Task } from "@/app/(app)/programacion/lib/types";

type ChartDataPoint = {
  date: string;
  projected: number | null;
  real: number | null;
};

interface ProgressChartProps {
  plannedStart: Date;
  plannedEnd: Date;
  tasks: Task[];
}

export function ProgressChart({ plannedStart, plannedEnd, tasks }: ProgressChartProps) {
  const [data, setData] = React.useState<ChartDataPoint[]>([]);

  React.useEffect(() => {
    if (!plannedStart || !plannedEnd || tasks.length === 0) {
      setData([]);
      return;
    }

    const totalProjectCost = tasks.reduce((sum, task) => sum + task.cost, 0);
    if (totalProjectCost === 0) return;

    const projectInterval = eachDayOfInterval({
      start: plannedStart,
      end: plannedEnd,
    });

    const chartData = projectInterval.map(date => {
      const dateString = format(date, "yyyy-MM-dd");

      // Calculate projected progress
      let cumulativeProjectedValue = 0;
      tasks.forEach(task => {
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
        cumulativeProjectedValue += task.cost * (taskPlannedProgress / 100);
      });
      const projectedProgress = (cumulativeProjectedValue / totalProjectCost) * 100;

      // Calculate real progress
      let cumulativeRealValue = 0;
      tasks.forEach(task => {
        let taskRealProgress = 0;
        if (task.dailyProgress && task.dailyProgress.length > 0) {
          const relevantProgressEntry = task.dailyProgress
            .filter(p => startOfDay(p.date.toDate()) <= date)
            .sort((a, b) => b.date.toMillis() - a.date.toMillis())[0];
          
          if (relevantProgressEntry) {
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

    setData(chartData);
  }, [plannedStart, plannedEnd, tasks]);
  
  const today = new Date();

  return (
    <div className="w-full h-80">
        <ResponsiveContainer width="100%" height="100%">
            <LineChart
                data={data}
                margin={{
                    top: 5,
                    right: 30,
                    left: 20,
                    bottom: 5,
                }}
            >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                    dataKey="date"
                    tickFormatter={(tick) => format(new Date(tick + 'T00:00:00'), "dd/MM")}
                    interval="preserveStartEnd"
                    minTickGap={30}
                />
                <YAxis
                    tickFormatter={(tick) => `${tick}%`}
                    domain={[0, 100]}
                />
                <Tooltip
                    labelFormatter={(label) => format(new Date(label + 'T00:00:00'), "PPP", { locale: es })}
                    formatter={(value: number, name: string) => [`${value.toFixed(2)}%`, name === "projected" ? "Programado" : "Real"]}
                />
                <Legend />
                <Line
                    type="monotone"
                    dataKey="projected"
                    stroke="#8884d8"
                    name="Programado"
                    dot={false}
                    strokeWidth={2}
                />
                <Line
                    type="monotone"
                    dataKey="real"
                    stroke="#ff7300"
                    name="Real"
                    dot={false}
                    strokeWidth={2}
                />
                {isToday(today) && plannedStart && plannedEnd && today >= plannedStart && today <= plannedEnd && (
                   <ReferenceLine x={format(today, 'yyyy-MM-dd')} stroke="red" label="Hoy" />
                )}
            </LineChart>
        </ResponsiveContainer>
    </div>
  );
}
