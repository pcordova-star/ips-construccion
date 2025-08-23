"use server";

import { z } from "zod";
import { suggestRiskMitigation } from "@/ai/flows/suggest-risk-mitigation";

const schema = z.object({
  riskType: z.string().min(1, "El tipo de riesgo es obligatorio"),
  description: z
    .string()
    .min(10, "La descripción debe tener al menos 10 caracteres"),
  severity: z.string().min(1, "La severidad es obligatoria"),
  probability: z.string().min(1, "La probabilidad es obligatoria"),
});

export type FormState = {
  suggestions?: string[];
  errors?: {
    riskType?: string[];
    description?: string[];
    severity?: string[];
    probability?: string[];
    _form?: string[];
  };
};

export async function getSuggestions(
  prevState: FormState,
  formData: FormData
): Promise<FormState> {
  const validatedFields = schema.safeParse(
    Object.fromEntries(formData.entries())
  );

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
    };
  }

  try {
    const result = await suggestRiskMitigation(validatedFields.data);
    return {
      suggestions: result.suggestions,
    };
  } catch (error) {
    console.error(error);
    return {
      errors: { _form: ["Ocurrió un error inesperado. Por favor, inténtalo de nuevo."] },
    };
  }
}
