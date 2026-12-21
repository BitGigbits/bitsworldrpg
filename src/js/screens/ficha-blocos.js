// =========================================================================
// FICHA — ABAS DE LISTAS: Perícias (competências, maestrias, vantagens),
// Habilidades (Fontes, Raça, Classe) e Slots (Técnicas e Magias).
//
//   BW.telas.ficha.blocos.pericias(s) / .habilidades(s) / .slots(s)
//
// Cada bloco mantém o id de seção de sempre (sheet-sec-comp, -skills,
// -slots), que o validador usa, e os ids que as funções de regra atualizam
// sem redesenhar: comp-lvl-i, mastery-card-i, mastery-ready-i,
// slots-des-summary e slots-con-summary.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const C = BW.ui.c;
  const B = BW.telas.ficha.blocos = {};

  const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
  const ATRS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const CATEGORIAS_VANTAGEM = ['Luta', 'Aventura', 'Arcano', 'Devoção'];
  const MAX_MAESTRIA_PADRAO = { 0: 75, 1: 350, 2: 700, 3: 2100, 4: 2100 };
  const num = v => Number(v) || 0;
  const sinal = v => (num(v) < 0 ? 'neg' : num(v) > 0 ? 'pos' : 'zero');

  // ------------------------------------------------------------------ peças comuns
  // Janelas que o jogador pode recolher (Habilidades e Slots): lembradas neste navegador,
  // fora da ficha (não vão para o JSON nem mudam o que é impresso)
  const RECOLHIDAS = 'bw_ficha_recolhidas_v1';
  const recolhidas = () => { try { return new Set(JSON.parse(localStorage.getItem(RECOLHIDAS) || '[]')); } catch (e) { return new Set(); } };
  const guardarRecolhidas = conjunto => { try { localStorage.setItem(RECOLHIDAS, JSON.stringify([...conjunto])); } catch (e) { bwDiagLog('ficha', 'Não consegui guardar as janelas recolhidas', e, 'info'); } };

  // Janela com título, contador e botões; com "chave", o título vira botão de recolher/abrir
  const janela = (titulo, conta, acoes, corpo, extra = '', chave = '') => {
    const contador = conta !== null ? html` <span class="janela__conta">${conta}</span>` : '';
    const fechada = chave && recolhidas().has(chave);
    return html`<section class="janela ${extra} ${fechada ? 'is-recolhida' : ''}" ${chave ? html`data-recolhe="${chave}"` : ''}>
    <h3 class="janela__titulo">${chave
      ? html`<button type="button" class="janela__recolher" data-acao="ficha.recolher" data-arg="${chave}" aria-expanded="${fechada ? 'false' : 'true'}" aria-controls="ficha-janela-${chave}" title="${fechada ? 'Abrir' : 'Recolher'}"><span class="janela__seta" aria-hidden="true">▾</span><span>${BW.ui.rotulo(titulo)}${contador}</span></button>`
      : html`<span>${BW.ui.rotulo(titulo)}${contador}</span>`}${acoes ? html`<span class="janela__acoes no-print">${acoes}</span>` : ''}</h3>
    <div class="janela__corpo ficha-lista" ${chave ? html`id="ficha-janela-${chave}"` : ''} ${fechada ? 'hidden' : ''}>${corpo}</div>
  </section>`;
  };

  const botaoNovo = (acao, arg, texto = '＋ Manual') => html`<button type="button" class="btn btn--pequeno" data-acao="${acao}" data-arg="${arg}">${texto}</button>`;

  // ▲▼ reordenar e ✕ remover
  const mover = (lista, i, total) => html`<span class="mover no-print">
    <button type="button" class="mover__botao" data-acao="ficha.mover" data-arg="${lista}|${i}|-1" ${i === 0 ? 'disabled' : ''} aria-label="Mover para cima" title="Mover para cima">▲</button>
    <button type="button" class="mover__botao" data-acao="ficha.mover" data-arg="${lista}|${i}|1" ${i >= total - 1 ? 'disabled' : ''} aria-label="Mover para baixo" title="Mover para baixo">▼</button>
  </span>`;
  const remover = (lista, i, rotulo = 'Remover') => html`<button type="button" class="btn btn--pequeno btn--perigo btn--icone no-print" data-acao="ficha.remover" data-arg="${lista}|${i}" aria-label="${rotulo}" title="${rotulo}">✕</button>`;

  // Campo de texto de um item de lista (salva a cada tecla)
  const campoItem = (lista, i, prop, valor, dica = '', extra = '') =>
    html`<input class="entrada entrada--mini ${extra}" type="text" value="${valor ?? ''}" title="${valor ?? ''}" placeholder="${dica}" aria-label="${dica || prop}" data-acao-digitar="ficha.item" data-arg="${lista}|${i}|${prop}">`;
  const rotulado = (rotulo, controle) => html`<label class="campo"><span class="campo__rotulo">${rotulo}</span>${controle}</label>`;
  const seletorRank = (lista, i, valor, prefixo = '') => html`<select class="entrada entrada--mini entrada--rank" aria-label="Rank" data-acao-mudar="ficha.item" data-arg="${lista}|${i}|rank">
    ${RANKS.map(r => html`<option value="${r}" ${valor === r ? 'selected' : ''}>${prefixo}${r}</option>`)}
  </select>`;

  // Complexidade e Poder (BW.core.skillNivel). Nos slots criados é obrigatório e
  // segue o Rank; nas habilidades de raça/classe é opcional ("—" = sem nível).
  const SN = BW.core.skillNivel;
  const opcoesNivel = (max, valor, opcional) => html`${opcional ? html`<option value="" ${!valor ? 'selected' : ''}>—</option>` : ''}${Array.from({ length: max }, (_, k) => k + 1).map(n => html`<option value="${n}" ${Number(valor) === n ? 'selected' : ''}>${n}</option>`)}`;
  const nivelSkill = (lista, i, sk, { opcional = false, evoluir = false } = {}) => {
    const a = SN.ler(sk);
    const cVal = opcional ? sk.complexity : a.c;
    const pVal = opcional ? sk.power : a.p;
    if (opcional && !evoluir && !sk.complexity && !sk.power) {
      return html`<details class="nivel-skill nivel-skill--opcional no-print"><summary title="Complexidade e Poder (opcional nesta habilidade)">C/P</summary>
        <span class="nivel-skill__par"><label><span>Complexidade</span><select class="entrada entrada--mini" data-acao-mudar="ficha.skillNivel" data-arg="${lista}|${i}|complexity">${opcoesNivel(SN.max('c'), cVal, true)}</select></label>
        <label><span>Poder</span><select class="entrada entrada--mini" data-acao-mudar="ficha.skillNivel" data-arg="${lista}|${i}|power">${opcoesNivel(SN.max('p'), pVal, true)}</select></label></span>
      </details>`;
    }
    const estado = opcional ? 'ok' : a.falta > 0 ? 'falta' : a.falta < 0 ? 'sobra' : 'ok';
    const prox = SN.proximo(sk.rank);
    return html`<div class="nivel-skill" data-estado="${estado}">
      <label class="nivel-skill__item" title="Complexidade: efeitos, funções e versatilidade"><span>Complex.</span>
        <select class="entrada entrada--mini" aria-label="Nível de Complexidade" data-acao-mudar="ficha.skillNivel" data-arg="${lista}|${i}|complexity">${opcoesNivel(SN.max('c'), cVal, opcional)}</select></label>
      <label class="nivel-skill__item" title="Poder: força e intensidade numérica dos efeitos"><span>Poder</span>
        <select class="entrada entrada--mini" aria-label="Nível de Poder" data-acao-mudar="ficha.skillNivel" data-arg="${lista}|${i}|power">${opcoesNivel(SN.max('p'), pVal, opcional)}</select></label>
      ${!opcional && a.falta > 0 ? html`<span class="nivel-skill__aviso">Rank ${sk.rank || 'E'} pede ${a.esperado} níveis: falta${a.falta > 1 ? 'm' : ''} ${a.falta}
        <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.nivelMais" data-arg="${lista}|${i}|c">+1 Complex.</button>
        <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.nivelMais" data-arg="${lista}|${i}|p">+1 Poder</button></span>` : ''}
      ${!opcional && a.falta < 0 ? html`<span class="nivel-skill__aviso">Rank ${sk.rank || 'E'} pede ${a.esperado} níveis (tem ${a.soma})</span>` : ''}
      ${evoluir && prox && SN.custo(sk.rank) ? html`<button type="button" class="btn btn--pequeno btn--fantasma no-print nivel-skill__evoluir" data-acao="ficha.evoluirSlot" data-arg="${lista}|${i}" title="Pôr ponto neste slot: ele sobe para Rank ${prox} e leva a skill junto">⬆ Rank ${prox} <span class="nivel-skill__custo">${SN.custo(sk.rank)} pt</span></button>` : ''}
    </div>`;
  };

  // Caixa de texto que cresce com o conteúdo
  const caixaTexto = (valor, acao, arg, dica, extra = '') =>
    html`<textarea class="entrada entrada--texto bw-no-autosize ${extra}" rows="2" placeholder="${dica}" aria-label="${dica}" data-acao-digitar="${acao}" data-arg="${arg}">${valor || ''}</textarea>`;

  // Ícone de habilidade: imagem enviada, link ou emoji de reserva.
  // A moldura e as ferramentas (🖼️ 🔗 ✕) são peças separadas: o cartão põe cada uma no seu lugar.
  const iconeMoldura = (icone, reserva) => {
    const src = sanitizeImageSrc(icone);
    return html`<div class="icone-slot__moldura" data-reserva="${reserva}">${src ? html`<img src="${src}" alt="">` : html`<span aria-hidden="true">${reserva}</span>`}</div>`;
  };
  const iconeFerramentas = (lista, i, icone) => {
    const src = sanitizeImageSrc(icone);
    const link = /^https?:\/\//i.test(String(icone || '')) ? icone : '';
    return html`<div class="icone-slot__acoes no-print">
        <label class="btn btn--pequeno btn--fantasma" title="Enviar imagem">${BW.ui.icone('imagem')}<input type="file" accept="image/*" hidden data-acao-mudar="ficha.iconeArquivo" data-arg="${lista}|${i}"></label>
        <details class="icone-slot__link">
          <summary class="btn btn--pequeno btn--fantasma" title="Usar link de imagem">${BW.ui.icone('link')}</summary>
          <div class="icone-slot__pop">
            <input class="entrada entrada--mini" type="url" value="${link}" placeholder="https://… (link da imagem)" aria-label="Link da imagem" data-acao-mudar="ficha.iconeLink" data-arg="${lista}|${i}">
            <small>Cole o link de uma imagem (ex.: i.imgur.com/….png). Ícone por link também aparece na exportação do Roll20.</small>
          </div>
        </details>
        ${src ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.iconeLimpar" data-arg="${lista}|${i}" title="Limpar ícone" aria-label="Limpar ícone">✕</button>` : ''}
      </div>`;
  };

  B.mover = mover;
  // Peças reaproveitadas pelas outras abas (ficha-equipo.js e ficha.js)
  B.pecas = { janela, botaoNovo, mover, remover, rotulado, caixaTexto };

  const vazio = texto => html`<p class="ficha-vazio">${texto}</p>`;
  const busca = pickerHTML => html`<div class="ficha-busca no-print">${cru(pickerHTML)}</div>`;

  // ------------------------------------------------------------------ Perícias
  function competencias(s, catalog) {
    const picker = renderSearchPicker('sheet-comp',
      catalog.competencies.map((c, i) => ({ value: i, label: c.name, group: `${c.attr} • ${c.category || ''}`, hint: c.desc, owned: s.competencies.some(x => (x.name || '').toLowerCase() === c.name.toLowerCase()) })),
      i => pullCompetencyToSheet(i),
      { placeholder: '🔍 Buscar competência ou ofício' });
    const ordem = BW.core.ordemCompetencias(s);
    if (ordem !== 'manual') BW.core.ordenarCompetencias(s.competencies, ordem);
    const linhas = s.competencies.map((c, i) => {
      const elemental = (c.name || '').toLowerCase().startsWith('controle elemental');
      return html`<div class="comp">
        <input class="entrada entrada--mini" type="text" value="${c.name || ''}" placeholder="Perícia / Ofício" aria-label="Nome da competência" data-acao-digitar="ficha.compTexto" data-arg="${i}|name">
        <select class="entrada entrada--mini" aria-label="Atributo" data-acao-mudar="ficha.compTexto" data-arg="${i}|attr">
          ${ATRS.map(a => html`<option value="${a}" ${c.attr === a ? 'selected' : ''}>${a}</option>`)}
        </select>
        <input class="entrada entrada--mini entrada--num comp__nivel bw-step" id="comp-lvl-${i}" type="number" min="${elemental ? -4 : 0}" max="4" value="${c.level}" data-sinal="${sinal(c.level)}" aria-label="Nível" data-acao-digitar="ficha.compNivel" ${elemental ? html`data-acao-mudar="ficha.redesenhar"` : ''} data-arg="${i}">
        <button type="button" class="btn btn--pequeno btn--fantasma btn--icone no-print" data-acao="ficha.rolarComp" data-arg="${i}" title="Rolar teste desta competência">${BW.ui.icone('dados')}</button>
        ${mover('competencies', i, s.competencies.length)}
        ${remover('competencies', i)}
      </div>`;
    });
    const acoes = html`<label class="comp-ordem" title="Ordem da lista. Usar ▲▼ passa para a ordem Manual."><span aria-hidden="true">⇅</span>
        <select class="entrada entrada--mini" aria-label="Ordem das competências" data-acao-mudar="ficha.ordemComp">
          ${BW.core.ORDENS_COMPETENCIA.map(([k, n]) => html`<option value="${k}" ${ordem === k ? 'selected' : ''}>${n}</option>`)}
        </select></label>${botaoNovo('ficha.novo', 'competencies')}`;
    return janela('🎯 Competências', s.competencies.length, acoes, html`
      ${busca(picker)}
      <p class="ficha-legenda">−1 Fraqueza · 0 Leigo · +1 Iniciante · +2 Amador · +3 Intermediário · +4 Avançado</p>
      ${linhas}`);
  }

  function maestrias(s, catalog) {
    const picker = renderSearchPicker('sheet-mastery',
      catalog.masteries.map((m, i) => ({ value: i, label: m.name, group: m.category || 'Arma', hint: m.desc, owned: s.masteries.some(x => (x.name || '').toLowerCase() === m.name.toLowerCase()) })),
      i => pullMasteryToSheet(i),
      { placeholder: '🔍 Buscar maestria' });
    const livres = num(s.progression?.masteryPoints);
    const cartoes = s.masteries.map((m, i) => {
      const max = m.maxExp !== undefined ? m.maxExp : (MAX_MAESTRIA_PADRAO[num(m.level)] || 350);
      const pronta = num(m.exp) >= num(max) && num(max) > 0 && num(m.level) < 4;
      return html`<div class="registro ${pronta ? 'is-pronta' : ''}" id="mastery-card-${i}" data-cor="ouro">
        <div class="registro__linha">
          ${campoItem('masteries', i, 'name', m.name, 'Ex: Arma Versátil, Catalisador…', 'registro__nome')}
          ${mover('masteries', i, s.masteries.length)}
          ${remover('masteries', i)}
        </div>
        <div class="registro__campos registro__campos--maestria">
          ${rotulado('Nível', html`<input class="entrada entrada--mini entrada--num" type="number" min="0" max="4" value="${m.level}" data-acao-mudar="ficha.maestria" data-arg="${i}|level">`)}
          ${rotulado('EXP atual', html`<input class="entrada entrada--mini entrada--num" type="number" min="0" value="${m.exp ?? 0}" data-acao-digitar="ficha.maestria" data-arg="${i}|exp">`)}
          ${rotulado('EXP máx.', html`<input class="entrada entrada--mini entrada--num" type="number" min="1" value="${max}" data-acao-digitar="ficha.maestria" data-arg="${i}|maxExp">`)}
          ${rotulado('Bônus', html`<span class="registro__valor">${formatMod(getMasteryBonusFromLevel(m.level))}</span>`)}
        </div>
        ${livres > 0 ? html`<div class="registro__linha registro__linha--fim no-print">
          <span class="campo__rotulo">Alocar pontos</span>
          <input class="entrada entrada--mini entrada--num registro__curto" id="mastery-alloc-${i}" type="number" min="1" max="${livres}" value="${Math.min(livres, Math.max(1, num(max) - num(m.exp)))}" aria-label="Pontos a alocar">
          <button type="button" class="btn btn--pequeno btn--primario" data-acao="ficha.alocarMaestria" data-arg="${i}">${BW.ui.icone('descer')} Alocar</button>
        </div>` : ''}
        <div class="registro__aviso ${pronta ? '' : 'hidden'}" id="mastery-ready-${i}">
          <span>${BW.ui.icone('brilho')} Pronta para subir de nível!</span>
          ${isWeaponMastery(m) ? html`<button type="button" class="btn btn--pequeno btn--primario no-print" data-acao="ficha.subirMaestria" data-arg="${i}" title="Desconta a EXP do nível, sobe +1 nível e ajusta o Máx. para o próximo nível">${BW.ui.icone('subir')} Subir nível</button>` : ''}
        </div>
      </div>`;
    });
    return janela('⚒️ Maestrias', s.masteries.length, botaoNovo('ficha.novo', 'masteries'), html`
      ${busca(picker)}
      <p class="ficha-legenda">Nv 1 (0) · Nv 2 (+1) · Nv 3 (+2) · Nv 4 (+3)</p>
      <div class="pontos ${livres > 0 ? 'is-ativo' : ''}">
        <span class="campo__rotulo">Pontos de Maestria livres</span>
        <span class="pontos__ctrl no-print">
          <button type="button" class="btn btn--pequeno" data-acao="ficha.poolMaestria" data-arg="-1" aria-label="Menos um ponto">−</button>
          <input class="entrada entrada--mini entrada--num bw-no-step" type="number" min="0" value="${livres}" aria-label="Pontos livres" data-acao-mudar="ficha.poolMaestriaValor">
          <button type="button" class="btn btn--pequeno" data-acao="ficha.poolMaestria" data-arg="1" aria-label="Mais um ponto">+</button>
        </span>
        <small>Vêm da EXP de personagem. Use "Alocar" numa maestria para colocar os pontos nela.</small>
      </div>
      ${cartoes}`);
  }

  function vantagens(s, catalog) {
    const picker = renderSearchPicker('sheet-adv',
      catalog.advantages.map((v, i) => ({ value: i, label: v.name, group: v.category, hint: v.desc, owned: s.advantages.some(x => (x.name || '').toLowerCase() === v.name.toLowerCase()) })),
      i => pullAdvantageToSheet(i),
      { placeholder: '🔍 Buscar vantagem' });
    const cartoes = s.advantages.length
      ? s.advantages.map((v, i) => html`<div class="registro" data-cor="lavanda">
          <div class="registro__linha">
            ${campoItem('advantages', i, 'name', v.name, 'Nome da vantagem', 'registro__nome')}
            ${lerNoCodex(v.name)}
            <select class="entrada entrada--mini" aria-label="Categoria" data-acao-mudar="ficha.item" data-arg="advantages|${i}|category">
              ${CATEGORIAS_VANTAGEM.map(c => html`<option value="${c}" ${v.category === c ? 'selected' : ''}>${c}</option>`)}
            </select>
            ${mover('advantages', i, s.advantages.length)}
            ${remover('advantages', i)}
          </div>
          ${caixaTexto(v.desc, 'ficha.item', `advantages|${i}|desc`, 'Efeito da vantagem…')}
        </div>`)
      : vazio('Escolha uma vantagem na busca acima para puxar o efeito dela.');
    return janela('🌟 Vantagens', s.advantages.length, botaoNovo('ficha.novo', 'advantages'), html`${busca(picker)}${cartoes}`);
  }

  B.pericias = s => {
    const catalog = getGrimoireCatalog();
    return html`<div id="sheet-sec-comp" class="ficha-colunas ficha-colunas--pericias">${competencias(s, catalog)}${maestrias(s, catalog)}${vantagens(s, catalog)}</div>`;
  };

  // 📖 ao lado do nome: abre o verbete do Códex com esse nome (raça, classe, habilidade…)
  const lerNoCodex = nome => { const a = BW.codex.achar(nome); return a ? html`<button type="button" class="btn btn--pequeno btn--fantasma btn--icone no-print" data-acao="codex.abrir" data-arg="${a.sec.id}|${a.item.id}" title="Ler no Códex: ${a.item.title}" aria-label="Ler ${a.item.title} no Códex">${BW.ui.icone('livro')}</button>` : ''; };

  // ------------------------------------------------------------------ Habilidades
  // Cartão de habilidade com ícone, nome, rank opcional e descrição
  // Ícone ocupa duas linhas à esquerda (nome em cima; ferramentas do ícone embaixo);
  // a descrição usa a largura inteira do cartão.
  const cartaoHabilidade = (lista, i, h, total, { cor, reserva, dicaNome, dicaDesc, comRank }) => html`<div class="registro registro--icone" data-cor="${cor}">
    ${iconeMoldura(h.icon, reserva)}
    <div class="registro__linha">
      ${campoItem(lista, i, 'name', h.name, dicaNome, 'registro__nome')}
      ${lerNoCodex(h.name)}
      ${comRank ? seletorRank(lista, i, h.rank) : ''}
      ${mover(lista, i, total)}
      ${remover(lista, i)}
    </div>
    <div class="registro__sub">${iconeFerramentas(lista, i, h.icon)}${comRank ? nivelSkill(lista, i, h, { opcional: true }) : ''}</div>
    ${caixaTexto(h.desc, 'ficha.item', `${lista}|${i}|desc`, dicaDesc)}
  </div>`;
  const cartoes = itens => html`<div class="ficha-cartoes">${itens}</div>`;

  B.habilidades = s => {
    const catalog = getGrimoireCatalog();
    const fontes = janela('✨ Habilidades Fonte', s.sourceSkills.length, botaoNovo('ficha.novo', 'sourceSkills'), html`
      ${busca(renderSearchPicker('sheet-source',
        catalog.sourceSkills.map((sk, i) => ({ value: i, label: sk.name, icon: sk.icon || '✨', group: sk.category, hint: sk.desc, owned: s.sourceSkills.some(x => (x.name || '').toLowerCase() === sk.name.toLowerCase()) })),
        i => pullSourceSkillToSheet(i),
        { placeholder: '🔍 Buscar Fonte (Rank F)' }))}
      ${s.sourceSkills.length
        ? cartoes(s.sourceSkills.map((f, i) => cartaoHabilidade('sourceSkills', i, f, s.sourceSkills.length, { cor: 'ouro', reserva: '✨', dicaNome: 'Ex: Kan, Golpeador, Eshar…', dicaDesc: 'Efeito base da Fonte (Rank F)…' })))
        : vazio('Puxe suas Fontes (Kan, Golpeador, Eshar, Mayar…) na busca acima.')}`, '', 'fontes');

    const racaSkills = catalog.allSkills.map((sk, i) => ({ sk, i })).filter(({ sk }) => sk.sectionId === 'racas');
    const raca = janela('🧬 Habilidades de Raça', s.raceSkills.length, botaoNovo('ficha.novo', 'raceSkills'), html`
      ${busca(renderSearchPicker('sheet-raceskill',
        racaSkills.map(({ sk, i }) => ({ value: i, label: sk.name, icon: sk.icon || '🧬', group: `${sk.category} • Rank ${sk.rank}`, hint: sk.desc, owned: s.raceSkills.some(x => (x.name || '').toLowerCase() === (sk.rawName || sk.name).toLowerCase()) })),
        i => pullGrimoireSkillToList('raceSkills', i),
        { placeholder: '🔍 Buscar habilidade racial' }))}
      ${s.raceSkills.length
        ? cartoes(s.raceSkills.map((r, i) => cartaoHabilidade('raceSkills', i, r, s.raceSkills.length, { cor: 'lavanda', reserva: '🧬', dicaNome: 'Nome da habilidade racial', dicaDesc: 'Descrição, custos e efeitos…', comRank: true })))
        : vazio('Escolha sua Raça na Identidade ou puxe uma habilidade racial acima.')}`, '', 'raca');

    const classeSkills = catalog.allSkills.map((sk, i) => ({ sk, i })).filter(({ sk }) => sk.sectionId === 'classes' || sk.sectionId === 'subclasses');
    const classe = janela('⚔️ Habilidades de Classe', s.classSkills.length, botaoNovo('ficha.novo', 'classSkills'), html`
      ${busca(renderSearchPicker('sheet-classskill',
        classeSkills.map(({ sk, i }) => ({ value: i, label: sk.name, icon: sk.icon || '⚔️', group: `${sk.sourceItemTitle} • Rank ${sk.rank}`, hint: sk.desc, owned: s.classSkills.some(x => (x.name || '').toLowerCase() === (sk.rawName || sk.name).toLowerCase()) })),
        i => pullGrimoireSkillToList('classSkills', i),
        { placeholder: '🔍 Buscar habilidade de classe/subclasse' }))}
      ${s.classSkills.length
        ? cartoes(s.classSkills.map((c, i) => cartaoHabilidade('classSkills', i, c, s.classSkills.length, { cor: 'ciano', reserva: '⚔️', dicaNome: 'Nome da habilidade de classe', dicaDesc: 'Descrição, custos e efeitos…', comRank: true })))
        : vazio('Puxe sua especialização de classe ou subclasse na busca acima.')}`, '', 'classe');

    return html`<div id="sheet-sec-skills" class="ficha-pilha">${fontes}${raca}${classe}</div>`;
  };

  // ------------------------------------------------------------------ Slots
  // Previsão de slots: previstos pela classe/atributos x preenchidos (computeExpectedSlots)
  function orcamento(s, tipo) {
    ensureSheetProgression(s);
    const exp = computeExpectedSlots(s);
    const meus = exp[tipo];
    const livresQualquer = exp.any.length;
    const preenchidos = countFilledSlots(tipo === 'tech' ? s.techniques : s.spells);
    const sobra = meus.length - preenchidos;
    const partes = {};
    meus.forEach(sl => { (partes[sl.from] = partes[sl.from] || []).push(sl.rank); });
    const detalhe = Object.entries(partes).map(([de, ranks]) => `${de}: ${ranks.join(', ')}`).join(' • ');
    return html`<div class="orcamento" data-estado="${sobra > 0 ? 'livre' : sobra < 0 ? 'acima' : 'ok'}">
      <span>${BW.ui.icone('caixa')} Previstos <b>${meus.length}</b>${livresQualquer ? ` (+${livresQualquer} livre p/ Técnica ou Magia)` : ''} · Preenchidos <b>${preenchidos}</b> ·
        <strong class="orcamento__sobra">${sobra >= 0 ? `${sobra} disponível(is)` : `${-sobra} acima do previsto`}</strong></span>
      <span class="orcamento__ctrl no-print">
        <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.slotManual" data-arg="${tipo}|1" title="Slot bônus manual (ex.: Path, item, Mestre)">＋</button>
        <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.slotManual" data-arg="${tipo}|-1" title="Remover slot bônus manual">−</button>
      </span>
      <small class="orcamento__detalhe">${detalhe || 'Sem classe reconhecida no grimório'}</small>
    </div>`;
  }

  const textoBonus = (rotulo, valor) => {
    const extras = calcRecommendedSlots(valor);
    return `Bônus por ${rotulo} (${valor}): ${extras.length ? extras.map(r => `+1 Rank ${r}`).join(', ') : `Nenhum extra (${rotulo === 'Destreza' ? 'DES' : 'CON'} < 10)`}`;
  };

  // Skill reserva do slot (troca no Descanso Longo)
  function reserva(lista, i, slot) {
    const r = slot.reserve || {};
    const tem = String(r.name || '').trim();
    const magia = lista === 'spells';
    const arg = p => `${lista}|${i}|${p}`;
    return html`<details class="reserva" ${tem ? 'open' : ''}>
      <summary>${BW.ui.icone('ideia')} Skill reserva do slot <span class="reserva__dica">(troca no Descanso Longo · Rank ${slot.rank || 'E'})</span>${tem ? html` <strong>${r.name}</strong>` : ''}</summary>
      ${sheetCannotLongRest() ? html`<p class="reserva__aviso">${BW.ui.icone('alerta')} A raça deste personagem não faz Descanso Longo: não pode usar a troca de skills.</p>` : ''}
      <div class="registro__linha">
        <input class="entrada entrada--mini registro__nome" type="text" value="${r.name || ''}" placeholder="Nome da skill guardada (mesmo Rank ${slot.rank || 'E'})" aria-label="Nome da skill reserva" data-acao-mudar="ficha.reservaNome" data-arg="${arg('name')}">
        ${tem ? html`<button type="button" class="btn btn--pequeno btn--perigo btn--icone no-print" data-acao="ficha.reservaLimpar" data-arg="${lista}|${i}" title="Apagar a reserva" aria-label="Apagar a reserva">✕</button>` : ''}
      </div>
      <div class="registro__campos">
        ${magia ? rotulado('Elemento', html`<input class="entrada entrada--mini" type="text" value="${r.element || ''}" data-acao-digitar="ficha.reserva" data-arg="${arg('element')}">`) : ''}
        ${rotulado('Custo PA', html`<input class="entrada entrada--mini" type="text" value="${r.costPA || ''}" data-acao-digitar="ficha.reserva" data-arg="${arg('costPA')}">`)}
        ${rotulado('Custo MP', html`<input class="entrada entrada--mini" type="text" value="${r.costMP || ''}" data-acao-digitar="ficha.reserva" data-arg="${arg('costMP')}">`)}
      </div>
      ${caixaTexto(r.desc, 'ficha.reserva', arg('desc'), 'Efeito da skill reserva (fica inutilizável até a troca)…')}
    </details>`;
  }

  function slotCartao(lista, i, sl, magia) {
    const tipoSim = magia ? 'spell' : 'technique';
    return html`<div class="registro registro--icone" data-cor="${magia ? 'ciano' : 'rosa'}">
      ${iconeMoldura(sl.icon, magia ? '🔮' : '🗡️')}
        <div class="registro__linha">
          <span class="registro__num">#${i + 1}</span>
          ${campoItem(lista, i, 'name', sl.name, magia ? 'Nome da magia criada' : 'Nome da técnica criada', 'registro__nome')}
          ${lerNoCodex(sl.name)}
          ${seletorRank(lista, i, sl.rank, 'Rank ')}
          <button type="button" class="btn btn--pequeno btn--fantasma btn--icone no-print" data-acao="ficha.rolarSkill" data-arg="${tipoSim}|${i}" title="Rolar esta habilidade aqui (acerto, dano e custo)" aria-label="Rolar habilidade">${BW.ui.icone('dados')}</button>
          ${remover(lista, i, magia ? 'Remover magia' : 'Remover técnica')}
        </div>
        <div class="registro__sub">
        ${iconeFerramentas(lista, i, sl.icon)}
        ${nivelSkill(lista, i, sl, { evoluir: true })}
        <div class="registro__campos">
          ${magia ? rotulado('Elemento', campoItem(lista, i, 'element', sl.element, 'Fogo…')) : ''}
          ${rotulado('Custo PA', campoItem(lista, i, 'costPA', sl.costPA))}
          ${rotulado('Custo MP', campoItem(lista, i, 'costMP', sl.costMP))}
          ${rotulado(magia ? 'Fontes' : 'Fontes unidas', campoItem(lista, i, 'sources', sl.sources, magia ? 'Eshar + Ruach' : 'Ex: Kan + Golpeador'))}
        </div>
        </div>
        ${caixaTexto(sl.desc, 'ficha.item', `${lista}|${i}|desc`, magia ? 'Efeito da magia, dano, área, duração…' : 'Efeito da técnica, dano, alcance, condições…')}
        ${magia ? reserva(lista, i, sl) : ''}
    </div>`;
  }

  B.slots = s => {
    const tecnicas = janela('🗡️ Slots de Técnicas', s.techniques.length,
      botaoNovo('ficha.novo', 'techniques', '＋ Slot de Técnica'), html`
      <p class="ficha-legenda" id="slots-des-summary">${textoBonus('Destreza', s.attributes.DES)}</p>
      ${orcamento(s, 'tech')}
      ${s.techniques.length ? s.techniques.map((t, i) => slotCartao('techniques', i, t, false)) : vazio('Nenhum slot de Técnica alocado.')}`, '', 'tecnicas');
    const magias = janela('🔮 Slots de Magias', s.spells.length,
      botaoNovo('ficha.novo', 'spells', '＋ Slot de Magia'), html`
      <p class="ficha-legenda" id="slots-con-summary">${textoBonus('Conhecimento', s.attributes.CON)}</p>
      ${orcamento(s, 'spell')}
      ${s.spells.length ? s.spells.map((sp, i) => slotCartao('spells', i, sp, true)) : vazio('Nenhum slot de Magia alocado.')}`, '', 'magias');
    return html`<div id="sheet-sec-slots" class="ficha-colunas ficha-colunas--2">${tecnicas}${magias}</div>`;
  };

  // Imagem de ícone que não carrega (link quebrado, sem internet): volta ao emoji de reserva
  document.addEventListener('error', ev => {
    const img = ev.target;
    const moldura = img && img.tagName === 'IMG' && img.closest('.icone-slot__moldura');
    if (!moldura) return;
    const span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.textContent = moldura.dataset.reserva || '✦';
    img.replaceWith(span);
  }, true);

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const partes = arg => String(arg).split('|');

  // Itens novos: os mesmos valores iniciais da ficha antiga
  const NOVOS = {
    competencies: () => ({ name: '', attr: 'INT', level: 1 }),
    masteries: () => ({ name: '', category: 'Arma', level: 1, exp: 75, maxExp: 350 }),
    advantages: () => ({ name: '', category: 'Luta', desc: '' }),
    sourceSkills: () => ({ name: '', category: 'Elemental', icon: '', desc: '' }),
    raceSkills: () => ({ name: '', type: 'Habilidade Racial', rank: 'E', icon: '', desc: '' }),
    classSkills: () => ({ name: '', type: 'Habilidade de Classe', rank: 'E', icon: '', desc: '' }),
    techniques: () => ({ name: '', rank: 'E', complexity: 1, power: 1, costPA: '2', costMP: '0', sources: '', icon: '', desc: '' }),
    spells: () => ({ name: '', rank: 'E', complexity: 1, power: 1, element: 'Neutro', costPA: '2', costMP: '2', sources: '', icon: '', desc: '' })
  };
  // Recolher/abrir uma janela: só mexe no que está na tela (sem redesenhar a ficha)
  A('ficha.recolher', chave => {
    const caixa = document.querySelector(`[data-recolhe="${chave}"]`);
    if (!caixa) return;
    const fechar = !caixa.classList.contains('is-recolhida');
    caixa.classList.toggle('is-recolhida', fechar);
    caixa.querySelector('.janela__corpo').hidden = fechar;
    const botao = caixa.querySelector('.janela__recolher');
    botao.setAttribute('aria-expanded', fechar ? 'false' : 'true');
    botao.title = fechar ? 'Abrir' : 'Recolher';
    const conjunto = recolhidas();
    if (fechar) conjunto.add(chave); else conjunto.delete(chave);
    guardarRecolhidas(conjunto);
  });
  A('ficha.novo', lista => { if (NOVOS[lista]) addSheetListItem(lista, NOVOS[lista]()); });
  A('ficha.mover', arg => {
    const [lista, i, d] = partes(arg);
    // Competências: mexer com ▲▼ passa a lista para a ordem Manual (a ordem de agora vira o ponto de partida)
    if (lista === 'competencies' && BW.core.ordemCompetencias(playerSheet) !== 'manual') {
      playerSheet.compOrder = 'manual';
      showToast('⇅ Competências na ordem Manual. Para voltar, escolha outra ordem no topo da lista.', 'info');
    }
    moveSheetListItem(lista, Number(i), Number(d));
  });
  A('ficha.remover', arg => { const [lista, i] = partes(arg); removeSheetListItem(lista, Number(i)); });
  A('ficha.item', (arg, el) => {
    const [lista, i, prop] = partes(arg);
    updateSheetListItem(lista, Number(i), prop, el.value);
  });

  // Ícones de habilidade
  A('ficha.iconeArquivo', (arg, el, ev) => { const [lista, i] = partes(arg); handleSheetSkillIconUpload(ev, lista, Number(i)); });
  A('ficha.iconeLink', (arg, el) => { const [lista, i] = partes(arg); setSheetSkillIconLink(lista, Number(i), el.value); });
  A('ficha.iconeLimpar', arg => { const [lista, i] = partes(arg); clearSheetSkillIcon(lista, Number(i)); });

  // Competências
  A('ficha.compTexto', (arg, el) => { const [i, prop] = partes(arg); updateSheetCompetency(Number(i), prop, el.value); });
  A('ficha.compNivel', (i, el) => {
    updateSheetCompetency(Number(i), 'level', Number(el.value));
    el.dataset.sinal = sinal(el.value);
  });
  A('ficha.rolarComp', i => quickRollCompetency(Number(i)));
  A('ficha.ordemComp', (_, el) => { playerSheet.compOrder = el.value; savePlayerSheet(); renderCharacterSheetView(); });

  // Maestrias
  A('ficha.maestria', (arg, el) => { const [i, prop] = partes(arg); updateSheetMasteryField(Number(i), prop, Number(el.value)); });
  A('ficha.poolMaestria', d => adjustMasteryPool(Number(d)));
  A('ficha.poolMaestriaValor', (_, el) => setMasteryPool(el.value));
  A('ficha.alocarMaestria', i => allocateMasteryPoints(Number(i), document.getElementById(`mastery-alloc-${i}`).value));
  A('ficha.subirMaestria', i => levelUpWeaponMastery(Number(i)));

  // Slots
  A('ficha.rolarSkill', arg => { const [tipo, i] = partes(arg); rollSheetSlotSkill(tipo, Number(i)); });
  // Complexidade e Poder
  A('ficha.skillNivel', (arg, el) => {
    const [lista, i, prop] = partes(arg);
    const sk = playerSheet[lista]?.[Number(i)];
    if (!sk) return;
    if (el.value === '') delete sk[prop]; else sk[prop] = Number(el.value);
    savePlayerSheet();
    renderCharacterSheetView();
  });
  A('ficha.nivelMais', arg => {
    const [lista, i, q] = partes(arg);
    const sk = playerSheet[lista]?.[Number(i)];
    if (!sk) return;
    const a = SN.ler(sk);
    sk.complexity = a.c; sk.power = a.p;
    const k = q === 'c' && a.c < SN.max('c') ? 'complexity' : 'power';
    sk[k] += 1;
    savePlayerSheet();
    renderCharacterSheetView();
  });
  let evoluirPendente = null;
  A('ficha.evoluirEscolha', q => { const fn = evoluirPendente; evoluirPendente = null; if (fn) fn(q); });
  // Pôr ponto num slot com skill: o slot sobe de Rank e leva a skill junto (+1 em Complexidade ou Poder)
  A('ficha.evoluirSlot', arg => {
    const [lista, i] = partes(arg);
    const sk = playerSheet[lista]?.[Number(i)];
    if (!sk) return;
    const prox = SN.proximo(sk.rank);
    const custo = SN.custo(sk.rank);
    if (!prox || !custo) return;
    ensureSheetProgression(playerSheet);
    const pts = playerSheet.progression.points;
    const tipo = lista === 'spells' ? 'spell' : 'tech';
    const tem = (Number(pts[tipo]) || 0) + (Number(pts.free) || 0);
    const a = SN.ler(sk);
    const nome = String(sk.name || '').trim() || (lista === 'spells' ? 'esta magia' : 'esta técnica');
    const escolher = qual => {
      const doTipo = Math.min(custo, Number(pts[tipo]) || 0);
      const livres = Math.min(custo - doTipo, Number(pts.free) || 0);
      pts[tipo] = (Number(pts[tipo]) || 0) - doTipo;
      pts.free = (Number(pts.free) || 0) - livres;
      const de = sk.rank || 'E';
      SN.evoluir(sk, qual);
      BW.ui.janela.fechar('bw-evoluir-slot');
      savePlayerSheet();
      renderCharacterSheetView();
      const faltou = custo - doTipo - livres;
      showToast(`⬆ ${nome}: Rank ${de} → ${sk.rank} (Complexidade ${sk.complexity} · Poder ${sk.power})${faltou ? ` · faltaram ${faltou} pt no contador` : ''}`, faltou ? 'warning' : 'success');
    };
    evoluirPendente = escolher;
    const pode = k => (k === 'c' ? a.c < SN.max('c') : a.p < SN.max('p'));
    BW.ui.janela.abrir('bw-evoluir-slot', {
      titulo: `Evoluir slot: Rank ${sk.rank || 'E'} → ${prox}`,
      icone: 'ideia',
      sub: nome,
      tamanho: 'estreita',
      corpo: html`<p class="modal__texto">Custa <strong>${custo} ponto${custo > 1 ? 's' : ''}</strong> (de ${tipo === 'spell' ? 'Magia' : 'Técnica'} ou livres). No contador: <strong>${tem}</strong>.</p>
        ${tem < custo ? html`<p class="nivel-skill__aviso">O contador não tem pontos suficientes. Dá para evoluir assim mesmo (o Mestre decide); o que faltar não é descontado.</p>` : ''}
        <p class="modal__texto">Agora: Complexidade <strong>${a.c}</strong> · Poder <strong>${a.p}</strong>. Escolha qual sobe +1:</p>
        <div class="nivel-skill__escolha">
          <button type="button" class="btn btn--primario" data-acao="ficha.evoluirEscolha" data-arg="c" ${pode('c') ? '' : 'disabled'}>+1 Complexidade<small>efeitos, funções e versatilidade</small></button>
          <button type="button" class="btn btn--primario" data-acao="ficha.evoluirEscolha" data-arg="p" ${pode('p') ? '' : 'disabled'}>+1 Poder<small>força e intensidade dos efeitos</small></button>
        </div>`
    });
  });
  A('ficha.slotManual', arg => { const [tipo, d] = partes(arg); adjustManualSlots(tipo, Number(d)); });
  A('ficha.reserva', (arg, el) => {
    const [lista, i, prop] = partes(arg);
    updateSlotReserve(lista, Number(i), prop, el.value);
  });
  A('ficha.reservaNome', (arg, el) => { const [lista, i] = partes(arg); updateSlotReserve(lista, Number(i), 'name', el.value); renderCharacterSheetView(); });
  A('ficha.reservaLimpar', arg => { const [lista, i] = partes(arg); clearSlotReserve(lista, Number(i)); });
})();
