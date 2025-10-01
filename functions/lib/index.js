"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadProjectPhoto = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const storage = admin.storage();
exports.uploadProjectPhoto = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new Error("Authentication required.");
    }
    const { fileBuffer, fileName, contentType, obraId } = request.data;
    if (!fileBuffer || !fileName || !contentType || !obraId) {
        throw new Error("Invalid photo data provided.");
    }
    const bucket = storage.bucket();
    const file = bucket.file(`projectPhotos/${obraId}/${Date.now()}_${fileName}`);
    const buffer = Buffer.from(fileBuffer, "base64");
    await file.save(buffer, {
        metadata: {
            contentType: contentType,
        },
    });
    const [url] = await file.getSignedUrl({
        action: "read",
        expires: "03-09-2491",
    });
    return { fileUrl: url, fileName: fileName };
});
//# sourceMappingURL=index.js.map
