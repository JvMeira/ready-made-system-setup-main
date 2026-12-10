import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  doc,
  getDocs,
  query,
  where,
  arrayUnion,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  projectConfig,
  validateFirebaseConfig,
  firebaseAuthErrorMessage,
  firebaseSyncErrorMessage,
} from "./firebase-sync.js";

validateFirebaseConfig(projectConfig);
const app = getApps().length ? getApps()[0] : initializeApp(projectConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);

export function observarUsuario(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function entrarComEmail(email, senha) {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), senha);
    return cred.user;
  } catch (err) {
    throw new Error(firebaseAuthErrorMessage(err));
  }
}

export async function cadastrarComEmail(email, senha) {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), senha);
    return cred.user;
  } catch (err) {
    throw new Error(firebaseAuthErrorMessage(err));
  }
}

export async function sairDaConta() {
  try {
    await signOut(auth);
  } catch (err) {
    throw new Error(firebaseAuthErrorMessage(err));
  }
}

function gerarCodigoConvite() {
  const numero = Math.floor(1000 + Math.random() * 9000);
  return `OP-${numero}`;
}

export async function criarNovaCampanha(nome, descricao = "") {
  const user = auth.currentUser;
  if (!user) throw new Error("Faça login antes de criar uma campanha.");
  if (!nome || !nome.trim()) throw new Error("Digite um nome para a campanha.");

  try {
    const codigoConvite = gerarCodigoConvite();
    const ref = await addDoc(collection(db, "campanhas"), {
      nome: nome.trim(),
      descricao: descricao.trim(),
      codigoConvite,
      mestreId: user.uid,
      mestreEmail: user.email || "",
      jogadoresIds: [],
      criadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp(),
    });

    return { id: ref.id, codigoConvite, papel: "mestre" };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}

export async function entrarNaCampanhaPorCodigo(codigo) {
  const user = auth.currentUser;
  if (!user) throw new Error("Faça login antes de entrar em uma campanha.");

  const codigoLimpo = (codigo || "").trim().toUpperCase();
  if (!codigoLimpo) throw new Error("Digite o código da campanha.");

  try {
    const q = query(collection(db, "campanhas"), where("codigoConvite", "==", codigoLimpo));
    const snap = await getDocs(q);

    if (snap.empty) {
      throw new Error("Nenhuma campanha encontrada com esse código.");
    }

    const docSnap = snap.docs[0];
    const dados = docSnap.data();

    if (dados.mestreId === user.uid) {
      return { id: docSnap.id, nome: dados.nome, papel: "mestre" };
    }

    await updateDoc(doc(db, "campanhas", docSnap.id), {
      jogadoresIds: arrayUnion(user.uid),
      atualizadoEm: serverTimestamp(),
    });

    return { id: docSnap.id, nome: dados.nome, papel: "player" };
  } catch (err) {
    if (err.message.includes("Nenhuma campanha") || err.message.includes("Digite o código")) {
      throw err;
    }
    throw new Error(firebaseSyncErrorMessage(err));
  }
}

export async function listarMinhasCampanhas() {
  const user = auth.currentUser;
  if (!user) return { comoMestre: [], comoPlayer: [] };

  try {
    const qMestre = query(collection(db, "campanhas"), where("mestreId", "==", user.uid));
    const qPlayer = query(collection(db, "campanhas"), where("jogadoresIds", "array-contains", user.uid));

    const [snapMestre, snapPlayer] = await Promise.all([getDocs(qMestre), getDocs(qPlayer)]);

    return {
      comoMestre: snapMestre.docs.map((d) => ({ id: d.id, ...d.data() })),
      comoPlayer: snapPlayer.docs.map((d) => ({ id: d.id, ...d.data() })),
    };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}