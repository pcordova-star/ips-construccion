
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
    console.error("[createSite client] error:", err);
    let userMessage = "Error inesperado al crear el sitio. Intenta nuevamente.";

    switch (err.code) {
        case 'functions/unauthenticated':
            userMessage = "Tu sesión ha caducado. Por favor, vuelve a iniciar sesión.";
            break;
        case 'functions/failed-precondition':
            userMessage = "Tu usuario no tiene una organización activa asociada. Revisa tu perfil.";
            break;
        case 'functions/permission-denied':
            userMessage = "No tienes permisos para crear sitios en esta organización.";
            break;
        case 'functions/invalid-argument':
            userMessage = err.message || "Los datos enviados son inválidos. Revisa el formulario.";
            break;
        case 'functions/unknown':
            userMessage = err.message || "Ocurrió un error desconocido en el servidor.";
            break;
    }
    
    throw new Error(userMessage);
  }
}
