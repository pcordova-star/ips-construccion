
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

// Export claims function
export { setUserOrgRole } from './claims';


type Tipo = "obra" | "planta" | "faena";

function isNonEmptyString(v: any): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const out: any = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

export const createSite = onCall<{ 
  name: string;
  description: string;
  clientName: string;
  clientEmail: string;
  address?: string;
  city?: string;
  amount: number;
  status: "En Estudio" | "Presupuestada" | "Adjudicada";
  solicitaAnticipo?: boolean;
  anticipoPorcentaje?: number;
  latitude?: number;
  longitude?: number;
  tipo: Tipo; 
}, { id: string }>({ region: "us-central1" }, async (req) => {
  // 1) Seguridad básica
  if (!req.auth?.token) {
    throw new HttpsError("unauthenticated", "No autenticado");
  }

  const claims = req.auth.token as any;
  const orgs = (claims.orgs as string[] | undefined) ?? [];
  const orgId = orgs[0];

  if (!isNonEmptyString(orgId)) {
    throw new HttpsError("permission-denied", "Usuario sin organización activa en claims");
  }

  // 2) Validación del input
  const { 
    name, description, clientName, clientEmail, address, city, amount, 
    status, solicitaAnticipo, anticipoPorcentaje, latitude, longitude, tipo 
  } = req.data || ({} as any);

  if (!isNonEmptyString(name)) {
    throw new HttpsError("invalid-argument", "El campo 'name' es obligatorio");
  }
  if (!["obra", "planta", "faena"].includes(tipo as any)) {
    throw new HttpsError("invalid-argument", "El campo 'tipo' debe ser 'obra'|'planta'|'faena'");
  }

  // 3) Construcción de payload sin undefined
  const base = stripUndefined({
    orgId,
    name: name.trim(),
    description: (description || '').trim(),
    clientName: (clientName || '').trim(),
    clientEmail: (clientEmail || '').trim(),
    address: (address || "").trim(),
    city: (city || "").trim(),
    amount: amount || 0,
    status: status || "En Estudio",
    solicitaAnticipo: solicitaAnticipo === true,
    anticipoPorcentaje: anticipoPorcentaje || 0,
    latitude,
    longitude,
    tipo,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // 4) Escritura + manejo explícito de errores
  try {
    const ref = await admin.firestore().collection("sites").add(base);
    return { id: ref.id };
  } catch (e: any) {
    console.error("createSite error>", { code: e?.code, message: e?.message, stack: e?.stack, data: base });
    if (e?.code === "invalid-argument") {
      throw new HttpsError("invalid-argument", e.message ?? "Datos inválidos");
    }
    throw new HttpsError("internal", "Error interno al crear el sitio");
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


// Example of a callable function if needed in the future.
export const exampleFunction = onCall(async (request) => {
  if (!request.auth) {
    throw new Error("Authentication required.");
  }
  const data = request.data;
  return { success: true, message: "Example function executed." };
});
