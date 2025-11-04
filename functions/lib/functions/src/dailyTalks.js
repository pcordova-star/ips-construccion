"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.planDailyTalks = void 0;
const admin = require("firebase-admin");
const scheduler_1 = require("firebase-functions/v2/scheduler");
if (!admin.apps.length)
    admin.initializeApp();
const firestore_1 = require("firebase-admin/firestore");
function pickDeterministicIndex(total, seed) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++)
        h = (h ^ seed.charCodeAt(i)) * 16777619;
    return Math.abs(h) % Math.max(total, 1);
}
exports.planDailyTalks = (0, scheduler_1.onSchedule)({
    schedule: '0 6 * * *', // 06:00 todos los días
    timeZone: 'America/Santiago', // 👈 IMPORTANTE para Chile
    region: 'us-central1'
}, async () => {
    var _a, _b, _c;
    const db = admin.firestore();
    const sites = await db.collection('obras').get(); // <-- CHANGED
    const today = new Date(); // en TZ del scheduler
    const iso = today.toISOString().slice(0, 10);
    for (const s of sites.docs) {
        const site = s.data();
        const orgId = site.orgId;
        const peligros = (_a = site.peligrosCriticos) !== null && _a !== void 0 ? _a : [];
        // 1) trae plantillas por org + global
        const snaps = await Promise.all([
            db.collection('talkTemplates').where('orgId', '==', orgId).where('activo', '==', true).get(),
            db.collection('talkTemplates').where('orgId', '==', 'global').where('activo', '==', true).get()
        ]);
        const templates = [...snaps[0].docs, ...snaps[1].docs]
            .map(d => (Object.assign({ id: d.id }, d.data())))
            .filter(t => !t.peligro || peligros.includes(t.peligro));
        if (!templates.length) {
            // fallback: global cualquiera
            const glob = await db.collection('talkTemplates').where('orgId', '==', 'global').where('activo', '==', true).get();
            if (!glob.empty)
                templates.push(Object.assign({ id: glob.docs[0].id }, glob.docs[0].data()));
        }
        if (!templates.length)
            continue; // No hay plantillas, no se puede crear charla.
        const idx = pickDeterministicIndex(templates.length, `${s.id}-${iso}`);
        const chosen = templates[idx];
        await db.collection('sessions').add({
            orgId,
            siteId: s.id,
            tipo: 'charla_diaria',
            fecha: firestore_1.Timestamp.fromDate(new Date(today.getFullYear(), today.getMonth(), today.getDate(), 8, 0, 0)), // 08:00 local
            courseId: null,
            tema: chosen ? chosen.titulo : `Charla general ${iso}`,
            peligros: (chosen === null || chosen === void 0 ? void 0 : chosen.peligro) ? [chosen.peligro] : ((_b = peligros.slice(0, 1)) !== null && _b !== void 0 ? _b : ['general']),
            plannedBy: 'system',
            tplId: (_c = chosen === null || chosen === void 0 ? void 0 : chosen.id) !== null && _c !== void 0 ? _c : null
        });
    }
});
//# sourceMappingURL=dailyTalks.js.map