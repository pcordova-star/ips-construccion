"use client"

import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts"

const data = [
  { name: "Sem 1", planificado: 15, real: 10 },
  { name: "Sem 2", planificado: 30, real: 25 },
  { name: "Sem 3", planificado: 45, real: 40 },
  { name: "Sem 4", planificado: 60, real: 50 },
  { name: "Sem 5", planificado: 75, real: 72 },
  { name: "Sem 6", planificado: 90, real: 85 },
  { name: "Sem 7", planificado: 100, real: 95 },
]

export function OverviewChart() {
  return (
    <ResponsiveContainer width="100%" height={350}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis
          dataKey="name"
          stroke="hsl(var(--muted-foreground))"
          fontSize={12}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          stroke="hsl(var(--muted-foreground))"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => `${value}%`}
          domain={[0, 100]}
        />
        <Tooltip
            contentStyle={{ 
                backgroundColor: 'hsl(var(--background))',
                borderColor: 'hsl(var(--border))',
                borderRadius: 'var(--radius)'
            }}
            cursor={{ stroke: 'hsl(var(--muted))' }}
        />
        <Legend wrapperStyle={{fontSize: "14px"}}/>
        <Line type="monotone" dataKey="planificado" stroke="hsl(var(--primary))" strokeWidth={2} name="Planificado" dot={{ r: 4, fill: "hsl(var(--primary))" }} activeDot={{ r: 6 }}/>
        <Line type="monotone" dataKey="real" stroke="hsl(var(--accent))" strokeWidth={2} name="Real" dot={{ r: 4, fill: "hsl(var(--accent))" }} activeDot={{ r: 6 }}/>
      </LineChart>
    </ResponsiveContainer>
  )
}
