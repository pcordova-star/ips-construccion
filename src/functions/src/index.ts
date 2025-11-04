
'use server';
/**
 * @fileOverview Main Cloud Functions file.
 * This file exports all the Cloud Functions for the project.
 */
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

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

export const uploadFile = functions
  .region("us-central1")
  .https.onCall(async (data, context) => {
    try {
        if (!context.auth) {
            throw new functions.https.HttpsError("unauthenticated", "El usuario debe estar autenticado para subir archivos.");
        }

        const { siteId, fileBase64, fileName, contentType, description, photoDate } = data || {};

        if (!siteId || !fileBase64 || typeof fileBase64 !== "string" || !fileName || !contentType) {
            console.error("Datos inválidos recibidos:", { siteId, fileBase64Len: fileBase64?.length, fileName, contentType });
            throw new functions.https.HttpsError("invalid-argument", "Faltan datos esenciales: siteId, fileBase64, fileName o contentType.");
        }

        const base64Clean = fileBase64.includes(",") ? fileBase64.split(",")[1] : fileBase64;
        const buffer = Buffer.from(base64Clean, "base64");
        const bucket = admin.storage().bucket();
        const filePath = `projectPhotos/${siteId}/${Date.now()}-${fileName}`;
        const file = bucket.file(filePath);

        await file.save(buffer, { contentType, resumable: false });
        await file.makePublic();
        const fileUrl = file.publicUrl();

        let photoDateValue: FirebaseFirestore.Timestamp | FirebaseFirestore.FieldValue = admin.firestore.FieldValue.serverTimestamp();
        if (photoDate) {
            const d = new Date(photoDate);
            if (!isNaN(d.getTime())) {
                photoDateValue = admin.firestore.Timestamp.fromDate(d);
            }
        }

        await admin.firestore().collection("projectPhotos").add({
            siteId,
            fileUrl,
            storagePath: filePath,
            fileName,
            description: description || "",
            photoDate: photoDateValue,
            createdBy: context.auth.uid,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        return { success: true, url: fileUrl };

    } catch (err: any) {
        console.error("Error en uploadFile:", { message: err?.message, code: err?.code, stack: err?.stack });
        if (err instanceof functions.https.HttpsError) {
            throw err;
        }
        throw new functions.https.HttpsError("internal", err.message || "Error interno al subir el archivo.");
    }
  });


export const createSite = functions.region("us-central1").https.onCall(async (data, context) => {
  try {
    if (!context.auth?.uid) {
      throw new functions.https.HttpsError("unauthenticated", "El usuario no está autenticado.");
    }
    
    const userDocSnap = await admin.firestore().collection('users').doc(context.auth.uid).get();
    if (!userDocSnap.exists || !userDocSnap.data()?.orgIds?.[0]) {
        throw new functions.https.HttpsError("failed-precondition", "El usuario no tiene una organización asignada.");
    }
    const orgId = userDocSnap.data()!.orgIds[0];
    
    const { name, description, clientName, clientEmail, address, city, amount, status, solicitaAnticipo, anticipoPorcentaje, latitude, longitude, tipo } = data ?? {};

    if (!isNonEmptyString(name) || !["obra", "planta", "faena"].includes(tipo as any)) {
      throw new functions.https.HttpsError("invalid-argument", "El nombre y el tipo de sitio son obligatorios.");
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
      latitude, longitude, tipo,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: context.auth.uid,
    });
    
    const ref = await admin.firestore().collection("obras").add(payload);
    return { id: ref.id };

  } catch (e: any) {
    console.error("Error en createSite:", { message: e?.message, code: e?.code });
    if (e instanceof functions.https.HttpsError) throw e;
    throw new functions.https.HttpsError("unknown", "Ocurrió un error inesperado al crear el sitio.");
  }
});
