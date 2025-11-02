
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSite = exports.sendWelcomeEmail = exports.sendEmail = exports.markAttendance = exports.planDailyTalks = exports.getDailyTalk = exports.recertCheck = exports.assignCourses = exports.setUserOrgRole = void 0;
/**
 * @fileOverview Main Cloud Functions file.
 * This file exports all the Cloud Functions for the project.
 */
const admin = require("firebase-admin");
const https_1 = require("firebase-functions/v2/https");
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
exports.createSite = (0, https_1.onCall)({ region: "us-central1" }, async (req) => {
    var _a, _b;
    try {
        // 1. Validar autenticación
        if (!((_a = req.auth) === null || _a === void 0 ? void 0 : _a.token)) {
            throw new https_1.HttpsError("unauthenticated", "No autenticado. El usuario debe iniciar sesión.");
        }
        // 2. Obtener orgId desde claims
        const claims = req.auth.token;
        const orgId = ((_b = claims.orgs) === null || _b === void 0 ? void 0 : _b[0]) || "";
        if (!isNonEmptyString(orgId)) {
            throw new https_1.HttpsError("permission-denied", "Usuario sin organización activa en sus credenciales.");
        }
        // 3. Validar campos de entrada
        const { name, description, clientName, clientEmail, address, city, amount, status, solicitaAnticipo, anticipoPorcentaje, latitude, longitude, tipo } = (req.data || {});
        if (!isNonEmptyString(name)) {
            throw new https_1.HttpsError("invalid-argument", "El campo 'name' es obligatorio.");
        }
        if (!["obra", "planta", "faena"].includes(tipo)) {
            throw new https_1.HttpsError("invalid-argument", "El campo 'tipo' debe ser 'obra', 'planta' o 'faena'.");
        }
        // 4. Limpiar payload y guardar en Firestore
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
        const ref = await admin.firestore().collection("sites").add(payload);
        // 5. Devolver { id: ref.id }
        return { id: ref.id };
    }
    catch (e) {
        var _c, _d;
        // Log completo y manejo con HttpsError
        console.error("createSite> error:", {
            code: e === null || e === void 0 ? void 0 : e.code,
            message: e === null || e === void 0 ? void 0 : e.message,
            stack: e === null || e === void 0 ? void 0 : e.stack,
            details: e === null || e === void 0 ? void 0 : e.details,
            data: req === null || req === void 0 ? void 0 : req.data
        });
        if (e instanceof https_1.HttpsError) {
            throw e;
        }
        throw new https_1.HttpsError("internal", "Error interno al crear el sitio", (_c = e === null || e === void 0 ? void 0 : e.message) !== null && _c !== void 0 ? _c : (_d = e === null || e === void 0 ? void 0 : e.toString) === null || _d === void 0 ? void 0 : _d.call(e));
    }
});
//# sourceMappingURL=index.js.map
