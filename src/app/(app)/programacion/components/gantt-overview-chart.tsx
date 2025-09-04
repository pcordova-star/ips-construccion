
"use client"

import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts"
import * as React from 'react';
import { differenceInDays, addDays, format, startOfDay, isBefore, isEqual, isAfter } from "date-fns";
import { es } from "date-fns/locale";
import type { Task, DailyProgress } from '../lib/types';


type ChartDataPoint = {
    date: Date;
    planificado: number;
    real: number;
};

const getRealProgressForDate = (dailyProgress: DailyProgress[] | undefined, date: Date): number => {
    if (!dailyProgress || dailyProgress.length === 0) return 0;

    const relevantProgress = dailyProgress.filter(p => {
        const progressDate = startOfDay(p.date.toDate());
        return !isAfter(progressDate, date);
    });

    if (relevantProgress.length === 0) return 0;
    
    // Sort to find the latest progress entry up to the given date
    relevantProgress.sort((a,b) => b.date.toMillis() - a.date.toMillis());

    return relevantProgress[0].progress;
};


const aggregateDataForChart = (tasks: Task[], obraStartDate?: Date, obraEndDate?: Date): ChartDataPoint[] => {
    if (!obraStartDate || !obraEndDate || tasks.length === 0) return [];

    const minDate = startOfDay(obraStartDate);
    const maxDate = startOfDay(obraEndDate);
    
    const totalProjectCost = tasks.reduce((sum, task) => sum + task.cost, 0);
    if (totalProjectCost <= 0) return [];

    const data: ChartDataPoint[] = [];
    let currentDate = minDate;
    
    while (currentDate <= maxDate) {
        let cumulativePlannedValue = 0;
        let cumulativeRealValue = 0;
        
        tasks.forEach(task => {
            const taskWeight = task.cost / totalProjectCost;
            const taskStart = startOfDay(task.start.toDate());
            const taskEnd = startOfDay(task.end.toDate());

            // --- Avance Planificado ---
            if (currentDate >= taskStart) {
                const taskDuration = differenceInDays(taskEnd, taskStart) + 1;
                let plannedPercentageForTask = 0;
                if (currentDate >= taskEnd) {
                    plannedPercentageForTask = 1; // 100%
                } else if (taskDuration > 0) {
                    const daysIntoTask = differenceInDays(currentDate, taskStart) + 1;
                    plannedPercentageForTask = daysIntoTask / taskDuration;
                }
                cumulativePlannedValue += plannedPercentageForTask * taskWeight;
            }

            // --- Avance Real ---
            if (currentDate >= taskStart) {
                 const realProgressOnDate = getRealProgressForDate(task.dailyProgress, currentDate);
                 cumulativeRealValue += (realProgressOnDate / 100) * taskWeight;
            }
        });
        
        data.push({
            date: new Date(currentDate),
            planificado: cumulativePlannedValue * 100,
            real: cumulativeRealValue * 100,
        });

        currentDate = addDays(currentDate, 1);
    }
    
    const weeklyData = data.filter((_, index) => index % 7 === 0 || index === data.length - 1);
    if (data.length > 0 && !weeklyData.find(d => isEqual(d.date, data[data.length - 1].date))) {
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
            formatter={(value: number, name: string) => {
                const label = name === 'planificado' ? 'Avance Planificado' : 'Avance Real';
                return [`${value.toFixed(2)}%`, label];
            }}
        />
        <Legend 
            wrapperStyle={{fontSize: "14px"}} 
            formatter={(value) => {
                if (value === 'planificado') return 'Avance Planificado';
                if (value === 'real') return 'Avance Real';
                return value;
            }}
        />
        <Line type="monotone" dataKey="planificado" stroke="hsl(var(--primary))" strokeWidth={2} name="Avance Planificado" dot={false} activeDot={{ r: 6 }}/>
        <Line type="monotone" dataKey="real" stroke="hsl(var(--accent))" strokeWidth={2} name="Avance Real" dot={false} activeDot={{ r: 6 }}/>
      </LineChart>
    </ResponsiveContainer>
  )
}
