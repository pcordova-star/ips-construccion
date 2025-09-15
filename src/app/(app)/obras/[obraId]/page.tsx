
"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { doc, getDoc, DocumentData } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";
import { CommunicationChannel } from "./components/communication-channel";
import { useAuth } from "@/hooks/use-auth";

type Obra = {
  id: string;
  name: string;
  description: string;
  clientName: string;
};

export default function ObraDashboardPage() {
  const params = useParams();
  const obraId = params.obraId as string;
  const [obra, setObra] = React.useState<Obra | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const { user } = useAuth();


  React.useEffect(() => {
    if (!obraId) {
        setError("No se ha proporcionado un ID de obra.");
        setLoading(false);
        return;
    };

    const fetchObra = async () => {
      try {
        setLoading(true);
        const obraRef = doc(db, "obras", obraId);
        const obraSnap = await getDoc(obraRef);

        if (obraSnap.exists()) {
          setObra({ id: obraSnap.id, ...obraSnap.data() } as Obra);
        } else {
          setError("No se encontró la obra especificada.");
        }
      } catch (err) {
        console.error("Error fetching obra:", err);
        setError("Ocurrió un error al cargar los datos de la obra.");
      } finally {
        setLoading(false);
      }
    };

    fetchObra();
  }, [obraId]);

  if (loading) {
    return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-6 w-3/4" />
            <div className="grid gap-4 mt-6 md:grid-cols-2 lg:grid-cols-3">
                <Card><CardContent className="p-6"><Skeleton className="h-64 w-full"/></CardContent></Card>
            </div>
        </div>
    );
  }

  if (error) {
     return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
             <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        </div>
    );
  }

  if (!obra) {
    return null; // Should be handled by error state
  }


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="flex items-center justify-between space-y-2">
            <div>
            <h2 className="text-3xl font-bold tracking-tight font-headline">
                {obra.name}
            </h2>
            <p className="text-muted-foreground">
                Panel de control para la obra: {obra.description}
            </p>
            </div>
        </div>
        <div className="grid gap-6 mt-8">
             <Card>
                <CardHeader>
                    <CardTitle>Canal de Comunicación con {obra.clientName}</CardTitle>
                    <CardDescription>Gestiona solicitudes, documentos y mensajes con el cliente.</CardDescription>
                </CardHeader>
                <CardContent>
                    <CommunicationChannel 
                        obraId={obra.id} 
                        userType="internal" 
                        userName={user?.displayName || user?.email || "Usuario IPS"} 
                    />
                </CardContent>
            </Card>
        </div>
    </div>
  );
}
