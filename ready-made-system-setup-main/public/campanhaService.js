import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
  arrayUnion
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Substitua pelos dados reais do seu projeto no Firebase Console
const firebaseConfig = {
  apiKey: "AIzaSyBjOrfgeWyiaaCLWPXssczExdY2AGqljmM",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  messagingSenderId: "867712919066",
  appId: "1:867712919066:web:cb90c2a4d4c6f5688913a3"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export function observarUsuario(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function entrarComEmail(email, senha) {
  if (!email?.trim() || !senha) {
    throw new Error("Preencha e-mail e senha.");
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), senha);
  return cred.user;
}

export async function cadastrarComEmail(email, senha) {
  if (!email?.trim() || !senha || senha.length < 6) {
    throw new Error("Informe um e-mail válido e senha com pelo menos 6 caracteres.");
  }
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), senha);
  return cred.user;
}

export async function sairDaConta() {
  await signOut(auth);
}

function gerarCodigoConvite() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "OP-";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function criarNovaCampanha(nome, descricao = "") {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para criar uma campanha.");
  if (!nome?.trim()) throw new Error("Digite o nome da campanha.");

  const codigoConvite = gerarCodigoConvite();
  const campanhaId = `camp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const payload = {
    id: campanhaId,
    nome: nome.trim(),
    descricao: (descricao || "").trim(),
    codigoConvite,
    mestreId: user.uid,
    mestreEmail: user.email || "",
    membrosIds: [user.uid],
    criadaEm: serverTimestamp()
  };

  await setDoc(doc(db, "campanhas", campanhaId), payload);
  return { id: campanhaId, ...payload };
}

export async function entrarNaCampanhaPorCodigo(codigoDigitado) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para entrar em uma campanha.");
  const codigo = (codigoDigitado || "").trim().toUpperCase();
  if (!codigo) throw new Error("Digite o código de convite.");

  const q = query(collection(db, "campanhas"), where("codigoConvite", "==", codigo));
  const snap = await getDocs(q);

  if (snap.empty) {
    throw new Error("Nenhuma campanha encontrada com esse código.");
  }

  const campDoc = snap.docs[0];
  const data = campDoc.data();
  const campanhaId = campDoc.id;

  await setDoc(
    doc(db, "campanhas", campanhaId),
    { membrosIds: arrayUnion(user.uid) },
    { merge: true }
  );

  const papel = data.mestreId === user.uid ? "mestre" : "player";
  return {
    id: campanhaId,
    nome: data.nome,
    codigoConvite: data.codigoConvite,
    mestreId: data.mestreId,
    papel
  };
}

export async function listarMinhasCampanhas() {
  const user = auth.currentUser;
  if (!user) return { comoMestre: [], comoPlayer: [] };

  const qMestre = query(collection(db, "campanhas"), where("mestreId", "==", user.uid));
  const qMembro = query(collection(db, "campanhas"), where("membrosIds", "array-contains", user.uid));

  const [snapMestre, snapMembro] = await Promise.all([getDocs(qMestre), getDocs(qMembro)]);

  const comoMestre = [];
  snapMestre.forEach((d) => comoMestre.push({ id: d.id, ...d.data() }));

  const idsMestre = new Set(comoMestre.map((c) => c.id));
  const comoPlayer = [];
  snapMembro.forEach((d) => {
    if (!idsMestre.has(d.id)) {
      comoPlayer.push({ id: d.id, ...d.data() });
    }
  });

  return { comoMestre, comoPlayer };
}