
"use client";

import {
  Avatar,
  AvatarFallback,
} from "@/components/ui/avatar"
import { collection, getDocs, query, where, Timestamp, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import * as React from "react";
import { formatDistanceToNow, format } from "date-fns";
import { es } from "date-fns/locale";
import { Star } from "lucide-react";

interface Activity {
    user: { name: string, fallback: string };
    action: string;
    target: string;
    time: string;
    type: 'system' | 'user' | 'alert' | 'evaluation';
}

const fetchActivities = async (): Promise<Activity[]> => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenDaysAgoTimestamp = Timestamp.fromDate(sevenDaysAgo);

    // Fetch new client requests
    const requestsQuery = query(
        collection(db, "clientRequests"),
        where("createdAt", ">=", sevenDaysAgoTimestamp),
        orderBy("createdAt", "desc"),
        limit(3)
    );
    const requestsSnapshot = await getDocs(requestsQuery);
    const requestActivities: Activity[] = requestsSnapshot.docs.map(doc => {
        const data = doc.data();
        return {
            user: { name: data.clientName, fallback: data.clientName.charAt(0) },
            action: "envió la solicitud",
            target: data.requestType,
            time: formatDistanceToNow(data.createdAt.toDate(), { addSuffix: true, locale: es }),
            type: 'alert'
        };
    });
    
    // Fetch new client evaluations
    const evaluationsQuery = query(
        collection(db, "clientEvaluations"),
        where("createdAt", ">=", sevenDaysAgoTimestamp),
        orderBy("createdAt", "desc"),
        limit(3)
    );
    const evaluationsSnapshot = await getDocs(evaluationsQuery);
    const evaluationActivities: Activity[] = evaluationsSnapshot.docs.map(doc => {
        const data = doc.data();
        const obraQuery = query(collection(db, "obras"), where("__name__", "==", data.obraId));
        return {
            user: { name: data.clientName || 'Un cliente', fallback: "⭐" },
            action: "envió una nueva evaluación para la obra",
            target: '', // Obra name could be fetched here if needed
            time: formatDistanceToNow(data.createdAt.toDate(), { addSuffix: true, locale: es }),
            type: 'evaluation'
        };
    });


    // Fetch new equipment
    const equipmentQuery = query(
        collection(db, "inventoryItems"),
        where("category", "in", ["Equipos", "Maquinaria"]),
        where("createdAt", ">=", sevenDaysAgoTimestamp),
        orderBy("createdAt", "desc"),
        limit(3)
    );
    const equipmentSnapshot = await getDocs(equipmentQuery);
    const equipmentActivities: Activity[] = equipmentSnapshot.docs.map(doc => {
        const data = doc.data();
        return {
            user: { name: "Sistema", fallback: "S" },
            action: "registró el nuevo equipo",
            target: data.detail,
            time: formatDistanceToNow(data.createdAt.toDate(), { addSuffix: true, locale: es }),
            type: 'system'
        };
    });

    // Fetch maintenance alerts
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekTimestamp = Timestamp.fromDate(nextWeek);

    const maintenanceQuery = query(
        collection(db, "inventoryItems"),
        where("nextMaintenance", "<=", nextWeekTimestamp),
        orderBy("nextMaintenance", "asc"),
        limit(3)
    );
    const maintenanceSnapshot = await getDocs(maintenanceQuery);
    const maintenanceActivities: Activity[] = maintenanceSnapshot.docs.map(doc => {
        const data = doc.data();
        return {
            user: { name: "Alerta de Mantención", fallback: "A" },
            action: "requiere mantención preventiva",
            target: data.detail,
            time: `el ${format(data.nextMaintenance.toDate(), 'dd-MM-yyyy')}`,
            type: 'alert'
        };
    });
    
    // Fetch completed tasks
    const tasksQuery = query(
        collection(db, "tasks"),
        where("progress", "==", 100),
        orderBy("end", "desc"),
        limit(3)
    );
    const tasksSnapshot = await getDocs(tasksQuery);
    const taskActivities: Activity[] = tasksSnapshot.docs.map(doc => {
        const data = doc.data();
        return {
            user: { name: "Jefe de Proyecto", fallback: "JP" },
            action: "completó la tarea",
            target: data.name,
            time: formatDistanceToNow(data.end.toDate(), { addSuffix: true, locale: es }),
            type: 'user'
        };
    });


    const allActivities = [...evaluationActivities, ...requestActivities, ...equipmentActivities, ...maintenanceActivities, ...taskActivities];
    
    // In a real app you would sort by a unified timestamp
    // For now, this is a mix. We can simulate a sort if needed.
    return allActivities.slice(0, 5);
}


export function RecentActivity() {
  const [activities, setActivities] = React.useState<Activity[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function loadActivities() {
        try {
            setLoading(true);
            const fetchedActivities = await fetchActivities();
            setActivities(fetchedActivities);
        } catch (error) {
            console.error("Error fetching activities", error);
        } finally {
            setLoading(false);
        }
    }
    loadActivities();
  }, []);

  if(loading) {
    return <div className="space-y-6">...cargando actividad</div>
  }

  if (activities.length === 0) {
    return <div className="text-sm text-muted-foreground">No hay actividad reciente.</div>
  }

  return (
    <div className="space-y-6">
      {activities.map((activity, index) => (
        <div key={index} className="flex items-start">
            <Avatar className="h-9 w-9">
                <AvatarFallback className={activity.type === 'alert' ? 'bg-destructive/20 text-destructive' : activity.type === 'evaluation' ? 'bg-yellow-400/20 text-yellow-500' : ''}>
                    {activity.type === 'evaluation' ? <Star className="h-5 w-5"/> : activity.user.fallback}
                </AvatarFallback>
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
