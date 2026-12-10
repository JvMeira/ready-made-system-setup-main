import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { 
  getFirestore, collection, addDoc, updateDoc, doc, getDocs, 
  query, where, arrayUnion, serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { projectConfig, validateFirebaseConfig, firebaseSyncErrorMessage } from "./firebase-sync.js";

validateFirebaseConfig(projectConfig);
const app = getApps().length ? getApps()[0] : initializeApp(projectConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);

// Gera um código de convite amigável (ex: OP-7392)
function gerarCodigoConvite() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `OP-${num}`;
}

// 1. Criar uma nova campanha (usuário atual vira o Mestre)
export async function criarNovaCampanha(nomeCampanha, descricao = "") {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para criar uma campanha.");

  try {
    const codigoConvite = gerarCodigoConvite();
    const docRef = await addDoc(collection(db, "campanhas"), {
      nome: nomeCampanha.trim(),
      descricao: descricao.trim(),
      codigoConvite,
      mestreId: user.uid,
      mestreEmail: user.email || "Mestre",
      jogadoresIds: [], // Lista de UIDs dos players para consulta rápida
      jogadoresInfo: {}, // Mapa opcional: { [uid]: { nome, fichaId } }
      criadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp()
    });

    return { id: docRef.id, codigoConvite, papel: "mestre" };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

// 2. Entrar em uma campanha usando o Código de Convite (usuário atual vira Player)
export async function entrarNaCampanhaPorCodigo(codigo) {
  const user = auth.currentUser;
  if (!user) throw new Error("Você precisa estar logado para entrar em uma campanha.");

  try {
    const codigoFormatado = codigo.trim().toUpperCase();
    const q = query(collection(db, "campanhas"), where("codigoConvite", "==", codigoFormatado));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      throw new Error("Nenhuma campanha encontrada com este código.");
    }

    const campanhaDoc = snapshot.docs[0];
    const dados = campanhaDoc.data();

    if (dados.mestreId === user.uid) {
      return { id: campanhaDoc.id, papel: "mestre", jaEstava: true };
    }

    // Adiciona o UID do jogador ao array jogadoresIds
    await updateDoc(doc(db, "campanhas", campanhaDoc.id), {
      jogadoresIds: arrayUnion(user.uid),
      [`jogadoresInfo.${user.uid}`]: {
        email: user.email || "Pirata",
        entrouEm: new Date().toISOString()
      },
      atualizadoEm: serverTimestamp()
    });

    return { id: campanhaDoc.id, papel: "player" };
  } catch (error) {
    if (error.message.includes("Nenhuma campanha")) throw error;
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

// 3. Buscar campanhas separadas por papel (Mestre vs Player)
export async function listarMinhasCampanhas() {
  const user = auth.currentUser;
  if (!user) return { comoMestre: [], comoPlayer: [] };

  try {
    // Campanhas onde o usuário é o Mestre
    const qMestre = query(collection(db, "campanhas"), where("mestreId", "==", user.uid));
    const snapMestre = await getDocs(qMestre);
    const comoMestre = snapMestre.docs.map(d => ({ id: d.id, ...d.data() }));

    // Campanhas onde o usuário é Player
    const qPlayer = query(collection(db, "campanhas"), where("jogadoresIds", "array-contains", user.uid));
    const snapPlayer = await getDocs(qPlayer);
    const comoPlayer = snapPlayer.docs.map(d => ({ id: d.id, ...d.data() }));

    return { comoMestre, comoPlayer };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}