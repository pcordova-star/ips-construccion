
"use client";

import * as React from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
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

type LegalDocument = {
  id: string;
  fileName: string;
  fileUrl: string;
  createdAt: string;
};

const CLOUD_FUNCTION_URL = "https://us-central1-constructo-ips.cloudfunctions.net/uploadFile";


export default function LegalPage() {
  const [documents, setDocuments] = React.useState<LegalDocument[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isUploading, setIsUploading] = React.useState(false);
  const [filter, setFilter] = React.useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  
  const { toast } = useToast();

  const fetchDocuments = React.useCallback(async () => {
    // This part can be re-enabled if you want to show documents from Firestore
    // For now, it's just a placeholder as upload will add to the list manually.
    setIsLoading(false);
  }, []);

  React.useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleAddDocument = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fileInput = form.elements.namedItem("documentFile") as HTMLInputElement;

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
      toast({ title: "Error", description: "Por favor, selecciona un archivo.", variant: "destructive" });
      return;
    }
    
    const file = fileInput.files[0];
    const reader = new FileReader();

    reader.onload = async (e) => {
        if (!e.target?.result) return;
        
        setIsUploading(true);
        
        const fileContent = e.target.result as string;
        const base64Content = fileContent.split(",")[1];

        try {
            const response = await fetch(CLOUD_FUNCTION_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    fileName: file.name,
                    fileBuffer: base64Content,
                    contentType: file.type,
                }),
            });

            if (!response.ok) {
                 const errorData = await response.json();
                 throw new Error(errorData.error || 'Server error');
            }

            const data = await response.json() as { fileUrl: string, fileName: string };

            // Store metadata in Firestore
            await addDoc(collection(db, "legalDocuments"), {
                fileName: data.fileName,
                fileUrl: data.fileUrl,
                createdAt: serverTimestamp(),
            });

             // Add to local state to show immediately
            setDocuments(prev => [
                {
                    id: `local-${Date.now()}`,
                    fileName: data.fileName,
                    fileUrl: data.fileUrl,
                    createdAt: format(new Date(), "dd-MM-yyyy HH:mm", { locale: es }),
                },
                ...prev
            ]);
            
            toast({ title: "Éxito", description: "Documento subido y registrado correctamente." });
            setIsAddDialogOpen(false);

        } catch (error: any) {
            console.error("Error uploading file:", error);
            toast({ title: "Error de Subida", description: `No se pudo subir el archivo: ${error.message}`, variant: "destructive" });
        } finally {
            setIsUploading(false);
        }
    };
    
    reader.readAsDataURL(file);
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
                            <div className="py-4">
                                <Label htmlFor="documentFile">Archivo</Label>
                                <Input id="documentFile" name="documentFile" type="file" required />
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
                        Cargando documentos...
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
