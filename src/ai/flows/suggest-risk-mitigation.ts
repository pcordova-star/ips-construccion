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
    .describe('The type of risk (e.g., IPER, NoConformidad, Incident).'),
  description: z.string().describe('A detailed description of the risk or incident.'),
  severity: z
    .string()
    .describe(
      'The severity level of the risk (e.g., High, Medium, Low).'
    ),
  probability: z
    .string()
    .describe('The probability of the risk occurring (e.g., Likely, Possible, Unlikely).'),
});
export type SuggestRiskMitigationInput = z.infer<typeof SuggestRiskMitigationInputSchema>;

const SuggestRiskMitigationOutputSchema = z.object({
  suggestions: z
    .array(z.string())
    .describe('A list of suggested actions to mitigate the identified risk.'),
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
  prompt: `You are an AI assistant specializing in risk management and safety protocols.

  Based on the provided risk information, suggest concrete actions IPS can take to mitigate the risk.
  Provide at least three distinct and actionable suggestions.

  Risk Type: {{{riskType}}}
  Description: {{{description}}}
  Severity: {{{severity}}}
  Probability: {{{probability}}}

  Mitigation Suggestions:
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
