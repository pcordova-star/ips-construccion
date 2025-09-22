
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
import { getStorage, ref, uploadBytesResumable, getDownloadURL, UploadTask } from "firebase/storage";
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
  Download,
  Filter,
  Upload,
  Loader2,
  File,
  Check,
  X,
} from "lucide-react";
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
import { format, differenceInDays } from "date-fns";
import { es } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type LegalDocumentStatus = "Vigente" | "Próximo a Vencer" | "Vencido";

type LegalDocument = {
  id: string;
  name: string;
  type: string;
  entity: string;
  issueDate: Timestamp;
  expiryDate?: Timestamp;
  fileUrl: string;
  fileName: string;
  status: LegalDocumentStatus;
};

const getStatus = (doc: Omit<LegalDocument, 'status'>): LegalDocumentStatus => {
    if (!doc.expiryDate) {
        return "Vigente";
    }
    const daysUntilExpiry = differenceInDays(doc.expiryDate.toDate(), new Date());
    if (daysUntilExpiry < 0) {
        return "Vencido";
    }
    if (daysUntilExpiry <= 30) {
        return "Próximo a Vencer";
    }
    return "Vigente";
};

const statusVariant: { [key in LegalDocumentStatus]: { variant: "default" | "destructive" | "outline" } } = {
  "Vigente": { variant: "default" },
  "Próximo a Vencer": { variant: "outline" },
  "Vencido": { variant: "destructive" },
};


export default function LegalPage() {
  const [documents, setDocuments] = React.useState<LegalDocument[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [fileToUpload, setFileToUpload] = React.useState<File | null>(null);
  const [uploadTask, setUploadTask] = React.useState<UploadTask | null>(null);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  
  const { toast } = useToast();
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
      setFileToUpload(event.target.files[0]);
    } else {
      setFileToUpload(null);
    }
  };
  
  const resetDialogState = () => {
      setIsAddDialogOpen(false);
      setFileToUpload(null);
      setUploadProgress(null);
      setUploadTask(null);
      if (fileInputRef.current) {
          fileInputRef.current.value = "";
      }
  }
  
  const handleCancelUpload = () => {
      if (uploadTask) {
          uploadTask.cancel();
      }
      resetDialogState();
  }

  const handleAddDocument = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    if (!fileToUpload) {
        toast({ title: "Archivo no seleccionado", description: "Por favor, seleccione un archivo para subir.", variant: "destructive" });
        return;
    }
    
    const storageRef = ref(storage, `legalDocuments/${Date.now()}_${fileToUpload.name}`);
    const task = uploadBytesResumable(storageRef, fileToUpload);
    setUploadTask(task);

    task.on('state_changed', 
        (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setUploadProgress(progress);
        },
        (error) => {
             console.error("Upload error:", error);
             toast({ title: "Error al subir", description: `No se pudo subir el archivo: ${error.message}`, variant: "destructive"});
             resetDialogState();
        },
        async () => {
            try {
                const downloadURL = await getDownloadURL(task.snapshot.ref);
                const newDocData: Omit<LegalDocument, 'id' | 'status'> = {
                    fileUrl: downloadURL,
                    fileName: fileToUpload.name,
                    name: 'Documento Legal', // Placeholder
                    type: 'Varios', // Placeholder
                    entity: 'N/A', // Placeholder
                    issueDate: Timestamp.now(),
                };
                
                await addDoc(collection(db, "legalDocuments"), newDocData);
                
                await fetchDocuments();
                toast({ title: "Éxito", description: "Documento legal guardado correctamente." });
                resetDialogState();
            } catch (dbError) {
                 console.error("Firestore error:", dbError);
                 toast({ title: "Error de Base de Datos", description: "El archivo se subió, pero no se pudo guardar el registro.", variant: "destructive"});
                 resetDialogState();
            }
        }
    );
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
                    <Input placeholder="Filtrar por nombre de archivo..." className="pl-8 w-full md:w-64"/>
                </div>
                <Dialog open={isAddDialogOpen} onOpenChange={(isOpen) => {
                  if (!isOpen) resetDialogState();
                  else setIsAddDialogOpen(true);
                }}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Agregar Documento
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-md">
                        <form onSubmit={handleAddDocument}>
                            <DialogHeader>
                                <DialogTitle>Agregar Documento Legal</DialogTitle>
                                <DialogDescription>
                                    Selecciona un archivo para subir al sistema.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="p-4">
                                <div className="grid grid-cols-1 gap-4 py-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="file-upload">Archivo del Documento</Label>
                                        <div className="flex items-center gap-2">
                                            <Label htmlFor="file-upload" className="w-full">
                                                <div className="flex items-center w-full justify-start font-normal cursor-pointer border rounded-md p-2 h-10 hover:bg-accent hover:text-accent-foreground">
                                                    <Upload className="mr-2 h-4 w-4"/>
                                                    <span>{fileToUpload ? 'Cambiar archivo' : 'Seleccionar archivo...'}</span>
                                                </div>
                                            </Label>
                                            <Input id="file-upload" name="file" type="file" className="hidden" onChange={handleFileChange} ref={fileInputRef} disabled={uploadProgress !== null}/>
                                        </div>
                                        {fileToUpload && <div className="flex items-center gap-2 text-sm text-muted-foreground"><File className="h-4 w-4"/><span>{fileToUpload.name}</span></div>}
                                    </div>
                                    {uploadProgress !== null && (
                                        <div className="space-y-1">
                                            <Progress value={uploadProgress} />
                                            <div className="flex justify-between items-center">
                                                <p className="text-xs text-muted-foreground">Subiendo archivo... {Math.round(uploadProgress)}%</p>
                                                <Button type="button" variant="link" size="sm" className="text-xs h-auto p-0 text-destructive" onClick={handleCancelUpload}>
                                                    Cancelar
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <DialogFooter className="mt-4 p-4 pt-0">
                                <Button type="button" variant="outline" onClick={resetDialogState}>Cancelar</Button>
                                <Button type="submit" disabled={uploadProgress !== null || !fileToUpload}>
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
                <TableHead>Nombre del Archivo</TableHead>
                <TableHead>Fecha de Subida</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map((doc) => {
                return (
                    <TableRow key={doc.id}>
                        <TableCell className="font-medium">{doc.fileName}</TableCell>
                        <TableCell>{format(doc.issueDate.toDate(), "dd-MM-yyyy HH:mm", { locale: es })}</TableCell>
                        <TableCell className="text-right">
                            <Button asChild variant="outline" size="sm">
                                <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                                    <Download className="mr-2 h-4 w-4"/>Descargar
                                </a>
                            </Button>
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

    