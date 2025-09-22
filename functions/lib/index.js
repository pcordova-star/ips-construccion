"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadFile = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
admin.initializeApp();
const storage = admin.storage();
exports.uploadFile = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new Error("Authentication required.");
    }
    const { fileBuffer, fileName, contentType } = request.data;
    if (!fileBuffer || !fileName || !contentType) {
        throw new Error("Invalid file data provided.");
    }
    const bucket = storage.bucket("constructo-ips.appspot.com");
    const file = bucket.file(`legalDocuments/${Date.now()}_${fileName}`);
    // Decode the base64 string to a Buffer
    const buffer = Buffer.from(fileBuffer, "base64");
    await file.save(buffer, {
        metadata: {
            contentType: contentType,
        },
    });
    const [url] = await file.getSignedUrl({
        action: "read",
        expires: "03-09-2491", // Far future expiration date
    });
    return { fileUrl: url, fileName: fileName };
});
//# sourceMappingURL=index.js.map