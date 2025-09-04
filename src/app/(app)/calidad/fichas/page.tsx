"use client";

import * as React from "react";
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
import { format } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/shared/date-picker";
import { collection, getDocs, query, Timestamp, addDoc, updateDoc, doc, DocumentData, QueryDocumentSnapshot, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ScrollArea } from "@/components/ui/scroll-area";

type FichaStatus = "Vigente" | "Reemplazado" | "Obsoleto";

type Ficha = {
  id: string;
  name: string;
  specialty: string;
  revision: string;
  date: Timestamp;
  status: FichaStatus;
};

const statusVariant: { [key in FichaStatus]: "default" | "secondary" | "destructive" } = {
  "Vigente": "default",
  "Reemplazado": "secondary",
  "Obsoleto": "destructive",
}

export default function FichasPage() {
  const [fichas, setFichas] = React.useState<Ficha[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isVersionDialogOpen, setIsVersionDialogOpen] = React.useState(false);
  const [selectedFicha, setSelectedFicha] = React.useState<Ficha | null>(null);
  const [selectedSpecialty, setSelectedSpecialty] = React.useState("");

  const fetchFichas = React.useCallback(async () => {
    try {
      const fichasCol = collection(db, "fichas");
      const fichaSnapshot = await getDocs(query(fichasCol, orderBy("date", "desc")));
      const fichasList = fichaSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => ({
          id: doc.id,
          ...doc.data(),
        })
      ) as Ficha[];
      setFichas(fichasList);
    } catch (error) {
      console.error("Error fetching fichas:", error);
    }
  }, []);

  React.useEffect(() => {
    fetchFichas();
  }, [fetchFichas]);

  const handleAddFicha = async (event: React.FormEvent<HTMLFormElement>) => {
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

    try {
      const newFichaData = {
        name,
        specialty,
        revision,
        date: Timestamp.fromDate(new Date(dateString)),
        status: "Vigente" as FichaStatus,
      };
      await addDoc(collection(db, "fichas"), newFichaData);
      await fetchFichas();
      setIsAddDialogOpen(false);
      setSelectedSpecialty("");
      form.reset();
    } catch (e) {
      console.error("Error adding document: ", e);
    }
  };

  const handleNewVersionSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFicha) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const revision = formData.get("revision") as string;
    const dateString = formData.get("date") as string;
    
    if(!revision || !dateString) return;
    
    try {
      const oldFichaRef = doc(db, "fichas", selectedFicha.id);
      await updateDoc(oldFichaRef, { status: "Reemplazado" });

      const newVersionData = {
        name: selectedFicha.name,
        specialty: selectedFicha.specialty,
        revision,
        status: 'Vigente' as FichaStatus,
        date: Timestamp.fromDate(new Date(dateString)),
      };
      await addDoc(collection(db, "fichas"), newVersionData);

      await fetchFichas();
      setIsVersionDialogOpen(false);
      setSelectedFicha(null);
    } catch (e) {
      console.error("Error creating new version: ", e);
    }
  };
  
  const openVersionDialog = (ficha: Ficha) => {
    setSelectedFicha(ficha);
    setIsVersionDialogOpen(true);
  }

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Gestión de Fichas de Instrucción
          </h2>
          <p className="text-muted-foreground">
            Administra, versiona y distribuye las fichas de instrucción del proyecto.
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
                Agregar Ficha
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Agregar Nueva Ficha</DialogTitle>
                <DialogDescription>
                  Completa los detalles para agregar una nueva ficha al listado maestro.
                </DialogDescription>
              </DialogHeader>
              <ScrollArea className="max-h-[70vh] p-1">
              <form onSubmit={handleAddFicha} className="p-4">
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name" className="text-right">
                      Nombre
                    </Label>
                    <Input id="name" name="name" className="col-span-3" required placeholder="Ej: FI-TER-002 - Compactación"/>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="specialty" className="text-right">
                      Especialidad
                    </Label>
                    <Select name="specialty" onValueChange={setSelectedSpecialty} required>
                      <SelectTrigger className="col-span-3">
                        <SelectValue placeholder="Selecciona especialidad" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Obra Gruesa">Obra Gruesa</SelectItem>
                        <SelectItem value="Terminaciones">Terminaciones</SelectItem>
                        <SelectItem value="Instalaciones">Instalaciones</SelectItem>
                        <SelectItem value="Seguridad">Seguridad</SelectItem>
                        <SelectItem value="Calidad">Calidad</SelectItem>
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
                    <DatePicker name="date" className="col-span-3" />
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  <Button type="submit">Guardar Ficha</Button>
                </DialogFooter>
              </form>
              </ScrollArea>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Listado Maestro de Fichas</CardTitle>
          <CardDescription>
            Aquí encontrarás la última versión de todas las fichas del proyecto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre de la Ficha</TableHead>
                <TableHead>Especialidad</TableHead>
                <TableHead>Revisión</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fichas.map((ficha) => (
                <TableRow key={ficha.id}>
                  <TableCell className="font-medium">{ficha.name}</TableCell>
                  <TableCell>{ficha.specialty}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-sm">
                      {ficha.revision}
                    </Badge>
                  </TableCell>
                  <TableCell>{format(ficha.date.toDate(), "dd-MM-yyyy")}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[ficha.status] || "default"}>{ficha.status}</Badge>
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
                        <DropdownMenuItem onSelect={() => alert(`Viendo detalles de ${ficha.name}`)}>
                          <Eye className="mr-2 h-4 w-4" />
                          <span>Ver Detalles</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => alert(`Descargando ${ficha.name}`)}>
                          <Download className="mr-2 h-4 w-4" />
                          <span>Descargar</span>
                        </DropdownMenuItem>
                         <DropdownMenuItem onSelect={() => openVersionDialog(ficha)} disabled={ficha.status !== 'Vigente'}>
                          <Copy className="mr-2 h-4 w-4" />
                          <span>Nueva Versión</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => alert(`Viendo historial de ${ficha.name}`)}>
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
              Ficha: {selectedFicha?.name}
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
                  defaultValue={selectedFicha ? String.fromCharCode(selectedFicha.revision.charCodeAt(0) + 1) : ''}
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="version-date" className="text-right">
                  Fecha
                </Label>
                <DatePicker name="date" className="col-span-3" />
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
