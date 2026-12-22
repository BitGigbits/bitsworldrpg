// =========================================================================
// LOJA (janela #bw-shop-modal, padrão .modal por BW.ui.janela)
//   BW.telas.loja.render()   desenha a janela inteira (abre se fechada)
//   BW.telas.loja.lista()    só a lista (filtro e quantidade não perdem o foco)
// Regras (preço, moedas, comprar, dar, editar): legacy/inventory.js
// (shopQty, shopEditId, shopFilter, buyShopItem, updateShopItem...).
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const J = BW.ui.janela;
  const L = BW.telas.loja = {};
  const ID = 'bw-shop-modal';

  const precoDe = it => (it.price === '' || it.price === undefined || it.price === null ? null : Number(String(it.price).replace(',', '.')));

  function editor(it) {
    const u = it.use || {};
    const campo = (prop, rotulo, dica = '', larga = false) => {
      const valor = prop.startsWith('use.') ? (u[prop.slice(4)] ?? '') : (it[prop] ?? '');
      return html`<label class="campo ${larga ? 'loja-editor__larga' : ''}">
        <span class="campo__rotulo">${rotulo}</span>
        <input type="text" class="entrada entrada--mini" value="${valor}" placeholder="${dica}" data-acao-digitar="loja.campo" data-arg="${it.id}|${prop}" ${prop === 'use.addEffect' ? cru('list="bw-effects-datalist"') : ''}>
      </label>`;
    };
    return html`<div class="loja-editor">
      ${campo('name', 'Nome')}
      <label class="campo">
        <span class="campo__rotulo">Ícone (emoji)</span>
        <input type="text" class="entrada entrada--mini" value="${isImageIcon(it.icon) ? '' : (it.icon || '')}" placeholder="🧪" data-acao-digitar="loja.campo" data-arg="${it.id}|icon">
      </label>
      <label class="campo">
        <span class="campo__rotulo">Tipo</span>
        <select class="entrada entrada--mini" data-acao-mudar="loja.tipo" data-arg="${it.id}">
          ${Object.entries(ITEM_KINDS).map(([k, v]) => html`<option value="${k}" ${(it.kind || '') === k ? 'selected' : ''}>${v.icon} ${v.label}</option>`)}
        </select>
      </label>
      ${campo('price', 'Preço', 'vazio = sem preço')}
      ${campo('weight', 'Peso (kg)', '0 = item livre')}
      ${campo('durability', 'Durabilidade', '10/10')}
      ${campo('use.hp', '❤️ Cura HP', '2d4')}
      ${campo('use.mp', '💧 MP', '1d6')}
      ${campo('use.pa', '⚡ PA', '2')}
      ${campo('use.addEffect', '✨ Aplica efeito', 'Regeneração')}
      ${campo('use.addRounds', '⏳ Rodadas', '3')}
      ${campo('use.removeEffects', '🚫 Remove efeitos', 'Envenenado')}
      ${campo('desc', 'Descrição', '', true)}
      <div class="loja-editor__larga loja-editor__botoes">
        <button type="button" class="btn btn--pequeno btn--perigo" data-acao="loja.tirar" data-arg="${it.id}">${BW.ui.icone('lixo')} Tirar da loja</button>
        <button type="button" class="btn btn--pequeno btn--primario" data-acao="loja.editar" data-arg="">✓ Pronto</button>
      </div>
    </div>`;
  }

  function linha(it, moedas) {
    const tipo = ITEM_KINDS[it.kind || ''] || ITEM_KINDS[''];
    const preco = precoDe(it);
    const semPreco = preco === null || Number.isNaN(preco);
    const qtd = Math.max(1, Number(shopQty[it.id]) || 1);
    const custo = semPreco ? null : preco * qtd;
    const pode = !semPreco && moedas.value >= custo;
    const u = it.use || {};
    const usos = [u.hp && `❤️ ${u.hp}`, u.mp && `💧 ${u.mp}`, u.pa && `⚡ ${u.pa}`, u.addEffect && `✨ ${u.addEffect}`, u.removeEffects && `🚫 ${u.removeEffects}`].filter(Boolean);
    const editando = isGMMode && shopEditId === it.id;
    const meta = [`${tipo.icon} ${tipo.label}`, it.weight ? `${it.weight} kg` : '', it.durability ? `🔨 ${it.durability}` : '', ...usos].filter(Boolean).join(' · ');
    return html`<li class="loja-item ${editando ? 'is-editando' : ''}">
      <span class="loja-item__icone">${cru(renderIconHTML(it.icon || tipo.icon, tipo.icon, 28))}</span>
      <div class="loja-item__textos">
        <b>${it.name || 'Item'}</b>
        <small>${meta}</small>
        ${it.desc ? html`<p>${it.desc}</p>` : ''}
      </div>
      <div class="loja-item__compra">
        <span class="loja-item__preco ${semPreco ? 'is-sem' : ''}">${semPreco ? 'sem preço' : `💰 ${preco}`}</span>
        <input type="number" min="1" value="${qtd}" class="entrada entrada--mini entrada--num loja-item__qtd" aria-label="Quantidade de ${it.name || 'item'}" data-acao-digitar="loja.qtd" data-acao-mudar="loja.qtdFim" data-arg="${it.id}">
        <button type="button" class="btn btn--pequeno ${pode ? 'btn--primario' : ''}" data-acao="loja.comprar" data-arg="${it.id}" ${pode || isGMMode ? '' : 'disabled'} title="${pode ? `Comprar por ${custo}` : semPreco ? 'Sem preço: o Mestre pode dar' : 'Moedas insuficientes'}">${pode ? BW.ui.rotulo('🛒 Comprar') : isGMMode ? BW.ui.rotulo('🎁 Dar') : BW.ui.icone('loja')}</button>
        ${isGMMode ? html`<button type="button" class="btn btn--pequeno btn--icone" data-acao="loja.editar" data-arg="${editando ? '' : it.id}" aria-label="Editar ${it.name || 'item'}" aria-pressed="${editando ? 'true' : 'false'}">${BW.ui.icone('lapis')}</button>` : ''}
      </div>
      ${editando ? editor(it) : ''}
    </li>`;
  }

  L.lista = () => {
    const loja = getShopData();
    const moedas = parseCoins(playerSheet.inventoryData.coins);
    const q = normalizeSearchText(shopFilter);
    const itens = loja.items.filter(it => !q || normalizeSearchText(`${it.name} ${it.desc} ${ITEM_KINDS[it.kind || '']?.label}`).includes(q));
    return itens.length
      ? html`<ul class="loja-lista">${itens.map(it => linha(it, moedas))}</ul>`
      : html`<p class="loja-vazia">${q ? 'Nenhum item com esse nome.' : 'Nenhum item na loja.'}</p>`;
  };

  L.render = () => {
    const loja = getShopData();
    const p = playerSheet;
    J.abrir(ID, {
      icone: '🏪',
      titulo: isGMMode ? 'Loja (Mestre: editando)' : 'Loja',
      sub: `💰 ${p.inventoryData.coins || `0 ${loja.currency}`} — ${p.info.name || 'Sem nome'}`,
      tamanho: 'larga',
      aoFechar: () => closeShopModal(),
      faixa: html`<div class="loja-ferramentas">
        <input type="search" id="shop-filter" class="entrada entrada--mini" value="${shopFilter}" placeholder="🔍 Filtrar itens..." aria-label="Filtrar itens" data-acao-digitar="loja.filtro">
        ${isGMMode ? html`
          <label class="loja-moeda"><span>Moeda</span><input type="text" class="entrada entrada--mini" value="${loja.currency}" data-acao-mudar="loja.moeda"></label>
          <button type="button" class="btn btn--pequeno btn--primario" data-acao="loja.novo">＋ Item na loja</button>` : ''}
      </div>`,
      corpo: html`<div id="bw-shop-lista">${L.lista()}</div>${cru(renderEffectsDatalist())}`,
      rodape: html`<p class="loja-nota">Comprar desconta o preço das moedas da ficha ativa (o primeiro número do campo "Moedas / Ouro") e coloca o item no inventário${isGMMode ? '. Itens sem preço só o Mestre pode dar.' : '.'}</p>`
    });
  };

  const redesenharLista = () => { const el = document.getElementById('bw-shop-lista'); if (el) el.innerHTML = String(L.lista()); };

  const A = BW.ui.acao;
  A('loja.filtro', (_, el) => { shopFilter = el.value; redesenharLista(); });
  A('loja.moeda', (_, el) => { getShopData().currency = el.value || BW_DEFAULT_CURRENCY; saveDataToLocal(); renderShopModal(); });
  A('loja.novo', () => addShopItem());
  A('loja.qtd', (id, el) => { shopQty[id] = el.value; });
  A('loja.qtdFim', (id, el) => { shopQty[id] = el.value; redesenharLista(); });
  A('loja.comprar', id => buyShopItem(id));
  A('loja.editar', id => { shopEditId = id; renderShopModal(); });
  A('loja.campo', (arg, el) => { const i = arg.indexOf('|'); updateShopItem(arg.slice(0, i), arg.slice(i + 1), el.value); });
  A('loja.tipo', (id, el) => { updateShopItem(id, 'kind', el.value); renderShopModal(); });
  A('loja.tirar', id => deleteShopItem(id));
})();
