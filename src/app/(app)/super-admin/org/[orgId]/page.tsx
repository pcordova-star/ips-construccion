
"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { collection, doc, getDoc, query, where, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, Building, Mail, Phone, User, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CommunicationChannel } from "@/app/(app)/obras/[obraId]/components/communication-channel";


type Org = {
    id: string;
    name: string;
    rut: string;
}

type OrgUser = {
    id: string;
    displayName: string;
    email: string;
    rolesPorOrg: Record<string, string>;
}


export default function OrgDetailPage() {
  const params = useParams();
  const router = useRouter();
  const orgId = params.orgId as string;
  
  const [org, setOrg] = React.useState<Org | null>(null);
  const [users, setUsers] = React.useState<OrgUser[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const { user } = useAuth();

  React.useEffect(() => {
    if (!orgId) {
        setError("No se ha proporcionado un ID de organización.");
        setLoading(false);
        return;
    }

    const fetchOrgData = async () => {
        setLoading(true);
        try {
            const orgRef = doc(db, "orgs", orgId);
            const orgSnap = await getDoc(orgRef);

            if (!orgSnap.exists()) {
                setError("No se encontró la organización.");
                setLoading(false);
                return;
            }
            setOrg({ id: orgSnap.id, ...orgSnap.data() } as Org);
            
            const usersQuery = query(collection(db, "users"), where("orgIds", "array-contains", orgId));
            const usersSnap = await getDocs(usersQuery);
            const usersList = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }) as OrgUser);
            setUsers(usersList);

        } catch (err) {
            console.error("Error fetching org data:", err);
            setError("Ocurrió un error al cargar los datos.");
        } finally {
            setLoading(false);
        }
    };

    fetchOrgData();
  }, [orgId]);

  const adminUsers = React.useMemo(() => {
    return users.filter(u => u.rolesPorOrg && u.rolesPorOrg[orgId] === 'admin');
  }, [users, orgId]);


  if (loading) {
    return (
        <div className="space-y-6">
            <Skeleton className="h-10 w-1/2" />
            <div className="grid md:grid-cols-2 gap-6">
                 <Skeleton className="h-96 w-full" />
                 <Skeleton className="h-96 w-full" />
            </div>
        </div>
    );
  }

  if (error) {
     return (
        <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
        </Alert>
    );
  }

  if (!org || !user) return null;

  return (
    <div className="space-y-6">
        <h3 className="text-2xl font-bold flex items-center gap-3">
            <Building />
            {org.name}
        </h3>

        <div className="grid md:grid-cols-2 gap-6 items-start">
             <Card>
                <CardHeader>
                    <CardTitle>Administradores de la Empresa</CardTitle>
                    <CardDescription>Usuarios con permisos de administración para esta organización.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nombre</TableHead>
                                <TableHead>Email</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {adminUsers.length > 0 ? adminUsers.map(admin => (
                                <TableRow key={admin.id}>
                                    <TableCell className="font-medium">{admin.displayName}</TableCell>
                                    <TableCell>{admin.email}</TableCell>
                                </TableRow>
                            )) : (
                                <TableRow>
                                    <TableCell colSpan={2} className="text-center h-24">No hay administradores asignados.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
             </Card>
             <Card>
                <CardHeader>
                    <CardTitle>Canal de Soporte</CardTitle>
                    <CardDescription>Comunicación directa con los administradores de {org.name}.</CardDescription>
                </CardHeader>
                <CardContent>
                    <CommunicationChannel 
                        obraId={org.id} // Using orgId as channel identifier
                        userType="internal" 
                        userName="Soporte PCG"
                    />
                </CardContent>
             </Card>
        </div>
    </div>
  );
}

