// economiaService.js
// Sistema completo de Economia, Cofre do Bando, Loja e Sorteio de Akuma no Mi (One Piece RPG)
// Regra de Sorte atualizada: O jogador precisa tirar estritamente MENOS DE 5 no 1d100 (1, 2, 3 ou 4 -> 4% de chance)

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  runTransaction,
  serverTimestamp,
  arrayUnion,
  increment
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/**
 * Catálogo completo das 36 Akuma no Mi dividido por categoria e raridade
 */
export const DEVIL_FRUITS_CATALOG = [
  // PARAMECIA (18 frutas)
  { id: "gomu-gomu", nome: "Gomu Gomu no Mi", tipo: "Paramecia", raridade: "Rara", poder: "Corpo de borracha; imunidade a impactos físicos e eletricidade comum.", valorBase: 500000000 },
  { id: "bara-bara", nome: "Bara Bara no Mi", tipo: "Paramecia", raridade: "Comum", poder: "Divide o próprio corpo em pedaços flutuantes; imunidade a cortes.", valorBase: 120000000 },
  { id: "sube-sube", nome: "Sube Sube no Mi", tipo: "Paramecia", raridade: "Comum", poder: "Pele extremamente lisa que faz ataques e objetos escorregarem.", valorBase: 90000000 },
  { id: "bomu-bomu", nome: "Bomu Bomu no Mi", tipo: "Paramecia", raridade: "Comum", poder: "Qualquer parte do corpo (incluindo hálito e muco) pode explodir.", valorBase: 150000000 },
  { id: "kilo-kilo", nome: "Kilo Kilo no Mi", tipo: "Paramecia", raridade: "Comum", poder: "Altera o próprio peso livremente de 1 kg até 10.000 kg.", valorBase: 110000000 },
  { id: "hana-hana", nome: "Hana Hana no Mi", tipo: "Paramecia", raridade: "Incomum", poder: "Faz brotar partes do próprio corpo em qualquer superfície à vista.", valorBase: 280000000 },
  { id: "doru-doru", nome: "Doru Doru no Mi", tipo: "Paramecia", raridade: "Comum", poder: "Cria e molda cera tão dura quanto aço.", valorBase: 140000000 },
  { id: "baku-baku", nome: "Baku Baku no Mi", tipo: "Paramecia", raridade: "Comum", poder: "Come qualquer material e funde suas propriedades ao próprio corpo.", valorBase: 130000000 },
  { id: "mane-mane", nome: "Mane Mane no Mi", tipo: "Paramecia", raridade: "Incomum", poder: "Copia perfeitamente a aparência e a voz de qualquer pessoa tocada.", valorBase: 220000000 },
  { id: "supa-supa", nome: "Supa Supa no Mi", tipo: "Paramecia", raridade: "Incomum", poder: "Transforma qualquer parte do corpo em lâminas de aço afiadas.", valorBase: 260000000 },
  { id: "toge-toge", nome: "Toge Toge no Mi", tipo: "Paramecia", raridade: "Comum", poder: "Faz espinhos perfurantes crescerem de qualquer ponto do corpo.", valorBase: 145000000 },
  { id: "ori-ori", nome: "Ori Ori no Mi", tipo: "Paramecia", raridade: "Incomum", poder: "Cria grilhões de ferro que prendem alvos ao atravessarem o corpo.", valorBase: 210000000 },
  { id: "bane-bane", nome: "Bane Bane no Mi", tipo: "Paramecia", raridade: "Incomum", poder: "Transforma membros em molas de alta propulsão e impacto.", valorBase: 230000000 },
  { id: "noro-noro", nome: "Noro Noro no Mi", tipo: "Paramecia", raridade: "Rara", poder: "Dispara fótons que deixam qualquer alvo extremamente lento por 30 segundos.", valorBase: 380000000 },
  { id: "doa-doa", nome: "Doa Doa no Mi", tipo: "Paramecia", raridade: "Incomum", poder: "Cria portas em qualquer superfície sólida e até no próprio ar.", valorBase: 300000000 },
  { id: "awa-awa", nome: "Awa Awa no Mi", tipo: "Paramecia", raridade: "Comum", poder: "Gera sabão capaz de limpar sujeira e drenar a força física dos alvos.", valorBase: 160000000 },
  { id: "yomi-yomi", nome: "Yomi Yomi no Mi", tipo: "Paramecia", raridade: "Rara", poder: "Concede uma segunda vida após a morte e controle sobre a energia da alma.", valorBase: 400000000 },
  { id: "ope-ope", nome: "Ope Ope no Mi", tipo: "Paramecia", raridade: "Lendária", poder: "Cria uma sala cirúrgica (ROOM) com controle espacial absoluto.", valorBase: 5000000000 },

  // ZOAN (10 frutas)
  { id: "ushi-ushi-bison", nome: "Ushi Ushi no Mi (Modelo: Bisão)", tipo: "Zoan", raridade: "Comum", poder: "Transformação em bisão ou forma híbrida com força bruta elevada.", valorBase: 180000000 },
  { id: "hito-hito", nome: "Hito Hito no Mi", tipo: "Zoan", raridade: "Comum", poder: "Concede intelecto humano e formas híbridas versáteis.", valorBase: 150000000 },
  { id: "tori-tori-falcao", nome: "Tori Tori no Mi (Modelo: Falcão)", tipo: "Zoan", raridade: "Incomum", poder: "Permite voo em alta velocidade e visão aguçada.", valorBase: 320000000 },
  { id: "inu-inu-lobo", nome: "Inu Inu no Mi (Modelo: Lobo)", tipo: "Zoan", raridade: "Incomum", poder: "Aumenta agilidade, faro, garras e instinto predador.", valorBase: 310000000 },
  { id: "neko-neko-leopardo", nome: "Neko Neko no Mi (Modelo: Leopardo)", tipo: "Zoan", raridade: "Rara", poder: "Zoan carnívora de altíssima velocidade e letalidade corpo a corpo.", valorBase: 450000000 },
  { id: "zou-zou", nome: "Zou Zou no Mi", tipo: "Zoan", raridade: "Incomum", poder: "Concede massa colossal, resistência e golpes devastadores de elefante.", valorBase: 290000000 },
  { id: "ryu-ryu-alossauro", nome: "Ryu Ryu no Mi (Modelo: Alossauro)", tipo: "Zoan Ancestral", raridade: "Rara", poder: "Zoan Ancestral com mordida destrutiva e vigor pré-histórico.", valorBase: 650000000 },
  { id: "ryu-ryu-pteranodonte", nome: "Ryu Ryu no Mi (Modelo: Pteranodonte)", tipo: "Zoan Ancestral", raridade: "Rara", poder: "Voo supersônico, resistência extrema e ataques aéreos cortantes.", valorBase: 700000000 },
  { id: "tori-tori-fenix", nome: "Tori Tori no Mi (Modelo: Fênix)", tipo: "Zoan Mítica", raridade: "Lendária", poder: "Chamas azuis da regeneração, voo e resistência mítica.", valorBase: 1200000000 },
  { id: "uo-uo-seiryu", nome: "Uo Uo no Mi (Modelo: Seiryu)", tipo: "Zoan Mítica", raridade: "Lendária", poder: "Transformação em Dragão Azul com sopro de fogo, raios e nuvens de chamas.", valorBase: 1500000000 },

  // LOGIA (8 frutas)
  { id: "moku-moku", nome: "Moku Moku no Mi", tipo: "Logia", raridade: "Rara", poder: "Cria, controla e se transforma em fumaça densa.", valorBase: 550000000 },
  { id: "mera-mera", nome: "Mera Mera no Mi", tipo: "Logia", raridade: "Rara", poder: "Cria, controla e se transforma em fogo intenso.", valorBase: 850000000 },
  { id: "suna-suna", nome: "Suna Suna no Mi", tipo: "Logia", raridade: "Rara", poder: "Cria, controla e se transforma em areia; drena umidade pelo toque.", valorBase: 800000000 },
  { id: "goro-goro", nome: "Goro Goro no Mi", tipo: "Logia", raridade: "Lendária", poder: "Cria, controla e se transforma em relâmpagos de até 200 milhões de volts.", valorBase: 1300000000 },
  { id: "hie-hie", nome: "Hie Hie no Mi", tipo: "Logia", raridade: "Lendária", poder: "Cria, controla e se transforma em gelo absoluto.", valorBase: 1100000000 },
  { id: "pika-pika", nome: "Pika Pika no Mi", tipo: "Logia", raridade: "Lendária", poder: "Cria, controla e se move na velocidade da luz com disparos de laser.", valorBase: 1400000000 },
  { id: "magu-magu", nome: "Magu Magu no Mi", tipo: "Logia", raridade: "Lendária", poder: "Cria, controla e se transforma em magma vulcânico de poder ofensivo máximo.", valorBase: 1450000000 },
  { id: "yami-yami", nome: "Yami Yami no Mi", tipo: "Logia", raridade: "Lendária", poder: "Controla a escuridão e a gravidade, anulando poderes de outras Akuma no Mi ao toque.", valorBase: 1600000000 }
];

