
'use client';

import { getFunctions, httpsCallable, FunctionsError } from "firebase/functions";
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
  
  // Forzar la actualización del token para asegurar que los claims están actualizados
  await u.getIdToken(true); 

  const functions = getFunctions(undefined, "us-central1");
  const fn = httpsCallable(functions, "createSite");

  try {
    const res = await fn(data);
    return res.data as { id: string };
  } catch (err: any) {
    console.error("Callable error (raw):", err);
    console.error("code:", err?.code, "message:", err?.message, "details:", err?.details);
    // Extraer y lanzar un mensaje de error más claro para el usuario
    const errorMessage = err?.message || "Fallo creando el sitio. Verifica tus permisos e inténtalo de nuevo.";
    throw new Error(errorMessage);
  }
}
