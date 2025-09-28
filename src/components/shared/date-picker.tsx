
"use client"

import * as React from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Calendar as CalendarIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar, CalendarProps } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

// Extend CalendarProps to accept a value for the selected date and an onSelect callback
interface DatePickerProps extends Omit<CalendarProps, 'onSelect' | 'selected'> {
    name: string;
    selected?: Date;
    className?: string;
    onSelect?: (date?: Date) => void;
}

export function DatePicker({ name, selected, className, onSelect, ...props }: DatePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const handleSelect = (date: Date | undefined) => {
    if(onSelect) {
      onSelect(date);
    }
    setIsOpen(false);
  }

  const dateToShow = selected;

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn(
            "justify-start text-left font-normal",
            !dateToShow && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {dateToShow ? (
            format(dateToShow, "PPP", { locale: es })
          ) : (
            <span>Selecciona una fecha</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={dateToShow}
          onSelect={handleSelect}
          initialFocus
          locale={es}
          {...props}
        />
        <input type="hidden" name={name} value={dateToShow?.toISOString() || ""} />
      </PopoverContent>
    </Popover>
  );
}
