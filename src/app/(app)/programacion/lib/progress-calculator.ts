
"use client";

import {
  eachDayOfInterval,
  differenceInDays,
  startOfDay,
  isToday,
} from "date-fns";
import { es } from "date-fns/locale";
import type { Task, DailyProgress } from "./types";

export type ProjectPlannedPoint = { date: Date; planned: number };
export type ProjectActualPoint = { date: Date; actual: number };
export type SeriesPoint = {
  date: Date;
  projected?: number;
  real?: number;
};

// --- Date Utils ---
const TZ = "America/Santiago";

export function atLocalMidnight(d: Date | string): Date {
  if (!d || (typeof d === 'string' && !d.trim())) return new Date('invalid');
  const base = typeof d === "string" ? new Date(d) : new Date(d);
  if (isNaN(base.getTime())) return new Date('invalid');
  // Normaliza a las 00:00 local (evita desfases por TZ)
  return new Date(base.getFullYear(), base.getMonth(), base.getDate());
}

function maxDate(a: Date, b: Date): Date {
  return new Date(Math.max(atLocalMidnight(a).getTime(), atLocalMidnight(b).getTime()));
}

export function fmtDay(d: Date): string {
    if (!d || isNaN(d.getTime())) {
      return "-";
    }
    return new Intl.DateTimeFormat("es-CL", { timeZone: TZ, day: "2-digit", month: "2-digit" }).format(d);
}

// --- Series Calculation ---

export function buildPlannedSeriesFromTasks(
  tasks: Task[],
  projectStart: Date,
  projectEnd: Date
): ProjectPlannedPoint[] {
  if (!tasks || tasks.length === 0) return [];
  const totalProjectCost = tasks.reduce((sum, task) => sum + task.cost, 0);
  if (totalProjectCost === 0) return [];

  const interval = eachDayOfInterval({ start: projectStart, end: projectEnd });

  return interval.map((date) => {
    let cumulativeProjectedValue = 0;
    tasks.forEach((task) => {
      const taskStart = atLocalMidnight(task.start.toDate());
      const taskEnd = atLocalMidnight(task.end.toDate());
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
    return {
      date,
      planned: projectedProgress > 100 ? 100 : projectedProgress,
    };
  });
}

export function buildActualSeriesFromTasks(
  tasks: Task[],
  projectStart: Date,
): ProjectActualPoint[] {
  if (!tasks || tasks.length === 0) return [];
  const totalProjectCost = tasks.reduce((sum, task) => sum + task.cost, 0);
  if (totalProjectCost === 0) return [];
  
  // 1. Agrupar todos los avances por fecha
  const progressByDate = new Map<number, { taskCosts: Map<string, number> }>();
  tasks.forEach(task => {
      task.dailyProgress?.forEach(dp => {
          const dateKey = atLocalMidnight(dp.date.toDate()).getTime();
          if (!progressByDate.has(dateKey)) {
              progressByDate.set(dateKey, { taskCosts: new Map() });
          }
          // Para cada día, guardamos el avance de CADA tarea en ese día
          progressByDate.get(dateKey)!.taskCosts.set(task.id, dp.progress);
      });
  });
  
  // 2. Ordenar las fechas con avances
  const sortedDates = Array.from(progressByDate.keys()).sort((a, b) => a - b);
  
  const out: ProjectActualPoint[] = [{ date: projectStart, actual: 0 }];
  
  const lastKnownTaskProgress = new Map<string, number>();

  // 3. Iterar sobre las fechas ordenadas para calcular el progreso acumulado del proyecto
  for (const dateKey of sortedDates) {
      const progressEntry = progressByDate.get(dateKey)!;
      
      // Actualizar el último progreso conocido para las tareas que cambiaron ese día
      progressEntry.taskCosts.forEach((progress, taskId) => {
          lastKnownTaskProgress.set(taskId, progress);
      });
      
      let cumulativeRealValue = 0;
      tasks.forEach(task => {
          const taskProgress = lastKnownTaskProgress.get(task.id) || 0;
          cumulativeRealValue += task.cost * (taskProgress / 100);
      });

      const realProgress = (cumulativeRealValue / totalProjectCost) * 100;
      
      out.push({
          date: new Date(dateKey),
          actual: realProgress > 100 ? 100 : realProgress,
      });
  }

  return out;
}


// --- Chart Window and Merging ---

export function computeChartWindow(params: {
  plannedStart: Date;
  plannedEnd: Date;
  actualSeries: ProjectActualPoint[];
  totalProgress: number; // Pass the final calculated progress
}) {
  const { plannedStart, plannedEnd, actualSeries, totalProgress } = params;
  const today = atLocalMidnight(new Date());

  if (totalProgress >= 99.9) {
    const completionEntry = actualSeries.find(p => p.actual >= 99.9);
    if (completionEntry) {
      return {
        xStart: plannedStart,
        xEnd: atLocalMidnight(completionEntry.date),
        showToday: false,
      };
    }
  }
  
  // Project is ongoing. Extend chart to today or planned end, whichever is later.
  const end = maxDate(plannedEnd, today);
  return {
    xStart: plannedStart,
    xEnd: end,
    showToday: isToday(end) || end > today,
  };
}


export function clampSeriesToWindow<T extends { date: Date }>(series: T[], xEnd: Date): T[] {
  const endTs = atLocalMidnight(xEnd).getTime();
  return series.filter(p => atLocalMidnight(p.date).getTime() <= endTs);
}

export function mergeSeries(planned: ProjectPlannedPoint[], actual: ProjectActualPoint[]): SeriesPoint[] {
    const map = new Map<number, SeriesPoint>();
    for (const p of planned) {
        const k = atLocalMidnight(p.date).getTime();
        const prev = map.get(k) || { date: atLocalMidnight(p.date) };
        map.set(k, { ...prev, projected: p.planned });
    }
    for (const a of actual) {
        const k = atLocalMidnight(a.date).getTime();
        const prev = map.get(k) || { date: atLocalMidnight(a.date) };
        map.set(k, { ...prev, real: a.actual });
    }
    return Array.from(map.values()).sort((x, y) => x.date.getTime() - y.date.getTime());
}
