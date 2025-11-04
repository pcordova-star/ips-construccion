
"use server";

import * as admin from 'firebase-admin';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

if (!admin.apps.length) {
  admin.initializeApp();
}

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
