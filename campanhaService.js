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

export const firebaseConfig = {
  apiKey: "AIzaSyBjOrfgeWyiaaCLWPXssczExdY2AGqljmM",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  storageBucket: "one-piece-rpg-8dbd2.firebasestorage.app",
  messagingSenderId: "867712919066",
  appId: "1:867712919066:web:cb90c2a4d4c6f5688913a3",
  measurementId: "G-1LE6V3EQTF"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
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

function traduzirErroAuth(err) {
  switch (err?.code || "") {
    case "auth/configuration-not-found":
      return "O cadastro ainda não está configurado no Firebase. Ative E-mail/senha em Authentication → Método de login.";
    case "auth/operation-not-allowed":
      return "Este método de acesso está desativado no Firebase Authentication.";
    case "auth/api-key-not-valid":
      return "Chave de API do Firebase inválida. Verifique o firebaseConfig.";
    case "auth/invalid-email":
      return "E-mail inválido.";
    case "auth/missing-password":
      return "Digite sua senha.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "E-mail ou senha incorretos.";
    case "auth/email-already-in-use":
      return "Este e-mail já está cadastrado.";
    case "auth/weak-password":
      return "A senha deve ter pelo menos 6 caracteres.";
    case "auth/unauthorized-domain":
      return "Este domínio não está autorizado em Firebase → Authentication → Domínios autorizados.";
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
    } catch (err) {
      console.error("Erro no observador de autenticação:", err);
    }
  });
}

export async function entrarComEmail(email, password) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail || !password) {
    throw new Error("Preencha o e-mail e a senha.");
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    return cred.user;
  } catch (err) {
    throw new Error(traduzirErroAuth(err));
  }
}

export async function cadastrarComEmail(email, password) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail || !password) {
    throw new Error("Preencha o e-mail e a senha.");
  }
  if (password.length < 6) {
    throw new Error("A senha deve ter pelo menos 6 caracteres.");
  }
  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    await setDoc(
      doc(db, "users", cred.user.uid),
      {
        uid: cred.user.uid,
        email: cred.user.email || cleanEmail,
        criadoEm: serverTimestamp()
      },
      { merge: true }
    );
    return cred.user;
  } catch (err) {
    throw new Error(traduzirErroAuth(err));
  }
}

export async function sairDaConta() {
  return signOut(auth);
}

export async function criarNovaCampanha(nome, descricao = "") {
  const user = auth.currentUser;
  if (!user) throw new Error("É necessário estar logado para criar uma campanha.");

  const nomeLimpo = String(nome || "").trim();
  if (!nomeLimpo) throw new Error("Informe um nome para a campanha.");
  if (nomeLimpo.length > 60) {
    throw new Error("O nome da campanha deve ter no máximo 60 caracteres.");
  }

  const descLimpa = String(descricao || "").trim().slice(0, 500);
  const campRef = doc(collection(db, "campanhas"));
  const campId = campRef.id;

  let codigoConvite = "";
  let reservouConvite = false;

  for (let tentativa = 0; tentativa < 8; tentativa++) {
    codigoConvite = gerarCodigoConvite();
    const conviteRef = doc(db, "convites", codigoConvite);
    const conviteSnap = await getDoc(conviteRef);

    if (!conviteSnap.exists()) {
      await setDoc(campRef, {
        id: campId,
        nome: nomeLimpo,
        descricao: descLimpa,
        codigoConvite,
        mestreUid: user.uid,
        mestreEmail: user.email || "",
        membrosUids: [user.uid],
        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp()
      });

      await setDoc(conviteRef, {
        campId,
        mestreUid: user.uid
      });

      await setDoc(
        doc(db, "campanhas", campId, "membros", user.uid),
        {
          uid: user.uid,
          email: user.email || "",
          papel: "mestre",
          entrouEm: serverTimestamp()
        },
        { merge: true }
      );

      reservouConvite = true;
      break;
    }
  }

  if (!reservouConvite) {
    throw new Error("Não foi possível gerar um código de convite único. Tente novamente.");
  }

  return { id: campId, nome: nomeLimpo, codigoConvite, papel: "mestre" };
}

