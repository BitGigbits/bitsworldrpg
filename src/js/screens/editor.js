// =========================================================================
// TELA: EDITOR DO MESTRE (#editor-modal)
// Partes que mudam conforme o registro: dados mecânicos (classe, subclasse,
// raça), tabela de atributos, habilidades, sub-raças e o formulário guiado de
// mecânica (efeitos). Os campos fixos (título, imagem, textos) estão no HTML;
// abrir, salvar e a imagem continuam em grimoire.js / app.js.
//
//   BW.telas.editor.carregar(item|null, capId)  prepara o estado do molde
//   BW.telas.editor.desenhar(capId)   redesenha os blocos do molde
//   BW.telas.editor.coletar()         campos do molde para o submit (app.js)
//   BW.telas.editor.efeitos(caminho, escopo)  formulário de efeitos (HTML)
//
// MOLDES (core/moldes.js): Geral, Raça e Classe/Subclasse. Cada um tem a sua
// lista de blocos; um bloco fora do molde aparece se o registro tiver dado
// nele (nada some) ou se o Mestre o acrescentar. A mecânica aparece pelo
// capítulo (Classes, Subclasses, Raças), porque é de lá que as regras leem.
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
      <summary>${BW.ui.icone('engrenagem')} ${rotulo}${n ? ` (${n} efeito${n > 1 ? 's' : ''})` : ''}</summary>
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
    <span>${BW.ui.icone('alerta')} <strong>Em escrita (rascunho)</strong>: aparece no livro para referência, mas não pode ser escolhida na criação, no Gerador nem no Level Up.</span>
  </label>`;

  E.mecanica = capId => {
    const caixa = $('structured-mechanical-editor');
    if (!caixa) return;
    let corpo = '';
    if (capId === 'classes') {
      if (!currentEditingMechData) currentEditingMechData = { hpBase: 10, mpBase: 10, defBase: 10, esqBase: 10, extraMasteries: 0, attrs: { FOR: 0, VIT: 0, AGI: 0, DES: 0, INT: 0, MEN: 0, CON: 0, SOR: 0 } };
      const md = currentEditingMechData;
      corpo = html`<h4 class="janela__titulo">${BW.ui.icone('engrenagem')} Dados mecânicos da classe <span class="janela__dica">Wizard e ficha leem daqui</span></h4>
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
      corpo = html`<h4 class="janela__titulo">${BW.ui.icone('engrenagem')} Situação da subclasse</h4><div class="janela__corpo">${rascunho()}</div>`;
    } else if (capId === 'racas') {
      if (!currentEditingMechData) currentEditingMechData = { speed: '2m', basePP: 8, isUndead: false, hasATP: false, birthResistCount: 1, birthWeaknessCount: 1, affinities: {} };
      const md = currentEditingMechData;
      if (!md.affinities) md.affinities = {};
      if (typeof md.birthResistCount !== 'number') md.birthResistCount = 1;
      if (typeof md.birthWeaknessCount !== 'number') md.birthWeaknessCount = 1;
      const elementos = [...BASE_ELEMENTS_LIST, { id: 'fisico', name: 'Físico', icon: '🗡️', physical: true }];
      corpo = html`<h4 class="janela__titulo">${BW.ui.icone('raca')} Dados mecânicos da raça <span class="janela__dica">Wizard, Gerador e Level Up leem daqui</span></h4>
        <div class="janela__corpo editor__pilha">
          <div class="editor__grade editor__grade--6">
            ${campoMec('Deslocamento', 'speed', md.speed || '2m', 'texto')}
            ${campoMec('PP base', 'basePP', md.basePP ?? 8)}
            ${campoMec('Nasc. resist.', 'birthResistCount', md.birthResistCount ?? 1, 'cont', 'Quantas resistências de nascença o Wizard rola para esta raça', { min: 0, max: 10 })}
            ${campoMec('Nasc. fraq.', 'birthWeaknessCount', md.birthWeaknessCount ?? 1, 'cont', 'Quantas fraquezas de nascença o Wizard rola para esta raça', { min: 0, max: 10 })}
            <label class="marca"><input type="checkbox" ${md.hasATP ? 'checked' : ''} data-acao-mudar="editor.mecMarca" data-arg="hasATP"> Barra ATP</label>
            <label class="marca"><input type="checkbox" ${md.isUndead ? 'checked' : ''} data-acao-mudar="editor.mecMarca" data-arg="isUndead"> Morto-vivo (base)</label>
          </div>
          <h5 class="editor__subtitulo">${BW.ui.icone('fogo')} Afinidades elementais fixas da raça <span class="janela__dica">opcional, somadas à nascença</span></h5>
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
          <h5 class="editor__subtitulo">${BW.ui.icone('engrenagem')} Mecânica da raça <span class="janela__dica">aplicada pelo Wizard, Gerador e Level Up</span></h5>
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
        <div class="editor-hab__moldura">${icone ? html`<img src="${icone}" alt="">` : html`<span aria-hidden="true">${BW.ui.icone('espadas')}</span>`}</div>
        <label class="btn btn--pequeno">${BW.ui.icone('imagem')} Ícone<input type="file" accept="image/*" class="hidden" data-acao-mudar="editor.habIcone" data-arg="${c}"></label>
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
          <button type="button" class="btn btn--icone btn--perigo editor-hab__tirar" data-acao="editor.habTirar" data-arg="${c}" title="Remover habilidade" aria-label="Remover habilidade ${sk.name || ''}">${BW.ui.icone('lixo')}</button>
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
      <h4 class="janela__titulo">${BW.ui.icone('emblema')} Sub-raça / variante #${i + 1}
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
        <label class="campo"><span class="campo__rotulo">${BW.ui.icone('alfinete')} Regra de escolha da sub-raça (opcional)</span>
          <input type="text" class="entrada" value="${sr.skillChoiceNote || ''}" data-acao-digitar="editor.sr" data-arg="${i}|skillChoiceNote"></label>
        <div class="editor__cabeca">
          <h5 class="editor__subtitulo">${BW.ui.icone('brilho')} Habilidades da sub-raça <span class="janela__conta">${(sr.skills || []).length}</span></h5>
          <button type="button" class="btn btn--pequeno" data-acao="editor.srHabNova" data-arg="${i}">＋ Habilidade na sub-raça</button>
        </div>
        ${(sr.skills || []).length
          ? html`<div class="editor__lista">${sr.skills.map((sk, j) => cartaoHabilidade(`s:${i}:${j}`, sk, 'roxo'))}</div>`
          : html`<p class="editor__vazio">Nenhuma habilidade nesta sub-raça.</p>`}
      </div>
    </section>`).join(''));
  };

  // ------------------------------------------------------------------ moldes (Geral, Raça, Classe)
  // Estado do que não tem variável própria em storage.js
  const MO = BW.core.moldes;
  const clonar = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const est = E.estado = { capId: '', template: '', molde: 'geral', linhas: [], escolha: '', tabela: undefined, destaques: [], subraceOptional: undefined, extras: new Set(), entradas: 0 };

  E.carregar = (item, capId) => {
    const sec = appData.sections.find(s => s.id === capId);
    est.capId = capId;
    est.template = item && MO.MOLDES[item.template] ? item.template : '';
    est.molde = MO.moldeDoRegistro(item, sec);
    est.linhas = MO.lerLinhas(item ? item.stats || '' : '', est.molde);
    est.escolha = item ? item.skillChoiceNote || '' : '';
    est.tabela = item ? clonar(item.customTable) : undefined;
    est.destaques = item && Array.isArray(item.callouts) ? clonar(item.callouts) : [];
    est.subraceOptional = item ? item.subraceOptional : undefined;
    est.extras = new Set();
    est.entradas = item && Array.isArray(item.structuredEntries) ? item.structuredEntries.length : 0;
  };

  // O que o submit (app.js) grava além dos campos fixos
  E.coletar = () => {
    const destaques = est.destaques
      .map(d => ({ ...d, kind: MO.DESTAQUES[d.kind] ? d.kind : 'note', title: String(d.title || '').trim(), text: String(d.text || '').trim() }))
      .filter(d => d.title || d.text);
    const t = est.tabela;
    const tabelaVazia = !t || (!String(t.title || '').trim() && !(t.headers || []).some(h => String(h).trim()) && !(t.rows || []).length);
    return {
      stats: MO.juntarLinhas(est.linhas),
      skillChoiceNote: est.escolha,
      customTable: tabelaVazia ? undefined : t,
      callouts: destaques,
      template: est.template,
      subraceOptional: est.subraceOptional
    };
  };

  const temDado = {
    destaques: () => est.destaques.length > 0,
    tabela: () => !!est.tabela,
    habilidades: () => currentEditingSkills.length > 0 || !!String(est.escolha).trim(),
    atributos: () => (currentEditingAttrTable || []).length > 0,
    subracas: () => currentEditingSubraces.length > 0 || typeof est.subraceOptional === 'boolean'
  };
  const CAPITULOS_COM_MECANICA = ['classes', 'subclasses', 'racas'];

  function blocosVisiveis() {
    const def = MO.MOLDES[est.molde];
    const lista = def.blocos.filter(b => b !== 'ficha' || def.linhas.length);
    // a mecânica vale pelo capítulo (é de lá que as regras leem), qualquer que seja o molde
    if (CAPITULOS_COM_MECANICA.includes(est.capId) && !lista.includes('mecanica')) lista.splice(lista.indexOf('regras') + 1, 0, 'mecanica');
    if (!CAPITULOS_COM_MECANICA.includes(est.capId)) { const i = lista.indexOf('mecanica'); if (i >= 0) lista.splice(i, 1); }
    // nada some: bloco fora do molde aparece se o registro tem dado nele (ou o Mestre o pediu)
    MO.EXTRAS.forEach(b => { if (!lista.includes(b) && (temDado[b]() || est.extras.has(b))) lista.push(b); });
    return lista;
  }

  const rotulo = b => (MO.MOLDES[est.molde].rotulos || {})[b] || MO.BLOCOS[b].nome;

  // DEF e ESQ em duas caixas: os dois números ficam à vista depois de preenchidos
  function campoDefesa(l) {
    const v = MO.lerDefesa(MO.campo(est.linhas, 'defesa'));
    const caixa = (chave, nome) => html`<label class="editor__defesa-caixa"><span>${nome}</span>
      <input type="number" step="1" class="entrada" value="${v[chave]}" placeholder="—" data-acao-digitar="editor.defesa" data-arg="${chave}"></label>`;
    return html`<div class="campo">
      <span class="campo__rotulo">${l.rotulo}</span>
      <div class="editor__defesa">${caixa('def', 'DEF')}${caixa('esq', 'ESQ')}</div>
    </div>`;
  }

  const BLOCO = {
    ficha: () => html`<section class="janela editor__ficha-janela">
      <h4 class="janela__titulo">${BW.ui.icone('lista')} ${rotulo('ficha')} <span class="janela__dica">cada campo é uma linha do texto de regras (o Wizard e o Level Up leem daqui)</span></h4>
      <div class="janela__corpo editor__ficha">
        ${MO.MOLDES[est.molde].linhas.map(l => l.chave === 'defesa' ? campoDefesa(l) : html`<label class="campo">
          <span class="campo__rotulo">${l.rotulo}${l.dica ? html` <span class="editor__dica">${l.dica}</span>` : ''}</span>
          <textarea class="entrada entrada--texto bw-no-autosize editor__campo-linha" rows="1" placeholder="${l.rotulo}: …" data-acao-digitar="editor.linha" data-arg="${l.chave}">${MO.campo(est.linhas, l.chave)}</textarea>
        </label>`)}
      </div>
    </section>`,

    regras: () => html`<label class="campo">
      <span class="campo__rotulo">${rotulo('regras')} <span class="editor__dica">uma por linha; "• Nome: texto" ganha destaque na leitura</span></span>
      ${est.entradas ? html`<span class="editor__aviso">Este registro tem ${est.entradas} entrada(s) estruturada(s), que é o que a ficha lê; este texto aparece no livro.</span>` : ''}
      <textarea id="field-stats" class="entrada entrada--texto bw-no-autosize editor__regras ${est.molde === 'geral' ? 'editor__regras--leitura' : ''}" rows="${est.molde === 'geral' ? 8 : 4}" data-acao-digitar="editor.outras">${MO.outras(est.linhas)}</textarea>
    </label>`,

    destaques: () => html`<section class="janela">
      <h4 class="janela__titulo">${BW.ui.icone('ideia')} ${rotulo('destaques')} <span class="janela__dica">caixas de exemplo, nota ou atenção na leitura</span>
        <button type="button" class="btn btn--pequeno editor__acao-titulo" data-acao="editor.destaqueNovo">＋ Destaque</button></h4>
      <div class="janela__corpo editor__lista">
        ${est.destaques.length ? est.destaques.map((d, i) => html`<div class="editor-destaque" data-tipo="${d.kind}">
          <div class="editor-destaque__linha">
            <select class="entrada entrada--mini editor-destaque__tipo" data-acao-mudar="editor.destaque" data-arg="${i}|kind" aria-label="Tipo do destaque">
              ${Object.entries(MO.DESTAQUES).map(([k, v]) => html`<option value="${k}" ${d.kind === k ? 'selected' : ''}>${v.icone} ${v.nome}</option>`)}
            </select>
            <input type="text" class="entrada entrada--mini" value="${d.title || ''}" placeholder="Título (opcional)" data-acao-digitar="editor.destaque" data-arg="${i}|title" aria-label="Título do destaque">
            <button type="button" class="btn btn--pequeno btn--icone btn--perigo" data-acao="editor.destaqueTirar" data-arg="${i}" aria-label="Remover destaque">✕</button>
          </div>
          <textarea class="entrada entrada--texto bw-no-autosize editor__regras--leitura" rows="2" placeholder="Texto do destaque…" data-acao-digitar="editor.destaque" data-arg="${i}|text" aria-label="Texto do destaque">${d.text || ''}</textarea>
        </div>`) : html`<p class="editor__vazio">Nenhum destaque. Use "＋ Destaque" para um exemplo, nota ou aviso.</p>`}
      </div>
    </section>`,

    tabela: () => {
      const t = est.tabela;
      return html`<section class="janela">
        <h4 class="janela__titulo">${BW.ui.icone('regua')} ${rotulo('tabela')} <span class="janela__dica">aparece na leitura como tabela de consulta</span>
          ${t ? html`<button type="button" class="btn btn--pequeno btn--perigo editor__acao-titulo" data-acao="editor.tabelaTirar">Remover tabela</button>`
              : html`<button type="button" class="btn btn--pequeno editor__acao-titulo" data-acao="editor.tabelaNova">＋ Criar tabela</button>`}</h4>
        <div class="janela__corpo editor__pilha">
          ${t ? html`
            <label class="campo"><span class="campo__rotulo">Título da tabela</span>
              <input type="text" class="entrada" value="${t.title || ''}" data-acao-digitar="editor.tabelaTitulo"></label>
            <div class="editor-tabela__rolagem"><table class="editor-tabela">
              <thead><tr>${(t.headers || []).map((h, c) => html`<th><div class="editor-tabela__cab">
                <input type="text" class="entrada entrada--mini" value="${h}" placeholder="Coluna ${c + 1}" data-acao-digitar="editor.celula" data-arg="h|${c}" aria-label="Cabeçalho da coluna ${c + 1}">
                <button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="editor.colunaTirar" data-arg="${c}" title="Remover coluna" aria-label="Remover coluna ${c + 1}">✕</button></div></th>`)}<th></th></tr></thead>
              <tbody>${(t.rows || []).map((row, r) => html`<tr>${(t.headers || []).map((_, c) => html`<td>
                <input type="text" class="entrada entrada--mini" value="${row[c] ?? ''}" placeholder="—" data-acao-digitar="editor.celula" data-arg="${r}|${c}" aria-label="Linha ${r + 1}, coluna ${c + 1}"></td>`)}
                <td><button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="editor.linhaTirar" data-arg="${r}" title="Remover linha" aria-label="Remover linha ${r + 1}">✕</button></td></tr>`)}</tbody>
            </table></div>
            <div class="editor__cabeca">
              <button type="button" class="btn btn--pequeno" data-acao="editor.linhaNova">＋ Linha</button>
              <button type="button" class="btn btn--pequeno" data-acao="editor.colunaNova">＋ Coluna</button>
            </div>` : html`<p class="editor__vazio">Sem tabela.</p>`}
        </div>
      </section>`;
    },

    mecanica: () => html`<section id="structured-mechanical-editor" class="janela editor__mecanica hidden"></section>`,

    atributos: () => html`<section class="janela">
      <h4 class="janela__titulo">${BW.ui.icone('grafico')} ${rotulo('atributos')} <span class="janela__dica">a ficha e o Wizard puxam sozinhos</span>
        <button type="button" class="btn btn--pequeno editor__acao-titulo" data-acao="editor.tabelaBase">＋ Preencher 10 linhas</button></h4>
      <div id="race-attr-editor-grid" class="janela__corpo editor__grade editor__grade--5"></div>
    </section>`,

    habilidades: () => html`<section class="janela">
      <h4 class="janela__titulo">${BW.ui.icone('brilho')} ${rotulo('habilidades')} <span class="janela__dica">aparecem nas listas da ficha</span>
        <button type="button" class="btn btn--pequeno btn--primario editor__acao-titulo" data-acao="editor.habNova">＋ Adicionar habilidade</button></h4>
      <div class="janela__corpo editor__pilha">
        <label class="campo"><span class="campo__rotulo">${BW.ui.icone('alfinete')} Regra de escolha no nível 1</span>
          <input type="text" id="field-skill-choice-note" class="entrada" value="${est.escolha}" placeholder="Ex: Escolha 1 Habilidade Racial no Nível 1..." data-acao-digitar="editor.escolha"></label>
        <div id="main-skills-editor-list" class="editor__lista"></div>
      </div>
    </section>`,

    subracas: () => html`<section class="janela editor-sub">
      <h4 class="janela__titulo">${BW.ui.icone('raca')} ${rotulo('subracas')}
        <button type="button" class="btn btn--pequeno editor__acao-titulo" data-acao="editor.srNova">＋ Adicionar sub-raça / variante</button></h4>
      <div class="janela__corpo editor__pilha">
        <label class="campo editor__curto"><span class="campo__rotulo">Escolher sub-raça na criação</span>
          <select class="entrada" data-acao-mudar="editor.srOpcional">
            <option value="" ${typeof est.subraceOptional !== 'boolean' ? 'selected' : ''}>Automático (pelo texto da raça)</option>
            <option value="nao" ${est.subraceOptional === false ? 'selected' : ''}>Obrigatória</option>
            <option value="sim" ${est.subraceOptional === true ? 'selected' : ''}>Opcional</option>
          </select></label>
        <div id="subraces-editor-list" class="editor__lista"></div>
      </div>
    </section>`
  };

  function seletorMolde() {
    const sel = $('field-template');
    if (!sel) return;
    const sec = appData.sections.find(s => s.id === est.capId);
    const auto = MO.MOLDES[MO.moldeDoCapitulo(sec)].nome;
    sel.innerHTML = String(html`<option value="" ${!est.template ? 'selected' : ''}>Automático (${auto})</option>
      ${Object.values(MO.MOLDES).map(m => html`<option value="${m.id}" ${est.template === m.id ? 'selected' : ''}>${m.nome}</option>`)}`);
    sel.title = MO.MOLDES[est.molde].descricao;
  }

  E.desenhar = capId => {
    if (capId) est.capId = capId;
    ensureFxAdvantageDatalist();
    seletorMolde();
    const caixa = $('editor-molde');
    if (!caixa) return;
    const lista = blocosVisiveis();
    const faltam = MO.EXTRAS.filter(b => !lista.includes(b));
    caixa.dataset.molde = est.molde;
    caixa.innerHTML = String(html`${lista.map(b => BLOCO[b]())}
      ${faltam.length ? html`<div class="editor__extras">
        <span class="editor__dica">Acrescentar bloco:</span>
        ${faltam.map(b => html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="editor.bloco" data-arg="${b}">＋ ${MO.BLOCOS[b].nome}</button>`)}
      </div>` : ''}`);
    if (lista.includes('mecanica')) E.mecanica(est.capId);
    if (lista.includes('atributos')) E.atributos();
    if (lista.includes('habilidades')) E.habilidades();
    if (lista.includes('subracas')) E.subracas();
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const partes = arg => String(arg).split('|');
  const num = v => Number(v) || 0;

  // Molde e blocos
  A('editor.molde', (_, el) => {
    const texto = MO.juntarLinhas(est.linhas);
    est.template = MO.MOLDES[el.value] ? el.value : '';
    est.molde = MO.moldeDoRegistro({ template: est.template }, appData.sections.find(s => s.id === est.capId));
    est.linhas = MO.lerLinhas(texto, est.molde); // o texto não muda; só a divisão em campos
    E.desenhar();
  });
  A('editor.bloco', b => { est.extras.add(b); if (b === 'tabela' && !est.tabela) est.tabela = { title: '', headers: ['', ''], rows: [['', '']] }; E.desenhar(); });
  // Campo da ficha técnica: regrava só a sua linha do texto de regras
  A('editor.linha', (chave, el) => MO.gravarCampo(est.linhas, est.molde, chave, el.value));
  A('editor.defesa', (chave, el) => {
    const v = MO.lerDefesa(MO.campo(est.linhas, 'defesa'));
    v[chave] = el.value;
    MO.gravarCampo(est.linhas, est.molde, 'defesa', MO.textoDefesa(v.def, v.esq));
  });
  A('editor.outras', (_, el) => MO.gravarOutras(est.linhas, el.value));
  A('editor.escolha', (_, el) => { est.escolha = el.value; });

  // Destaques
  A('editor.destaqueNovo', () => { est.destaques.push({ kind: 'example', title: '', text: '' }); est.extras.add('destaques'); E.desenhar(); });
  A('editor.destaqueTirar', i => { est.destaques.splice(Number(i), 1); E.desenhar(); });
  A('editor.destaque', (arg, el) => {
    const [i, prop] = partes(arg);
    const d = est.destaques[Number(i)];
    if (!d) return;
    d[prop] = el.value;
    if (prop === 'kind') el.closest('.editor-destaque').dataset.tipo = el.value;
  });

  // Tabela de regras
  A('editor.tabelaNova', () => { est.tabela = { title: '', headers: ['', ''], rows: [['', '']] }; est.extras.add('tabela'); E.desenhar(); });
  A('editor.tabelaTirar', () => { est.tabela = undefined; E.desenhar(); });
  A('editor.tabelaTitulo', (_, el) => { if (est.tabela) est.tabela.title = el.value; });
  A('editor.celula', (arg, el) => {
    const [r, c] = partes(arg);
    const t = est.tabela;
    if (!t) return;
    if (r === 'h') t.headers[Number(c)] = el.value;
    else if (t.rows[Number(r)]) t.rows[Number(r)][Number(c)] = el.value;
  });
  A('editor.linhaNova', () => { const t = est.tabela; if (!t) return; t.rows.push((t.headers || []).map(() => '')); E.desenhar(); });
  A('editor.linhaTirar', r => { if (est.tabela) { est.tabela.rows.splice(Number(r), 1); E.desenhar(); } });
  A('editor.colunaNova', () => {
    const t = est.tabela;
    if (!t) return;
    t.headers = [...(t.headers || []), ''];
    t.rows = (t.rows || []).map(row => [...row, '']);
    E.desenhar();
  });
  A('editor.colunaTirar', c => {
    const t = est.tabela;
    if (!t) return;
    t.headers.splice(Number(c), 1);
    t.rows.forEach(row => row.splice(Number(c), 1));
    E.desenhar();
  });

  // Sub-raça na criação: automático / obrigatória / opcional
  A('editor.srOpcional', (_, el) => { est.subraceOptional = el.value === 'sim' ? true : el.value === 'nao' ? false : undefined; });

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
