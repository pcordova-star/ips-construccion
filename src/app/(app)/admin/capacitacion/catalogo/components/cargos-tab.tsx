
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
import type { Cargo } from "@/types/capacitacion";
import { useAuth } from "@/hooks/use-auth";

export function CargosTab() {
  const { userProfile, loading: authLoading } = useAuth();
  const [cargos, setCargos] = React.useState<Cargo[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingCargo, setEditingCargo] = React.useState<Cargo | null>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    if (authLoading || !userProfile?.orgIds?.[0]) return;
    setLoading(true);
    const orgId = userProfile.orgIds[0];
    const q = query(collection(db, "cargos"), where("orgId", "==", orgId), orderBy("nombre"));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const cargosList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Cargo[];
      setCargos(cargosList);
      setLoading(false);
    }, (error) => {
        console.error("Error fetching cargos: ", error);
        toast({ title: "Error", description: "No se pudieron cargar los cargos.", variant: "destructive" });
        setLoading(false);
    });

    return () => unsubscribe();
  }, [userProfile, authLoading, toast]);

  const openDialog = (cargo: Cargo | null = null) => {
    setEditingCargo(cargo);
    setIsDialogOpen(true);
  };

  const handleDelete = async (cargoId: string) => {
    if (window.confirm("¿Estás seguro de que quieres eliminar este cargo?")) {
      try {
        await deleteDoc(doc(db, "cargos", cargoId));
        toast({ title: "Éxito", description: "Cargo eliminado correctamente." });
      } catch (error) {
        toast({ title: "Error", description: "No se pudo eliminar el cargo.", variant: "destructive" });
      }
    }
  };
  
  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userProfile?.orgIds?.[0]) {
        toast({ title: "Error", description: "No se pudo identificar la organización.", variant: "destructive"});
        return;
    }

    const formData = new FormData(e.currentTarget);
    const data = {
        nombre: formData.get('nombre') as string,
        descripcion: formData.get('descripcion') as string,
        activo: formData.get('activo') === 'on',
    };
    
    try {
        if (editingCargo) {
            const cargoRef = doc(db, "cargos", editingCargo.id!);
            await updateDoc(cargoRef, data);
            toast({ title: "Éxito", description: "Cargo actualizado."});
        } else {
            await addDoc(collection(db, "cargos"), { ...data, orgId: userProfile.orgIds[0] });
            toast({ title: "Éxito", description: "Cargo creado."});
        }
        setIsDialogOpen(false);
        setEditingCargo(null);
    } catch (error) {
        console.error("Error saving cargo: ", error);
        toast({ title: "Error", description: "No se pudo guardar el cargo.", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
            <CardTitle>Cargos</CardTitle>
            <CardDescription>Roles y posiciones laborales dentro de la organización.</CardDescription>
        </div>
        <Button onClick={() => openDialog()}><PlusCircle className="mr-2 h-4 w-4" />Nuevo Cargo</Button>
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
            ) : cargos.length > 0 ? (
              cargos.map((cargo) => (
                <TableRow key={cargo.id}>
                  <TableCell className="font-medium">{cargo.nombre}</TableCell>
                  <TableCell>{cargo.descripcion}</TableCell>
                  <TableCell>{cargo.activo ? "Activo" : "Inactivo"}</TableCell>
                  <TableCell className="text-right">
                     <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" className="h-8 w-8 p-0"><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem onClick={() => openDialog(cargo)}><Edit className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDelete(cargo.id!)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4" /> Eliminar</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            ) : (
                <TableRow><TableCell colSpan={4} className="text-center">No se encontraron cargos.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

       <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) setEditingCargo(null); setIsDialogOpen(open); }}>
        <DialogContent>
            <form onSubmit={handleFormSubmit}>
              <DialogHeader>
                <DialogTitle>{editingCargo ? "Editar" : "Nuevo"} Cargo</DialogTitle>
              </DialogHeader>
              <div className="py-4 space-y-4">
                 <div className="space-y-2">
                    <Label htmlFor="nombre">Nombre del Cargo</Label>
                    <Input id="nombre" name="nombre" defaultValue={editingCargo?.nombre} required />
                 </div>
                 <div className="space-y-2">
                    <Label htmlFor="descripcion">Descripción</Label>
                    <Input id="descripcion" name="descripcion" defaultValue={editingCargo?.descripcion} />
                 </div>
                 <div className="flex items-center space-x-2">
                    <Switch id="activo" name="activo" defaultChecked={editingCargo?.activo ?? true}/>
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
