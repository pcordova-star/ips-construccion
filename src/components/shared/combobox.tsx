"use client"

import * as React from "react"
import { Check, ChevronsUpDown, PlusCircle } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

type ComboboxOption = {
  value: string;
  label: string;
};

interface ComboboxProps {
    options: ComboboxOption[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
}


export function Combobox({ options, value, onChange, placeholder, className }: ComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [inputValue, setInputValue] = React.useState("");

  const handleSelect = (selectedValue: string) => {
    // `selectedValue` is the `value` prop from `CommandItem`, which is the activity name in lowercase
    const selectedOption = options.find(option => option.value === selectedValue);
    const finalLabel = selectedOption ? selectedOption.label : selectedValue;
    onChange(finalLabel);
    setOpen(false);
  };
  
  const handleAddNew = () => {
    if (inputValue) {
      onChange(inputValue);
      setOpen(false);
    }
  };


  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between font-normal h-full hover:bg-muted/50 rounded-none", className)}
        >
          <span className="truncate">
            {value
              ? options.find((option) => option.label.toLowerCase() === value.toLowerCase())?.label || value
              : placeholder || "Seleccionar..."}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0">
        <Command>
          <CommandInput 
            placeholder="Buscar o crear actividad..." 
            onValueChange={setInputValue}
          />
          <CommandList>
            <CommandEmpty>
                <div className="p-2">
                    <p className="text-sm text-center text-muted-foreground mb-2">No se encontró la partida.</p>
                    <Button variant="outline" className="w-full" onClick={handleAddNew}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Añadir la partida: "{inputValue}"
                    </Button>
                </div>
            </CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  onSelect={handleSelect}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value.toLowerCase() === option.value.toLowerCase() ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
