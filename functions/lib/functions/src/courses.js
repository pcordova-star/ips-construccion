"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assignCourses = void 0;
const admin = require("firebase-admin");
const https_1 = require("firebase-functions/v2/https");
if (!admin.apps.length)
    admin.initializeApp();
const db = admin.firestore();
function uniq(arr) { return Array.from(new Set(arr)); }
exports.assignCourses = (0, https_1.onCall)({ region: "us-central1" }, async (req) => {
    var _a, _b, _c, _d, _e, _f;
    const caller = (_a = req.auth) === null || _a === void 0 ? void 0 : _a.token;
    if (!caller)
        throw new https_1.HttpsError("unauthenticated", "No autenticado");
    const orgId = ((_b = caller.orgs) === null || _b === void 0 ? void 0 : _b[0]) || "";
    if (!orgId)
        throw new https_1.HttpsError("permission-denied", "Sin organización activa");
    const { userId, siteId } = ((_c = req.data) !== null && _c !== void 0 ? _c : {});
    if (!userId || !siteId)
        throw new https_1.HttpsError("invalid-argument", "userId y siteId son obligatorios");
    const [userDoc, siteDoc] = await Promise.all([
        db.collection('users').doc(userId).get(),
        db.collection('obras').doc(siteId).get() // <-- CHANGED
    ]);
    if (!userDoc.exists)
        throw new https_1.HttpsError("not-found", "Usuario no existe");
    if (!siteDoc.exists)
        throw new https_1.HttpsError("not-found", "Obra no existe");
    const user = userDoc.data();
    const site = siteDoc.data();
    if (user.orgIds && !user.orgIds.includes(orgId)) {
        throw new https_1.HttpsError("permission-denied", "Usuario no pertenece a la org");
    }
    const cargoId = user.cargoId || null;
    const procesos = Array.isArray(user.procesos) ? user.procesos : [];
    const peligrosSite = Array.isArray(site.peligrosCriticos) ? site.peligrosCriticos : [];
    // Carga mallas activas de la org
    const mallasSnap = await db.collection('curricula')
        .where('orgId', '==', orgId).where('activo', '==', true).get();
    const cursosSet = new Set();
    for (const m of mallasSnap.docs) {
        const malla = m.data();
        const reglas = malla.reglas || [];
        for (const r of reglas) {
            const matchCargo = !((_d = r.cargos) === null || _d === void 0 ? void 0 : _d.length) || (cargoId && r.cargos.includes(cargoId));
            const matchProceso = !((_e = r.procesos) === null || _e === void 0 ? void 0 : _e.length) || (r.procesos.some((p) => procesos.includes(p)));
            const matchPeligro = !((_f = r.peligrosCriticos) === null || _f === void 0 ? void 0 : _f.length) || (r.peligrosCriticos.some((p) => peligrosSite.includes(p)));
            if (matchCargo && matchProceso && matchPeligro) {
                (r.cursosObligatorios || []).forEach((c) => cursosSet.add(c));
            }
        }
    }
    // Cargar detalles de cursos (vigencia/prerequisitos/habilitante)
    const cursoIds = Array.from(cursosSet);
    if (!cursoIds.length)
        return { ok: true, assigned: [], updated: [], reason: 'no_rules_match' };
    // Firestore 'in' query has a limit of 10 elements. We will handle batches if needed, but for now let's keep it simple.
    const coursePromises = cursoIds.map(id => db.collection('courses').doc(id).get());
    const courseSnapshots = await Promise.all(coursePromises);
    const allCourses = courseSnapshots
        .filter(d => d.exists)
        .map(d => (Object.assign({ id: d.id }, d.data())));
    // agregar prerequisitos transitivamente (simple: una pasada)
    const prereqIds = uniq(allCourses.flatMap(c => c.prerequisitos || []));
    for (const id of prereqIds)
        cursosSet.add(id);
    // Releer final
    const finalIds = Array.from(cursosSet);
    const now = admin.firestore.Timestamp.now();
    // Handle 'in' query limit by chunking
    const existingEnrollmentsMap = new Map();
    const idChunks = [];
    for (let i = 0; i < finalIds.length; i += 10) {
        idChunks.push(finalIds.slice(i, i + 10));
    }
    for (const chunk of idChunks) {
        if (chunk.length > 0) {
            const enrQuery = await db.collection('enrollments')
                .where('orgId', '==', orgId)
                .where('userId', '==', userId)
                .where('courseId', 'in', chunk)
                .get();
            enrQuery.docs.forEach(d => existingEnrollmentsMap.set(d.get('courseId'), d));
        }
    }
    const assigned = [];
    const updated = [];
    const batch = db.batch();
    // función para calcular vencimiento
    const getVenceAt = (aprobadoAt, vigenciaDias) => {
        if (!aprobadoAt || !vigenciaDias)
            return undefined;
        const ms = aprobadoAt.toMillis() + (vigenciaDias * 24 * 60 * 60 * 1000);
        return admin.firestore.Timestamp.fromMillis(ms);
    };
    // Para cada curso requerido, crear/ajustar enrollment
    const allRequiredCoursesSnap = await Promise.all(finalIds.map(id => db.collection('courses').doc(id).get()));
    for (const courseDoc of allRequiredCoursesSnap) {
        if (!courseDoc.exists)
            continue;
        const course = courseDoc.data();
        const cid = courseDoc.id;
        const vig = course.vigenciaDias;
        const ex = existingEnrollmentsMap.get(cid);
        if (!ex) {
            const newEnrollmentRef = db.collection('enrollments').doc();
            batch.set(newEnrollmentRef, {
                orgId, userId, courseId: cid,
                estado: 'pendiente',
                progreso: 0,
                updatedAt: now,
                origen: 'malla'
            });
            assigned.push(cid);
        }
        else {
            const enrollmentData = ex.data();
            const est = enrollmentData.estado;
            const aprobAt = enrollmentData.aprobadoAt;
            const venceAt = getVenceAt(aprobAt, vig);
            // si está aprobado pero vencido -> marcar vencido
            if (est === 'aprobado' && venceAt && now.toMillis() > venceAt.toMillis()) {
                batch.update(ex.ref, { estado: 'vencido', venceAt, updatedAt: now });
                updated.push(cid);
            }
        }
    }
    await batch.commit();
    // Actualiza siteIdActual del usuario (opcional)
    await userDoc.ref.set({ siteIdActual: siteId }, { merge: true });
    return { ok: true, assigned, updated };
});
//# sourceMappingURL=courses.js.map