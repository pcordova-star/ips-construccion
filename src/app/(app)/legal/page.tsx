
"use client";

import * as React from "react";
import {
  collection,
  getDocs,
  query,
  Timestamp,
  QueryDocumentSnapshot,
  addDoc,
  doc,
  DocumentData,
  orderBy,
  updateDoc,
} from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";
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
  Download,
  Filter,
  Upload,
  FileCheck,
  AlertCircle,
  Loader2,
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
import { DatePicker } from "@/components/shared/date-picker";
import { format, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


type DocumentStatus = "Vigente" | "Próximo a Vencer" | "Vencido";

type LegalDocument = {
  id: string;
  name: string;
  type: string;
  entity: string;
  issueDate: Timestamp;
  expiryDate?: Timestamp;
  status: DocumentStatus;
  fileUrl?: string;
  fileName?: string;
};

const getStatus = (doc: Omit<LegalDocument, 'status' | 'id'>): DocumentStatus => {
    if (!doc.expiryDate) return "Vigente";

    const daysUntilExpiry = differenceInDays(doc.expiryDate.toDate(), new Date());

    if (daysUntilExpiry < 0) return "Vencido";
    if (daysUntilExpiry <= 30) return "Próximo a Vencer";
    
    return "Vigente";
}

const statusVariant: { [key in DocumentStatus]: { variant: "default" | "destructive" | "outline", icon: React.ElementType } } = {
  "Vigente": { variant: "default", icon: FileCheck },
  "Próximo a Vencer": { variant: "outline", icon: AlertCircle },
  "Vencido": { variant: "destructive", icon: AlertCircle },
};

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/png',
  'image/webp',
];


