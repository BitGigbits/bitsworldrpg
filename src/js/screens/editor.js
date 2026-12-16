// =========================================================================
// TELA: EDITOR DO MESTRE (#editor-modal)
// Partes que mudam conforme o registro: dados mecânicos (classe, subclasse,
// raça), tabela de atributos, habilidades, sub-raças e o formulário guiado de
// mecânica (efeitos). Os campos fixos (título, imagem, textos) estão no HTML;
// abrir, salvar e a imagem continuam em grimoire.js / app.js.
//
//   BW.telas.editor.desenhar(capId)   redesenha todas as partes
//   BW.telas.editor.efeitos(caminho, escopo)  formulário de efeitos (HTML)
//
// O estado é o mesmo de antes (storage.js): currentEditingMechData,
// currentEditingAttrTable, currentEditingSkills, currentEditingSubraces.
// Cada campo aponta para o dado por um caminho curto, no data-arg:
//   m       mecânica da raça (currentEditingMechData.effects)
//   h:i     habilidade base i
//   r:i     sub-raça i            (efeitos em mechanicalData.effects)
//   s:i:j   habilidade j da sub-raça i
// Desenhar não cria nada: "mechanics" só nasce quando o Mestre mexe
// (um "{}" salvo quer dizer "o Mestre tirou tudo de propósito").
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const $ = id => document.getElementById(id);
  const E = BW.telas.editor = {};

  const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
  const ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const PASSOS_AFINIDADE = [
    { val: 0, label: 'Neutro (0)' },
    { val: -1, label: 'Fraqueza (-1)' },
    { val: 0.5, label: 'Meia-Resist. (+0.5)' },
    { val: 1, label: 'Resistência (+1)' },
    { val: 2, label: 'Resist. Sup. (+2)' },
    { val: 3, label: 'Nulificação (+3)' },
    { val: 4, label: 'Absorção (+4)' }
  ];
  E.TABELA_RACA = [
    'Pontos de Vida (HP)', 'Pontos de Mana (MP)', 'Força (FOR)', 'Vitalidade (VIT)', 'Agilidade (AGI)',
    'Destreza (DES)', 'Inteligência (INT)', 'Mentalidade (MEN)', 'Conhecimento (CON)', 'Sorte (SOR)'
  ];
  E.tabelaRacaPadrao = () => E.TABELA_RACA.map((attr, i) => ({ attr, bonus: i < 2 ? '+2' : '+0' }));

  const capitulo = () => $('edit-section-id')?.value || '';
  // Escopo da mecânica das habilidades pelo capítulo: classe, raça ou nenhum
  E.escopoHabilidades = () => (capitulo() === 'classes' ? 'class' : capitulo() === 'racas' ? 'race' : '');

  // ------------------------------------------------------------------ caminhos
  function habilidade(c) {
    const p = c.split(':');
    if (p[0] === 'h') return currentEditingSkills[Number(p[1])];
    if (p[0] === 's') return (currentEditingSubraces[Number(p[1])]?.skills || [])[Number(p[2])];
    return null;
  }
  // Lê os efeitos sem criar nada
  function efeitosLer(c) {
    if (c === 'm') return bwFxOfRace({ mechanicalData: currentEditingMechData });
    if (c.startsWith('r:')) return bwFxOfRace(currentEditingSubraces[Number(c.slice(2))]);
    return bwFxOfSkill(habilidade(c));
  }
  // Garante o objeto de efeitos (só quando o Mestre mexe)
  function efeitosGarantir(c) {
    if (c === 'm') return bwFxEnsure(currentEditingMechData, 'effects');
    if (c.startsWith('r:')) return bwFxEnsure(bwFxEnsure(currentEditingSubraces[Number(c.slice(2))], 'mechanicalData'), 'effects');
    return bwFxEnsure(habilidade(c), 'mechanics');
  }
  function redesenharDe(c) {
    if (c === 'm') E.mecanica(capitulo());
    else if (c.startsWith('h:')) E.habilidades();
    else E.subracas();
  }

  // ------------------------------------------------------------------ efeitos (formulário guiado)
  const numero = (acao, arg, valor, rotulo, extra = {}) => html`<input type="number" class="entrada entrada--mini entrada--num bw-step efeito__num" value="${Number(valor) || 0}" ${extra.min !== undefined ? html`min="${extra.min}"` : ''} data-acao-mudar="${acao}" data-arg="${arg}" aria-label="${rotulo}">`;
  const linha = (c, chave, rotulo, corpo) => html`<div class="efeito">
    <span class="efeito__nome">${rotulo}</span>
    <div class="efeito__corpo">${corpo}</div>
    <button type="button" class="btn btn--pequeno btn--icone btn--perigo efeito__tirar" data-acao="editor.fxTirar" data-arg="${c}|${chave}" title="Remover efeito" aria-label="Remover efeito ${rotulo.replace(/^\S+\s/, '')}">✕</button>
  </div>`;

  E.efeitos = (c, escopo) => {
    const fx = efeitosLer(c);
    const tipos = BW_FX_TYPES.filter(t => t.scope === 'all' || escopo === 'class');
    const L = [];
    if (fx.attrs) L.push(linha(c, 'attrs', '💪 Atributos', ATRIBUTOS.map(k => html`<label class="efeito__mini">${k}${numero('editor.fxAttr', `${c}|${k}`, fx.attrs[k], `${k}`)}</label>`)));
    if (Array.isArray(fx.superior)) L.push(linha(c, 'superior', '💠 Elemento Superior', html`
      ${fx.superior.map((s, i) => html`<span class="efeito__item">
        <input type="text" class="entrada entrada--mini efeito__texto" value="${s.name || ''}" placeholder="Ex.: Energia Negativa" data-acao-mudar="editor.fxItem" data-arg="${c}|superior|${i}|name|texto" aria-label="Nome do elemento superior">
        <label class="efeito__mini">Ctrl${numero('editor.fxItem', `${c}|superior|${i}|control|num`, s.control, 'Controle')}</label>
        <select class="entrada entrada--mini efeito__lista" data-acao-mudar="editor.fxItem" data-arg="${c}|superior|${i}|affinity|texto" aria-label="Afinidade">${BW_FX_AFFINITIES.map(a => html`<option ${a === (s.affinity || 'Neutro') ? 'selected' : ''}>${a}</option>`)}</select>
        <button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="editor.fxItemTirar" data-arg="${c}|superior|${i}" aria-label="Remover este elemento">−</button>
      </span>`)}
      <button type="button" class="btn btn--pequeno" data-acao="editor.fxItemNovo" data-arg="${c}|superior">＋ elemento</button>`));
    if (fx.advantage !== undefined) L.push(linha(c, 'advantage', '🌟 Vantagem', html`<input type="text" list="bw-fx-adv-list" class="entrada entrada--mini efeito__texto" value="${fx.advantage || ''}" placeholder="Nome da vantagem" data-acao-mudar="editor.fxTexto" data-arg="${c}|advantage" aria-label="Vantagem">`));
    if (fx.socialPoints !== undefined) L.push(linha(c, 'socialPoints', '🗣️ Pontos Sociais', html`${numero('editor.fxNum', `${c}|socialPoints`, fx.socialPoints, 'Pontos sociais', { min: 0 })}<small class="efeito__nota">o jogador distribui (máx. +6)</small>`));
    if (fx.socialFixed) L.push(linha(c, 'socialFixed', '🔒 Social Fixo', html`${Object.keys(BW_FX_SOCIAL).map(k => html`<label class="efeito__mini">${BW_FX_SOCIAL[k]}<input type="text" class="entrada entrada--mini entrada--num efeito__num" value="${fx.socialFixed[k] ?? ''}" placeholder="—" data-acao-mudar="editor.fxSocial" data-arg="${c}|${k}" aria-label="${BW_FX_SOCIAL[k]} fixo"></label>`)}<small class="efeito__nota">vazio = livre</small>`));
    if (fx.attrSwing) L.push(linha(c, 'attrSwing', '🎲 +2/−2 Aleatório', html`<small class="efeito__nota">+2 em 1 atributo aleatório e −2 em outro, rolado na criação</small>`));
    if (fx.hpPerLevel !== undefined) L.push(linha(c, 'hpPerLevel', '❤️ HP por Nível', html`${numero('editor.fxNum', `${c}|hpPerLevel`, fx.hpPerLevel, 'HP por nível')}<small class="efeito__nota">a cada nível subido (o do Nv 1 fica na tabela de atributos)</small>`));
    if (Array.isArray(fx.slots)) L.push(linha(c, 'slots', '📦 Slots Extras', html`
      ${fx.slots.map((sl, i) => html`<span class="efeito__item">
        <select class="entrada entrada--mini efeito__lista" data-acao-mudar="editor.fxItem" data-arg="${c}|slots|${i}|kind|texto" aria-label="Tipo de slot"><option value="spell" ${sl.kind === 'spell' ? 'selected' : ''}>Magia</option><option value="tech" ${sl.kind === 'tech' ? 'selected' : ''}>Técnica</option></select>
        <select class="entrada entrada--mini entrada--rank" data-acao-mudar="editor.fxItem" data-arg="${c}|slots|${i}|rank|texto" aria-label="Rank do slot">${RANKS.map(r => html`<option ${r === sl.rank ? 'selected' : ''}>${r}</option>`)}</select>
        <button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="editor.fxItemTirar" data-arg="${c}|slots|${i}" aria-label="Remover este slot">−</button>
      </span>`)}
      <button type="button" class="btn btn--pequeno" data-acao="editor.fxItemNovo" data-arg="${c}|slots">＋ slot</button>`));
    if (escopo === 'class') {
      if (fx.ctrl) L.push(linha(c, 'ctrl', '🔮 Controle à Escolha', html`<label class="efeito__mini">pontos${numero('editor.fxSub', `${c}|ctrl|n`, fx.ctrl.n, 'Pontos de controle', { min: 1 })}</label><label class="efeito__mini">até N elementos${numero('editor.fxSub', `${c}|ctrl|maxEls`, fx.ctrl.maxEls, 'Máximo de elementos', { min: 1 })}</label>`));
      if (fx.resist) L.push(linha(c, 'resist', '🛡️ Resistência à Escolha', html`<label class="efeito__mini">elementos${numero('editor.fxSub', `${c}|resist|n`, fx.resist.n, 'Elementos', { min: 1 })}</label><small class="efeito__nota">só afinidade, sem controle</small>`));
      if (fx.extraWeaponMasteries !== undefined) L.push(linha(c, 'extraWeaponMasteries', '⚔️ Maestrias de Arma Extras', numero('editor.fxNum', `${c}|extraWeaponMasteries`, fx.extraWeaponMasteries, 'Maestrias de arma extras', { min: 0 })));
      if (fx.masteryUp) L.push(linha(c, 'masteryUp', '⬆️ Maestria de Arma no Nv 2', html`<small class="efeito__nota">o jogador escolhe 1 maestria de arma que começa no Nível 2</small>`));
    }
    const livres = tipos.filter(t => t.key === 'superior' || t.key === 'slots' || fx[t.key] === undefined || fx[t.key] === false);
    return html`<div class="efeitos">
      ${L.length ? L : html`<p class="editor__vazio">Sem efeito automático: o app só mostra o texto.</p>`}
      <select class="entrada entrada--mini efeitos__novo" data-acao-mudar="editor.fxNovo" data-arg="${c}" aria-label="Adicionar efeito mecânico">
        <option value="">＋ efeito…</option>
        ${livres.map(t => html`<option value="${t.key}">${t.label}</option>`)}
      </select>
    </div>`;
  };

  const blocoEfeitos = (c, escopo, rotulo) => {
    const n = Object.keys(efeitosLer(c)).length;
    return html`<details class="editor__efeitos" ${n ? 'open' : ''}>
      <summary>⚙️ ${rotulo}${n ? ` (${n} efeito${n > 1 ? 's' : ''})` : ''}</summary>
      ${E.efeitos(c, escopo)}
    </details>`;
  };

  // ------------------------------------------------------------------ dados mecânicos do capítulo
  const campoMec = (rotulo, prop, valor, tipo = 'num', dica = '', extra = {}) => html`<label class="campo" ${dica ? html`title="${dica}"` : ''}>
    <span class="campo__rotulo">${rotulo}</span>
    ${tipo === 'texto'
      ? html`<input type="text" class="entrada entrada--num" value="${valor}" data-acao-digitar="editor.mec" data-arg="${prop}|texto">`
      : html`<input type="number" class="entrada entrada--num bw-step" value="${valor}" ${extra.min !== undefined ? html`min="${extra.min}"` : ''} ${extra.max !== undefined ? html`max="${extra.max}"` : ''} data-acao-mudar="editor.mec" data-arg="${prop}|${tipo}">`}
  </label>`;

  const rascunho = () => html`<label class="marca editor__rascunho">
    <input type="checkbox" ${currentEditingMechData && currentEditingMechData.draft ? 'checked' : ''} data-acao-mudar="editor.rascunho">
    <span>🚧 <strong>Em escrita (rascunho)</strong>: aparece no livro para referência, mas não pode ser escolhida na criação, no Gerador nem no Level Up.</span>
  </label>`;

  E.mecanica = capId => {
    const caixa = $('structured-mechanical-editor');
    if (!caixa) return;
    let corpo = '';
    if (capId === 'classes') {
      if (!currentEditingMechData) currentEditingMechData = { hpBase: 10, mpBase: 10, defBase: 10, esqBase: 10, extraMasteries: 0, attrs: { FOR: 0, VIT: 0, AGI: 0, DES: 0, INT: 0, MEN: 0, CON: 0, SOR: 0 } };
      const md = currentEditingMechData;
      corpo = html`<h4 class="janela__titulo">⚙️ Dados mecânicos da classe <span class="janela__dica">Wizard e ficha leem daqui</span></h4>
        <div class="janela__corpo editor__pilha">
          <div class="editor__grade editor__grade--5">
            ${campoMec('HP base (+VIT)', 'hpBase', md.hpBase ?? 10)}
            ${campoMec('MP base (+MEN)', 'mpBase', md.mpBase ?? 10)}
            ${campoMec('DEF base', 'defBase', md.defBase ?? 10)}
            ${campoMec('ESQ base', 'esqBase', md.esqBase ?? 10)}
            ${campoMec('Maestrias extras', 'extraMasteries', md.extraMasteries ?? 0, 'num', '', { min: 0 })}
          </div>
          <div class="editor__grade editor__grade--8">
            ${ATRIBUTOS.map(k => html`<label class="campo"><span class="campo__rotulo editor__centro">+${k}</span>
              <input type="number" class="entrada entrada--num bw-step" value="${md.attrs?.[k] ?? 0}" data-acao-mudar="editor.mecAttr" data-arg="${k}"></label>`)}
          </div>
          ${rascunho()}
        </div>`;
    } else if (capId === 'subclasses') {
      corpo = html`<h4 class="janela__titulo">⚙️ Situação da subclasse</h4><div class="janela__corpo">${rascunho()}</div>`;
    } else if (capId === 'racas') {
      if (!currentEditingMechData) currentEditingMechData = { speed: '2m', basePP: 8, isUndead: false, hasATP: false, birthResistCount: 1, birthWeaknessCount: 1, affinities: {} };
      const md = currentEditingMechData;
      if (!md.affinities) md.affinities = {};
      if (typeof md.birthResistCount !== 'number') md.birthResistCount = 1;
      if (typeof md.birthWeaknessCount !== 'number') md.birthWeaknessCount = 1;
      const elementos = [...BASE_ELEMENTS_LIST, { id: 'fisico', name: 'Físico', icon: '🗡️', physical: true }];
      corpo = html`<h4 class="janela__titulo">🧬 Dados mecânicos da raça <span class="janela__dica">Wizard, Gerador e Level Up leem daqui</span></h4>
        <div class="janela__corpo editor__pilha">
          <div class="editor__grade editor__grade--6">
            ${campoMec('Deslocamento', 'speed', md.speed || '2m', 'texto')}
            ${campoMec('PP base', 'basePP', md.basePP ?? 8)}
            ${campoMec('Nasc. resist.', 'birthResistCount', md.birthResistCount ?? 1, 'cont', 'Quantas resistências de nascença o Wizard rola para esta raça', { min: 0, max: 10 })}
            ${campoMec('Nasc. fraq.', 'birthWeaknessCount', md.birthWeaknessCount ?? 1, 'cont', 'Quantas fraquezas de nascença o Wizard rola para esta raça', { min: 0, max: 10 })}
            <label class="marca"><input type="checkbox" ${md.hasATP ? 'checked' : ''} data-acao-mudar="editor.mecMarca" data-arg="hasATP"> Barra ATP</label>
            <label class="marca"><input type="checkbox" ${md.isUndead ? 'checked' : ''} data-acao-mudar="editor.mecMarca" data-arg="isUndead"> Morto-vivo (base)</label>
          </div>
          <h5 class="editor__subtitulo">🔥 Afinidades elementais fixas da raça <span class="janela__dica">opcional, somadas à nascença</span></h5>
          <div class="editor__afinidades">
            ${elementos.map(el => {
              const atual = md.affinities?.[el.id] || { step: 0, control: 0 };
              return html`<div class="editor__afinidade">
                <span class="editor__elemento">${el.physical ? el.icon : cru(renderElementIconHTML(el, 16))} ${el.name}</span>
                <select class="entrada entrada--mini" data-acao-mudar="editor.afinidade" data-arg="${el.id}|step" aria-label="Afinidade a ${el.name}">
                  ${PASSOS_AFINIDADE.map(op => html`<option value="${op.val}" ${Number(atual.step || 0) === op.val ? 'selected' : ''}>${op.label}</option>`)}
                </select>
                ${el.physical
                  ? html`<small class="efeito__nota">sem Controle (só afinidade)</small>`
                  : html`<label class="efeito__mini">Ctrl<input type="number" class="entrada entrada--mini entrada--num bw-step efeito__num" value="${atual.control || 0}" data-acao-mudar="editor.afinidade" data-arg="${el.id}|control" aria-label="Controle de ${el.name}"></label>`}
              </div>`;
            })}
          </div>
          <h5 class="editor__subtitulo">⚙️ Mecânica da raça <span class="janela__dica">aplicada pelo Wizard, Gerador e Level Up</span></h5>
          ${E.efeitos('m', 'race')}
        </div>`;
    }
    caixa.classList.toggle('hidden', !corpo);
    caixa.innerHTML = String(corpo);
  };

  // ------------------------------------------------------------------ tabela de atributos
  E.atributos = () => {
    const grade = $('race-attr-editor-grid');
    if (!grade) return;
    if (!currentEditingAttrTable || !currentEditingAttrTable.length) {
      grade.innerHTML = String(html`<p class="editor__vazio">Sem tabela de bônus de atributos (use "Preencher 10 linhas" se estiver criando uma Raça).</p>`);
      return;
    }
    grade.innerHTML = String(currentEditingAttrTable.map((row, i) => html`<label class="campo">
      <span class="campo__rotulo editor__corta" title="${row.attr}">${row.attr}</span>
      <input type="text" class="entrada entrada--num" value="${row.bonus}" data-acao-digitar="editor.tabela" data-arg="${i}">
    </label>`).join(''));
  };

  // ------------------------------------------------------------------ habilidades
  function cartaoHabilidade(c, sk, tom) {
    const icone = sanitizeImageSrc(sk.icon);
    const escopo = E.escopoHabilidades();
    return html`<article class="editor-hab" data-tom="${tom}">
      <div class="editor-hab__icone">
        <div class="editor-hab__moldura">${icone ? html`<img src="${icone}" alt="">` : html`<span aria-hidden="true">⚔️</span>`}</div>
        <label class="btn btn--pequeno">🖼️ Ícone<input type="file" accept="image/*" class="hidden" data-acao-mudar="editor.habIcone" data-arg="${c}"></label>
        ${icone ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="editor.habIconeLimpar" data-arg="${c}">Limpar</button>` : ''}
      </div>
      <div class="editor-hab__corpo">
        <div class="editor-hab__linha">
          <label class="campo editor-hab__nome"><span class="campo__rotulo">Nome da habilidade *</span>
            <input type="text" class="entrada entrada--mini" value="${sk.name || ''}" placeholder="Ex: Bola de Fogo" data-acao-digitar="editor.hab" data-arg="${c}|name"></label>
          <label class="campo"><span class="campo__rotulo">Rank</span>
            <select class="entrada entrada--mini entrada--rank" data-acao-mudar="editor.hab" data-arg="${c}|rank">${RANKS.map(r => html`<option value="${r}" ${(sk.rank || 'E').toUpperCase() === r ? 'selected' : ''}>${r}</option>`)}</select></label>
          <label class="campo editor-hab__tipo"><span class="campo__rotulo">Tipo / tag</span>
            <input type="text" class="entrada entrada--mini" value="${sk.type || ''}" placeholder="Ex: Habilidade Inata" data-acao-digitar="editor.hab" data-arg="${c}|type"></label>
          <button type="button" class="btn btn--icone btn--perigo editor-hab__tirar" data-acao="editor.habTirar" data-arg="${c}" title="Remover habilidade" aria-label="Remover habilidade ${sk.name || ''}">🗑️</button>
        </div>
        <input type="text" class="entrada entrada--mini" value="${sk.icon || ''}" placeholder="Ou cole o endereço (URL) do ícone da habilidade..." data-acao-digitar="editor.hab" data-arg="${c}|icon" aria-label="Endereço do ícone">
        <textarea class="entrada entrada--texto bw-no-autosize" rows="2" placeholder="Descrição, custo de PA/MP, alcance e efeitos..." aria-label="Descrição da habilidade" data-acao-digitar="editor.hab" data-arg="${c}|desc">${sk.desc || ''}</textarea>
        ${escopo ? blocoEfeitos(c, escopo, 'Mecânica') : ''}
      </div>
    </article>`;
  }

  E.habilidades = () => {
    const lista = $('main-skills-editor-list');
    if (!lista) return;
    lista.innerHTML = String(currentEditingSkills.length
      ? html`${currentEditingSkills.map((sk, i) => cartaoHabilidade(`h:${i}`, sk, 'ouro'))}`
      : html`<p class="editor__vazio">Nenhuma habilidade base cadastrada. Use "＋ Adicionar habilidade".</p>`);
  };

  // ------------------------------------------------------------------ sub-raças
  E.subracas = () => {
    const lista = $('subraces-editor-list');
    if (!lista) return;
    if (!currentEditingSubraces.length) {
      lista.innerHTML = String(html`<p class="editor__vazio">Nenhuma sub-raça ou linhagem variante cadastrada.</p>`);
      return;
    }
    lista.innerHTML = String(currentEditingSubraces.map((sr, i) => html`<section class="janela editor-sub">
      <h4 class="janela__titulo">⚜️ Sub-raça / variante #${i + 1}
        <button type="button" class="btn btn--pequeno btn--perigo editor-sub__tirar" data-acao="editor.srTirar" data-arg="${i}">Remover sub-raça</button></h4>
      <div class="janela__corpo editor__pilha">
        <div class="editor__grade editor__grade--2">
          <label class="campo"><span class="campo__rotulo">Nome da sub-raça / variante *</span>
            <input type="text" class="entrada" value="${sr.name || ''}" placeholder="Ex: Sub-Raça 1: Lagarto da Montanha" data-acao-digitar="editor.sr" data-arg="${i}|name"></label>
          <label class="campo"><span class="campo__rotulo">Selo / afinidade</span>
            <input type="text" class="entrada" value="${sr.badge || ''}" placeholder="Ex: Afinidade: Terra &amp; Metálico" data-acao-digitar="editor.sr" data-arg="${i}|badge"></label>
        </div>
        <label class="campo"><span class="campo__rotulo">Lore / características da sub-raça</span>
          <textarea class="entrada entrada--texto bw-no-autosize" rows="2" data-acao-digitar="editor.sr" data-arg="${i}|desc">${sr.desc || ''}</textarea></label>
        ${blocoEfeitos(`r:${i}`, 'race', 'Mecânica da sub-raça')}
        <label class="campo"><span class="campo__rotulo">📌 Regra de escolha da sub-raça (opcional)</span>
          <input type="text" class="entrada" value="${sr.skillChoiceNote || ''}" data-acao-digitar="editor.sr" data-arg="${i}|skillChoiceNote"></label>
        <div class="editor__cabeca">
          <h5 class="editor__subtitulo">✨ Habilidades da sub-raça <span class="janela__conta">${(sr.skills || []).length}</span></h5>
          <button type="button" class="btn btn--pequeno" data-acao="editor.srHabNova" data-arg="${i}">＋ Habilidade na sub-raça</button>
        </div>
        ${(sr.skills || []).length
          ? html`<div class="editor__lista">${sr.skills.map((sk, j) => cartaoHabilidade(`s:${i}:${j}`, sk, 'roxo'))}</div>`
          : html`<p class="editor__vazio">Nenhuma habilidade nesta sub-raça.</p>`}
      </div>
    </section>`).join(''));
  };

  E.desenhar = capId => {
    ensureFxAdvantageDatalist();
    E.mecanica(capId);
    E.atributos();
    E.habilidades();
    E.subracas();
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const partes = arg => String(arg).split('|');
  const num = v => Number(v) || 0;

  // Janela e imagem do registro
  A('editor.fechar', () => closeEditorModal());
  A('editor.imagemArquivo', (_, el, ev) => handleImageUpload(ev));
  A('editor.imagemUrl', (_, el) => previewEditorImage(el.value));
  A('editor.imagemLimpar', () => clearEditorImage());
  A('editor.enquadrar', () => openEditorImageFramer());

  // Dados mecânicos do capítulo
  A('editor.mec', (arg, el) => {
    const [prop, tipo] = partes(arg);
    if (!currentEditingMechData) return;
    currentEditingMechData[prop] = tipo === 'texto' ? el.value : tipo === 'cont' ? Math.max(0, Math.floor(num(el.value))) : Number(el.value);
  });
  A('editor.mecAttr', (k, el) => {
    if (!currentEditingMechData) return;
    if (!currentEditingMechData.attrs) currentEditingMechData.attrs = {};
    currentEditingMechData.attrs[k] = Number(el.value);
  });
  A('editor.mecMarca', (prop, el) => { if (currentEditingMechData) currentEditingMechData[prop] = el.checked; });
  A('editor.rascunho', (_, el) => {
    if (el.checked) { currentEditingMechData = currentEditingMechData || {}; currentEditingMechData.draft = true; }
    else if (currentEditingMechData) delete currentEditingMechData.draft;
  });
  A('editor.afinidade', (arg, el) => {
    const [id, prop] = partes(arg);
    if (!currentEditingMechData) return;
    if (!currentEditingMechData.affinities) currentEditingMechData.affinities = {};
    const atual = currentEditingMechData.affinities[id] || { step: 0, control: 0 };
    atual[prop] = num(el.value);
    if (atual.step === 0 && atual.control === 0) delete currentEditingMechData.affinities[id];
    else currentEditingMechData.affinities[id] = atual;
  });

  // Tabela de atributos
  A('editor.tabela', (i, el) => { if (currentEditingAttrTable[Number(i)]) currentEditingAttrTable[Number(i)].bonus = el.value; });
  A('editor.tabelaBase', () => { currentEditingAttrTable = E.tabelaRacaPadrao(); E.atributos(); });

  // Habilidades (base e de sub-raça)
  A('editor.hab', (arg, el) => { const [c, prop] = partes(arg); const sk = habilidade(c); if (sk) sk[prop] = el.value; });
  A('editor.habNova', () => { currentEditingSkills.push({ name: '', rank: 'E', type: 'Habilidade', icon: '', desc: '' }); E.habilidades(); });
  A('editor.habTirar', c => {
    const p = c.split(':');
    if (p[0] === 'h') { currentEditingSkills.splice(Number(p[1]), 1); E.habilidades(); }
    else { currentEditingSubraces[Number(p[1])].skills.splice(Number(p[2]), 1); E.subracas(); }
  });
  A('editor.habIcone', (c, el) => {
    const arquivo = el.files && el.files[0];
    if (!arquivo) return;
    compressSquareIcon(arquivo, ref => {
      const sk = habilidade(c);
      if (sk) sk.icon = ref;
      redesenharDe(c);
      showToast('🖼️ Ícone salvo no IndexedDB!', 'success');
    });
  });
  A('editor.habIconeLimpar', c => { const sk = habilidade(c); if (sk) sk.icon = ''; redesenharDe(c); });

  // Sub-raças
  A('editor.sr', (arg, el) => { const [i, prop] = partes(arg); const sr = currentEditingSubraces[Number(i)]; if (sr) sr[prop] = el.value; });
  A('editor.srNova', () => { currentEditingSubraces.push({ name: '', badge: '', desc: '', skillChoiceNote: '', attributesTable: [], skills: [] }); E.subracas(); });
  A('editor.srTirar', i => { currentEditingSubraces.splice(Number(i), 1); E.subracas(); });
  A('editor.srHabNova', i => {
    const sr = currentEditingSubraces[Number(i)];
    if (!sr) return;
    if (!sr.skills) sr.skills = [];
    sr.skills.push({ name: '', rank: 'E', type: 'Habilidade Inata', icon: '', desc: '' });
    E.subracas();
  });

  // Efeitos
  A('editor.fxNovo', (c, el) => { if (!el.value) return; bwFxAdd(efeitosGarantir(c), el.value); redesenharDe(c); });
  A('editor.fxTirar', arg => { const [c, chave] = partes(arg); bwFxRemove(efeitosGarantir(c), chave); redesenharDe(c); });
  A('editor.fxNum', (arg, el) => { const [c, chave] = partes(arg); efeitosGarantir(c)[chave] = num(el.value); });
  A('editor.fxTexto', (arg, el) => { const [c, chave] = partes(arg); efeitosGarantir(c)[chave] = el.value; });
  A('editor.fxAttr', (arg, el) => { const [c, k] = partes(arg); bwFxEnsure(efeitosGarantir(c), 'attrs')[k] = num(el.value); });
  A('editor.fxSub', (arg, el) => { const [c, grupo, campo] = partes(arg); bwFxEnsure(efeitosGarantir(c), grupo)[campo] = num(el.value); });
  A('editor.fxSocial', (arg, el) => {
    const [c, k] = partes(arg);
    const fixo = bwFxEnsure(efeitosGarantir(c), 'socialFixed');
    if (el.value.trim() === '') delete fixo[k]; else fixo[k] = num(el.value);
  });
  A('editor.fxItem', (arg, el) => {
    const [c, lista, i, campo, tipo] = partes(arg);
    const item = (efeitosGarantir(c)[lista] || [])[Number(i)];
    if (item) item[campo] = tipo === 'num' ? num(el.value) : el.value;
  });
  A('editor.fxItemNovo', arg => { const [c, lista] = partes(arg); bwFxAdd(efeitosGarantir(c), lista); redesenharDe(c); });
  A('editor.fxItemTirar', arg => {
    const [c, lista, i] = partes(arg);
    const fx = efeitosGarantir(c);
    if (Array.isArray(fx[lista])) fx[lista].splice(Number(i), 1);
    redesenharDe(c);
  });
})();
