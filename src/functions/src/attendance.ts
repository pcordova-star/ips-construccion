
'use server';

import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

type RegisterAttendancePayload = {
    qrPayload: {
        v: number;
        orgId: string;
        sessionId: string;
        nonce: string;
        exp?: number;
    };
    userId: string;
    signatureDataUrl?: string; // Opcional
};

export const registerAttendance = onCall(
  { region: "us-central1" },
  async (req) => {
    if (!req.auth?.token) {
        throw new HttpsError("unauthenticated", "El usuario debe estar autenticado.");
    }
    
    const { qrPayload, userId, signatureDataUrl } = req.data as RegisterAttendancePayload;
    const { orgId, sessionId, exp } = qrPayload;

    // 1. Validar expiración del QR (si existe)
    if (exp && Date.now() / 1000 > exp) {
        throw new HttpsError("deadline-exceeded", "El código QR ha expirado.");
    }

    // 2. Validar que el usuario pertenece a la organización
    const callerClaims = req.auth.token as any;
    if (!callerClaims.orgs || !callerClaims.orgs.includes(orgId)) {
        throw new HttpsError("permission-denied", "No perteneces a la organización de esta charla.");
    }

    // 3. Validar que la sesión existe y pertenece a la org
    const sessionRef = db.collection('sessions').doc(sessionId);
    const sessionDoc = await sessionRef.get();
    if (!sessionDoc.exists || sessionDoc.data()?.orgId !== orgId) {
        throw new HttpsError("not-found", "La sesión de capacitación no es válida.");
    }
    
    // 4. Validar que el usuario que firma la asistencia es el mismo que está autenticado
    // (Opcional, pero recomendado si el userId viene en el payload)
    if (userId !== req.auth.uid) {
         throw new HttpsError("permission-denied", "La firma no corresponde al usuario autenticado.");
    }
    
    // 5. Registrar la asistencia
    const attendanceRef = db.collection('sessions', sessionId, 'attendance');
    
    const newAttendance = {
        orgId,
        userId,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        metodo: 'qr' as const,
        ...(signatureDataUrl && { firmaUrl: signatureDataUrl }) // Solo añadir si se proporciona
    };

    try {
        const docRef = await attendanceRef.add(newAttendance);
        return { success: true, attendanceId: docRef.id, message: "Asistencia registrada con éxito." };
    } catch (error) {
        console.error("Error al registrar asistencia:", error);
        throw new HttpsError("internal", "No se pudo registrar la asistencia en la base de datos.");
    }
  }
);
