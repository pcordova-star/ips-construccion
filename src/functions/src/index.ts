
import { onCall } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";

if (admin.apps.length === 0) {
  admin.initializeApp();
}
const storage = admin.storage();

export const uploadProjectPhoto = onCall(async (request) => {
  if (!request.auth) {
    throw new Error("Authentication required.");
  }
  const { fileBuffer, fileName, contentType, obraId } = request.data;
  if (!fileBuffer || !fileName || !contentType || !obraId) {
    throw new Error("Invalid photo data provided.");
  }
  
  const bucket = storage.bucket("constructo-ips.appspot.com");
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
