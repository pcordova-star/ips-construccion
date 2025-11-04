"use strict";
'use server';
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSite = exports.uploadFile = exports.sendWelcomeEmail = exports.markAttendance = exports.planDailyTalks = exports.recertCheck = exports.assignCourses = void 0;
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
var courses_1 = require("./courses");
Object.defineProperty(exports, "assignCourses", { enumerable: true, get: function () { return courses_1.assignCourses; } });
var scheduler_1 = require("./scheduler");
Object.defineProperty(exports, "recertCheck", { enumerable: true, get: function () { return scheduler_1.recertCheck; } });
var dailyTalks_1 = require("./dailyTalks");
Object.defineProperty(exports, "planDailyTalks", { enumerable: true, get: function () { return dailyTalks_1.planDailyTalks; } });
var attendance_1 = require("./attendance");
Object.defineProperty(exports, "markAttendance", { enumerable: true, get: function () { return attendance_1.markAttendance; } });
var email_1 = require("./email");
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
exports.uploadFile = functions
    .region("us-central1")
    .https.onCall(async (data, context) => {
    var _a;
    try {
        console.log("uploadFile data recibido:", JSON.stringify(data).substring(0, 200) + "...");
        const { siteId, fileBase64, fileName, contentType, description, photoDate, } = data || {};
        // Validación básica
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
            throw new functions.https.HttpsError("invalid-argument", "Faltan siteId, fileBase64, fileName o contentType");
        }
        // ⚠️ Si viene con prefijo dataURL, lo limpiamos:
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
        // Manejo robusto de photoDate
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
            createdBy: ((_a = context.auth) === null || _a === void 0 ? void 0 : _a.uid) || null,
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
        if (err instanceof functions.https.HttpsError) {
            throw err;
        }
        throw new functions.https.HttpsError("internal", (err === null || err === void 0 ? void 0 : err.message) || "Error interno en uploadFile");
    }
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