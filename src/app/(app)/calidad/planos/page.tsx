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


type Plano = {
  id: string;
  name: string;
  specialty: string;
  revision: string;
  date: string;
  status: "Vigente" | "Reemplazado" | "Obsoleto";
};

const initialPlanos: Plano[] = [
  {
    id: "PL-ARQ-001",
    name: "PL-ARQ-001 - Plantas Generales",
    specialty: "Arquitectura",
    revision: "B",
    date: "2024-07-15",
    status: "Vigente",
  },
  {
    id: "PL-EST-005",
    name: "PL-EST-005 - Fundaciones",
    specialty: "Cálculo",
    revision: "C",
    date: "2024-07-12",
    status: "Vigente",
  },
  {
    id: "PL-ARQ-002-A",
    name: "PL-ARQ-002 - Elevaciones",
    specialty: "Arquitectura",
    revision: "A",
    date: "2024-06-30",
    status: "Reemplazado",
  },
   {
    id: "PL-ARQ-002-B",
    name: "PL-ARQ-002 - Elevaciones",
    specialty: "Arquitectura",
    revision: "B",
    date: "2024-07-18",
    status: "Vigente",
  },
  {
    id: "PL-ELE-003",
    name: "PL-ELE-003 - Diagrama Unilineal",
    specialty: "Corrientes Débiles",
    revision: "A",
    date: "2024-07-10",
    status: "Vigente",
  },
  {
    id: "PL-SAN-001",
    name: "PL-SAN-001 - Red de Agua Potable",
    specialty: "Agua Potable",
    revision: "B",
    date: "2024-07-05",
    status: "Vigente",
  },
];

const statusVariant: { [key: string]: "default" | "secondary" | "destructive" } = {
  "Vigente": "default",
  "Reemplazado": "secondary",
  "Obsoleto": "destructive",
}

