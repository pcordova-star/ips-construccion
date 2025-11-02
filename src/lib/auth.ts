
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
    throw new Error(error.message || "Error al enviar el correo de bienvenida.");
  }
}
