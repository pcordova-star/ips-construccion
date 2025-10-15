import { doc, getFirestore } from "firebase/firestore";
import type { DocumentReference } from "firebase/firestore";

/**
 * Asserts that a value is a non-empty string.
 * @param v The value to check.
 * @param label A label for the error message.
 * @returns The trimmed string if valid.
 * @throws An error if the value is not a non-empty string.
 */
export function assertId(v: unknown, label: string): string {
  if (typeof v !== "string" || !v.trim()) {
    throw new Error(`ID inválido para ${label}: el valor debe ser un string no vacío.`);
  }
  return v.trim();
}

/** 
 * Safely constructs a DocumentReference, ensuring all path segments are valid.
 * @param db The Firestore instance.
 * @param segments The path segments.
 * @returns A valid DocumentReference.
 * @throws An error if any segment is invalid.
 */
export function safeDoc(db: ReturnType<typeof getFirestore>, ...segments: string[]): DocumentReference {
  segments.forEach((s, i) => assertId(s, `el segmento de ruta en la posición ${i}`));
  return doc(db, segments.join('/'));
}
