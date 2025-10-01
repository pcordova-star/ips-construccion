
"use client";

import * as React from "react";
import { addDoc, collection, serverTimestamp, getDocs, query, orderBy } from "firebase/firestore";
import { db, auth, storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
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
  Download,
  Filter,
  PlusCircle,
  File,
  Loader2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";

type LegalDocument = {
  id: string;
  fileName: string;
  fileUrl: string;
  createdAt: string;
};

export default function LegalPage() {
  const [documents, setDocuments] = React.useState<LegalDocument[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [filter, setFilter] = React.useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  
  const { toast } = useToast();

  const fetchDocuments = React.useCallback(async () => {
    setIsLoading(true);
    const docsCol = collection(db, "legalDocuments");
    const q = query(docsCol, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    const docsList = snapshot.docs.map(doc => ({
        id: doc.id,
        fileName: doc.data().fileName,
        fileUrl: doc.data().fileUrl,
        createdAt: doc.data().createdAt ? format(doc.data().createdAt.toDate(), "dd-MM-yyyy HH:mm", { locale: es }) : "Fecha no disponible",
    }));
    setDocuments(docsList);
    setIsLoading(false);
  }, []);

  React.useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleAddDocument = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fileInput = form.elements.namedItem("documentFile") as HTMLInputElement;

    if (!auth.currentUser) {
        toast({ title: "Error", description: "Debes estar autenticado para subir archivos.", variant: "destructive" });
        return;
    }

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
      toast({ title: "Error", description: "Por favor, selecciona un archivo.", variant: "destructive" });
      return;
    }
    
    const file = fileInput.files[0];
    setIsUploading(true);
    setUploadProgress(0);

    const storageRef = ref(storage, `legalDocuments/${Date.now()}_${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on(
        "state_changed",
        (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setUploadProgress(progress);
        },
        (error) => {
            console.error("Upload error:", error);
            toast({ title: "Error de Subida", description: `No se pudo subir el archivo: ${error.message}`, variant: "destructive"});
            setIsUploading(false);
        },
        async () => {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            
            await addDoc(collection(db, "legalDocuments"), {
                fileName: file.name,
                fileUrl: downloadURL,
                createdAt: serverTimestamp(),
            });

            toast({ title: "Éxito", description: "Documento subido y registrado correctamente." });
            setIsUploading(false);
            setIsAddDialogOpen(false);
            await fetchDocuments(); // Re-fetch to update the list
        }
    );
  };
  
  const filteredFiles = React.useMemo(() => {
    if (!filter) return documents;
    return documents.filter(file => file.fileName.toLowerCase().includes(filter.toLowerCase()));
  }, [documents, filter]);


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Documentación Legal
        </h2>
        <p className="text-muted-foreground">
          Gestión de contratos, pólizas, permisos y otros documentos legales.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
                 <CardTitle>Listado de Documentos Legales</CardTitle>
                 <CardDescription>Archivos subidos al repositorio seguro del proyecto.</CardDescription>
            </div>
            <div className="flex flex-col md:flex-row md:items-center gap-2">
                <div className="relative">
                    <Filter className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Filtrar por nombre de archivo..." 
                        className="pl-8 w-full md:w-64"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    />
                </div>
                 <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Agregar Documento
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                         <form onSubmit={handleAddDocument}>
                            <DialogHeader>
                                <DialogTitle>Subir Nuevo Documento</DialogTitle>
                                <DialogDescription>
                                    Selecciona un archivo para subir al repositorio seguro.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="py-4 space-y-4">
                                <div>
                                    <Label htmlFor="documentFile">Archivo</Label>
                                    <Input id="documentFile" name="documentFile" type="file" required disabled={isUploading}/>
                                </div>
                                {isUploading && (
                                    <div className="space-y-2">
                                        <Progress value={uploadProgress} />
                                        <p className="text-sm text-muted-foreground text-center">Subiendo... {Math.round(uploadProgress)}%</p>
                                    </div>
                                )}
                            </div>
                            <DialogFooter>
                                <Button variant="outline" type="button" onClick={() => setIsAddDialogOpen(false)} disabled={isUploading}>
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={isUploading}>
                                    {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <File className="mr-2 h-4 w-4"/>}
                                    Subir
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
              {isLoading ? (
                <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center">
                        <Loader2 className="mx-auto h-6 w-6 animate-spin"/>
                    </TableCell>
                </TableRow>
              ) : filteredFiles.length === 0 ? (
                 <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center">
                       No se han subido documentos.
                    </TableCell>
                </TableRow>
              ) : (
                filteredFiles.map((file) => (
                    <TableRow key={file.id}>
                        <TableCell className="font-medium">{file.fileName}</TableCell>
                        <TableCell>{file.createdAt}</TableCell>
                        <TableCell className="text-right">
                            <Button asChild variant="outline" size="sm">
                                <a href={file.fileUrl} target="_blank" rel="noopener noreferrer">
                                    <Download className="mr-2 h-4 w-4"/>Descargar
                                </a>
                            </Button>
                        </TableCell>
                    </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
