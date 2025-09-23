
import { Timestamp } from "firebase/firestore";
import { differenceInDays, isAfter, startOfDay } from "date-fns";

export type TaskStatus = "completed" | "on-track" | "at-risk" | "delayed" | "upcoming";

export type DailyProgress = {
  id: string;
  date: Timestamp;
  progress: number; // Accumulated progress
  partialProgress?: number; // Partial progress for that day
  notes?: string;
};

export type Task = {
  id: string;
  obraId: string;
  name: string;
  start: Timestamp;
  end: Timestamp;
  progress: number; // This will store the LATEST progress
  status: TaskStatus;
  cost: number;
  quantity: number;
  unit: string;
  isAdditional?: boolean;
  dailyProgress?: DailyProgress[];
};

export const statusConfig: Record<
  TaskStatus,
  {
    label: string;
    color: string;
    badgeVariant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  completed: {
    label: "Completada",
    color: "bg-green-500",
    badgeVariant: "default",
  },
  "on-track": {
    label: "En Progreso",
    color: "bg-primary",
    badgeVariant: "secondary",
  },
  "at-risk": {
    label: "En Riesgo",
    color: "bg-orange-400",
    badgeVariant: "outline",
  },
  delayed: {
    label: "Retrasada",
    color: "bg-destructive",
    badgeVariant: "destructive",
  },
  upcoming: {
    label: "Próxima",
    color: "bg-muted-foreground/50",
    badgeVariant: "secondary",
  },
};

export const getTaskStatus = (task: Omit<Task, "status" | "id" | "obraId">): TaskStatus => {
  const today = startOfDay(new Date());
  const startDate = startOfDay(task.start.toDate());
  const endDate = startOfDay(task.end.toDate());

  // Find the latest progress entry based on date
  const latestProgress = task.dailyProgress
    ?.slice()
    .sort((a, b) => b.date.toMillis() - a.date.toMillis())[0]?.progress || 0;

  if (latestProgress >= 100) return "completed";
  if (isAfter(today, endDate) && latestProgress < 100) return "delayed";
  if (isAfter(startDate, today)) return "upcoming";


  // If the task is for today or in the past and not completed, check its progress.
  const duration = differenceInDays(endDate, startDate) + 1;
  const daysPassed = differenceInDays(today, startDate) + 1;
  
  // If the task hasn't started or duration is invalid, but it's not upcoming or delayed, it's on track by default for today.
  if (duration <= 0) return "on-track"; 
  if (daysPassed < 0) return "upcoming";


  const expectedProgress = (daysPassed / duration) * 100;

  if (latestProgress < expectedProgress - 20) return "at-risk";
  if (latestProgress < expectedProgress - 10) return "at-risk";

  return "on-track";
};
