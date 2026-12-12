import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  arrayUnion,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBjOrfgeWyiaaCLWPXssczExdY2AGqljmM",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  storageBucket: "one-piece-rpg-8dbd2.firebasestorage.app",
  messagingSenderId: "867712919066",
  appId: "1:867712919066:web:cb90c2a4d4c6f5688913a3",
  measurementId: "G-1LE6V3EQTF"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

function gerarCodigoConvite() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "OP-";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function observarUsuario(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function entrarComEmail(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function cadastrarComEmail(email, password) {
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function sairDaConta() {
  return signOut(auth);
}

export async function criarNovaCampanha(nome, descricao = "") {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar autenticado.");

  const nomeLimpo = String(nome || "").trim();
  if (!nomeLimpo) throw new Error("Informe um nome para a campanha.");
  if (nomeLimpo.length > 60) throw new Error("O nome da campanha deve ter no máximo 60 caracteres.");

  const descLimpa = String(descricao || "").trim().slice(0, 500);
  const campRef = doc(collection(db, "campanhas"));
  const campId = campRef.id;

  let codigoConvite = "";
  let reservouConvite = false;

  for (let tentativa = 0; tentativa < 6; tentativa++) {
    codigoConvite = gerarCodigoConvite();
    const conviteRef = doc(db, "convites", codigoConvite);
    const conviteSnap = await getDoc(conviteRef);
    if (!conviteSnap.exists()) {
      await setDoc(campRef, {
        id: campId,
        nome: nomeLimpo,
        descricao: descLimpa,
        codigoConvite,
        mestreId: user.uid,
        mestreEmail: user.email || "",
        membrosIds: [user.uid],
        criadaEm: serverTimestamp()
      });

      await setDoc(conviteRef, {
        campId,
        mestreId: user.uid
      });

      reservouConvite = true;
      break;
    }
  }

  if (!reservouConvite) {
    throw new Error("Não foi possível gerar um código de convite único. Tente novamente.");
  }

  return { id: campId, nome: nomeLimpo, codigoConvite };
}

export async function entrarNaCampanhaPorCodigo(codigo) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar autenticado.");

  const codigoLimpo = String(codigo || "").trim().toUpperCase();
  if (!codigoLimpo) throw new Error("Informe o código da campanha.");

  const conviteSnap = await getDoc(doc(db, "convites", codigoLimpo));
  if (!conviteSnap.exists()) {
    throw new Error("Código de convite inválido ou inexistente.");
  }

  const { campId, mestreId } = conviteSnap.data();
  const campRef = doc(db, "campanhas", campId);
  const campSnap = await getDoc(campRef);
  if (!campSnap.exists()) {
    throw new Error("A campanha vinculada a este código não foi encontrada.");
  }

  const campData = campSnap.data();
  if (!Array.isArray(campData.membrosIds) || !campData.membrosIds.includes(user.uid)) {
    await updateDoc(campRef, {
      membrosIds: arrayUnion(user.uid)
    });
  }

  return {
    id: campId,
    nome: campData.nome || "Campanha",
    papel: mestreId === user.uid || campData.mestreId === user.uid ? "mestre" : "player"
  };
}

export async function listarMinhasCampanhas() {
  const user = auth.currentUser;
  if (!user) return { comoMestre: [], comoPlayer: [] };

  const campsCol = collection(db, "campanhas");
  const [mestreSnap, membroSnap] = await Promise.all([
    getDocs(query(campsCol, where("mestreId", "==", user.uid))),
    getDocs(query(campsCol, where("membrosIds", "array-contains", user.uid)))
  ]);

  const comoMestre = mestreSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const comoPlayer = membroSnap.docs
    .filter((d) => d.data().mestreId !== user.uid)
    .map((d) => ({ id: d.id, ...d.data() }));

  return { comoMestre, comoPlayer };
}

export async function excluirCampanha(campanhaId) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar autenticado.");

  const idLimpo = String(campanhaId || "").trim();
  if (!idLimpo) throw new Error("ID da campanha inválido.");

  const campRef = doc(db, "campanhas", idLimpo);
  const campSnap = await getDoc(campRef);
  if (!campSnap.exists()) {
    throw new Error("Campanha não encontrada.");
  }

  const campData = campSnap.data();
  if (campData.mestreId !== user.uid) {
    throw new Error("Apenas o Mestre da campanha pode excluí-la.");
  }

  if (campData.codigoConvite) {
    try {
      await deleteDoc(doc(db, "convites", String(campData.codigoConvite).trim().toUpperCase()));
    } catch (_) {}
  }

  for (const subCol of ["fichas", "meta", "backups"]) {
    try {
      const subSnap = await getDocs(collection(db, "campanhas", idLimpo, subCol));
      await Promise.all(subSnap.docs.map((item) => deleteDoc(item.ref)));
    } catch (_) {}
  }

  await deleteDoc(campRef);
}