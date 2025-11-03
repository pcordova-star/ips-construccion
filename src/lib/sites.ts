
'use client';

import { getFunctions, httpsCallable } from "firebase/functions";
import { auth, db } from "@/lib/firebase"; // Asegúrate que app se exporta o inicializa aquí
import { getApp } from "firebase/app";

// Esta es una forma segura de obtener la app de Firebase inicializada
const app = getApp();
const functions = getFunctions(app, "us-central1");

type SiteStatus = "En Estudio" | "Presupuestada" | "Adjudicada";
type SiteTipo = 'obra' | 'planta' | 'faena';

export interface CreateSiteInput {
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
  if (!auth.currentUser) {
    throw new Error("Usuario no autenticado.");
  }
  // Forzar la actualización del token para asegurar que los claims están actualizados
  await auth.currentUser.getIdToken(true);

  const fn = httpsCallable(functions, "createSite");

  try {
    const res = await fn(data);
    return res.data as { id: string };
  } catch (err: any) {
    console.error("[createSite client] error:", err);
    let userMessage = "Error inesperado al crear el sitio. Intenta nuevamente.";

    // Mapeo de códigos de error de HttpsError a mensajes amigables
    switch (err.code) {
        case 'unauthenticated':
            userMessage = "Tu sesión ha caducado. Por favor, vuelve a iniciar sesión.";
            break;
        case 'failed-precondition':
             userMessage = "Tu usuario no tiene una organización activa asociada. Revisa tu perfil.";
            break;
        case 'permission-denied':
            userMessage = "No tienes permisos suficientes para crear sitios en esta organización.";
            break;
        case 'invalid-argument':
            userMessage = err.message || "Los datos enviados son inválidos. Revisa el formulario.";
            break;
        default:
            // Si el error es de CORS, el código será 'unavailable' o similar
            if (err.code?.includes('unavailable') || err.message?.includes('CORS')) {
                 userMessage = "Problema de conexión con el servidor. Revisa la configuración de CORS en tu Cloud Function.";
            } else {
                 userMessage = err.message || "Ocurrió un error desconocido en el servidor. Revisa los logs para más detalles.";
            }
            break;
    }
    
    // Lanzamos el error con un mensaje amigable que el frontend puede mostrar
    throw new Error(userMessage);
  }
}
