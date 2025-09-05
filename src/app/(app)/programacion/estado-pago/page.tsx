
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
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Obra } from "../page";
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Badge } from "@/components/ui/badge";

type PaymentStatusType = "Generado" | "Aprobado" | "Observado" | "Cancelado";

type PaymentStatus = {
    id: string;
    obraId: string;
    correlative: number;
    cutoffDate: Timestamp;
    totalAmount: number;
    status: PaymentStatusType;
}

type EnrichedPaymentStatus = PaymentStatus & {
    obraName: string;
};

const statusVariant: { [key in PaymentStatusType]: { variant: "default" | "secondary" | "destructive" | "outline", icon: React.ElementType } } = {
  "Generado": { variant: "outline", icon: FileWarning },
  "Aprobado": { variant: "default", icon: CheckCircle },
  "Observado": { variant: "destructive", icon: Edit },
  "Cancelado": { variant: "secondary", icon: XCircle },
};

export default function EstadoDePagoListPage() {
  const [obras, setObras] = React.useState<Pick<Obra, 'id' | 'name'>[]>([]);
  const [paymentStatuses, setPaymentStatuses] = React.useState<EnrichedPaymentStatus[]>([]);
  const [filteredStatuses, setFilteredStatuses] = React.useState<EnrichedPaymentStatus[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | "all">("all");
  const [isCancelDialogOpen, setIsCancelDialogOpen] = React.useState(false);
  const [selectedStatus, setSelectedStatus] = React.useState<PaymentStatus | null>(null);

  const { toast } = useToast();
  const router = useRouter();
  
  const fetchAllData = React.useCallback(async () => {
    try {
        const obrasCol = collection(db, "obras");
        const obrasQuery = query(obrasCol, orderBy("name"));
        const obrasSnapshot = await getDocs(obrasQuery);
        const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name })) as Pick<Obra, 'id' | 'name'>[];
        setObras(obrasList);

        const paymentStatusCol = collection(db, "estadosDePago");
        const paymentStatusQuery = query(paymentStatusCol, orderBy("correlative", "desc"));
        const paymentStatusSnapshot = await getDocs(paymentStatusQuery);
        const statusesList = paymentStatusSnapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => {
            const data = doc.data();
            const obra = obrasList.find(o => o.id === data.obraId);
            return {
                id: doc.id,
                ...data,
                obraName: obra?.name || 'N/A'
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
    if (selectedObraId === "all") {
        setFilteredStatuses(paymentStatuses);
    } else {
        setFilteredStatuses(paymentStatuses.filter(ps => ps.obraId === selectedObraId));
    }
  }, [selectedObraId, paymentStatuses]);

  const openCancelDialog = (status: PaymentStatus) => {
    setSelectedStatus(status);
    setIsCancelDialogOpen(true);
  };
  
  const handleCancelStatus = async () => {
    if (!selectedStatus) return;
    
    try {
        const statusRef = doc(db, "estadosDePago", selectedStatus.id);
        await updateDoc(statusRef, { status: "Cancelado" });
        
        toast({ title: "Éxito", description: `El Estado de Pago N°${selectedStatus.correlative} ha sido cancelado.`});
        await fetchAllData();

    } catch (error) {
        console.error("Error cancelling status:", error);
        toast({ title: "Error", description: "No se pudo cancelar el documento.", variant: "destructive" });
    } finally {
        setIsCancelDialogOpen(false);
        setSelectedStatus(null);
    }
  };


  return (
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
                <Select onValueChange={setSelectedObraId} value={selectedObraId}>
                    <SelectTrigger>
                    <SelectValue placeholder="Filtrar por obra..." />
                    </SelectTrigger>
                    <SelectContent>
                    <SelectItem value="all">Todas las Obras</SelectItem>
                    {obras.map((obra) => (
                        <SelectItem key={obra.id} value={obra.id}>
                        {obra.name}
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
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStatuses.map((status) => {
                const statusInfo = statusVariant[status.status];
                return (
                    <TableRow key={status.id}>
                        <TableCell className="font-medium">{status.correlative.toString().padStart(4, '0')}</TableCell>
                        <TableCell>{status.obraName}</TableCell>
                        <TableCell>{format(status.cutoffDate.toDate(), 'dd-MM-yyyy', { locale: es })}</TableCell>
                        <TableCell>${status.totalAmount.toLocaleString('es-CL')}</TableCell>
                        <TableCell>
                            <Badge variant={statusInfo.variant}>
                                <statusInfo.icon className="mr-1 h-3 w-3" />
                                {status.status}
                            </Badge>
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
              Esta acción marcará el Estado de Pago N° <span className="font-bold">{selectedStatus?.correlative.toString().padStart(4, '0')}</span> como "Cancelado". El número de correlativo quedará disponible para un futuro documento. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSelectedStatus(null)}>Cerrar</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancelStatus}>Confirmar Cancelación</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
