
"use client";

import { getFunctions, httpsCallable } from "firebase/functions";
import { getAuth } from "firebase/auth";

export async function assignCurriculum({ userId, siteId }:{userId:string; siteId:string}) {
  const u = getAuth().currentUser;
  if (!u) throw new Error("No autenticado");

  await u.getIdToken(true);
  const functions = getFunctions(undefined,"us-central1");
  const fn = httpsCallable(functions, "assignCourses");
  
  try {
    const res:any = await fn({ userId, siteId });
    return res.data; // { ok:true, assigned: string[], updated: string[] }
  } catch (error: any) {
    console.error("Error calling assignCurriculum:", error);
    throw new Error(error.message || "Error al asignar la malla curricular.");
  }
}

    