/**
 * Pesos de raridade ao sortear uma fruta do catálogo
 */
const RARITY_WEIGHTS = {
  Comum: 50,
  Incomum: 30,
  Rara: 15,
  "Lendária": 5
};

/**
 * Seleciona uma Akuma no Mi aleatória respeitando os pesos de raridade
 * e evitando frutas já marcadas como únicas/em uso na campanha (se fornecidas).
 */
export function sortearFrutaPonderada(frutasIndisponiveisIds = []) {
  const disponiveis = DEVIL_FRUITS_CATALOG.filter(
    (fruta) => !frutasIndisponiveisIds.includes(fruta.id)
  );

  const pool = disponiveis.length > 0 ? disponiveis : DEVIL_FRUITS_CATALOG;
  const pesos = pool.map((f) => RARITY_WEIGHTS[f.raridade] || 10);
  const somaPesos = pesos.reduce((acc, p) => acc + p, 0);

  let alvo = Math.random() * somaPesos;
  for (let i = 0; i < pool.length; i++) {
    alvo -= pesos[i];
    if (alvo <= 0) {
      return pool[i];
    }
  }
  return pool[pool.length - 1];
}

/**
 * Concede uma Akuma no Mi sorteada para o personagem no Firestore
 */
export async function concederFrutaSorteada({
  db,
  campanhaId,
  personagemId,
  destino = "inventario", // "inventario" | "ficha"
  frutasIndisponiveisIds = []
}) {
  const fruta = sortearFrutaPonderada(frutasIndisponiveisIds);
  const charRef = doc(db, "campanhas", campanhaId, "personagens", personagemId);

  const registroFruta = {
    ...fruta,
    obtidaEm: new Date().toISOString(),
    metodoObtencao: "Sorte (1d100 < 5)"
  };

  if (destino === "ficha") {
    await updateDoc(charRef, {
      akumaNoMi: registroFruta,
      atualizadoEm: serverTimestamp()
    });
  } else {
    await updateDoc(charRef, {
      inventario: arrayUnion({
        id: `item-${fruta.id}-${Date.now()}`,
        nome: fruta.nome,
        categoria: "Akuma no Mi",
        subtipo: fruta.tipo,
        raridade: fruta.raridade,
        descricao: fruta.poder,
        quantidade: 1,
        obtidaEm: registroFruta.obtidaEm
      }),
      atualizadoEm: serverTimestamp()
    });
  }

  return registroFruta;
}

