"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  PlusCircle,
  MoreVertical,
  Eye,
  Send,
  CheckCircle,
  MessageCircle,
  Archive,
  Upload,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { DatePicker } from "@/components/shared/date-picker";
import { collection, getDocs, query, Timestamp, addDoc, updateDoc, doc, DocumentData, QueryDocumentSnapshot, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ScrollArea } from "@/components/ui/scroll-area";

type RDIStatus = "Abierto" | "Respondido" | "Cerrado";

type RDI = {
  id: string;
  correlative: number;
  subject: string;
  requester: string;
  recipient: string;
  requestDate: Timestamp;
  responseDeadline: Timestamp;
  status: RDIStatus;
  responseDate?: Timestamp;
  description: string;
};

const statusVariant: { [key in RDIStatus]: { variant: "outline" | "default" | "secondary"; icon: React.ElementType } } = {
  Abierto: { variant: "outline", icon: MessageCircle },
  Respondido: { variant: "default", icon: CheckCircle },
  Cerrado: { variant: "secondary", icon: Archive },
};

export default function RDIPage() {
  const [rdis, setRdis] = React.useState<RDI[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  
  const fetchRdis = React.useCallback(async () => {
    try {
      const rdisCol = collection(db, "rdis");
      const rdiSnapshot = await getDocs(query(rdisCol, orderBy("correlative", "desc")));
      const rdisList = rdiSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => ({
          id: doc.id,
          ...doc.data(),
        })
      ) as RDI[];
      setRdis(rdisList);
    } catch (error) {
      console.error("Error fetching RDI's:", error);
    }
  }, []);

  React.useEffect(() => {
    fetchRdis();
  }, [fetchRdis]);

  const handleAddRDI = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const subject = formData.get("subject") as string;
    const requester = formData.get("requester") as string;
    const recipient = formData.get("recipient") as string;
    const responseDeadlineStr = formData.get("responseDeadline") as string;
    const description = formData.get("description") as string;

    if (!subject || !requester || !description || !recipient || !responseDeadlineStr) return;

    const nextCorrelative = rdis.length > 0 ? Math.max(...rdis.map(r => r.correlative)) + 1 : 1;

    try {
        const newRdiData = {
          correlative: nextCorrelative,
          subject,
          requester,
          recipient,
          requestDate: Timestamp.now(),
          responseDeadline: Timestamp.fromDate(new Date(responseDeadlineStr)),
          status: "Abierto" as RDIStatus,
          description,
        };
        await addDoc(collection(db, "rdis"), newRdiData);
        await fetchRdis();
        setIsAddDialogOpen(false);
        form.reset();
        alert(`RDI "${subject}" creado y guardado en la base de datos.`);
    } catch(e) {
        console.error("Error adding RDI: ", e);
    }
  };

  const updateRdiStatus = async (rdi: RDI, status: RDIStatus) => {
    try {
        const rdiRef = doc(db, "rdis", rdi.id);
        const updateData: any = { status };
        if (status === "Respondido" || status === "Cerrado") {
            updateData.responseDate = Timestamp.now();
        }
        await updateDoc(rdiRef, updateData);
        await fetchRdis();
    } catch (e) {
        console.error(`Error updating RDI status: `, e);
    }
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Gestión de RDI (Requerimiento de Información)
          </h2>
          <p className="text-muted-foreground">
            Crea, envía y gestiona las solicitudes de información al mandante.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <PlusCircle className="mr-2 h-4 w-4" />
                Crear RDI
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-3xl">
              <DialogHeader>
                <DialogTitle>Nuevo Requerimiento de Información</DialogTitle>
                <DialogDescription>
                  Completa el formulario para generar un nuevo RDI.
                </DialogDescription>
              </DialogHeader>
              <ScrollArea className="max-h-[70vh] p-1">
              <form onSubmit={handleAddRDI} className="p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                  <div className="md:col-span-2">
                      <Label htmlFor="subject">Asunto</Label>
                      <Input id="subject" name="subject" required placeholder="Ej: Consulta sobre materialidad de tabiques" />
                  </div>
                  <div>
                      <Label htmlFor="requester">Solicitante</Label>
                      <Input id="requester" name="requester" required placeholder="Tu nombre/cargo"/>
                  </div>
                  <div>
                      <Label htmlFor="recipient">Destinatario</Label>
                      <Input id="recipient" name="recipient" required placeholder="Nombre/cargo del destinatario"/>
                  </div>
                   <div className="md:col-span-2">
                      <Label htmlFor="description">Descripción del Problema y Contexto</Label>
                      <Textarea id="description" name="description" className="min-h-32" required placeholder="Describe claramente tu consulta, el contexto y la información que necesitas."/>
                  </div>
                  <div>
                      <Label htmlFor="responseDeadline">Plazo de Respuesta</Label>
                      <DatePicker name="responseDeadline" className="w-full" />
                  </div>
                   <div>
                      <Label>Documentación de Respaldo</Label>
                       <Button type="button" variant="outline" className="w-full justify-start text-left font-normal">
                          <Upload className="mr-2 h-4 w-4" />
                          Adjuntar Archivos (próximamente)
                       </Button>
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit">
                    <Send className="mr-2 h-4 w-4" />
                    Guardar RDI
                  </Button>
                </DialogFooter>
              </form>
              </ScrollArea>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Listado Maestro de RDI</CardTitle>
          <CardDescription>
            Historial y estado de todos los RDI del proyecto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N°</TableHead>
                <TableHead>Asunto</TableHead>
                <TableHead>Solicitante</TableHead>
                <TableHead>Destinatario</TableHead>
                <TableHead>Fecha Solicitud</TableHead>
                <TableHead>Plazo Respuesta</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rdis.map((rdi) => {
                  const statusInfo = statusVariant[rdi.status];
                  return (
                    <TableRow key={rdi.id}>
                      <TableCell className="font-medium">
                        {rdi.correlative.toString().padStart(3, "0")}
                      </TableCell>
                      <TableCell>{rdi.subject}</TableCell>
                      <TableCell>{rdi.requester}</TableCell>
                      <TableCell>{rdi.recipient}</TableCell>
                      <TableCell>{format(rdi.requestDate.toDate(), "dd-MM-yyyy")}</TableCell>
                      <TableCell>{format(rdi.responseDeadline.toDate(), "dd-MM-yyyy")}</TableCell>
                      <TableCell>
                        <Badge variant={statusInfo.variant}>
                            <statusInfo.icon className="mr-1 h-3 w-3" />
                            {rdi.status}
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
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => alert(`Viendo RDI ${rdi.id}`)}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              <span>Ver Detalle</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={rdi.status !== "Abierto"}
                              onSelect={() => updateRdiStatus(rdi, "Respondido")}
                            >
                              <CheckCircle className="mr-2 h-4 w-4" />
                              <span>Marcar como Respondido</span>
                            </DropdownMenuItem>
                             <DropdownMenuItem
                              disabled={rdi.status === "Cerrado"}
                              onSelect={() => updateRdiStatus(rdi, "Cerrado")}
                            >
                              <Archive className="mr-2 h-4 w-4" />
                              <span>Cerrar RDI</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
