

"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { GanttChart } from "./components/gantt-chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { collection, query, orderBy, DocumentData, QueryDocumentSnapshot, Timestamp, getDocs, where, onSnapshot, doc } from "firebase/firestore";
import { db, functions } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { FileText, Camera, Loader2, Upload, FileDown, Trash2 } from "lucide-react";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { getTaskStatus } from './lib/types';
import { DatePicker } from "@/components/shared/date-picker";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Image from "next/image";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useAuth } from "@/hooks/use-auth";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";
import { httpsCallable } from 'firebase/functions';
import { deletePhoto as deletePhotoFunction } from "@/lib/firebase";


export type Site = {
  id: string;
  name: string;
  amount: number;
  startDate?: Timestamp;
  endDate?: Timestamp;
};

export type Task = {
  id: string;
  siteId: string;
  name: string;
  itemNumber?: string;
  start: Timestamp;
  end: Timestamp;
  progress: number;
  status: any;
  cost: number;
  quantity: number;
  unit: string;
  isAdditional?: boolean;
  dailyProgress?: DailyProgress[];
};

type DailyProgress = {
  id: string;
  date: Timestamp;
  progress: number;
  partialProgress?: number;
  notes?: string;
};


type ProjectPhoto = {
    id: string;
    siteId: string;
    fileName: string;
    fileUrl: string;
    storagePath: string;
    description: string;
    photoDate: Timestamp;
    createdAt: Timestamp;
}

function UploadPhotoDialog({ siteId, siteName, onUploadComplete }: { siteId: string, siteName: string, onUploadComplete: () => void }) {
    const [isOpen, setIsOpen] = React.useState(false);
    const [isUploading, setIsUploading] = React.useState(false);
    const [file, setFile] = React.useState<File | null>(null);
    const [description, setDescription] = React.useState("");
    const [photoDate, setPhotoDate] = React.useState<Date | undefined>(new Date());
    const { toast } = useToast();

    const handlePhotoUpload = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!file || !photoDate || !siteId) {
            toast({ title: "Error", description: "Faltan datos para subir la foto.", variant: "destructive" });
            return;
        }

        setIsUploading(true);
        const reader = new FileReader();

        reader.onload = async (e) => {
            try {
                const result = e.target?.result as string; // "data:image/jpeg;base64,AAAAAA..."
                
                const uploadFileCallable = httpsCallable(functions, "uploadFile");
                
                await uploadFileCallable({
                    siteId,
                    fileBase64: result, // Enviar el dataURL completo
                    fileName: file.name,
                    contentType: file.type,
                    description,
                    photoDate: photoDate.toISOString(),
                });

                toast({ title: "Éxito", description: "Foto de avance subida correctamente." });
                onUploadComplete();
                setIsOpen(false);
                setFile(null);
                setDescription("");
                setPhotoDate(new Date());

            } catch (err: any) {
                console.error("Cloud Function call error:", err);
                toast({ title: "Error de Subida", description: err.message || "No se pudo comunicar con el servidor para subir el archivo.", variant: "destructive" });
            } finally {
                setIsUploading(false);
            }
        };
        
        reader.onerror = () => {
            setIsUploading(false);
            toast({ title: "Error de lectura", description: "No se pudo leer el archivo seleccionado.", variant: "destructive"});
        };
        
        reader.readAsDataURL(file);
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" disabled={!siteId}>
                    <Camera className="mr-2 h-4 w-4" />
                    Subir Foto de Avance
                </Button>
            </DialogTrigger>
            <DialogContent>
                <form onSubmit={handlePhotoUpload}>
                    <DialogHeader>
                        <DialogTitle>Subir Foto de Avance</DialogTitle>
                        <DialogDescription>
                            Sube una nueva foto para la obra: <span className="font-bold">{siteName}</span>. Esta será visible para el cliente.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="photoFile">Archivo de Foto</Label>
                            <Input id="photoFile" name="photoFile" type="file" required accept="image/*" disabled={isUploading} onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}/>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="photoDate">Fecha de la Foto</Label>
                            <DatePicker name="photoDate" selected={photoDate} onSelect={setPhotoDate} />
                        </div>
                        <div className="space-y-2">
                             <Label htmlFor="description">Descripción (Opcional)</Label>
                             <Textarea id="description" name="description" value={description} onChange={e => setDescription(e.target.value)} placeholder="Ej: Avance de la instalación de moldajes en Losa 2." disabled={isUploading}/>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" type="button" onClick={() => setIsOpen(false)} disabled={isUploading}>
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={isUploading || !file}>
                            {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Upload className="mr-2 h-4 w-4"/>}
                            Subir Foto
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}


