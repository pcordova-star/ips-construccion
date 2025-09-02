
"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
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
import { PlusCircle, MoreVertical, Edit, Trash2 } from "lucide-react";
import { collection, getDocs, query, addDoc, Timestamp, DocumentData, QueryDocumentSnapshot, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DatePicker } from "@/components/shared/date-picker";
import { format } from "date-fns";
import { es } from "date-fns/locale";

type Obra = {
  id: string;
  name: string;
  description: string;
  amount: number; // Monto Bruto
  startDate: Timestamp;
  endDate: Timestamp;
};

const IVA_RATE = 0.19;

export default function ObrasPage() {
  const [obras, setObras] = React.useState<Obra[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false);

  const fetchObras = React.useCallback(async () => {
    try {
      const obrasCol = collection(db, "obras");
      const obraSnapshot = await getDocs(query(obrasCol, orderBy("name")));
      const obrasList = obraSnapshot.docs.map(
        (doc: QueryDocumentSnapshot<DocumentData>) => ({
          id: doc.id,
          ...doc.data(),
        })
      ) as Obra[];
      setObras(obrasList);
    } catch (error) {
      console.error("Error fetching obras:", error);
    }
  }, []);

  React.useEffect(() => {
    fetchObras();
  }, [fetchObras]);

  const handleAddObra = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const description = formData.get("description") as string;
    const amount = Number(formData.get("amount") as string);
    const startDateString = formData.get("startDate") as string;
    const endDateString = formData.get("endDate") as string;

    if (!name || !description || isNaN(amount) || !startDateString || !endDateString) return;

    try {
      const newObraData = {
        name,
        description,
        amount,
        startDate: Timestamp.fromDate(new Date(startDateString)),
        endDate: Timestamp.fromDate(new Date(endDateString)),
      };
      await addDoc(collection(db, "obras"), newObraData);
      await fetchObras();
      setIsAddDialogOpen(false);
      form.reset();
    } catch (e) {
      console.error("Error adding obra: ", e);
    }
  };

  return (
    <div className="flex-1 space-y-4 p-4 md:p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight font-headline">
            Gestión de Obras
          </h2>
          <p className="text-muted-foreground">
            Crea, visualiza y gestiona tus proyectos.
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              Agregar Obra
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Agregar Nueva Obra</DialogTitle>
              <DialogDescription>
                Completa los detalles del nuevo proyecto.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddObra}>
              <div className="grid gap-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nombre de la Obra</Label>
                  <Input id="name" name="name" required placeholder="Ej: Edificio Central, Torre Oriente" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Descripción</Label>
                  <Textarea id="description" name="description" required placeholder="Breve descripción del alcance del proyecto." />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startDate">Fecha de Inicio</Label>
                    <DatePicker name="startDate" className="w-full" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endDate">Fecha de Término</Label>
                    <DatePicker name="endDate" className="w-full" />
                  </div>
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="amount">Monto Bruto (CLP)</Label>
                    <Input id="amount" name="amount" type="number" required placeholder="250000000"/>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar Obra</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-6 mt-8 md:grid-cols-2 lg:grid-cols-3">
        {obras.map((obra) => {
           const netAmount = obra.amount / (1 + IVA_RATE);
           const ivaAmount = obra.amount - netAmount;
           return (
            <Card key={obra.id}>
                <CardHeader className="flex flex-row items-start justify-between">
                    <div className="space-y-1.5">
                        <CardTitle>{obra.name}</CardTitle>
                        <CardDescription className="line-clamp-2">{obra.description}</CardDescription>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">Abrir menú</span>
                            <MoreVertical className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10"><Trash2 className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </CardHeader>
                <CardContent className="grid gap-2 text-sm">
                    <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Inicio:</p> 
                        <p className="font-semibold text-right">{obra.startDate ? format(obra.startDate.toDate(), "dd-MM-yyyy", { locale: es }) : "N/A"}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Término:</p> 
                        <p className="font-semibold text-right">{obra.endDate ? format(obra.endDate.toDate(), "dd-MM-yyyy", { locale: es }) : "N/A"}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">Valor Neto:</p> 
                        <p className="font-semibold text-right">${netAmount.toLocaleString('es-CL', { maximumFractionDigits: 0 })}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                        <p className="text-muted-foreground">IVA (19%):</p> 
                        <p className="font-semibold text-right">${ivaAmount.toLocaleString('es-CL', { maximumFractionDigits: 0 })}</p>
                    </div>
                     <div className="grid grid-cols-2 gap-x-4 border-t pt-2 mt-1">
                        <p className="font-bold text-base">Monto Bruto:</p> 
                        <p className="font-bold text-base text-right">${obra.amount.toLocaleString('es-CL')}</p>
                    </div>
                </CardContent>
                <CardFooter>
                    <Button className="w-full">Ir a la Obra</Button>
                </CardFooter>
            </Card>
           )
        })}
      </div>
    </div>
  );
}

    