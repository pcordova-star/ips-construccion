
"use client";

import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  PlusCircle,
  Wrench,
  MoreVertical,
  History,
  Filter,
  Truck,
  CheckCircle,
  AlertCircle,
  Settings2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

type EquipmentStatus = "Operativo" | "En Mantenimiento" | "Requiere Calibración" | "Fuera de Servicio";

type Equipment = {
  id: string;
  name: string;
  category: string;
  serialNumber: string;
  location: string;
  status: EquipmentStatus;
  lastMaintenance: string;
  nextMaintenance: string;
};

const initialEquipment: Equipment[] = [
  {
    id: "EQ-001",
    name: "Excavadora CAT 320D",
    category: "Maquinaria Pesada",
    serialNumber: "CAT320D-12345",
    location: "Frente A",
    status: "Operativo",
    lastMaintenance: "2024-07-01",
    nextMaintenance: "2025-01-01",
  },
  {
    id: "EQ-002",
    name: "Grúa Torre Liebherr",
    category: "Maquinaria Pesada",
    serialNumber: "LH-54321",
    location: "Patio Central",
    status: "En Mantenimiento",
    lastMaintenance: "2024-07-20",
    nextMaintenance: "2024-08-20",
  },
  {
    id: "EQ-003",
    name: "Nivel Láser Topcon",
    category: "Herramienta de Medición",
    serialNumber: "TPC-98765",
    location: "Bodega de Calidad",
    status: "Requiere Calibración",
    lastMaintenance: "2024-01-15",
    nextMaintenance: "2024-07-15",
  },
   {
    id: "EQ-004",
    name: "Camión Tolva Volvo",
    category: "Transporte",
    serialNumber: "VOL-67890",
    location: "En Ruta",
    status: "Operativo",
    lastMaintenance: "2024-06-10",
    nextMaintenance: "2024-12-10",
  },
  {
    id: "EQ-005",
    name: "Generador Eléctrico",
    category: "Equipos Auxiliares",
    serialNumber: "GEN-11223",
    location: "Instalación de Faena",
    status: "Fuera de Servicio",
    lastMaintenance: "2024-05-30",
    nextMaintenance: "N/A",
  },
];

const statusVariant: { [key in EquipmentStatus]: { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ElementType, label: string } } = {
  "Operativo": { variant: "default", icon: CheckCircle, label: "Operativo" },
  "En Mantenimiento": { variant: "outline", icon: Wrench, label: "En Mantenimiento" },
  "Requiere Calibración": { variant: "destructive", icon: AlertCircle, label: "Requiere Calibración" },
  "Fuera de Servicio": { variant: "secondary", icon: AlertCircle, label: "Fuera de Servicio" },
};


export default function EquiposPage() {
  const [equipos, setEquipos] = React.useState<Equipment[]>(initialEquipment);

  const statusCounts = React.useMemo(() => {
    return equipos.reduce((acc, eq) => {
        acc[eq.status] = (acc[eq.status] || 0) + 1;
        return acc;
    }, {} as Record<EquipmentStatus, number>);
  }, [equipos]);

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Gestión de Equipos y Maquinaria
        </h2>
        <p className="text-muted-foreground">
          Control, mantenimiento y calibración de equipos según Norma ISO 9001.
        </p>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Equipos Operativos</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusCounts['Operativo'] || 0}</div>
            <p className="text-xs text-muted-foreground">
              Equipos listos para ser utilizados.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">En Mantenimiento</CardTitle>
            <Wrench className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusCounts['En Mantenimiento'] || 0}</div>
             <p className="text-xs text-muted-foreground">
              Equipos en revisión o reparación.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Requieren Calibración</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{statusCounts['Requiere Calibración'] || 0}</div>
            <p className="text-xs text-muted-foreground">
              Mediciones podrían no ser precisas.
            </p>
          </CardContent>
        </Card>
         <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Próximos Mantenimientos</CardTitle>
            <History className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">3</div>
             <p className="text-xs text-muted-foreground">
              En los próximos 30 días.
            </p>
          </CardContent>
        </Card>
      </div>

       <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
                 <CardTitle>Listado Maestro de Equipos</CardTitle>
            </div>
            <div className="flex flex-col md:flex-row md:items-center gap-2">
                <div className="relative">
                    <Filter className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Filtrar por nombre o serial..." className="pl-8 w-full md:w-64"/>
                </div>
                 <Button variant="outline">
                    <Settings2 className="mr-2 h-4 w-4" />
                    Registrar Mantenimiento
                </Button>
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Agregar Equipo
                </Button>
            </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Equipo</TableHead>
                <TableHead>Categoría</TableHead>
                <TableHead>N° Serie</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Último Mant.</TableHead>
                <TableHead>Próximo Mant.</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {equipos.map((equipo) => {
                const statusInfo = statusVariant[equipo.status];
                return (
                    <TableRow key={equipo.id}>
                        <TableCell className="font-medium">{equipo.name}</TableCell>
                        <TableCell>{equipo.category}</TableCell>
                        <TableCell>{equipo.serialNumber}</TableCell>
                        <TableCell>{equipo.location}</TableCell>
                        <TableCell>{equipo.lastMaintenance}</TableCell>
                        <TableCell>{equipo.nextMaintenance}</TableCell>
                        <TableCell>
                         <Badge variant={statusInfo.variant}>
                            <statusInfo.icon className="mr-1 h-3 w-3" />
                            {statusInfo.label}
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
                            <DropdownMenuItem>Ver Ficha</DropdownMenuItem>
                            <DropdownMenuItem>Registrar Mantenimiento</DropdownMenuItem>
                            <DropdownMenuItem>Ver Historial</DropdownMenuItem>
                            <DropdownMenuItem>Cambiar Estado</DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                        </TableCell>
                    </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
