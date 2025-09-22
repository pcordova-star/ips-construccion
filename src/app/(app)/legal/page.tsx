
"use client";

import * as React from "react";
import {
  listAll,
  ref,
  getDownloadURL,
  getMetadata,
  StorageReference,
} from "firebase/storage";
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
  Download,
  Filter,
  RefreshCw,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";

type StorageFile = {
  name: string;
  url: string;
  createdAt: Date;
};

export default function LegalPage() {
  const [files, setFiles] = React.useState<StorageFile[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [filter, setFilter] = React.useState("");
  
  const { toast } = useToast();

  const fetchDocumentsFromStorage = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const storageRef = ref(storage, "legalDocuments");
      const res = await listAll(storageRef);

      const filesPromises = res.items.map(async (itemRef: StorageReference) => {
        const [downloadUrl, metadata] = await Promise.all([
          getDownloadURL(itemRef),
          getMetadata(itemRef),
        ]);
        return {
          name: itemRef.name,
          url: downloadUrl,
          createdAt: new Date(metadata.timeCreated),
        };
      });

      const fetchedFiles = await Promise.all(filesPromises);
      fetchedFiles.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      setFiles(fetchedFiles);

    } catch (error) {
      console.error("Error fetching files from Storage:", error);
      toast({ title: "Error", description: "No se pudieron cargar los documentos desde Firebase Storage.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    fetchDocumentsFromStorage();
  }, [fetchDocumentsFromStorage]);
  
  const filteredFiles = React.useMemo(() => {
    if (!filter) return files;
    return files.filter(file => file.name.toLowerCase().includes(filter.toLowerCase()));
  }, [files, filter]);


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Documentación Legal
        </h2>
        <p className="text-muted-foreground">
          Visualización de contratos, pólizas y permisos subidos a Firebase Storage.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
                 <CardTitle>Listado de Documentos Legales</CardTitle>
                 <CardDescription>Archivos detectados en la carpeta `legalDocuments` de tu Storage.</CardDescription>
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
                <Button onClick={fetchDocumentsFromStorage} disabled={isLoading}>
                    <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}/>
                    Refrescar
                </Button>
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
                        Cargando documentos desde Storage...
                    </TableCell>
                </TableRow>
              ) : filteredFiles.length === 0 ? (
                 <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center">
                       No se encontraron archivos en la carpeta `legalDocuments`.
                    </TableCell>
                </TableRow>
              ) : (
                filteredFiles.map((file) => (
                    <TableRow key={file.name}>
                        <TableCell className="font-medium">{file.name}</TableCell>
                        <TableCell>{format(file.createdAt, "dd-MM-yyyy HH:mm", { locale: es })}</TableCell>
                        <TableCell className="text-right">
                            <Button asChild variant="outline" size="sm">
                                <a href={file.url} target="_blank" rel="noopener noreferrer">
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
