import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"

const activities = [
    {
        user: { name: "Ana Torres", fallback: "AT" },
        action: "completó la tarea",
        target: "Movimiento de Tierras",
        time: "hace 5 minutos"
    },
    {
        user: { name: "Carlos Ruiz", fallback: "CR" },
        action: "agregó un comentario en",
        target: "Obtención de Permisos",
        time: "hace 1 hora"
    },
    {
        user: { name: "Jefe de Proyecto", fallback: "JP" },
        action: "actualizó el estado de",
        target: "Cimentaciones a 'En Riesgo'",
        time: "hace 3 horas"
    },
    {
        user: { name: "Sofía Castro", fallback: "SC" },
        action: "cargó el documento",
        target: "Planos Estructurales v2.pdf",
        time: "hace 22 horas"
    },
    {
        user: { name: "Luis Vera", fallback: "LV" },
        action: "inició la tarea",
        target: "Estructura Principal",
        time: "hace 1 día"
    },
]

export function RecentActivity() {
  return (
    <div className="space-y-6">
      {activities.map((activity, index) => (
        <div key={index} className="flex items-start">
            <Avatar className="h-9 w-9">
                <AvatarImage src={`https://placehold.co/40x40.png?text=${activity.user.fallback}`} alt="Avatar" />
                <AvatarFallback>{activity.user.fallback}</AvatarFallback>
            </Avatar>
            <div className="ml-4 space-y-1">
                <p className="text-sm font-medium leading-none">
                <span className="font-semibold">{activity.user.name}</span> {activity.action} <span className="font-semibold text-primary">{activity.target}</span>.
                </p>
                <p className="text-sm text-muted-foreground">{activity.time}</p>
            </div>
        </div>
      ))}
    </div>
  )
}
