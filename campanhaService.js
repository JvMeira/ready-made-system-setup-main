<<<<<<< HEAD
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
  getDoc,
  updateDoc,
  writeBatch,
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
// ID do banco no Firestore (Console > Firestore Database > seletor de banco, no topo).
// Seu Playground mostrava "oprpg". Se os dados estiverem no banco padrão, use "(default)".
const FIRESTORE_DATABASE_ID = "oprpg";
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);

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

// ---------------------------------------------------------------------
// Sorteio seguro (crypto em vez de Math.random).
// Os alfabetos têm 16 ou 32 símbolos, que dividem 256, então não há viés.
// ---------------------------------------------------------------------
const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 símbolos
const ALFABETO_HEX = "0123456789abcdef"; // 16 símbolos

function sortear(tamanho, alfabeto) {
  const bytes = new Uint8Array(tamanho);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += alfabeto[b % alfabeto.length];
  return out;
}

function gerarCodigoConvite() {
  return "OP-" + sortear(8, ALFABETO_CODIGO);
}

// ID difícil de adivinhar: ele também funciona como "prova" de que
// a pessoa recebeu o convite (só quem abre o convite descobre o ID).
function gerarIdCampanha() {
  return "camp_" + sortear(24, ALFABETO_HEX);
}

const MAX_TENTATIVAS_CODIGO = 5;

export async function criarNovaCampanha(nome, descricao = "") {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para criar uma campanha.");
  if (!nome?.trim()) throw new Error("Digite o nome da campanha.");

  const campanhaId = gerarIdCampanha();
  let ultimoErro = null;

  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_CODIGO; tentativa++) {
    const codigoConvite = gerarCodigoConvite();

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

    // Campanha + convite em uma gravação só: se o código já existir,
    // as duas falham juntas e tentamos outro código.
    const batch = writeBatch(db);
    batch.set(doc(db, "campanhas", campanhaId), payload);
    batch.set(doc(db, "convites", codigoConvite), { campId: campanhaId, mestreId: user.uid });

    try {
      await batch.commit();
      return { id: campanhaId, ...payload };
    } catch (err) {
      ultimoErro = err;
      // Código repetido aparece como permission-denied. Outros erros não adianta repetir.
      if (err?.code !== "permission-denied") throw err;
    }
  }
  throw ultimoErro || new Error("Não foi possível criar a campanha. Tente novamente.");
}

export async function entrarNaCampanhaPorCodigo(codigoDigitado) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para entrar em uma campanha.");
  const codigo = (codigoDigitado || "").trim().toUpperCase();
  if (!codigo) throw new Error("Digite o código de convite.");

  // 1) Abre o convite (só funciona com o código exato)
  const conviteSnap = await getDoc(doc(db, "convites", codigo));
  if (!conviteSnap.exists()) {
    throw new Error("Nenhuma campanha encontrada com esse código.");
  }
  const campanhaId = conviteSnap.data().campId;

  // 2) Entra na campanha (as regras só deixam adicionar o próprio uid)
  try {
    await updateDoc(doc(db, "campanhas", campanhaId), { membrosIds: arrayUnion(user.uid) });
  } catch (err) {
    if (err?.code === "permission-denied" || err?.code === "not-found") {
      throw new Error("Esse convite não está mais disponível.");
    }
    throw err;
  }

  // 3) Agora que é membro, já pode ler os dados da campanha
  const campSnap = await getDoc(doc(db, "campanhas", campanhaId));
  const data = campSnap.data();

  const papel = data.mestreId === user.uid ? "mestre" : "player";
  return {
    id: campanhaId,
    nome: data.nome,
    codigoConvite: data.codigoConvite,
    mestreId: data.mestreId,
    papel
  };
}

// Para campanhas criadas antes das novas regras (sem documento em /convites)
// e também para trocar um código que vazou. Só o Mestre consegue.
export async function publicarConvite(campanhaId) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado.");

  const campRef = doc(db, "campanhas", campanhaId);
  const campSnap = await getDoc(campRef);
  if (!campSnap.exists() || campSnap.data().mestreId !== user.uid) {
    throw new Error("Só o Mestre da campanha pode gerar um novo convite.");
  }

  const codigoAntigo = campSnap.data().codigoConvite;
  const conviteAntigoExiste = codigoAntigo
    ? (await getDoc(doc(db, "convites", codigoAntigo))).exists()
    : false;

  let ultimoErro = null;
  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_CODIGO; tentativa++) {
    const codigoConvite = gerarCodigoConvite();

    const batch = writeBatch(db);
    batch.update(campRef, { codigoConvite });
    batch.set(doc(db, "convites", codigoConvite), { campId: campanhaId, mestreId: user.uid });
    if (conviteAntigoExiste) batch.delete(doc(db, "convites", codigoAntigo));

    try {
      await batch.commit();
      return codigoConvite;
    } catch (err) {
      ultimoErro = err;
      if (err?.code !== "permission-denied") throw err;
    }
  }
  throw ultimoErro || new Error("Não foi possível gerar o convite. Tente novamente.");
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
=======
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
  getDoc,
  updateDoc,
  writeBatch,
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
// ID do banco no Firestore (Console > Firestore Database > seletor de banco, no topo).
// Seu Playground mostrava "oprpg". Se os dados estiverem no banco padrão, use "(default)".
const FIRESTORE_DATABASE_ID = "oprpg";
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);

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

