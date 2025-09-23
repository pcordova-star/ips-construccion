
"use client";

import * as React from 'react';
import { differenceInDays, addDays, startOfWeek, endOfWeek, format, eachDayOfInterval } from "date-fns";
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
const HEADER_HEIGHT = 64; // 4rem, increased to fit two rows
const DAY_WIDTH = 32; // px

export function GanttTimeline({ tasks, obraStartDate, obraEndDate }: GanttTimelineProps) {
    const timelineStart = React.useMemo(() => {
        const allDates = tasks.map(t => t.start.toDate());
        if (obraStartDate) {
            allDates.push(obraStartDate.toDate());
        }
        if (allDates.length === 0) return startOfWeek(new Date(), { locale: es });

        const earliestDate = new Date(Math.min(...allDates.map(d => d.getTime())));
        return startOfWeek(earliestDate, { locale: es });
    }, [tasks, obraStartDate]);

    const timelineEnd = React.useMemo(() => {
        const allDates = tasks.map(t => t.end.toDate());
        if (obraEndDate) {
            allDates.push(obraEndDate.toDate());
        }
        if (allDates.length === 0) return endOfWeek(new Date(), { locale: es });
        
        const latestDate = new Date(Math.max(...allDates.map(d => d.getTime())));
        return endOfWeek(latestDate, { locale: es });
    }, [tasks, obraEndDate]);


    const timelineDuration = differenceInDays(timelineEnd, timelineStart) + 1;
    const totalWidth = timelineDuration * DAY_WIDTH;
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
    
    const days = eachDayOfInterval({ start: timelineStart, end: timelineEnd });
    const totalHeight = tasks.length * ROW_HEIGHT + HEADER_HEIGHT;

    return (
         <div className="relative border-l" style={{ height: `${totalHeight}px`, width: `${totalWidth}px` }}>
            {/* Headers */}
            <div className="sticky top-0 z-10 bg-muted/50 flex flex-col" style={{height: `${HEADER_HEIGHT}px`, width: `${totalWidth}px`}}>
                {/* Week Headers */}
                <div className="flex h-8">
                    {weeks.map((weekStart, index) => {
                        const weekDuration = differenceInDays(
                            endOfWeek(weekStart, { locale: es }),
                            weekStart
                        ) + 1;
                        const width = Math.min(7, weekDuration) * DAY_WIDTH;

                        return (
                            <div key={index} className="flex-shrink-0 text-center border-r border-b text-xs font-semibold flex items-center justify-center" style={{ width: `${width}px` }}>
                               Semana {format(weekStart, "w", { locale: es })}
                               <span className="text-muted-foreground ml-2">({format(weekStart, "dd/MM")})</span>
                            </div>
                        );
                    })}
                </div>
                {/* Day Headers */}
                <div className="flex h-8">
                    {days.map((day, index) => {
                        const dayLabel = format(day, "d");
                        const dayOfWeekLabel = format(day, "EEEEE", { locale: es });
                        const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                        return (
                             <div key={index} className={cn("flex-shrink-0 text-center border-r text-xs flex flex-col items-center justify-center", isWeekend && "bg-muted/60")} style={{ width: `${DAY_WIDTH}px` }}>
                               <span className="font-bold">{dayLabel}</span>
                               <span className="text-muted-foreground">{dayOfWeekLabel}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Grid lines - Vertical */}
            <div className="absolute inset-0">
                {Array.from({ length: timelineDuration }).map((_, i) => (
                    <div
                        key={i}
                        className={cn(
                            "absolute top-0 h-full w-px",
                            (i + timelineStart.getDay() + 6) % 7 === 5 || (i + timelineStart.getDay() + 6) % 7 === 6 ? "bg-muted" : "bg-border/50"
                        )}
                        style={{ left: `${(i + 1) * DAY_WIDTH}px`, top: `${HEADER_HEIGHT}px` }}
                    />
                ))}
            </div>

            {/* Today Line */}
            {todayPosition >= 0 && todayPosition < timelineDuration && (
                <div
                    className="absolute top-0 h-full w-px bg-destructive z-20"
                    style={{ left: `${todayPosition * DAY_WIDTH}px`, top: `${HEADER_HEIGHT}px` }}
                >
                    <div className="absolute top-0 -translate-x-1/2 bg-destructive text-white text-[10px] font-bold px-1 rounded-full">
                        Hoy
                    </div>
                </div>
            )}
            
            <TooltipProvider>
                <div className="relative">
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
    );
}
