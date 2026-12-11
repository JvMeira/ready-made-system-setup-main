import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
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
  query,
  where,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Substitua pelos dados do seu projeto no Console do Firebase caso ainda não estejam configurados
const firebaseConfig = {
  apiKey: "AIzaSyBjOrfgeWyiaaCLWPXssczExdY2AGqljmM",
  appId: "1:867712919066:web:cb90c2a4d4c6f5688913a3",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  storageBucket: "one-piece-rpg-8dbd2.appspot.com",
  messagingSenderId: "867712919066",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Se o seu banco no Firestore tiver ID nomeado (ex.: "onepiece-rpg"), passe getFirestore(app, "onepiece-rpg")
export const db = getFirestore(app);

function traduzirErroAuth(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/invalid-email":
      return "E-mail inválido.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "E-mail ou senha incorretos.";
    case "auth/email-already-in-use":
      return "Este e-mail já está cadastrado.";
    case "auth/weak-password":
      return "A senha deve ter pelo menos 6 caracteres.";
    case "auth/network-request-failed":
      return "Falha de rede. Verifique sua conexão e tente novamente.";
    case "auth/too-many-requests":
      return "Muitas tentativas seguidas. Aguarde um pouco e tente novamente.";
    default:
      return err?.message || "Erro ao autenticar.";
  }
}

export function observarUsuario(callback) {
  return onAuthStateChanged(auth, (user) => {
    try {
      callback(user || null);
    } catch (e) {
      console.error("Erro no callback de auth:", e);
    }
  });
}

export async function entrarComEmail(email, senha) {
  const cleanEmail = (email || "").trim();
  if (!cleanEmail || !senha) {
    throw new Error("Preencha e-mail e senha.");
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, senha);
    return cred.user;
  } catch (err) {
    throw new Error(traduzirErroAuth(err));
  }
}

export async function cadastrarComEmail(email, senha) {
  const cleanEmail = (email || "").trim();
  if (!cleanEmail || !senha) {
    throw new Error("Preencha e-mail e senha.");
  }
  if (senha.length < 6) {
    throw new Error("A senha deve ter pelo menos 6 caracteres.");
  }
  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, senha);
    const user = cred.user;
    await setDoc(
      doc(db, "users", user.uid),
      {
        uid: user.uid,
        email: user.email || cleanEmail,
        criadoEm: serverTimestamp()
      },
      { merge: true }
    );
    return user;
  } catch (err) {
    throw new Error(traduzirErroAuth(err));
  }
}

export async function sairDaConta() {
  await signOut(auth);
}

function gerarCodigoConvite() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `OP-${num}`;
}

export async function criarNovaCampanha(nome, descricao = "") {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para criar uma campanha.");

  const nomeLimpo = (nome || "").trim();
  if (!nomeLimpo) throw new Error("Informe um nome para a campanha.");

  const codigoConvite = gerarCodigoConvite();
  const campanhaId = `camp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const payload = {
    id: campanhaId,
    nome: nomeLimpo,
    descricao: (descricao || "").trim(),
    codigoConvite,
    mestreUid: user.uid,
    mestreEmail: user.email || "",
    membrosUids: [user.uid],
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp()
  };

  await setDoc(doc(db, "campanhas", campanhaId), payload);
  await setDoc(
    doc(db, "campanhas", campanhaId, "membros", user.uid),
    {
      uid: user.uid,
      email: user.email || "",
      papel: "mestre",
      entrouEm: serverTimestamp()
    },
    { merge: true }
  );

  return { id: campanhaId, nome: nomeLimpo, codigoConvite, papel: "mestre" };
}

export async function entrarNaCampanhaPorCodigo(codigo) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para entrar em uma campanha.");

  const codLimpo = (codigo || "").trim().toUpperCase();
  if (!codLimpo) throw new Error("Digite o código de convite da campanha.");

  // Busca por codigoConvite ou diretamente pelo ID da campanha se colarem o ID
  let campanhaDoc = null;
  const qCod = query(collection(db, "campanhas"), where("codigoConvite", "==", codLimpo));
  const snapCod = await getDocs(qCod);

  if (!snapCod.empty) {
    campanhaDoc = snapCod.docs[0];
  } else {
    const direta = await getDoc(doc(db, "campanhas", codigo.trim()));
    if (direta.exists()) {
      campanhaDoc = direta;
    }
  }

  if (!campanhaDoc) {
    throw new Error("Campanha não encontrada para esse código.");
  }

  const dados = campanhaDoc.data();
  const ehMestre = dados.mestreUid === user.uid;
  const papel = ehMestre ? "mestre" : "player";

  await setDoc(
    doc(db, "campanhas", campanhaDoc.id, "membros", user.uid),
    {
      uid: user.uid,
      email: user.email || "",
      papel,
      entrouEm: serverTimestamp()
    },
    { merge: true }
  );

  const membrosAtuais = Array.isArray(dados.membrosUids) ? dados.membrosUids : [];
  if (!membrosAtuais.includes(user.uid)) {
    await setDoc(
      doc(db, "campanhas", campanhaDoc.id),
      {
        membrosUids: [...membrosAtuais, user.uid],
        atualizadoEm: serverTimestamp()
      },
      { merge: true }
    );
  }

  return {
    id: campanhaDoc.id,
    nome: dados.nome || "Campanha",
    codigoConvite: dados.codigoConvite || codLimpo,
    papel
  };
}

export async function listarMinhasCampanhas() {
  const user = auth.currentUser;
  if (!user) return { comoMestre: [], comoPlayer: [] };

  const comoMestre = [];
  const comoPlayer = [];
  const vistas = new Set();

  // 1. Campanhas onde o usuário é o mestre
  const qMestre = query(collection(db, "campanhas"), where("mestreUid", "==", user.uid));
  const snapMestre = await getDocs(qMestre);
  snapMestre.forEach((d) => {
    vistas.add(d.id);
    comoMestre.push({ id: d.id, ...d.data() });
  });

  // 2. Campanhas onde o usuário está em membrosUids
  const qMembro = query(collection(db, "campanhas"), where("membrosUids", "array-contains", user.uid));
  const snapMembro = await getDocs(qMembro);
  snapMembro.forEach((d) => {
    if (vistas.has(d.id)) return;
    vistas.add(d.id);
    const data = d.data();
    if (data.mestreUid === user.uid) {
      comoMestre.push({ id: d.id, ...data });
    } else {
      comoPlayer.push({ id: d.id, ...data });
    }
  });

  return { comoMestre, comoPlayer };
}