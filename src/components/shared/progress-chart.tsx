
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

// ===================== Tipos base =====================
export type DailyProgress = {
  date: string | Date;       // fecha (día) del acumulado para la tarea (0..100)
  progress: number;          // % acumulado de ESA tarea a esa fecha (0..100)
};

export type Task = {
  id: string;
  cost: number;              // costo de la tarea (para ponderar)
  start: string | Date;      // Corregido desde `startDate` para coincidir con el uso real
  end: string | Date;        // Corregido desde `endDate` para coincidir con el uso real
  // Subcolección con el % acumulado de LA TAREA por fecha
  dailyProgress?: DailyProgress[];
};

export type ProjectPlannedPoint = { date: Date; planned: number }; // 0..100
export type ProjectActualPoint  = { date: Date; actual: number };   // 0..100

export type SeriesPoint = {
  date: Date;
  planned?: number;
  actual?: number;
};

// ===================== Utilidades de fecha =====================
const TZ = "America/Santiago";
const oneDay = 24 * 60 * 60 * 1000;
const EPS = 0.006; // tolerancia de redondeo (0.6%)

function atLocalMidnight(d: Date | string): Date {
  const base = typeof d === "string" ? new Date(d) : new Date(d);
  // Normaliza a las 00:00 local (evita desfases por TZ)
  return new Date(base.getFullYear(), base.getMonth(), base.getDate());
}

function isSameOrBefore(a: Date, b: Date) {
  return atLocalMidnight(a).getTime() <= atLocalMidnight(b).getTime();
}

function maxDate(a: Date, b: Date) {
  return new Date(Math.max(atLocalMidnight(a).getTime(), atLocalMidnight(b).getTime()));
}

function minDate(a: Date, b: Date) {
  return new Date(Math.min(atLocalMidnight(a).getTime(), atLocalMidnight(b).getTime()));
}

function fmtDay(d: Date) {
    if (!d || isNaN(d.getTime())) { // <-- ESTA ES LA LÍNEA CLAVE DE LA CORRECCIÓN
      return "-";
    }
    return new Intl.DateTimeFormat("es-CL", { timeZone: TZ, day: "2-digit", month: "2-digit" }).format(d);
}

// ===================== Construcción de series =====================
// Si ya tienes la Curva S programada a nivel de proyecto, pásala en `plannedSeries`.
// Si no, este helper puede generar una Curva S lineal entre start/end como fallback.
function buildPlannedSeriesLinear(start: Date, end: Date): ProjectPlannedPoint[] {
  const s = atLocalMidnight(start).getTime();
  const e = atLocalMidnight(end).getTime();
  const days = Math.max(1, Math.round((e - s) / oneDay));
  const out: ProjectPlannedPoint[] = [];
  for (let i = 0; i <= days; i++) {
    const date = new Date(s + i * oneDay);
    const planned = Math.min(100, (i / days) * 100);
    out.push({ date, planned });
  }
  return out;
}

// Agrega la Curva S REAL ponderando por costo: para cada día, toma de cada tarea el último progreso
// conocido <= ese día, pondera por costo y suma. Resultado: % acumulado del PROYECTO por día.
function buildActualSeriesFromTasks(tasks: Task[], start: Date, end: Date): ProjectActualPoint[] {
  const s = atLocalMidnight(start).getTime();
  const e = atLocalMidnight(end).getTime();
  const totalCost = tasks.reduce((a, t) => a + (t.cost || 0), 0) || 1;

  // Pre-normaliza arrays para búsqueda rápida
  const normalized = tasks.map((t) => {
    const prog = (t.dailyProgress || [])
      .map(p => ({ date: atLocalMidnight(p.date).getTime(), progress: Number(p.progress) || 0 }))
      .sort((a, b) => a.date - b.date);
    return { cost: t.cost || 0, progress: prog };
  });

  const out: ProjectActualPoint[] = [];
  for (let ts = s; ts <= e; ts += oneDay) {
    let weighted = 0;
    for (const t of normalized) {
      // último registro <= día actual
      let last = 0;
      for (let i = t.progress.length - 1; i >= 0; i--) {
        if (t.progress[i].date <= ts) { last = t.progress[i].progress; break; }
      }
      weighted += (last / 100) * t.cost;
    }
    const actual = Math.max(0, Math.min(100, (weighted / totalCost) * 100));
    out.push({ date: new Date(ts), actual });
  }
  return out;
}

