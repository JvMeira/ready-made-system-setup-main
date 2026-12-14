import { db as configuredDb, projectConfig, FIRESTORE_DATABASE_ID } from "./firebaseConfig.js";
export { projectConfig, FIRESTORE_DATABASE_ID } from "./firebaseConfig.js";
import { mergeSheetChanges, sameSheet } from "./sheet-state.js";
import {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  runTransaction,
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

export function validateFirebaseConfig(config = projectConfig) {
  for (const key of ["apiKey", "appId", "projectId", "authDomain"]) {
    if (typeof config?.[key] !== "string" || !config[key].trim() || /_AQUI|^\.\.\.$/.test(config[key])) {
      throw new Error("Preencha apiKey, appId, projectId e authDomain com os valores da consola Firebase.");
    }
  }
  return config;
}

export function firebaseAuthErrorMessage(error) {
  switch (error?.code) {
    case "auth/configuration-not-found":
      return "O registo ainda não está configurado no Firebase. No projeto one-piece-rpg-8dbd2, abra Authentication → Método de início de sessão e ative E-mail/senha.";
    case "auth/operation-not-allowed":
      return "Este método de acesso está desativado. Ative E-mail/senha em Firebase → Authentication → Método de início de sessão.";
    case "auth/invalid-email":
      return "Introduza um e-mail válido.";
    case "auth/missing-password":
      return "Introduza a sua palavra-passe.";
    case "auth/weak-password":
      return "A palavra-passe deve ter pelo menos 6 caracteres.";
    case "auth/email-already-in-use":
      return "Já existe uma conta com este e-mail. Utilize Entrar.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Não foi possível entrar. Verifique o seu e-mail e a sua palavra-passe.";
    case "auth/unauthorized-domain":
      return "Este endereço não está autorizado. Adicione o domínio em Firebase → Authentication → Definições → Domínios autorizados.";
    case "auth/network-request-failed":
      return "Não foi possível ligar ao Firebase. Verifique a sua ligação à internet e tente novamente.";
    case "auth/too-many-requests":
      return "Muitas tentativas de acesso. Aguarde um momento e tente novamente.";
    case "auth/popup-closed-by-user":
      return "O acesso com Google foi cancelado. Tente novamente quando quiser.";
    default:
      return "Não foi possível aceder à sua conta. Código: " + (error?.code || "erro desconhecido") + ".";
  }
}

export function firebaseSyncErrorMessage(error) {
  const code = error?.code || "";
  const detail = error?.message || "";
  if (code === "not-found" || /database \(default\) does not exist/i.test(detail)) {
    return "A base de dados ainda não foi criada. Na consola do Firebase, abra Firestore Database → Criar base de dados.";
  }
  if (code.startsWith("auth/")) return firebaseAuthErrorMessage(error);
  switch (code) {
    case "cloud/timeout":
      return "A nuvem não confirmou a operação. Ela ainda pode ser concluída; confira os dados antes de tentar novamente.";
    case "permission-denied":
      return "A base recusou a gravação. Verifique as Regras (Rules) do Firestore na consola do Firebase.";
    case "unauthenticated":
      return "Inicie sessão na sua conta novamente antes de guardar na nuvem.";
    case "unavailable":
      return "A nuvem está indisponível de momento. Verifique a sua ligação e tente novamente.";
    case "resource-exhausted":
      return "O limite gratuito do Firestore foi atingido. Aguarde a renovação da cota ou ative o faturamento; as alterações ainda não foram salvas.";
    default:
      return "Não foi possível sincronizar: " + (detail || "tente novamente.");
  }
}


function syncError(error) {
  if (!error?.code) return error instanceof Error ? error : new Error(String(error));
  const translated = new Error(firebaseSyncErrorMessage(error));
  translated.code = error.code;
  return translated;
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

export function getFirestoreInstance(config = projectConfig, databaseId = FIRESTORE_DATABASE_ID) {
  validateFirebaseConfig(config);
  if (config.projectId !== projectConfig.projectId || databaseId !== FIRESTORE_DATABASE_ID) {
    throw new Error("Altere o projeto e o banco somente em firebaseConfig.js.");
  }
  return configuredDb;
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

// --- Fichas de Personagem (Utilizador + Campanha) ---
export async function listUserCharacters({ db = getFirestoreInstance(), uid }) {
  try {
    if (!uid) throw new Error("Indique uid para listar as fichas do utilizador.");
    const snap = await withTimeout(getDocs(userCharactersColRef(db, uid)));
    return snap.docs.map((d) => ({ ...d.data(), id: d.data()?.id || d.id, _docId: d.id }));
  } catch (error) {
    throw syncError(error);
  }
}

export async function deleteUserCharacter({ db = getFirestoreInstance(), uid, characterDocId }) {
  try {
    if (!uid || !characterDocId) throw new Error("Indique uid e characterDocId para eliminar a ficha.");
    await withTimeout(deleteDoc(userCharacterDocRef(db, uid, characterDocId)));
    return { ok: true, id: characterDocId };
  } catch (error) {
    throw syncError(error);
  }
}

export async function loadCampaignMemberSheet({ db = getFirestoreInstance(), campaignId, memberUid }) {
  try {
    if (!campaignId || !memberUid) return null;
    const snap = await withTimeout(getDoc(campaignMemberSheetRef(db, campaignId, memberUid)));
    if (!snap.exists()) return null;
    return { ...snap.data(), playerId: snap.id };
  } catch (error) {
    throw syncError(error);
  }
}

export async function saveCharacterSheet({
  db = getFirestoreInstance(), charData, actorUid, actorEmail = "",
  targetUid = actorUid, campaignCode = "", syncToCampaign = true,
  baseline = null, activate = false,
}) {
  try {
    if (!actorUid || !targetUid) throw new Error("Entre na conta antes de salvar a ficha.");
    if (!charData?.id) throw new Error("Ficha sem id.");
    const camp = campaignCode || charData.campaignCode || "";
    if (syncToCampaign && !camp) throw new Error("Selecione uma campanha antes de salvar.");
    const captured = structuredClone(charData);
    const mutationId = crypto.randomUUID();
    const sheetRef = camp ? campaignMemberSheetRef(db, camp, targetUid) : null;
    const privateRef = userCharacterDocRef(db, targetUid, camp || captured.id);
    const libraryRef = actorUid === targetUid && camp
      ? userCharacterDocRef(db, targetUid, `${camp}__${captured.id}`) : null;
    const payload = await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(syncToCampaign ? sheetRef : privateRef);
      // O jogador pode conferir as próprias cópias. O Mestre não lê a biblioteca privada.
      const mirrorSnapshot = syncToCampaign && actorUid === targetUid
        ? await transaction.get(privateRef) : null;
      const librarySnapshot = syncToCampaign && libraryRef
        ? await transaction.get(libraryRef) : null;
      const latest = snapshot.exists() ? snapshot.data() : {};
      if (syncToCampaign && !snapshot.exists() && baseline && !activate) {
        throw new Error("A ficha ativa foi removida da campanha. Crie uma nova ficha ou ative outra antes de salvar.");
      }
      if (latest.id && latest.id !== captured.id && !activate) {
        throw new Error("A ficha ativa mudou. Reabra a ficha antes de salvar; suas alterações não foram enviadas.");
      }
      if (activate && actorUid !== targetUid) throw new Error("Só o jogador pode trocar sua ficha ativa.");
      const merged = baseline && !activate ? mergeSheetChanges(latest, baseline, captured) : captured;
      if (snapshot.exists() && sameSheet(merged, latest)) {
        // A ficha ativa não precisa de outra revisão. Só restaura cópias ausentes ou antigas.
        if (mirrorSnapshot && (!mirrorSnapshot.exists() || !sameSheet(mirrorSnapshot.data(), latest))) {
          transaction.set(privateRef, latest);
        }
        if (librarySnapshot && (!librarySnapshot.exists() || !sameSheet(librarySnapshot.data(), latest))) {
          transaction.set(libraryRef, latest);
        }
        return latest;
      }
      const data = {
        ...merged, id: captured.id, campaignCode: camp, playerId: targetUid, ownerUid: targetUid,
        ownerEmail: actorUid === targetUid ? actorEmail : (latest.ownerEmail || captured.ownerEmail || ""),
        updatedBy: actorUid, updatedAt: Date.now(), revision: (Number(latest.revision) || 0) + 1,
        mutationId, syncedAt: serverTimestamp(),
      };
      if (syncToCampaign) transaction.set(sheetRef, data);
      transaction.set(privateRef, data);
      if (libraryRef) transaction.set(libraryRef, data);
      return data;
    });
    return { ok: true, id: captured.id, campaignCode: camp, payload };
  } catch (error) { throw syncError(error); }
}

// Exclui a ficha ativa e seus espelhos sem apagar a biblioteca privada pelo Mestre.
// A checagem do id evita excluir uma ficha nova ativada enquanto o painel estava aberto.
export async function deleteCharacterSheet({
  db = getFirestoreInstance(), campaignId, memberUid, characterId, actorUid,
}) {
  try {
    if (!campaignId || !memberUid || !characterId || !actorUid) {
      throw new Error("Indique campanha, jogador e ficha antes de excluir.");
    }
    const sheetRef = campaignMemberSheetRef(db, campaignId, memberUid);
    const mirrorRef = userCharacterDocRef(db, memberUid, campaignId);
    const libraryRef = userCharacterDocRef(db, memberUid, `${campaignId}__${characterId}`);
    await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(sheetRef);
      if (snapshot.exists() && snapshot.data().id !== characterId) {
        throw new Error("O jogador trocou de ficha. Atualize o painel antes de excluir.");
      }
      transaction.delete(sheetRef);
      transaction.delete(mirrorRef);
      if (actorUid === memberUid) transaction.delete(libraryRef);
    });
    return { ok: true, id: characterId };
  } catch (error) { throw syncError(error); }
}