export async function entrarNaCampanhaPorCodigo(codigo) {
  const user = auth.currentUser;
  if (!user) throw new Error("É necessário estar logado para entrar em uma campanha.");

  const codigoLimpo = String(codigo || "").trim().toUpperCase();
  if (!codigoLimpo) throw new Error("Informe o código da campanha.");

  let campId = "";
  let mestreUid = "";

  const conviteSnap = await getDoc(doc(db, "convites", codigoLimpo));
  if (conviteSnap.exists()) {
    campId = conviteSnap.data().campId;
    mestreUid = conviteSnap.data().mestreUid || "";
  } else {
    const qCamp = query(collection(db, "campanhas"), where("codigoConvite", "==", codigoLimpo));
    const snapCamp = await getDocs(qCamp);
    if (!snapCamp.empty) {
      campId = snapCamp.docs[0].id;
      mestreUid = snapCamp.docs[0].data().mestreUid || "";
    }
  }

  if (!campId) {
    throw new Error("Código de convite inválido ou inexistente.");
  }

  const campRef = doc(db, "campanhas", campId);
  const campSnap = await getDoc(campRef);
  if (!campSnap.exists()) {
    throw new Error("A campanha associada a este código não foi encontrada.");
  }

  const campData = campSnap.data();
  const membrosAtuais = Array.isArray(campData.membrosUids) ? campData.membrosUids : [];
  if (!membrosAtuais.includes(user.uid)) {
    await updateDoc(campRef, {
      membrosUids: arrayUnion(user.uid),
      atualizadoEm: serverTimestamp()
    });
  }

  const papel = (mestreUid || campData.mestreUid) === user.uid ? "mestre" : "player";
  await setDoc(
    doc(db, "campanhas", campId, "membros", user.uid),
    {
      uid: user.uid,
      email: user.email || "",
      papel,
      entrouEm: serverTimestamp()
    },
    { merge: true }
  );

  return {
    id: campId,
    nome: campData.nome || "Campanha",
    codigoConvite: campData.codigoConvite || codigoLimpo,
    papel
  };
}

export async function listarMinhasCampanhas() {
  const user = auth.currentUser;
  if (!user) return { comoMestre: [], comoPlayer: [] };

  const campsCol = collection(db, "campanhas");
  const [mestreSnap, membroSnap] = await Promise.all([
    getDocs(query(campsCol, where("mestreUid", "==", user.uid))),
    getDocs(query(campsCol, where("membrosUids", "array-contains", user.uid)))
  ]);

  const comoMestre = [];
  const comoPlayer = [];
  const vistas = new Set();

  mestreSnap.forEach((d) => {
    vistas.add(d.id);
    comoMestre.push({ id: d.id, ...d.data() });
  });

  membroSnap.forEach((d) => {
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

export async function excluirCampanha(campanhaId) {
  const user = auth.currentUser;
  if (!user) throw new Error("É necessário estar logado para excluir uma campanha.");

  const idLimpo = String(campanhaId || "").trim();
  if (!idLimpo) throw new Error("ID da campanha inválido.");

  const campRef = doc(db, "campanhas", idLimpo);
  const campSnap = await getDoc(campRef);
  if (!campSnap.exists()) {
    throw new Error("Campanha não encontrada.");
  }

  const campData = campSnap.data();
  if (campData.mestreUid !== user.uid) {
    throw new Error("Apenas o Mestre da campanha pode excluí-la.");
  }

  for (const subCol of ["fichas", "meta", "backups", "membros"]) {
    const subSnap = await getDocs(collection(db, "campanhas", idLimpo, subCol));
    await Promise.all(subSnap.docs.map((item) => deleteDoc(item.ref)));
  }

  if (campData.codigoConvite) {
    await deleteDoc(doc(db, "convites", String(campData.codigoConvite).trim().toUpperCase()));
  }

  await deleteDoc(campRef);
}