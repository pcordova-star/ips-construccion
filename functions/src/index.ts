
'use server';
/**
 * @fileOverview Main Cloud Functions file.
 * This file exports all the Cloud Functions for the project.
 */
import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { getStorage } from "firebase-admin/storage";


// Inicializa la app de admin solo si no ha sido inicializada antes.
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


// --- Funciones Helper ---
function isNonEmptyString(v: any): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const out: any = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

export const createSite = onCall({ region: "us-central1", cors: true }, async (req) => {
  try {
    if (!req.auth?.uid) {
      throw new HttpsError("unauthenticated", "El usuario no está autenticado. Por favor, inicia sesión de nuevo.");
    }
    const uid = req.auth.uid;

    const userDocSnap = await admin.firestore().collection('users').doc(uid).get();
    if (!userDocSnap.exists) {
        throw new HttpsError("failed-precondition", "El registro del usuario no fue encontrado en la base de datos.");
    }

    const userData = userDocSnap.data();
    const orgIds = userData?.orgIds as string[];

    if (!orgIds || orgIds.length === 0) {
        throw new HttpsError("failed-precondition", "El usuario no tiene una organización activa asociada a su perfil.");
    }
    const orgId = orgIds[0]; // Usamos la primera organización por defecto.
    
    if (!isNonEmptyString(orgId)) {
      throw new HttpsError("failed-precondition", "El ID de la organización no es válido.");
    }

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
    
    const ref = await admin.firestore().collection("obras").add(payload);
    
    return { id: ref.id };

  } catch (e: any) {
    console.error("createSite> error REAL:", {
        name: e?.name,
        code: e?.code,
        message: e?.message,
        stack: e?.stack,
        details: e?.details,
        data: req?.data,
    });
    
    if (e instanceof HttpsError) {
      throw e;
    }
    
    throw new HttpsError("unknown", "Ocurrió un error inesperado al crear el sitio. Revisa los logs de 'createSite' en Firebase para más detalles.");
  }
});


export const uploadProjectPhoto = onCall({ region: "us-central1", cors: true }, async (req) => {
  if (!req.auth?.uid) {
    throw new HttpsError("unauthenticated", "El usuario no está autenticado.");
  }

  const { siteId, fileBase64, fileName, description, photoDateISO } = req.data;
  if (!siteId || !fileBase64 || !fileName || !photoDateISO) {
    throw new HttpsError("invalid-argument", "Faltan parámetros requeridos para subir la foto.");
  }

  try {
    const bucket = getStorage().bucket();
    const filePath = `projectPhotos/${siteId}/${Date.now()}-${fileName}`;
    const file = bucket.file(filePath);

    // Correctly extract the base64 data from the data URI
    const matches = fileBase64.match(/^data:(.+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      throw new HttpsError("invalid-argument", "El formato del archivo base64 es inválido.");
    }
    const contentType = matches[1];
    const base64Data = matches[2]; // This is the pure base64 data
    const buffer = Buffer.from(base64Data, 'base64');

    // Upload the file
    await file.save(buffer, {
      metadata: { contentType },
      public: true, // Make the file publicly readable
    });

    // Get the public URL
    const publicUrl = file.publicUrl();

    // Save the reference to Firestore
    await admin.firestore().collection("projectPhotos").add({
      siteId,
      fileUrl: publicUrl,
      storagePath: filePath,
      fileName,
      description,
      photoDate: admin.firestore.Timestamp.fromDate(new Date(photoDateISO)),
      createdBy: req.auth.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, url: publicUrl };

  } catch (error: any) {
    console.error("Error en uploadProjectPhoto:", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", "No se pudo subir la foto al servidor.", error.message);
  }
});