export async function updateSheetVitals({
  db = getFirestoreInstance(), campaignId, memberUid, characterId,
  currentHp, currentPd, actorUid, deltaHp, deltaPd, maxHp, maxPd,
}) {
  try {
    if (!campaignId || !memberUid || !actorUid) throw new Error("Selecione uma campanha e entre na conta.");
    const ref = campaignMemberSheetRef(db, campaignId, memberUid);
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new Error("Ficha não encontrada. Atualize o painel.");
      const latest = snap.data();
      if (characterId && latest.id !== characterId) throw new Error("O jogador trocou de ficha. Atualize o painel.");
      const hp = deltaHp === undefined ? currentHp : Math.max(0, Math.min(maxHp, (latest.currentHp ?? maxHp) + deltaHp));
      const pd = deltaPd === undefined ? currentPd : Math.max(0, Math.min(maxPd, (latest.currentPd ?? maxPd) + deltaPd));
      if (!Number.isFinite(hp) || !Number.isFinite(pd)) throw new Error("PV e PD inválidos.");
      if (hp === latest.currentHp && pd === latest.currentPd) return latest;
      const data = { ...latest, currentHp: hp, currentPd: pd, updatedBy: actorUid,
        updatedAt: Date.now(), revision: (Number(latest.revision) || 0) + 1,
        mutationId: crypto.randomUUID(), syncedAt: serverTimestamp() };
      transaction.set(ref, data);
      transaction.set(userCharacterDocRef(db, memberUid, campaignId), data);
      if (memberUid === actorUid) transaction.set(userCharacterDocRef(db, memberUid, `${campaignId}__${data.id}`), data);
    });
    return { ok: true };
  } catch (error) { throw syncError(error); }
}

