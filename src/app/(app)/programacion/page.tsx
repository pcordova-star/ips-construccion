
"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { GanttChart } from "./components/gantt-chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { collection, query, orderBy, DocumentData, QueryDocumentSnapshot, Timestamp, addDoc, serverTimestamp, getDocs } from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { Button } from "@/components/ui/button";
import { FileText, Camera, Loader2 } from "lucide-react";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

export type Obra = {
  id: string;
  name: string;
  amount: number;
  startDate?: Timestamp;
  endDate?: Timestamp;
}

export type Task = {
  id: string;
  obraId: string;
  name: string;
  start: Timestamp;
  end: Timestamp;
  progress: number;
  status: any;
  cost: number;
  quantity: number;
  unit: string;
  isAdditional?: boolean;
  dailyProgress?: any[];
};

const CLOUD_FUNCTION_URL_PHOTO = "https://us-central1-constructo-ips.cloudfunctions.net/uploadProjectPhoto";


function UploadPhotoDialog({ obraId, obraName }: { obraId: string, obraName: string }) {
    const [isOpen, setIsOpen] = React.useState(false);
    const [isUploading, setIsUploading] = React.useState(false);
    const { toast } = useToast();

    const handlePhotoUpload = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const fileInput = form.elements.namedItem("photoFile") as HTMLInputElement;
        const description = (form.elements.namedItem("description") as HTMLTextAreaElement).value;

        if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
            toast({ title: "Error", description: "Por favor, selecciona una foto.", variant: "destructive" });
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
                const response = await fetch(CLOUD_FUNCTION_URL_PHOTO, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        fileName: file.name,
                        fileBuffer: base64Content,
                        contentType: file.type,
                        obraId: obraId,
                    })
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || 'Server error');
                }

                const data = await response.json() as { fileUrl: string, fileName: string };

                await addDoc(collection(db, "projectPhotos"), {
                    obraId: obraId,
                    fileName: data.fileName,
                    fileUrl: data.fileUrl,
                    description: description,
                    createdAt: serverTimestamp(),
                });

                toast({ title: "Éxito", description: "Foto de avance subida correctamente." });
                setIsOpen(false);
            } catch (error: any) {
                console.error("Error uploading photo:", error);
                toast({ title: "Error de Subida", description: `No se pudo subir la foto: ${error.message}`, variant: "destructive" });
            } finally {
                setIsUploading(false);
            }
        };

        reader.readAsDataURL(file);
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" disabled={!obraId}>
                    <Camera className="mr-2 h-4 w-4" />
                    Subir Foto de Avance
                </Button>
            </DialogTrigger>
            <DialogContent>
                <form onSubmit={handlePhotoUpload}>
                    <DialogHeader>
                        <DialogTitle>Subir Foto de Avance</DialogTitle>
                        <DialogDescription>
                            Sube una nueva foto para la obra: <span className="font-bold">{obraName}</span>. Esta será visible para el cliente.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="photoFile">Archivo de Foto</Label>
                            <Input id="photoFile" name="photoFile" type="file" required accept="image/*"/>
                        </div>
                        <div className="space-y-2">
                             <Label htmlFor="description">Descripción (Opcional)</Label>
                             <Textarea id="description" name="description" placeholder="Ej: Avance de la instalación de moldajes en Losa 2."/>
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
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | null>(null);
  const searchParams = useSearchParams();

  React.useEffect(() => {
    const obraIdFromUrl = searchParams.get("obraId");

    const fetchObras = async () => {
        const obrasCol = collection(db, "obras");
        const q = query(obrasCol, orderBy("name"));
        const querySnapshot = await getDocs(q);
        const obrasList = querySnapshot.docs.map(
            (doc: QueryDocumentSnapshot<DocumentData>) => ({
                id: doc.id,
                ...doc.data(),
            })
        ) as Obra[];
        setObras(obrasList);

        if (obraIdFromUrl) {
            setSelectedObraId(obraIdFromUrl);
        } else if (obrasList.length > 0 && !selectedObraId) {
            setSelectedObraId(obrasList[0].id);
        }
    };
    fetchObras();
  }, [searchParams, selectedObraId]);

  const selectedObra = React.useMemo(() => {
    return obras.find(o => o.id === selectedObraId) || null;
  }, [selectedObraId, obras]);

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
            {selectedObra && <UploadPhotoDialog obraId={selectedObra.id} obraName={selectedObra.name} />}
           <Button variant="outline" asChild>
                <Link href="/programacion/estado-pago">
                    <FileText className="mr-2 h-4 w-4" />
                    <span>Gestión de Estados de Pago</span>
                </Link>
            </Button>
            <span className="text-sm font-medium text-muted-foreground">Seleccionar Obra:</span>
            <Select onValueChange={(value) => {
                const newUrl = new URL(window.location.href);
                newUrl.searchParams.set('obraId', value);
                window.history.pushState({ path: newUrl.toString() }, '', newUrl.toString());
                setSelectedObraId(value);
            }} value={selectedObraId ?? undefined}>
                <SelectTrigger className="w-full md:w-[280px]">
                    <SelectValue placeholder="Elige una obra..." />
                </SelectTrigger>
                <SelectContent>
                    {obras.map(obra => (
                        <SelectItem key={obra.id} value={obra.id}>
                            {obra.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
      </div>
      <div className="mt-8">
        <GanttChart obra={selectedObra} tasks={tasks} setTasks={setTasks} />
      </div>
    </div>
  );
}
