
"use client";

import * as React from "react";
import {
  collection,
  getDocs,
  query,
  Timestamp,
  QueryDocumentSnapshot,
  updateDoc,
  doc,
  DocumentData,
  orderBy,
  addDoc,
  serverTimestamp
} from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PlusCircle, Loader2, Upload, ArrowRight, Video } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";


type Training = {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  createdAt: Timestamp;
};


export default function CapacitacionPage() {
  const [trainings, setTrainings] = React.useState<Training[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const { toast } = useToast();
  const router = useRouter();


  const fetchTrainings = React.useCallback(async () => {
    setLoading(true);
    try {
        const trainingsCol = collection(db, "trainings");
        const q = query(trainingsCol, orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);
        const list = snapshot.docs.map(
            (doc: QueryDocumentSnapshot<DocumentData>) => ({
                id: doc.id,
                ...doc.data(),
            })
        ) as Training[];
        setTrainings(list);
    } catch (error) {
        console.error("Error fetching trainings:", error);
        toast({ title: "Error", description: "No se pudieron cargar las capacitaciones.", variant: "destructive" });
    } finally {
        setLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    fetchTrainings();
  }, [fetchTrainings]);

  const handleAddTraining = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const title = (form.elements.namedItem("title") as HTMLInputElement).value;
    const description = (form.elements.namedItem("description") as HTMLTextAreaElement).value;
    const fileInput = form.elements.namedItem("videoFile") as HTMLInputElement;

    if (!title || !description || !fileInput.files || fileInput.files.length === 0) {
        toast({ title: "Campos Incompletos", description: "Por favor, completa todos los campos y selecciona un archivo de video.", variant: "destructive"});
        return;
    }

    const file = fileInput.files[0];
    setIsUploading(true);
    setUploadProgress(0);

    const storageRef = ref(storage, `trainings/${Date.now()}_${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on(
        "state_changed",
        (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setUploadProgress(progress);
        },
        (error) => {
            console.error("Upload error:", error);
            toast({ title: "Error de Subida", description: `No se pudo subir el video: ${error.message}`, variant: "destructive"});
            setIsUploading(false);
        },
        async () => {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            
            await addDoc(collection(db, "trainings"), {
                title,
                description,
                videoUrl: downloadURL,
                createdAt: serverTimestamp(),
            });

            toast({ title: "Éxito", description: "Nueva capacitación subida y registrada." });
            setIsUploading(false);
            setIsAddDialogOpen(false);
            await fetchTrainings();
        }
    );
  };


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Módulo de Capacitación
          </h2>
          <p className="text-muted-foreground">
            Archivo de charlas de seguridad y capacitaciones para el personal.
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
                <Button>
                    <PlusCircle className="mr-2 h-4 w-4"/>
                    Añadir Capacitación
                </Button>
            </DialogTrigger>
            <DialogContent>
                <form onSubmit={handleAddTraining}>
                    <DialogHeader>
                        <DialogTitle>Nueva Capacitación</DialogTitle>
                        <DialogDescription>
                            Sube un nuevo video y añade los detalles de la capacitación.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="title">Título</Label>
                            <Input id="title" name="title" required placeholder="Ej: Charla de Seguridad: Uso de Arnés" disabled={isUploading}/>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="description">Descripción</Label>
                            <Textarea id="description" name="description" required placeholder="Breve descripción del contenido del video." disabled={isUploading}/>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="videoFile">Archivo de Video</Label>
                            <Input id="videoFile" name="videoFile" type="file" required accept="video/*" disabled={isUploading}/>
                        </div>
                         {isUploading && (
                            <div className="space-y-2">
                                <Progress value={uploadProgress} />
                                <p className="text-sm text-muted-foreground text-center">Subiendo... {Math.round(uploadProgress)}%</p>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" type="button" onClick={() => setIsAddDialogOpen(false)} disabled={isUploading}>Cancelar</Button>
                        <Button type="submit" disabled={isUploading}>
                            {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Upload className="mr-2 h-4 w-4"/>}
                            Subir y Guardar
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
      </div>
      
      <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3">
        {loading ? (
            Array.from({length: 3}).map((_, i) => (
                <Card key={i}><CardContent className="p-6"><Skeleton className="h-48 w-full"/></CardContent></Card>
            ))
        ) : trainings.length === 0 ? (
            <p className="col-span-full text-center text-muted-foreground py-10">No hay capacitaciones disponibles.</p>
        ) : (
            trainings.map(training => (
                <Card key={training.id} className="flex flex-col">
                    <CardHeader>
                        <CardTitle className="flex items-start gap-3">
                            <Video className="h-6 w-6 text-primary flex-shrink-0 mt-1"/>
                            <span>{training.title}</span>
                        </CardTitle>
                        <CardDescription className="line-clamp-3">{training.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-grow"></CardContent>
                    <CardFooter>
                        <Button asChild className="w-full">
                            <Link href={`/charlas/${training.id}`} target="_blank">
                                Ver Capacitación <ArrowRight className="ml-2 h-4 w-4"/>
                            </Link>
                        </Button>
                    </CardFooter>
                </Card>
            ))
        )}
      </div>
    </div>
  );
}
