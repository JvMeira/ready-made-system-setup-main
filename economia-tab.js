import {
  LOJA_DOS_MARES,
  GRAUS_ARSENAL,
  obterCofreNavio,
  ajustarCaixaNavio,
  comprarItemLoja,
  adicionarArmaArsenal,
  aplicarRecompensaArco,
  concederFrutaSorteada,
  buscarAkumaNoMiPelaSorte,
} from "./economiaService.js";
import { getFirestoreInstance, watchSharedShip } from "./firebase-sync.js";

function formatarBerries(valor = 0) {
  return `${Number(valor || 0).toLocaleString("pt-BR")} ฿`;
}

export function montarAbaEconomia({
  container,
  getContext,
  onRefreshCharacter,
  onNotify = (msg) => alert(msg),
}) {
  if (!container) throw new Error("Container da aba Economia não encontrado.");

  const db = getFirestoreInstance();
  let unsubscribeShip = null;
  let estadoNavio = { caixaBerries: 0, casco: 0, velas: 0, poderDeFogo: 0 };

  function render() {
    const ctx = getContext() || {};
    const charData = ctx.character || {};
    const berriesPessoais = Number(charData.berries ?? charData.money ?? 0);
    const bountyAtual = Number(charData.bounty ?? 0);
    const arsenal = Array.isArray(charData.arsenal) ? charData.arsenal : [];
    const inventario = Array.isArray(charData.inventory) ? charData.inventory : [];
    const temCampanha = Boolean(ctx.campaignId);
    const temPersonagem = Boolean(ctx.memberUid && charData.id);

    container.innerHTML = `
      <div class="economia-wrapper" style="display:grid;gap:16px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
          <div style="padding:14px;border:1px solid #334155;border-radius:10px;">
            <div style="font-size:12px;opacity:.8;">Caixa do Navio</div>
            <div id="eco-caixa-navio" style="font-size:20px;font-weight:700;margin-top:4px;">
              ${temCampanha ? formatarBerries(estadoNavio.caixaBerries) : "Sem campanha"}
            </div>
            <div style="font-size:12px;margin-top:6px;opacity:.85;">
              Casco: ${estadoNavio.casco} · Velas: ${estadoNavio.velas} · Fogo: ${estadoNavio.poderDeFogo}
            </div>
          </div>

          <div style="padding:14px;border:1px solid #334155;border-radius:10px;">
            <div style="font-size:12px;opacity:.8;">Fundos Pessoais (${charData.name || charData.nome || "Personagem"})</div>
            <div id="eco-berries-pessoais" style="font-size:20px;font-weight:700;margin-top:4px;">
              ${temPersonagem ? formatarBerries(berriesPessoais) : "Sem ficha ativa"}
            </div>
            <div style="font-size:12px;margin-top:6px;opacity:.85;">
              Itens no inventário: ${inventario.length}
            </div>
          </div>

          <div style="padding:14px;border:1px solid #334155;border-radius:10px;">
            <div style="font-size:12px;opacity:.8;">Recompensa Atual (Bounty)</div>
            <div id="eco-bounty-atual" style="font-size:20px;font-weight:700;margin-top:4px;">
              ${formatarBerries(bountyAtual)}
            </div>
            <div style="font-size:12px;margin-top:6px;opacity:.85;">
              Armas no arsenal: ${arsenal.length}
            </div>
          </div>
        </div>

        <div style="padding:14px;border:1px solid #334155;border-radius:10px;">
          <h3 style="margin:0 0 10px;">Movimentar Caixa do Navio</h3>
          <form id="form-caixa-navio" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <input type="number" id="eco-delta-navio" placeholder="Ex: 500000 ou -100000" required />
            <input type="text" id="eco-motivo-navio" placeholder="Motivo (ex: Saque, Porto, Reparo)" />
            <button type="submit" ${!temCampanha ? "disabled" : ""}>Aplicar</button>
          </form>
        </div>

        <div style="padding:14px;border:1px solid #334155;border-radius:10px;">
          <h3 style="margin:0 0 10px;">Loja dos Mares</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
            ${LOJA_DOS_MARES.map(
              (item) => `
              <div style="padding:12px;border:1px solid #475569;border-radius:8px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
                <div>
                  <strong>${item.nome}</strong>
                  <div style="font-size:13px;font-weight:600;margin-top:2px;">${formatarBerries(item.preco)}</div>
                  <p style="font-size:12px;opacity:.85;margin:6px 0 0;">${item.efeito}</p>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn-comprar-loja" data-item="${item.id}" data-navio="true" ${!temCampanha ? "disabled" : ""}>
                    Comprar (Navio)
                  </button>
                  <button type="button" class="btn-comprar-loja" data-item="${item.id}" data-navio="false" ${!temPersonagem ? "disabled" : ""}>
                    Comprar (Pessoal)
                  </button>
                </div>
              </div>
            `
            ).join("")}
          </div>
        </div>

        <div style="padding:14px;border:1px solid #334155;border-radius:10px;">
          <h3 style="margin:0 0 10px;">Exploração de Akuma no Mi pela Sorte</h3>
          <p style="font-size:12px;opacity:.85;margin:0 0 10px;">
            Role 1d100 contra sua chance de sorte (Base 5% + (SAB + PRE) × 2%). Se encontrar, a fruta é sorteada e aplicada automaticamente.
          </p>
          <button type="button" id="btn-buscar-fruta-sorte" ${!temPersonagem ? "disabled" : ""}>
            Procurar Akuma no Mi pela Sorte
          </button>
        </div>

        <div style="padding:14px;border:1px solid #334155;border-radius:10px;">
          <h3 style="margin:0 0 10px;">Arsenal & Lâminas Negras</h3>
          <form id="form-arsenal" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <input type="text" id="arsenal-nome" placeholder="Nome da arma (ex: Wado Ichimonji)" required />
            <select id="arsenal-grau">
              ${Object.entries(GRAUS_ARSENAL).map(
                ([key, cfg]) => `<option value="${key}">${cfg.label}</option>`
              ).join("")}
            </select>
            <input type="text" id="arsenal-dano" placeholder="Dano / Efeito (ex: 1d8 + Força)" />
            <input type="number" id="arsenal-haki" min="0" max="3" value="0" placeholder="Haki Armamento (0-3)" title="Nível de Haki do Armamento" />
            <button type="submit" ${!temPersonagem ? "disabled" : ""}>Adicionar Arma</button>
          </form>
          <ul id="lista-arsenal" style="margin:0;padding-left:18px;">
            ${
              arsenal.length
                ? arsenal
                    .map(
                      (a) =>
                        `<li><strong>${a.nome}</strong> — ${GRAUS_ARSENAL[a.grau]?.label || a.grau}${
                          a.dano ? ` (${a.dano})` : ""
                        }</li>`
                    )
                    .join("")
                : "<li>Nenhuma arma registrada no arsenal.</li>"
            }
          </ul>
        </div>

        <div style="padding:14px;border:1px solid #334155;border-radius:10px;">
          <h3 style="margin:0 0 10px;">Gerador de Recompensa (Bounty por Arco)</h3>
          <form id="form-bounty" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <input type="number" id="bounty-base" value="10000000" min="0" step="100000" placeholder="Base do Arco" />
            <input type="number" id="bounty-chefes" value="0" min="0" step="100000" placeholder="Bônus Chefes" />
            <input type="number" id="bounty-crimes" value="0" min="0" step="100000" placeholder="Crimes Gov. Mundial" />
            <input type="number" id="bounty-mult" value="1" min="0.5" max="5" step="0.25" placeholder="Multiplicador" />
            <button type="submit" ${!temPersonagem && !temCampanha ? "disabled" : ""}>Aplicar Bounty</button>
          </form>
        </div>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const formNavio = container.querySelector("#form-caixa-navio");
    formNavio?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ctx = getContext() || {};
      const delta = Number(container.querySelector("#eco-delta-navio")?.value || 0);
      const motivo = container.querySelector("#eco-motivo-navio")?.value || "";
      try {
        await ajustarCaixaNavio({
          db,
          campaignId: ctx.campaignId,
          deltaBerries: delta,
          actorUid: ctx.actorUid,
          motivo,
        });
        onNotify("Caixa do navio atualizada!", "success");
      } catch (err) {
        onNotify(err.message || "Erro ao atualizar caixa do navio.", "error");
      }
    });

    container.querySelectorAll(".btn-comprar-loja").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const ctx = getContext() || {};
        const charData = ctx.character || {};
        const itemId = btn.dataset.item;
        const pagarComNavio = btn.dataset.navio === "true";
        try {
          const res = await comprarItemLoja({
            db,
            campaignId: ctx.campaignId,
            itemId,
            quantidade: 1,
            pagarComNavio,
            memberUid: ctx.memberUid,
            characterId: charData.id,
            actorUid: ctx.actorUid,
          });
          if (res.item?.aleatoria && ctx.memberUid && charData.id) {
            const sorteadaRes = await concederFrutaSorteada({
              db,
              campaignId: ctx.campaignId,
              memberUid: ctx.memberUid,
              characterId: charData.id,
              origem: "Compra Aleatória na Loja",
              actorUid: ctx.actorUid,
            });
            const nomeF = sorteadaRes.fruta?.nome || sorteadaRes.fruta?.name || "Akuma no Mi";
            await onRefreshCharacter?.();
            onNotify(`Fruta aleatória revelada: ${nomeF}!`, "success");
          } else {
            await onRefreshCharacter?.();
            onNotify(`Comprado: ${res.item.nome} (${formatarBerries(res.custoTotal)}).`, "success");
          }
        } catch (err) {
          onNotify(err.message || "Não foi possível concluir a compra.", "error");
        }
      });
    });

    const formArsenal = container.querySelector("#form-arsenal");
    formArsenal?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ctx = getContext() || {};
      const charData = ctx.character || {};
      const nome = container.querySelector("#arsenal-nome")?.value || "";
      const grau = container.querySelector("#arsenal-grau")?.value || "comum";
      const dano = container.querySelector("#arsenal-dano")?.value || "";
      const hakiArmamentoNivel = Number(container.querySelector("#arsenal-haki")?.value || 0);

      try {
        await adicionarArmaArsenal({
          db,
          campaignId: ctx.campaignId,
          memberUid: ctx.memberUid,
          characterId: charData.id,
          arma: { nome, grau, dano },
          hakiArmamentoNivel,
          actorUid: ctx.actorUid,
        });
        await onRefreshCharacter?.();
        onNotify("Arma adicionada ao arsenal!", "success");
      } catch (err) {
        onNotify(err.message || "Erro ao adicionar arma.", "error");
      }
    });

    const btnSorteFruta = container.querySelector("#btn-buscar-fruta-sorte");
    btnSorteFruta?.addEventListener("click", async () => {
      const ctx = getContext() || {};
      const charData = ctx.character || {};
      try {
        const res = await buscarAkumaNoMiPelaSorte({
          db,
          campaignId: ctx.campaignId,
          memberUid: ctx.memberUid,
          characterId: charData.id,
          actorUid: ctx.actorUid,
        });
        await onRefreshCharacter?.();
        if (res.encontrou) {
          const nomeF = res.fruta?.nome || res.fruta?.name || "Akuma no Mi";
          onNotify(`Sorte grande (1d100=${res.d100} <= ${res.chance}%)! Encontrou: ${nomeF}!`, "success");
        } else {
          onNotify(`Rolou ${res.d100} (precisava <= ${res.chance}%). Nenhuma fruta encontrada desta vez.`, "info");
        }
      } catch (err) {
        onNotify(err.message || "Erro ao procurar fruta pela sorte.", "error");
      }
    });

    const formBounty = container.querySelector("#form-bounty");
    formBounty?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ctx = getContext() || {};
      const charData = ctx.character || {};
      const bountyAtual = Number(charData.bounty ?? 0);
      const baseArco = Number(container.querySelector("#bounty-base")?.value || 0);
      const bonusChefes = Number(container.querySelector("#bounty-chefes")?.value || 0);
      const bonusCrimesGoverno = Number(container.querySelector("#bounty-crimes")?.value || 0);
      const multiplicadorRisco = Number(container.querySelector("#bounty-mult")?.value || 1);

      try {
        const res = await aplicarRecompensaArco({
          db,
          campaignId: ctx.campaignId,
          memberUid: ctx.memberUid,
          characterId: charData.id,
          actorUid: ctx.actorUid,
          parametrosBounty: {
            bountyAtual,
            baseArco,
            bonusChefes,
            bonusCrimesGoverno,
            multiplicadorRisco,
          },
        });
        await onRefreshCharacter?.();
        onNotify(`Nova recompensa: ${formatarBerries(res.novaRecompensa)}!`, "success");
      } catch (err) {
        onNotify(err.message || "Erro ao calcular bounty.", "error");
      }
    });
  }

  async function syncShipListener() {
    unsubscribeShip?.();
    const ctx = getContext() || {};
    if (!ctx.campaignId) {
      estadoNavio = { caixaBerries: 0, casco: 0, velas: 0, poderDeFogo: 0 };
      render();
      return;
    }

    const inicial = await obterCofreNavio({ db, campaignId: ctx.campaignId }).catch(() => null);
    if (inicial) {
      estadoNavio = inicial;
      render();
    }

    unsubscribeShip = watchSharedShip({
      db,
      campaignId: ctx.campaignId,
      onChange: (ship) => {
        estadoNavio = {
          caixaBerries: Number(ship?.caixaBerries || 0),
          casco: Number(ship?.casco || 0),
          velas: Number(ship?.velas || 0),
          poderDeFogo: Number(ship?.poderDeFogo || 0),
          raw: ship,
        };
        render();
      },
      onError: (err) => onNotify(err.message, "error"),
    });
  }

  render();
  syncShipListener();

  return {
    refresh: () => {
      syncShipListener();
      render();
    },
    destroy: () => {
      unsubscribeShip?.();
      container.innerHTML = "";
    },
  };
}
