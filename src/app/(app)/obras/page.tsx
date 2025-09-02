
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

type Obra = {
  id: string;
  name: string;
  description: string;
  amount: number;
  deadline: Timestamp;
};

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
    const deadlineString = formData.get("deadline") as string;

    if (!name || !description || isNaN(amount) || !deadlineString) return;

    try {
      const newObraData = {
        name,
        description,
        amount,
        deadline: Timestamp.fromDate(new Date(deadlineString)),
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
                        <Label htmlFor="amount">Monto (CLP)</Label>
                        <Input id="amount" name="amount" type="number" required placeholder="250000000"/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="deadline">Plazo (Fecha de Término)</Label>
                        <Input id="deadline" name="deadline" type="date" required />
                    </div>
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
        {obras.map((obra) => (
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
            <CardContent>
              <div className="text-sm text-muted-foreground">
                <p>Monto: <span className="font-bold text-foreground">${obra.amount.toLocaleString('es-CL')}</span></p>
                <p>Plazo: <span className="font-bold text-foreground">{new Date(obra.deadline.toDate()).toLocaleDateString('es-CL')}</span></p>
              </div>
            </CardContent>
            <CardFooter>
                <Button className="w-full">Ir a la Obra</Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