export async function removeSheetFromCampaign({ db = getFirestoreInstance(), campaignId, memberUid }) {
  try {
    if (!campaignId || !memberUid) throw new Error("Indique campaignId e memberUid.");
    await withTimeout(deleteDoc(campaignMemberSheetRef(db, campaignId, memberUid)));
    return { ok: true };
  } catch (error) {
    throw syncError(error);
  }
}

export function watchCampaignRoster({ db = getFirestoreInstance(), campaignId, onChange, onError }) {
  if (!campaignId) throw new Error("Indique campaignId para monitorizar as fichas da campanha.");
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
    if (!campaignId) throw new Error("Indique campaignId.");
    const snap = await withTimeout(getDocs(campaignSheetsColRef(db, campaignId)));
    const items = [];
    snap.forEach((d) => items.push({ ...d.data(), playerId: d.id }));
    return items;
  } catch (error) {
    throw syncError(error);
  }
}

// --- Navio Partilhado (campanhas/{campaignId}/meta/ship) ---
export async function loadSharedShip({ db = getFirestoreInstance(), campaignId }) {
  try {
    if (!campaignId) return null;
    const snap = await withTimeout(getDoc(shipDocRef(db, campaignId)));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch (error) {
    throw syncError(error);
  }
}

export async function saveSharedShip({ db = getFirestoreInstance(), campaignId, shipData, actorUid }) {
  try {
    if (!campaignId) throw new Error("Indique campaignId para guardar o navio.");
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
    throw syncError(error);
  }
}

export function watchSharedShip({ db = getFirestoreInstance(), campaignId, onChange, onError }) {
  if (!campaignId) throw new Error("Indique campaignId para monitorizar o navio.");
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
    throw syncError(error);
  }
}