export default function ProgramacionPage() {
  const [sites, setSites] = React.useState<Site[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [photos, setPhotos] = React.useState<ProjectPhoto[]>([]);
  const [selectedSiteId, setSelectedSiteId] = React.useState<string | null>(null);
  const [deletingPhoto, setDeletingPhoto] = React.useState<ProjectPhoto | null>(null);
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const fetchSites = React.useCallback(async () => {
    const sitesCol = collection(db, "obras");
    const q = query(sitesCol, orderBy("name"));
    const querySnapshot = await getDocs(q);
    const sitesList = querySnapshot.docs.map(
        (doc: DocumentData) => ({
            id: doc.id,
            ...doc.data(),
        })
    ) as Site[];
    setSites(sitesList);

    const siteIdFromUrl = searchParams.get("siteId");
    if (siteIdFromUrl) {
        setSelectedSiteId(siteIdFromUrl);
    } else if (sitesList.length > 0 && !selectedSiteId) {
        setSelectedSiteId(sitesList[0].id);
    }
  }, [searchParams, selectedSiteId]);

  React.useEffect(() => {
    fetchSites();
  }, [fetchSites]);

  const fetchPhotos = React.useCallback(() => {
      if (!selectedSiteId) {
          setPhotos([]);
          return () => {};
      }

      const photosQuery = query(collection(db, "projectPhotos"), where("siteId", "==", selectedSiteId), orderBy("photoDate", "desc"));
      
      const unsubscribe = onSnapshot(photosQuery, (snapshot) => {
        const photosList = snapshot.docs.map(d => ({id: d.id, ...d.data()} as ProjectPhoto));
        setPhotos(photosList);
      }, (error) => {
          const permissionError = new FirestorePermissionError({
            path: `projectPhotos`, 
            operation: 'list',
          });
          errorEmitter.emit('permission-error', permissionError);
      });
      return unsubscribe;
  }, [selectedSiteId]);

  React.useEffect(() => {
    if (!selectedSiteId) {
      setTasks([]);
      return;
    }
  
    const tasksQuery = query(
      collection(db, "tasks"),
      where("siteId", "==", selectedSiteId)
    );
  
    const unsubscribe = onSnapshot(tasksQuery, async (snapshot) => {
      const tasksListPromises = snapshot.docs.map(async (taskDoc) => {
        const data = taskDoc.data();
        
        const progressHistoryQuery = query(
          collection(taskDoc.ref, "dailyProgress"),
          orderBy("date", "asc")
        );
        
        const progressSnap = await getDocs(progressHistoryQuery);
        const dailyProgress = progressSnap.docs.map(
          (p) => ({ id: p.id, ...p.data() } as DailyProgress)
        );
        
        const taskData = { ...data, id: taskDoc.id, dailyProgress } as Omit<Task, 'status' | 'progress'>;
        const { status, progress } = getTaskStatus(taskData);
        
        return { ...taskData, status, progress };
      });
  
      const resolvedTasks = await Promise.all(tasksListPromises);
      setTasks(resolvedTasks);
    });
  
    return () => unsubscribe();
  }, [selectedSiteId]);


  React.useEffect(() => {
    const unsubscribePhotos = fetchPhotos();
    return () => {
        if (unsubscribePhotos) {
            unsubscribePhotos();
        }
    }
  }, [fetchPhotos]);

  const selectedSite = React.useMemo(() => {
    return sites.find(o => o.id === selectedSiteId) || null;
  }, [selectedSiteId, sites]);

  const handleDeletePhoto = async () => {
    if (!deletingPhoto) return;
    try {
      await deletePhotoFunction({ photoId: deletingPhoto.id });
      toast({ title: "Éxito", description: "La foto ha sido eliminada." });
      setDeletingPhoto(null);
    } catch (error: any) {
      console.error("Error deleting photo:", error);
      toast({
        title: "Error",
        description: error.message || "No se pudo eliminar la foto.",
        variant: "destructive",
      });
    }
  };


  return (
    <>
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6 print:hidden">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex-1">
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Programación y Control de Obras
          </h2>
          <p className="text-muted-foreground">
            Visualiza y gestiona el cronograma físico y financiero del proyecto.
          </p>
        </div>
        <div className="flex items-center gap-2">
            {selectedSite && <UploadPhotoDialog siteId={selectedSite.id} siteName={selectedSite.name} onUploadComplete={fetchPhotos} />}
           <Button variant="outline" asChild>
                <Link href="/programacion/estado-pago">
                    <FileText className="mr-2 h-4 w-4" />
                    <span>Gestión de Estados de Pago</span>
                </Link>
            </Button>
            <span className="text-sm font-medium text-muted-foreground">Seleccionar Obra:</span>
            <Select onValueChange={(value) => {
                const newUrl = new URL(window.location.href);
                newUrl.searchParams.set('siteId', value);
                window.history.pushState({ path: newUrl.toString() }, '', newUrl.toString());
                setSelectedSiteId(value);
            }} value={selectedSiteId ?? undefined}>
                <SelectTrigger className="w-full md:w-[280px]">
                    <SelectValue placeholder="Elige una obra..." />
                </SelectTrigger>
                <SelectContent>
                    {sites.map(site => (
                        <SelectItem key={site.id} value={site.id}>
                            {site.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
      </div>
      <div className="mt-8">
        <GanttChart obra={selectedSite} tasks={tasks} setTasks={setTasks} photos={photos}/>
      </div>
      
       {selectedSite && (
          <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Camera /> Galería de Avance</CardTitle>
                <CardDescription>Registro fotográfico del progreso de la obra.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {photos.map(photo => (
                    <div key={photo.id} className="group space-y-2 relative">
                        <a href={photo.fileUrl} target="_blank" rel="noopener noreferrer" >
                            <div className="aspect-square relative rounded-lg overflow-hidden border">
                                <Image src={photo.fileUrl} alt={photo.description || 'Foto de la obra'} fill style={{objectFit:"cover"}} className="group-hover:scale-105 transition-transform" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                                <FileDown className="absolute top-2 right-2 h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                        </a>
                         <Button
                            variant="destructive"
                            size="icon"
                            className="absolute top-2 left-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => setDeletingPhoto(photo)}
                        >
                            <Trash2 className="h-4 w-4" />
                        </Button>
                        <p className="text-xs text-muted-foreground" title={photo.description}>{photo.photoDate ? format(photo.photoDate.toDate(), 'PPP', {locale: es}) : 'Fecha no disponible'}</p>
                    </div>
                ))}
                {photos.length === 0 && <p className="col-span-full text-center text-muted-foreground p-8">Aún no hay fotos de avance para esta obra.</p>}
            </CardContent>
        </Card>
      )}

    </div>
    <AlertDialog open={!!deletingPhoto} onOpenChange={(open) => !open && setDeletingPhoto(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>¿Eliminar esta foto?</AlertDialogTitle>
                <AlertDialogDescription>
                    Esta acción no se puede deshacer. La foto será eliminada permanentemente del registro de la obra.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDeletingPhoto(null)}>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeletePhoto}>Eliminar</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
