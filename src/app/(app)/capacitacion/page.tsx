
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
  serverTimestamp,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PlusCircle, Loader2, Upload, ArrowRight, Video, MoreVertical, Edit, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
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
  videoPath?: string; // Path in Storage for deletion
  createdAt: Timestamp;
};


export default function CapacitacionPage() {
  const [trainings, setTrainings] = React.useState<Training[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false);
  const [editingTraining, setEditingTraining] = React.useState<Training | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [deletingTraining, setDeletingTraining] = React.useState<Training | null>(null);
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

    const videoPath = `trainings/${Date.now()}_${file.name}`;
    const storageRef = ref(storage, videoPath);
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
                videoPath: videoPath,
                createdAt: serverTimestamp(),
            });

            toast({ title: "Éxito", description: "Nueva capacitación subida y registrada." });
            setIsUploading(false);
            setIsAddDialogOpen(false);
            await fetchTrainings();
        }
    );
  };
  
  const handleUpdateTraining = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTraining) return;

    const form = event.currentTarget;
    const title = (form.elements.namedItem("title") as HTMLInputElement).value;
    const description = (form.elements.namedItem("description") as HTMLTextAreaElement).value;

    try {
        const trainingRef = doc(db, "trainings", editingTraining.id);
        await updateDoc(trainingRef, { title, description });
        toast({ title: "Éxito", description: "La capacitación ha sido actualizada." });
        setIsEditDialogOpen(false);
        setEditingTraining(null);
        await fetchTrainings();
    } catch (error) {
        console.error("Error updating training:", error);
        toast({ title: "Error", description: "No se pudo actualizar la capacitación.", variant: "destructive" });
    }
  };

  const handleDeleteTraining = async () => {
    if (!deletingTraining) return;
    try {
        // Delete Firestore document and its subcollections
        const trainingRef = doc(db, "trainings", deletingTraining.id);
        
        // Delete acknowledgements subcollection (optional but good practice)
        const ackRef = collection(trainingRef, "acknowledgements");
        const ackSnap = await getDocs(ackRef);
        const batch = writeBatch(db);
        ackSnap.forEach(doc => batch.delete(doc.ref));
        await batch.commit();

        await deleteDoc(trainingRef);

        // Delete video file from Storage if path exists
        if (deletingTraining.videoPath) {
            const videoStorageRef = ref(storage, deletingTraining.videoPath);
            await deleteObject(videoStorageRef);
        }

        toast({ title: "Eliminado", description: "La capacitación y sus datos han sido eliminados." });
        await fetchTrainings();

    } catch (error) {
        console.error("Error deleting training:", error);
        toast({ title: "Error", description: "No se pudo eliminar la capacitación. El video podría permanecer en el almacenamiento.", variant: "destructive" });
    } finally {
        setIsDeleteDialogOpen(false);
        setDeletingTraining(null);
    }
  };

  const openEditDialog = (training: Training) => {
    setEditingTraining(training);
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (training: Training) => {
    setDeletingTraining(training);
    setIsDeleteDialogOpen(true);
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
                        <div className="flex justify-between items-start">
                            <CardTitle className="flex items-start gap-3">
                                <Video className="h-6 w-6 text-primary flex-shrink-0 mt-1"/>
                                <span>{training.title}</span>
                            </CardTitle>
                             <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 -mt-2 -mr-2">
                                        <MoreVertical className="h-4 w-4"/>
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                    <DropdownMenuItem onSelect={() => openEditDialog(training)}>
                                        <Edit className="mr-2 h-4 w-4"/> Editar
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => openDeleteDialog(training)} className="text-destructive focus:text-destructive">
                                        <Trash2 className="mr-2 h-4 w-4"/> Eliminar
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                        <CardDescription className="line-clamp-3 pt-2">{training.description}</CardDescription>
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

       <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
            <DialogContent>
                <form onSubmit={handleUpdateTraining}>
                    <DialogHeader>
                        <DialogTitle>Editar Capacitación</DialogTitle>
                        <DialogDescription>
                            Actualiza el título y la descripción de la capacitación.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="title-edit">Título</Label>
                            <Input id="title-edit" name="title" required defaultValue={editingTraining?.title}/>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="description-edit">Descripción</Label>
                            <Textarea id="description-edit" name="description" required defaultValue={editingTraining?.description}/>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" type="button" onClick={() => setIsEditDialogOpen(false)}>Cancelar</Button>
                        <Button type="submit">Guardar Cambios</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
        
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Esta acción no se puede deshacer. Se eliminará permanentemente la capacitación "{deletingTraining?.title}" y todos sus registros de firma.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setDeletingTraining(null)}>Cancelar</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDeleteTraining} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        Eliminar
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </div>
  );
}
