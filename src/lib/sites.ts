
'use client';

import { getFunctions, httpsCallable } from "firebase/functions";
import { getAuth } from "firebase/auth";

type SiteTipo = 'obra' | 'planta' | 'faena';
type SiteStatus = "En Estudio" | "Presupuestada" | "Adjudicada";

interface CreateSiteInput {
  name: string;
  description: string;
  clientName: string;
  clientEmail: string;
  address?: string;
  city?: string;
  amount: number;
  status: SiteStatus;
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
  latitude?: number;
  longitude?: number;
  tipo: SiteTipo;
}

export async function createSite(data: CreateSiteInput) {
  const u = getAuth().currentUser;
  if (!u) throw new Error("No autenticado");
  
  // Refresca el token para asegurar que los claims estén actualizados
  await u.getIdToken(true); 

  // Especifica la región de las funciones
  const functions = getFunctions(undefined, "us-central1");
  const fn = httpsCallable(functions, "createSite");

  try {
    const res = await fn(data);
    return res.data as { id: string };
  } catch (err: any) {
    // Log detallado del error para depuración
    console.error("Error al llamar a la función 'createSite':", {
      code: err?.code,
      message: err?.message,
      details: err?.details,
    });
    // Lanza un error más claro para la UI
    throw new Error(
      `${err?.code ?? "error"}: ${err?.message ?? "Fallo al crear el sitio"}`
    );
  }
}
