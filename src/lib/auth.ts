
"use client";

import { getFunctions, httpsCallable } from "firebase/functions";
import { getAuth } from "firebase/auth";

export async function sendWelcomeEmail({ email, displayName, companyName }: { email: string; displayName: string; companyName: string }) {
  // Esta función ahora es llamada desde la UI, por lo que necesita verificar la autenticación del cliente.
  const auth = getAuth();
  const u = auth.currentUser;
  if (!u) {
      console.warn("sendWelcomeEmail: No authenticated user. This might happen during registration flow, which is okay.");
  }

  // Se asume que la Cloud Function 'sendWelcomeEmail' tiene la lógica para ser llamada de forma segura.
  // En un entorno de producción, se podría añadir un token de verificación si fuera necesario.
  const fn = httpsCallable(getFunctions(undefined, "us-central1"), "sendWelcomeEmail");

  try {
    const res = await fn({ email, displayName, companyName });
    return res.data;
  } catch (error: any) {
    console.error("Error calling sendWelcomeEmail:", error);
    // No relanzamos el error para no bloquear el flujo de registro.
    // El error ya se loguea en la consola.
    return { success: false, error: error.message || "Error al intentar enviar el correo." };
  }
}
