"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assignCourses = void 0;
const admin = require("firebase-admin");
const https_1 = require("firebase-functions/v2/https");
if (!admin.apps.length)
    admin.initializeApp();
const db = admin.firestore();
exports.assignCourses = (0, https_1.onCall)({ region: "us-central1" }, async (req) => {
    var _a, _b;
    if (!((_a = req.auth) === null || _a === void 0 ? void 0 : _a.token)) {
        throw new https_1.HttpsError("unauthenticated", "No autenticado.");
    }
    const { userId, siteId } = req.data;
    if (!userId || !siteId) {
        throw new https_1.HttpsError("invalid-argument", "Se requieren userId y siteId.");
    }
    const claims = req.auth.token;
    const orgId = ((_b = claims.orgs) === null || _b === void 0 ? void 0 : _b[0]) || "";
    if (!orgId) {
        throw new https_1.HttpsError("permission-denied", "Usuario sin organización.");
    }
    try {
        // 1. Cargar contexto
        const userDocSnap = await db.collection('users').doc(userId).get();
        if (!userDocSnap.exists)
            throw new https_1.HttpsError("not-found", "Usuario no encontrado.");
        const user = userDocSnap.data();
        const siteDocSnap = await db.collection('sites').doc(siteId).get();
        if (!siteDocSnap.exists)
            throw new https_1.HttpsError("not-found", "Sitio no encontrado.");
        const site = siteDocSnap.data();
        // 2. Cargar Mallas y Cursos
        const curriculaQuery = db.collection('curricula').where('orgId', '==', orgId).where('activo', '==', true);
        const coursesQuery = db.collection('courses').where('orgId', '==', orgId);
        const [curriculaSnap, coursesSnap] = await Promise.all([curriculaQuery.get(), coursesQuery.get()]);
        const allCurricula = curriculaSnap.docs.map(doc => (Object.assign({ id: doc.id }, doc.data())));
        const allCourses = coursesSnap.docs.map(doc => (Object.assign({ id: doc.id }, doc.data())));
        const coursesMap = new Map(allCourses.map(c => [c.id, c]));
        // 3. Evaluar reglas y recolectar cursos requeridos
        const requiredCourseIds = new Set();
        const userCargoId = user.cargoId;
        const userProcesos = user.procesos || [];
        const sitePeligros = site.peligrosCriticos || [];
        for (const curricula of allCurricula) {
            for (const rule of curricula.reglas) {
                const cargoMatch = rule.cargos.length === 0 || (userCargoId && rule.cargos.includes(userCargoId));
                const procesoMatch = rule.procesos.length === 0 || userProcesos.some(p => rule.procesos.includes(p));
                const peligroMatch = rule.peligrosCriticos.length === 0 || sitePeligros.some(p => rule.peligrosCriticos.includes(p));
                if (cargoMatch && procesoMatch && peligroMatch) {
                    rule.cursosObligatorios.forEach(courseId => requiredCourseIds.add(courseId));
                }
            }
        }
        // 4. Crear/actualizar enrollments
        const enrollmentsRef = db.collection('enrollments');
        const userEnrollmentsQuery = enrollmentsRef.where('orgId', '==', orgId).where('userId', '==', userId);
        const userEnrollmentsSnap = await userEnrollmentsQuery.get();
        const existingEnrollments = userEnrollmentsSnap.docs.map(doc => (Object.assign({ id: doc.id }, doc.data())));
        const existingEnrollmentsMap = new Map(existingEnrollments.map(e => [e.courseId, e]));
        const batch = db.batch();
        const changes = [];
        for (const courseId of requiredCourseIds) {
            const existing = existingEnrollmentsMap.get(courseId);
            const course = coursesMap.get(courseId);
            if (!course)
                continue; // Skip if course doesn't exist
            if (!existing) {
                // Crear nuevo enrollment
                const newEnrollmentRef = enrollmentsRef.doc();
                const newEnrollment = {
                    orgId, userId, courseId,
                    estado: 'pendiente',
                    progreso: 0,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                    origen: 'malla'
                };
                batch.set(newEnrollmentRef, newEnrollment);
                changes.push({ action: 'created', courseId, courseTitle: course.titulo });
            }
            else if (existing.estado === 'vencido') {
                // Recertificación: Crear un nuevo enrollment pendiente
                const newEnrollmentRef = enrollmentsRef.doc();
                const newEnrollment = {
                    orgId, userId, courseId,
                    estado: 'pendiente',
                    progreso: 0,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                    origen: 'malla'
                };
                batch.set(newEnrollmentRef, newEnrollment);
                changes.push({ action: 're-assigned', courseId, courseTitle: course.titulo });
            }
            else if (existing.estado === 'aprobado' && course.vigenciaDias && existing.aprobadoAt) {
                // Verificar si está por vencer o ya venció
                const venceAt = new Date(existing.aprobadoAt.toMillis());
                venceAt.setDate(venceAt.getDate() + course.vigenciaDias);
                if (new Date() > venceAt) {
                    // Marcar como vencido
                    const enrollmentRef = enrollmentsRef.doc(existing.id);
                    batch.update(enrollmentRef, { estado: 'vencido', venceAt: admin.firestore.Timestamp.fromDate(venceAt) });
                    changes.push({ action: 'expired', courseId, courseTitle: course.titulo });
                }
            }
        }
        await batch.commit();
        return { success: true, message: "Asignación de cursos completada.", changes };
    }
    catch (error) {
        console.error("assignCourses error:", { code: error === null || error === void 0 ? void 0 : error.code, message: error === null || error === void 0 ? void 0 : error.message, stack: error === null || error === void 0 ? void 0 : error.stack });
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        throw new https_1.HttpsError("internal", "Error interno al asignar cursos.", error.message);
    }
});
//# sourceMappingURL=courses.js.map