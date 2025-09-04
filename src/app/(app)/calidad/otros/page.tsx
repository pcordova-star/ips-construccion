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

type DocumentoStatus = "Vigente" | "Reemplazado" | "Obsoleto";

type Documento = {
  id: string;
  name: string;
  type: string;
  revision: string;
  date: Timestamp;
  status: DocumentoStatus;
};

const statusVariant: { [key in DocumentoStatus]: "default" | "secondary" | "destructive" } = {
  "Vigente": "default",
  "Reemplazado": "secondary",
  "Obsoleto": "destructive",
}

export default function OtrosDocumentosPage() {
  const [documentos, setDocumentos] = React.useState<Documento[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isVersionDialogOpen, setIsVersionDialogOpen] = React.useState(false);
  const [selectedDoc, setSelectedDoc] = React.useState<Documento | null>(null);

  const fetchDocumentos = React.useCallback(async () => {
    try {
      const docsCol = collection(db, "otrosDocumentos");
      const docSnapshot = await getDocs(query(docsCol, orderBy("date", "desc")));
      const docsList = docSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => ({
          id: doc.id,
          ...doc.data(),
        })
      ) as Documento[];
      setDocumentos(docsList);
    } catch (error) {
      console.error("Error fetching documents:", error);
    }
  }, []);

  React.useEffect(() => {
    fetchDocumentos();
  }, [fetchDocumentos]);


  const handleAddDoc = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const type = formData.get("type") as string;
    const revision = formData.get("revision") as string;
    const dateString = formData.get("date") as string;
    
    if(!name || !type || !revision || !dateString) return;

    try {
        const newDocData = {
          name,
          type,
          revision,
          date: Timestamp.fromDate(new Date(dateString)),
          status: "Vigente" as DocumentoStatus,
        };
        await addDoc(collection(db, "otrosDocumentos"), newDocData);
        await fetchDocumentos();
        setIsAddDialogOpen(false);
        form.reset();
    } catch (e) {
        console.error("Error adding document: ", e);
    }
  };

  const handleNewVersionSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedDoc) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const revision = formData.get("revision") as string;
    const dateString = formData.get("date") as string;
    
    if(!revision || !dateString) return;
    
    try {
        const oldDocRef = doc(db, "otrosDocumentos", selectedDoc.id);
        await updateDoc(oldDocRef, { status: "Reemplazado" });

        const newVersionData = {
            name: selectedDoc.name,
            type: selectedDoc.type,
            revision,
            status: 'Vigente' as DocumentoStatus,
            date: Timestamp.fromDate(new Date(dateString)),
        };
        await addDoc(collection(db, "otrosDocumentos"), newVersionData);

        await fetchDocumentos();
        setIsVersionDialogOpen(false);
        setSelectedDoc(null);
    } catch (e) {
        console.error("Error creating new version: ", e);
    }
  };
  
  const openVersionDialog = (doc: Documento) => {
    setSelectedDoc(doc);
    setIsVersionDialogOpen(true);
  }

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
              <ScrollArea className="max-h-[70vh] p-1">
              <form onSubmit={handleAddDoc} className="p-4">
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
                    <Select name="type" required>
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
                    <DatePicker name="date" className="col-span-3" />
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  <Button type="submit">Guardar Documento</Button>
                </DialogFooter>
              </form>
              </ScrollArea>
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
                  <TableCell>{format(doc.date.toDate(), "dd-MM-yyyy")}</TableCell>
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
