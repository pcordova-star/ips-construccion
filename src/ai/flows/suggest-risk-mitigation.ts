'use server';
/**
 * @fileOverview Provides AI-powered suggestions for risk mitigation based on existing risk and incident data.
 *
 * - suggestRiskMitigation - A function that generates risk mitigation suggestions.
 * - SuggestRiskMitigationInput - The input type for the suggestRiskMitigation function.
 * - SuggestRiskMitigationOutput - The return type for the suggestRiskMitigation function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestRiskMitigationInputSchema = z.object({
  riskType: z
    .string()
    .describe('El tipo de riesgo (ej. IPER, NoConformidad, Incidente).'),
  description: z.string().describe('Una descripción detallada del riesgo o incidente.'),
  severity: z
    .string()
    .describe(
      'El nivel de severidad del riesgo (ej. Alta, Media, Baja).'
    ),
  probability: z
    .string()
    .describe('La probabilidad de que ocurra el riesgo (ej. Probable, Posible, Improbable).'),
});
export type SuggestRiskMitigationInput = z.infer<typeof SuggestRiskMitigationInputSchema>;

const SuggestRiskMitigationOutputSchema = z.object({
  suggestions: z
    .array(z.string())
    .describe('Una lista de acciones sugeridas para mitigar el riesgo identificado.'),
});
export type SuggestRiskMitigationOutput = z.infer<typeof SuggestRiskMitigationOutputSchema>;

export async function suggestRiskMitigation(
  input: SuggestRiskMitigationInput
): Promise<SuggestRiskMitigationOutput> {
  return suggestRiskMitigationFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestRiskMitigationPrompt',
  input: {schema: SuggestRiskMitigationInputSchema},
  output: {schema: SuggestRiskMitigationOutputSchema},
  prompt: `Eres un asistente de IA especializado en gestión de riesgos y protocolos de seguridad.

  Basado en la información de riesgo proporcionada, sugiere acciones concretas que IPS puede tomar para mitigar el riesgo.
  Proporciona al menos tres sugerencias distintas y accionables.

  Tipo de Riesgo: {{{riskType}}}
  Descripción: {{{description}}}
  Severidad: {{{severity}}}
  Probabilidad: {{{probability}}}

  Sugerencias de Mitigación:
  `,
});

const suggestRiskMitigationFlow = ai.defineFlow(
  {
    name: 'suggestRiskMitigationFlow',
    inputSchema: SuggestRiskMitigationInputSchema,
    outputSchema: SuggestRiskMitigationOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
