"use client"

import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts"
import * as React from 'react';
import { collection, getDocs, query, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { differenceInDays, addDays, format } from "date-fns";
import { es } from "date-fns/locale";

type Task = {
    id: string;
    name: string;
    start: Timestamp;
    end: Timestamp;
    progress: number;
    cost: number;
};

type ChartDataPoint = {
    date: Date;
    planificado: number;
    real: number;
};

const aggregateDataForChart = (tasks: Task[]): ChartDataPoint[] => {
    if (tasks.length === 0) return [];

    const allDates = tasks.flatMap(t => [t.start.toDate(), t.end.toDate()]);
    const minDate = new Date(Math.min(...allDates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...allDates.map(d => d.getTime())));
    
    let currentDate = minDate;
    const data: ChartDataPoint[] = [];

    const totalCost = tasks.reduce((sum, task) => sum + task.cost, 0);
    if (totalCost === 0) return [];


    while (currentDate <= maxDate) {
        let cumulativePlannedValue = 0;
        let cumulativeRealValue = 0;

        tasks.forEach(task => {
            const startDate = task.start.toDate();
            const endDate = task.end.toDate();
            const duration = differenceInDays(endDate, startDate) + 1;

            if (duration > 0) {
                // Planned value calculation
                if (currentDate >= startDate) {
                    const daysIntoTask = differenceInDays(currentDate, startDate) + 1;
                    const plannedPercentage = Math.min(1, daysIntoTask / duration);
                    cumulativePlannedValue += task.cost * plannedPercentage;
                }

                // Real value calculation
                if (currentDate >= startDate) {
                    const realPercentage = task.progress / 100;
                    cumulativeRealValue += task.cost * realPercentage;
                }
            }
        });
        
        data.push({
            date: new Date(currentDate),
            planificado: (cumulativePlannedValue / totalCost) * 100,
            real: (cumulativeRealValue / totalCost) * 100
        });

        currentDate = addDays(currentDate, 7); // Aggregate by week
    }

    return data;
}

export function OverviewChart() {
    const [chartData, setChartData] = React.useState<ChartDataPoint[]>([]);

    React.useEffect(() => {
        const fetchTasksAndBuildChart = async () => {
            const tasksCol = collection(db, "tasks");
            const taskSnapshot = await getDocs(query(tasksCol));
            const tasksList = taskSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as Task[];

            const aggregatedData = aggregateDataForChart(tasksList);
            setChartData(aggregatedData);
        };

        fetchTasksAndBuildChart();
    }, []);

    if (chartData.length === 0) {
        return (
            <div className="flex items-center justify-center h-[350px]">
                <p className="text-muted-foreground">No hay datos de programación para mostrar el gráfico.</p>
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
          tickFormatter={(date) => format(date, "dd-MMM", { locale: es })}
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

    