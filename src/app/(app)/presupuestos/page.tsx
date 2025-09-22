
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
    Copy,
    Trash2
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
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
  deleteDoc
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Obra = {
  id: string;
  name: string;
}

type Budget = {
    id: string;
    obraId: string;
    correlative: number;
    name: string;
    createdAt: Timestamp;
    totalAmount: number;
    status: "Borrador" | "Presentado" | "Aprobado" | "Rechazado";
}

type EnrichedBudget = Budget & {
    obraName: string;
};

const statusVariant: { [key in Budget['status']]: { variant: "secondary" | "outline" | "default" | "destructive" } } = {
  "Borrador": { variant: "secondary" },
  "Presentado": { variant: "outline" },
  "Aprobado": { variant: "default" },
  "Rechazado": { variant: "destructive" },
};

export default function PresupuestosPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [budgets, setBudgets] = React.useState<EnrichedBudget[]>([]);
  const [filteredBudgets, setFilteredBudgets] = React.useState<EnrichedBudget[]>([]);
  const [selectedObraId, setSelectedObraId] = React.useState<string | "all">("all");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [deletingBudget, setDeletingBudget] = React.useState<Budget | null>(null);

  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const fetchAllData = React.useCallback(async () => {
    try {
        const obrasCol = collection(db, "obras");
        const obrasQuery = query(obrasCol, orderBy("name"));
        const obrasSnapshot = await getDocs(obrasQuery);
        const obrasList = obrasSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Obra[];
        setObras(obrasList);

        const budgetsCol = collection(db, "budgets");
        const budgetsQuery = query(budgetsCol, orderBy("createdAt", "desc"));
        const budgetsSnapshot = await getDocs(budgetsQuery);
        const budgetsList = budgetsSnapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => {
            const data = doc.data() as Budget;
            const obra = obrasList.find(o => o.id === data.obraId);
            return {
                ...data,
                id: doc.id,
                obraName: obra?.name || 'N/A'
            }
        }) as EnrichedBudget[];
        setBudgets(budgetsList);
        
        // Apply initial filtering after data is fetched
        const obraIdFromUrl = searchParams.get('obraId');
        const initialFilterId = obraIdFromUrl || 'all';
        setSelectedObraId(initialFilterId);

        if (initialFilterId === 'all') {
            setFilteredBudgets(budgetsList);
        } else {
            setFilteredBudgets(budgetsList.filter(b => b.obraId === initialFilterId));
        }

    } catch (error) {
        console.error("Error fetching data:", error);
        toast({ title: "Error", description: "No se pudieron cargar los datos.", variant: "destructive" });
    }
  }, [toast, searchParams]);

  React.useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  React.useEffect(() => {
    if (selectedObraId === "all") {
        setFilteredBudgets(budgets);
    } else {
        setFilteredBudgets(budgets.filter(b => b.obraId === selectedObraId));
    }
  }, [selectedObraId, budgets]);
  
  const openDeleteDialog = (budget: Budget) => {
    setDeletingBudget(budget);
    setIsDeleteDialogOpen(true);
  };
  
  const handleDeleteBudget = async () => {
    if (!deletingBudget) return;
    try {
        await deleteDoc(doc(db, "budgets", deletingBudget.id));
        toast({ title: "Éxito", description: `El presupuesto N°${deletingBudget.correlative} ha sido eliminado.`});
        await fetchAllData();
    } catch (error) {
        console.error("Error deleting budget:", error);
        toast({ title: "Error", description: "No se pudo eliminar el presupuesto.", variant: "destructive" });
    } finally {
        setIsDeleteDialogOpen(false);
        setDeletingBudget(null);
    }
  };


  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Gestión de Presupuestos
          </h2>
          <p className="text-muted-foreground">
            Crea, visualiza y administra los presupuestos de tus obras.
          </p>
        </div>
        <Button asChild>
          <Link href="/presupuestos/nuevo">
            <PlusCircle className="mr-2 h-4 w-4" />
            Nuevo Presupuesto
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Listado de Presupuestos</CardTitle>
          <CardDescription>
            Historial de todos los presupuestos generados para las obras.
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
                <TableHead>Nombre</TableHead>
                <TableHead>Obra</TableHead>
                <TableHead>Fecha Creación</TableHead>
                <TableHead>Monto Total</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredBudgets.map((budget) => {
                const statusInfo = statusVariant[budget.status];
                return (
                    <TableRow key={budget.id}>
                        <TableCell className="font-medium">{budget.correlative?.toString().padStart(4, '0')}</TableCell>
                        <TableCell>{budget.name}</TableCell>
                        <TableCell>{budget.obraName}</TableCell>
                        <TableCell>{budget.createdAt ? format(budget.createdAt.toDate(), 'dd-MM-yyyy', { locale: es }) : 'N/A'}</TableCell>
                        <TableCell>${budget.totalAmount.toLocaleString('es-CL')}</TableCell>
                        <TableCell>
                            <Badge variant={statusInfo.variant}>
                                {budget.status}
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
                                   <DropdownMenuSeparator />
                                   <DropdownMenuItem onSelect={() => router.push(`/presupuestos/nuevo?id=${budget.id}`)}>
                                     <Eye className="mr-2 h-4 w-4" /> Ver / Editar
                                   </DropdownMenuItem>
                                   <DropdownMenuItem onSelect={() => alert('Próximamente: Duplicar presupuesto')}>
                                     <Copy className="mr-2 h-4 w-4" /> Duplicar
                                   </DropdownMenuItem>
                                   <DropdownMenuSeparator />
                                   <DropdownMenuItem
                                        onSelect={() => openDeleteDialog(budget)}
                                        className="text-destructive focus:text-destructive"
                                    >
                                     <Trash2 className="mr-2 h-4 w-4" /> Eliminar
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
      
       <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Estás seguro de que quieres eliminar este presupuesto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará el presupuesto <span className="font-bold">N°{deletingBudget?.correlative.toString().padStart(4,'0')}</span> permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletingBudget(null)}>Cerrar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteBudget}>Confirmar Eliminación</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
