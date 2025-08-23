"use client"

import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend } from "recharts"

const data = [
  { name: "Sem 1", planificado: 40, real: 24 },
  { name: "Sem 2", planificado: 30, real: 13 },
  { name: "Sem 3", planificado: 20, real: 98 },
  { name: "Sem 4", planificado: 27, real: 39 },
  { name: "Sem 5", planificado: 18, real: 48 },
  { name: "Sem 6", planificado: 23, real: 38 },
  { name: "Sem 7", planificado: 34, real: 43 },
]

export function OverviewChart() {
  return (
    <ResponsiveContainer width="100%" height={350}>
      <BarChart data={data}>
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
        />
        <Tooltip
            contentStyle={{ 
                backgroundColor: 'hsl(var(--background))',
                borderColor: 'hsl(var(--border))',
                borderRadius: 'var(--radius)'
            }}
            cursor={{ fill: 'hsl(var(--muted))' }}
        />
        <Legend wrapperStyle={{fontSize: "14px"}}/>
        <Bar dataKey="planificado" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Planificado" />
        <Bar dataKey="real" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} name="Real" />
      </BarChart>
    </ResponsiveContainer>
  )
}
