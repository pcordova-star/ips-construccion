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
      console.log(
        "uploadFile data recibido:",
        JSON.stringify(data).substring(0, 200) + "..."
      );

      const {
        siteId,
        fileBase64,
        fileName,
        contentType,
        description,
        photoDate,
      } = data || {};

      // Validación básica
      if (
        !siteId ||
        !fileBase64 ||
        typeof fileBase64 !== "string" ||
        !fileName ||
        !contentType
      ) {
        console.error("Datos inválidos:", {
          siteId,
          fileBase64Len: (fileBase64 as string | undefined)?.length,
          fileName,
          contentType,
        });

        throw new functions.https.HttpsError(
          "invalid-argument",
          "Faltan siteId, fileBase64, fileName o contentType"
        );
      }

      // ⚠️ Si viene con prefijo dataURL, lo limpiamos:
      const base64Clean = fileBase64.includes(",")
        ? fileBase64.split(",")[1]
        : fileBase64;

      const buffer = Buffer.from(base64Clean, "base64");

      const bucket = admin.storage().bucket();
      const path = `projectPhotos/${siteId}/${Date.now()}-${fileName}`;
      const file = bucket.file(path);

      await file.save(buffer, {
        contentType,
        resumable: false,
      });

      await file.makePublic();
      const url = file.publicUrl();

      // Manejo robusto de photoDate
      let photoDateValue:
        | FirebaseFirestore.Timestamp
        | FirebaseFirestore.FieldValue;

      if (photoDate) {
        const d = new Date(photoDate);
        if (isNaN(d.getTime())) {
          console.warn("photoDate inválida, se usará serverTimestamp:", photoDate);
          photoDateValue = admin.firestore.FieldValue.serverTimestamp();
        } else {
          photoDateValue = admin.firestore.Timestamp.fromDate(d);
        }
      } else {
        photoDateValue = admin.firestore.FieldValue.serverTimestamp();
      }

      await admin.firestore().collection("projectPhotos").add({
        siteId,
        fileUrl: url,
        storagePath: path,
        fileName,
        description: description || "",
        photoDate: photoDateValue,
        createdBy: context.auth?.uid || null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log("Foto subida OK:", { path, url });

      return { success: true, url, path };
    } catch (err: any) {
      console.error("Error en uploadFile:", {
        message: err?.message,
        stack: err?.stack,
        code: err?.code,
      });

      // Si ya es un HttpsError, lo re-lanzamos tal cual
      if (err instanceof functions.https.HttpsError) {
        throw err;
      }

      throw new functions.https.HttpsError(
        "internal",
        err?.message || "Error interno en uploadFile"
      );
    }
  });


export const createSite = functions.region("us-central1").https.onCall(async (data, context) => {
  try {
    if (!context.auth?.uid) {
      throw new functions.https.HttpsError("unauthenticated", "El usuario no está autenticado. Por favor, inicia sesión de nuevo.");
    }
    const uid = context.auth.uid;

    const userDocSnap = await admin.firestore().collection('users').doc(uid).get();
    if (!userDocSnap.exists) {
        throw new functions.https.HttpsError("failed-precondition", "El registro del usuario no fue encontrado en la base de datos.");
    }

    const userData = userDocSnap.data();
    const orgIds = userData?.orgIds as string[];

    if (!orgIds || orgIds.length === 0) {
        throw new functions.https.HttpsError("failed-precondition", "El usuario no tiene una organización activa asociada a su perfil.");
    }
    const orgId = orgIds[0]; // Usamos la primera organización por defecto.
    
    if (!isNonEmptyString(orgId)) {
      throw new functions.https.HttpsError("failed-precondition", "El ID de la organización no es válido.");
    }

    const { 
      name, description, clientName, clientEmail, address, city, amount, 
      status, solicitaAnticipo, anticipoPorcentaje, latitude, longitude, tipo 
    } = data ?? {};

    if (!isNonEmptyString(name)) {
      throw new functions.https.HttpsError("invalid-argument", "El campo 'name' es obligatorio.");
    }
    if (!["obra", "planta", "faena"].includes(tipo as any)) {
      throw new functions.https.HttpsError("invalid-argument", "El campo 'tipo' debe ser 'obra', 'planta' o 'faena'.");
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
        data: data,
    });
    
    if (e instanceof functions.https.HttpsError) {
      throw e;
    }
    
    throw new functions.https.HttpsError("unknown", "Ocurrió un error inesperado al crear el sitio. Revisa los logs de 'createSite' en Firebase para más detalles.");
  }
});
