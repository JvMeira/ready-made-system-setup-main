import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  COLLECTIONS,
  DOC_IDS,
  getFirestoreInstance,
  campaignDocRef,
  campaignMemberSheetRef,
  userCharacterDocRef,
  shipDocRef,
  firebaseSyncErrorMessage,
} from "./firebase-sync.js";

export const LOJA_DOS_MARES = [
  {
    id: "provisoes_7d",
    nome: "Provisões de Viagem (7 dias)",
    categoria: "suprimento",
    alvo: "navio",
    preco: 50000,
    efeito: "Garante alimentação e água para a tripulação por 1 semana em alto-mar.",
  },
  {
    id: "banquete_recuperacao",
    nome: "Banquete / Tonico de Recuperação",
    categoria: "consumivel",
    alvo: "personagem",
    preco: 80000,
    efeito: "Recupera PV e PD fora de combate conforme o ritmo da mesa.",
  },
  {
    id: "municao_naval",
    nome: "Munição e Pólvora Naval",
    categoria: "artilharia",
    alvo: "navio",
    preco: 100000,
    efeito: "Reabastece a artilharia para o Poder de Fogo do navio.",
  },
  {
    id: "reparo_casco_1",
    nome: "Reparo Estrutural (+1 Casco)",
    categoria: "estaleiro",
    alvo: "navio",
    preco: 150000,
    efeito: "Aumenta/recupera +1 ponto de Casco da embarcação.",
  },
  {
    id: "ajuste_velas_1",
    nome: "Ajuste de Velame (+1 Velas)",
    categoria: "estaleiro",
    alvo: "navio",
    preco: 200000,
    efeito: "Aumenta/recupera +1 ponto de Velas para navegação e manobras.",
  },
  {
    id: "log_pose",
    nome: "Log Pose Padrão",
    categoria: "navegacao",
    alvo: "navio",
    preco: 250000,
    efeito: "Registra o campo magnético da ilha atual e aponta para a próxima na Grand Line.",
  },
  {
    id: "eternal_pose",
    nome: "Eternal Pose (Rota Fixa)",
    categoria: "navegacao",
    alvo: "navio",
    preco: 750000,
    efeito: "Mantém direção fixa para uma ilha específica.",
  },
];

export const GRAUS_ARSENAL = {
  comum: { label: "Arma Comum", multiplicadorPreco: 1 },
  meito: { label: "Meito (Grau Superior)", multiplicadorPreco: 3.5 },
  lamina_negra: { label: "Lâmina Negra (Kokuto)", multiplicadorPreco: 8 },
};

/**
 * Lê ou inicializa o saldo da Caixa do Navio em campanhas/{campaignId}/meta/ship
 */
