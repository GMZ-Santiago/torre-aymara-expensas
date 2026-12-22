import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, collection, query, where, getDocs, getDoc, doc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
const FBCFG = {
  apiKey: "AIzaSyD26xo3g7jONLQEBxOnxTyj0rt3sH0MiDw",
  authDomain: "torre-aymara-app.firebaseapp.com",
  projectId: "torre-aymara-app",
  storageBucket: "torre-aymara-app.firebasestorage.app",
  messagingSenderId: "702123606766",
  appId: "1:702123606766:web:5eda7a16b5308678f0e9ff"
};
const app = initializeApp(FBCFG);
import("https://www.gstatic.com/firebasejs/10.7.1/firebase-app-check.js").then(({ initializeAppCheck, ReCaptchaEnterpriseProvider }) => initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider("6LcLZjUuAAAAAHFa6-vkyg9o2bkD_EM1HJHG6lrF"), isTokenAutoRefreshEnabled: true })).catch((e) => console.warn("App Check no disponible:", e));
const db = getFirestore(app), auth = getAuth(app);
Object.assign(window, { initializeApp, getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged, createUserWithEmailAndPassword, sendPasswordResetEmail, getFirestore, collection, query, where, getDocs, getDoc, doc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, arrayUnion, arrayRemove, FBCFG, app, db, auth });
