import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// LIVE CONFIGURATION for COVAX Portal
const firebaseConfig = {
  apiKey: "AIzaSyCgmsZ-T7Ae8REULjuHgMfObNyfh3p-5cc",
  authDomain: "covax-portal-2026-svr.firebaseapp.com",
  projectId: "covax-portal-2026-svr",
  storageBucket: "covax-portal-2026-svr.firebasestorage.app",
  messagingSenderId: "456016872029",
  appId: "1:456016872029:web:00020351e27589506403b4"
};

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
