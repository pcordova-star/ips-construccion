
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
import { Badge } from "@/components/ui/badge";
import {
  PlusCircle,
  MoreVertical,
  Gavel,
  ShieldQuestion,
  Eye,
  FilePlus,
  Scale,
  ClipboardList
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/shared/date-picker";
import { useToast } from "@/hooks/use-toast";
import { addDoc, collection, doc, DocumentData, getDocs, orderBy, QueryDocumentSnapshot, query, serverTimestamp, Timestamp, updateDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { ProtocolTimeline } from "./components/protocol-timeline";


type CaseStatus = "Recibida" | "Investigación Interna" | "Derivada a Inspección" | "Finalizada" | "Rechazada";

type Case = {
    id: string;
    correlative: number;
    receptionDate: Timestamp;
    complainant?: string; // Nombre del denunciante
    accused?: string; // Nombre del denunciado
    incidentDate?: Timestamp;
    incidentLocation?: string;
    caseType: "Acoso Sexual" | "Acoso Laboral" | "Violencia";
    description: string;
    status: CaseStatus;
    investigationStartDate?: Timestamp;
    deadlineDate?: Timestamp;
};

const statusVariant: { [key in CaseStatus]: { variant: "destructive" | "outline" | "secondary" | "default" } } = {
  "Recibida": { variant: "outline" },
  "Investigación Interna": { variant: "destructive" },
  "Derivada a Inspección": { variant: "secondary" },
  "Finalizada": { variant: "default" },
  "Rechazada": { variant: "secondary" },
};


export default function LeyKarinPage() {
    const [cases, setCases] = React.useState<Case[]>([]);
    const [isAddCaseOpen, setIsAddCaseOpen] = React.useState(false);
    const { toast } = useToast();

    const fetchCases = React.useCallback(async () => {
        try {
            const casesCol = collection(db, "leyKarinCases");
            const q = query(casesCol, orderBy("receptionDate", "desc"));
            const snapshot = await getDocs(q);
            const list = snapshot.docs.map(
                (doc: QueryDocumentSnapshot<DocumentData>) => ({
                    id: doc.id,
                    ...doc.data(),
                })
            ) as Case[];
            setCases(list);
        } catch (error) {
            console.error("Error fetching cases:", error);
            toast({ title: "Error", description: "No se pudieron cargar los casos.", variant: "destructive" });
        }
    }, [toast]);

    React.useEffect(() => {
        fetchCases();
    }, [fetchCases]);
    
    const handleAddCase = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const formData = new FormData(form);

        const data = Object.fromEntries(formData.entries()) as {
            complainant: string;
            accused: string;
            caseType: Case['caseType'];
            description: string;
            incidentDate?: string;
            incidentLocation?: string;
        };

        if (!data.caseType || !data.description) {
            toast({ title: "Campos incompletos", description: "El tipo de caso y la descripción son obligatorios.", variant: "destructive" });
            return;
        }

        const receptionDate = new Date();
        const deadlineDate = new Date(receptionDate);
        deadlineDate.setDate(receptionDate.getDate() + 30); // 30 días de plazo para la investigación
        
        const nextCorrelative = cases.length > 0 ? Math.max(...cases.map(c => c.correlative)) + 1 : 1;

        const newCaseData: Omit<Case, 'id'> = {
            correlative: nextCorrelative,
            receptionDate: Timestamp.fromDate(receptionDate),
            deadlineDate: Timestamp.fromDate(deadlineDate),
            status: "Recibida" as CaseStatus,
            complainant: data.complainant || 'Anónimo',
            accused: data.accused,
            caseType: data.caseType,
            description: data.description,
            incidentLocation: data.incidentLocation,
            ...(data.incidentDate && { incidentDate: Timestamp.fromDate(new Date(data.incidentDate)) }),
        };

        try {
            await addDoc(collection(db, "leyKarinCases"), newCaseData);
            await fetchCases();
            toast({ title: "Éxito", description: `Se ha registrado el caso N°${newCorrelative} y comienza el plazo de investigación.` });
            setIsAddCaseOpen(false);
            form.reset();

        } catch (error) {
            console.error("Error adding case:", error);
            toast({ title: "Error", description: "No se pudo registrar el caso.", variant: "destructive" });
        }
    }


    return (
        <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
            <div className="flex items-center justify-between space-y-2">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight font-headline">
                        Módulo de Convivencia Laboral (Ley Karin)
                    </h2>
                    <p className="text-muted-foreground">
                        Gestión de protocolo para la prevención, investigación y sanción del acoso.
                    </p>
                </div>
                 <Button onClick={() => setIsAddCaseOpen(true)}>
                    <FilePlus className="mr-2 h-4 w-4" />
                    Registrar Denuncia
                </Button>
            </div>
            
             <Card>
                <CardHeader>
                    <CardTitle>Protocolo de Actuación y Plazos Legales</CardTitle>
                    <CardDescription>Diagrama de flujo del proceso de investigación según la Ley 21.643.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ProtocolTimeline />
                </CardContent>
            </Card>

             <Card>
                <CardHeader>
                    <CardTitle>Casos Registrados</CardTitle>
                    <CardDescription>Listado de todas las denuncias y su estado actual.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>N° Caso</TableHead>
                                <TableHead>Fecha Recepción</TableHead>
                                <TableHead>Tipo de Caso</TableHead>
                                <TableHead>Estado</TableHead>
                                <TableHead>Plazo Máx. Investigación</TableHead>
                                <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                        </TableHeader>
                         <TableBody>
                            {cases.map(c => (
                                <TableRow key={c.id}>
                                    <TableCell className="font-medium">{c.correlative.toString().padStart(4, '0')}</TableCell>
                                    <TableCell>{format(c.receptionDate.toDate(), 'dd-MM-yyyy', { locale: es })}</TableCell>
                                    <TableCell>{c.caseType}</TableCell>
                                    <TableCell><Badge variant={statusVariant[c.status].variant}>{c.status}</Badge></TableCell>
                                    <TableCell className="text-destructive font-medium">{format(c.deadlineDate!.toDate(), 'dd-MM-yyyy', { locale: es })}</TableCell>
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
                                                <DropdownMenuItem><Eye className="mr-2 h-4 w-4"/>Ver Ficha del Caso</DropdownMenuItem>
                                                <DropdownMenuItem><ClipboardList className="mr-2 h-4 w-4"/>Registrar Hito</DropdownMenuItem>
                                                <DropdownMenuItem><Gavel className="mr-2 h-4 w-4"/>Finalizar Investigación</DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                         </TableBody>
                    </Table>
                </CardContent>
            </Card>

             <Dialog open={isAddCaseOpen} onOpenChange={setIsAddCaseOpen}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Registrar Nueva Denuncia</DialogTitle>
                        <DialogDescription>
                            La información será tratada de forma confidencial según el protocolo.
                        </DialogDescription>
                    </DialogHeader>
                    <ScrollArea className="max-h-[70vh] p-1">
                    <form onSubmit={handleAddCase} className="p-4 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="complainant">Nombre del Denunciante (Opcional, puede ser anónimo)</Label>
                                <Input id="complainant" name="complainant" placeholder="Nombre completo"/>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="accused">Nombre del Denunciado (Opcional)</Label>
                                <Input id="accused" name="accused" placeholder="Nombre completo"/>
                            </div>
                        </div>
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <div className="space-y-2">
                                <Label htmlFor="incidentDate">Fecha de los hechos (aprox.)</Label>
                                <DatePicker name="incidentDate" className="w-full" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="incidentLocation">Lugar de los hechos</Label>
                                <Input id="incidentLocation" name="incidentLocation" placeholder="Ej: Oficina central, Obra X, Bodega..." />
                            </div>
                        </div>
                        <div className="space-y-2">
                             <Label htmlFor="caseType">Tipo de Caso</Label>
                             <Select name="caseType" required>
                                <SelectTrigger id="caseType">
                                    <SelectValue placeholder="Selecciona el tipo de conducta" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Acoso Laboral">Acoso Laboral</SelectItem>
                                    <SelectItem value="Acoso Sexual">Acoso Sexual</SelectItem>
                                    <SelectItem value="Violencia">Violencia en el Trabajo</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                             <Label htmlFor="description">Descripción detallada de los hechos</Label>
                             <Textarea id="description" name="description" required className="min-h-32" placeholder="Relata los hechos, fechas aproximadas, lugar y personas involucradas de la forma más detallada posible."/>
                        </div>

                         <DialogFooter className="mt-4">
                            <Button type="button" variant="outline" onClick={() => setIsAddCaseOpen(false)}>Cancelar</Button>
                            <Button type="submit">Registrar Denuncia</Button>
                        </DialogFooter>
                    </form>
                    </ScrollArea>
                </DialogContent>
            </Dialog>

        </div>
    )
}
