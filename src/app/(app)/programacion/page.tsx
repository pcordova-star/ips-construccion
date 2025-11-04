

"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { GanttChart } from "./components/gantt-chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { collection, query, orderBy, DocumentData, QueryDocumentSnapshot, Timestamp, addDoc, serverTimestamp, getDocs, where, onSnapshot } from "firebase/firestore";
import { db, auth, storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { Button } from "@/components/ui/button";
import { FileText, Camera, Loader2, FileDown } from "lucide-react";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { DailyProgress } from './lib/types';
import { DatePicker } from "@/components/shared/date-picker";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Image from "next/image";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export type Site = {
  id: string;
  name: string;
  amount: number;
  startDate?: Timestamp;
  endDate?: Timestamp;
}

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

type ProjectPhoto = {
    id: string;
    siteId: string;
    fileName: string;
    fileUrl: string;
    description: string;
    photoDate: Timestamp;
    createdAt: Timestamp;
}


function UploadPhotoDialog({ siteId, siteName }: { siteId: string, siteName: string }) {
    const [isOpen, setIsOpen] = React.useState(false);
    const [isUploading, setIsUploading] = React.useState(false);
    const [uploadProgress, setUploadProgress] = React.useState(0);
    const [photoDate, setPhotoDate] = React.useState<Date | undefined>(new Date());
    const { toast } = useToast();

    const handlePhotoUpload = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fileInput = form.elements.namedItem("photoFile") as HTMLInputElement;
        const description = (form.elements.namedItem("description") as HTMLTextAreaElement).value;

        if (!auth.currentUser) {
            toast({ title: "Error", description: "Debes estar autenticado para subir fotos.", variant: "destructive" });
            return;
        }

        if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
            toast({ title: "Error", description: "Por favor, selecciona una foto.", variant: "destructive" });
            return;
        }
        
        if (!photoDate) {
            toast({ title: "Error", description: "Por favor, selecciona la fecha de la foto.", variant: "destructive" });
            return;
        }

        const file = fileInput.files[0];
        setIsUploading(true);
        setUploadProgress(0);

        const storageRef = ref(storage, `projectPhotos/${siteId}/${Date.now()}_${file.name}`);
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
            "state_changed",
            (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                setUploadProgress(progress);
            },
            (error) => {
                console.error("Upload error:", error);
                toast({ title: "Error de Subida", description: `No se pudo subir la foto: ${error.message}`, variant: "destructive" });
                setIsUploading(false);
            },
            async () => {
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                
                await addDoc(collection(db, "projectPhotos"), {
                    siteId: siteId,
                    fileName: file.name,
                    fileUrl: downloadURL,
                    description: description,
                    photoDate: Timestamp.fromDate(photoDate),
                    createdAt: serverTimestamp(),
                    uploader: auth.currentUser?.email
                });

                toast({ title: "Éxito", description: "Foto de avance subida correctamente." });
                setIsOpen(false);
                setIsUploading(false);
                setPhotoDate(new Date());
            }
        );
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
                            <Input id="photoFile" name="photoFile" type="file" required accept="image/*" disabled={isUploading}/>
                        </div>
                        {isUploading && (
                            <div className="space-y-2">
                                <Progress value={uploadProgress} />
                                <p className="text-sm text-muted-foreground text-center">Subiendo... {Math.round(uploadProgress)}%</p>
                            </div>
                        )}
                        <div className="space-y-2">
                            <Label htmlFor="photoDate">Fecha de la Foto</Label>
                            <DatePicker name="photoDate" selected={photoDate} onSelect={setPhotoDate} />
                        </div>
                        <div className="space-y-2">
                             <Label htmlFor="description">Descripción (Opcional)</Label>
                             <Textarea id="description" name="description" placeholder="Ej: Avance de la instalación de moldajes en Losa 2." disabled={isUploading}/>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" type="button" onClick={() => setIsOpen(false)} disabled={isUploading}>
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={isUploading}>
                            {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Camera className="mr-2 h-4 w-4"/>}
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
  const searchParams = useSearchParams();

  React.useEffect(() => {
    const siteIdFromUrl = searchParams.get("siteId");

    const fetchSites = async () => {
        const sitesCol = collection(db, "obras");
        const q = query(sitesCol, orderBy("name"));
        const querySnapshot = await getDocs(q);
        const sitesList = querySnapshot.docs.map(
            (doc: QueryDocumentSnapshot<DocumentData>) => ({
                id: doc.id,
                ...doc.data(),
            })
        ) as Site[];
        setSites(sitesList);

        if (siteIdFromUrl) {
            setSelectedSiteId(siteIdFromUrl);
        } else if (sitesList.length > 0 && !selectedSiteId) {
            setSelectedSiteId(sitesList[0].id);
        }
    };
    fetchSites();
  }, [searchParams, selectedSiteId]);

    React.useEffect(() => {
        if (!selectedSiteId) return;

        const photosQuery = query(collection(db, "projectPhotos"), where("siteId", "==", selectedSiteId));
        const unsubscribePhotos = onSnapshot(photosQuery, (snapshot) => {
            const photosList = snapshot.docs.map(d => ({id: d.id, ...d.data()} as ProjectPhoto));
            photosList.sort((a, b) => {
                if (!b.photoDate) return -1;
                if (!a.photoDate) return 1;
                return b.photoDate.toMillis() - a.photoDate.toMillis();
            });
            setPhotos(photosList);
        });

        return () => unsubscribePhotos();

    }, [selectedSiteId]);

  const selectedSite = React.useMemo(() => {
    return sites.find(o => o.id === selectedSiteId) || null;
  }, [selectedSiteId, sites]);
  
  const totalProgress = React.useMemo(() => {
    if (tasks.length === 0) return 0;
    const totalCost = tasks.reduce((sum, task) => sum + task.cost, 0);
    if (totalCost === 0) return 0;
    
    // If all tasks are at 100%, project is 100% complete
    if (tasks.every(t => t.progress >= 100)) {
        return 100;
    }
    
    const weightedProgress = tasks.reduce((sum, task) => {
        return sum + (task.cost * (task.progress / 100));
    }, 0);
    
    return (weightedProgress / totalCost) * 100;
  }, [tasks]);


  return (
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
            {selectedSite && <UploadPhotoDialog siteId={selectedSite.id} siteName={selectedSite.name} />}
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
        <GanttChart obra={selectedSite} tasks={tasks} setTasks={setTasks} photos={photos} totalProgress={totalProgress}/>
      </div>
      
       {selectedSite && (
          <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Camera /> Galería de Avance</CardTitle>
                <CardDescription>Registro fotográfico del progreso de la obra.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {photos.map(photo => (
                    <a key={photo.id} href={photo.fileUrl} target="_blank" rel="noopener noreferrer" className="group space-y-2">
                        <div className="aspect-square relative rounded-lg overflow-hidden border">
                            <Image src={photo.fileUrl} alt={photo.description || 'Foto de la obra'} fill objectFit="cover" className="group-hover:scale-105 transition-transform" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                            <FileDown className="absolute top-2 right-2 h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <p className="text-xs text-muted-foreground" title={photo.description}>{photo.photoDate ? format(photo.photoDate.toDate(), 'PPP', {locale: es}) : 'Fecha no disponible'}</p>
                    </a>
                ))}
                {photos.length === 0 && <p className="col-span-full text-center text-muted-foreground p-8">Aún no hay fotos de avance para esta obra.</p>}
            </CardContent>
        </Card>
      )}

    </div>
  );
}
