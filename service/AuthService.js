import React, { useContext, useState, useEffect } from "react";
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import { auth, db, googleProvider } from "../config/firebase";
import { useRouter } from "next/router";
import { useEditorialToast } from "../components/ui/ToastProvider";

const AuthService = React.createContext();

export function useAuth() {
  return useContext(AuthService);
}

function getSafeRedirect(router) {
  const next = router?.query?.next;
  if (typeof next === "string" && next.startsWith("/") && !next.startsWith("//")) {
    return next;
  }
  return "/";
}

function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const toast = useEditorialToast();
  const router = useRouter();

  async function signup(username, email, password) {
    if (!auth || !db) {
      throw new Error("Firebase is not configured.");
    }
    const results = await auth.createUserWithEmailAndPassword(email, password);
    if (username && results.user?.updateProfile) {
      await results.user.updateProfile({ displayName: username }).catch(() => {});
    }

    const userRef = db.collection("users").doc(results.user.uid);
    const doc = await userRef.get();

    if (!doc.exists) {
      await userRef.set({
        displayName: username,
        username: username,
        email: email,
        photoURL: results.user.photoURL || null,
        dailyPageGoal: 25,
        weeklyTargetDays: 5,
        goalType: "pages",
        role: "Reader",
        dateRegistered: new Date().toLocaleString(),
        AuthProvider: "password",
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    }

    toast({
      title: "Welcome to JawaShelf",
      description: "Your cloud library is ready across all your devices.",
      status: "success",
      icon: "owl",
      duration: 4000,
    });

    return results;
  }

  function login(email, password) {
    if (!auth) {
      return Promise.reject(new Error("Firebase is not configured."));
    }
    return auth.signInWithEmailAndPassword(email, password).then((results) => {
      toast({
        title: "Signed in",
        description: "Welcome back to your synced reading room.",
        status: "success",
        icon: "owl",
        duration: 3600,
      });
      return results;
    });
  }

  async function googleSignIn() {
    if (!auth || !db || !googleProvider) {
      toast({
        title: "Authentication unavailable",
        description: "Firebase is not configured for this environment.",
        status: "error",
        duration: 4200,
      });
      return;
    }

    try {
      const res = await auth.signInWithPopup(googleProvider);
      toast({
        title: "Signed in with Google",
        description: "Your cloud shelves are syncing now.",
        status: "success",
        icon: "owl",
        duration: 3600,
      });
      const user = res.user;
      const userRef = db.collection("users").doc(user.uid);
      const docs = await userRef.get();

      if (!docs.exists) {
        await userRef.set({
          displayName: user.displayName || "",
          email: user.email || "",
          photoURL: user.photoURL || null,
          username: user.displayName || "",
          dailyPageGoal: 25,
          weeklyTargetDays: 5,
          goalType: "pages",
          AuthProvider: "google",
          contactNumber: user.phoneNumber || null,
          role: "reader",
          dateRegistered: new Date().toLocaleString(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
      } else {
        await userRef.set(
          {
            displayName: user.displayName || docs.data()?.username || "",
            email: user.email || docs.data()?.email || "",
            photoURL: user.photoURL || null,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }

      router.replace(getSafeRedirect(router));
    } catch (e) {
      toast({
        title: "Sign in failed",
        description: e?.message || "Could not sign in with Google.",
        status: "error",
        duration: 4500,
      });
    }
  }

  function logout() {
    if (!auth) {
      return Promise.resolve();
    }
    return auth.signOut().then(() => {
      toast({
        title: "Signed out",
        description: "Sign back in anytime to access your synced library.",
        status: "info",
        duration: 3000,
      });
    });
  }

  function changePassword(email) {
    if (!auth) {
      return Promise.reject(new Error("Firebase is not configured."));
    }
    return auth.sendPasswordResetEmail(email).then(() => {
      toast({
        title: "Reset email sent",
        description: "Check your inbox for password reset instructions.",
        status: "success",
        duration: 4500,
      });
    });
  }

  useEffect(() => {
    if (!auth) {
      setCurrentUser(null);
      setLoading(false);
      return;
    }

    const unsubscribe = auth.onAuthStateChanged((user) => {
      setCurrentUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    authLoading: loading,
    signup,
    login,
    logout,
    changePassword,
    googleSignIn,
  };

  return (
    <AuthService.Provider value={value}>{children}</AuthService.Provider>
  );
}

export default AuthProvider;