/**
 * Teste de Sorte para encontrar Akuma no Mi:
 * REGRA ATUALIZADA: Rola 1d100 e o jogador precisa tirar ESTRITAMENTE MENOS DE 5 (1, 2, 3 ou 4 -> 4% de chance).
 */
export async function buscarAkumaNoMiPelaSorte({
  db,
  campanhaId,
  personagemId,
  personagemNome = "Aventureiro",
  destino = "inventario",
  cooldownMs = 24 * 60 * 60 * 1000 // 24h padrão entre buscas por sorte
}) {
  const charRef = doc(db, "campanhas", campanhaId, "personagens", personagemId);
  const campanhaRef = doc(db, "campanhas", campanhaId);

  const [charSnap, campSnap] = await Promise.all([
    getDoc(charRef),
    getDoc(campanhaRef)
  ]);

  if (!charSnap.exists()) {
    throw new Error("Ficha do personagem não encontrada.");
  }

  const charData = charSnap.data();
  const campData = campSnap.exists() ? campSnap.data() : {};

  // Verifica cooldown se configurado (> 0)
  if (cooldownMs > 0 && charData.ultimaBuscaAkuma) {
    const ultimoTimestamp =
      typeof charData.ultimaBuscaAkuma === "number"
        ? charData.ultimaBuscaAkuma
        : charData.ultimaBuscaAkuma?.toMillis?.() || 0;

    const restante = cooldownMs - (Date.now() - ultimoTimestamp);
    if (restante > 0) {
      const horas = Math.ceil(restante / (1000 * 60 * 60));
      return {
        sucesso: false,
        bloqueadoCooldown: true,
        mensagem: `Você já vasculhou recentemente. Aguarde cerca de ${horas}h para tentar novamente.`
      };
    }
  }

  // Rolagem de 1d100 (valores inteiros de 1 a 100)
  const rolagem = Math.floor(Math.random() * 100) + 1;
  const limiteSucesso = 5; // Precisa tirar MENOS DE 5 (1, 2, 3 ou 4)
  const encontrou = rolagem < limiteSucesso;

  // Registra o momento da tentativa no personagem
  await updateDoc(charRef, {
    ultimaBuscaAkuma: Date.now()
  });

  if (!encontrou) {
    const logFalha = {
      tipo: "BUSCA_AKUMA_FALHA",
      personagemId,
      personagemNome,
      rolagem,
      limiteSucesso,
      data: new Date().toISOString()
    };

    if (campSnap.exists()) {
      await updateDoc(campanhaRef, {
        historicoEconomia: arrayUnion(logFalha)
      }).catch(() => {});
    }

    return {
      sucesso: false,
      rolagem,
      limiteSucesso,
      mensagem: `${personagemNome} rolou ${rolagem} no 1d100 (precisava tirar menos de ${limiteSucesso}). Nenhuma Akuma no Mi foi encontrada.`
    };
  }

  // Sucesso (rolagem 1, 2, 3 ou 4)!
  const frutasEmUso = campData.frutasEmUso || [];
  const frutaConcedida = await concederFrutaSorteada({
    db,
    campanhaId,
    personagemId,
    destino,
    frutasIndisponiveisIds: frutasEmUso
  });

  if (campSnap.exists()) {
    await updateDoc(campanhaRef, {
      frutasEmUso: arrayUnion(frutaConcedida.id),
      historicoEconomia: arrayUnion({
        tipo: "BUSCA_AKUMA_SUCESSO",
        personagemId,
        personagemNome,
        rolagem,
        limiteSucesso,
        frutaId: frutaConcedida.id,
        frutaNome: frutaConcedida.nome,
        data: new Date().toISOString()
      })
    }).catch(() => {});
  }

  return {
    sucesso: true,
    rolagem,
    limiteSucesso,
    fruta: frutaConcedida,
    mensagem: `SORTE LENDÁRIA! ${personagemNome} rolou ${rolagem} no 1d100 (< ${limiteSucesso}) e encontrou a ${frutaConcedida.nome} (${frutaConcedida.tipo} - ${frutaConcedida.raridade})!`
  };
}

