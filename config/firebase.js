import firebase from "firebase/compat/app";

// Your web app's Firebase configuration
import "firebase/compat/auth";
import "firebase/compat/firestore";
import { getApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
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

// Initialize Firebase App Check strictly on the client when a reCAPTCHA v3 site key is configured
let appCheck = null;
const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY?.trim();

if (typeof window !== "undefined" && hasFirebaseConfig && recaptchaSiteKey) {
  if (process.env.NODE_ENV === "development") {
    const debugToken =
      process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN?.trim();
    if (debugToken !== "false") {
      self.FIREBASE_APPCHECK_DEBUG_TOKEN =
        debugToken && debugToken !== "true" ? debugToken : true;
    }
  }

  const globalScope = globalThis;
  if (globalScope.__bookifyAppCheck) {
    appCheck = globalScope.__bookifyAppCheck;
  } else {
    try {
      appCheck = initializeAppCheck(getApp(), {
        provider: new ReCaptchaV3Provider(recaptchaSiteKey),
        isTokenAutoRefreshEnabled: true,
      });
      globalScope.__bookifyAppCheck = appCheck;
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.warn("Firebase App Check initialization skipped:", error);
      }
    }
  }
}

// Initialize Firebase only when configuration is present (prevents build/SSR crashes without env vars)
const auth = hasFirebaseConfig ? firebase.auth() : null;
const db = hasFirebaseConfig ? firebase.firestore() : null;
const firestore = hasFirebaseConfig ? getFirestore() : null;

// Google sign-in provider
const googleProvider = hasFirebaseConfig
  ? new firebase.auth.GoogleAuthProvider()
  : null;

export { auth, db, firestore, googleProvider, appCheck };
