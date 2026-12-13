import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const CATALOGO_FRUTAS_ALEATORIAS = [
  { id: "df_gomu", nome: "Gomu Gomu no Mi (Fruta da Borracha)", tipo: "Paramecia", passiva: "Corpo elástico: reduz em 4 dano físico de impacto comum e imune a eletricidade comum.", tecnica: { name: "Gomu Gomu no Bazooka", attr: "for", effect: "Empurra o alvo em 6m e derruba se falhar em FOR/VIG CD 15." } },
  { id: "df_mera", nome: "Mera Mera no Mi (Fruta do Fogo)", tipo: "Logia", passiva: "Intangível sem Haki/água; imune a fogo e ataques corpo a corpo causam 1d6 queimadura.", tecnica: { name: "Hiken (Punho de Fogo)", attr: "pre", effect: "Coluna de fogo em linha de 12m." } },
  { id: "df_hie", nome: "Hie Hie no Mi (Fruta do Gelo)", tipo: "Logia", passiva: "Intangível sem Haki/fogo; congela líquidos ao toque.", tecnica: { name: "Ice Age / Partisan", attr: "pre", effect: "Congela o alvo no lugar (FOR CD 16)." } },
  { id: "df_ope", nome: "Ope Ope no Mi (Fruta da Operação)", tipo: "Paramecia", passiva: "Esfera ROOM (12m): +2 Medicina e troca posição de objetos/aliados.", tecnica: { name: "Shambles / Gamma Knife", attr: "int", effect: "Teleporta o alvo ou aplica choque interno." } },
  { id: "df_goro", nome: "Goro Goro no Mi (Fruta do Trovão)", tipo: "Logia", passiva: "Intangível sem Haki/borracha; teleporte elétrico e amplifica Observação.", tecnica: { name: "El Thor", attr: "pre", effect: "Coluna vertical de relâmpago do céu." } },
  { id: "df_fenix", nome: "Tori Tori no Mi, Modelo Fênix", tipo: "Zoan", passiva: "Voo + Chamas Azuis: regenera 10 PV no início de cada turno.", tecnica: { name: "Bluebird", attr: "pre", effect: "Onda de choque flamejante que empurra e cura 10 PV." } },
  { id: "df_leopardo", nome: "Neko Neko no Mi, Modelo Leopardo", tipo: "Zoan", passiva: "Forma Híbrida: +15 PV temp., +2 AGI e garras/presas (1d12 + AGI).", tecnica: { name: "Rokuogan", attr: "agi", effect: "Avança em linha reta ignorando cobertura." } },
  { id: "df_bari", nome: "Bari Bari no Mi (Fruta da Barreira)", tipo: "Paramecia", passiva: "Barreiras translúcidas indestrutíveis contra golpes comuns (+3 CA).", tecnica: { name: "Barrier Crash", attr: "pre", effect: "Avança esmagando o inimigo com uma parede sólida." } },
  { id: "df_suna", nome: "Suna Suna no Mi (Fruta da Areia)", tipo: "Logia", passiva: "Desidrata umidade ao toque e sente vibrações no solo.", tecnica: { name: "Desert Spada", attr: "pre", effect: "Lâmina de areia cortante no solo." } },
  { id: "df_mochi", nome: "Mochi Mochi no Mi (Fruta do Mochi)", tipo: "Paramecia", passiva: "Corpo moldável como Logia com Observação + massa pegajosa.", tecnica: { name: "Zan Giri Mochi", attr: "for", effect: "Golpe giratório que prende o alvo ao solo." } }
];

