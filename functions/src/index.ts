
'use server';
/**
 * @fileOverview Main Cloud Functions file.
 * This file exports all the Cloud Functions for the project.
 */
import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as nodemailer from "nodemailer";


if (!admin.apps.length) {
  admin.initializeApp();
}

const storage = admin.storage();


// Export claims function
export { setUserOrgRole } from './claims';
export { assignCourses } from './courses';
export { recertCheck } from './scheduler';
export { getDailyTalk } from './talks';
export { planDailyTalks } from './dailyTalks';
export { markAttendance } from './attendance';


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


// Nodemailer transporter setup (using a non-production example)
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'ips.constructora.test@gmail.com',
        pass: 'gzae pzhn ijmv rvfh'
    }
});


// This function is triggered when a new document is created in the "mail" collection.
export const sendEmail = onDocumentCreated("mail/{docId}", async (event) => {
    const snapshot = event.data;
    if (!snapshot) {
        console.log("No data associated with the event");
        return;
    }
    const mailData = snapshot.data();

    const mailOptions = {
        from: '"IPS Constructora" <ips.constructora.test@gmail.com>',
        to: mailData.to,
        subject: mailData.message.subject,
        html: mailData.message.html,
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log('Email sent successfully to:', mailData.to);
        return snapshot.ref.delete();
    } catch (error) {
        console.error('Error sending email:', error);
        return snapshot.ref.update({ status: 'error', error: (error as Error).message });
    }
});

export const sendWelcomeEmail = onCall(async (req) => {
    if (!req.data.email || !req.data.displayName) {
        throw new HttpsError('invalid-argument', 'El email y el nombre son requeridos.');
    }
    const { email, displayName, companyName } = req.data;
    try {
        await admin.firestore().collection('mail').add({
            to: [email],
            message: {
                subject: '¡Bienvenido a la Plataforma de Gestión IPS!',
                html: `<h1>¡Bienvenido a bordo, ${displayName}!</h1><p>Tu cuenta para la empresa <strong>${companyName}</strong> ha sido creada exitosamente. Ahora tienes acceso a nuestras herramientas de gestión de proyectos.</p><p>Inicia sesión y explora todo lo que puedes hacer.</p>`,
            },
        });
        return { success: true };
    } catch (error) {
        console.error('Error creating welcome email doc:', error);
        throw new HttpsError('internal', 'No se pudo programar el envío del correo de bienvenida.');
    }
});


export const uploadProjectPhoto = onCall(async (request) => {
  if (!request.auth) {
    throw new Error("Authentication required.");
  }

  const { fileBuffer, fileName, contentType, obraId } = request.data;
  if (!fileBuffer || !fileName || !contentType || !obraId) {
    throw new Error("Invalid photo data provided.");
  }

  const bucket = storage.bucket(); 
  const file = bucket.file(`projectPhotos/${obraId}/${Date.now()}_${fileName}`);

  const buffer = Buffer.from(fileBuffer, "base64");

  await file.save(buffer, {
    metadata: {
      contentType: contentType,
    },
  });

  const [url] = await file.getSignedUrl({
    action: "read",
    expires: "03-09-2491", // Far-future expiration date
  });

  return { fileUrl: url, fileName: fileName };
});


// Example of a callable function if needed in the future.
export const exampleFunction = onCall(async (request) => {
  if (!request.auth) {
    throw new Error("Authentication required.");
  }
  const data = request.data;
  return { success: true, message: "Example function executed." };
});