/**
 * Gerencia transações de Berries no Cofre do Bando ou carteira do personagem
 */
export async function movimentarBerries({
  db,
  campanhaId,
  personagemId = null, // null = cofre do bando
  valor,
  motivo = "Movimentação",
  autorNome = "Tripulante"
}) {
  const alvoRef = personagemId
    ? doc(db, "campanhas", campanhaId, "personagens", personagemId)
    : doc(db, "campanhas", campanhaId);

  const campoSaldo = personagemId ? "berries" : "cofreBerries";

  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(alvoRef);
    if (!snap.exists()) {
      throw new Error("Registro financeiro não encontrado.");
    }

    const saldoAtual = Number(snap.data()[campoSaldo] || 0);
    const novoSaldo = saldoAtual + Number(valor);

    if (novoSaldo < 0) {
      throw new Error("Berries insuficientes para concluir esta operação.");
    }

    transaction.update(alvoRef, {
      [campoSaldo]: novoSaldo,
      historicoEconomia: arrayUnion({
        tipo: valor >= 0 ? "DEPOSITO" : "RETIRADA",
        valor: Number(valor),
        motivo,
        autorNome,
        personagemId,
        data: new Date().toISOString()
      })
    });
  });
}

/**
 * Compra um item na Loja da Campanha descontando Berries e adicionando ao inventário
 */
export async function comprarItemLoja({
  db,
  campanhaId,
  personagemId,
  item,
  usarCofreBando = false
}) {
  const charRef = doc(db, "campanhas", campanhaId, "personagens", personagemId);
  const campRef = doc(db, "campanhas", campanhaId);

  await runTransaction(db, async (transaction) => {
    const charSnap = await transaction.get(charRef);
    if (!charSnap.exists()) throw new Error("Personagem não encontrado.");

    const campSnap = usarCofreBando ? await transaction.get(campRef) : null;
    const preco = Number(item.preco || 0);

    if (usarCofreBando) {
      if (!campSnap?.exists()) throw new Error("Campanha não encontrada.");
      const cofre = Number(campSnap.data().cofreBerries || 0);
      if (cofre < preco) throw new Error("Berries insuficientes no Cofre do Bando.");
      transaction.update(campRef, { cofreBerries: cofre - preco });
    } else {
      const berries = Number(charSnap.data().berries || 0);
      if (berries < preco) throw new Error("Berries insuficientes na carteira do personagem.");
      transaction.update(charRef, { berries: berries - preco });
    }

    transaction.update(charRef, {
      inventario: arrayUnion({
        id: `item-${Date.now()}`,
        nome: item.nome,
        categoria: item.categoria || "Equipamento",
        descricao: item.descricao || "",
        quantidade: 1,
        compradoEm: new Date().toISOString()
      })
    });
  });
}