export async function obterCofreNavio({ db = getFirestoreInstance(), campaignId }) {
  try {
    if (!campaignId) throw new Error("Informe campaignId.");
    const snap = await getDoc(shipDocRef(db, campaignId));
    const data = snap.exists() ? snap.data() : {};
    return {
      caixaBerries: Number(data.caixaBerries || 0),
      casco: Number(data.casco || 0),
      velas: Number(data.velas || 0),
      poderDeFogo: Number(data.poderDeFogo || 0),
      raw: data,
    };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}

/**
 * Adiciona ou remove Berries da Caixa do Navio (use valor negativo para gastar)
 */
export async function ajustarCaixaNavio({
  db = getFirestoreInstance(),
  campaignId,
  deltaBerries,
  actorUid,
  motivo = "",
}) {
  try {
    if (!campaignId) throw new Error("Informe campaignId.");
    const delta = Number(deltaBerries);
    if (!Number.isFinite(delta)) throw new Error("Valor de Berries inválido.");

    const ref = shipDocRef(db, campaignId);
    const snap = await getDoc(ref);
    const atual = snap.exists() ? Number(snap.data().caixaBerries || 0) : 0;
    const novoSaldo = atual + delta;
    if (novoSaldo < 0) {
      throw new Error("Saldo insuficiente na Caixa do Navio.");
    }

    await setDoc(
      ref,
      {
        caixaBerries: novoSaldo,
        ultimoMovimentoEconomia: {
          delta,
          motivo,
          actorUid: actorUid || null,
          em: Date.now(),
        },
        updatedBy: actorUid || null,
        updatedAt: Date.now(),
        syncedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return { ok: true, caixaBerries: novoSaldo };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}

/**
 * Compra um item da Loja dos Mares usando a Caixa do Navio ou o saldo pessoal do personagem
 */
export async function comprarItemLoja({
  db = getFirestoreInstance(),
  campaignId,
  itemId,
  quantidade = 1,
  pagarComNavio = false,
  memberUid = "",
  characterId = "",
  actorUid = "",
}) {
  try {
    const item = LOJA_DOS_MARES.find((i) => i.id === itemId);
    if (!item) throw new Error("Item não encontrado na Loja dos Mares.");

    const qtd = Math.max(1, Math.floor(Number(quantidade) || 1));
    const custoTotal = item.preco * qtd;

    if (pagarComNavio) {
      if (!campaignId) throw new Error("Informe campaignId para pagar com a Caixa do Navio.");
      const shipRef = shipDocRef(db, campaignId);
      const shipSnap = await getDoc(shipRef);
      const shipData = shipSnap.exists() ? shipSnap.data() : {};
      const caixaAtual = Number(shipData.caixaBerries || 0);

      if (caixaAtual < custoTotal) {
        throw new Error("Berries insuficientes na Caixa do Navio.");
      }

      const patchShip = {
        caixaBerries: caixaAtual - custoTotal,
        updatedBy: actorUid || null,
        updatedAt: Date.now(),
        syncedAt: serverTimestamp(),
      };

      if (item.id === "reparo_casco_1") {
        patchShip.casco = Number(shipData.casco || 0) + qtd;
      } else if (item.id === "ajuste_velas_1") {
        patchShip.velas = Number(shipData.velas || 0) + qtd;
      }

      await setDoc(shipRef, patchShip, { merge: true });
      return { ok: true, custoTotal, pagoPor: "navio", item };
    }

    if (!memberUid || !characterId) {
      throw new Error("Informe memberUid e characterId para compra pessoal.");
    }

    const charRef = userCharacterDocRef(db, memberUid, characterId);
    const charSnap = await getDoc(charRef);
    if (!charSnap.exists()) throw new Error("Ficha do personagem não encontrada.");

    const charData = charSnap.data();
    const berriesAtuais = Number(charData.berries ?? charData.money ?? 0);
    if (berriesAtuais < custoTotal) {
      throw new Error("Berries insuficientes nos fundos pessoais.");
    }

    const inventarioAtual = Array.isArray(charData.inventory) ? charData.inventory : [];
    const novoInventario = [
      ...inventarioAtual,
      {
        id: `${item.id}_${Date.now()}`,
        itemId: item.id,
        nome: item.nome,
        categoria: item.categoria,
        quantidade: qtd,
        efeito: item.efeito,
      },
    ];

    const patchChar = {
      berries: berriesAtuais - custoTotal,
      inventory: novoInventario,
      updatedBy: actorUid || null,
      updatedAt: Date.now(),
      syncedAt: serverTimestamp(),
    };

    await setDoc(charRef, patchChar, { merge: true });
    if (campaignId) {
      await setDoc(campaignMemberSheetRef(db, campaignId, memberUid), patchChar, { merge: true });
    }

    return { ok: true, custoTotal, pagoPor: "pessoal", item };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}

/**
 * Registra arma no Arsenal do personagem e valida requisito de Lâmina Negra (Kokuto)
 */
export async function adicionarArmaArsenal({
  db = getFirestoreInstance(),
  campaignId = "",
  memberUid,
  characterId,
  arma,
  hakiArmamentoNivel = 0,
  actorUid = "",
}) {
  try {
    if (!memberUid || !characterId) throw new Error("Informe memberUid e characterId.");
    if (!arma?.nome?.trim()) throw new Error("Informe o nome da arma.");

    const grau = arma.grau || "comum";
    if (!GRAUS_ARSENAL[grau]) throw new Error("Grau de arma inválido.");

    const isLaminaNegra = grau === "lamina_negra" || Boolean(arma.laminaNegra);
    if (isLaminaNegra && Number(hakiArmamentoNivel) < 3) {
      throw new Error(
        "Para forjar ou despertar uma Lâmina Negra, é necessário domínio avançado de Haki do Armamento (Nível 3)."
      );
    }

    const charRef = userCharacterDocRef(db, memberUid, characterId);
    const snap = await getDoc(charRef);
    if (!snap.exists()) throw new Error("Ficha não encontrada.");

    const data = snap.data();
    const arsenalAtual = Array.isArray(data.arsenal) ? data.arsenal : [];
    const novaArma = {
      id: arma.id || `arma_${Date.now()}`,
      nome: arma.nome.trim(),
      grau: isLaminaNegra ? "lamina_negra" : grau,
      laminaNegra: isLaminaNegra,
      dano: arma.dano || "",
      notas: arma.notas || "",
      atualizadaEm: Date.now(),
    };

    const patch = {
      arsenal: [...arsenalAtual, novaArma],
      updatedBy: actorUid || null,
      updatedAt: Date.now(),
      syncedAt: serverTimestamp(),
    };

    await setDoc(charRef, patch, { merge: true });
    if (campaignId) {
      await setDoc(campaignMemberSheetRef(db, campaignId, memberUid), patch, { merge: true });
    }

    return { ok: true, arma: novaArma };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}

/**
 * Calcula e opcionalmente salva a nova Recompensa (Bounty) ao fim de um arco
 */
export function calcularRecompensaArco({
  bountyAtual = 0,
  baseArco = 10000000,
  bonusChefes = 0,
  bonusCrimesGoverno = 0,
  multiplicadorRisco = 1,
}) {
  const atual = Math.max(0, Number(bountyAtual) || 0);
  const incremento = Math.round(
    (Number(baseArco || 0) + Number(bonusChefes || 0) + Number(bonusCrimesGoverno || 0)) *
      Number(multiplicadorRisco || 1)
  );
  const novaRecompensa = Math.max(atual, atual + incremento);

  return {
    bountyAnterior: atual,
    incremento,
    novaRecompensa,
  };
}

export async function aplicarRecompensaArco({
  db = getFirestoreInstance(),
  campaignId = "",
  memberUid = "",
  characterId = "",
  parametrosBounty,
  actorUid = "",
}) {
  try {
    const calculo = calcularRecompensaArco(parametrosBounty);

    if (memberUid && characterId) {
      const charRef = userCharacterDocRef(db, memberUid, characterId);
      const patch = {
        bounty: calculo.novaRecompensa,
        updatedBy: actorUid || null,
        updatedAt: Date.now(),
        syncedAt: serverTimestamp(),
      };
      await setDoc(charRef, patch, { merge: true });
      if (campaignId) {
        await setDoc(campaignMemberSheetRef(db, campaignId, memberUid), patch, { merge: true });
      }
    } else if (campaignId) {
      await updateDoc(campaignDocRef(db, campaignId), {
        bountyBando: calculo.novaRecompensa,
        updatedBy: actorUid || null,
        updatedAt: Date.now(),
        syncedAt: serverTimestamp(),
      });
    }

    return { ok: true, ...calculo };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}