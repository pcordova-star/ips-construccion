"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recertCheck = void 0;
const admin = require("firebase-admin");
const scheduler_1 = require("firebase-functions/v2/scheduler");
if (!admin.apps.length)
    admin.initializeApp();
exports.recertCheck = (0, scheduler_1.onSchedule)("every day 03:30", async () => {
    const db = admin.firestore();
    const now = admin.firestore.Timestamp.now();
    const snap = await db.collection('enrollments')
        .where('estado', '==', 'aprobado')
        .where('venceAt', '<=', now)
        .get();
    for (const d of snap.docs) {
        await d.ref.update({ estado: 'vencido', updatedAt: now });
    }
});
//# sourceMappingURL=scheduler.js.map