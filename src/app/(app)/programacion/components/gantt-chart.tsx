"use client";

import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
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
import { PlusCircle, DollarSign, CheckCircle, Edit } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon, Dot } from "lucide-react";
import { format, differenceInDays, addDays, startOfWeek, endOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type TaskStatus = "completed" | "on-track" | "at-risk" | "delayed" | "upcoming";

type Task = {
  id: string;
  name: string;
  start: Date;
  end: Date;
  progress: number;
  status: TaskStatus;
  cost: number;
};

const getTaskStatus = (task: Omit<Task, 'status'>): TaskStatus => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (task.progress >= 100) return "completed";
  if (today > task.end && task.progress < 100) return "delayed";
  if (today < task.start) return "upcoming";

  const duration = differenceInDays(task.end, task.start) + 1;
  const daysPassed = differenceInDays(today, task.start) + 1;
  const expectedProgress = (daysPassed / duration) * 100;

  if (task.progress < expectedProgress - 20) return "at-risk";
  if (task.progress < expectedProgress) return "at-risk";

  return "on-track";
};

const initialTasksData: Omit<Task, 'status' | 'cost'> & { cost: number }[] = [
  {
    id: "1",
    name: "Planificación y Diseño Inicial",
    start: new Date(2024, 5, 1),
    end: new Date(2024, 5, 15),
    progress: 100,
    cost: 1500000,
  },
  {
    id: "2",
    name: "Obtención de Permisos",
    start: new Date(2024, 5, 16),
    end: new Date(2024, 6, 10),
    progress: 80,
    cost: 800000,
  },
  {
    id: "3",
    name: "Movimiento de Tierras",
    start: new Date(2024, 6, 11),
    end: new Date(2024, 6, 30),
    progress: 50,
    cost: 5000000,
  },
  {
    id: "4",
    name: "Cimentaciones",
    start: new Date(2024, 7, 1),
    end: new Date(2024, 7, 20),
    progress: 25,
    cost: 7500000,
  },
  {
    id: "5",
    name: "Estructura Principal",
    start: new Date(2024, 7, 21),
    end: new Date(2024, 8, 15),
    progress: 0,
    cost: 12000000,
  },
];

const initialTasks: Task[] = initialTasksData.map(task => ({
  ...task,
  status: getTaskStatus(task),
}));

const statusConfig: Record<TaskStatus, { label: string; color: string; badgeVariant: "default" | "secondary" | "destructive" | "outline" }> = {
    completed: { label: "Completada", color: "bg-green-500", badgeVariant: "default" },
    "on-track": { label: "En Progreso", color: "bg-primary", badgeVariant: "secondary" },
    "at-risk": { label: "En Riesgo", color: "bg-orange-400", badgeVariant: "outline" },
    delayed: { label: "Retrasada", color: "bg-destructive", badgeVariant: "destructive" },
    upcoming: { label: "Próxima", color: "bg-muted-foreground/50", badgeVariant: "secondary" },
};

