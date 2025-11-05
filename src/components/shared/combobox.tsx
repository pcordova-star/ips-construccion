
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
    createLabel?: string;
}


export function Combobox({ options, value, onChange, placeholder, className, createLabel = "partida" }: ComboboxProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false)
  const [inputValue, setInputValue] = React.useState("");
  
  const handleSelect = (currentValue: string) => {
    // If the selected value is already the current value, do nothing different, just set it.
    // The previous logic was clearing it.
    onChange(currentValue);
    setOpen(false);
  }

  const handleAddNew = () => {
    if (inputValue) {
      onChange(inputValue);
      setOpen(false);
      setInputValue("");
    }
  };

  const filteredOptions = options.filter(option => 
    option.label.toLowerCase().includes(inputValue.toLowerCase())
  );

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
            {value || (placeholder || "Seleccionar...")}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" onOpenAutoFocus={(e) => e.preventDefault()}>
        <Command>
          <CommandInput 
            ref={inputRef}
            placeholder="Buscar o crear..." 
            value={inputValue}
            onValueChange={setInputValue}
          />
          <CommandList>
            {filteredOptions.length === 0 && inputValue && (
                 <CommandEmpty>
                    <div className="p-2">
                        <p className="text-sm text-center text-muted-foreground mb-2">No se encontró la {createLabel}.</p>
                        <Button variant="outline" className="w-full" onClick={handleAddNew}>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Añadir la {createLabel}: "{inputValue}"
                        </Button>
                    </div>
                </CommandEmpty>
            )}
            <CommandGroup>
              {filteredOptions.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.label}
                  onSelect={handleSelect}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === option.label ? "opacity-100" : "opacity-0"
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
