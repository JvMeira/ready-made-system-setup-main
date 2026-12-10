import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, getDoc, getDocs, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { projectConfig, validateFirebaseConfig, firebaseSyncErrorMessage } from "./firebase-sync.js";

// Inicializa o app e exporta o db e auth prontos para uso
validateFirebaseConfig(projectConfig);
const app = getApps().length ? getApps()[0] : initializeApp(projectConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);

// ... cole suas funções abaixo usando `db` e `auth` normalmente