export function sortearFrutaCatalogo(listaCustom = CATALOGO_FRUTAS_ALEATORIAS) {
  const pool = Array.isArray(listaCustom) && listaCustom.length ? listaCustom : CATALOGO_FRUTAS_ALEATORIAS;
  const pesos = { Paramecia: 58, Zoan: 30, Logia: 12 };
  const total = pool.reduce((acc, f) => acc + (pesos[f.tipo || f.type] || 50), 0);
  let r = Math.random() * total;
  for (const f of pool) {
    const w = pesos[f.tipo || f.type] || 50;
    if (r < w) return f;
    r -= w;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}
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
  {
    id: "akuma_misteriosa",
    nome: "Akuma no Mi Misteriosa (Sorteio)",
    categoria: "mercado_negro",
    alvo: "personagem",
    preco: 100000000,
    aleatoria: true,
    efeito: "Sorteia automaticamente uma Akuma no Mi da lista e equipa na ficha (ou guarda no inventário se já tiver fruta).",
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

/**
 * Concede uma Akuma no Mi sorteada ao personagem (equipa direto se estiver sem fruta, ou guarda no inventário)
 */
export async function concederFrutaSorteada({
  db = getFirestoreInstance(),
  campaignId = "",
  memberUid,
  characterId,
  fruta,
  origem = "Sorteio",
  actorUid = "",
}) {
  try {
    if (!memberUid || !characterId) throw new Error("Informe memberUid e characterId.");
    const selecionada = fruta || sortearFrutaCatalogo();
    const charRef = userCharacterDocRef(db, memberUid, characterId);
    const snap = await getDoc(charRef);
    if (!snap.exists()) throw new Error("Ficha do personagem não encontrada.");

    const data = snap.data();
    const jaTemFruta = Boolean(data.dfName && data.dfType && data.dfType !== "Nenhuma");
    const nomeFruta = selecionada.nome || selecionada.name;
    const tipoFruta = selecionada.tipo || selecionada.type || "Paramecia";
    const passivaFruta = selecionada.passiva || selecionada.passive || "";

    let patch = {
      updatedBy: actorUid || null,
      updatedAt: Date.now(),
      syncedAt: serverTimestamp(),
    };

    if (!jaTemFruta) {
      const tecnicasAtuais = Array.isArray(data.techniques) ? data.techniques : [];
      const novaTec = selecionada.tecnica || (selecionada.techName
        ? { name: selecionada.techName, attr: selecionada.techAttr || "pre", effect: selecionada.techEffect || "" }
        : null);
      patch = {
        ...patch,
        dfName: nomeFruta,
        dfType: tipoFruta,
        dfLevel: Math.max(1, Number(data.dfLevel || 0)),
        dfPassive: passivaFruta,
        techniques: novaTec ? [...tecnicasAtuais, novaTec] : tecnicasAtuais,
      };
    } else {
      const invAtual = Array.isArray(data.inventory) ? data.inventory : [];
      patch = {
        ...patch,
        inventory: [
          ...invAtual,
          {
            id: `df_box_${Date.now()}`,
            itemId: selecionada.id || "akuma_no_mi",
            nome: `Baú: ${nomeFruta} (${tipoFruta})`,
            categoria: "akuma_no_mi",
            quantidade: 1,
            efeito: `${passivaFruta} (Obtida via ${origem})`,
          },
        ],
      };
    }

    await setDoc(charRef, patch, { merge: true });
    if (campaignId) {
      await setDoc(campaignMemberSheetRef(db, campaignId, memberUid), patch, { merge: true });
    }

    return { ok: true, fruta: selecionada, equipadaDireto: !jaTemFruta };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}

/**
 * Realiza teste de exploração pela sorte (1d100) para encontrar uma Akuma no Mi
 */
export async function buscarAkumaNoMiPelaSorte({
  db = getFirestoreInstance(),
  campaignId = "",
  memberUid,
  characterId,
  actorUid = "",
  ignorarCooldown = false,
}) {
  try {
    if (!memberUid || !characterId) throw new Error("Informe memberUid e characterId.");
    const charRef = userCharacterDocRef(db, memberUid, characterId);
    const snap = await getDoc(charRef);
    if (!snap.exists()) throw new Error("Ficha não encontrada.");

    const data = snap.data();
    const agora = Date.now();
    const cooldownMs = 24 * 60 * 60 * 1000;
    const ultima = Number(data.lastFruitLuckSearchAt || 0);

    if (!ignorarCooldown && ultima && agora - ultima < cooldownMs) {
      const horas = Math.ceil((cooldownMs - (agora - ultima)) / (1000 * 60 * 60));
      throw new Error(`Você já procurou uma fruta recentemente. Tente novamente em ${horas}h.`);
    }

    const rolagem = Math.floor(Math.random() * 100) + 1; // 1d100 (1 a 100)
    const sucesso = rolagem < 5; // Apenas 1, 2, 3 ou 4 (4% de chance)
    const chance = 4;

    const patchTime = {
      lastFruitLuckSearchAt: agora,
      updatedBy: actorUid || null,
      updatedAt: agora,
      syncedAt: serverTimestamp(),
    };
    await setDoc(charRef, patchTime, { merge: true });
    if (campaignId) {
      await setDoc(campaignMemberSheetRef(db, campaignId, memberUid), patchTime, { merge: true });
    }

    if (!sucesso) {
      return {
        ok: true,
        sucesso: false,
        encontrou: false,
        rolagem,
        d100: rolagem,
        chance,
        mensagem: `Você rolou ${rolagem} no d100 (precisava tirar menos de 5). Nenhuma Akuma no Mi encontrada.`,
      };
    }

    const resFruta = await concederFrutaSorteada({
      db,
      campaignId,
      memberUid,
      characterId,
      origem: `Busca pela Sorte (1d100=${rolagem})`,
      actorUid,
    });

    return {
      ok: true,
      sucesso: true,
      encontrou: true,
      rolagem,
      d100: rolagem,
      chance,
      fruta: resFruta.fruta,
      equipadaDireto: resFruta.equipadaDireto,
      mensagem: `Você rolou ${rolagem} no d100 (menos de 5) e encontrou a ${resFruta.fruta.nome}!`,
    };
  } catch (err) {
    throw new Error(firebaseSyncErrorMessage(err));
  }
}
