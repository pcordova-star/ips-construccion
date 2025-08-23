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
  XCircle,
  CalendarIcon,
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";

type RDIStatus = "Abierto" | "Respondido" | "Cerrado";

type RDI = {
  id: string;
  correlative: number;
  subject: string;
  requester: string;
  recipient: string;
  requestDate: string;
  responseDeadline: string;
  status: RDIStatus;
  responseDate?: string;
  description: string;
};

const initialRDIs: RDI[] = [
  {
    id: "RDI-001",
    correlative: 1,
    subject: "Consulta sobre especificación de acero en vigas",
    requester: "Jefe de Terreno",
    recipient: "Calculista",
    requestDate: "2024-07-20",
    responseDeadline: "2024-07-25",
    status: "Respondido",
    responseDate: "2024-07-22",
    description: "Se solicita aclarar la especificación del acero a utilizar en las vigas principales del segundo nivel, según plano E-05."
  },
  {
    id: "RDI-002",
    correlative: 2,
    subject: "Duda sobre trazado de cañerías en planta 2",
    requester: "Jefe de Instalaciones",
    recipient: "Arquitecto",
    requestDate: "2024-07-21",
    responseDeadline: "2024-07-26",
    status: "Abierto",
    description: "Existe una interferencia entre el trazado de aguas servidas y las fundaciones de tabiques en el sector B de la segunda planta."
  },
  {
    id: "RDI-003",
    correlative: 3,
    subject: "Confirmación de color de pintura para fachada",
    requester: "Jefe de Obra",
    recipient: "Arquitecto",
    requestDate: "2024-07-18",
    responseDeadline: "2024-07-22",
    status: "Cerrado",
    responseDate: "2024-07-19",
    description: "Se necesita confirmación final para el código de color de la pintura exterior de la fachada norte."
  },
];

const statusVariant: { [key in RDIStatus]: { variant: "outline" | "default" | "secondary"; icon: React.ElementType } } = {
  Abierto: { variant: "outline", icon: MessageCircle },
  Respondido: { variant: "default", icon: CheckCircle },
  Cerrado: { variant: "secondary", icon: Archive },
};

export default function RDIPage() {
  const [rdis, setRdis] = React.useState<RDI[]>(initialRDIs);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);

  const handleAddRDI = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const subject = formData.get("subject") as string;
    const requester = formData.get("requester") as string;
    const recipient = formData.get("recipient") as string;
    const responseDeadline = formData.get("responseDeadline") as string;
    const description = formData.get("description") as string;

    if (!subject || !requester || !description || !recipient || !responseDeadline) return;

    const nextCorrelative = rdis.length > 0 ? Math.max(...rdis.map(r => r.correlative)) + 1 : 1;

    const newRDI: RDI = {
      id: `RDI-${nextCorrelative.toString().padStart(3, "0")}`,
      correlative: nextCorrelative,
      subject,
      requester,
      recipient,
      requestDate: format(new Date(), "yyyy-MM-dd"),
      responseDeadline: format(new Date(responseDeadline), "yyyy-MM-dd"),
      status: "Abierto",
      description,
    };

    setRdis((prevRDIs) =>
      [...prevRDIs, newRDI].sort((a, b) => b.correlative - a.correlative)
    );
    setIsAddDialogOpen(false);
    form.reset();

    // Placeholder for email sending logic
    alert(`RDI "${subject}" creado y listo para ser enviado (simulación).`);
  };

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
                  Completa el formulario para generar un nuevo RDI. La generación de PDF y el envío por correo se implementarán a futuro.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddRDI}>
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
                      <DatePicker name="responseDeadline"/>
                  </div>
                   <div>
                      <Label>Documentación de Respaldo</Label>
                       <Button type="button" variant="outline" className="w-full justify-start text-left font-normal">
                          <Upload className="mr-2 h-4 w-4" />
                          Adjuntar Archivos (próximamente)
                       </Button>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit">
                    <Send className="mr-2 h-4 w-4" />
                    Guardar RDI
                  </Button>
                </DialogFooter>
              </form>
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
              {rdis
                .sort((a, b) => b.correlative - a.correlative)
                .map((rdi) => {
                  const statusInfo = statusVariant[rdi.status];
                  return (
                    <TableRow key={rdi.id}>
                      <TableCell className="font-medium">
                        {rdi.correlative.toString().padStart(3, "0")}
                      </TableCell>
                      <TableCell>{rdi.subject}</TableCell>
                      <TableCell>{rdi.requester}</TableCell>
                      <TableCell>{rdi.recipient}</TableCell>
                      <TableCell>{rdi.requestDate}</TableCell>
                      <TableCell>{rdi.responseDeadline}</TableCell>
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
                              onSelect={() => alert(`Cerrando RDI ${rdi.id}`)}
                            >
                              <CheckCircle className="mr-2 h-4 w-4" />
                              <span>Marcar como Respondido</span>
                            </DropdownMenuItem>
                             <DropdownMenuItem
                              disabled={rdi.status === "Cerrado"}
                              onSelect={() => alert(`Cerrando RDI ${rdi.id}`)}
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

function DatePicker({ name }: { name: string }) {
  const [date, setDate] = React.useState<Date | undefined>(new Date());
  const [isOpen, setIsOpen] = React.useState(false);

  const handleSelect = (selectedDate: Date | undefined) => {
    setDate(selectedDate);
    setIsOpen(false);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn(
            "w-full justify-start text-left font-normal",
            !date && "text-muted-foreground"
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {date ? (
            format(date, "PPP", { locale: es })
          ) : (
            <span>Selecciona una fecha</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleSelect}
          initialFocus
          locale={es}
        />
        <input type="hidden" name={name} value={date?.toISOString() || ""} />
      </PopoverContent>
    </Popover>
  );
}