export default function PlanosPage() {
  const [planos, setPlanos] = React.useState<Plano[]>(initialPlanos);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isVersionDialogOpen, setIsVersionDialogOpen] = React.useState(false);
  const [selectedPlano, setSelectedPlano] = React.useState<Plano | null>(null);
  const [selectedSpecialty, setSelectedSpecialty] = React.useState("");

  const handleAddPlano = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    let specialty = formData.get("specialty") as string;
    const otherSpecialty = formData.get("otherSpecialty") as string;
    const revision = formData.get("revision") as string;
    const dateString = formData.get("date") as string;
    
    if (specialty === "Otros" && otherSpecialty) {
      specialty = otherSpecialty;
    }

    if(!name || !specialty || !revision || !dateString) return;

    const newPlano: Plano = {
      id: `PL-${specialty.substring(0,3).toUpperCase()}-${(Math.random() * 1000).toFixed(0).padStart(3, '0')}`,
      name,
      specialty,
      revision,
      date: format(new Date(dateString), "yyyy-MM-dd"),
      status: "Vigente",
    };

    setPlanos(prevPlanos => [...prevPlanos, newPlano].sort((a, b) => b.date.localeCompare(a.date)));
    setIsAddDialogOpen(false);
    setSelectedSpecialty("");
    form.reset();
  };

  const handleNewVersionSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedPlano) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const revision = formData.get("revision") as string;
    const dateString = formData.get("date") as string;
    
    if(!revision || !dateString) return;
    
    setPlanos(prevPlanos => {
       const updatedPlanos = prevPlanos.map(p => 
        p.id === selectedPlano.id ? { ...p, status: 'Reemplazado' as const } : p
      );
      
      const newVersion: Plano = {
        ...selectedPlano,
        id: `${selectedPlano.id}-v${revision}`,
        revision,
        status: 'Vigente' as const,
        date: format(new Date(dateString), 'yyyy-MM-dd'),
      };
      
      return [...updatedPlanos, newVersion].sort((a, b) => b.date.localeCompare(a.date));
    });

    setIsVersionDialogOpen(false);
    setSelectedPlano(null);
  };
  
  const openVersionDialog = (plano: Plano) => {
    setSelectedPlano(plano);
    setIsVersionDialogOpen(true);
  }


  React.useEffect(() => {
    setPlanos(prev => [...prev].sort((a,b) => b.date.localeCompare(a.date)));
  }, []);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Gestión de Planos
          </h2>
          <p className="text-muted-foreground">
            Administra, versiona y distribuye los planos del proyecto.
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline">
            <Upload className="mr-2 h-4 w-4" />
            Subir Listado
          </Button>
          <Dialog open={isAddDialogOpen} onOpenChange={(isOpen) => {
            setIsAddDialogOpen(isOpen);
            if (!isOpen) setSelectedSpecialty("");
          }}>
            <DialogTrigger asChild>
              <Button>
                <PlusCircle className="mr-2 h-4 w-4" />
                Agregar Plano
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Agregar Nuevo Plano</DialogTitle>
                <DialogDescription>
                  Completa los detalles para agregar un nuevo plano al listado maestro.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddPlano}>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name" className="text-right">
                      Nombre
                    </Label>
                    <Input id="name" name="name" className="col-span-3" required placeholder="Ej: PL-ARQ-003 - Cortes"/>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="specialty" className="text-right">
                      Especialidad
                    </Label>
                    <Select name="specialty" onValueChange={setSelectedSpecialty}>
                      <SelectTrigger className="col-span-3">
                        <SelectValue placeholder="Selecciona especialidad" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Cálculo">Cálculo</SelectItem>
                        <SelectItem value="Arquitectura">Arquitectura</SelectItem>
                        <SelectItem value="Aguas Lluvias">Aguas Lluvias</SelectItem>
                        <SelectItem value="Alcantarillado">Alcantarillado</SelectItem>
                        <SelectItem value="Corrientes Débiles">Corrientes Débiles</SelectItem>
                        <SelectItem value="Datos">Datos</SelectItem>
                        <SelectItem value="Agua Potable">Agua Potable</SelectItem>
                        <SelectItem value="Mecánica de Suelos">Mecánica de Suelos</SelectItem>
                        <SelectItem value="Paisajismo">Paisajismo</SelectItem>
                        <SelectItem value="Otros">Otros</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {selectedSpecialty === 'Otros' && (
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="otherSpecialty" className="text-right">
                            Otra
                        </Label>
                        <Input
                            id="otherSpecialty"
                            name="otherSpecialty"
                            className="col-span-3"
                            required
                            placeholder="Especifica la especialidad"
                        />
                    </div>
                  )}
                   <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="revision" className="text-right">
                      Revisión
                    </Label>
                    <Input id="revision" name="revision" className="col-span-3" required placeholder="Ej: A, B, C..."/>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="date" className="text-right">
                      Fecha
                    </Label>
                    <DatePicker name="date" />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit">Guardar Plano</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Listado Maestro de Planos</CardTitle>
          <CardDescription>
            Aquí encontrarás la última versión de todos los planos del proyecto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre del Plano</TableHead>
                <TableHead>Especialidad</TableHead>
                <TableHead>Revisión</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {planos.map((plano) => (
                <TableRow key={plano.id}>
                  <TableCell className="font-medium">{plano.name}</TableCell>
                  <TableCell>{plano.specialty}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-sm">
                      {plano.revision}
                    </Badge>
                  </TableCell>
                  <TableCell>{plano.date}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[plano.status] || "default"}>{plano.status}</Badge>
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
                        <DropdownMenuItem onSelect={() => alert(`Viendo detalles de ${plano.name}`)}>
                          <Eye className="mr-2 h-4 w-4" />
                          <span>Ver Detalles</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => alert(`Descargando ${plano.name}`)}>
                          <Download className="mr-2 h-4 w-4" />
                          <span>Descargar</span>
                        </DropdownMenuItem>
                         <DropdownMenuItem onSelect={() => openVersionDialog(plano)} disabled={plano.status !== 'Vigente'}>
                          <Copy className="mr-2 h-4 w-4" />
                          <span>Nueva Versión</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => alert(`Viendo historial de ${plano.name}`)}>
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
              Plano: {selectedPlano?.name}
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
                  defaultValue={selectedPlano ? String.fromCharCode(selectedPlano.revision.charCodeAt(0) + 1) : ''}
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