// ===================== Ventana del gráfico (dominio X) =====================
// Regla solicitada:
// - Si proyecto < 100%: X termina en max(programado.end, hoy). ReferenceLine "Hoy" visible.
// - Si proyecto = 100%: X termina EXACTAMENTE en la fecha del último avance que llegó a 100%. Sin "Hoy".
function computeChartWindow(params: {
  plannedStart: Date;
  plannedEnd: Date;
  actualSeries: ProjectActualPoint[];
}) {
  const today = atLocalMidnight(new Date());
  const { plannedStart, plannedEnd, actualSeries } = params;

  // Encuentra el primer día donde actual >= 100 - EPS
  let finishedAt: Date | null = null;
  for (let i = 0; i < actualSeries.length; i++) {
    if (actualSeries[i].actual >= 100 - EPS) {
      finishedAt = atLocalMidnight(actualSeries[i].date);
      break;
    }
  }

  if (finishedAt) {
    // Proyecto finalizado: eje X termina exactamente en finishedAt
    return {
      xStart: atLocalMidnight(plannedStart),
      xEnd: finishedAt,
      showToday: false,
      isCompleted: true,
    };
  }

  // Proyecto en curso: terminar en el máximo entre plannedEnd y hoy
  const end = maxDate(plannedEnd, today);
  return {
    xStart: atLocalMidnight(plannedStart),
    xEnd: end,
    showToday: true,
    isCompleted: false,
  };
}

// Filtra cualquier punto que caiga posterior al xEnd (evita la “cola plana”)
function clampSeriesToWindow<T extends { date: Date }>(series: T[], xEnd: Date): T[] {
  const endTs = atLocalMidnight(xEnd).getTime();
  return series.filter(p => atLocalMidnight(p.date).getTime() <= endTs);
}

// Fusiona planeado/real por fecha (para Recharts)
function mergeSeries(planned: ProjectPlannedPoint[], actual: ProjectActualPoint[]): SeriesPoint[] {
  const map = new Map<number, SeriesPoint>();
  for (const p of planned) {
    const k = atLocalMidnight(p.date).getTime();
    const prev = map.get(k) || { date: atLocalMidnight(p.date) };
    map.set(k, { ...prev, planned: p.planned });
  }
  for (const a of actual) {
    const k = atLocalMidnight(a.date).getTime();
    const prev = map.get(k) || { date: atLocalMidnight(a.date) };
    map.set(k, { ...prev, actual: a.actual });
  }
  return Array.from(map.values()).sort((x, y) => x.date.getTime() - y.date.getTime());
}

// ===================== Componente principal =====================
type ProgressChartProps = {
  // Fechas del proyecto (programadas)
  plannedStart: string | Date;
  plannedEnd: string | Date;

  // Si ya tienes series listas a nivel de proyecto, puedes pasarlas:
  plannedSeries?: ProjectPlannedPoint[];
  actualSeries?: ProjectActualPoint[];

  // O bien puedes pasar tasks y el componente calculará ambas (o solo la real si lo prefieres):
  tasks?: Task[];

  // Opcional: fuerza ocultar/mostrar la línea de "Hoy" (normalmente NO lo uses, la regla lo decide)
  forceShowTodayLine?: boolean;
};

