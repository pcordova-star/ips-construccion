import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(value: string | number) {
  const numericValue = value.toString().replace(/[^0-9]/g, "");
  if (!numericValue) return "";
  return new Intl.NumberFormat("es-CL").format(Number(numericValue));
}

export function parseCurrency(value: string | number) {
  return Number(value.toString().replace(/[^0-9]/g, ""));
}
