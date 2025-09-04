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
  }[]
}

const formatDateTick = (dateStr: string) => {
    return format(new Date(dateStr), "dd/MM", { locale: es });
};

const formatTooltipLabel = (label: string) => {
    return format(new Date(label), "PPP", { locale: es });
};


export function ProgressChart({ data }: ProgressChartProps) {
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
            formatter={(value: number, name: string) => [`${value.toFixed(2)}%`, name === 'projected' ? 'Avance Proyectado' : 'Avance Real']}
        />
        <Legend 
            verticalAlign="top" 
            align="right"
            wrapperStyle={{paddingBottom: '20px'}}
            formatter={(value) => value === 'projected' ? 'Avance Proyectado' : 'Avance Real'}
        />
        <Line
          type="monotone"
          dataKey="projected"
          stroke="#8884d8"
          strokeWidth={2}
          dot={false}
          name="Avance Proyectado"
          connectNulls
        />
        <Line
          type="monotone"
          dataKey="real"
          stroke="#ff7300"
          strokeWidth={2}
          dot={false}
          name="Avance Real"
          connectNulls
        />
         <ReferenceLine x={format(new Date(), "yyyy-MM-dd")} stroke="hsl(var(--destructive))" strokeDasharray="3 3">
            <Legend payload={[{ value: 'Hoy', type: 'line', color: 'hsl(var(--destructive))' }]} />
        </ReferenceLine>
      </LineChart>
    </ResponsiveContainer>
  )
}
