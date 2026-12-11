import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore,
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export const projectConfig = {
  apiKey: "AIzaSyBjOrfgeWyiaaCLWPXssczExdY2AGqljmM",
  appId: "1:867712919066:web:cb90c2a4d4c6f5688913a3",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  storageBucket: "one-piece-rpg-8dbd2.appspot.com",
  messagingSenderId: "867712919066",
};

export function validateFirebaseConfig(config) {
  for (const key of ["apiKey", "appId", "projectId", "authDomain"]) {
    if (typeof config?.[key] !== "string" || !config[key].trim() || /_AQUI|^\.\.\.$/.test(config[key])) {
      throw new Error("Preencha apiKey, appId, projectId e authDomain com os valores do console Firebase.");
    }
  }
  return config;
}

export function firebaseAuthErrorMessage(error) {
  switch (error?.code) {
    case "auth/configuration-not-found":
      return "O cadastro ainda não está configurado no Firebase. No projeto one-piece-rpg-8dbd2, abra Authentication → Começar → Método de login e ative E-mail/senha.";
    case "auth/operation-not-allowed":
      return "Este método de acesso está desativado. Ative E-mail/senha ou Google em Firebase → Authentication → Método de login.";
    case "auth/invalid-email":
      return "Digite um e-mail válido.";
    case "auth/missing-password":
      return "Digite sua senha.";
    case "auth/weak-password":
      return "A senha não atende aos requisitos do Firebase. Use pelo menos 6 caracteres e confira a política de senhas do projeto.";
    case "auth/email-already-in-use":
      return "Já existe uma conta com este e-mail. Use Entrar.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Não foi possível entrar. Confira seu e-mail e sua senha.";
    case "auth/unauthorized-domain":
      return "Este endereço não está autorizado. Adicione o domínio do aplicativo em Firebase → Authentication → Configurações → Domínios autorizados.";
    case "auth/network-request-failed":
      return "Não foi possível conectar ao Firebase. Confira sua conexão e tente novamente.";
    case "auth/too-many-requests":
      return "Muitas tentativas de acesso. Aguarde um pouco e tente novamente.";
    case "auth/popup-closed-by-user":
      return "O acesso com Google foi cancelado. Tente novamente quando quiser.";
    default:
      return "Não foi possível acessar sua conta. Tente novamente. Código: " + (error?.code || "erro desconhecido") + ".";
  }
}

export function firebaseSyncErrorMessage(error) {
  const code = error?.code || "";
  const detail = error?.message || "";
  if (code === "not-found" || /database \(default\) does not exist/i.test(detail)) {
    return "O banco de dados ainda não foi criado. No console do Firebase, abra Firestore Database → Criar banco de dados e conclua a configuração.";
  }
  if (code.startsWith("auth/")) return firebaseAuthErrorMessage(error);
  switch (code) {
    case "cloud/timeout":
      return "A nuvem não respondeu. Verifique se o Firestore Database foi criado e tente salvar novamente.";
    case "permission-denied":
      return "O banco recusou o salvamento. As regras do Firestore precisam permitir que esta conta grave a própria ficha e a campanha.";
    case "unauthenticated":
      return "Entre na sua conta novamente antes de salvar na nuvem.";
    case "unavailable":
      return "A nuvem está indisponível no momento. Confira sua conexão e tente novamente.";
    default:
      return "Não foi possível sincronizar: " + (detail || "tente novamente.");
  }
}

export function createSubscriptions() {
  const listeners = new Map();
  return {
    stop(key) {
      listeners.get(key)?.();
      listeners.delete(key);
    },
    replace(key, subscribe) {
      this.stop(key);
      listeners.set(key, subscribe());
    },
    clear() {
      for (const unsubscribe of listeners.values()) unsubscribe();
      listeners.clear();
    },
  };
}

function withTimeout(promise, ms = 10000) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error("Tempo limite excedido ao comunicar com o Firestore.");
      err.code = "cloud/timeout";
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
}

export function getFirebaseDb(config = projectConfig) {
  validateFirebaseConfig(config);
  const app = getApps().length ? getApp() : initializeApp(config);
  return getFirestore(app);
}

/**
 * Salva ou atualiza a ficha de um personagem no Firestore.
 * Caminho padrão: campanhas/{campaignId}/fichas/{characterId}
 */
