

'use server';

import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();
const storage = admin.storage();

export const markAttendance = onCall({ region:'us-central1' }, async (req) => {
  try {
    if (!req.auth?.token) throw new HttpsError('unauthenticated','No autenticado');
    const claims = req.auth.token as any;
    const orgId = claims.orgs?.[0] as string;
    if (!orgId) throw new HttpsError('permission-denied','Sin organización');

    const { sessionId, signatureDataUrl, metodo } = (req.data ?? {}) as {
      sessionId:string; signatureDataUrl?: string; metodo?: 'qr'|'manual'|'nfc';
    };
    if (!sessionId) throw new HttpsError('invalid-argument','sessionId requerido');

    const sessionDoc = await db.collection('sessions').doc(sessionId).get();
    if (!sessionDoc.exists) throw new HttpsError('not-found','Sesión no existe');
    const session = sessionDoc.data() as any;
    if (session.orgId !== orgId) throw new HttpsError('permission-denied','Sesión de otra organización');

    const userId = (req.auth.token as any).user_id || req.auth.uid;

    const dup = await db.collection('attendance')
      .where('orgId','==',orgId).where('sessionId','==',sessionId)
      .where('userId','==',userId).limit(1).get();
    if (!dup.empty) {
      return { ok:true, already:true, docId: dup.docs[0].id };
    }
    
    let firmaUrl: string | null = null;
    if (signatureDataUrl) {
        const matches = signatureDataUrl.match(/^data:(.+);base64,(.+)$/);
        if (matches) {
            const contentType = matches[1];
            const base64Data = matches[2];
            const buffer = Buffer.from(base64Data, 'base64');
            const filePath = `evidence/${orgId}/${sessionId}/firmas/${userId}.png`;
            const file = storage.bucket().file(filePath);

            await file.save(buffer, {
                metadata: { contentType },
                public: true, // Make file publicly readable
            });
            firmaUrl = file.publicUrl();
        }
    }

    const newDocRef = await db.collection('attendance').add({
      orgId, sessionId, userId,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      metodo: metodo ?? 'qr',
      firmaUrl: firmaUrl
    });

    return { ok:true, docId: newDocRef.id };
  } catch (e:any) {
    console.error('markAttendance> error:', { code:e?.code, msg:e?.message, details:e?.details, data:req?.data });
    if (e instanceof HttpsError) throw e;
    throw new HttpsError('internal','Error interno en asistencia', e?.message ?? String(e));
  }
});
