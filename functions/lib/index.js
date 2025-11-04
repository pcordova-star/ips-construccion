"use strict";
'use server';
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.recertCheck = exports.planDailyTalks = exports.deletePhoto = exports.uploadFile = exports.createSite = exports.sendWelcomeEmail = exports.markAttendance = exports.assignCourses = void 0;
/**
 * @fileOverview Main Cloud Functions file for the project.
 * All Cloud Functions are defined and exported from this file.
 */
const admin = __importStar(require("firebase-admin"));
const https_1 = require("firebase-functions/v2/https");
const scheduler_1 = require("firebase-functions/v2/scheduler");
const firestore_1 = require("firebase-admin/firestore");
const cors = __importStar(require("cors"));
const corsMiddleware = cors({ origin: true });
// Initialize Firebase Admin SDK
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();
const storage = admin.storage();
// --- Helper Functions ---
function isNonEmptyString(v) {
    return typeof v === "string" && v.trim().length > 0;
}
function stripUndefined(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj))
        if (v !== undefined)
            out[k] = v;
    return out;
}
function uniq(arr) { return Array.from(new Set(arr)); }
function pickDeterministicIndex(total, seed) {
    if (total <= 0)
        return 0;
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++)
        h = (h ^ seed.charCodeAt(i)) * 16777619;
    return Math.abs(h) % total;
}
// --- Callable Functions (V2) ---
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
        db.collection('obras').doc(siteId).get()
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
    const cursoIds = Array.from(cursosSet);
    if (!cursoIds.length)
        return { ok: true, assigned: [], updated: [], reason: 'no_rules_match' };
    const coursePromises = cursoIds.map(id => db.collection('courses').doc(id).get());
    const courseSnapshots = await Promise.all(coursePromises);
    const allCourses = courseSnapshots
        .filter(d => d.exists)
        .map(d => (Object.assign({ id: d.id }, d.data())));
    const prereqIds = uniq(allCourses.flatMap(c => c.prerequisitos || []));
    for (const id of prereqIds)
        cursosSet.add(id);
    const finalIds = Array.from(cursosSet);
    const now = admin.firestore.Timestamp.now();
    const existingEnrollmentsMap = new Map();
    const idChunks = [];
    for (let i = 0; i < finalIds.length; i += 30) {
        idChunks.push(finalIds.slice(i, i + 30));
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
    const getVenceAt = (aprobadoAt, vigenciaDias) => {
        if (!aprobadoAt || !vigenciaDias)
            return undefined;
        const ms = aprobadoAt.toMillis() + (vigenciaDias * 24 * 60 * 60 * 1000);
        return admin.firestore.Timestamp.fromMillis(ms);
    };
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
            if (est === 'aprobado' && venceAt && now.toMillis() > venceAt.toMillis()) {
                batch.update(ex.ref, { estado: 'vencido', venceAt, updatedAt: now });
                updated.push(cid);
            }
        }
    }
    await batch.commit();
    await userDoc.ref.set({ siteIdActual: siteId }, { merge: true });
    return { ok: true, assigned, updated };
});
exports.markAttendance = (0, https_1.onCall)({ region: 'us-central1', cors: true }, async (req) => {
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
                    public: true,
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
exports.sendWelcomeEmail = (0, https_1.onCall)({ region: "us-central1", cors: true }, async (req) => {
    if (!req.data.email || !req.data.displayName) {
        throw new https_1.HttpsError('invalid-argument', 'El email y el nombre son requeridos.');
    }
    const { email, displayName, companyName } = req.data;
    try {
        await admin.firestore().collection('mail').add({
            to: [email],
            message: {
                subject: '¡Bienvenido a la Plataforma de Gestión IPS!',
                html: `<h1>¡Bienvenido a bordo, ${displayName}!</h1><p>Tu cuenta para la empresa <strong>${companyName}</strong> ha sido creada exitosamente. Ahora tienes acceso a nuestras herramientas de gestión de proyectos.</p><p>Inicia sesión y explora todo lo que puedes hacer.</p>`,
            },
        });
        return { success: true };
    }
    catch (error) {
        console.error('Error creating welcome email doc:', error);
        throw new https_1.HttpsError('internal', `No se pudo programar el envío del correo de bienvenida: ${error.message}`);
    }
});
exports.createSite = (0, https_1.onCall)({ region: "us-central1", cors: true }, async (req) => {
    var _a, _b, _c, _d;
    try {
        if (!((_a = req.auth) === null || _a === void 0 ? void 0 : _a.uid)) {
            throw new https_1.HttpsError("unauthenticated", "El usuario no está autenticado.");
        }
        const userDocSnap = await admin.firestore().collection('users').doc(req.auth.uid).get();
        if (!userDocSnap.exists || !((_c = (_b = userDocSnap.data()) === null || _b === void 0 ? void 0 : _b.orgIds) === null || _c === void 0 ? void 0 : _c[0])) {
            throw new https_1.HttpsError("failed-precondition", "El usuario no tiene una organización asignada.");
        }
        const orgId = userDocSnap.data().orgIds[0];
        const { name, description, clientName, clientEmail, address, city, amount, status, solicitaAnticipo, anticipoPorcentaje, latitude, longitude, tipo } = (_d = req.data) !== null && _d !== void 0 ? _d : {};
        if (!isNonEmptyString(name) || !["obra", "planta", "faena"].includes(tipo)) {
            throw new https_1.HttpsError("invalid-argument", "El nombre y el tipo de sitio son obligatorios.");
        }
        const payload = stripUndefined({
            orgId,
            name: name.trim(),
            description: (description || '').trim(),
            clientName: (clientName || '').trim(),
            clientEmail: (clientEmail || '').trim(),
            address: (address || "").trim(),
            city: (city || "").trim(),
            amount: Number(amount) || 0,
            status: status || "En Estudio",
            solicitaAnticipo: !!solicitaAnticipo,
            anticipoPorcentaje: Number(anticipoPorcentaje) || 0,
            latitude, longitude, tipo,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            createdBy: req.auth.uid,
        });
        const ref = await admin.firestore().collection("obras").add(payload);
        return { id: ref.id };
    }
    catch (e) {
        console.error("Error en createSite:", { message: e === null || e === void 0 ? void 0 : e.message, code: e === null || e === void 0 ? void 0 : e.code });
        if (e instanceof https_1.HttpsError)
            throw e;
        throw new https_1.HttpsError("unknown", "Ocurrió un error inesperado al crear el sitio.");
    }
});
exports.uploadFile = (0, https_1.onCall)({ region: "us-central1", cors: true }, async (req) => {
    var _a;
    try {
        console.log("uploadFile data recibido:", JSON.stringify(req.data).substring(0, 200) + "...");
        const { siteId, fileBase64, fileName, contentType, description, photoDate, } = req.data || {};
        if (!siteId ||
            !fileBase64 ||
            typeof fileBase64 !== "string" ||
            !fileName ||
            !contentType) {
            console.error("Datos inválidos:", {
                siteId,
                fileBase64Len: fileBase64 === null || fileBase64 === void 0 ? void 0 : fileBase64.length,
                fileName,
                contentType,
            });
            throw new https_1.HttpsError("invalid-argument", "Faltan siteId, fileBase64, fileName o contentType");
        }
        const base64Clean = fileBase64.includes(",")
            ? fileBase64.split(",")[1]
            : fileBase64;
        const buffer = Buffer.from(base64Clean, "base64");
        const bucket = admin.storage().bucket();
        const path = `projectPhotos/${siteId}/${Date.now()}-${fileName}`;
        const file = bucket.file(path);
        await file.save(buffer, {
            contentType,
            resumable: false,
        });
        await file.makePublic();
        const url = file.publicUrl();
        let photoDateValue;
        if (photoDate) {
            const d = new Date(photoDate);
            if (isNaN(d.getTime())) {
                console.warn("photoDate inválida, se usará serverTimestamp:", photoDate);
                photoDateValue = admin.firestore.FieldValue.serverTimestamp();
            }
            else {
                photoDateValue = admin.firestore.Timestamp.fromDate(d);
            }
        }
        else {
            photoDateValue = admin.firestore.FieldValue.serverTimestamp();
        }
        await admin.firestore().collection("projectPhotos").add({
            siteId,
            fileUrl: url,
            storagePath: path,
            fileName,
            description: description || "",
            photoDate: photoDateValue,
            createdBy: ((_a = req.auth) === null || _a === void 0 ? void 0 : _a.uid) || null,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        console.log("Foto subida OK:", { path, url });
        return { success: true, url, path };
    }
    catch (err) {
        console.error("Error en uploadFile:", {
            message: err === null || err === void 0 ? void 0 : err.message,
            stack: err === null || err === void 0 ? void 0 : err.stack,
            code: err === null || err === void 0 ? void 0 : err.code,
        });
        if (err instanceof https_1.HttpsError) {
            throw err;
        }
        throw new https_1.HttpsError("internal", (err === null || err === void 0 ? void 0 : err.message) || "Error interno en uploadFile");
    }
});
exports.deletePhoto = (0, https_1.onCall)({ region: "us-central1", cors: true }, async (req) => {
    var _a;
    if (!((_a = req.auth) === null || _a === void 0 ? void 0 : _a.uid)) {
        throw new https_1.HttpsError("unauthenticated", "El usuario no está autenticado.");
    }
    const { photoId } = req.data;
    if (!photoId || typeof photoId !== 'string') {
        throw new https_1.HttpsError("invalid-argument", "Se requiere el ID de la foto (photoId).");
    }
    const photoRef = db.collection("projectPhotos").doc(photoId);
    try {
        const photoDoc = await photoRef.get();
        if (!photoDoc.exists) {
            throw new https_1.HttpsError("not-found", "El registro de la foto no existe en la base de datos.");
        }
        const { storagePath } = photoDoc.data();
        if (storagePath) {
            try {
                await storage.bucket().file(storagePath).delete();
            }
            catch (storageError) {
                if (storageError.code !== 404) { // 404 means Not Found
                    console.error(`Error al eliminar el archivo de Storage (${storagePath}), pero se procederá a eliminar el registro de Firestore.`, storageError);
                }
            }
        }
        await photoRef.delete();
        return { success: true, message: "Foto eliminada correctamente." };
    }
    catch (error) {
        console.error("Error eliminando la foto:", error);
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        throw new https_1.HttpsError("internal", "Ocurrió un error inesperado al eliminar la foto.");
    }
});
// --- Scheduled Functions (V2) ---
exports.planDailyTalks = (0, scheduler_1.onSchedule)({
    schedule: '0 6 * * *',
    timeZone: 'America/Santiago',
    region: 'us-central1'
}, async () => {
    var _a, _b, _c;
    const sites = await db.collection('obras').get();
    const today = new Date();
    const iso = today.toISOString().slice(0, 10);
    for (const s of sites.docs) {
        const site = s.data();
        const orgId = site.orgId;
        const peligros = (_a = site.peligrosCriticos) !== null && _a !== void 0 ? _a : [];
        const snaps = await Promise.all([
            db.collection('talkTemplates').where('orgId', '==', orgId).where('activo', '==', true).get(),
            db.collection('talkTemplates').where('orgId', '==', 'global').where('activo', '==', true).get()
        ]);
        const templates = [...snaps[0].docs, ...snaps[1].docs]
            .map(d => (Object.assign({ id: d.id }, d.data())))
            .filter(t => !t.peligro || peligros.includes(t.peligro));
        if (!templates.length) {
            const glob = await db.collection('talkTemplates').where('orgId', '==', 'global').where('activo', '==', true).get();
            if (!glob.empty)
                templates.push(Object.assign({ id: glob.docs[0].id }, glob.docs[0].data()));
        }
        if (!templates.length)
            continue;
        const idx = pickDeterministicIndex(templates.length, `${s.id}-${iso}`);
        const chosen = templates[idx];
        await db.collection('sessions').add({
            orgId,
            siteId: s.id,
            tipo: 'charla_diaria',
            fecha: firestore_1.Timestamp.fromDate(new Date(today.getFullYear(), today.getMonth(), today.getDate(), 8, 0, 0)),
            courseId: null,
            tema: chosen ? chosen.titulo : `Charla general ${iso}`,
            peligros: (chosen === null || chosen === void 0 ? void 0 : chosen.peligro) ? [chosen.peligro] : ((_b = peligros.slice(0, 1)) !== null && _b !== void 0 ? _b : ['general']),
            plannedBy: 'system',
            tplId: (_c = chosen === null || chosen === void 0 ? void 0 : chosen.id) !== null && _c !== void 0 ? _c : null
        });
    }
});
exports.recertCheck = (0, scheduler_1.onSchedule)({
    schedule: "every day 03:30",
    region: "us-central1"
}, async () => {
    const now = admin.firestore.Timestamp.now();
    const snap = await db.collection('enrollments')
        .where('estado', '==', 'aprobado')
        .where('venceAt', '<=', now)
        .get();
    if (snap.empty) {
        return; // No work to do
    }
    const batch = db.batch();
    snap.docs.forEach(doc => {
        batch.update(doc.ref, { estado: 'vencido', updatedAt: now });
    });
    await batch.commit();
});
//# sourceMappingURL=index.js.map