export async function saveCharacterSheet({ db = getFirebaseDb(), campaignId, characterId, data, userId }) {
  try {
    if (!campaignId || !characterId) throw new Error("Informe campaignId e characterId para salvar a ficha.");
    const ref = doc(db, "campanhas", campaignId, "fichas", characterId);
    const payload = {
      ...data,
      id: characterId,
      campaignId,
      ownerId: data?.ownerId || userId || null,
      updatedBy: userId || data?.updatedBy || null,
      updatedAt: serverTimestamp(),
    };
    await withTimeout(setDoc(ref, payload, { merge: true }));
    return { ok: true, id: characterId };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

/**
 * Busca uma ficha específica por ID dentro da campanha.
 */
export async function loadCharacterSheet({ db = getFirebaseDb(), campaignId, characterId }) {
  try {
    if (!campaignId || !characterId) throw new Error("Informe campaignId e characterId para carregar a ficha.");
    const ref = doc(db, "campanhas", campaignId, "fichas", characterId);
    const snap = await withTimeout(getDoc(ref));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

/**
 * Lista todas as fichas da campanha uma única vez.
 */
export async function listCampaignSheets({ db = getFirebaseDb(), campaignId }) {
  try {
    if (!campaignId) throw new Error("Informe campaignId para listar as fichas.");
    const colRef = collection(db, "campanhas", campaignId, "fichas");
    const snap = await withTimeout(getDocs(colRef));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

/**
 * Remove uma ficha da campanha.
 */
export async function deleteCharacterSheet({ db = getFirebaseDb(), campaignId, characterId }) {
  try {
    if (!campaignId || !characterId) throw new Error("Informe campaignId e characterId para excluir a ficha.");
    const ref = doc(db, "campanhas", campaignId, "fichas", characterId);
    await withTimeout(deleteDoc(ref));
    return { ok: true, id: characterId };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

/**
 * Salva ou atualiza dados gerais da campanha / bando / navio.
 * Caminho: campanhas/{campaignId}
 */
export async function saveCampaignState({ db = getFirebaseDb(), campaignId, data, userId }) {
  try {
    if (!campaignId) throw new Error("Informe campaignId para salvar a campanha.");
    const ref = doc(db, "campanhas", campaignId);
    await withTimeout(
      setDoc(
        ref,
        {
          ...data,
          updatedBy: userId || null,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
    return { ok: true, id: campaignId };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

/**
 * Atualiza parcialmente campos específicos (ex.: PV/PD atuais, status do navio ou notas do Mestre).
 */
export async function patchDocument({ db = getFirebaseDb(), pathSegments, fields, userId }) {
  try {
    if (!Array.isArray(pathSegments) || pathSegments.length < 2) {
      throw new Error("Caminho do documento inválido.");
    }
    const ref = doc(db, ...pathSegments);
    await withTimeout(
      updateDoc(ref, {
        ...fields,
        ...(userId ? { updatedBy: userId } : {}),
        updatedAt: serverTimestamp(),
      })
    );
    return { ok: true };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

/**
 * Escuta alterações em tempo real na coleção de fichas de uma campanha.
 * Retorna a função unsubscribe para ser usada com createSubscriptions().
 */
export function subscribeCampaignSheets({ db = getFirebaseDb(), campaignId, onData, onError }) {
  if (!campaignId) throw new Error("Informe campaignId para assinar as fichas.");
  const colRef = collection(db, "campanhas", campaignId, "fichas");
  return onSnapshot(
    colRef,
    (snap) => {
      const sheets = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData?.(sheets);
    },
    (error) => {
      onError?.(new Error(firebaseSyncErrorMessage(error)));
    }
  );
}

/**
 * Escuta alterações em tempo real de uma ficha específica.
 */
export function subscribeCharacterSheet({ db = getFirebaseDb(), campaignId, characterId, onData, onError }) {
  if (!campaignId || !characterId) throw new Error("Informe campaignId e characterId para assinar a ficha.");
  const ref = doc(db, "campanhas", campaignId, "fichas", characterId);
  return onSnapshot(
    ref,
    (snap) => {
      onData?.(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (error) => {
      onError?.(new Error(firebaseSyncErrorMessage(error)));
    }
  );
}

/**
 * Escuta alterações em tempo real do documento principal da campanha (bando, navio, estado global).
 */
export function subscribeCampaignState({ db = getFirebaseDb(), campaignId, onData, onError }) {
  if (!campaignId) throw new Error("Informe campaignId para assinar a campanha.");
  const ref = doc(db, "campanhas", campaignId);
  return onSnapshot(
    ref,
    (snap) => {
      onData?.(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (error) => {
      onError?.(new Error(firebaseSyncErrorMessage(error)));
    }
  );
}