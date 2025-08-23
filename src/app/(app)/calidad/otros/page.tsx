"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, Upload, MoreVertical, Eye, Download, FileClock, Copy, CalendarIcon } from "lucide-react";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


type Documento = {
  id: string;
  name: string;
  type: string;
  revision: string;
  date: string;
  status: "Vigente" | "Reemplazado" | "Obsoleto";
};

const initialDocumentos: Documento[] = [
  {
    id: "PROC-CAL-001",
    name: "PROC-CAL-001 - Procedimiento de Control de Hormigón",
    type: "Procedimiento",
    revision: "B",
    date: "2024-07-10",
    status: "Vigente",
  },
  {
    id: "REG-SEG-055",
    name: "REG-SEG-055 - Charla de Inducción",
    type: "Registro",
    revision: "A",
    date: "2024-07-22",
    status: "Vigente",
  },
];

const statusVariant: { [key: string]: "default" | "secondary" | "destructive" } = {
  "Vigente": "default",
  "Reemplazado": "secondary",
  "Obsoleto": "destructive",
}

export default function OtrosDocumentosPage() {
  const [documentos, setDocumentos] = React.useState<Documento[]>(initialDocumentos);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isVersionDialogOpen, setIsVersionDialogOpen] = React.useState(false);
  const [selectedDoc, setSelectedDoc] = React.useState<Documento | null>(null);

  const handleAddDoc = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const type = formData.get("type") as string;
    const revision = formData.get("revision") as string;
    const dateString = formData.get("date") as string;
    
    if(!name || !type || !revision || !dateString) return;

    const newDoc: Documento = {
      id: `DOC-${type.substring(0,3).toUpperCase()}-${(Math.random() * 1000).toFixed(0).padStart(3, '0')}`,
      name,
      type,
      revision,
      date: format(new Date(dateString), "yyyy-MM-dd"),
      status: "Vigente",
    };

    setDocumentos(prev => [...prev, newDoc].sort((a, b) => b.date.localeCompare(a.date)));
    setIsAddDialogOpen(false);
    form.reset();
  };

  const handleNewVersionSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedDoc) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const revision = formData.get("revision") as string;
    const dateString = formData.get("date") as string;
    
    if(!revision || !dateString) return;
    
    setDocumentos(prev => {
       const updatedDocs = prev.map(p => 
        p.id === selectedDoc.id ? { ...p, status: 'Reemplazado' as const } : p
      );
      
      const newVersion: Documento = {
        ...selectedDoc,
        id: `${selectedDoc.id}-v${revision}`,
        revision,
        status: 'Vigente' as const,
        date: format(new Date(dateString), 'yyyy-MM-dd'),
      };
      
      return [...updatedDocs, newVersion].sort((a, b) => b.date.localeCompare(a.date));
    });

    setIsVersionDialogOpen(false);
    setSelectedDoc(null);
  };
  
  const openVersionDialog = (doc: Documento) => {
    setSelectedDoc(doc);
    setIsVersionDialogOpen(true);
  }


  React.useEffect(() => {
    setDocumentos(prev => [...prev].sort((a,b) => b.date.localeCompare(a.date)));
  }, []);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Control de Documentos de Calidad
          </h2>
          <p className="text-muted-foreground">
            Gestión de procedimientos, registros y otros documentos según ISO 9001.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline">
            <Upload className="mr-2 h-4 w-4" />
            Subir Listado
          </Button>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <PlusCircle className="mr-2 h-4 w-4" />
                Agregar Documento
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Agregar Nuevo Documento</DialogTitle>
                <DialogDescription>
                  Completa los detalles para agregar un nuevo documento al sistema.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddDoc}>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name" className="text-right">
                      Nombre
                    </Label>
                    <Input id="name" name="name" className="col-span-3" required placeholder="Ej: REG-CAL-003 - Control..."/>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="type" className="text-right">
                      Tipo
                    </Label>
                    <Select name="type">
                      <SelectTrigger className="col-span-3">
                        <SelectValue placeholder="Selecciona el tipo" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Procedimiento">Procedimiento</SelectItem>
                        <SelectItem value="Registro">Registro</SelectItem>
                        <SelectItem value="Instructivo">Instructivo de Trabajo</SelectItem>
                        <SelectItem value="Plan">Plan de Calidad</SelectItem>
                        <SelectItem value="Manual">Manual</SelectItem>
                        <SelectItem value="Externo">Documento Externo</SelectItem>
                        <SelectItem value="Otro">Otro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                   <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="revision" className="text-right">
                      Revisión
                    </Label>
                    <Input id="revision" name="revision" className="col-span-3" required placeholder="Ej: A, B, C... o 1, 2, 3..."/>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="date" className="text-right">
                      Fecha
                    </Label>
                    <DatePicker name="date" />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit">Guardar Documento</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Listado Maestro de Documentos</CardTitle>
          <CardDescription>
            Aquí encontrarás la última versión de todos los documentos de calidad del proyecto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre del Documento</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Revisión</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documentos.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.name}</TableCell>
                  <TableCell>{doc.type}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-sm">
                      {doc.revision}
                    </Badge>
                  </TableCell>
                  <TableCell>{doc.date}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[doc.status] || "default"}>{doc.status}</Badge>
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
                        <DropdownMenuItem onSelect={() => alert(`Viendo detalles de ${doc.name}`)}>
                          <Eye className="mr-2 h-4 w-4" />
                          <span>Ver Detalles</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => alert(`Descargando ${doc.name}`)}>
                          <Download className="mr-2 h-4 w-4" />
                          <span>Descargar</span>
                        </DropdownMenuItem>
                         <DropdownMenuItem onSelect={() => openVersionDialog(doc)} disabled={doc.status !== 'Vigente'}>
                          <Copy className="mr-2 h-4 w-4" />
                          <span>Nueva Versión</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => alert(`Viendo historial de ${doc.name}`)}>
                          <FileClock className="mr-2 h-4 w-4" />
                          <span>Historial</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isVersionDialogOpen} onOpenChange={setIsVersionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Crear Nueva Versión</DialogTitle>
            <DialogDescription>
              Documento: {selectedDoc?.name}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleNewVersionSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="version-revision" className="text-right">
                  Nueva Revisión
                </Label>
                <Input 
                  id="version-revision" 
                  name="revision" 
                  className="col-span-3" 
                  required 
                  defaultValue={selectedDoc ? String.fromCharCode(selectedDoc.revision.charCodeAt(0) + 1) : ''}
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="version-date" className="text-right">
                  Fecha
                </Label>
                <DatePicker name="date" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsVersionDialogOpen(false)}>Cancelar</Button>
              <Button type="submit">Guardar Versión</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DatePicker({ name }: { name: string }) {
  const [date, setDate] = React.useState<Date | undefined>(new Date());
  const [isOpen, setIsOpen] = React.useState(false);

  const handleSelect = (selectedDate: Date | undefined) => {
    setDate(selectedDate);
    setIsOpen(false);
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn(
            "col-span-3 justify-start text-left font-normal",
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
