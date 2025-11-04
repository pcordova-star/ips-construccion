
// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getFunctions, httpsCallable } from 'firebase/functions';
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  "projectId": "constructo-ips",
  "appId": "1:508831492295:web:772c7b36f34778877436e2",
  "storageBucket": "constructo-ips.appspot.com",
  "apiKey": "AIzaSyBuofnf3NOUjfyR8BWL80h9WTxjWsrXMvE",
  "authDomain": "constructo-ips.firebaseapp.com",
  "messagingSenderId": "508831492295"
};

// Initialize Firebase using a singleton pattern
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Get references to the services
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, 'us-central1');

export const deletePhoto = httpsCallable(functions, 'deletePhoto');
