"use strict";
'use server';
Object.defineProperty(exports, "__esModule", { value: true });
exports.markAttendance = void 0;
const admin = require("firebase-admin");
const https_1 = require("firebase-functions/v2/https");
if (!admin.apps.length)
    admin.initializeApp();
const db = admin.firestore();
const storage = admin.storage();
exports.markAttendance = (0, https_1.onCall)({ region: 'us-central1' }, async (req) => {
    var _a, _b, _c, _d;
    try {
        if (!((_a = req.auth) === null || _a === void 0 ? void 0 : _a.token))
            throw new https_1.HttpsError('unauthenticated', 'No autenticado');
        const claims = req.auth.token;
        const orgId = (_b = claims.orgs) === null || _b === void 0 ? void 0 : _b[0];
        if (!orgId)
            throw new https_1.HttpsError('permission-denied', 'Sin organización');
        const { sessionId, signatureDataUrl, metodo } = ((_c = req.data) !== null && _c !== void 0 ? _c : {});
        if (!sessionId)
            throw new https_1.HttpsError('invalid-argument', 'sessionId requerido');
        const sessionDoc = await db.collection('sessions').doc(sessionId).get();
        if (!sessionDoc.exists)
            throw new https_1.HttpsError('not-found', 'Sesión no existe');
        const session = sessionDoc.data();
        if (session.orgId !== orgId)
            throw new https_1.HttpsError('permission-denied', 'Sesión de otra organización');
        const userId = req.auth.token.user_id || req.auth.uid;
        const dup = await db.collection('attendance')
            .where('orgId', '==', orgId).where('sessionId', '==', sessionId)
            .where('userId', '==', userId).limit(1).get();
        if (!dup.empty) {
            return { ok: true, already: true, docId: dup.docs[0].id };
        }
        let firmaUrl = null;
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
            metodo: metodo !== null && metodo !== void 0 ? metodo : 'qr',
            firmaUrl: firmaUrl
        });
        return { ok: true, docId: newDocRef.id };
    }
    catch (e) {
        console.error('markAttendance> error:', { code: e === null || e === void 0 ? void 0 : e.code, msg: e === null || e === void 0 ? void 0 : e.message, details: e === null || e === void 0 ? void 0 : e.details, data: req === null || req === void 0 ? void 0 : req.data });
        if (e instanceof https_1.HttpsError)
            throw e;
        throw new https_1.HttpsError('internal', 'Error interno en asistencia', (_d = e === null || e === void 0 ? void 0 : e.message) !== null && _d !== void 0 ? _d : String(e));
    }
});
//# sourceMappingURL=attendance.js.map