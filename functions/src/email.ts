
"use server";

import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import * as nodemailer from "nodemailer";

if (!admin.apps.length) {
  admin.initializeApp();
}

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
    } catch (error: any) {
        console.error('Error creating welcome email doc:', error);
        throw new HttpsError('internal', `No se pudo programar el envío del correo de bienvenida: ${error.message}`);
    }
});
