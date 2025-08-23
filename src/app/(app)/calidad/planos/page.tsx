"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, Upload, MoreVertical, Eye, Download, FileClock, Copy } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const planos = [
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
    specialty: "Estructural",
    revision: "C",
    date: "2024-07-12",
    status: "Vigente",
  },
  {
    id: "PL-ARQ-002",
    name: "PL-ARQ-002 - Elevaciones",
    specialty: "Arquitectura",
    revision: "A",
    date: "2024-06-30",
    status: "Reemplazado",
  },
  {
    id: "PL-ELE-003",
    name: "PL-ELE-003 - Diagrama Unilineal",
    specialty: "Eléctrico",
    revision: "A",
    date: "2024-07-10",
    status: "Vigente",
  },
  {
    id: "PL-SAN-001",
    name: "PL-SAN-001 - Red de Agua Potable",
    specialty: "Sanitario",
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
          <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            Agregar Plano
          </Button>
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
                         <DropdownMenuItem onSelect={() => alert(`Creando nueva versión de ${plano.name}`)}>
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
    </div>
  );
}
