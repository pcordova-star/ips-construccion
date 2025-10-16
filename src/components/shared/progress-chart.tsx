
"use client"

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts"
import { format } from "date-fns"
import { es } from "date-fns/locale"

interface ProgressChartProps {
  data: {
    date: string
    projected: number | null
    real: number | null
  }[];
  showTodayLine?: boolean;
}

const formatDateTick = (dateStr: string) => {
    return format(new Date(dateStr), "dd/MM", { locale: es });
};

const formatTooltipLabel = (label: string) => {
    return format(new Date(label), "PPP", { locale: es });
};


export function ProgressChart({ data, showTodayLine = true }: ProgressChartProps) {
  const todayFormatted = format(new Date(), "yyyy-MM-dd");
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart
        data={data}
        margin={{
          top: 5,
          right: 30,
          left: -10,
          bottom: 5,
        }}
      >
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis 
            dataKey="date" 
            tickFormatter={formatDateTick} 
            tick={{ fontSize: 12 }}
        />
        <YAxis 
            tickFormatter={(value) => `${value}%`}
            tick={{ fontSize: 12 }}
            domain={[0, 100]}
        />
        <Tooltip
            labelFormatter={formatTooltipLabel}
            formatter={(value: number, name: string) => {
              const label = name === 'projected' ? 'Avance Proyectado' : 'Avance Real';
              if (value === null) return null;
              return [`${value.toFixed(2)}%`, label];
            }}
        />
        <Legend 
            verticalAlign="top" 
            align="right"
            wrapperStyle={{paddingBottom: '20px'}}
            payload={[
                { value: 'Avance Proyectado', type: 'line', color: '#8884d8' },
                { value: 'Avance Real', type: 'line', color: '#ff7300' },
                ...(showTodayLine ? [{ value: 'Hoy', type: 'line', color: 'hsl(var(--destructive))', id: 'today-legend' }] : [])
            ]}
        />
        <Line
          type="monotone"
          dataKey="projected"
          stroke="#8884d8"
          strokeWidth={3}
          dot={false}
          name="projected"
          connectNulls
        />
        <Line
          type="monotone"
          dataKey="real"
          stroke="#ff7300"
          strokeWidth={3}
          dot={{ r: 3 }}
          activeDot={{ r: 8 }}
          name="real"
          connectNulls
        />
         {showTodayLine && <ReferenceLine x={todayFormatted} stroke="hsl(var(--destructive))" strokeDasharray="3 3" />}
      </LineChart>
    </ResponsiveContainer>
  )
}

    

    