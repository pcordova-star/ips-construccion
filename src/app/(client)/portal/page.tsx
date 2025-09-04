
"use client";

import * as React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { collection, getDocs, query, where, Timestamp, DocumentData, QueryDocumentSnapshot, orderBy, limit } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { GanttOverviewChart } from '@/app/(app)/programacion/components/gantt-overview-chart';
import type { Task } from '@/app/(app)/programacion/lib/types';
import { getTaskStatus } from '@/app/(app)/programacion/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { onAuthStateChanged, User } from 'firebase/auth';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

type DateHistoryItem = {
    changeDate: Timestamp;
    previousStartDate?: Timestamp;
    newStartDate?: Timestamp;
    previousEndDate?: Timestamp;
    newEndDate?: Timestamp;
    user: string;
    reason?: string;
};

export default function ClientPortalPage() {
    const [tasks, setTasks] = React.useState<Task[]>([]);
    const [obraName, setObraName] = React.useState<string>('');
    const [dateHistory, setDateHistory] = React.useState<DateHistoryItem[]>([]);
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
            if (!user?.email) {
                setLoading(false);
                return;
            }

            const clientEmail = user.email;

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
                
                const dateHistoryCol = collection(db, "obras", obraId, "dateHistory");
                const historySnapshot = await getDocs(query(dateHistoryCol, orderBy("changeDate", "desc")));
                const historyList = historySnapshot.docs.map(d => d.data() as DateHistoryItem);
                setDateHistory(historyList);


            } catch (error) {
                console.error("Error fetching client data:", error);
            } finally {
                setLoading(false);
            }
        };

        if(user) {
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
            
             <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2">
                <Card className="lg:col-span-2">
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

                {dateHistory.length > 0 && (
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle>Historial de Cambios de Plazo</CardTitle>
                            <CardDescription>Registro de las modificaciones en las fechas clave del proyecto.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Fecha de Cambio</TableHead>
                                        <TableHead>Modificación</TableHead>
                                        <TableHead>Razón</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {dateHistory.map((h, i) => (
                                        <TableRow key={i}>
                                            <TableCell className="font-medium">
                                                {h.changeDate ? format(h.changeDate.toDate(), 'PPP', { locale: es }) : 'N/A'}
                                            </TableCell>
                                            <TableCell>
                                                {h.previousStartDate && h.newStartDate && (
                                                    <div>Inicio: {format(h.previousStartDate.toDate(), 'dd/MM/yy')} → <strong>{format(h.newStartDate.toDate(), 'dd/MM/yy')}</strong></div>
                                                )}
                                                {h.previousEndDate && h.newEndDate && (
                                                    <div>Término: {format(h.previousEndDate.toDate(), 'dd/MM/yy')} → <strong>{format(h.newEndDate.toDate(), 'dd/MM/yy')}</strong></div>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground text-sm">{h.reason || 'No especificada.'}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}
