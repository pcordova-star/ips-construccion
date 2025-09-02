"use client";

import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { getSuggestions, type FormState } from "../actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Lightbulb, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full sm:w-auto">
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Generando...
        </>
      ) : (
        "Sugerir Mitigaciones"
      )}
    </Button>
  );
}

export function RiskMitigationForm() {
  const initialState: FormState = {};
  const [state, formAction] = useActionState(getSuggestions, initialState);
  const { toast } = useToast();

  useEffect(() => {
    if (state?.errors?._form) {
      toast({
        title: "Error",
        description: state.errors._form[0],
        variant: "destructive",
      });
    }
  }, [state, toast]);

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Detalles del Riesgo</CardTitle>
          <CardDescription>
            Proporciona los detalles del riesgo para obtener sugerencias de mitigación.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="riskType">Tipo de Riesgo</Label>
              <Select name="riskType">
                <SelectTrigger id="riskType">
                  <SelectValue placeholder="Selecciona un tipo de riesgo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IPER">IPER</SelectItem>
                  <SelectItem value="NoConformidad">No Conformidad</SelectItem>
                  <SelectItem value="Incidente">Incidente</SelectItem>
                </SelectContent>
              </Select>
              {state.errors?.riskType && (
                <p className="text-sm font-medium text-destructive">
                  {state.errors.riskType[0]}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descripción</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="Ej: Derrames frecuentes de aceite en el área de maquinaria..."
                className="min-h-[100px]"
              />
              {state.errors?.description && (
                <p className="text-sm font-medium text-destructive">
                  {state.errors.description[0]}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="severity">Severidad</Label>
                <Select name="severity">
                  <SelectTrigger id="severity">
                    <SelectValue placeholder="Selecciona la severidad" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Alta">Alta</SelectItem>
                    <SelectItem value="Media">Media</SelectItem>
                    <SelectItem value="Baja">Baja</SelectItem>
                  </SelectContent>
                </Select>
                {state.errors?.severity && (
                  <p className="text-sm font-medium text-destructive">
                    {state.errors.severity[0]}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="probability">Probabilidad</Label>
                <Select name="probability">
                  <SelectTrigger id="probability">
                    <SelectValue placeholder="Selecciona la probabilidad" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Probable">Probable</SelectItem>
                    <SelectItem value="Posible">Posible</SelectItem>
                    <SelectItem value="Improbable">Improbable</SelectItem>
                  </SelectContent>
                </Select>
                {state.errors?.probability && (
                  <p className="text-sm font-medium text-destructive">
                    {state.errors.probability[0]}
                  </p>
                )}
              </div>
            </div>

            <SubmitButton />
          </form>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle>Sugerencias de la IA</CardTitle>
          <CardDescription>
            Las acciones recomendadas para mitigar el riesgo identificado aparecerán aquí.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SuggestionsDisplay suggestions={state.suggestions} />
        </CardContent>
      </Card>
    </div>
  );
}

function SuggestionsDisplay({ suggestions }: { suggestions?: string[] }) {
    const { pending } = useFormStatus();

    if (pending) {
        return (
            <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex items-start space-x-4">
                        <Skeleton className="h-6 w-6 rounded-full" />
                        <div className="space-y-2 flex-1">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-4 w-1/2" />
                        </div>
                    </div>
                ))}
            </div>
        )
    }

    if (!suggestions || suggestions.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center text-center text-muted-foreground h-48 rounded-lg border border-dashed">
                <Lightbulb className="h-8 w-8 mb-2" />
                <p>Aún no se han generado sugerencias.</p>
                <p className="text-sm">Completa el formulario para comenzar.</p>
            </div>
        )
    }

    return (
        <ul className="space-y-4">
            {suggestions.map((suggestion, index) => (
                <li key={index} className="flex items-start space-x-3 p-4 bg-secondary/50 rounded-lg">
                    <div className="flex-shrink-0">
                        <AlertTriangle className="h-5 w-5 text-accent" />
                    </div>
                    <p className="text-sm text-secondary-foreground">{suggestion}</p>
                </li>
            ))}
        </ul>
    )
}
