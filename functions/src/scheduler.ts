
import * as admin from "firebase-admin";
import { onSchedule } from "firebase-functions/v2/scheduler";

if (!admin.apps.length) admin.initializeApp();

export const recertCheck = onSchedule("every day 03:30", async () => {
  const db = admin.firestore();
  const now = admin.firestore.Timestamp.now();

  const snap = await db.collection('enrollments')
    .where('estado','==','aprobado')
    .where('venceAt','<=', now)
    .get();

  for (const d of snap.docs) {
    await d.ref.update({ estado:'vencido', updatedAt: now });
  }
});
