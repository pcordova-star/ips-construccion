
"use client";

import * as React from 'react';
import { differenceInDays, addDays, startOfWeek, endOfWeek, format } from "date-fns";
import { es } from "date-fns/locale";
import type { Task } from '../lib/types';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { statusConfig } from '../lib/types';
import { cn } from '@/lib/utils';
import { Timestamp } from 'firebase/firestore';

interface GanttTimelineProps {
    tasks: Task[];
    obraStartDate?: Timestamp;
    obraEndDate?: Timestamp;
}

export function GanttTimeline({ tasks, obraStartDate, obraEndDate }: GanttTimelineProps) {
    const timelineStart = React.useMemo(() => {
        if (obraStartDate) return startOfWeek(obraStartDate.toDate(), { locale: es });
        if (tasks.length === 0) return startOfWeek(new Date(), { locale: es });
        const allDates = tasks.map((t) => t.start.toDate());
        return startOfWeek(new Date(Math.min(...allDates.map((d) => d.getTime()))), { locale: es });
    }, [tasks, obraStartDate]);

    const timelineEnd = React.useMemo(() => {
        if (obraEndDate) return endOfWeek(obraEndDate.toDate(), { locale: es });
        if (tasks.length === 0) return endOfWeek(new Date(), { locale: es });
        const allDates = tasks.map((t) => t.end.toDate());
        return endOfWeek(new Date(Math.max(...allDates.map((d) => d.getTime()))), { locale: es });
    }, [tasks, obraEndDate]);

    const timelineDuration = differenceInDays(timelineEnd, timelineStart) + 1;
    const todayPosition = differenceInDays(new Date(), timelineStart);

    const getBarPosition = (task: Task) => {
        const startOffset = differenceInDays(task.start.toDate(), timelineStart);
        const duration = differenceInDays(task.end.toDate(), task.start.toDate()) + 1;
        return {
            left: `${(startOffset / timelineDuration) * 100}%`,
            width: `${(duration / timelineDuration) * 100}%`,
        };
    };
    
    const weeks: Date[] = [];
    let currentWeekStart = timelineStart;
    while (currentWeekStart <= timelineEnd) {
        weeks.push(currentWeekStart);
        currentWeekStart = addDays(currentWeekStart, 7);
    }
    
    return (
         <div className="relative border-l" style={{ height: `${tasks.length * 56 + 48}px` }}>
            {/* Week Headers */}
            <div className="sticky top-0 z-10 flex bg-muted/50 h-12">
                {weeks.map((weekStart, index) => {
                    const weekEnd = endOfWeek(weekStart, { locale: es });
                    const weekLabel = `Semana ${format(weekStart, "w", { locale: es })} (${format(weekStart, "d 'de' LLL", { locale: es })})`;
                    const width = (7 / timelineDuration) * 100;
                    return (
                        <div key={index} className="flex-shrink-0 text-center border-r text-xs font-semibold py-1" style={{ width: `${width}%` }}>
                           {weekLabel}
                        </div>
                    );
                })}
            </div>

            {/* Grid lines - Vertical */}
            <div className="absolute inset-0">
                {Array.from({ length: timelineDuration }).map((_, i) => (
                    <div
                        key={i}
                        className="absolute top-0 h-full border-r-[1px] border-dashed"
                        style={{ left: `${(i / timelineDuration) * 100}%` }}
                    />
                ))}
            </div>

            {/* Today Line */}
            {todayPosition >= 0 && todayPosition < timelineDuration && (
                <div
                    className="absolute top-0 h-full w-px bg-destructive z-20"
                    style={{ left: `${(todayPosition / timelineDuration) * 100}%` }}
                >
                    <div className="absolute -top-2 -translate-x-1/2 bg-destructive text-white text-[10px] font-bold px-1 rounded-full">
                        Hoy
                    </div>
                </div>
            )}
            
            <TooltipProvider>
                <div className="relative mt-12">
                    {/* Task Rows */}
                     {tasks.map((task, index) => (
                        <div key={task.id} className="relative h-14 border-t flex items-center">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <div className="absolute h-8 rounded-md" style={{ ...getBarPosition(task) }}>
                                        <div className={cn("h-full rounded-md opacity-70", statusConfig[task.status].color)}>
                                            <Progress value={task.progress} className="h-full bg-transparent" />
                                        </div>
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p className="font-bold">{task.name}</p>
                                    <p>Progreso: {task.progress}%</p>
                                    <p>Duración: {differenceInDays(task.end.toDate(), task.start.toDate()) + 1} días</p>
                                </TooltipContent>
                            </Tooltip>
                        </div>
                     ))}
                </div>
            </TooltipProvider>
        </div>
    )
}
