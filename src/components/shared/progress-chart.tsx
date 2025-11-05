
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
import { format, startOfDay, isToday } from "date-fns";
import { es } from "date-fns/locale";
import type { Task } from "@/app/(app)/programacion/lib/types";
import { 
    buildActualSeriesFromTasks,
    buildPlannedSeriesFromTasks,
    computeChartWindow,
    clampSeriesToWindow,
    mergeSeries,
    atLocalMidnight,
    fmtDay,
} from "@/app/(app)/programacion/lib/progress-calculator";

interface ProgressChartProps {
  plannedStart: Date;
  plannedEnd: Date;
  tasks: Task[];
  totalProgress: number;
}

export function ProgressChart({ plannedStart, plannedEnd, tasks, totalProgress }: ProgressChartProps) {
  const pStart = atLocalMidnight(plannedStart);
  const pEnd = atLocalMidnight(plannedEnd);

  const planned = React.useMemo(() => buildPlannedSeriesFromTasks(tasks, pStart, pEnd), [tasks, pStart, pEnd]);
  const actual = React.useMemo(() => buildActualSeriesFromTasks(tasks, pStart), [tasks, pStart]);

  const windowCfg = React.useMemo(() => computeChartWindow({
    plannedStart: pStart,
    plannedEnd: pEnd,
    actualSeries: actual,
    totalProgress: totalProgress
  }), [pStart, pEnd, actual, totalProgress]);

  const plannedClamped = React.useMemo(() => clampSeriesToWindow(planned, windowCfg.xEnd), [planned, windowCfg.xEnd]);
  const actualClamped = React.useMemo(() => clampSeriesToWindow(actual, windowCfg.xEnd), [actual, windowCfg.xEnd]);
  const data = React.useMemo(() => mergeSeries(plannedClamped, actualClamped), [plannedClamped, actualClamped]);
  
  const today = atLocalMidnight(new Date());

  const xDomain: [number, number] = [
    windowCfg.xStart.getTime(),
    windowCfg.xEnd.getTime(),
  ];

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
                    type="number"
                    scale="time"
                    domain={xDomain}
                    tickFormatter={(tick) => fmtDay(new Date(tick))}
                    interval="preserveStartEnd"
                    minTickGap={30}
                />
                <YAxis
                    tickFormatter={(tick) => `${tick}%`}
                    domain={[0, 100]}
                />
                <Tooltip
                    labelFormatter={(label) => format(new Date(label), "PPP", { locale: es })}
                    formatter={(value: number, name: string) => {
                        const label = name === "projected" ? "Programado" : "Real";
                        return [`${value.toFixed(2)}%`, label];
                    }}
                />
                <Legend formatter={(value) => value === 'projected' ? 'Programado' : 'Real'} />
                <Line
                    type="monotone"
                    dataKey="projected"
                    name="projected"
                    stroke="#8884d8"
                    dot={false}
                    strokeWidth={2}
                />
                <Line
                    type="monotone"
                    dataKey="real"
                    name="real"
                    stroke="#ff7300"
                    dot={false}
                    strokeWidth={2}
                    connectNulls={true} // Esto une los puntos con datos, saltando los días sin datos.
                />
                {windowCfg.showToday && (
                   <ReferenceLine x={today.getTime()} stroke="red" label={{ value: "Hoy", position: 'insideTopRight' }} />
                )}
            </LineChart>
        </ResponsiveContainer>
    </div>
  );
}
