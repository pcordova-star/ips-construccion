
"use client";

import * as React from "react";
import { collection, getDocs, query, orderBy, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Loader2, Building, Users, Briefcase, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import Link from "next/link";

type Org = {
    id: string;
    name: string;
    rut: string;
    userCount: number;
    siteCount: number;
}

export default function SuperAdminDashboardPage() {
    const [orgs, setOrgs] = React.useState<Org[]>([]);
    const [loading, setLoading] = React.useState(true);
    const { toast } = useToast();

    React.useEffect(() => {
        const fetchOrgs = async () => {
            setLoading(true);
            try {
                const orgsSnapshot = await getDocs(query(collection(db, "orgs"), orderBy("name")));
                
                const orgsDataPromises = orgsSnapshot.docs.map(async (orgDoc) => {
                    const orgId = orgDoc.id;
                    const usersQuery = query(collection(db, "users"), where("orgIds", "array-contains", orgId));
                    const sitesQuery = query(collection(db, "sites"), where("orgId", "==", orgId));

                    const [usersSnapshot, sitesSnapshot] = await Promise.all([
                        getDocs(usersQuery),
                        getDocs(sitesQuery)
                    ]);
                    
                    return {
                        id: orgId,
                        name: orgDoc.data().name,
                        rut: orgDoc.data().rut,
                        userCount: usersSnapshot.size,
                        siteCount: sitesSnapshot.size
                    };
                });

                const orgsData = await Promise.all(orgsDataPromises);
                setOrgs(orgsData);

            } catch (error) {
                console.error("Error fetching organizations:", error);
                toast({ title: "Error", description: "No se pudieron cargar las organizaciones.", variant: "destructive" });
            } finally {
                setLoading(false);
            }
        }
        fetchOrgs();
    }, [toast]);

    if(loading) {
        return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin"/></div>
    }

    return (
        <div className="space-y-6">
             <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {orgs.map((org) => (
                    <Card key={org.id} className="flex flex-col">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-3">
                                <Building className="h-6 w-6 text-primary"/>
                                {org.name}
                            </CardTitle>
                            <CardDescription>RUT: {org.rut}</CardDescription>
                        </CardHeader>
                        <CardContent className="flex-grow grid grid-cols-2 gap-4 text-sm">
                            <div className="flex items-center gap-2">
                                <Users className="h-4 w-4 text-muted-foreground"/>
                                <span>{org.userCount} Usuarios</span>
                            </div>
                             <div className="flex items-center gap-2">
                                <Briefcase className="h-4 w-4 text-muted-foreground"/>
                                <span>{org.siteCount} Obras</span>
                            </div>
                        </CardContent>
                        <CardFooter>
                            <Button asChild className="w-full">
                                <Link href={`/super-admin/org/${org.id}`}>
                                    Ver Detalles
                                    <ArrowRight className="ml-2 h-4 w-4"/>
                                </Link>
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>
             {orgs.length === 0 && (
                <Card className="flex items-center justify-center h-48">
                    <p className="text-muted-foreground">No hay organizaciones registradas en la plataforma.</p>
                </Card>
             )}
        </div>
    );
}