export function GanttChart() {
  const [tasks, setTasks] = React.useState<Task[]>(initialTasks);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  
  const timelineStart = React.useMemo(() => {
      if (tasks.length === 0) return startOfWeek(new Date(), { locale: es });
      const allDates = tasks.map(t => t.start);
      return startOfWeek(new Date(Math.min(...allDates.map(d => d.getTime()))), { locale: es });
  }, [tasks]);

  const timelineEnd = React.useMemo(() => {
      if (tasks.length === 0) return endOfWeek(new Date(), { locale: es });
      const allDates = tasks.map(t => t.end);
      return endOfWeek(new Date(Math.max(...allDates.map(d => d.getTime()))), { locale: es });
  }, [tasks]);

  const timelineDuration = differenceInDays(timelineEnd, timelineStart) + 1;
  const todayPosition = differenceInDays(new Date(), timelineStart);

  const { totalBudget, spentBudget } = React.useMemo(() => {
    const totalBudget = tasks.reduce((sum, task) => sum + task.cost, 0);
    const spentBudget = tasks.filter(t => t.status === 'completed').reduce((sum, task) => sum + task.cost, 0);
    return { totalBudget, spentBudget };
  }, [tasks]);
  
  const openDialog = (task: Task | null = null) => {
    setEditingTask(task);
    setIsDialogOpen(true);
  }

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const startString = formData.get("start") as string;
    const endString = formData.get("end") as string;
    const progress = Number(formData.get("progress") as string);
    const cost = Number(formData.get("cost") as string);

    if(!name || !startString || !endString || !cost) return;

    const start = new Date(startString);
    const end = new Date(endString);

    if (editingTask) {
       const updatedTaskData: Omit<Task, 'status'> = {
         ...editingTask,
         name,
         start,
         end,
         progress,
         cost,
       };
       const updatedTask : Task = {
         ...updatedTaskData,
         status: getTaskStatus(updatedTaskData)
       }
       setTasks(tasks.map(t => t.id === editingTask.id ? updatedTask : t));

    } else {
        const newTaskData: Omit<Task, 'status'> = {
          id: (tasks.length + 1).toString(),
          name,
          start,
          end,
          progress,
          cost,
        };

        const newTask: Task = {
            ...newTaskData,
            status: getTaskStatus(newTaskData)
        }

        setTasks([...tasks, newTask]);
    }

    setIsDialogOpen(false);
    setEditingTask(null);
    form.reset();
  };

  const getStatusColor = (status: TaskStatus) => statusConfig[status]?.color || "bg-muted-foreground/50";
  
  return (
    <div className="space-y-4">
       <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Presupuesto Total</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground"/>
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">${totalBudget.toLocaleString('es-CL')}</div>
                <p className="text-xs text-muted-foreground">Suma de costos de todas las partidas.</p>
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Costo Ejecutado</CardTitle>
                <CheckCircle className="h-4 w-4 text-muted-foreground"/>
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">${spentBudget.toLocaleString('es-CL')}</div>
                <p className="text-xs text-muted-foreground">Costo de partidas 100% completadas.</p>
            </CardContent>
        </Card>
      </div>
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
            <h3 className="text-lg font-medium">Simbología:</h3>
            <div className="flex items-center gap-4 text-sm">
                {Object.entries(statusConfig).map(([key, {label, color}]) => (
                    <div key={key} className="flex items-center gap-2">
                        <div className={cn("w-4 h-4 rounded-full", color)}></div>
                        <span>{label}</span>
                    </div>
                ))}
            </div>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(isOpen) => {
            setIsDialogOpen(isOpen);
            if (!isOpen) setEditingTask(null);
        }}>
          <DialogTrigger asChild>
            <Button onClick={() => openDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Agregar Tarea
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>{editingTask ? "Editar Tarea" : "Agregar Nueva Tarea"}</DialogTitle>
              <DialogDescription>
                {editingTask ? "Modifica los detalles de la tarea." : "Completa los detalles de la nueva tarea para agregarla al cronograma."}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleFormSubmit}>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="name" className="text-right">
                    Nombre
                  </Label>
                  <Input id="name" name="name" className="col-span-3" required defaultValue={editingTask?.name}/>
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="start" className="text-right">
                    Inicio
                  </Label>
                  <DatePicker name="start" defaultDate={editingTask?.start} />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="end" className="text-right">
                    Fin
                  </Label>
                  <DatePicker name="end" defaultDate={editingTask?.end} />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="progress" className="text-right">
                    Progreso (%)
                  </Label>
                  <Input
                    id="progress"
                    name="progress"
                    type="number"
                    min="0"
                    max="100"
                    defaultValue={editingTask?.progress || 0}
                    className="col-span-3"
                    required
                  />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="cost" className="text-right">
                    Costo (CLP)
                  </Label>
                  <Input
                    id="cost"
                    name="cost"
                    type="number"
                    min="0"
                    defaultValue={editingTask?.cost || 0}
                    className="col-span-3"
                    required
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="submit">Guardar Tarea</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <div className="rounded-md border bg-card">
        <div className="grid grid-cols-[300px_1fr]">
          <div className="border-r">
            <div className="h-12 px-4 flex items-center">
              <h4 className="font-medium text-muted-foreground">Tarea</h4>
            </div>
            <div>
              {tasks.map(task => (
                <div key={task.id} className="h-16 px-4 flex items-center border-t">
                  <p className="font-medium truncate" title={task.name}>{task.name}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative overflow-x-auto">
            <div className="h-12 flex items-center border-b">
                <div className="flex" style={{ width: `${timelineDuration * 40}px`}}>
                {Array.from({ length: timelineDuration }).map((_, i) => {
                    const date = addDays(timelineStart, i);
                    const isMonthStart = date.getDate() === 1;
                    return (
                        <div key={i} className="relative w-10 text-center text-xs text-muted-foreground">
                            {isMonthStart && <span className="absolute -top-4 left-0 font-semibold text-foreground">{format(date, 'MMM', { locale: es })}</span>}
                            <span>{format(date, 'd')}</span>
                        </div>
                    );
                })}
                </div>
            </div>
            <div className="relative">
              {todayPosition >= 0 && todayPosition < timelineDuration && (
                <div 
                  className="absolute top-0 bottom-0 w-px bg-accent z-10"
                  style={{ left: `${todayPosition * 40 + 20}px` }}
                >
                    <div className="absolute -top-5 -translate-x-1/2 bg-accent text-accent-foreground text-xs font-bold px-1.5 py-0.5 rounded-full">Hoy</div>
                </div>
              )}
              {tasks.map((task) => {
                const startOffset = differenceInDays(task.start, timelineStart);
                const duration = differenceInDays(task.end, task.start) + 1;
                return (
                  <div key={task.id} className="h-16 flex items-center border-t relative pr-4">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                           <div
                              className="h-8 rounded-md relative cursor-pointer"
                              style={{
                                marginLeft: `${startOffset * 40}px`,
                                width: `${duration * 40}px`,
                              }}
                           >
                              <div className={cn("absolute inset-0 rounded-md opacity-30", getStatusColor(task.status))}></div>
                              <div className={cn("absolute inset-y-0 left-0 h-full rounded-md", getStatusColor(task.status))} style={{ width: `${task.progress}%` }}></div>
                           </div>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="font-bold">{task.name}</p>
                          <p>Del {format(task.start, "PPP", { locale: es })} al {format(task.end, "PPP", { locale: es })}</p>
                          <p>Progreso: {task.progress}%</p>
                          <p>Costo: ${task.cost.toLocaleString('es-CL')}</p>
                           <div className="flex items-center gap-2 mt-2">
                             <span className={cn("w-3 h-3 rounded-full", getStatusColor(task.status))}></span>
                             <span className="capitalize">{statusConfig[task.status].label}</span>
                           </div>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

       <Card>
        <CardHeader>
          <CardTitle>Planilla de Control de Actividades</CardTitle>
           <CardDescription>Seguimiento detallado del avance físico y financiero del proyecto.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Actividad</TableHead>
                <TableHead>Fecha de Inicio</TableHead>
                <TableHead>Fecha de Fin</TableHead>
                <TableHead>Progreso</TableHead>
                <TableHead>Costo (CLP)</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => (
                <TableRow key={task.id}>
                  <TableCell className="font-medium">{task.name}</TableCell>
                  <TableCell>{format(task.start, "PPP", { locale: es })}</TableCell>
                  <TableCell>{format(task.end, "PPP", { locale: es })}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress value={task.progress} className="w-24"/>
                      <span>{task.progress}%</span>
                    </div>
                  </TableCell>
                  <TableCell>${task.cost.toLocaleString('es-CL')}</TableCell>
                  <TableCell>
                     <Badge variant={statusConfig[task.status].badgeVariant} className="capitalize">
                      <div className={cn("mr-1 h-2 w-2 rounded-full", getStatusColor(task.status))} />
                      {statusConfig[task.status].label}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => openDialog(task)}>
                        <Edit className="h-4 w-4" />
                        <span className="sr-only">Editar Tarea</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function DatePicker({ name, defaultDate }: { name: string, defaultDate?: Date }) {
  const [date, setDate] = React.useState<Date | undefined>(defaultDate);
  const [isOpen, setIsOpen] = React.useState(false);
  
  React.useEffect(() => {
    setDate(defaultDate);
  }, [defaultDate]);


  const handleSelect = (selectedDate: Date | undefined) => {
    setDate(selectedDate);
    setIsOpen(false);
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn(
            "col-span-3 justify-start text-left font-normal",
            !date && "text-muted-foreground"
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {date ? (
            format(date, "PPP", { locale: es })
          ) : (
            <span>Selecciona una fecha</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleSelect}
          initialFocus
          locale={es}
        />
        <input type="hidden" name={name} value={date?.toISOString() || ""} />
      </PopoverContent>
    </Popover>
  );
}
