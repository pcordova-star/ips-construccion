"use strict";
"use server";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendWelcomeEmail = void 0;
const admin = require("firebase-admin");
const https_1 = require("firebase-functions/v2/https");
if (!admin.apps.length) {
    admin.initializeApp();
}
exports.sendWelcomeEmail = (0, https_1.onCall)(async (req) => {
    if (!req.data.email || !req.data.displayName) {
        throw new https_1.HttpsError('invalid-argument', 'El email y el nombre son requeridos.');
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
    }
    catch (error) {
        console.error('Error creating welcome email doc:', error);
        throw new https_1.HttpsError('internal', `No se pudo programar el envío del correo de bienvenida: ${error.message}`);
    }
});
//# sourceMappingURL=email.js.map