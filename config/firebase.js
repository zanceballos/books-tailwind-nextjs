import firebase from "firebase/compat/app";

// Your web app's Firebase configuration
import "firebase/compat/auth";
import "firebase/compat/firestore";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const hasFirebaseConfig = Boolean(firebaseConfig.apiKey);

if (hasFirebaseConfig && !firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

// Initialize Firebase only when configuration is present (prevents build/SSR crashes without env vars)
const auth = hasFirebaseConfig ? firebase.auth() : null;
const db = hasFirebaseConfig ? firebase.firestore() : null;
const firestore = hasFirebaseConfig ? getFirestore() : null;

// Google sign-in provider
const googleProvider = hasFirebaseConfig
  ? new firebase.auth.GoogleAuthProvider()
  : null;

export { auth, db, firestore, googleProvider };
