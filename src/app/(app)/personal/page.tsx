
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
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  PlusCircle,
  MoreVertical,
  Filter,
  UserCheck,
  Building,
  Upload,
  UserCog,
  CalendarCheck,
  FileSignature,
  Edit,
  Loader2,
  FileText,
  Download,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { collection, getDocs, query, addDoc, updateDoc, doc, DocumentData, QueryDocumentSnapshot, orderBy, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { format } from "date-fns";

type PersonStatus = "Activo" | "Inactivo";

type Obra = {
    id: string;
    name: string;
};

type Person = {
  id: string;
  name: string;
  rut: string;
  company: string;
  position: string;
  contact: string;
  status: PersonStatus;
  obraId?: string;
  obraName?: string;
};

type LegalDocument = {
    id: string;
    fileName: string;
    fileUrl: string;
    createdAt: any;
};

const statusVariant: { [key in PersonStatus]: { variant: "default" | "secondary", label: string } } = {
  "Activo": { variant: "default", label: "Activo" },
  "Inactivo": { variant: "secondary", label: "Inactivo" },
};

export default function PersonalPage() {
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = React.useState(false);
  const [isDocsDialogOpen, setIsDocsDialogOpen] = React.useState(false);
  const [docsForPerson, setDocsForPerson] = React.useState<LegalDocument[]>([]);
  const [isDocsLoading, setIsDocsLoading] = React.useState(false);
  const [selectedPerson, setSelectedPerson] = React.useState<Person | null>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const { toast } = useToast();

  const fetchAllData = React.useCallback(async () => {
    try {
        const [personnelSnapshot, obrasSnapshot] = await Promise.all([
            getDocs(query(collection(db, "personnel"), orderBy("name"))),
            getDocs(query(collection(db, "obras"), orderBy("name")))
        ]);

        const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Obra[];
        setObras(obrasList);

        const personnelList = personnelSnapshot.docs.map(
            (doc: QueryDocumentSnapshot<DocumentData>) => {
                 const data = doc.data() as Omit<Person, 'obraName'>;
                 const obraName = obrasList.find(o => o.id === data.obraId)?.name;
                 return { ...data, id: doc.id, obraName: obraName };
            }
        ) as Person[];
        setPersonnel(personnelList);

    } catch (error) {
      console.error("Error fetching data:", error);
      toast({ title: "Error", description: "No se pudo cargar la lista de personal.", variant: "destructive" });
    }
  }, [toast]);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);


  const activePersonnelCount = React.useMemo(() => {
    return personnel.filter(p => p.status === 'Activo').length;
  }, [personnel]);
  
  const subcontractorCompanies = React.useMemo(() => {
      const companies = personnel
        .filter(p => p.company.toLowerCase() !== 'constructora ips')
        .map(p => p.company);
      return new Set(companies).size;
  }, [personnel]);

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const rut = formData.get("rut") as string;
    const company = formData.get("company") as string;
    const position = formData.get("position") as string;
    const contact = formData.get("contact") as string;

    if (!name) {
        toast({ title: "Campo Requerido", description: "El nombre del trabajador es obligatorio.", variant: "destructive"});
        return;
    }
    
    if (selectedFile) {
        console.log("Uploading file:", selectedFile.name);
        alert(`Archivo "${selectedFile.name}" seleccionado y listo para ser subido.`);
    }

    try {
        const personData = {
          name,
          rut: rut || '',
          company: company || '',
          position: position || '',
          contact: contact || '',
        };
        
        if (selectedPerson) {
             const personRef = doc(db, "personnel", selectedPerson.id);
             await updateDoc(personRef, personData);
             toast({ title: "Éxito", description: `Los datos de ${name} han sido actualizados.`});
        } else {
            await addDoc(collection(db, "personnel"), { ...personData, status: "Activo" });
            toast({ title: "Éxito", description: `Se ha registrado a ${name} en el sistema.`});
        }

        await fetchAllData();
        setIsFormDialogOpen(false);
        form.reset();
        setSelectedFile(null);
        setSelectedPerson(null);
    } catch (e) {
        console.error("Error saving person: ", e);
        toast({ title: "Error", description: "No se pudo guardar la información.", variant: "destructive"});
    }
  };

  const handleAssignObra = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedPerson) return;
    
    const formData = new FormData(event.currentTarget);
    const obraId = formData.get("obraId") as string;
    
    try {
        const personRef = doc(db, "personnel", selectedPerson.id);
        await updateDoc(personRef, {
            obraId: obraId === 'bodega' ? null : obraId
        });
        toast({ title: "Asignación Exitosa", description: `${selectedPerson.name} ha sido asignado.`});
        await fetchAllData();
        setIsAssignDialogOpen(false);
        setSelectedPerson(null);
    } catch (e) {
        console.error("Error assigning obra:", e);
        toast({ title: "Error", description: "No se pudo asignar la obra.", variant: "destructive"});
    }
  };

  const togglePersonStatus = async (person: Person) => {
    try {
        const personRef = doc(db, "personnel", person.id);
        const newStatus = person.status === "Activo" ? "Inactivo" : "Activo";
        await updateDoc(personRef, { status: newStatus });
        toast({ title: "Estado Actualizado", description: `El estado de ${person.name} ahora es ${newStatus}.`});
        await fetchAllData();
    } catch (e) {
        console.error("Error updating person status: ", e);
        toast({ title: "Error", description: "No se pudo actualizar el estado de la persona.", variant: "destructive"});
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
        setSelectedFile(event.target.files[0]);
    } else {
        setSelectedFile(null);
    }
  };

  const openDocsDialog = async (person: Person) => {
    setSelectedPerson(person);
    setIsDocsDialogOpen(true);
    setIsDocsLoading(true);
    try {
        if (!person.rut) {
            setDocsForPerson([]);
            return;
        }
        // Assuming file name contains RUT, e.g., "Contrato_Juan_Perez_12345678-9.pdf"
        const docsQuery = query(collection(db, "legalDocuments"), where("fileName", "==", `Contrato_${person.name.replace(/ /g, '_')}.pdf`));
        const snapshot = await getDocs(docsQuery);
        const docsList = snapshot.docs.map(d => ({...d.data(), id: d.id}) as LegalDocument);
        setDocsForPerson(docsList);
    } catch(error) {
        console.error("Error fetching documents for person:", error);
        toast({ title: "Error", description: "No se pudo buscar la documentación.", variant: "destructive"});
    } finally {
        setIsDocsLoading(false);
    }
  };
  
  const openAssignDialog = (person: Person) => {
    setSelectedPerson(person);
    setIsAssignDialogOpen(true);
  };

  const openFormDialog = (person: Person | null) => {
    setSelectedPerson(person);
    setIsFormDialogOpen(true);
  }

  return (
    <>
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Gestión de Personal
        </h2>
        <p className="text-muted-foreground">
          Administra el personal propio y de subcontratos acreditado en la obra.
        </p>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Personal Activo</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activePersonnelCount}</div>
            <p className="text-xs text-muted-foreground">
              Total de trabajadores en faena.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Empresas Subcontratistas</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{subcontractorCompanies}</div>
             <p className="text-xs text-muted-foreground">
              Empresas externas con personal en obra.
            </p>
          </CardContent>
        </Card>
         <Card asChild className="hover:shadow-md transition-colors cursor-pointer">
            <Link href="/personal/asistencia">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Control de Asistencia</CardTitle>
                    <CalendarCheck className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <p className="text-xs text-muted-foreground">
                    Registra la asistencia diaria del personal por obra y genera informes.
                    </p>
                </CardContent>
            </Link>
        </Card>
         <Card asChild className="hover:shadow-md transition-colors cursor-pointer">
            <Link href="/personal/contratos">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Generar Contrato</CardTitle>
                    <FileSignature className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <p className="text-xs text-muted-foreground">
                        Crea y exporta contratos de trabajo en formato PDF.
                    </p>
                </CardContent>
            </Link>
        </Card>
      </div>

       <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
                 <CardTitle>Listado Maestro de Personal</CardTitle>
                 <CardDescription>Registro de todo el personal con acceso a la obra.</CardDescription>
            </div>
            <div className="flex flex-col md:flex-row md:items-center gap-2">
                <div className="relative">
                    <Filter className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Filtrar por nombre, RUT o empresa..." className="pl-8 w-full md:w-64"/>
                </div>
                <Dialog open={isFormDialogOpen} onOpenChange={(isOpen) => {
                  if (!isOpen) {
                    setSelectedFile(null);
                    setSelectedPerson(null);
                  }
                  setIsFormDialogOpen(isOpen);
                }}>
                    <DialogTrigger asChild>
                        <Button onClick={() => openFormDialog(null)}>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Agregar Personal
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>{selectedPerson ? "Editar" : "Agregar Nuevo"} Personal</DialogTitle>
                            <DialogDescription>
                                {selectedPerson ? "Modifica los detalles del trabajador." : "Completa los detalles para registrar a una nueva persona."}
                            </DialogDescription>
                        </DialogHeader>
                        <ScrollArea className="max-h-[70vh] p-1">
                        <form onSubmit={handleFormSubmit}>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nombre Completo</Label>
                                    <Input id="name" name="name" required defaultValue={selectedPerson?.name}/>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="rut">RUT</Label>
                                    <Input id="rut" name="rut" defaultValue={selectedPerson?.rut} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="company">Empresa</Label>
                                    <Input id="company" name="company" placeholder="Ej: Constructora IPS" defaultValue={selectedPerson?.company}/>
                                </div>
                                 <div className="space-y-2">
                                    <Label htmlFor="position">Cargo</Label>
                                    <Input id="position" name="position" placeholder="Ej: Carpintero, Eléctrico..." defaultValue={selectedPerson?.position}/>
                                </div>
                                 <div className="space-y-2">
                                    <Label htmlFor="contact">Teléfono de Contacto</Label>
                                    <Input id="contact" name="contact" type="tel" defaultValue={selectedPerson?.contact}/>
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="documentation">Documentación (Contrato, ODI, etc.)</Label>
                                  <div className="flex items-center gap-2">
                                    <Button asChild variant="outline" className="w-full justify-start font-normal">
                                        <Label htmlFor="file-upload" className="cursor-pointer">
                                            <Upload className="mr-2 h-4 w-4"/>
                                            {selectedFile ? 'Cambiar archivo' : 'Seleccionar archivo'}
                                        </Label>
                                    </Button>
                                    <Input id="file-upload" type="file" className="hidden" onChange={handleFileChange}/>
                                  </div>
                                   {selectedFile && <p className="text-xs text-muted-foreground mt-1">Archivo seleccionado: {selectedFile.name}</p>}
                                </div>
                            </div>
                            <DialogFooter className="mt-4">
                                <Button type="button" variant="outline" onClick={() => setIsFormDialogOpen(false)}>Cancelar</Button>
                                <Button type="submit">Guardar</Button>
                            </DialogFooter>
                        </form>
                        </ScrollArea>
                    </DialogContent>
                </Dialog>
            </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>RUT</TableHead>
                <TableHead>Empresa</TableHead>
                <TableHead>Cargo</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {personnel.map((person) => {
                const statusInfo = statusVariant[person.status];
                return (
                    <TableRow key={person.id}>
                        <TableCell className="font-medium">{person.name}</TableCell>
                        <TableCell>{person.rut}</TableCell>
                        <TableCell>{person.company}</TableCell>
                        <TableCell>{person.position}</TableCell>
                        <TableCell>
                            <Badge variant={person.obraId ? "default" : "secondary"}>
                                {person.obraName || "Bodega Central"}
                            </Badge>
                        </TableCell>
                        <TableCell>
                         <Badge variant={statusInfo.variant}>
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
                                <DropdownMenuItem onSelect={() => openFormDialog(person)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Editar
                                </DropdownMenuItem>
                                <DropdownMenuSeparator/>
                                <DropdownMenuItem onClick={() => openAssignDialog(person)}>
                                    <UserCog className="mr-2 h-4 w-4"/>
                                    Asignar a Obra
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => togglePersonStatus(person)}>Cambiar Estado</DropdownMenuItem>
                                <DropdownMenuSeparator/>
                                <DropdownMenuItem onClick={() => openDocsDialog(person)}>
                                  <FileText className="mr-2 h-4 w-4"/>
                                  Ver Documentación
                                </DropdownMenuItem>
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
      
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
          <DialogContent>
              <DialogHeader>
                <DialogTitle>Asignar a Obra</DialogTitle>
                <DialogDescription>
                    Selecciona la obra a la que deseas asignar a <span className="font-bold">{selectedPerson?.name}</span>.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAssignObra}>
                <div className="py-4">
                    <Label htmlFor="obraId">Obra de Destino</Label>
                    <Select name="obraId" required defaultValue={selectedPerson?.obraId || 'bodega'}>
                        <SelectTrigger id="obraId">
                            <SelectValue placeholder="Selecciona una obra..." />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="bodega">Bodega Central</SelectItem>
                            {obras.map(obra => (
                                <SelectItem key={obra.id} value={obra.id}>{obra.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsAssignDialogOpen(false)}>Cancelar</Button>
                    <Button type="submit">Guardar Asignación</Button>
                </DialogFooter>
              </form>
          </DialogContent>
      </Dialog>
      
      <Dialog open={isDocsDialogOpen} onOpenChange={setIsDocsDialogOpen}>
          <DialogContent>
              <DialogHeader>
                  <DialogTitle>Documentación de {selectedPerson?.name}</DialogTitle>
                  <DialogDescription>
                      Listado de documentos legales asociados a este trabajador.
                  </DialogDescription>
              </DialogHeader>
              <div className="py-4">
                  {isDocsLoading ? (
                      <div className="flex items-center justify-center h-24">
                          <Loader2 className="h-6 w-6 animate-spin"/>
                      </div>
                  ) : docsForPerson.length > 0 ? (
                      <ul className="space-y-2">
                          {docsForPerson.map(doc => (
                              <li key={doc.id} className="flex items-center justify-between rounded-md border p-3">
                                  <div className="flex items-center gap-3">
                                      <FileText className="h-5 w-5 text-muted-foreground"/>
                                      <div>
                                          <p className="font-medium">{doc.fileName}</p>
                                          <p className="text-xs text-muted-foreground">Subido: {doc.createdAt ? format(doc.createdAt.toDate(), 'dd-MM-yyyy') : 'N/A'}</p>
                                      </div>
                                  </div>
                                  <Button asChild variant="outline" size="sm">
                                      <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                                          <Download className="mr-2 h-3 w-3"/>
                                          Descargar
                                      </a>
                                  </Button>
                              </li>
                          ))}
                      </ul>
                  ) : (
                      <p className="text-center text-muted-foreground py-8">
                          No se encontró documentación para este trabajador.
                      </p>
                  )}
              </div>
              <DialogFooter>
                  <Button variant="outline" onClick={() => setIsDocsDialogOpen(false)}>Cerrar</Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>
    </>
  );
}
