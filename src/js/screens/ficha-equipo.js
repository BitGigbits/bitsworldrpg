// =========================================================================
// FICHA — ABAS DE EQUIPAMENTO E CAMINHO: Inventário (itens, mochilas,
// mecânica de uso), Ataques Básicos, Progressão e a galeria da História.
//
//   BW.telas.ficha.equipo.inventario(s) / .ataques(s) / .progressao(s) / .galeria(s)
//
// Ids mantidos para o validador e para as funções de regra que atualizam
// sem redesenhar: sheet-sec-inventory, inventory-carry-badge,
// extra-bag-weight-i, sheet-sec-basic-attacks e sheet-sec-progress.
// Regras (carga, uso de item, perfil de rolagem, Level Up) continuam nas
// funções de sempre; aqui só se desenha e chama.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const C = BW.ui.c;
  const E = BW.telas.ficha.equipo = {};
  const P = () => BW.telas.ficha.blocos.pecas;
  const num = v => Number(v) || 0;

  // ------------------------------------------------------------------ Inventário
  // ref do item: 'free' | 'weighted' | 'bag:N' (o mesmo das funções de inventory.js)
  const ICONES_MOCHILA = ['🎒', '👜', '🧰', '🐎', '🛒', '🏠', '📦'];

  // Selo de carga: texto e estado (o texto é o mesmo que refreshInventoryWeightUI escreve)
  E.textoCarga = carry => `Carga itens: ${carry.usedKg} / ${carry.maxKg} kg (${carry.attrKey})`;
  const seloCarga = carry => html`<span id="inventory-carry-badge" class="carga__selo" data-estado="${carry.overloaded ? 'sobrecarga' : 'ok'}">${E.textoCarga(carry)}</span>`;
  E.pesoMochila = bag => {
    const kg = calcExtraBagWeightKg(bag);
    return bag.maxWeight ? `${kg} / ${bag.maxWeight}` : `${kg} kg`;
  };

  // Barra de mecânica do item: tipo, preço, efeitos ao usar, durabilidade, Usar e ⚙️
  function mecanica(ref, idx, it) {
    const aberto = invMechOpen === `${ref}:${idx}`;
    const tipo = ITEM_KINDS[it.kind || ''] || ITEM_KINDS[''];
    const dur = parseDurability(it.durability);
    const u = it.use || {};
    const b = it.bonus || {};
    const sinal = n => `${Number(n) > 0 ? '+' : '−'}${String(Math.abs(Number(n))).replace('.', ',')}`;
    const efeitos = [u.hp && `❤️ ${u.hp}`, u.mp && `💧 ${u.mp}`, u.pa && `⚡ ${u.pa}`, u.addEffect && `✨ ${u.addEffect}`, u.removeEffects && `🚫 ${u.removeEffects}`,
      ...[['def', 'DEF'], ['esq', 'ESQ'], ['pp', 'PP'], ['paMax', 'PA Máx'], ['speed', 'm Desl.']].filter(([k]) => Number(b[k])).map(([k, l]) => `🛡️ ${sinal(b[k])} ${l}`)].filter(Boolean);
    const arg = `${ref}|${idx}`;
    const campoMec = (rotulo, prop, valor, dica, extra = {}) => html`<label class="campo ${extra.largo ? 'objeto__largo' : ''}" ${extra.titulo ? html`title="${extra.titulo}"` : ''}>
      <span class="campo__rotulo">${rotulo}</span>
      <input class="entrada entrada--mini" type="${extra.tipo || 'text'}" ${extra.tipo === 'number' ? 'min="0"' : ''} ${extra.lista ? html`list="${extra.lista}"` : ''} value="${valor ?? ''}" placeholder="${dica}" data-acao-digitar="ficha.mecCampo" data-arg="${arg}|${prop}">
    </label>`;
    return html`<div class="objeto__mec no-print">
        <span class="chip" title="Tipo do item">${tipo.icon} ${tipo.label}</span>
        ${it.price !== undefined && it.price !== '' ? html`<span class="chip chip--ouro" title="Preço">${BW.ui.icone('moedas')} ${it.price}</span>` : ''}
        ${efeitos.length ? html`<span class="objeto__efeitos">${efeitos.join(' • ')}</span>` : ''}
        <span class="objeto__vao"></span>
        ${dur ? html`<span class="objeto__dur" data-quebrado="${String(dur.cur === 0)}" title="Durabilidade">
          <button type="button" class="mover__botao" data-acao="ficha.mecDur" data-arg="${arg}|-1" aria-label="−1 durabilidade" title="−1 durabilidade">−</button>
          🔨 ${formatDurability(dur)}
          <button type="button" class="mover__botao" data-acao="ficha.mecDur" data-arg="${arg}|1" aria-label="+1 durabilidade" title="+1 durabilidade (reparo)">＋</button>
        </span>` : ''}
        ${itemHasUse(it) ? html`<button type="button" class="btn btn--pequeno btn--primario" data-acao="ficha.mecUsar" data-arg="${arg}" title="Usar: rola e aplica na ficha${u.consume === false ? '' : ' (gasta 1)'}">${BW.ui.icone('frasco')} Usar</button>` : ''}
        <button type="button" class="btn btn--pequeno btn--icone ${aberto ? 'btn--primario' : 'btn--fantasma'}" data-acao="ficha.mec" data-arg="${arg}" aria-expanded="${String(aberto)}" title="Mecânica do item: tipo, preço e efeito ao usar">${BW.ui.icone('engrenagem')}</button>
      </div>
      ${aberto ? html`<div class="objeto__editor no-print">
        <label class="campo"><span class="campo__rotulo">Tipo</span>
          <select class="entrada entrada--mini" data-acao-mudar="ficha.mecTipo" data-arg="${arg}">
            ${Object.entries(ITEM_KINDS).map(([k, v]) => html`<option value="${k}" ${(it.kind || '') === k ? 'selected' : ''}>${v.icon} ${v.label}</option>`)}
          </select>
        </label>
        ${campoMec('Preço', 'price', it.price, 'Ex: 50')}
        ${campoMec('❤️ Cura HP', 'use.hp', u.hp, '2d4+2', { titulo: 'Dado de cura ao usar. Ex: 2d4+2' })}
        ${campoMec('💧 Recupera MP', 'use.mp', u.mp, '1d6', { titulo: 'Ex: 1d6' })}
        ${campoMec('⚡ PA', 'use.pa', u.pa, '2', { titulo: 'Ex: 2' })}
        ${campoMec('✨ Aplica efeito', 'use.addEffect', u.addEffect, 'Ex: Regeneração', { lista: 'bw-effects-datalist', titulo: 'Nome do efeito que o item aplica em quem usa' })}
        ${campoMec('⏳ Rodadas', 'use.addRounds', u.addRounds, '∞', { tipo: 'number' })}
        ${campoMec('🚫 Remove efeitos', 'use.removeEffects', u.removeEffects, 'Ex: Envenenado, Queimado', { titulo: 'Efeitos que o item remove (separe por vírgula)' })}
        ${campoMec('📝 Nota ao usar', 'use.note', u.note, 'Ex: ilumina 6m por 1h', { largo: true, titulo: 'Texto curto que aparece ao usar' })}
        <small class="objeto__largo">Bônus enquanto equipado (entram no 🧮 Calcular da ficha):</small>
        ${campoMec('🛡️ DEF', 'bonus.def', b.def, '0', { titulo: 'Ex: armadura +2' })}
        ${campoMec('💨 ESQ', 'bonus.esq', b.esq, '0', { titulo: 'Ex: botas +1, armadura pesada −1' })}
        ${campoMec('👁️ PP', 'bonus.pp', b.pp, '0')}
        ${campoMec('⚡ PA Máx', 'bonus.paMax', b.paMax, '0')}
        ${campoMec('🥾 Desl. (m)', 'bonus.speed', b.speed, '0')}
        <label class="objeto__marca"><input type="checkbox" ${u.consume === false ? '' : 'checked'} data-acao-mudar="ficha.mecGasta" data-arg="${arg}"> Gasta 1 ao usar</label>
        <small class="objeto__largo">Durabilidade: escreva "8/10" no campo Durab. para ganhar os botões − / ＋.</small>
      </div>` : ''}`;
  }

  // Um item: nome, quantidade, peso (se pesa), durabilidade, notas e mecânica
  function objeto(ref, idx, it, { pesa, cor, dicaNome, dicaNota, equipavel }) {
    const arg = p => `${ref}|${idx}|${p}`;
    const equipado = !!it.equipped;
    return html`<div class="objeto" data-cor="${cor}" data-equipado="${String(equipado)}">
      <div class="objeto__linha">
        ${equipavel ? html`<button type="button" class="btn btn--pequeno objeto__equipar ${equipado ? 'btn--primario' : ''} no-print" data-acao="ficha.invEquipar" data-arg="weightedItems|${idx}" aria-pressed="${String(equipado)}"
          title="${equipado ? 'Equipada: aparece em Ataques Básicos e no Simulador. Clique para guardar.' : 'Equipar (arma, catalisador, escudo...): vira um Ataque Básico no Simulador'}">${BW.ui.icone('espadas')} ${equipado ? 'Equipada' : 'Equipar'}</button>` : ''}
        <input class="entrada entrada--mini registro__nome" type="text" value="${it.name || ''}" title="${it.name || ''}" placeholder="${dicaNome}" aria-label="Nome do item"
          data-acao-digitar="ficha.invItem" data-arg="${arg('name')}" ${equipavel && equipado ? html`data-acao-mudar="ficha.redesenhar"` : ''}>
        <label class="objeto__mini" title="Quantidade"><span class="campo__rotulo">Qtd</span>
          <input class="entrada entrada--mini entrada--num bw-no-step" type="number" min="1" value="${it.qty}" aria-label="Quantidade" data-acao-digitar="ficha.invItem" data-arg="${arg('qty')}"></label>
        ${pesa ? html`<label class="objeto__mini" title="Peso"><span class="campo__rotulo">Peso</span>
          <input class="entrada entrada--mini objeto__curto" type="text" value="${it.weight ?? ''}" placeholder="Ex: 2kg" aria-label="Peso" data-acao-digitar="ficha.invItem" data-arg="${arg('weight')}"></label>` : ''}
        <label class="objeto__mini" title="Durabilidade (ex.: 8/10)"><span class="campo__rotulo">Durab.</span>
          <input class="entrada entrada--mini objeto__curto" type="text" value="${it.durability || ''}" placeholder="8/10" aria-label="Durabilidade" data-acao-digitar="ficha.invItem" data-arg="${arg('durability')}"></label>
        <button type="button" class="btn btn--pequeno btn--perigo btn--icone no-print" data-acao="ficha.invRemover" data-arg="${ref}|${idx}" aria-label="Remover item" title="Remover item">✕</button>
      </div>
      <input class="entrada entrada--mini" type="text" value="${it.notes || ''}" title="${it.notes || ''}" placeholder="${dicaNota}" aria-label="Notas do item" data-acao-digitar="ficha.invItem" data-arg="${arg('notes')}">
      ${mecanica(ref, idx, it)}
    </div>`;
  }

  function grupoItens({ titulo, dica, ref, itens, vazio, botao, ...opcoes }) {
    return html`<div class="estoque" data-cor="${opcoes.cor}">
      <div class="estoque__topo">
        <div><h4 class="ficha-subtitulo">${titulo}</h4><p class="ficha-legenda">${dica}</p></div>
        <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.invNovo" data-arg="${ref}">${botao}</button>
      </div>
      ${itens.length ? itens.map((it, i) => objeto(ref, i, it, opcoes)) : html`<p class="ficha-vazio">${vazio}</p>`}
    </div>`;
  }

  function mochila(bag, b) {
    const ref = `bag:${b}`;
    return html`<div class="estoque estoque--mochila" data-cor="verde">
      <div class="estoque__topo">
        <select class="entrada entrada--mini estoque__icone" aria-label="Tipo de compartimento" title="Tipo de compartimento" data-acao-mudar="ficha.mochila" data-arg="${b}|icon">
          ${ICONES_MOCHILA.map(ic => html`<option value="${ic}" ${(bag.icon || '🎒') === ic ? 'selected' : ''}>${ic}</option>`)}
        </select>
        <input class="entrada entrada--mini registro__nome" type="text" value="${bag.name || ''}" placeholder="Ex: Bolsa Extra, Carroça, Casa..." aria-label="Nome da mochila ou local" data-acao-digitar="ficha.mochila" data-arg="${b}|name">
        <span class="carga__selo" id="extra-bag-weight-${b}" data-estado="neutro" title="Peso dentro">${E.pesoMochila(bag)}</span>
        <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.invNovo" data-arg="${ref}">＋ Item</button>
        <button type="button" class="btn btn--pequeno btn--perigo btn--icone no-print" data-acao="ficha.mochilaRemover" data-arg="${b}" aria-label="Remover mochila ou local" title="Remover mochila / local">${BW.ui.icone('lixo')}</button>
      </div>
      <div class="estoque__opcoes">
        <label class="objeto__marca"><input type="checkbox" ${bag.countsCarry ? 'checked' : ''} data-acao-mudar="ficha.mochilaCarrega" data-arg="${b}"> Carregada no corpo (somar na carga)</label>
        <label class="objeto__mini"><span class="campo__rotulo">Cap. máx.</span>
          <input class="entrada entrada--mini objeto__curto" type="text" value="${bag.maxWeight || ''}" placeholder="Ex: 50 kg" aria-label="Capacidade máxima" data-acao-digitar="ficha.mochila" data-arg="${b}|maxWeight"></label>
      </div>
      ${(bag.items || []).length
        ? bag.items.map((it, i) => objeto(ref, i, it, { pesa: true, cor: 'verde', dicaNome: 'Nome do item...', dicaNota: 'Quantidade, conteúdo, notas...' }))
        : html`<p class="ficha-vazio">Compartimento vazio.</p>`}
    </div>`;
  }

  E.inventario = s => {
    const inv = s.inventoryData;
    const carry = calcCarryCapacityKg(s);
    const bags = inv.extraBags || [];
    const acoes = html`<button type="button" class="btn btn--pequeno" data-acao="ficha.mochilaNova" title="Adicionar outra bolsa, baú, veículo ou casa">＋ Nova Mochila / Local</button>
      <button type="button" class="btn btn--pequeno btn--primario" data-acao="ficha.loja" title="Comprar itens com as moedas da ficha">${BW.ui.icone('loja')} Loja</button>`;
    return html`<section id="sheet-sec-inventory" class="janela">
        <h3 class="janela__titulo"><span>${BW.ui.icone('mochila')} Inventário &amp; Mochilas</span><span class="janela__acoes no-print">${acoes}</span></h3>
        <div class="janela__corpo ficha-lista">
          ${cru(renderEffectsDatalist())}
          <div class="carga">
            ${seloCarga(carry)}
            <label class="objeto__mini"><span class="campo__rotulo">Moedas</span>
              <input class="entrada entrada--mini carga__moedas" type="text" value="${inv.coins || ''}" placeholder="Ex: 150 B$" aria-label="Moedas" data-acao-digitar="ficha.invMeta" data-arg="coins"></label>
            <label class="objeto__mini" title="Anotação livre do peso da mochila"><span class="campo__rotulo">${BW.ui.icone('balanca')} Mochila</span>
              <input class="entrada entrada--mini objeto__curto" type="text" value="${inv.bagWeight || ''}" placeholder="Ex: 12 / 25 kg" aria-label="Peso da mochila" data-acao-digitar="ficha.invMeta" data-arg="bagWeight"></label>
          </div>
          <div class="ficha-colunas ficha-colunas--2">
            ${grupoItens({ titulo: '🪶 Inventário Livre (itens leves / bolsos)', dica: 'Poções, pergaminhos, chaves, amuletos e consumíveis', ref: 'free', itens: inv.freeItems, vazio: 'Nenhum item livre cadastrado.', botao: '＋ Item Livre', pesa: false, cor: 'ciano', dicaNome: 'Nome do item leve', dicaNota: 'Efeito, cargas ou observação...' })}
            ${grupoItens({ titulo: '⚔️ Equipamentos & Mochila Principal', dica: 'Armas, armaduras, escudos, catalisadores e suprimentos', ref: 'weighted', itens: inv.weightedItems, vazio: 'Nenhuma arma, armadura ou equipamento cadastrado.', botao: '＋ Equipamento', pesa: true, equipavel: true, cor: 'ouro', dicaNome: 'Arma, Armadura, Catalisador...', dicaNota: 'Dano, DEF, bônus ou propriedades...' })}
          </div>
          ${bags.length ? html`<h4 class="ficha-subtitulo">${BW.ui.icone('mochila')} Mochilas Extras, Veículos, Casas &amp; Depósitos <span class="janela__conta">${bags.length}</span></h4>
            <div class="ficha-colunas ficha-colunas--mochilas">${bags.map(mochila)}</div>` : ''}
        </div>
      </section>
      <section class="janela">
        <h3 class="janela__titulo">${BW.ui.icone('livro')} Anotações de Campanha, Idiomas &amp; Sequelas</h3>
        <div class="janela__corpo">${P().caixaTexto(s.notes, 'ficha.texto', 'notes', 'Idiomas conhecidos, aliados, pactos, contratos e anotações de sessão...')}</div>
      </section>`;
  };

  // ------------------------------------------------------------------ Ataques Básicos
  // Os campos gravam o mesmo perfil de rolagem que o simulador usa (obj.roll).
  E.ataques = s => {
    const fontes = getSimSources(s).filter(x => x.group === 'weapons');
    const corpo = fontes.filter(x => x.listKey === 'basicAttacks');
    const armas = fontes.filter(x => x.listKey !== 'basicAttacks');
    const modAtr = k => calcBitsWorldModifier(s.attributes[k] ?? 5);
    const seletorAtr = (uid, campo, atual, rotulo) => html`<select class="entrada entrada--mini" aria-label="${rotulo}" data-acao-mudar="ficha.atqAtr" data-arg="${uid}|${campo}">
      <option value="">—</option>
      ${SIM_ATTRS.map(k => html`<option value="${k}" ${atual.length === 1 && atual[0] === k ? 'selected' : ''}>${k} ${formatMod(modAtr(k))}</option>`)}
      ${atual.length > 1 ? html`<option value="" selected disabled>${atual.join('+')}</option>` : ''}
    </select>`;
    const linha = (src, pos, total) => {
      const pr = getRollProfile(src);
      const uid = src.uid;
      const doCorpo = src.listKey === 'basicAttacks';
      const acerto = pr.hitAttrs.reduce((t, k) => t + modAtr(k), 0)
        + (pr.hitMastery ? getMasteryBonusFromLevel((s.masteries || []).find(m => m.name === pr.hitMastery)?.level) : 0)
        + num(pr.hitBonus);
      const dano = pr.dmgAttrs.reduce((t, k) => t + modAtr(k), 0) + num(pr.dmgBonus);
      return html`<div class="ataque" data-cor="${doCorpo ? 'rubi' : 'ouro'}">
        <div class="ataque__nome">
          ${doCorpo
            ? html`<input class="entrada entrada--mini registro__nome" type="text" value="${src.obj.name}" aria-label="Nome do ataque" data-acao-mudar="ficha.atqNome" data-arg="${uid}">`
            : html`<strong>${src.obj.name}</strong><small>${src.listKey === 'inv:weightedItems' ? 'equipada' : 'item equipado'}</small>`}
        </div>
        <label class="objeto__mini"><span class="campo__rotulo">Dano</span>
          <input class="entrada entrada--mini objeto__curto ataque__dado" type="text" value="${pr.dmgDice}" placeholder="1d8" aria-label="Dado de dano" data-acao-mudar="ficha.atqCampo" data-arg="${uid}|dmgDice"></label>
        <span class="mover no-print">
          <button type="button" class="mover__botao" data-acao="ficha.atqDado" data-arg="${uid}|1" aria-label="Subir dado" title="Sobe 1 passo de dado (1d2→1d4→…→1d12→2d8)">▲</button>
          <button type="button" class="mover__botao" data-acao="ficha.atqDado" data-arg="${uid}|-1" aria-label="Descer dado" title="Desce 1 passo de dado">▼</button>
        </span>
        <label class="objeto__mini"><span class="campo__rotulo">+ Atrib.</span>${seletorAtr(uid, 'dmgAttrs', pr.dmgAttrs, 'Atributo do dano')}</label>
        <label class="objeto__mini"><span class="campo__rotulo">Acerto</span>${seletorAtr(uid, 'hitAttrs', pr.hitAttrs, 'Atributo do acerto')}</label>
        <label class="objeto__mini ataque__maestria"><span class="campo__rotulo">Maestria</span>
          <select class="entrada entrada--mini" aria-label="Maestria" data-acao-mudar="ficha.atqCampo" data-arg="${uid}|hitMastery">
            <option value="">Nenhuma</option>
            ${(s.masteries || []).map(m => html`<option value="${m.name}" ${pr.hitMastery === m.name ? 'selected' : ''}>${m.name} (${formatMod(getMasteryBonusFromLevel(m.level))})</option>`)}
          </select></label>
        <label class="objeto__mini"><span class="campo__rotulo">Elemento</span>
          <select class="entrada entrada--mini" aria-label="Elemento" data-acao-mudar="ficha.atqCampo" data-arg="${uid}|element">${cru(simElementOptions(pr.element))}</select></label>
        <span class="ataque__soma" title="3d6 ${formatMod(acerto)} para acertar • dano ${pr.dmgDice || '0'} ${formatMod(dano)}">${BW.ui.icone('alvo')} ${formatMod(acerto)} · 💥 ${pr.dmgDice || '0'}${dano ? formatMod(dano) : ''}</span>
        <span class="ataque__acoes no-print">
          <button type="button" class="btn btn--pequeno btn--icone" data-acao="ficha.atqRolar" data-arg="${uid}" title="Rolar este ataque aqui" aria-label="Rolar ataque">${BW.ui.icone('dados')}</button>
          ${doCorpo
            ? html`${P().mover('basicAttacks', src.idx, s.basicAttacks.length)}
              <button type="button" class="btn btn--pequeno btn--perigo btn--icone" data-acao="ficha.atqRemover" data-arg="${src.idx}" aria-label="Remover ataque" title="Remover">✕</button>`
            : html`<button type="button" class="btn btn--pequeno btn--icone" data-acao="ficha.invEquipar" data-arg="${src.listKey.replace('inv:', '')}|${src.idx}" aria-label="Desequipar" title="Desequipar (volta para a mochila)">${BW.ui.icone('mochila')}</button>`}
        </span>
      </div>`;
    };
    return html`<section id="sheet-sec-basic-attacks" class="janela">
      <h3 class="janela__titulo"><span>${BW.ui.icone('espadas')} Ataques Básicos</span>
        <span class="janela__acoes no-print"><span class="janela__dica">Corpo + armas equipadas • vão direto para o Simulador</span>
          <button type="button" class="btn btn--pequeno" data-acao="ficha.atqNovo">＋ Ataque Corporal</button></span></h3>
      <div class="janela__corpo ficha-lista">
        <h4 class="ficha-subtitulo">${BW.ui.icone('espada')} Corpo (punhos, chutes, mordidas, garras...)</h4>
        ${corpo.length ? corpo.map((x, i) => linha(x, i, corpo.length)) : html`<p class="ficha-vazio">Nenhum ataque corporal. Use "＋ Ataque Corporal".</p>`}
        <h4 class="ficha-subtitulo">${BW.ui.icone('espada')} Armas equipadas (inventário)</h4>
        ${armas.length ? armas.map(x => linha(x, 0, 0)) : html`<p class="ficha-vazio">Nenhuma arma equipada. No Inventário, toque em ⚔️ Equipar ao lado de uma arma, catalisador ou escudo.</p>`}
      </div>
    </section>`;
  };

  // ------------------------------------------------------------------ Progressão
  E.progressao = s => {
    ensureSheetProgression(s);
    const p = s.progression;
    const lvl = Math.min(MAX_CHAR_LEVEL, Math.max(1, num(s.info.level) || 1));
    const exp = num(s.info.exp);
    const pronto = exp >= EXP_PER_LEVEL && lvl < MAX_CHAR_LEVEL;
    const valor = num(p.subclassValue);
    // Cada subclasse custa o próprio Valor: a compra é no Level Up, com o Valor já +1
    const aoAlcance = subclassesInReach(s, valor + 1);
    const maisBarata = subclassesInReach(s, Infinity).reduce((m, sc) => Math.min(m, getClassScore(sc)), Infinity);
    const falta = Number.isFinite(maisBarata) ? Math.max(1, maisBarata - valor) : 0;
    const principal = findProgressionClass(s.info.mainClass);
    const principalMitica = principal && isMythicClassObj(principal.obj);

    const classes = (p.classes || []).map(c => {
      const f = findProgressionClass(c.title);
      const mitica = f && isMythicClassObj(f.obj);
      return html`<span class="chip ${c.kind === 'main' ? 'chip--ouro' : ''} ${mitica ? 'chip--mitica' : ''}" title="${f ? getClassTypeLabel(f.obj) : 'Fora do grimório'}">
        ${f ? cru(renderIconHTML(f.obj.icon, c.kind === 'main' ? '⚔️' : '⚜️', 16)) : '❔'} ${c.title}
        <em>${c.level ? `Nv ${c.level}` : 'Nv ?'}${mitica ? ' • Mítica' : ''}</em>
      </span>`;
    });

    const statusSub = aoAlcance.length
      ? html`<p class="prog-status" data-ok="true" title="${aoAlcance.map(sc => `${sc.title} (${getClassScore(sc)})`).join(', ')}">${BW.ui.icone('emblema')} Pode adquirir subclasse ao subir para o Nv ${lvl + 1}: ${aoAlcance.length} ao alcance</p>`
      : html`<p class="prog-status">${BW.ui.icone('tempo')} ${falta ? `Nenhuma subclasse ao alcance: a mais barata custa ${maisBarata} (faltam ${falta} nível(is))` : 'Nenhuma subclasse disponível no grimório'}</p>`;

    const historico = (p.log || []).slice().reverse().slice(0, 8).map(e => html`<li>
      <strong>Nv ${e.to}</strong> — ❤️ +${e.hp?.total ?? 0} HP (${e.hp?.label || ''}) • 💧 +${e.mp?.total ?? 0} MP (${e.mp?.label || ''})
      ${(e.points || []).length ? ` • ${(e.points || []).map(g => `+${g.amount} ${pointKindLabel(g.kind)}`).join(', ')}` : ''}
      ${e.subclass ? ` • ⚜️ ${e.subclass}` : ''}
      <small>${e.date || ''}</small>
    </li>`);

    return html`<section id="sheet-sec-progress" class="janela">
      <h3 class="janela__titulo">${BW.ui.icone('grafico')} Progressão</h3>
      <div class="janela__corpo ficha-lista">
        <div class="prog-topo">
          <div class="prog-nivel" title="Nível atual">
            <span class="rotulo">Nível</span>
            <span class="cristal cristal--g"><b>${lvl}</b></span>
            <small>de ${MAX_CHAR_LEVEL}</small>
          </div>
          <div class="prog-exp">
            <div class="prog-exp__topo"><span class="rotulo">${BW.ui.icone('brilho')} Experiência</span><span class="ficha-legenda">Todo nível exige <strong>${EXP_PER_LEVEL} EXP</strong></span></div>
            <div class="medidor">${C.Barra({ atual: exp, max: EXP_PER_LEVEL, tipo: 'exp', id: 'prog-exp-barra' })}<span class="medidor__num" id="prog-exp-num">${exp}/${EXP_PER_LEVEL}</span></div>
            <div class="prog-exp__ctrl no-print">
              <input class="entrada entrada--mini entrada--num bw-no-step" type="number" value="${exp}" aria-label="EXP atual" title="EXP atual" data-acao-mudar="ficha.exp">
              ${[5, 10, 25, 50].map(v => html`<button type="button" class="btn btn--pequeno" data-acao="ficha.expSomar" data-arg="${v}">+${v}</button>`)}
              <button type="button" class="btn btn--pequeno btn--perigo" data-acao="ficha.expSomar" data-arg="-5">−5</button>
            </div>
            <p class="ficha-legenda no-print">EXP ganha também vira Pontos de Maestria livres • o excedente acima de ${EXP_PER_LEVEL} passa para o próximo nível</p>
          </div>
          <div class="prog-acao no-print">
            ${lvl >= MAX_CHAR_LEVEL
              ? html`<p class="prog-status" data-ok="true">${BW.ui.icone('grimorio')} Nível Máximo<br><small>Próximo passo: Ascensão de Personagem</small></p>`
              : html`<button type="button" class="btn ${pronto ? 'btn--primario' : ''} prog-acao__subir" id="prog-subir" data-acao="ficha.subirNivel" data-pronto="${String(pronto)}">
                  ${BW.ui.icone('subir')} Subir para o Nível ${lvl + 1}
                  <small id="prog-subir-falta">${pronto ? 'EXP suficiente!' : `faltam ${Math.max(0, EXP_PER_LEVEL - exp)} EXP`}</small>
                </button>`}
            ${p.undo ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.desfazerNivel" title="Volta a ficha para como estava antes do último Level Up">↩ Desfazer último Level Up</button>` : ''}
          </div>
        </div>

        <div class="ficha-colunas ficha-colunas--3">
          <div class="registro" data-cor="lavanda">
            <h4 class="ficha-subtitulo">${BW.ui.icone('emblema')} Valor de Subclasse</h4>
            <div class="registro__linha">
              <input class="entrada entrada--mini entrada--num registro__curto" type="number" value="${valor}" aria-label="Valor de Subclasse" title="Sobe +1 a cada nível. Adquirir uma subclasse gasta o Valor dela (Mítica: −1 a mais)." data-acao-digitar="ficha.progNumero" data-arg="subclassValue">
              <span class="ficha-legenda">disponível</span>
            </div>
            ${statusSub}
            <p class="ficha-legenda">+1 por nível. Cada subclasse custa o próprio Valor (está no cartão dela); ao adquirir, gasta esse custo. Classe Mítica: começa em −1${principalMitica ? html` <strong>(sua classe principal é Mítica)</strong>` : ''}; pegar subclasse Mítica depois também reduz −1.${p.valueEstimated ? html` <strong class="prog-aviso">Valor estimado: confira com o Mestre.</strong>` : ''}</p>
          </div>

          <div class="registro" data-cor="ouro">
            <h4 class="ficha-subtitulo">${BW.ui.icone('alvo')} Pontos de Habilidade a gastar</h4>
            ${['tech', 'spell', 'free'].map(k => html`<div class="registro__linha">
              <span class="registro__nome">${pointKindLabel(k, true)}</span>
              <span class="pontos__ctrl">
                <button type="button" class="btn btn--pequeno btn--icone no-print" data-acao="ficha.progPontos" data-arg="${k}|-1" aria-label="Gastar 1 ponto" title="Gastar 1 ponto">−</button>
                <strong class="prog-ponto" data-zero="${String(!(p.points[k] > 0))}">${p.points[k]}</strong>
                <button type="button" class="btn btn--pequeno btn--icone no-print" data-acao="ficha.progPontos" data-arg="${k}|1" aria-label="Adicionar 1 ponto" title="Adicionar 1 ponto (Mestre)">+</button>
              </span>
            </div>`)}
            <p class="ficha-legenda">Criar skill em slot vazio: 1 ponto. Evoluir slot: E→D 1, D→C 1, C→B 2, B→A 3.</p>
          </div>

          <div class="registro" data-cor="ciano">
            <h4 class="ficha-subtitulo">${BW.ui.icone('livro')} Classes Adquiridas</h4>
            <p class="ficha-ident__chips">${classes.length ? classes : html`<span class="ficha-vazio">Escolha a classe principal na Identidade.</span>`}</p>
            <div class="registro__linha">
              <span class="registro__nome" title="Toda EXP ganha pelo personagem vira Pontos de Maestria livres. Aloque na seção Maestrias.">${BW.ui.icone('martelo')} Pontos de Maestria livres</span>
              <button type="button" class="btn btn--pequeno btn--primario" data-acao="ficha.irMaestrias" title="Ir para Maestrias">${num(p.masteryPoints)} ➜</button>
            </div>
          </div>
        </div>

        ${historico.length ? html`<details class="prog-log">
          <summary>${BW.ui.icone('pergaminho')} Histórico de Level Up (${p.log.length})</summary>
          <ul>${historico}</ul>
        </details>` : ''}
      </div>
    </section>`;
  };

  // ------------------------------------------------------------------ Galeria da História
  E.galeria = s => {
    const lista = Array.isArray(s.storyImages) ? s.storyImages : [];
    return html`<div class="galeria">
      <div class="galeria__topo">
        <h4 class="ficha-subtitulo">${BW.ui.icone('imagem')} Imagens &amp; GIFs da História <span class="janela__conta">${lista.length}</span></h4>
        <label class="btn btn--pequeno no-print">＋ Adicionar Imagem / GIF<input type="file" accept="image/*" multiple hidden data-acao-mudar="ficha.galeriaEnviar"></label>
      </div>
      ${lista.length === 0
        ? html`<p class="ficha-vazio no-print">Ilustre a história: mapas, cenas, lembranças, retratos de NPCs... GIFs ficam animados.</p>`
        : html`<div class="galeria__grade">${lista.map((it, i) => {
            const src = sanitizeImageSrc(it.image);
            return html`<figure class="galeria__item">
              ${src
                ? html`<button type="button" class="galeria__ver" data-acao="ficha.galeriaVer" data-arg="${i}" title="Clique para ampliar"><img src="${src}" alt="${it.caption || 'Imagem da história'}"></button>`
                : html`<div class="galeria__falta">Imagem indisponível</div>`}
              <figcaption>
                <input class="entrada entrada--mini" type="text" value="${it.caption || ''}" placeholder="Legenda..." aria-label="Legenda" data-acao-digitar="ficha.galeriaLegenda" data-arg="${i}">
                <span class="mover no-print">
                  <button type="button" class="mover__botao" data-acao="ficha.galeriaMover" data-arg="${i}|-1" ${i === 0 ? 'disabled' : ''} aria-label="Mover para trás" title="Mover para trás">◀</button>
                  <button type="button" class="mover__botao" data-acao="ficha.galeriaMover" data-arg="${i}|1" ${i === lista.length - 1 ? 'disabled' : ''} aria-label="Mover para frente" title="Mover para frente">▶</button>
                </span>
                <button type="button" class="btn btn--pequeno btn--perigo btn--icone no-print" data-acao="ficha.galeriaRemover" data-arg="${i}" aria-label="Remover imagem" title="Remover">✕</button>
              </figcaption>
            </figure>`;
          })}</div>`}
    </div>`;
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const partes = arg => String(arg).split('|');
  // "uid|campo": o campo é sempre o último pedaço
  const ultimo = arg => { const i = String(arg).lastIndexOf('|'); return [arg.slice(0, i), arg.slice(i + 1)]; };
  const NUMERICOS = new Set(['qty']);

  // Inventário
  A('ficha.invMeta', (prop, el) => updateInventoryMeta(prop, el.value));
  A('ficha.invItem', (arg, el) => {
    const [ref, i, prop] = partes(arg);
    const val = NUMERICOS.has(prop) ? Number(el.value) : el.value;
    if (ref === 'free') updateInventoryFreeItem(Number(i), prop, val);
    else if (ref === 'weighted') updateInventoryWeightedItem(Number(i), prop, val);
    else updateInventoryExtraBagItem(Number(ref.slice(4)), Number(i), prop, val);
  });
  A('ficha.invNovo', ref => {
    if (ref === 'free') addInventoryFreeItem();
    else if (ref === 'weighted') addInventoryWeightedItem();
    else addInventoryExtraBagItem(Number(ref.slice(4)));
  });
  A('ficha.invRemover', arg => {
    const [ref, i] = partes(arg);
    if (ref === 'free') removeInventoryFreeItem(Number(i));
    else if (ref === 'weighted') removeInventoryWeightedItem(Number(i));
    else removeInventoryExtraBagItem(Number(ref.slice(4)), Number(i));
  });
  A('ficha.invEquipar', arg => { const [lista, i] = partes(arg); toggleInventoryEquipped(lista, Number(i)); });
  A('ficha.loja', () => openShopModal());
  A('ficha.mochilaNova', () => addInventoryExtraBag());
  A('ficha.mochilaRemover', b => removeInventoryExtraBag(Number(b)));
  A('ficha.mochila', (arg, el) => { const [b, prop] = partes(arg); updateInventoryExtraBagMeta(Number(b), prop, el.value); });
  A('ficha.mochilaCarrega', (b, el) => updateInventoryExtraBagMeta(Number(b), 'countsCarry', el.checked));

  // Mecânica do item
  A('ficha.mec', arg => { const [ref, i] = partes(arg); toggleItemMech(ref, Number(i)); });
  A('ficha.mecDur', arg => { const [ref, i, d] = partes(arg); adjustItemDurability(ref, Number(i), Number(d)); });
  A('ficha.mecUsar', arg => { const [ref, i] = partes(arg); useInventoryItem(ref, Number(i)); });
  A('ficha.mecCampo', (arg, el) => { const [ref, i, prop] = partes(arg); updateItemMech(ref, Number(i), prop, el.value); });
  A('ficha.mecTipo', (arg, el) => { const [ref, i] = partes(arg); updateItemMech(ref, Number(i), 'kind', el.value); renderCharacterSheetView(); });
  A('ficha.mecGasta', (arg, el) => { const [ref, i] = partes(arg); updateItemMech(ref, Number(i), 'use.consume', el.checked); });

  // Ataques Básicos
  A('ficha.atqNovo', () => addBasicAttack());
  A('ficha.atqRemover', i => removeBasicAttack(Number(i)));
  A('ficha.atqNome', (uid, el) => setBasicAttackName(uid, el.value));
  A('ficha.atqCampo', (arg, el) => { const [uid, campo] = ultimo(arg); setRollField(uid, campo, el.value); });
  A('ficha.atqAtr', (arg, el) => { const [uid, campo] = ultimo(arg); setRollSingleAttr(uid, campo, el.value); });
  A('ficha.atqDado', arg => { const [uid, d] = ultimo(arg); stepRollDice(uid, Number(d)); });
  A('ficha.atqRolar', uid => rollSimSourceInPlace(uid));

  // Progressão
  A('ficha.exp', (_, el) => updateSheetExp(el.value));
  A('ficha.expSomar', d => addSheetExp(Number(d)));
  A('ficha.desfazerNivel', () => undoLastLevelUp());
  A('ficha.progNumero', (prop, el) => updateProgressionNumber(prop, el.value));
  A('ficha.progPontos', arg => { const [k, d] = partes(arg); adjustProgressionPoints(k, Number(d)); });
  A('ficha.irMaestrias', () => scrollSheetSection('sheet-sec-comp'));

  // Galeria da História
  A('ficha.galeriaEnviar', (_, el, ev) => handleStoryImageUpload(ev));
  A('ficha.galeriaVer', i => openStoryImageViewer(Number(i)));
  A('ficha.galeriaLegenda', (i, el) => updateStoryImageCaption(Number(i), el.value));
  A('ficha.galeriaMover', arg => { const [i, d] = partes(arg); moveStoryImage(Number(i), Number(d)); });
  A('ficha.galeriaRemover', i => removeStoryImage(Number(i)));
})();
