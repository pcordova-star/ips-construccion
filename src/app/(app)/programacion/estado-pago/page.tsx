

"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
    PlusCircle,
    MoreVertical,
    Eye,
    Edit,
    XCircle,
    CheckCircle,
    FileWarning,
    History,
    File,
    Upload,
    Loader2,
    Download
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  collection,
  getDocs,
  query,
  where,
  orderBy,
  doc,
  DocumentData,
  QueryDocumentSnapshot,
  Timestamp,
  updateDoc,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Site } from "../page";
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";


type PaymentStatusType = "Generado" | "Aprobado" | "Observado" | "Cancelado";

type PaymentStatus = {
    id: string;
    siteId: string;
    correlative: number;
    cutoffDate: Timestamp;
    totalAmount: number;
    status: PaymentStatusType;
}

type SupportDocument = {
    id: string;
    fileName: string;
    fileUrl: string;
    createdAt: Timestamp;
}

type EnrichedPaymentStatus = PaymentStatus & {
    siteName: string;
};

const statusVariant: { [key in PaymentStatusType]: { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ElementType } } = {
  "Generado": { variant: "outline", icon: FileWarning },
  "Aprobado": { variant: "default", icon: CheckCircle },
  "Observado": { variant: "destructive", icon: Edit },
  "Cancelado": { variant: "secondary", icon: XCircle },
};

function SupportDocumentsDialog({ status, isOpen, onOpenChange }: { status: EnrichedPaymentStatus | null, isOpen: boolean, onOpenChange: (open: boolean) => void }) {
    const [documents, setDocuments] = React.useState<SupportDocument[]>([]);
    const [isUploading, setIsUploading] = React.useState(false);
    const [uploadProgress, setUploadProgress] = React.useState(0);
    const { toast } = useToast();

    const fetchDocuments = React.useCallback(async () => {
        if (!status) return;
        const docsRef = collection(db, "estadosDePago", status.id, "supportDocuments");
        const q = query(docsRef, orderBy("createdAt", "desc"));
        const snapshot = await getDocs(q);
        const docsList = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as SupportDocument));
        setDocuments(docsList);
    }, [status]);

    React.useEffect(() => {
        if (isOpen) {
            fetchDocuments();
        }
    }, [isOpen, fetchDocuments]);

    const handleFileUpload = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!status) return;
        const form = event.currentTarget;
        const fileInput = form.elements.namedItem("supportFile") as HTMLInputElement;

        if (!fileInput.files || fileInput.files.length === 0) {
            toast({ title: "Error", description: "Por favor, selecciona un archivo." });
            return;
        }

        const file = fileInput.files[0];
        setIsUploading(true);
        setUploadProgress(0);

        const storageRef = ref(storage, `paymentStatusDocuments/${status.siteId}/${status.id}/${file.name}`);
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on(
            "state_changed",
            (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                setUploadProgress(progress);
            },
            (error) => {
                console.error("Upload error:", error);
                toast({ title: "Error de Subida", description: "No se pudo subir el archivo.", variant: "destructive" });
                setIsUploading(false);
            },
            async () => {
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                await addDoc(collection(db, "estadosDePago", status.id, "supportDocuments"), {
                    fileName: file.name,
                    fileUrl: downloadURL,
                    createdAt: serverTimestamp(),
                    siteId: status.siteId, 
                    siteName: status.siteName,
                    paymentStatusCorrelative: status.correlative,
                });

                toast({ title: "Éxito", description: "Documento subido y asociado al estado de pago." });
                setIsUploading(false);
                form.reset();
                await fetchDocuments();
            }
        );
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Documentación de Respaldo</DialogTitle>
                    <DialogDescription>
                        Archivos asociados al Estado de Pago N°{status?.correlative.toString().padStart(4, '0')} para la obra {status?.siteName}.
                    </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                    <div className="space-y-4">
                        <h4 className="font-medium">Subir Nuevo Documento</h4>
                        <form onSubmit={handleFileUpload} className="space-y-4">
                            <div>
                                <Label htmlFor="supportFile">Archivo</Label>
                                <Input id="supportFile" name="supportFile" type="file" required disabled={isUploading} />
                            </div>
                            {isUploading && (
                                <div className="space-y-2">
                                    <Progress value={uploadProgress} />
                                    <p className="text-sm text-muted-foreground text-center">Subiendo... {Math.round(uploadProgress)}%</p>
                                </div>
                            )}
                            <Button type="submit" className="w-full" disabled={isUploading}>
                                {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                                Subir Archivo
                            </Button>
                        </form>
                    </div>
                    <div className="space-y-4">
                         <h4 className="font-medium">Documentos Adjuntos</h4>
                         <ScrollArea className="h-64 border rounded-md">
                            <div className="p-4 space-y-2">
                                {documents.length === 0 ? (
                                    <p className="text-sm text-muted-foreground text-center">No hay documentos adjuntos.</p>
                                ) : (
                                    documents.map(doc => (
                                        <div key={doc.id} className="flex items-center justify-between p-2 rounded-md bg-muted">
                                            <div className="flex items-center gap-2 truncate">
                                                <File className="h-4 w-4 flex-shrink-0" />
                                                <span className="truncate text-sm" title={doc.fileName}>{doc.fileName}</span>
                                            </div>
                                            <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                                                <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer"><Download className="h-4 w-4"/></a>
                                            </Button>
                                        </div>
                                    ))
                                )}
                            </div>
                         </ScrollArea>
                    </div>
                </div>
                 <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cerrar</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}



