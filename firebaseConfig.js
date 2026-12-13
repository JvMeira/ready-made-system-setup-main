// Configuração única. Estes identificadores Firebase são públicos; permissões ficam nas regras.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
export const FIRESTORE_DATABASE_ID = "oprpg";
export const projectConfig = {
  apiKey: "AIzaSyBjOrfgeWyiaaCLWPXssczExdY2AGqljmM",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  storageBucket: "one-piece-rpg-8dbd2.firebasestorage.app",
  messagingSenderId: "867712919066",
  appId: "1:867712919066:web:cb90c2a4d4c6f5688913a3",
  measurementId: "G-1LE6V3EQTF",
};

export const firebaseConfig = projectConfig;
export const app = getApps().length ? getApp() : initializeApp(projectConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);
// Compatibilidade com quem importava os serviços deste arquivo.
export { observarUsuario, entrarComEmail, cadastrarComEmail, sairDaConta,
  criarNovaCampanha, entrarNaCampanhaPorCodigo, listarMinhasCampanhas } from "./campanhaService.js";
