
"use client";

import * as React from "react";
import {
  collection,
  getDocs,
  query,
  Timestamp,
  QueryDocumentSnapshot,
  updateDoc,
  doc,
  DocumentData,
  orderBy,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { format } from "date-fns";
import { es } from "date-fns/locale";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MoreVertical, Check, Clock, Play, FilePlus, List } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";

type RequestStatus = "Recibido" | "En Revisión" | "Aprobado";

type ItemizedRequest = {
    activity: string;
    unit: string;
    quantity: number;
}

type ClientRequest = {
  id: string;
  clientId: string;
  clientName: string;
  requestType: string;
  description: string;
  region: string;
  commune: string;
  address: string;
  visitDate: Timestamp;
  estimatedDeadline: string;
  estimatedAmount: number;
  status: RequestStatus;
  createdAt: Timestamp;
  itemizedRequest?: ItemizedRequest[];
};

const statusVariant: { [key in RequestStatus]: { variant: "secondary" | "outline" | "default"; icon: React.ElementType } } = {
  "Recibido": { variant: "secondary", icon: Clock },
  "En Revisión": { variant: "outline", icon: Play },
  "Aprobado": { variant: "default", icon: Check },
};

export default function ClientRequestsPage() {
  const [requests, setRequests] = React.useState<ClientRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const { toast } = useToast();
  const router = useRouter();

  const fetchRequests = React.useCallback(async () => {
    setLoading(true);
    try {
      const requestsCol = collection(db, "clientRequests");
      const q = query(requestsCol, orderBy("createdAt", "desc"));
      const requestSnapshot = await getDocs(q);
      const requestList = requestSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => ({
          id: doc.id,
          ...doc.data(),
        })
      ) as ClientRequest[];
      setRequests(requestList);
    } catch (error) {
      console.error("Error fetching client requests:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar las solicitudes.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const updateStatus = async (requestId: string, newStatus: RequestStatus) => {
    try {
      const requestRef = doc(db, "clientRequests", requestId);
      await updateDoc(requestRef, { status: newStatus });
      await fetchRequests();
      toast({
        title: "Estado Actualizado",
        description: `La solicitud ha sido marcada como "${newStatus}".`,
      });
    } catch (error) {
      console.error("Error updating status:", error);
      toast({
        title: "Error",
        description: "No se pudo actualizar el estado de la solicitud.",
        variant: "destructive",
      });
    }
  };
  
  const handleCreateObra = (request: ClientRequest) => {
      // For simplicity, we'll just redirect. A more robust implementation
      // would pass this data to the new obra form.
      router.push(`/obras?fromRequest=true&clientName=${encodeURIComponent(request.clientName)}&clientEmail=${encodeURIComponent(request.clientId)}&description=${encodeURIComponent(request.description)}`);
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Requerimientos de Clientes
          </h2>
          <p className="text-muted-foreground">
            Gestiona las nuevas solicitudes de trabajos y visitas técnicas enviadas por los clientes.
          </p>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Bandeja de Entrada de Solicitudes</CardTitle>
          <CardDescription>
            Aquí encontrarás todos los nuevos requerimientos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">Cargando...</TableCell>
                </TableRow>
              ) : requests.length === 0 ? (
                 <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">No hay solicitudes de clientes por el momento.</TableCell>
                </TableRow>
              ) : (
                requests.map((req) => {
                  const statusInfo = statusVariant[req.status];
                  return (
                    <TableRow key={req.id}>
                      <TableCell>{format(req.createdAt.toDate(), "dd-MM-yyyy")}</TableCell>
                      <TableCell className="font-medium">{req.clientName}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                            <span>{req.requestType}</span>
                            {req.itemizedRequest && <List className="h-4 w-4 text-muted-foreground" title="Contiene itemizado"/>}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{req.description}</TableCell>
                      <TableCell>{req.commune}, {req.region}</TableCell>
                      <TableCell>
                        <Badge variant={statusInfo.variant}>
                            <statusInfo.icon className="mr-1 h-3 w-3" />
                            {req.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Abrir menú</span>
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                            <DropdownMenuItem onSelect={() => updateStatus(req.id, "En Revisión")}>
                               <Play className="mr-2 h-4 w-4" /> Marcar En Revisión
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => updateStatus(req.id, "Aprobado")}>
                               <Check className="mr-2 h-4 w-4" /> Marcar Como Aprobado
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                             <DropdownMenuItem onSelect={() => handleCreateObra(req)} disabled={req.status !== 'Aprobado'}>
                               <FilePlus className="mr-2 h-4 w-4" /> Crear Obra desde Solicitud
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