export default function LegalPage() {
  const [documents, setDocuments] = React.useState<LegalDocument[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const { toast } = useToast();
  const [documentType, setDocumentType] = React.useState("");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const fetchDocuments = React.useCallback(async () => {
    try {
      const docsCol = collection(db, "legalDocuments");
      const docSnapshot = await getDocs(query(docsCol, orderBy("issueDate", "desc")));
      const docsList = docSnapshot.docs.map(
        (d: QueryDocumentSnapshot<DocumentData>) => {
            const data = d.data() as Omit<LegalDocument, 'id' | 'status'>;
            return {
                id: d.id,
                ...data,
                status: getStatus(data),
            };
        }
      ) as LegalDocument[];
      setDocuments(docsList);
    } catch (error) {
      console.error("Error fetching legal documents:", error);
      toast({ title: "Error", description: "No se pudieron cargar los documentos.", variant: "destructive" });
    }
  }, [toast]);

  React.useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      setFileName(event.target.files[0].name);
    } else {
      setFileName(null);
    }
  };
  
  const handleAddDocument = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    
    const name = (form.elements.namedItem("name") as HTMLInputElement)?.value;
    const type = documentType;
    const entity = (form.elements.namedItem("entity") as HTMLInputElement)?.value;
    const issueDateStr = (form.elements.namedItem("issueDate") as HTMLInputElement)?.value;
    const expiryDateStr = (form.elements.namedItem("expiryDate") as HTMLInputElement)?.value;
    const file = fileInputRef.current?.files?.[0];

    if (!name || !type || !entity || !issueDateStr || !file) {
        toast({ title: "Campos incompletos", description: "Por favor, complete todos los campos y seleccione un archivo.", variant: "destructive" });
        return;
    }
    
    if (file.size > MAX_FILE_SIZE) {
      toast({ title: "Archivo demasiado grande", description: `El archivo no puede superar las 5MB.`, variant: "destructive"});
      return;
    }

    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      toast({ title: "Tipo de archivo no permitido", description: `Por favor, sube un documento (PDF, Word, Excel) o una imagen.`, variant: "destructive"});
      return;
    }

    setUploadProgress(0);

    try {
        const storageRef = ref(storage, `legalDocuments/${Date.now()}_${file.name}`);
        const uploadTask = uploadBytesResumable(storageRef, file);
        
        const fileUrl = await new Promise<string>((resolve, reject) => {
            uploadTask.on('state_changed', 
                (snapshot) => {
                    const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                    setUploadProgress(progress);
                }, 
                (error) => { reject(error); }, 
                async () => {
                    const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                    resolve(downloadURL);
                }
            );
        });

        const newDocData: Omit<LegalDocument, 'id' | 'status'> = {
            name,
            type,
            entity,
            issueDate: Timestamp.fromDate(new Date(issueDateStr)),
            fileUrl,
            fileName: file.name,
        };
        
        if (expiryDateStr) {
            newDocData.expiryDate = Timestamp.fromDate(new Date(expiryDateStr));
        }

        await addDoc(collection(db, "legalDocuments"), newDocData);
        await fetchDocuments();
        
        toast({ title: "Éxito", description: "Documento legal guardado correctamente." });
        
        setIsAddDialogOpen(false);
        form.reset();
        if (fileInputRef.current) fileInputRef.current.value = "";
        setFileName(null);
        setDocumentType("");

    } catch (e) {
        console.error("Error adding document: ", e);
        toast({ title: "Error", description: "No se pudo guardar el documento.", variant: "destructive"});
    } finally {
        setUploadProgress(null);
    }
  };

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Documentación Legal
        </h2>
        <p className="text-muted-foreground">
          Gestión centralizada de contratos, pólizas y permisos.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
                 <CardTitle>Listado de Documentos Legales</CardTitle>
                 <CardDescription>Registro de toda la documentación legal del proyecto y la empresa.</CardDescription>
            </div>
            <div className="flex flex-col md:flex-row md:items-center gap-2">
                <div className="relative">
                    <Filter className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Filtrar por nombre o entidad..." className="pl-8 w-full md:w-64"/>
                </div>
                <Dialog open={isAddDialogOpen} onOpenChange={(isOpen) => {
                  if (!isOpen) {
                    setFileName(null);
                    setDocumentType("");
                  }
                  setIsAddDialogOpen(isOpen);
                }}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Agregar Documento
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-2xl">
                        <form onSubmit={handleAddDocument}>
                            <DialogHeader>
                                <DialogTitle>Agregar Documento Legal</DialogTitle>
                                <DialogDescription>
                                    Completa los detalles para subir un nuevo documento.
                                </DialogDescription>
                            </DialogHeader>
                            <ScrollArea className="max-h-[70vh] p-1">
                            <div className="p-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                                    <div className="space-y-2 md:col-span-2">
                                        <Label htmlFor="name">Nombre del Documento</Label>
                                        <Input id="name" name="name" required placeholder="Ej: Contrato de Arriendo de Maquinaria"/>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="type">Tipo de Documento</Label>
                                        <Select onValueChange={setDocumentType} value={documentType}>
                                            <SelectTrigger id="type">
                                                <SelectValue placeholder="Selecciona un tipo" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="Contrato">Contrato</SelectItem>
                                                <SelectItem value="Póliza de Seguro">Póliza de Seguro</SelectItem>
                                                <SelectItem value="Permiso Municipal">Permiso Municipal</SelectItem>
                                                <SelectItem value="Certificado">Certificado</SelectItem>
                                                <SelectItem value="Boleta de Garantía">Boleta de Garantía</SelectItem>
                                                <SelectItem value="Otro">Otro</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="entity">Empresa / Persona Asociada</Label>
                                        <Input id="entity" name="entity" required placeholder="Ej: Maquinarias A&G"/>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="issueDate">Fecha de Emisión</Label>
                                        <DatePicker name="issueDate" className="w-full"/>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="expiryDate">Fecha de Vencimiento (Opcional)</Label>
                                        <DatePicker name="expiryDate" className="w-full"/>
                                    </div>
                                    <div className="space-y-2 md:col-span-2">
                                    <Label htmlFor="file-upload">Archivo del Documento</Label>
                                    <div className="flex items-center gap-2">
                                        <Label htmlFor="file-upload" className="w-full">
                                            <div className="flex items-center w-full justify-start font-normal cursor-pointer border rounded-md p-2 h-10 hover:bg-accent hover:text-accent-foreground">
                                                <Upload className="mr-2 h-4 w-4"/>
                                                <span>{fileName ? 'Cambiar archivo' : 'Seleccionar archivo...'}</span>
                                            </div>
                                        </Label>
                                        <Input id="file-upload" name="file" type="file" className="hidden" onChange={handleFileChange} ref={fileInputRef}/>
                                    </div>
                                    {fileName && <p className="text-xs text-muted-foreground mt-1">Archivo seleccionado: {fileName}</p>}
                                    </div>
                                    {uploadProgress !== null && (
                                        <div className="md:col-span-2">
                                            <Progress value={uploadProgress} />
                                            <p className="text-xs text-center mt-1 text-muted-foreground">Subiendo archivo...</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                            </ScrollArea>
                            <DialogFooter className="mt-4 p-4 pt-0">
                                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
                                <Button type="submit" disabled={uploadProgress !== null}>
                                    {uploadProgress !== null ? <Loader2 className="animate-spin mr-2"/> : null}
                                    Guardar Documento
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Documento</TableHead>
                <TableHead>Entidad</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Fecha Emisión</TableHead>
                <TableHead>Fecha Vencimiento</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map((doc) => {
                const statusInfo = statusVariant[doc.status];
                return (
                    <TableRow key={doc.id}>
                        <TableCell className="font-medium">{doc.name}</TableCell>
                        <TableCell>{doc.entity}</TableCell>
                        <TableCell>
                            <Badge variant="secondary">{doc.type}</Badge>
                        </TableCell>
                        <TableCell>{format(doc.issueDate.toDate(), "dd-MM-yyyy", { locale: es })}</TableCell>
                        <TableCell>{doc.expiryDate ? format(doc.expiryDate.toDate(), "dd-MM-yyyy", { locale: es }) : 'N/A'}</TableCell>
                        <TableCell>
                         <Badge variant={statusInfo.variant}>
                            <statusInfo.icon className="mr-2 h-4 w-4" />
                            {doc.status}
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
                             <DropdownMenuItem asChild>
                                <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                                <Download className="mr-2 h-4 w-4"/>Descargar
                                </a>
                              </DropdownMenuItem>
                            <DropdownMenuItem>Editar</DropdownMenuItem>
                            <DropdownMenuItem>Ver Historial</DropdownMenuItem>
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

    