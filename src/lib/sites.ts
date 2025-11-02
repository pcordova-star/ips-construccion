
'use client';

import { getFunctions, httpsCallable, FunctionsError } from "firebase/functions";

type SiteTipo = 'obra'|'planta'|'faena';

interface CreateSiteInput {
  name: string;
  description: string;
  clientName: string;
  clientEmail: string;
  address?: string;
  city?: string;
  amount: number;
  status: "En Estudio" | "Presupuestada" | "Adjudicada";
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
  latitude?: number;
  longitude?: number;
  tipo: SiteTipo;
}

export async function createSite(input: CreateSiteInput) {
  const functions = getFunctions();
  const createSiteCallable = httpsCallable<CreateSiteInput, { id: string }>(functions, 'createSite');

  try {
    const result = await createSiteCallable(input);
    return result.data;
  } catch (error) {
    const httpsError = error as FunctionsError;
    console.error("Error calling createSite function:", httpsError.message);
    // Re-throw a more user-friendly error or handle it as needed
    throw new Error(httpsError.message || "No se pudo crear el sitio. Verifica tu conexión y permisos.");
  }
}
