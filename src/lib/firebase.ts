// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBuofnf3NOUjfyR8BWL80h9WTxjWsrXMvE",
  authDomain: "constructo-ips.firebaseapp.com",
  projectId: "constructo-ips",
  storageBucket: "constructo-ips.firebasestorage.app",
  messagingSenderId: "508831492295",
  appId: "1:508831492295:web:12483f77bd058f667436e2"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);
export const auth = getAuth(app);
