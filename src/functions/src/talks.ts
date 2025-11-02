
'use server';

import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import type { Site, TalkTemplate } from '../../types/capacitacion';

if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();


/**
 * Obtiene la "charla del día" para un sitio específico, rotando entre
 * las plantillas que coinciden con los peligros críticos del sitio.
 */
export const getDailyTalk = onCall({ region: "us-central1" }, async (req) => {
  if (!req.auth?.token) {
    throw new HttpsError("unauthenticated", "No autenticado.");
  }
  const { siteId } = req.data;
  if (!siteId) {
    throw new HttpsError("invalid-argument", "Se requiere siteId.");
  }

  const claims = req.auth.token as any;
  const orgId = (claims.orgs?.[0] as string) || "";

  // 1. Obtener datos del sitio
  const siteDoc = await db.collection('sites').doc(siteId).get();
  if (!siteDoc.exists) {
    throw new HttpsError("not-found", "Sitio no encontrado.");
  }
  const site = siteDoc.data() as Site;

  if (site.orgId !== orgId) {
      throw new HttpsError("permission-denied", "No tienes permiso para acceder a este sitio.");
  }

  const peligros = site.peligrosCriticos || [];

  // 2. Buscar plantillas que coincidan con los peligros (de la org o globales)
  let templates: TalkTemplate[] = [];
  if (peligros.length > 0) {
    const templatesQuery = db.collection('talkTemplates')
        .where('activo', '==', true)
        .where('peligro', 'in', peligros)
        .where('orgId', 'in', [orgId, 'global']);
    const snapshot = await getDocs(templatesQuery);
    templates = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as TalkTemplate);
  }
  
  // 3. Si no hay plantillas específicas, buscar una genérica
  if (templates.length === 0) {
      const genericQuery = db.collection('talkTemplates')
        .where('activo', '==', true)
        .where('peligro', '==', 'general') // Asumimos que existe una categoría 'general'
        .where('orgId', 'in', [orgId, 'global']);
      const snapshot = await getDocs(genericQuery);
      templates = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as TalkTemplate);
  }
  
  if (templates.length === 0) {
    return { talk: null, message: "No se encontraron charlas disponibles para este sitio." };
  }

  // 4. Lógica de rotación determinista
  const today = new Date();
  const dayOfYear = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
  const siteNumericId = siteId.replace(/\D/g, '').slice(0, 5); // Tomar algunos números del ID
  const seed = dayOfYear + parseInt(siteNumericId || "0", 10);
  
  const selectedIndex = seed % templates.length;
  const selectedTalk = templates[selectedIndex];

  return { talk: selectedTalk };
});
