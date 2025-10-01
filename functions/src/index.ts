import {onRequest} from "firebase-functions/v2/https";
import * as admin from "firebase-admin";
import * as cors from "cors";

const corsHandler = cors({origin: true});

admin.initializeApp();
const storage = admin.storage();

export const uploadFile = onRequest((req, res) => {
  corsHandler(req, res, async () => {
    // Authentication is not available on onRequest in the same way as onCall
    // For simplicity, we'll proceed. For production, you'd implement token verification.

    const {fileBuffer, fileName, contentType} = req.body;
    if (!fileBuffer || !fileName || !contentType) {
      res.status(400).send({error: "Invalid file data provided."});
      return;
    }

    try {
      const bucket = storage.bucket("constructo-ips.appspot.com");
      const file = bucket.file(`legalDocuments/${Date.now()}_${fileName}`);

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

      res.status(200).send({fileUrl: url, fileName: fileName});
    } catch (error) {
      console.error("Error uploading file:", error);
      res.status(500).send({error: "File upload failed."});
    }
  });
});

export const uploadProjectPhoto = onRequest((req, res) => {
  corsHandler(req, res, async () => {
    const {fileBuffer, fileName, contentType, obraId} = req.body;
    if (!fileBuffer || !fileName || !contentType || !obraId) {
      res.status(400).send({error: "Invalid photo data provided."});
      return;
    }

    try {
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

      res.status(200).send({fileUrl: url, fileName: fileName});
    } catch (error) {
      console.error("Error uploading project photo:", error);
      res.status(500).send({error: "Photo upload failed."});
    }
  });
});
