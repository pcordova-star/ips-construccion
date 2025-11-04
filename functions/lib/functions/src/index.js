"use strict";
'use server';
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSite = exports.uploadFile = exports.sendWelcomeEmail = exports.sendEmail = exports.markAttendance = exports.planDailyTalks = exports.getDailyTalk = exports.recertCheck = exports.assignCourses = exports.setUserOrgRole = void 0;
/**
 * @fileOverview Main Cloud Functions file.
 * This file exports all the Cloud Functions for the project.
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const cors = require("cors");
const corsHandler = cors({ origin: true });
// Inicializa la app de admin solo si no ha sido inicializada antes.
if (!admin.apps.length) {
    admin.initializeApp();
}
// Export functions from their specific files
var claims_1 = require("./claims");
Object.defineProperty(exports, "setUserOrgRole", { enumerable: true, get: function () { return claims_1.setUserOrgRole; } });
var courses_1 = require("./courses");
Object.defineProperty(exports, "assignCourses", { enumerable: true, get: function () { return courses_1.assignCourses; } });
var scheduler_1 = require("./scheduler");
Object.defineProperty(exports, "recertCheck", { enumerable: true, get: function () { return scheduler_1.recertCheck; } });
var talks_1 = require("./talks");
Object.defineProperty(exports, "getDailyTalk", { enumerable: true, get: function () { return talks_1.getDailyTalk; } });
var dailyTalks_1 = require("./dailyTalks");
Object.defineProperty(exports, "planDailyTalks", { enumerable: true, get: function () { return dailyTalks_1.planDailyTalks; } });
var attendance_1 = require("./attendance");
Object.defineProperty(exports, "markAttendance", { enumerable: true, get: function () { return attendance_1.markAttendance; } });
var email_1 = require("./email");
Object.defineProperty(exports, "sendEmail", { enumerable: true, get: function () { return email_1.sendEmail; } });
Object.defineProperty(exports, "sendWelcomeEmail", { enumerable: true, get: function () { return email_1.sendWelcomeEmail; } });
// --- Funciones Helper ---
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
exports.uploadFile = functions.region("us-central1").https.onRequest((req, res) => {
    corsHandler(req, res, async () => {
        var _a;
        if (req.method !== 'POST') {
            res.status(405).send('Method Not Allowed');
            return;
        }
        // El token de autenticación vendrá en el header 'Authorization'
        const idToken = (_a = req.headers.authorization) === null || _a === void 0 ? void 0 : _a.split('Bearer ')[1];
        if (!idToken) {
            res.status(403).send('Unauthorized');
            return;
        }
        let decodedToken;
        try {
            decodedToken = await admin.auth().verifyIdToken(idToken);
        }
        catch (error) {
            res.status(403).send('Unauthorized: Invalid Token');
            return;
        }
        const { siteId, fileName, fileBase64, contentType, description, photoDate } = req.body.data || {};
        if (!siteId || !fileName || !fileBase64 || !contentType || !photoDate) {
            res.status(400).send({ error: 'Faltan datos: siteId, fileName, contentType, fileBase64 o photoDate.' });
            return;
        }
        try {
            const buffer = Buffer.from(fileBase64, "base64");
            const bucket = admin.storage().bucket();
            const filePath = `projectPhotos/${siteId}/${Date.now()}-${fileName}`;
            const file = bucket.file(filePath);
            await file.save(buffer, {
                resumable: false,
                metadata: { contentType },
            });
            await file.makePublic();
            const fileUrl = file.publicUrl();
            await admin.firestore().collection("projectPhotos").add({
                siteId,
                fileUrl,
                storagePath: filePath,
                fileName,
                description: description || "",
                photoDate: admin.firestore.Timestamp.fromDate(new Date(photoDate)),
                createdBy: decodedToken.uid,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            res.status(200).send({ data: { success: true, url: fileUrl } });
        }
        catch (error) {
            console.error("Error en uploadFile:", error);
            res.status(500).send({ error: 'Error interno del servidor.' });
        }
    });
});
exports.createSite = functions.region("us-central1").https.onCall(async (data, context) => {
    var _a;
    try {
        if (!((_a = context.auth) === null || _a === void 0 ? void 0 : _a.uid)) {
            throw new functions.https.HttpsError("unauthenticated", "El usuario no está autenticado. Por favor, inicia sesión de nuevo.");
        }
        const uid = context.auth.uid;
        const userDocSnap = await admin.firestore().collection('users').doc(uid).get();
        if (!userDocSnap.exists) {
            throw new functions.https.HttpsError("failed-precondition", "El registro del usuario no fue encontrado en la base de datos.");
        }
        const userData = userDocSnap.data();
        const orgIds = userData === null || userData === void 0 ? void 0 : userData.orgIds;
        if (!orgIds || orgIds.length === 0) {
            throw new functions.https.HttpsError("failed-precondition", "El usuario no tiene una organización activa asociada a su perfil.");
        }
        const orgId = orgIds[0]; // Usamos la primera organización por defecto.
        if (!isNonEmptyString(orgId)) {
            throw new functions.https.HttpsError("failed-precondition", "El ID de la organización no es válido.");
        }
        const { name, description, clientName, clientEmail, address, city, amount, status, solicitaAnticipo, anticipoPorcentaje, latitude, longitude, tipo } = data !== null && data !== void 0 ? data : {};
        if (!isNonEmptyString(name)) {
            throw new functions.https.HttpsError("invalid-argument", "El campo 'name' es obligatorio.");
        }
        if (!["obra", "planta", "faena"].includes(tipo)) {
            throw new functions.https.HttpsError("invalid-argument", "El campo 'tipo' debe ser 'obra', 'planta' o 'faena'.");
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
            latitude,
            longitude,
            tipo,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        const ref = await admin.firestore().collection("obras").add(payload);
        return { id: ref.id };
    }
    catch (e) {
        console.error("createSite> error REAL:", {
            name: e === null || e === void 0 ? void 0 : e.name,
            code: e === null || e === void 0 ? void 0 : e.code,
            message: e === null || e === void 0 ? void 0 : e.message,
            stack: e === null || e === void 0 ? void 0 : e.stack,
            details: e === null || e === void 0 ? void 0 : e.details,
            data: data,
        });
        if (e instanceof functions.https.HttpsError) {
            throw e;
        }
        throw new functions.https.HttpsError("unknown", "Ocurrió un error inesperado al crear el sitio. Revisa los logs de 'createSite' en Firebase para más detalles.");
    }
});
//# sourceMappingURL=index.js.map