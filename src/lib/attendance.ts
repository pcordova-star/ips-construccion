
"use client";

import { getFunctions, httpsCallable } from 'firebase/functions';
import { getAuth } from 'firebase/auth';

/**
 * Llama a la Cloud Function 'markAttendance' para registrar la asistencia
 * de un usuario a una sesión de capacitación específica.
 * 
 * @param sessionId El ID de la sesión a la que se está registrando asistencia.
 * @param signatureDataUrl La firma del usuario como un Data URL (string base64), opcional.
 * @returns Una promesa que se resuelve con la respuesta de la función.
 */
export async function marcarAsistencia(sessionId: string, signatureDataUrl?: string) {
  const u = getAuth().currentUser;
  if (!u) {
      throw new Error("Usuario no autenticado.");
  }

  // Refresca el token para asegurar que los claims están actualizados.
  await u.getIdToken(true);

  const functions = getFunctions(undefined, 'us-central1');
  const fn = httpsCallable(functions, 'markAttendance');
  
  const res:any = await fn({ 
      sessionId, 
      signatureDataUrl: signatureDataUrl || null, 
      metodo:'qr' 
  });
  
  return res.data; // { ok:true, already?:true }
}
