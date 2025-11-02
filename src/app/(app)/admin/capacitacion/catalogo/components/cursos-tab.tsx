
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
import { PlusCircle, MoreVertical, Edit, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Course } from "@/types/capacitacion";
import { useAuth } from "@/hooks/use-auth";
import { Switch } from "@/components/ui/switch";
import { MultiSelect } from "@/components/shared/multi-select";

export function CursosTab() {
  const { userProfile, loading: authLoading } = useAuth();
  const [courses, setCourses] = React.useState<Course[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingCourse, setEditingCourse] = React.useState<Course | null>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    if (authLoading || !userProfile?.orgIds?.[0]) return;
    setLoading(true);
    const orgId = userProfile.orgIds[0];
    const q = query(collection(db, "courses"), where("orgId", "==", orgId), orderBy("titulo"));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const coursesList = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Course[];
      setCourses(coursesList);
      setLoading(false);
    }, (error) => {
        console.error("Error fetching courses: ", error);
        toast({ title: "Error", description: "No se pudieron cargar los cursos.", variant: "destructive" });
        setLoading(false);
    });

    return () => unsubscribe();
  }, [userProfile, authLoading, toast]);
  
  const courseOptions = React.useMemo(() => {
      return courses.map(c => ({ value: c.id!, label: c.titulo }));
  }, [courses]);

  const openDialog = (course: Course | null = null) => {
    setEditingCourse(course);
    setIsDialogOpen(true);
  };

  const handleDelete = async (courseId: string) => {
    if (window.confirm("¿Estás seguro de que quieres eliminar este curso?")) {
      try {
        await deleteDoc(doc(db, "courses", courseId));
        toast({ title: "Éxito", description: "Curso eliminado correctamente." });
      } catch (error) {
        console.error("Error deleting course: ", error);
        toast({ title: "Error", description: "No se pudo eliminar el curso.", variant: "destructive" });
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
        titulo: formData.get('titulo') as string,
        tipo: formData.get('tipo') as Course['tipo'],
        horas: Number(formData.get('horas')),
        habilitante: formData.get('habilitante') === 'on',
        prerequisitos: formData.getAll('prerequisitos') as string[],
        vigenciaDias: formData.get('vigenciaDias') ? Number(formData.get('vigenciaDias')) : null,
    };
    
    try {
        if (editingCourse) {
            const courseRef = doc(db, "courses", editingCourse.id!);
            await updateDoc(courseRef, {...data});
            toast({ title: "Éxito", description: "Curso actualizado."});
        } else {
            await addDoc(collection(db, "courses"), {
                ...data,
                orgId: userProfile.orgIds[0],
                peligrosAsociados: [], // Default value
            });
            toast({ title: "Éxito", description: "Curso creado."});
        }
        setIsDialogOpen(false);
        setEditingCourse(null);
    } catch (error) {
        console.error("Error saving course: ", error);
        toast({ title: "Error", description: "No se pudo guardar el curso.", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Cursos</CardTitle>
          <CardDescription>
            Catálogo de todos los cursos, inducciones y charlas de la organización.
          </CardDescription>
        </div>
        <Button onClick={() => openDialog()}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Nuevo Curso
        </Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Habilitante</TableHead>
              <TableHead>Vigencia (días)</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
                <TableRow><TableCell colSpan={5} className="text-center">Cargando...</TableCell></TableRow>
            ) : courses.length > 0 ? (
              courses.map((course) => (
                <TableRow key={course.id}>
                  <TableCell className="font-medium">{course.titulo}</TableCell>
                  <TableCell><Badge variant="secondary">{course.tipo}</Badge></TableCell>
                  <TableCell>{course.habilitante ? 'Sí' : 'No'}</TableCell>
                  <TableCell>{course.vigenciaDias || 'N/A'}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem onClick={() => openDialog(course)}>
                          <Edit className="mr-2 h-4 w-4" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleDelete(course.id!)}
                          className="text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            ) : (
                 <TableRow><TableCell colSpan={5} className="text-center">No se encontraron cursos.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>

      <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) setEditingCourse(null); setIsDialogOpen(open); }}>
        <DialogContent>
            <form onSubmit={handleFormSubmit}>
              <DialogHeader>
                <DialogTitle>{editingCourse ? "Editar" : "Nuevo"} Curso</DialogTitle>
              </DialogHeader>
              <div className="py-4 space-y-4">
                 <div className="space-y-2">
                    <Label htmlFor="titulo">Título del Curso</Label>
                    <Input id="titulo" name="titulo" defaultValue={editingCourse?.titulo} required />
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="tipo">Tipo</Label>
                        <Select name="tipo" defaultValue={editingCourse?.tipo || 'charla'}>
                            <SelectTrigger><SelectValue/></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="induccion">Inducción</SelectItem>
                                <SelectItem value="charla">Charla</SelectItem>
                                <SelectItem value="habilitante">Habilitante</SelectItem>
                                <SelectItem value="simulacro">Simulacro</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="horas">Horas Pedagógicas</Label>
                        <Input id="horas" name="horas" type="number" defaultValue={editingCourse?.horas} />
                    </div>
                 </div>
                 <div className="space-y-2">
                    <Label>Prerrequisitos</Label>
                    <MultiSelect
                        name="prerequisitos"
                        options={courseOptions.filter(c => c.value !== editingCourse?.id)}
                        selected={editingCourse?.prerequisitos || []}
                        placeholder="Selecciona cursos..."
                    />
                 </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="vigenciaDias">Vigencia (días)</Label>
                        <Input id="vigenciaDias" name="vigenciaDias" type="number" placeholder="Ej: 365" defaultValue={editingCourse?.vigenciaDias}/>
                    </div>
                    <div className="flex items-center space-x-2 pt-6">
                        <Switch id="habilitante" name="habilitante" defaultChecked={editingCourse?.habilitante}/>
                        <Label htmlFor="habilitante">Es Habilitante</Label>
                    </div>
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
