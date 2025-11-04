
'use server';
/**
 * @fileOverview Main Cloud Functions file.
 * This file exports all the Cloud Functions for the project.
 */
import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { getStorage } from 'firebase-admin/storage';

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


export const uploadFile = onCall({ region: "us-central1", memory: "1GiB" }, async (req) => {
    if (!req.auth?.token) {
        throw new HttpsError("unauthenticated", "El usuario no está autenticado.");
    }
    const { fileDataUrl, fileName, siteId, description, photoDateStr } = req.data;
    if (!fileDataUrl || !fileName || !siteId) {
        throw new HttpsError("invalid-argument", "Faltan datos requeridos (fileDataUrl, fileName, siteId).");
    }

    try {
        const bucket = getStorage().bucket();
        const filePath = `projectPhotos/${siteId}/${Date.now()}_${fileName}`;
        const file = bucket.file(filePath);

        // Extraer tipo de contenido y datos base64
        const matches = fileDataUrl.match(/^data:(.+);base64,(.+)$/);
        if (!matches || matches.length !== 3) {
            throw new HttpsError("invalid-argument", "El formato de dataURL no es válido.");
        }
        const contentType = matches[1];
        const base64EncodedString = matches[2];
        const buffer = Buffer.from(base64EncodedString, 'base64');
        
        // Subir el archivo
        await file.save(buffer, {
            metadata: { contentType },
            public: true, // Hacer el archivo públicamente legible
        });

        const publicUrl = file.publicUrl();

        // Guardar la referencia en Firestore
        await admin.firestore().collection("projectPhotos").add({
            siteId,
            fileName,
            fileUrl: publicUrl,
            description: description || "",
            photoDate: admin.firestore.Timestamp.fromDate(new Date(photoDateStr)),
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            uploader: req.auth.token.email || req.auth.uid,
        });

        return { success: true, url: publicUrl };

    } catch (error: any) {
        console.error("Error en la función uploadFile:", error);
        throw new HttpsError("internal", "No se pudo subir el archivo.", error.message);
    }
});

    