// ---------------------------------------------------------------------
// Sorteio seguro (crypto em vez de Math.random).
// Os alfabetos têm 16 ou 32 símbolos, que dividem 256, então não há viés.
// ---------------------------------------------------------------------
const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 símbolos
const ALFABETO_HEX = "0123456789abcdef"; // 16 símbolos

function sortear(tamanho, alfabeto) {
  const bytes = new Uint8Array(tamanho);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += alfabeto[b % alfabeto.length];
  return out;
}

function gerarCodigoConvite() {
  return "OP-" + sortear(8, ALFABETO_CODIGO);
}

// ID difícil de adivinhar: ele também funciona como "prova" de que
// a pessoa recebeu o convite (só quem abre o convite descobre o ID).
function gerarIdCampanha() {
  return "camp_" + sortear(24, ALFABETO_HEX);
}

const MAX_TENTATIVAS_CODIGO = 5;

export async function criarNovaCampanha(nome, descricao = "") {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para criar uma campanha.");
  if (!nome?.trim()) throw new Error("Digite o nome da campanha.");

  const campanhaId = gerarIdCampanha();
  let ultimoErro = null;

  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_CODIGO; tentativa++) {
    const codigoConvite = gerarCodigoConvite();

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

    // Campanha + convite em uma gravação só: se o código já existir,
    // as duas falham juntas e tentamos outro código.
    const batch = writeBatch(db);
    batch.set(doc(db, "campanhas", campanhaId), payload);
    batch.set(doc(db, "convites", codigoConvite), { campId: campanhaId, mestreId: user.uid });

    try {
      await batch.commit();
      return { id: campanhaId, ...payload };
    } catch (err) {
      ultimoErro = err;
      // Código repetido aparece como permission-denied. Outros erros não adianta repetir.
      if (err?.code !== "permission-denied") throw err;
    }
  }
  throw ultimoErro || new Error("Não foi possível criar a campanha. Tente novamente.");
}

export async function entrarNaCampanhaPorCodigo(codigoDigitado) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para entrar em uma campanha.");
  const codigo = (codigoDigitado || "").trim().toUpperCase();
  if (!codigo) throw new Error("Digite o código de convite.");

  // 1) Abre o convite (só funciona com o código exato)
  const conviteSnap = await getDoc(doc(db, "convites", codigo));
  if (!conviteSnap.exists()) {
    throw new Error("Nenhuma campanha encontrada com esse código.");
  }
  const campanhaId = conviteSnap.data().campId;

  // 2) Entra na campanha (as regras só deixam adicionar o próprio uid)
  try {
    await updateDoc(doc(db, "campanhas", campanhaId), { membrosIds: arrayUnion(user.uid) });
  } catch (err) {
    if (err?.code === "permission-denied" || err?.code === "not-found") {
      throw new Error("Esse convite não está mais disponível.");
    }
    throw err;
  }

  // 3) Agora que é membro, já pode ler os dados da campanha
  const campSnap = await getDoc(doc(db, "campanhas", campanhaId));
  const data = campSnap.data();

  const papel = data.mestreId === user.uid ? "mestre" : "player";
  return {
    id: campanhaId,
    nome: data.nome,
    codigoConvite: data.codigoConvite,
    mestreId: data.mestreId,
    papel
  };
}

// Para campanhas criadas antes das novas regras (sem documento em /convites)
// e também para trocar um código que vazou. Só o Mestre consegue.
export async function publicarConvite(campanhaId) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado.");

  const campRef = doc(db, "campanhas", campanhaId);
  const campSnap = await getDoc(campRef);
  if (!campSnap.exists() || campSnap.data().mestreId !== user.uid) {
    throw new Error("Só o Mestre da campanha pode gerar um novo convite.");
  }

  const codigoAntigo = campSnap.data().codigoConvite;
  const conviteAntigoExiste = codigoAntigo
    ? (await getDoc(doc(db, "convites", codigoAntigo))).exists()
    : false;

  let ultimoErro = null;
  for (let tentativa = 0; tentativa < MAX_TENTATIVAS_CODIGO; tentativa++) {
    const codigoConvite = gerarCodigoConvite();

    const batch = writeBatch(db);
    batch.update(campRef, { codigoConvite });
    batch.set(doc(db, "convites", codigoConvite), { campId: campanhaId, mestreId: user.uid });
    if (conviteAntigoExiste) batch.delete(doc(db, "convites", codigoAntigo));

    try {
      await batch.commit();
      return codigoConvite;
    } catch (err) {
      ultimoErro = err;
      if (err?.code !== "permission-denied") throw err;
    }
  }
  throw ultimoErro || new Error("Não foi possível gerar o convite. Tente novamente.");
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
>>>>>>> d4b5fccbade2a6091503864a8454b756830f3b9b
