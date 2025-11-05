
import { initializeApp, getApps, getApp, App } from 'firebase-admin/app';
import { serviceAccount } from './service-account'; // Necesitarás crear este archivo

let adminApp: App;

if (!getApps().length) {
    adminApp = initializeApp({
        credential: cert(serviceAccount),
    });
} else {
    adminApp = getApp();
}

export { adminApp };
