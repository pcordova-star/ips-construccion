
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
  getDoc,
  collectionGroup,
  where,
} from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject, uploadString } from "firebase/storage";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PlusCircle, Loader2, Upload, ArrowRight, Video, MoreVertical, Edit, Trash2, Download, Filter, BookCopy, ChevronLeft, Presentation } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";


type Training = {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  videoPath?: string;
  createdAt: Timestamp;
};

type Person = {
  id: string;
  name: string;
  obraId?: string;
};

type Obra = {
    id: string;
    name: string;
};

type Acknowledgement = {
    id: string;
    personId: string;
    personName: string;
    trainingId: string;
    trainingTitle: string;
    acknowledgedAt: Timestamp;
    pdfUrl?: string;
};


export default function CapacitacionPage() {
  const [trainings, setTrainings] = React.useState<Training[]>([]);
  const [personnel, setPersonnel] = React.useState<Person[]>([]);
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [acknowledgements, setAcknowledgements] = React.useState<Acknowledgement[]>([]);
  const [filteredAcknowledgements, setFilteredAcknowledgements] = React.useState<Acknowledgement[]>([]);
  
  const [loading, setLoading] = React.useState(true);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false);
  const [editingTraining, setEditingTraining] = React.useState<Training | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [deletingTraining, setDeletingTraining] = React.useState<Training | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [selectedObraId, setSelectedObraId] = React.useState<string>("all");
  const [selectedPersonId, setSelectedPersonId] = React.useState<string>("all");
  
  const { toast } = useToast();
  const router = useRouter();


  const fetchAllData = React.useCallback(async () => {
    setLoading(true);
    try {
        const [trainingsSnapshot, personnelSnapshot, obrasSnapshot, ackSnapshot] = await Promise.all([
            getDocs(query(collection(db, "trainings"), orderBy("createdAt", "desc"))),
            getDocs(query(collection(db, "personnel"), orderBy("name"))),
            getDocs(query(collection(db, "obras"), orderBy("name"))),
            getDocs(query(collectionGroup(db, "acknowledgements"))),
        ]);
        
        const trainingsList = trainingsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Training[];
        const personnelList = personnelSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Person[];
        const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Obra[];
        
        const ackList = ackSnapshot.docs.map(doc => {
            const data = doc.data();
            const trainingId = doc.ref.parent.parent?.id;
            const trainingTitle = trainingsList.find(t => t.id === trainingId)?.title || "Capacitación Eliminada";
            return {
                id: doc.id,
                ...data,
                trainingId,
                trainingTitle
            } as Acknowledgement;
        }).sort((a, b) => b.acknowledgedAt.toMillis() - a.acknowledgedAt.toMillis());

        setTrainings(trainingsList);
        setPersonnel(personnelList);
        setObras(obrasList);
        setAcknowledgements(ackList);
        setFilteredAcknowledgements(ackList);

    } catch (error) {
        console.error("Error fetching data:", error);
        toast({ title: "Error", description: "No se pudieron cargar los datos.", variant: "destructive" });
    } finally {
        setLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  React.useEffect(() => {
    let results = acknowledgements;
    if (selectedObraId !== "all") {
        const personnelInObra = personnel.filter(p => p.obraId === selectedObraId).map(p => p.id);
        results = results.filter(ack => personnelInObra.includes(ack.personId));
    }
    if (selectedPersonId !== "all") {
        results = results.filter(ack => ack.personId === selectedPersonId);
    }
    setFilteredAcknowledgements(results);
  }, [selectedObraId, selectedPersonId, acknowledgements, personnel]);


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
                videoPath,
                createdAt: serverTimestamp(),
            });

            toast({ title: "Éxito", description: "Nueva capacitación subida y registrada." });
            setIsUploading(false);
            setIsAddDialogOpen(false);
            await fetchAllData();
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
        await fetchAllData();
    } catch (error) {
        console.error("Error updating training:", error);
        toast({ title: "Error", description: "No se pudo actualizar la capacitación.", variant: "destructive" });
    }
  };

  const handleDeleteTraining = async () => {
    if (!deletingTraining) return;
    try {
        const trainingRef = doc(db, "trainings", deletingTraining.id);
        
        const ackRef = collection(trainingRef, "acknowledgements");
        const ackSnap = await getDocs(ackRef);
        const batch = writeBatch(db);
        ackSnap.forEach(doc => batch.delete(doc.ref));
        await batch.commit();

        await deleteDoc(trainingRef);

        if (deletingTraining.videoPath) {
            const videoStorageRef = ref(storage, deletingTraining.videoPath);
            await deleteObject(videoStorageRef);
        }

        toast({ title: "Eliminado", description: "La capacitación y sus datos han sido eliminados." });
        await fetchAllData();

    } catch (error) {
        console.error("Error deleting training:", error);
        toast({ title: "Error", description: "No se pudo eliminar la capacitación. El video podría permanecer en el almacenamiento.", variant: "destructive" });
    } finally {
        setIsDeleteDialogOpen(false);
        setDeletingTraining(null);
    }
  };
  
  const handleExportReport = () => {
    const doc = new jsPDF();
    const obraFilter = obras.find(o => o.id === selectedObraId)?.name;
    const personFilter = personnel.find(p => p.id === selectedPersonId)?.name;
    
    doc.setFontSize(18);
    doc.text("Informe de Personal Capacitado", 14, 22);
    
    doc.setFontSize(10);
    doc.text(`Fecha de Emisión: ${format(new Date(), 'PPP', { locale: es })}`, 14, 28);
    if(obraFilter) doc.text(`Filtrado por Obra: ${obraFilter}`, 14, 33);
    if(personFilter) doc.text(`Filtrado por Trabajador: ${personFilter}`, 14, 38);

    const tableBody = filteredAcknowledgements.map(ack => [
      ack.personName,
      ack.trainingTitle,
      format(ack.acknowledgedAt.toDate(), "dd-MM-yyyy HH:mm"),
    ]);

    autoTable(doc, {
      startY: 45,
      head: [['Trabajador', 'Capacitación', 'Fecha de Registro']],
      body: tableBody,
      theme: 'striped',
      headStyles: { fillColor: '#333', textColor: '#FFF' },
    });

    doc.save(`Informe_Capacitaciones_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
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
          <Button variant="ghost" onClick={() => router.back()} className="w-fit -ml-4">
              <ChevronLeft className="mr-2 h-4 w-4"/>
              Volver al Panel
          </Button>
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
        <Card asChild className="hover:shadow-md transition-colors cursor-pointer">
            <Link href="/admin/capacitacion/catalogo">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <BookCopy className="h-6 w-6 text-primary"/>
                        Catálogo de Capacitación
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground">
                        Administra los cursos, cargos, procesos y mallas de capacitación de la organización.
                    </p>
                </CardContent>
            </Link>
        </Card>
        <Card asChild className="hover:shadow-md transition-colors cursor-pointer">
            <Link href="/capacitacion/charlas">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Presentation className="h-6 w-6 text-primary"/>
                        Charlas Diarias por Obra
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <p className="text-sm text-muted-foreground">
                        Accede a la charla de seguridad programada para hoy en cada obra y proyecta el QR de asistencia.
                    </p>
                </CardContent>
            </Link>
        </Card>
        {loading ? (
            Array.from({length: 1}).map((_, i) => (
                <Card key={i}><CardContent className="p-6"><Skeleton className="h-48 w-full"/></CardContent></Card>
            ))
        ) : trainings.length === 0 ? (
             <div className="col-span-full md:col-span-1 text-center text-muted-foreground py-10 flex flex-col items-center justify-center border rounded-lg">
                <p>No hay capacitaciones generales.</p>
                <Button onClick={() => setIsAddDialogOpen(true)} variant="link">Añade la primera</Button>
            </div>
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

       <Card>
        <CardHeader>
          <CardTitle>Registro General de Firmas</CardTitle>
          <CardDescription>
            Listado de todas las capacitaciones registradas por el personal.
          </CardDescription>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pt-4">
              <div className="flex gap-2">
                <Select value={selectedObraId} onValueChange={setSelectedObraId}>
                    <SelectTrigger className="w-[200px]"><SelectValue placeholder="Filtrar por obra..."/></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todas las Obras</SelectItem>
                        {obras.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
                    </SelectContent>
                </Select>
                 <Select value={selectedPersonId} onValueChange={setSelectedPersonId}>
                    <SelectTrigger className="w-[200px]"><SelectValue placeholder="Filtrar por trabajador..."/></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Todos los Trabajadores</SelectItem>
                        {personnel.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                </Select>
              </div>
              <Button onClick={handleExportReport} variant="outline"><Download className="mr-2 h-4 w-4"/>Exportar Informe</Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Trabajador</TableHead>
                <TableHead>Capacitación</TableHead>
                <TableHead>Fecha de Registro</TableHead>
                <TableHead className="text-right">Certificado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={4} className="h-24 text-center">Cargando...</TableCell></TableRow>
              : filteredAcknowledgements.map(ack => (
                <TableRow key={ack.id}>
                  <TableCell className="font-medium">{ack.personName}</TableCell>
                  <TableCell>{ack.trainingTitle}</TableCell>
                  <TableCell>{ack.acknowledgedAt ? format(ack.acknowledgedAt.toDate(), "dd-MM-yyyy HH:mm") : 'N/A'}</TableCell>
                  <TableCell className="text-right">
                    {ack.pdfUrl ? (
                      <Button asChild variant="outline" size="sm">
                        <a href={ack.pdfUrl} target="_blank" rel="noopener noreferrer">
                          <Download className="mr-2 h-4 w-4"/>Descargar
                        </a>
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">No disponible</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
       </Card>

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
