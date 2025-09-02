import { Timestamp } from "firebase/firestore";
import { differenceInDays } from "date-fns";

export type TaskStatus = "completed" | "on-track" | "at-risk" | "delayed" | "upcoming";

export type Task = {
  id: string;
  obraId: string;
  name: string;
  start: Timestamp;
  end: Timestamp;
  progress: number;
  status: TaskStatus;
  cost: number;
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
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startDate = task.start.toDate();
  const endDate = task.end.toDate();

  if (task.progress >= 100) return "completed";
  if (today > endDate && task.progress < 100) return "delayed";
  if (today < startDate) return "upcoming";

  const duration = differenceInDays(endDate, startDate) + 1;
  const daysPassed = differenceInDays(today, startDate) + 1;
  
  if (duration <= 0 || daysPassed <= 0) return "on-track";

  const expectedProgress = (daysPassed / duration) * 100;

  if (task.progress < expectedProgress - 20) return "at-risk";
  if (task.progress < expectedProgress - 10) return "at-risk";

  return "on-track";
};
