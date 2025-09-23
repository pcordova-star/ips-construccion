'use server';
/**
 * @fileOverview Provides AI-powered suggestions for equipment maintenance plans.
 *
 * - suggestMaintenancePlan - A function that generates maintenance suggestions.
 * - SuggestMaintenanceInput - The input type for the suggestMaintenancePlan function.
 * - SuggestMaintenanceOutput - The return type for the suggestMaintenancePlan function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestMaintenanceInputSchema = z.object({
  equipmentType: z
    .string()
    .describe('El tipo de equipo (ej. Excavadora, Camioneta, Rodillo Vibratorio).'),
});
export type SuggestMaintenanceInput = z.infer<typeof SuggestMaintenanceInputSchema>;

const MaintenanceSuggestionSchema = z.object({
    type: z.enum(['Mecánico', 'Seguridad']).describe('El tipo de tarea de mantenimiento.'),
    task: z.string().describe('La descripción de la tarea de mantenimiento a realizar.'),
    frequency: z.string().describe('La frecuencia recomendada para la tarea (ej. "Cada 250 horas", "Cada 10.000 km", "Diario").'),
});

const SuggestMaintenanceOutputSchema = z.object({
  suggestions: z
    .array(MaintenanceSuggestionSchema)
    .describe('Una lista de tareas de mantenimiento sugeridas para el tipo de equipo.'),
});
export type SuggestMaintenanceOutput = z.infer<typeof SuggestMaintenanceOutputSchema>;

export async function suggestMaintenancePlan(
  input: SuggestMaintenanceInput
): Promise<SuggestMaintenanceOutput> {
  return suggestMaintenancePlanFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestMaintenancePlanPrompt',
  input: {schema: SuggestMaintenanceInputSchema},
  output: {schema: SuggestMaintenanceOutputSchema},
  prompt: `Eres un experto en mantenimiento de maquinaria pesada y vehículos de construcción en Chile.

  Tu tarea es generar un plan de mantenimiento preventivo para el siguiente tipo de equipo: {{{equipmentType}}}.

  El plan debe incluir tanto tareas de mantenimiento **Mecánico** (ej. cambio de aceite, filtros, niveles) como de **Seguridad** (ej. revisión de frenos, luces, alarmas, EPP asociado).

  Para cada tarea, proporciona una frecuencia realista y estándar en la industria chilena, ya sea en horas de uso, kilómetros, o periodos de tiempo (diario, semanal).

  Genera una lista variada y completa de al menos 5 a 8 sugerencias clave.

  Ejemplo para "Camioneta":
  - type: 'Mecánico', task: 'Cambio de aceite y filtro de motor', frequency: 'Cada 10.000 km'
  - type: 'Seguridad', task: 'Revisión de estado y presión de neumáticos', frequency: 'Semanal'
  - type: 'Seguridad', task: 'Verificación de luces y bocina', frequency: 'Diario'
  `,
});

const suggestMaintenancePlanFlow = ai.defineFlow(
  {
    name: 'suggestMaintenancePlanFlow',
    inputSchema: SuggestMaintenanceInputSchema,
    outputSchema: SuggestMaintenanceOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
