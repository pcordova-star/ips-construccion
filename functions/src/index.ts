
'use server';
/**
 * @fileOverview Main Cloud Functions file.
 * This file exports all the Cloud Functions for the project.
 */
import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

if (!admin.apps.length) {
  admin.initializeApp();
}

// Export functions from their specific files
export { setUserOrgRole } from './claims';
export { assignCourses } from './courses';
export { recertCheck } from './scheduler';
export { getDailyTalk } from './talks';
export { planDailyTalks } from './dailyTalks';
export { markAttendance } from './attendance';
export { sendEmail, sendWelcomeEmail } from './email';


type Tipo = "obra" | "planta" | "faena";

function isNonEmptyString(v: any): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const out: any = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

export const createSite = onCall({ region: "us-central1" }, async (req) => {
  try {
    // 1. Validar autenticación
    if (!req.auth?.token) {
      throw new HttpsError("unauthenticated", "No autenticado. El usuario debe iniciar sesión.");
    }

    // 2. Obtener orgId desde claims
    const claims = req.auth.token as any;
    const orgId = (claims.orgs?.[0] as string) || "";
    if (!isNonEmptyString(orgId)) {
      throw new HttpsError("permission-denied", "Usuario sin organización activa en sus credenciales.");
    }

    // 3. Validar campos de entrada
    const { 
      name, description, clientName, clientEmail, address, city, amount, 
      status, solicitaAnticipo, anticipoPorcentaje, latitude, longitude, tipo 
    } = (req.data ?? {}) as { [key: string]: any };

    if (!isNonEmptyString(name)) {
      throw new HttpsError("invalid-argument", "El campo 'name' es obligatorio.");
    }
    if (!["obra", "planta", "faena"].includes(tipo as any)) {
      throw new HttpsError("invalid-argument", "El campo 'tipo' debe ser 'obra', 'planta' o 'faena'.");
    }

    // 4. Limpiar payload y guardar en Firestore
    const payload = stripUndefined({
      orgId,
      name: name.trim(),
      description: (description || '').trim(),
      clientName: (clientName || '').trim(),
      clientEmail: (clientEmail || '').trim(),
      address: (address || "").trim(),
      city: (city || "").trim(),
      amount: Number(amount) || 0,
      status: status || "En Estudio",
      solicitaAnticipo: !!solicitaAnticipo,
      anticipoPorcentaje: Number(anticipoPorcentaje) || 0,
      latitude,
      longitude,
      tipo,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    
    const ref = await admin.firestore().collection("sites").add(payload);

    // 5. Devolver { id: ref.id }
    return { id: ref.id };

  } catch (e: any) {
    // Log completo y manejo con HttpsError
    console.error("createSite> error:", { 
        code: e?.code, 
        message: e?.message, 
        stack: e?.stack, 
        details: e?.details,
        data: req?.data
    });
    
    if (e instanceof HttpsError) {
      throw e;
    }
    
    throw new HttpsError("internal", "Error interno al crear el sitio", e?.message ?? e?.toString());
  }
});
