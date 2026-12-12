import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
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
  writeBatch,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const BACKUP_SCHEMA_VERSION = 1;
const FIRESTORE_BATCH_LIMIT = 400;

export const COLLECTIONS = {
  users: "users",
  characters: "characters",
  campaigns: "campanhas",
  sheets: "fichas",
  meta: "meta",
  backups: "backups",
};

export const DOC_IDS = {
  ship: "ship",
};

export const projectConfig = {
  apiKey: "AIzaSyBjOrfgeWyiaaCLWPXssczExdY2AGqljmM",
  authDomain: "one-piece-rpg-8dbd2.firebaseapp.com",
  projectId: "one-piece-rpg-8dbd2",
  storageBucket: "one-piece-rpg-8dbd2.firebasestorage.app",
  messagingSenderId: "867712919066",
  appId: "1:867712919066:web:cb90c2a4d4c6f5688913a3",
  measurementId: "G-1LE6V3EQTF",
};

export function validateFirebaseConfig(config = projectConfig) {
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
      return "O cadastro ainda não está configurado no Firebase. No projeto one-piece-rpg-8dbd2, abra Authentication → Método de login e ative E-mail/senha.";
    case "auth/operation-not-allowed":
      return "Este método de acesso está desativado. Ative E-mail/senha em Firebase → Authentication → Método de login.";
    case "auth/invalid-email":
      return "Digite um e-mail válido.";
    case "auth/missing-password":
      return "Digite sua senha.";
    case "auth/weak-password":
      return "A senha deve ter pelo menos 6 caracteres.";
    case "auth/email-already-in-use":
      return "Já existe uma conta com este e-mail. Use Entrar.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Não foi possível entrar. Confira seu e-mail e sua senha.";
    case "auth/unauthorized-domain":
      return "Este endereço não está autorizado. Adicione o domínio em Firebase → Authentication → Configurações → Domínios autorizados.";
    case "auth/network-request-failed":
      return "Não foi possível conectar ao Firebase. Confira sua conexão e tente novamente.";
    case "auth/too-many-requests":
      return "Muitas tentativas de acesso. Aguarde um pouco e tente novamente.";
    case "auth/popup-closed-by-user":
      return "O acesso com Google foi cancelado. Tente novamente quando quiser.";
    default:
      return "Não foi possível acessar sua conta. Código: " + (error?.code || "erro desconhecido") + ".";
  }
}

export function firebaseSyncErrorMessage(error) {
  const code = error?.code || "";
  const detail = error?.message || "";
  if (code === "not-found" || /database \(default\) does not exist/i.test(detail)) {
    return "O banco de dados ainda não foi criado. No console do Firebase, abra Firestore Database → Criar banco de dados.";
  }
  if (code.startsWith("auth/")) return firebaseAuthErrorMessage(error);
  switch (code) {
    case "cloud/timeout":
      return "A nuvem não respondeu. Verifique se o Firestore Database foi criado e tente salvar novamente.";
    case "permission-denied":
      return "O banco recusou o salvamento. Verifique as Regras (Rules) do Firestore no Console do Firebase.";
    case "unauthenticated":
      return "Entre na sua conta novamente antes de salvar na nuvem.";
    case "unavailable":
      return "A nuvem está indisponível no momento. Confira sua conexão e tente novamente.";
    default:
      return "Não foi possível sincronizar: " + (detail || "tente novamente.");
  }
}

export function createSubscriptionManager() {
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

export const createSubscriptions = createSubscriptionManager;

function withTimeout(promise, timeoutMs = 10000) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error("Tempo limite excedido ao comunicar com o Firestore.");
      err.code = "cloud/timeout";
      reject(err);
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
}

export function getFirestoreInstance(config = projectConfig) {
  validateFirebaseConfig(config);
  const app = getApps().length ? getApp() : initializeApp(config);
  return getFirestore(app);
}

export const getFirebaseDb = getFirestoreInstance;

export function campaignDocRef(db, campaignId) {
  return doc(db, COLLECTIONS.campaigns, campaignId);
}

export function campaignSheetsColRef(db, campaignId) {
  return collection(db, COLLECTIONS.campaigns, campaignId, COLLECTIONS.sheets);
}

export function campaignMemberSheetRef(db, campaignId, memberUid) {
  return doc(db, COLLECTIONS.campaigns, campaignId, COLLECTIONS.sheets, memberUid);
}

export function shipDocRef(db, campaignId) {
  return doc(db, COLLECTIONS.campaigns, campaignId, COLLECTIONS.meta, DOC_IDS.ship);
}

