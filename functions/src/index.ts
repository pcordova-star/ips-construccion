
'use server';
/**
 * @fileOverview Main Cloud Functions file.
 * This file exports all the Cloud Functions for the project.
 */
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import * as cors from 'cors';

const corsHandler = cors({ origin: true });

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

export const uploadFile = functions.region("us-central1").https.onRequest((req, res) => {
    corsHandler(req, res, async () => {
        if (req.method !== 'POST') {
            res.status(405).send('Method Not Allowed');
            return;
        }

        // El token de autenticación vendrá en el header 'Authorization'
        const idToken = req.headers.authorization?.split('Bearer ')[1];
        if (!idToken) {
            res.status(403).send('Unauthorized');
            return;
        }

        let decodedToken;
        try {
            decodedToken = await admin.auth().verifyIdToken(idToken);
        } catch (error) {
            res.status(403).send('Unauthorized: Invalid Token');
            return;
        }
        
        const { siteId, fileName, fileBase64, contentType, description, photoDate } = req.body.data || {};

        if (!siteId || !fileName || !fileBase64 || !contentType || !photoDate) {
            res.status(400).send({ error: 'Faltan datos: siteId, fileName, contentType, fileBase64 o photoDate.' });
            return;
        }

        try {
            const buffer = Buffer.from(fileBase64, "base64");
            const bucket = admin.storage().bucket();
            const filePath = `projectPhotos/${siteId}/${Date.now()}-${fileName}`;
            const file = bucket.file(filePath);

            await file.save(buffer, {
                resumable: false,
                metadata: { contentType },
            });
            
            await file.makePublic();
            const fileUrl = file.publicUrl();

            await admin.firestore().collection("projectPhotos").add({
                siteId,
                fileUrl,
                storagePath: filePath,
                fileName,
                description: description || "",
                photoDate: admin.firestore.Timestamp.fromDate(new Date(photoDate)),
                createdBy: decodedToken.uid,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });

            res.status(200).send({ data: { success: true, url: fileUrl } });

        } catch (error: any) {
            console.error("Error en uploadFile:", error);
            res.status(500).send({ error: 'Error interno del servidor.' });
        }
    });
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