export default function EstadoDePagoListPage() {
  const [sites, setSites] = React.useState<Pick<Site, 'id' | 'name'>[]>([]);
  const [paymentStatuses, setPaymentStatuses] = React.useState<EnrichedPaymentStatus[]>([]);
  const [filteredStatuses, setFilteredStatuses] = React.useState<EnrichedPaymentStatus[]>([]);
  const [selectedSiteId, setSelectedSiteId] = React.useState<string | "all">("all");
  const [isCancelDialogOpen, setIsCancelDialogOpen] = React.useState(false);
  const [deletingBudget, setDeletingBudget] = React.useState<PaymentStatus | null>(null);
  const [isDocDialogOpen, setIsDocDialogOpen] = React.useState(false);
  const [selectedStatusForDocs, setSelectedStatusForDocs] = React.useState<EnrichedPaymentStatus | null>(null);


  const { toast } = useToast();
  const router = useRouter();
  
  const fetchAllData = React.useCallback(async () => {
    try {
        const sitesCol = collection(db, "sites");
        const sitesQuery = query(sitesCol, orderBy("name"));
        const sitesSnapshot = await getDocs(sitesQuery);
        const sitesList = sitesSnapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name })) as Pick<Site, 'id' | 'name'>[];
        setSites(sitesList);

        const paymentStatusCol = collection(db, "estadosDePago");
        const paymentStatusQuery = query(paymentStatusCol, orderBy("correlative", "desc"));
        const paymentStatusSnapshot = await getDocs(paymentStatusQuery);
        const statusesList = paymentStatusSnapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => {
            const data = doc.data();
            const site = sitesList.find(o => o.id === data.siteId);
            return {
                id: doc.id,
                ...data,
                siteName: site?.name || 'N/A'
            }
        }) as EnrichedPaymentStatus[];
        setPaymentStatuses(statusesList);
        setFilteredStatuses(statusesList);

    } catch (error) {
        console.error("Error fetching data:", error);
        toast({ title: "Error", description: "No se pudieron cargar los datos.", variant: "destructive" });
    }
  }, [toast]);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  React.useEffect(() => {
    if (selectedSiteId === "all") {
        setFilteredStatuses(paymentStatuses);
    } else {
        setFilteredStatuses(paymentStatuses.filter(ps => ps.siteId === selectedSiteId));
    }
  }, [selectedSiteId, paymentStatuses]);

  const openCancelDialog = (status: PaymentStatus) => {
    setDeletingBudget(status);
    setIsCancelDialogOpen(true);
  };

  const openDocsDialog = (status: EnrichedPaymentStatus) => {
    setSelectedStatusForDocs(status);
    setIsDocDialogOpen(true);
  };
  
  const handleCancelStatus = async () => {
    if (!deletingBudget) return;
    
    try {
        const statusRef = doc(db, "estadosDePago", deletingBudget.id);
        await updateDoc(statusRef, { status: "Cancelado" });
        
        toast({ title: "Éxito", description: `El Estado de Pago N°${deletingBudget.correlative} ha sido cancelado.`});
        await fetchAllData();

    } catch (error) {
        console.error("Error cancelling status:", error);
        toast({ title: "Error", description: "No se pudo cancelar el documento.", variant: "destructive" });
    } finally {
        setIsCancelDialogOpen(false);
        setDeletingBudget(null);
    }
  };


  return (
    <>
      <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight font-headline">
              Gestión de Estados de Pago
            </h2>
            <p className="text-muted-foreground">
              Visualiza, crea y administra los estados de pago de tus obras.
            </p>
          </div>
          <Button asChild>
            <Link href="/programacion/estado-pago/nuevo">
              <PlusCircle className="mr-2 h-4 w-4" />
              Nuevo Estado de Pago
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Listado Maestro</CardTitle>
            <CardDescription>
              Historial de todos los estados de pago generados.
            </CardDescription>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                <div className="space-y-2">
                  <Select onValueChange={setSelectedSiteId} value={selectedSiteId}>
                      <SelectTrigger>
                      <SelectValue placeholder="Filtrar por obra..." />
                      </SelectTrigger>
                      <SelectContent>
                      <SelectItem value="all">Todas las Obras</SelectItem>
                      {sites.map((site) => (
                          <SelectItem key={site.id} value={site.id}>
                          {site.name}
                          </SelectItem>
                      ))}
                      </SelectContent>
                  </Select>
                </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N°</TableHead>
                  <TableHead>Obra</TableHead>
                  <TableHead>Fecha de Corte</TableHead>
                  <TableHead>Monto Total</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Documentación</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStatuses.map((status) => {
                  const statusInfo = statusVariant[status.status];
                  return (
                      <TableRow key={status.id}>
                          <TableCell className="font-medium">{status.correlative.toString().padStart(4, '0')}</TableCell>
                          <TableCell>{status.siteName}</TableCell>
                          <TableCell>{format(status.cutoffDate.toDate(), 'dd-MM-yyyy', { locale: es })}</TableCell>
                          <TableCell>${status.totalAmount.toLocaleString('es-CL')}</TableCell>
                          <TableCell>
                              <Badge variant={statusInfo.variant}>
                                  <statusInfo.icon className="mr-1 h-3 w-3" />
                                  {status.status}
                              </Badge>
                          </TableCell>
                          <TableCell>
                            <Button variant="outline" size="sm" onClick={() => openDocsDialog(status)}>
                                <File className="mr-2 h-4 w-4" />
                                Gestionar
                            </Button>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" className="h-8 w-8 p-0">
                                        <span className="sr-only">Abrir menú</span>
                                        <MoreVertical className="h-4 w-4"/>
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                                    <DropdownMenuItem onSelect={() => router.push(`/programacion/estado-pago/nuevo?id=${status.id}`)}>
                                      <Eye className="mr-2 h-4 w-4" /> Ver / Imprimir
                                    </DropdownMenuItem>
                                    <DropdownMenuItem 
                                          onSelect={() => router.push(`/programacion/estado-pago/nuevo?id=${status.id}&edit=true`)}
                                          disabled={status.status === 'Cancelado' || status.status === 'Aprobado'}
                                      >
                                      <Edit className="mr-2 h-4 w-4" /> Editar
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                          onSelect={() => openCancelDialog(status)}
                                          disabled={status.status === 'Cancelado' || status.status === 'Aprobado'}
                                          className="text-destructive focus:text-destructive"
                                      >
                                      <XCircle className="mr-2 h-4 w-4" /> Cancelar
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                      </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        
        <AlertDialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Estás seguro de que quieres cancelar este documento?</AlertDialogTitle>
              <AlertDialogDescription>
                Esta acción marcará el Estado de Pago N° <span className="font-bold">{deletingBudget?.correlative.toString().padStart(4, '0')}</span> como "Cancelado". El número de correlativo NO se reutilizará. Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setDeletingBudget(null)}>Cerrar</AlertDialogCancel>
              <AlertDialogAction onClick={handleCancelStatus}>Confirmar Cancelación</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <SupportDocumentsDialog 
        status={selectedStatusForDocs}
        isOpen={isDocDialogOpen}
        onOpenChange={setIsDocDialogOpen}
      />
    </>
  );
}
