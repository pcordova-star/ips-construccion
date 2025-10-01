
import { onCall } from "firebase-functions/v2/https";
import * as admin from "firebase-admin";

if (admin.apps.length === 0) {
  admin.initializeApp();
}

// NOTE: uploadFile and uploadProjectPhoto have been deprecated in favor of client-side uploads
// to Firebase Storage. The client-side approach is more robust, provides better user feedback (progress bars),
// and avoids complex CORS and permission issues with Cloud Functions.
// The code is left here as a reference but is no longer used by the application.

// Example of a callable function if needed in the future.
export const exampleFunction = onCall(async (request) => {
  // Authentication and data validation
  if (!request.auth) {
    throw new Error("Authentication required.");
  }
  const data = request.data;
  // ... function logic here
  return { success: true, message: "Example function executed." };
});
