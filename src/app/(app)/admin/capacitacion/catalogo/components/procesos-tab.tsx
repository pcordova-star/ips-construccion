
"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, MoreVertical, Edit, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { collection, query, where, orderBy, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Proceso } from "@/types/capacitacion";
import { useAuth } from "@/hooks/use-auth";

export function ProcesosTab() {
  const { userProfile, loading: authLoading } = useAuth();
  const [procesos, setProcesos] = React.useState<Proceso[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingProceso, setEditingProceso] = React.useState<Proceso | null>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    if (authLoading || !userProfile?.orgIds?.[0]) return;
    setLoading(true);
    const orgId = userProfile.orgIds[0];
    const q = query(collection(db, "procesos"), where("orgId", "==", orgId), orderBy("nombre"));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const procesosList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Proceso[];
      setProcesos(procesosList);
      setLoading(false);
    }, (error) => {
        console.error("Error fetching procesos: ", error);
        toast({ title: "Error", description: "No se pudieron cargar los procesos.", variant: "destructive" });
        setLoading(false);
    });

    return () => unsubscribe();
  }, [userProfile, authLoading, toast]);

  const openDialog = (proceso: Proceso | null = null) => {
    setEditingProceso(proceso);
    setIsDialogOpen(true);
  };

  const handleDelete = async (procesoId: string) => {
    if (window.confirm("¿Estás seguro de que quieres eliminar este proceso?")) {
      try {
        await deleteDoc(doc(db, "procesos", procesoId));
        toast({ title: "Éxito", description: "Proceso eliminado correctamente." });
      } catch (error) {
        toast({ title: "Error", description: "No se pudo eliminar el proceso.", variant: "destructive" });
      }
    }
  };
  
  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userProfile?.orgIds?.[0]) return;

    const formData = new FormData(e.currentTarget);
    const data = {
        nombre: formData.get('nombre') as string,
        descripcion: formData.get('descripcion') as string,
        activo: formData.get('activo') === 'on',
    };
    
    try {
        if (editingProceso) {
            const procesoRef = doc(db, "procesos", editingProceso.id!);
            await updateDoc(procesoRef, data);
            toast({ title: "Éxito", description: "Proceso actualizado."});
        } else {
            await addDoc(collection(db, "procesos"), { ...data, orgId: userProfile.orgIds[0] });
            toast({ title: "Éxito", description: "Proceso creado."});
        }
        setIsDialogOpen(false);
        setEditingProceso(null);
    } catch (error) {
        console.error("Error saving proceso: ", error);
        toast({ title: "Error", description: "No se pudo guardar el proceso.", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
            <CardTitle>Procesos</CardTitle>
            <CardDescription>Procesos productivos o áreas de la empresa.</CardDescription>
        </div>
        <Button onClick={() => openDialog()}><PlusCircle className="mr-2 h-4 w-4" />Nuevo Proceso</Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
                <TableRow><TableCell colSpan={4} className="text-center">Cargando...</TableCell></TableRow>
            ) : procesos.length > 0 ? (
              procesos.map((proceso) => (
                <TableRow key={proceso.id}>
                  <TableCell className="font-medium">{proceso.nombre}</TableCell>
                  <TableCell>{proceso.descripcion}</TableCell>
                  <TableCell>{proceso.activo ? "Activo" : "Inactivo"}</TableCell>
                  <TableCell className="text-right">
                     <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem onClick={() => openDialog(proceso)}><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDelete(proceso.id!)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            ) : (
                <TableRow><TableCell colSpan={4} className="text-center">No se encontraron procesos.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

       <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) setEditingProceso(null); setIsDialogOpen(open); }}>
        <DialogContent>
            <form onSubmit={handleFormSubmit}>
              <DialogHeader>
                <DialogTitle>{editingProceso ? "Editar" : "Nuevo"} Proceso</DialogTitle>
              </DialogHeader>
              <div className="py-4 space-y-4">
                 <div className="space-y-2">
                    <Label htmlFor="nombre">Nombre del Proceso</Label>
                    <Input id="nombre" name="nombre" defaultValue={editingProceso?.nombre} required />
                 </div>
                 <div className="space-y-2">
                    <Label htmlFor="descripcion">Descripción</Label>
                    <Input id="descripcion" name="descripcion" defaultValue={editingProceso?.descripcion} />
                 </div>
                 <div className="flex items-center space-x-2">
                    <Switch id="activo" name="activo" defaultChecked={editingProceso?.activo ?? true}/>
                    <Label htmlFor="activo">Activo</Label>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar</Button>
              </DialogFooter>
            </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
