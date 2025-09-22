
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
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Check, Clock, Play, FilePlus, Eye, FileDown, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";


type RequestStatus = "Recibido" | "En Revisión" | "Aprobado";

type ItemizedRequest = {
    activity: string;
    unit: string;
    quantity: number;
}

type ClientRequest = {
  id: string;
  clientId: string; // email
  clientName: string;
  solicitante: string;
  requestType: string;
  description: string;
  region: string;
  commune: string;
  address: string;
  visitDate?: Timestamp;
  responseDate?: Timestamp;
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
  const [selectedRequest, setSelectedRequest] = React.useState<ClientRequest | null>(null);
  const [isDetailOpen, setIsDetailOpen] = React.useState(false);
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

  const updateStatus = async (request: ClientRequest, newStatus: RequestStatus) => {
    try {
      const requestRef = doc(db, "clientRequests", request.id);
      await updateDoc(requestRef, { status: newStatus });
      
      // Send email notification to client
      await addDoc(collection(db, "mail"), {
          to: [request.clientId],
          message: {
              subject: `Actualización de su solicitud: ${request.requestType}`,
              html: `
                  <h1>El estado de su solicitud ha cambiado</h1>
                  <p>Hola ${request.clientName},</p>
                  <p>Le informamos que el estado de su solicitud "${request.requestType}" ha sido actualizado a: <strong>${newStatus}</strong>.</p>
                  <p>Puede ver los detalles ingresando a su portal de cliente.</p>
                  <p>Atentamente,<br>Equipo de IPS Constructora</p>
              `
          }
      });

      await fetchRequests();
      toast({
        title: "Estado Actualizado",
        description: `La solicitud ha sido marcada como "${newStatus}" y se ha notificado al cliente.`,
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
      const params = new URLSearchParams({
        fromRequest: "true",
        clientName: request.clientName,
        clientEmail: request.clientId,
        description: request.requestType,
        name: `Proyecto ${request.commune} - ${request.clientName}`
      });
      router.push(`/obras?${params.toString()}`);
  }

  const openDetailDialog = (request: ClientRequest) => {
    setSelectedRequest(request);
    setIsDetailOpen(true);
  }

  const handleExportPDF = () => {
    if (!selectedRequest) return;
    
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text("Ficha de Requerimiento de Cliente", 14, 22);

    autoTable(doc, {
        startY: 30,
        head: [['Campo', 'Información']],
        body: [
            ['N° de Requerimiento', selectedRequest.id.substring(0, 8)],
            ['Fecha de Solicitud', format(selectedRequest.createdAt.toDate(), 'PPP', { locale: es })],
            ['Cliente', selectedRequest.clientName],
            ['Solicitante', selectedRequest.solicitante],
            ['Tipo de Solicitud', selectedRequest.requestType],
            ['Estado Actual', selectedRequest.status],
            ['Ubicación', `${selectedRequest.address}, ${selectedRequest.commune}, ${selectedRequest.region}`],
            ['Fecha de Visita Solicitada', selectedRequest.visitDate ? format(selectedRequest.visitDate.toDate(), 'PPP', { locale: es }) : 'No especificada'],
            ['Fecha de Respuesta Requerida', selectedRequest.responseDate ? format(selectedRequest.responseDate.toDate(), 'PPP', { locale: es }) : 'No especificada'],
            ['Monto Estimado Cliente', `$${selectedRequest.estimatedAmount.toLocaleString('es-CL')}`],
            ['Plazo Estimado Cliente', selectedRequest.estimatedDeadline || 'No especificado'],
        ],
        theme: 'striped'
    });
    
    const finalYAfterInfo = (doc as any).lastAutoTable.finalY;

    doc.setFontSize(12);
    doc.text("Descripción del Requerimiento:", 14, finalYAfterInfo + 10);
    const descriptionText = doc.splitTextToSize(selectedRequest.description, 180);
    doc.text(descriptionText, 14, finalYAfterInfo + 16);

    let finalYAfterDesc = finalYAfterInfo + 16 + (descriptionText.length * 5);


    if(selectedRequest.itemizedRequest && selectedRequest.itemizedRequest.length > 0) {
        autoTable(doc, {
            startY: finalYAfterDesc + 5,
            head: [['Actividad', 'Unidad', 'Cantidad']],
            body: selectedRequest.itemizedRequest.map(item => [item.activity, item.unit, item.quantity]),
            theme: 'grid',
            headStyles: { fillColor: '#333', textColor: '#FFF' },
        })
    }

    doc.save(`Requerimiento_${selectedRequest.id.substring(0,8)}.pdf`);
  };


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
      
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {loading ? (
             Array.from({length: 4}).map((_, i) => (
                <Card key={i}>
                    <CardHeader><Loader2 className="h-6 w-6 animate-spin"/></CardHeader>
                    <CardContent className="h-48"></CardContent>
                </Card>
             ))
        ) : requests.length === 0 ? (
            <div className="col-span-full text-center py-16 text-muted-foreground">
                <p>No hay solicitudes de clientes por el momento.</p>
            </div>
        ) : (
            requests.map((req) => {
              const statusInfo = statusVariant[req.status];
              return (
                <Card key={req.id} className="flex flex-col">
                  <CardHeader className="flex-row items-start justify-between gap-4">
                    <div>
                        <CardTitle>{req.clientName}</CardTitle>
                        <CardDescription>{req.requestType}</CardDescription>
                    </div>
                    <Badge variant={statusInfo.variant}>
                        <statusInfo.icon className="mr-1 h-3 w-3" />
                        {req.status}
                    </Badge>
                  </CardHeader>
                  <CardContent className="flex-grow space-y-2 text-sm">
                      <p className="text-muted-foreground line-clamp-3">{req.description}</p>
                      <p><strong>Fecha Solicitud:</strong> {format(req.createdAt.toDate(), "dd-MM-yyyy")}</p>
                      <p><strong>Ubicación:</strong> {req.commune}</p>
                  </CardContent>
                  <CardFooter className="flex-col sm:flex-row gap-2 justify-end">
                      <Button variant="ghost" onClick={() => openDetailDialog(req)}><Eye className="mr-2 h-4 w-4"/> Ver Detalle</Button>
                      <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                              <Button>Acciones</Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => updateStatus(req, "En Revisión")} disabled={req.status !== 'Recibido'}>
                               <Play className="mr-2 h-4 w-4" /> Marcar En Revisión
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => updateStatus(req, "Aprobado")} disabled={req.status === 'Aprobado'}>
                               <Check className="mr-2 h-4 w-4" /> Marcar Como Aprobado
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => handleCreateObra(req)} disabled={req.status !== 'Aprobado'}>
                               <FilePlus className="mr-2 h-4 w-4" /> Crear Obra desde Solicitud
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                      </DropdownMenu>
                  </CardFooter>
                </Card>
              );
            })
        )}
      </div>

       <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Detalle del Requerimiento</DialogTitle>
                    <DialogDescription>
                        Ficha completa de la solicitud enviada por {selectedRequest?.clientName}.
                    </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[70vh] p-1">
                    {selectedRequest && (
                        <div className="space-y-6 p-4">
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                                <div className="space-y-1">
                                    <p className="font-semibold">Cliente</p>
                                    <p className="text-muted-foreground">{selectedRequest.clientName}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="font-semibold">Solicitante</p>
                                    <p className="text-muted-foreground">{selectedRequest.solicitante}</p>
                                </div>
                                 <div className="space-y-1">
                                    <p className="font-semibold">Fecha Solicitud</p>
                                    <p className="text-muted-foreground">{format(selectedRequest.createdAt.toDate(), 'PPP', { locale: es })}</p>
                                </div>
                                 <div className="space-y-1">
                                    <p className="font-semibold">Ubicación</p>
                                    <p className="text-muted-foreground">{selectedRequest.address}, {selectedRequest.commune}</p>
                                </div>
                                <div className="space-y-1">
                                    <p className="font-semibold">Fecha de Visita</p>
                                    <p className="text-muted-foreground">{selectedRequest.visitDate ? format(selectedRequest.visitDate.toDate(), 'PPP', { locale: es }) : 'N/A'}</p>
                                </div>
                                 <div className="space-y-1">
                                    <p className="font-semibold">Respuesta Requerida</p>
                                    <p className="text-muted-foreground">{selectedRequest.responseDate ? format(selectedRequest.responseDate.toDate(), 'PPP', { locale: es }) : 'N/A'}</p>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <h4 className="font-semibold">Descripción</h4>
                                <p className="text-sm text-muted-foreground border p-4 rounded-md bg-muted/50">{selectedRequest.description}</p>
                            </div>

                             {selectedRequest.itemizedRequest && selectedRequest.itemizedRequest.length > 0 && (
                                <div className="space-y-2">
                                    <h4 className="font-semibold">Itemizado Solicitado</h4>
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Actividad</TableHead>
                                                <TableHead>Unidad</TableHead>
                                                <TableHead className="text-right">Cantidad</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {selectedRequest.itemizedRequest.map((item, index) => (
                                                <TableRow key={index}>
                                                    <TableCell>{item.activity}</TableCell>
                                                    <TableCell>{item.unit}</TableCell>
                                                    <TableCell className="text-right">{item.quantity}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                             )}
                        </div>
                    )}
                </ScrollArea>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setIsDetailOpen(false)}>Cerrar</Button>
                    <Button onClick={handleExportPDF}><FileDown className="mr-2 h-4 w-4"/>Exportar PDF</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
  );
}
