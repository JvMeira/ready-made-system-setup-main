import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "SUA_API_KEY_DO_CONSOLE",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  storageBucket: "one-piece-rpg-8dbd2.firebasestorage.app",
  messagingSenderId: "867712919066",
  appId: "SUA_APP_ID"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
