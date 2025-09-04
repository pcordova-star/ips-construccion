
"use client"

import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts"
import * as React from 'react';
import { differenceInDays, addDays, format, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import type { Task } from '../lib/types';


type ChartDataPoint = {
    date: Date;
    planificado: number;
    real: number;
};

const aggregateDataForChart = (tasks: Task[], obraStartDate?: Date, obraEndDate?: Date): ChartDataPoint[] => {
    if (!obraStartDate || !obraEndDate || tasks.length === 0) return [];

    const minDate = startOfDay(obraStartDate);
    const maxDate = startOfDay(obraEndDate);
    
    let currentDate = minDate;
    const data: ChartDataPoint[] = [];

    const totalProjectCost = tasks.reduce((sum, task) => sum + task.cost, 0);
    
    if (totalProjectCost <= 0) return [];

    while (currentDate <= maxDate) {
        let cumulativePlannedValue = 0;
        let cumulativeRealValue = 0;

        tasks.forEach(task => {
            const taskWeight = task.cost / totalProjectCost;
            const taskStart = startOfDay(task.start.toDate());
            const taskEnd = startOfDay(task.end.toDate());

            if (currentDate >= taskStart) {
                // Calculate Planned Progress for this task at currentDate
                const taskDuration = differenceInDays(taskEnd, taskStart) + 1;
                const daysIntoTask = differenceInDays(currentDate, taskStart) + 1;
                const plannedPercentage = taskDuration > 0 ? Math.min(100, (daysIntoTask / taskDuration) * 100) : (currentDate >= taskEnd ? 100 : 0);
                
                cumulativePlannedValue += plannedPercentage * taskWeight;
                
                // Calculate Real Progress for this task at currentDate
                cumulativeRealValue += task.progress * taskWeight;
            }
        });

        data.push({
            date: new Date(currentDate),
            planificado: cumulativePlannedValue,
            real: cumulativeRealValue
        });

        currentDate = addDays(currentDate, 1);
    }
    
    // Sample daily data to get weekly points for a cleaner chart, but always include the last day.
    const weeklyData = data.filter((_, index) => index % 7 === 0 || index === data.length - 1);
    if (data.length > 0 && !weeklyData.find(d => d.date.getTime() === data[data.length - 1].date.getTime())) {
        weeklyData.push(data[data.length-1]);
    }
    
    return weeklyData;
}

interface GanttOverviewChartProps {
    tasks: Task[];
    obraStartDate?: Date;
    obraEndDate?: Date;
}

export function GanttOverviewChart({ tasks, obraStartDate, obraEndDate }: GanttOverviewChartProps) {
    const chartData = React.useMemo(() => aggregateDataForChart(tasks, obraStartDate, obraEndDate), [tasks, obraStartDate, obraEndDate]);

    if (chartData.length === 0) {
        return (
            <div className="flex items-center justify-center h-[350px]">
                <p className="text-muted-foreground">No hay datos de costos o fechas para mostrar el gráfico.</p>
            </div>
        );
    }

  return (
    <ResponsiveContainer width="100%" height={350}>
      <LineChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis
          dataKey="date"
          stroke="hsl(var(--muted-foreground))"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(date) => format(new Date(date), "dd-MMM", { locale: es })}
        />
        <YAxis
          stroke="hsl(var(--muted-foreground))"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => `${Math.round(value)}%`}
          domain={[0, 100]}
        />
        <Tooltip
            contentStyle={{ 
                backgroundColor: 'hsl(var(--background))',
                borderColor: 'hsl(var(--border))',
                borderRadius: 'var(--radius)'
            }}
            cursor={{ stroke: 'hsl(var(--muted))' }}
            labelFormatter={(label) => format(new Date(label), "PPP", { locale: es })}
            formatter={(value: number, name: string) => [`${value.toFixed(2)}%`, name === 'planificado' ? 'Avance Planificado' : 'Avance Real']}
        />
        <Legend wrapperStyle={{fontSize: "14px"}} formatter={(value) => value === 'planificado' ? 'Avance Planificado' : 'Avance Real'}/>
        <Line type="monotone" dataKey="planificado" stroke="hsl(var(--primary))" strokeWidth={2} name="Avance Planificado" dot={false} activeDot={{ r: 6 }}/>
        <Line type="monotone" dataKey="real" stroke="hsl(var(--accent))" strokeWidth={2} name="Avance Real" dot={false} activeDot={{ r: 6 }}/>
      </LineChart>
    </ResponsiveContainer>
  )
}
