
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
  itemNumber?: string;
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

export const getTaskStatus = (task: Omit<Task, "status" | "progress"> & { progress?: number; dailyProgress?: DailyProgress[] }): {status: TaskStatus, progress: number} => {
  const today = startOfDay(new Date());
  const startDate = startOfDay(task.start.toDate());
  const endDate = startOfDay(task.end.toDate());

  // Derive current progress from the latest dailyProgress entry if available
  let currentProgress = 0;
  if (task.dailyProgress && task.dailyProgress.length > 0) {
    const latestProgressEntry = task.dailyProgress.sort((a,b) => b.date.toMillis() - a.date.toMillis())[0];
    currentProgress = latestProgressEntry.progress || 0;
  } else if (task.progress) {
    // Fallback to the main progress field if dailyProgress is not available for some reason
    currentProgress = task.progress;
  }


  if (currentProgress >= 100) return {status: "completed", progress: 100};
  if (isAfter(today, endDate) && currentProgress < 100) return {status: "delayed", progress: currentProgress};
  if (isAfter(startDate, today)) return {status: "upcoming", progress: currentProgress};

  // If the task is for today or in the past and not completed, check its progress.
  const duration = differenceInDays(endDate, startDate);
  const daysPassed = differenceInDays(today, startDate);
  
  if (duration <= 0 || daysPassed < 0) {
      return {status: "on-track", progress: currentProgress};
  }

  const expectedProgress = (daysPassed / duration) * 100;

  if (currentProgress < expectedProgress - 20) return {status: "delayed", progress: currentProgress};
  if (currentProgress < expectedProgress - 10) return {status: "at-risk", progress: currentProgress};

  return {status: "on-track", progress: currentProgress};
};