// --- Cópia de Segurança Local (JSON) e Snapshots na Nuvem ---
export async function exportCampaignBackup({
  db = getFirestoreInstance(),
  campaignId,
  includeSnapshots = false,
}) {
  try {
    if (!campaignId) throw new Error("Indique campaignId para exportar a cópia de segurança.");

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
    throw syncError(error);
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
  if (!file) throw new Error("Selecione um ficheiro de cópia de segurança (.json).");
  if (!file.name.toLowerCase().endsWith(".json")) {
    throw new Error("O ficheiro precisa de ter a extensão .json.");
  }

  const rawText = await file.text();
  let parsedData;
  try {
    parsedData = JSON.parse(rawText);
  } catch {
    throw new Error("Ficheiro JSON inválido ou corrompido.");
  }

  const isCampaignBackup =
    Array.isArray(parsedData?.sheets) && ("campaign" in parsedData || "campaignId" in parsedData || "ship" in parsedData);
  const isSingleCharacter =
    parsedData &&
    typeof parsedData === "object" &&
    !Array.isArray(parsedData) &&
    Boolean(parsedData.id || parsedData.name || parsedData.attrs);

  if (!isCampaignBackup && !isSingleCharacter) {
    throw new Error("Estrutura de cópia de segurança não reconhecida para este sistema de RPG.");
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
    if (!campaignId) throw new Error("Indique campaignId para criar o snapshot.");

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
    throw syncError(error);
  }
}

export async function listBackupSnapshots({ db = getFirestoreInstance(), campaignId }) {
  try {
    if (!campaignId) throw new Error("Indique campaignId para listar os snapshots.");
    const snap = await withTimeout(getDocs(backupsColRef(db, campaignId)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => Number(b.id) - Number(a.id));
  } catch (error) {
    throw syncError(error);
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
    if (!campaignId) throw new Error("Indique campaignId para restaurar.");
    if (!backupPayload || !Array.isArray(backupPayload.sheets)) {
      throw new Error("Dados de cópia de segurança inválidos para restauro.");
    }

    const now = Date.now();
    const operations = [];

    if (backupPayload.campaign) {
      const campaignFields = {};
      for (const key of ["nome", "descricao"]) {
        if (typeof backupPayload.campaign[key] === "string") campaignFields[key] = backupPayload.campaign[key];
      }
      operations.push((batch) => batch.update(campaignDocRef(db, campaignId), {
        ...campaignFields, restoredAt: now, restoredBy: actorUid || null, atualizadoEm: serverTimestamp(),
      }));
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
          batch.set(userCharacterDocRef(db, memberUid, campaignId), sheetPayload, { merge: true });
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
    throw syncError(error);
  }
}