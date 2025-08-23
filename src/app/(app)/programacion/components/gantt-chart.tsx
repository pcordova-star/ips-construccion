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
import { PlusCircle } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon } from "lucide-react";
import { format, differenceInDays, addDays, startOfWeek, endOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";

type TaskStatus = "completed" | "on-track" | "at-risk" | "delayed" | "upcoming";

type Task = {
  id: string;
  name: string;
  start: Date;
  end: Date;
  progress: number;
  status: TaskStatus;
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

const initialTasksData: Omit<Task, 'status'>[] = [
  {
    id: "1",
    name: "Planificación y Diseño Inicial",
    start: new Date(2024, 5, 1),
    end: new Date(2024, 5, 15),
    progress: 100,
  },
  {
    id: "2",
    name: "Obtención de Permisos",
    start: new Date(2024, 5, 16),
    end: new Date(2024, 6, 10),
    progress: 80,
  },
  {
    id: "3",
    name: "Movimiento de Tierras",
    start: new Date(2024, 6, 11),
    end: new Date(2024, 6, 30),
    progress: 50,
  },
  {
    id: "4",
    name: "Cimentaciones",
    start: new Date(2024, 7, 1),
    end: new Date(2024, 7, 20),
    progress: 25,
  },
  {
    id: "5",
    name: "Estructura Principal",
    start: new Date(2024, 7, 21),
    end: new Date(2024, 8, 15),
    progress: 0,
  },
];

const initialTasks: Task[] = initialTasksData.map(task => ({
  ...task,
  status: getTaskStatus(task),
}));

export function GanttChart() {
  const [tasks, setTasks] = React.useState<Task[]>(initialTasks);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  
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

  const handleAddTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const startString = formData.get("start") as string;
    const endString = formData.get("end") as string;
    const progress = Number(formData.get("progress") as string);

    if(!name || !startString || !endString) return;

    const start = new Date(startString);
    const end = new Date(endString);
    
    const newTaskData: Omit<Task, 'status'> = {
      id: (tasks.length + 1).toString(),
      name,
      start,
      end,
      progress,
    };

    const newTask: Task = {
        ...newTaskData,
        status: getTaskStatus(newTaskData)
    }

    setTasks([...tasks, newTask]);
    setIsDialogOpen(false);
    form.reset();
  };

  const getStatusColor = (status: TaskStatus) => {
    switch (status) {
      case "completed":
        return "bg-green-500";
      case "on-track":
        return "bg-primary";
      case "at-risk":
        return "bg-orange-400";
      case "delayed":
        return "bg-destructive";
      case "upcoming":
        return "bg-muted-foreground/50";
      default:
        return "bg-muted-foreground/50";
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              Agregar Tarea
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Agregar Nueva Tarea</DialogTitle>
              <DialogDescription>
                Completa los detalles de la nueva tarea para agregarla al
                cronograma.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddTask}>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="name" className="text-right">
                    Nombre
                  </Label>
                  <Input id="name" name="name" className="col-span-3" required />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="start" className="text-right">
                    Inicio
                  </Label>
                  <DatePicker name="start" />
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="end" className="text-right">
                    Fin
                  </Label>
                  <DatePicker name="end" />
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
                    defaultValue="0"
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
                           <div className="flex items-center gap-2 mt-2">
                             <span className={cn("w-3 h-3 rounded-full", getStatusColor(task.status))}></span>
                             <span className="capitalize">{task.status.replace('-', ' ')}</span>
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
    </div>
  );
}

function DatePicker({ name }: { name: string }) {
  const [date, setDate] = React.useState<Date>();
  const [isOpen, setIsOpen] = React.useState(false);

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