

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
import { ref, uploadBytesResumable, getDownloadURL, UploadTask } from "firebase/storage";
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
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";


type LegalDocument = {
  id: string;
  fileUrl: string;
  fileName: string;
  createdAt: Timestamp;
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
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const fetchDocuments = React.useCallback(async () => {
    try {
      const docsCol = collection(db, "legalDocuments");
      const docSnapshot = await getDocs(query(docsCol, orderBy("createdAt", "desc")));
      const docsList = docSnapshot.docs.map(
        (d: QueryDocumentSnapshot<DocumentData>) => {
            const data = d.data() as Omit<LegalDocument, 'id'>;
            return {
                id: d.id,
                ...data,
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
    
    const file = fileInputRef.current?.files?.[0];

    if (!file) {
        toast({ title: "Archivo no seleccionado", description: "Por favor, seleccione un archivo para subir.", variant: "destructive" });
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
    const uploadTask = uploadBytesResumable(ref(storage, `legalDocuments/${Date.now()}_${file.name}`), file);

    uploadTask.on('state_changed', 
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        setUploadProgress(progress);
      }, 
      (error) => {
        console.error("Upload error:", error);
        setUploadProgress(null);
        if (error.code === 'storage/unauthorized') {
            toast({
                title: "Error de Permisos (CORS)",
                description: "La subida de archivos falló. Es muy probable que necesites configurar CORS en tu bucket de Firebase Storage. Revisa la consola para más detalles.",
                variant: "destructive",
                duration: 10000,
            });
        } else {
             toast({ title: "Error al subir", description: `No se pudo subir el archivo: ${error.message}`, variant: "destructive"});
        }
      }, 
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        const newDocData: Omit<LegalDocument, 'id'> = {
            fileUrl: downloadURL,
            fileName: file.name,
            createdAt: Timestamp.now(),
        };
        await addDoc(collection(db, "legalDocuments"), newDocData);
        await fetchDocuments();
        toast({ title: "Éxito", description: "Documento legal guardado correctamente." });
        setIsAddDialogOpen(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        setFileName(null);
        setUploadProgress(null);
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
                  if (!isOpen) {
                    setFileName(null);
                    setUploadProgress(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }
                  setIsAddDialogOpen(isOpen);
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
                                    Selecciona un archivo para subir al sistema. Tamaño máximo: 5MB.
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
                                                    <span>{fileName ? 'Cambiar archivo' : 'Seleccionar archivo...'}</span>
                                                </div>
                                            </Label>
                                            <Input id="file-upload" name="file" type="file" className="hidden" onChange={handleFileChange} ref={fileInputRef}/>
                                        </div>
                                        {fileName && <div className="flex items-center gap-2 text-sm text-muted-foreground"><File className="h-4 w-4"/><span>{fileName}</span></div>}
                                    </div>
                                    {uploadProgress !== null && (
                                        <div>
                                            <Progress value={uploadProgress} />
                                            <p className="text-xs text-center mt-1 text-muted-foreground">Subiendo archivo...</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <DialogFooter className="mt-4 p-4 pt-0">
                                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
                                <Button type="submit" disabled={uploadProgress !== null || !fileName}>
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
                        <TableCell>{format(doc.createdAt.toDate(), "dd-MM-yyyy HH:mm", { locale: es })}</TableCell>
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
