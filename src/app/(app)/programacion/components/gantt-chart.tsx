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
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";

type Task = {
  id: string;
  name: string;
  start: Date;
  end: Date;
  progress: number;
};

const initialTasks: Task[] = [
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
];

export function GanttChart() {
  const [tasks, setTasks] = React.useState<Task[]>(initialTasks);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);

  const handleAddTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = formData.get("name") as string;
    const start = new Date(formData.get("start") as string);
    const end = new Date(formData.get("end") as string);
    const progress = Number(formData.get("progress") as string);

    const newTask: Task = {
      id: (tasks.length + 1).toString(),
      name,
      start,
      end,
      progress,
    };

    setTasks([...tasks, newTask]);
    setIsDialogOpen(false);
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
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[300px]">Tarea</TableHead>
              <TableHead>Fecha de Inicio</TableHead>
              <TableHead>Fecha de Fin</TableHead>
              <TableHead>Progreso</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.map((task) => (
              <TableRow key={task.id}>
                <TableCell className="font-medium">{task.name}</TableCell>
                <TableCell>
                  {format(task.start, "PPP", { locale: es })}
                </TableCell>
                <TableCell>
                  {format(task.end, "PPP", { locale: es })}
                </TableCell>
                <TableCell>{task.progress}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function DatePicker({ name }: { name: string }) {
  const [date, setDate] = React.useState<Date>();

  return (
    <Popover>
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
          onSelect={setDate}
          initialFocus
          locale={es}
        />
        <input type="hidden" name={name} value={date?.toISOString()} />
      </PopoverContent>
    </Popover>
  );
}