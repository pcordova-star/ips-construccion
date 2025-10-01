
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
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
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
import { collection, getDocs, query, addDoc, updateDoc, doc, DocumentData, QueryDocumentSnapshot, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";

type PersonStatus = "Activo" | "Inactivo";

type Person = {
  id: string;
  name: string;
  rut: string;
  company: string;
  position: string;
  contact: string;
  status: PersonStatus;
};

const statusVariant: { [key in PersonStatus]: { variant: "default" | "secondary", label: string } } = {
  "Activo": { variant: "default", label: "Activo" },
  "Inactivo": { variant: "secondary", label: "Inactivo" },
};

export default function PersonalPage() {
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const { toast } = useToast();

  const fetchPersonnel = React.useCallback(async () => {
    try {
      const personnelCol = collection(db, "personnel");
      const personnelSnapshot = await getDocs(query(personnelCol, orderBy("name")));
      const personnelList = personnelSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => ({
          id: doc.id,
          ...doc.data(),
        })
      ) as Person[];
      setPersonnel(personnelList);
    } catch (error) {
      console.error("Error fetching personnel:", error);
      toast({ title: "Error", description: "No se pudo cargar la lista de personal.", variant: "destructive" });
    }
  }, [toast]);

  React.useEffect(() => {
    fetchPersonnel();
  }, [fetchPersonnel]);


  const activePersonnelCount = React.useMemo(() => {
    return personnel.filter(p => p.status === 'Activo').length;
  }, [personnel]);
  
  const subcontractorCompanies = React.useMemo(() => {
      const companies = personnel
        .filter(p => p.company.toLowerCase() !== 'constructora ips')
        .map(p => p.company);
      return new Set(companies).size;
  }, [personnel]);

  const handleAddPerson = async (event: React.FormEvent<HTMLFormElement>) => {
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
        const newPersonData = {
          name,
          rut: rut || '',
          company: company || '',
          position: position || '',
          contact: contact || '',
          status: "Activo" as PersonStatus,
        };
        await addDoc(collection(db, "personnel"), newPersonData);
        toast({ title: "Éxito", description: `Se ha registrado a ${name} en el sistema.`});
        await fetchPersonnel();
        setIsAddDialogOpen(false);
        form.reset();
        setSelectedFile(null);
    } catch (e) {
        console.error("Error adding person: ", e);
        toast({ title: "Error", description: "No se pudo registrar a la persona.", variant: "destructive"});
    }
  };

  const togglePersonStatus = async (person: Person) => {
    try {
        const personRef = doc(db, "personnel", person.id);
        const newStatus = person.status === "Activo" ? "Inactivo" : "Activo";
        await updateDoc(personRef, { status: newStatus });
        toast({ title: "Estado Actualizado", description: `El estado de ${person.name} ahora es ${newStatus}.`});
        await fetchPersonnel();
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

  return (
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
                <Dialog open={isAddDialogOpen} onOpenChange={(isOpen) => {
                  if (!isOpen) setSelectedFile(null);
                  setIsAddDialogOpen(isOpen);
                }}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Agregar Personal
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-2xl">
                        <DialogHeader>
                            <DialogTitle>Agregar Nuevo Personal</DialogTitle>
                            <DialogDescription>
                                Completa los detalles para registrar a una nueva persona.
                            </DialogDescription>
                        </DialogHeader>
                        <ScrollArea className="max-h-[70vh] p-1">
                        <form onSubmit={handleAddPerson} className="p-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nombre Completo</Label>
                                    <Input id="name" name="name" required />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="rut">RUT</Label>
                                    <Input id="rut" name="rut" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="company">Empresa</Label>
                                    <Input id="company" name="company" placeholder="Ej: Constructora IPS"/>
                                </div>
                                 <div className="space-y-2">
                                    <Label htmlFor="position">Cargo</Label>
                                    <Input id="position" name="position" placeholder="Ej: Carpintero, Eléctrico..."/>
                                </div>
                                 <div className="space-y-2">
                                    <Label htmlFor="contact">Teléfono de Contacto</Label>
                                    <Input id="contact" name="contact" type="tel" />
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
                                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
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
                <TableHead>Contacto</TableHead>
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
                        <TableCell>{person.contact}</TableCell>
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
                            <DropdownMenuItem>Ver Ficha</DropdownMenuItem>
                            <DropdownMenuItem>Editar</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => togglePersonStatus(person)}>Cambiar Estado</DropdownMenuItem>
                            <DropdownMenuItem>Ver Documentación</DropdownMenuItem>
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

    
