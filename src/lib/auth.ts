
"use client";

import { getFunctions, httpsCallable } from "firebase/functions";
import { getAuth } from "firebase/auth";

export async function sendWelcomeEmail({ email, displayName, companyName }: { email: string; displayName: string; companyName: string }) {
  const u = getAuth().currentUser;
  if (!u) throw new Error("No autenticado");

  await u.getIdToken(true);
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
