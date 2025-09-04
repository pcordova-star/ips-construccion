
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

    const totalCost = tasks.reduce((sum, task) => sum + task.cost, 0);
    const totalDuration = differenceInDays(maxDate, minDate) + 1;
    
    if(totalDuration <= 0) return [];

    let cumulativeRealValue = 0;

    while (currentDate <= maxDate) {
        // Planned value is based on time elapsed
        const daysPassed = differenceInDays(currentDate, minDate) + 1;
        const plannedPercentage = (daysPassed / totalDuration) * 100;
        
        // Real value (earned value) is based on task progress and cost
        if (totalCost > 0) {
             tasks.forEach(task => {
                const startDate = task.start.toDate();
                const endDate = task.end.toDate();
                const taskDuration = differenceInDays(endDate, startDate) + 1;

                 if (currentDate >= startDate && currentDate <= endDate) {
                    const dailyCost = task.cost / taskDuration;
                    cumulativeRealValue += dailyCost * (task.progress / 100);
                 }
            });
        }
        
        data.push({
            date: new Date(currentDate),
            planificado: Math.min(100, plannedPercentage),
            real: totalCost > 0 ? (cumulativeRealValue / totalCost) * 100 : 0
        });

        currentDate = addDays(currentDate, 1); // Aggregate by day for more precision
    }

    // Ensure the last point reaches 100% for planned, and shows final real progress
    if (data.length > 0 && data[data.length - 1].date < maxDate) {
        const finalRealProgress = totalCost > 0 ? (tasks.reduce((sum, task) => sum + task.cost * (task.progress / 100), 0) / totalCost) * 100 : 0;
         data.push({
            date: maxDate,
            planificado: 100,
            real: finalRealProgress
         });
    }

    // We can sample the daily data to get weekly points for cleaner chart
    const weeklyData = data.filter((_, index) => index % 7 === 0);
    if (weeklyData[weeklyData.length - 1]?.date !== maxDate) {
      weeklyData.push(data[data.length - 1]);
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
                <p className="text-muted-foreground">No hay datos suficientes para mostrar el gráfico.</p>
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
            formatter={(value: number) => [`${value.toFixed(2)}%`, '']}
        />
        <Legend wrapperStyle={{fontSize: "14px"}}/>
        <Line type="monotone" dataKey="planificado" stroke="hsl(var(--primary))" strokeWidth={2} name="Avance Planificado" dot={false} activeDot={{ r: 6 }}/>
        <Line type="monotone" dataKey="real" stroke="hsl(var(--accent))" strokeWidth={2} name="Avance Real" dot={false} activeDot={{ r: 6 }}/>
      </LineChart>
    </ResponsiveContainer>
  )
}