export function userCharactersColRef(db, uid) {
  return collection(db, COLLECTIONS.users, uid, COLLECTIONS.characters);
}

export function userCharacterDocRef(db, uid, characterId) {
  return doc(db, COLLECTIONS.users, uid, COLLECTIONS.characters, characterId);
}

export function backupsColRef(db, campaignId) {
  return collection(db, COLLECTIONS.campaigns, campaignId, COLLECTIONS.backups);
}

export function backupDocRef(db, campaignId, snapshotId) {
  return doc(db, COLLECTIONS.campaigns, campaignId, COLLECTIONS.backups, snapshotId);
}

// --- Fichas de Personagem (Usuário + Campanha) ---
export async function listUserCharacters({ db = getFirestoreInstance(), uid }) {
  try {
    if (!uid) throw new Error("Informe uid para listar as fichas do usuário.");
    const snap = await withTimeout(getDocs(userCharactersColRef(db, uid)));
    return snap.docs.map((d) => ({ ...d.data(), id: d.data()?.id || d.id, _docId: d.id }));
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export async function deleteUserCharacter({ db = getFirestoreInstance(), uid, characterDocId }) {
  try {
    if (!uid || !characterDocId) throw new Error("Informe uid e characterDocId para excluir a ficha.");
    await withTimeout(deleteDoc(userCharacterDocRef(db, uid, characterDocId)));
    return { ok: true, id: characterDocId };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export async function loadCampaignMemberSheet({ db = getFirestoreInstance(), campaignId, memberUid }) {
  try {
    if (!campaignId || !memberUid) return null;
    const snap = await withTimeout(getDoc(campaignMemberSheetRef(db, campaignId, memberUid)));
    if (!snap.exists()) return null;
    return { ...snap.data(), playerId: snap.id };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export async function saveCharacterSheet({
  db = getFirestoreInstance(),
  charData,
  actorUid,
  actorEmail = "",
  targetUid = actorUid,
  campaignCode = "",
  syncToCampaign = true,
}) {
  try {
    if (!targetUid) throw new Error("Usuário não autenticado para salvar a ficha.");
    if (!charData?.id) throw new Error("Ficha sem id.");

    const now = Date.now();
    const payload = {
      ...charData,
      id: charData.id,
      campaignCode: campaignCode || charData.campaignCode || "",
      playerId: targetUid,
      ownerUid: targetUid,
      ownerEmail: targetUid === actorUid ? (actorEmail || charData.ownerEmail || "") : (charData.ownerEmail || ""),
      updatedBy: actorUid || null,
      updatedAt: now,
      syncedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userCharacterDocRef(db, targetUid, charData.id), payload, { merge: true });

    if (syncToCampaign && payload.campaignCode) {
      batch.set(campaignMemberSheetRef(db, payload.campaignCode, targetUid), payload, { merge: true });
    }

    await withTimeout(batch.commit());
    return { ok: true, id: charData.id, campaignCode: payload.campaignCode };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export async function updateSheetVitals({
  db = getFirestoreInstance(),
  campaignId,
  memberUid,
  characterId,
  currentHp,
  currentPd,
  actorUid,
}) {
  try {
    const now = Date.now();
    const patch = { currentHp, currentPd, updatedAt: now, ...(actorUid ? { updatedBy: actorUid } : {}) };
    const batch = writeBatch(db);
    let hasWrites = false;

    if (campaignId && memberUid && memberUid !== "local") {
      batch.set(campaignMemberSheetRef(db, campaignId, memberUid), patch, { merge: true });
      hasWrites = true;
    }
    if (memberUid && memberUid !== "local" && characterId) {
      batch.set(userCharacterDocRef(db, memberUid, characterId), patch, { merge: true });
      hasWrites = true;
    }

    if (hasWrites) {
      await withTimeout(batch.commit());
    }
    return { ok: true };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export async function removeSheetFromCampaign({ db = getFirestoreInstance(), campaignId, memberUid }) {
  try {
    if (!campaignId || !memberUid) throw new Error("Informe campaignId e memberUid.");
    await withTimeout(deleteDoc(campaignMemberSheetRef(db, campaignId, memberUid)));
    return { ok: true };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export function watchCampaignRoster({ db = getFirestoreInstance(), campaignId, onChange, onError }) {
  if (!campaignId) throw new Error("Informe campaignId para monitorar as fichas da campanha.");
  return onSnapshot(
    campaignSheetsColRef(db, campaignId),
    (snap) => {
      const items = [];
      snap.forEach((d) => items.push({ ...d.data(), playerId: d.id }));
      onChange?.(items);
    },
    (error) => {
      onError?.(new Error(firebaseSyncErrorMessage(error)));
    }
  );
}

export async function listCampaignRosterOnce({ db = getFirestoreInstance(), campaignId }) {
  try {
    if (!campaignId) throw new Error("Informe campaignId.");
    const snap = await withTimeout(getDocs(campaignSheetsColRef(db, campaignId)));
    const items = [];
    snap.forEach((d) => items.push({ ...d.data(), playerId: d.id }));
    return items;
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

// --- Navio Compartilhado (campanhas/{campaignId}/meta/ship) ---
export async function loadSharedShip({ db = getFirestoreInstance(), campaignId }) {
  try {
    if (!campaignId) return null;
    const snap = await withTimeout(getDoc(shipDocRef(db, campaignId)));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export async function saveSharedShip({ db = getFirestoreInstance(), campaignId, shipData, actorUid }) {
  try {
    if (!campaignId) throw new Error("Informe campaignId para salvar o navio.");
    await withTimeout(
      setDoc(
        shipDocRef(db, campaignId),
        {
          ...shipData,
          updatedBy: actorUid || null,
          updatedAt: Date.now(),
          syncedAt: serverTimestamp(),
        },
        { merge: true }
      )
    );
    return { ok: true };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export function watchSharedShip({ db = getFirestoreInstance(), campaignId, onChange, onError }) {
  if (!campaignId) throw new Error("Informe campaignId para monitorar o navio.");
  return onSnapshot(
    shipDocRef(db, campaignId),
    (snap) => {
      onChange?.(snap.exists() ? { id: snap.id, ...snap.data() } : null);
    },
    (error) => {
      onError?.(new Error(firebaseSyncErrorMessage(error)));
    }
  );
}

export async function patchDocumentFields({ db = getFirestoreInstance(), pathSegments, fields, actorUid }) {
  try {
    if (!Array.isArray(pathSegments) || pathSegments.length < 2) {
      throw new Error("Caminho do documento inválido.");
    }
    const ref = doc(db, ...pathSegments);
    await withTimeout(
      updateDoc(ref, {
        ...fields,
        ...(actorUid ? { updatedBy: actorUid } : {}),
        updatedAt: Date.now(),
        syncedAt: serverTimestamp(),
      })
    );
    return { ok: true };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

// --- Backup Local (JSON) e Snapshots na Nuvem ---
export async function exportCampaignBackup({
  db = getFirestoreInstance(),
  campaignId,
  includeSnapshots = false,
}) {
  try {
    if (!campaignId) throw new Error("Informe campaignId para exportar o backup.");

    const [campaignSnap, sheetsSnap, shipSnap] = await Promise.all([
      withTimeout(getDoc(campaignDocRef(db, campaignId))),
      withTimeout(getDocs(campaignSheetsColRef(db, campaignId))),
      withTimeout(getDoc(shipDocRef(db, campaignId))),
    ]);

    const backupBundle = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      projectId: db.app.options.projectId,
      campaignId,
      exportedAt: new Date().toISOString(),
      campaign: campaignSnap.exists() ? { id: campaignSnap.id, ...campaignSnap.data() } : null,
      ship: shipSnap.exists() ? { id: shipSnap.id, ...shipSnap.data() } : null,
      sheets: sheetsSnap.docs.map((d) => ({ ...d.data(), playerId: d.id })),
    };

    if (includeSnapshots) {
      const snaps = await withTimeout(getDocs(backupsColRef(db, campaignId)));
      backupBundle.snapshots = snaps.docs.map((d) => ({ id: d.id, ...d.data() }));
    }

    return backupBundle;
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export function downloadBackupJson(backupPayload, filePrefix = "backup-one-piece-rpg") {
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const fileName = `${filePrefix}-${timestamp}.json`;
  const content = JSON.stringify(backupPayload, null, 2);
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return fileName;
}

export async function readBackupFile(file) {
  if (!file) throw new Error("Selecione um arquivo de backup (.json).");
  if (!file.name.toLowerCase().endsWith(".json")) {
    throw new Error("O arquivo precisa ter extensão .json.");
  }

  const rawText = await file.text();
  let parsedData;
  try {
    parsedData = JSON.parse(rawText);
  } catch {
    throw new Error("Arquivo JSON inválido ou corrompido.");
  }

  const isCampaignBackup =
    Array.isArray(parsedData?.sheets) && ("campaign" in parsedData || "campaignId" in parsedData || "ship" in parsedData);
  const isSingleCharacter =
    parsedData &&
    typeof parsedData === "object" &&
    !Array.isArray(parsedData) &&
    Boolean(parsedData.id || parsedData.name || parsedData.attrs);

  if (!isCampaignBackup && !isSingleCharacter) {
    throw new Error("Estrutura de backup não reconhecida para este sistema de RPG.");
  }

  return {
    backupType: isCampaignBackup ? "campaign" : "character",
    payload: parsedData,
  };
}

export async function createBackupSnapshot({
  db = getFirestoreInstance(),
  campaignId,
  label = "Snapshot manual",
  actorUid,
}) {
  try {
    if (!campaignId) throw new Error("Informe campaignId para criar o snapshot.");

    const bundle = await exportCampaignBackup({ db, campaignId, includeSnapshots: false });
    const snapshotId = `${Date.now()}`;

    await withTimeout(
      setDoc(backupDocRef(db, campaignId, snapshotId), {
        label,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        createdBy: actorUid || null,
        createdAt: serverTimestamp(),
        campaign: bundle.campaign,
        ship: bundle.ship,
        sheets: bundle.sheets,
        sheetsCount: bundle.sheets.length,
      })
    );

    return { ok: true, snapshotId, sheetsCount: bundle.sheets.length };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export async function listBackupSnapshots({ db = getFirestoreInstance(), campaignId }) {
  try {
    if (!campaignId) throw new Error("Informe campaignId para listar os snapshots.");
    const snap = await withTimeout(getDocs(backupsColRef(db, campaignId)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => Number(b.id) - Number(a.id));
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}

export async function restoreCampaignBackup({
  db = getFirestoreInstance(),
  campaignId,
  backupPayload,
  actorUid,
  deleteMissingSheets = false,
}) {
  try {
    if (!campaignId) throw new Error("Informe campaignId para restaurar.");
    if (!backupPayload || !Array.isArray(backupPayload.sheets)) {
      throw new Error("Dados de backup inválidos para restauração.");
    }

    const now = Date.now();
    const operations = [];

    if (backupPayload.campaign) {
      const { id: _ignoredCampaignId, ...campaignFields } = backupPayload.campaign;
      operations.push((batch) => {
        batch.set(
          campaignDocRef(db, campaignId),
          {
            ...campaignFields,
            restoredAt: now,
            restoredBy: actorUid || null,
            updatedAt: now,
            syncedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });
    }

    if (backupPayload.ship) {
      const { id: _ignoredShipId, ...shipFields } = backupPayload.ship;
      operations.push((batch) => {
        batch.set(
          shipDocRef(db, campaignId),
          {
            ...shipFields,
            restoredAt: now,
            restoredBy: actorUid || null,
            updatedAt: now,
            syncedAt: serverTimestamp(),
          },
          { merge: true }
        );
      });
    }

    const restoredMemberIds = new Set();

    for (const sheet of backupPayload.sheets) {
      const memberUid = sheet.playerId || sheet.ownerUid || sheet.id;
      if (!memberUid) continue;
      restoredMemberIds.add(memberUid);

      const { playerId: _ignoredPlayerId, ...sheetFields } = sheet;
      const sheetPayload = {
        ...sheetFields,
        campaignCode: campaignId,
        playerId: memberUid,
        ownerUid: sheetFields.ownerUid || memberUid,
        restoredAt: now,
        restoredBy: actorUid || null,
        updatedAt: now,
        syncedAt: serverTimestamp(),
      };

      operations.push((batch) => {
        batch.set(campaignMemberSheetRef(db, campaignId, memberUid), sheetPayload, { merge: true });
      });

      const charId = sheetFields.id;
      if (charId && memberUid !== "local") {
        operations.push((batch) => {
          batch.set(userCharacterDocRef(db, memberUid, charId), sheetPayload, { merge: true });
        });
      }
    }

    if (deleteMissingSheets) {
      const existingSnap = await withTimeout(getDocs(campaignSheetsColRef(db, campaignId)));
      for (const existingDoc of existingSnap.docs) {
        if (!restoredMemberIds.has(existingDoc.id)) {
          operations.push((batch) => {
            batch.delete(existingDoc.ref);
          });
        }
      }
    }

    for (let i = 0; i < operations.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = writeBatch(db);
      const chunk = operations.slice(i, i + FIRESTORE_BATCH_LIMIT);
      for (const applyOp of chunk) applyOp(batch);
      await withTimeout(batch.commit());
    }

    return { ok: true, restoredCount: restoredMemberIds.size };
  } catch (error) {
    throw new Error(firebaseSyncErrorMessage(error));
  }
}
