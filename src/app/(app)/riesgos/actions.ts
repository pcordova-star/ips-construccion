"use server";

import { z } from "zod";
import { suggestRiskMitigation } from "@/ai/flows/suggest-risk-mitigation";

const schema = z.object({
  riskType: z.string().min(1, "Risk type is required"),
  description: z
    .string()
    .min(10, "Description must be at least 10 characters"),
  severity: z.string().min(1, "Severity is required"),
  probability: z.string().min(1, "Probability is required"),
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
      errors: { _form: ["An unexpected error occurred. Please try again."] },
    };
  }
}