export function ProgressChart({
  plannedStart,
  plannedEnd,
  plannedSeries,
  actualSeries,
  tasks,
  forceShowTodayLine,
}: ProgressChartProps) {
  const pStart = atLocalMidnight(plannedStart);
  const pEnd   = atLocalMidnight(plannedEnd);

  // Series planeadas: usa las provistas o una lineal
  const planned = React.useMemo<ProjectPlannedPoint[]>(() => {
    if (plannedSeries && plannedSeries.length) return plannedSeries.map(s => ({ date: atLocalMidnight(s.date), planned: s.planned }));
    return buildPlannedSeriesLinear(pStart, pEnd);
  }, [plannedSeries, pStart, pEnd]);

  // Series reales: usa provistas o calcula a partir de tasks
  const actual = React.useMemo<ProjectActualPoint[]>(() => {
    if (actualSeries && actualSeries.length) {
      return actualSeries.map(a => ({ date: atLocalMidnight(a.date), actual: a.actual }));
    }
    if (tasks && tasks.length) {
      return buildActualSeriesFromTasks(tasks, pStart, maxDate(pEnd, new Date()));
    }
    // Sin datos: devuelve 0% al inicio
    return [{ date: pStart, actual: 0 }];
  }, [actualSeries, tasks, pStart, pEnd]);

  // Ventana/dominio de gráfico según regla
  const windowCfg = React.useMemo(() => computeChartWindow({
    plannedStart: pStart,
    plannedEnd: pEnd,
    actualSeries: actual,
  }), [pStart, pEnd, actual]);

  // Aplica recorte al rango final (evita líneas posteriores a xEnd)
  const plannedClamped = React.useMemo(
    () => clampSeriesToWindow(planned, windowCfg.xEnd),
    [planned, windowCfg.xEnd]
  );
  const actualClamped = React.useMemo(
    () => clampSeriesToWindow(actual, windowCfg.xEnd),
    [actual, windowCfg.xEnd]
  );

  // Fusiona para Recharts
  const data = React.useMemo(
    () => mergeSeries(plannedClamped, actualClamped),
    [plannedClamped, actualClamped]
  );

  const today = atLocalMidnight(new Date());
  const showToday = typeof forceShowTodayLine === "boolean"
    ? forceShowTodayLine
    : windowCfg.showToday;

  // Dominios del eje X
  const xDomain: [number, number] = [
    atLocalMidnight(windowCfg.xStart).getTime(),
    atLocalMidnight(windowCfg.xEnd).getTime(),
  ];

  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 16, right: 24, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="date"
            type="number"
            domain={xDomain}
            tickFormatter={(v) => fmtDay(new Date(v))}
            tick={{ fontSize: 12 }}
            scale="time"
          />
          <YAxis
            domain={[0, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 12 }}
          />
          <Tooltip
            labelFormatter={(v) => `Fecha: ${fmtDay(new Date(v))}`}
            formatter={(val: number, name) => [val === undefined || val === null ? '0%' : `${Math.round(val)}%`, name === "planned" ? "Programado" : "Real"]}
          />
          <Legend />

          {/* Línea de referencia "Hoy" solo si el proyecto NO está finalizado */}
          {showToday && (
            <ReferenceLine
              x={today.getTime()}
              strokeDasharray="4 4"
              stroke="hsl(var(--destructive))"
              strokeOpacity={0.8}
              label={{ value: "Hoy", position: "top", offset: 10 }}
            />
          )}

          {/* Curvas */}
          <Line
            type="monotone"
            dataKey="planned"
            name="Programado"
            stroke="#8884d8"
            dot={false}
            strokeWidth={2}
          />
          <Line
            type="monotone"
            dataKey="actual"
            name="Real"
            stroke="#ff7300"
            dot={false}
            strokeWidth={2}
          />
        </LineChart>
      </ResponsiveContainer>

      {/* Info (opcional) */}
      <div className="mt-2 text-xs text-gray-500">
        {windowCfg.isCompleted
          ? <>Proyecto finalizado el <b>{fmtDay(windowCfg.xEnd)}</b>. Eje X recortado hasta esa fecha.</>
          : <>Proyecto en curso. Eje X hasta <b>{fmtDay(windowCfg.xEnd)}</b> y línea “Hoy” visible.</>}
      </div>
    </div>
  );
}
