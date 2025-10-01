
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

interface DatePickerProps extends Omit<CalendarProps, 'onSelect' | 'selected'> {
    name: string;
    selected?: Date;
    defaultDate?: Date;
    className?: string;
    onSelect?: (date?: Date) => void;
}

export function DatePicker({ name, selected, defaultDate, className, onSelect, ...props }: DatePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [date, setDate] = React.useState<Date | undefined>(selected || defaultDate);

  React.useEffect(() => {
    // This effect synchronizes the internal state with the external `selected` prop.
    // This is important for when the form is reset or the selected entity changes.
    setDate(selected);
  }, [selected]);


  const handleSelect = (selectedDate: Date | undefined) => {
    setDate(selectedDate);
    if(onSelect) {
      onSelect(selectedDate);
    }
    setIsOpen(false);
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={"outline"}
          className={cn(
            "w-full justify-start text-left font-normal",
            !date && "text-muted-foreground",
            className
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
          {...props}
        />
        <input type="hidden" name={name} value={date?.toISOString() || ""} />
      </PopoverContent>
    </Popover>
  );
}
