
"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, MoreVertical, Edit, Trash2, GitBranch } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { collection, query, where, orderBy, onSnapshot, addDoc, updateDoc, deleteDoc, doc, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Curricula, Cargo, Proceso, Course } from "@/types/capacitacion";
import { useAuth } from "@/hooks/use-auth";
import { MultiSelect, type Option as MultiSelectOption } from "@/components/shared/multi-select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

const peligrosCriticosOptions: MultiSelectOption[] = [
    { value: 'caída', label: 'Caída de Altura' },
    { value: 'energía', label: 'Energías Peligrosas' },
    { value: 'atrapamiento', label: 'Atrapamiento' },
    { value: 'espacio_confinado', label: 'Espacio Confinado' },
    { value: 'izaje', label: 'Izaje Crítico' },
];

export function MallasTab() {
  const { userProfile, loading: authLoading } = useAuth();
  const [curricula, setCurricula] = React.useState<Curricula[]>([]);
  const [cargos, setCargos] = React.useState<MultiSelectOption[]>([]);
  const [procesos, setProcesos] = React.useState<MultiSelectOption[]>([]);
  const [courses, setCourses] = React.useState<MultiSelectOption[]>([]);
  
  const [loading, setLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingCurricula, setEditingCurricula] = React.useState<Curricula | null>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    if (authLoading || !userProfile?.orgIds?.[0]) return;
    setLoading(true);
    const orgId = userProfile.orgIds[0];
    
    const collectionsToFetch = [
        { name: "curricula", setter: setCurricula, field: 'nombre' },
        { name: "cargos", setter: setCargos, field: 'nombre' },
        { name: "procesos", setter: setProcesos, field: 'nombre' },
        { name: "courses", setter: setCourses, field: 'titulo' },
    ];
    
    const unsubscribes = collectionsToFetch.map(({ name, setter, field }) => {
      const q = query(collection(db, name), where("orgId", "==", orgId), orderBy(field));
      return onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(doc => ({ 
            id: doc.id,
            value: doc.id,
            label: doc.data()[field],
            ...doc.data()
        }));
        // @ts-ignore
        setter(list);
      }, (error) => console.error(`Error fetching ${name}:`, error));
    });
    
    setLoading(false);
    return () => unsubscribes.forEach(unsub => unsub());
  }, [userProfile, authLoading]);

  // TODO: Implement logic for openDialog, handleDelete, handleFormSubmit

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
            <CardTitle>Mallas Curriculares</CardTitle>
            <CardDescription>Define las rutas de aprendizaje y cursos obligatorios.</CardDescription>
        </div>
        <Button onClick={() => setIsDialogOpen(true)}><PlusCircle className="mr-2 h-4 w-4" />Nueva Malla</Button>
      </CardHeader>
      <CardContent>
        {/* Table to list curricula */}
      </CardContent>

       <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl">
            <DialogHeader>
                <DialogTitle>{editingCurricula ? "Editar" : "Nueva"} Malla Curricular</DialogTitle>
                <DialogDescription>
                    Define un conjunto de reglas para asignar cursos automáticamente.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4">
                <div className="space-y-2 mb-4">
                    <Label htmlFor="malla-nombre">Nombre de la Malla</Label>
                    <Input id="malla-nombre" placeholder="Ej: Malla General de Seguridad" />
                </div>
                 <div className="flex items-center space-x-2 mb-6">
                    <Switch id="malla-activa" />
                    <Label htmlFor="malla-activa">Activa</Label>
                </div>
                
                <Separator />
                
                <div className="py-4">
                    <h4 className="font-semibold mb-2">Reglas de Asignación</h4>
                    <div className="border rounded-lg p-4 space-y-4">
                        <p className="text-sm text-muted-foreground">
                            Define una condición: <span className="font-bold">SI</span> un trabajador tiene uno de estos cargos/procesos/peligros, <span className="font-bold">ENTONCES</span> se le asignarán los siguientes cursos.
                        </p>
                         <div className="space-y-2">
                             <Label>SI el trabajador pertenece a (Cargos):</Label>
                             <MultiSelect options={cargos} placeholder="Seleccionar cargos..." selected={[]} />
                         </div>
                         <div className="space-y-2">
                             <Label>Y pertenece a (Procesos):</Label>
                             <MultiSelect options={procesos} placeholder="Seleccionar procesos..." selected={[]} />
                         </div>
                          <div className="space-y-2">
                             <Label>Y está en un sitio con (Peligros Críticos):</Label>
                             <MultiSelect options={peligrosCriticosOptions} placeholder="Seleccionar peligros..." selected={[]} />
                         </div>
                         <Separator className="my-4"/>
                          <div className="space-y-2">
                             <Label className="font-bold">ENTONCES asignar estos Cursos Obligatorios:</Label>
                             <MultiSelect options={courses} placeholder="Seleccionar cursos..." selected={[]} />
                         </div>
                    </div>
                </div>

            </div>
             <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
                <Button>Guardar Malla</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

