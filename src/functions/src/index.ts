
import { onCall } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as nodemailer from "nodemailer";

if (admin.apps.length === 0) {
  admin.initializeApp();
}

// Export claims function
export { setUserOrgRole } from './claims';

export const createSite = onCall<
  { 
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
    tipo: 'obra'|'planta'|'faena';
  },
  { id:string }
>(async (req) => {
  const claims = req.auth?.token as any;
  if (!claims?.orgs?.length) {
    throw new Error('No se pudo identificar la organización del usuario. Por favor, recarga la página e intenta de nuevo.');
  }

  const orgId: string = claims.orgs[0];

  const input = req.data;

  const payload = {
    orgId,
    name: (input.name || '').trim(),
    description: (input.description || '').trim(),
    clientName: (input.clientName || '').trim(),
    clientEmail: (input.clientEmail || '').trim(),
    address: (input.address || '').trim(),
    city: (input.city || '').trim(),
    amount: input.amount || 0,
    status: input.status || 'En Estudio',
    solicitaAnticipo: input.solicitaAnticipo === true,
    anticipoPorcentaje: input.anticipoPorcentaje || 0,
    latitude: input.latitude,
    longitude: input.longitude,
    tipo: input.tipo || 'obra',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  Object.entries(payload).forEach(([k, v]) => {
    if (v === undefined) {
        // This check helps prevent Firestore errors, but latitude/longitude can legitimately be undefined if not provided.
        // We allow them to pass and they won't be written to the document.
        if (k !== 'latitude' && k !== 'longitude') {
             throw new Error(`Error Interno: El campo ${k} es indefinido.`);
        }
    }
  });

  const ref = await admin.firestore().collection('sites').add(payload);
  return { id: ref.id };
});


// Nodemailer transporter setup (using a non-production example)
// For production, use a secure way to store credentials (e.g., environment variables or Secret Manager)
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'ips.constructora.test@gmail.com', // Replace with your email
        pass: 'gzae pzhn ijmv rvfh' // Replace with your app password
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
        from: '"IPS Constructora" <ips.constructora.test@gmail.com>', // Sender address
        to: mailData.to, // List of receivers
        subject: mailData.message.subject, // Subject line
        html: mailData.message.html, // HTML body
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log('Email sent successfully to:', mailData.to);
        // Optional: delete the document after sending the email
        return snapshot.ref.delete();
    } catch (error) {
        console.error('Error sending email:', error);
        // Optional: update the document with an error status instead of deleting
        return snapshot.ref.update({ status: 'error', error: (error as Error).message });
    }
});


// NOTE: uploadFile and uploadProjectPhoto have been deprecated in favor of client-side uploads
// to Firebase Storage. The client-side approach is more robust, provides better user feedback (progress bars),
// and avoids complex CORS and permission issues with Cloud Functions.
// The code is left here as a reference but is no longer used by the application.

// Example of a callable function if needed in the future.
export const exampleFunction = onCall(async (request) => {
  // Authentication and data validation
  if (!request.auth) {
    throw new Error("Authentication required.");
  }
  const data = request.data;
  // ... function logic here
  return { success: true, message: "Example function executed." };
});
