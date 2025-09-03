
"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { collection, getDocs, query, where, Timestamp, DocumentData, QueryDocumentSnapshot, orderBy, limit } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { GanttOverviewChart } from '@/app/(app)/programacion/components/gantt-overview-chart';
import type { Task } from '@/app/(app)/programacion/lib/types';
import { getTaskStatus } from '@/app/(app)/programacion/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';

export default function ClientPortalPage() {
    const [tasks, setTasks] = React.useState<Task[]>([]);
    const [obraName, setObraName] = React.useState<string>('');
    const [loading, setLoading] = React.useState(true);
    const [user, setUser] = React.useState<User | null>(null);


    React.useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
        });
        return () => unsubscribe();
    }, []);

    React.useEffect(() => {
        const fetchClientData = async () => {
            // Para la demo, el correo del cliente se usa para encontrar LA PRIMERA obra adjudicada.
            // En una app real, podría haber una relación de muchos a muchos o se mostrarían todas las obras del cliente.
            // Usamos el email del usuario de demo, no del usuario real que no tiene sesión.
            const clientEmail = "cliente@ejemplo.com"; 

            try {
                setLoading(true);
                 const obrasQuery = query(
                    collection(db, "obras"),
                    where("clientEmail", "==", clientEmail),
                    where("status", "==", "Adjudicada"),
                    orderBy("name"),
                    limit(1)
                );
                const obraSnapshot = await getDocs(obrasQuery);

                if (obraSnapshot.empty) {
                    console.log("No awarded project found for this client email.");
                    setLoading(false);
                    return;
                }

                const obraDoc = obraSnapshot.docs[0];
                const obraId = obraDoc.id;
                setObraName(obraDoc.data().name);
                
                const tasksCol = collection(db, "tasks");
                const q = query(tasksCol, where("obraId", "==", obraId));
                const taskSnapshot = await getDocs(q);
                
                const tasksList = taskSnapshot.docs.map(
                    (doc: QueryDocumentSnapshot<DocumentData>) => {
                    const data = doc.data();
                    const taskData = {
                        id: doc.id,
                        obraId: data.obraId,
                        name: data.name,
                        start: data.start as Timestamp,
                        end: data.end as Timestamp,
                        progress: data.progress,
                        cost: data.cost,
                    };
                    return {
                        ...taskData,
                        status: getTaskStatus(taskData),
                    } as Task;
                    }
                ).sort((a, b) => a.start.toMillis() - b.start.toMillis());
                
                setTasks(tasksList);

            } catch (error) {
                console.error("Error fetching client data:", error);
            } finally {
                setLoading(false);
            }
        };

        if(user) { // Only fetch data if the user is "logged in"
            fetchClientData();
        }

    }, [user]);


    return (
        <div className="container flex-1 space-y-4 p-4 md:p-8 pt-6">
            <div className="flex flex-col space-y-2">
                <h2 className="text-3xl font-bold tracking-tight font-headline">
                    Portal de Cliente
                </h2>
                <p className="text-muted-foreground">
                    Bienvenido. Aquí puede ver el estado y avance de su proyecto.
                </p>
            </div>
            
            <Card>
                <CardHeader>
                    <CardTitle>Avance General de la Obra: {loading ? <Skeleton className="h-6 w-1/2 inline-block" /> : obraName || "No Asignada"}</CardTitle>
                    <CardDescription>Curva 'S' que compara el avance planificado vs. el avance real del proyecto.</CardDescription>
                </CardHeader>
                <CardContent className="pl-2">
                    {loading ? (
                        <Skeleton className="w-full h-[350px]" />
                    ) : tasks.length > 0 ? (
                        <GanttOverviewChart tasks={tasks} />
                    ) : (
                        <div className="flex items-center justify-center h-[350px]">
                            <p className="text-muted-foreground">Aún no hay datos de programación para esta obra.</p>
                        </div>
                    )}
                </CardContent>
            </Card>

        </div>
    );
}

    