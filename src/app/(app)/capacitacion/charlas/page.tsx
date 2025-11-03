
"use client";

import * as React from "react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, Building2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";

type Site = {
    id: string;
    name: string;
    description: string;
}

export default function CharlasPorObraPage() {
    const [sites, setSites] = React.useState<Site[]>([]);
    const [loading, setLoading] = React.useState(true);
    const { toast } = useToast();

    React.useEffect(() => {
        const fetchSites = async () => {
            try {
                const sitesCol = collection(db, "obras"); // <-- CHANGED
                const q = query(sitesCol, orderBy("name"));
                const snapshot = await getDocs(q);
                const sitesList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Site));
                setSites(sitesList);
            } catch (error) {
                console.error("Error fetching sites:", error);
                toast({ title: "Error", description: "No se pudieron cargar las obras." });
            } finally {
                setLoading(false);
            }
        };
        fetchSites();
    }, [toast]);

    return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            <div className="flex flex-col space-y-2">
                <h2 className="text-3xl font-bold tracking-tight font-headline">
                    Charlas Diarias por Obra
                </h2>
                <p className="text-muted-foreground">
                    Selecciona tu obra o faena para ver la charla de seguridad programada para hoy.
                </p>
            </div>

            {loading ? (
                <div className="flex justify-center items-center h-64">
                    <Loader2 className="h-8 w-8 animate-spin" />
                </div>
            ) : sites.length === 0 ? (
                 <div className="text-center text-muted-foreground py-10">
                    <p>No hay obras o faenas registradas en el sistema.</p>
                </div>
            ) : (
                <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3">
                    {sites.map(site => (
                        <Card key={site.id}>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Building2 className="h-5 w-5 text-primary" />
                                    {site.name}
                                </CardTitle>
                                <CardDescription>{site.description}</CardDescription>
                            </CardHeader>
                            <CardContent>
                                 <Button asChild className="w-full">
                                    <Link href={`/capacitacion/charlas/${site.id}`}>
                                        Ver Charla de Hoy
                                        <ArrowRight className="ml-2 h-4 w-4" />
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
