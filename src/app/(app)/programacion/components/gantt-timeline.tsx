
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

const ROW_HEIGHT = 40; // 2.5rem
const HEADER_HEIGHT = 48; // 3rem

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
    
    const totalHeight = tasks.length * ROW_HEIGHT + HEADER_HEIGHT;

    return (
         <div className="relative border-l" style={{ height: `${totalHeight}px`, minWidth: '1200px' }}>
            {/* Week Headers */}
            <div className="sticky top-0 z-10 flex bg-muted/50" style={{height: `${HEADER_HEIGHT}px`}}>
                {weeks.map((weekStart, index) => {
                    const weekLabel = `Semana ${format(weekStart, "w", { locale: es })}`;
                    const width = (7 / timelineDuration) * 100;
                    return (
                        <div key={index} className="flex-shrink-0 text-center border-r text-xs font-semibold flex items-center justify-center" style={{ width: `${width}%` }}>
                           {weekLabel}
                           <span className="text-muted-foreground ml-2">({format(weekStart, "dd/MM")})</span>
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
                        style={{ left: `${(i / timelineDuration) * 100}%`, top: `${HEADER_HEIGHT}px` }}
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
                <div className="relative" style={{marginTop: `${HEADER_HEIGHT}px`}}>
                    {/* Task Rows */}
                     {tasks.map((task, index) => (
                        <div key={task.id} className="relative h-10 border-t flex items-center px-2">
                             <div className="absolute text-xs truncate font-medium z-10 text-primary-foreground mix-blend-difference pointer-events-none" style={{...getBarPosition(task)}}>
                                <span className="pl-2">{task.name}</span>
                            </div>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <div className="absolute h-6 rounded" style={{ ...getBarPosition(task) }}>
                                        <div className={cn("h-full rounded opacity-70", statusConfig[task.status].color)}>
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
