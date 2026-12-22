// =========================================================================
// TELA: MENU (início) — busca rápida, Primeiros Passos, personagem ativo,
// atalhos, backup, últimas rolagens e capítulos.
//   BW.telas.menu.render()      desenha a tela (renderMenuView repassa)
//   BW.telas.menu.achados()     só a lista da busca (redesenha ao digitar)
//
// Regras e dados: legacy/menu.js (busca menuSearchResults) e legacy/qol.js (backup completo).
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const C = BW.ui.c;
  const $ = id => document.getElementById(id);
  const T = BW.telas.menu = {};

  // Atalhos: [chave, ícone, rótulo, abrir]
  const ATALHOS = () => {
    const lvl = Number(playerSheet.info?.level) || 1;
    const pend = typeof bookUpdatePendingCount === 'function' ? bookUpdatePendingCount() : 0;
    return [
      ['ficha', '📜', 'Ficha', () => openCharacterSheetView()],
      ['simulador', '🎲', 'Simulador', () => openDiceSimulatorView()],
      ['treino', '🏋️', 'Treinamento', () => openTrainingView()],
      ['tempo', '⏳', 'Linha do Tempo', () => openTimelineView()],
      ['wizard', '🧙', 'Wizard de Criação', () => openWizardModal()],
      ['gerador', '🎰', 'Gerador de NPC', () => openGeneratorModal()],
      ['fichas', '🗂️', 'Fichas Salvas', () => openSheetsManagerModal()],
      ['mesa', '🎲', 'Jogar (Ficha)', () => openTableModeView()],
      ['validar', '🩺', 'Validar Ficha', () => openSheetValidator()],
      ['loja', '🏪', 'Loja', () => openShopModal()],
      ['levelup', '⬆️', `Level Up (Nv ${Math.min(MAX_CHAR_LEVEL, lvl + 1)})`, () => { openCharacterSheetView(); openLevelUpModal(); }],
      ['livro', '📚', `Atualização do Livro${pend ? ` (${pend})` : ''}`, () => openBookUpdateModal()],
      ['mecanicas', '🔎', 'Verificar Mecânicas', () => openBookMechanicsCheck()],
      ['diag', '🛠️', 'Diagnóstico', () => openDiagnosticsPanel()],
      ['a11y', '♿', 'Acessibilidade', () => openA11yPanel()]
    ];
  };

  const janela = (titulo, corpo, { acoes = '', classe = '', tom = '' } = {}) => html`<section class="janela menu-janela ${classe}" ${tom ? html`data-tom="${tom}"` : ''}>
    <h3 class="janela__titulo"><span>${BW.ui.rotulo(titulo)}</span>${acoes ? html`<span class="janela__acoes">${acoes}</span>` : ''}</h3>
    <div class="janela__corpo">${corpo}</div>
  </section>`;

  // ------------------------------------------------------------------ busca
  T.achados = () => {
    const q = String(menuSearchQuery || '').trim();
    if (!q) return html``;
    if (q.length < 2) return html`<p class="menu-vazio">Digite pelo menos 2 letras.</p>`;
    const res = menuSearchResults(q);
    if (!res.length) return html`<p class="menu-vazio">Nada encontrado para "${q}".</p>`;
    return html`<ul class="menu-achados">${res.map(r => r.kind === 'grim'
      ? html`<li><button type="button" class="menu-achado" data-acao="menu.abrirItem" data-arg="${r.sec.id}|${r.item.id}">
          <span class="menu-achado__icone">${cru(renderIconHTML(r.item.icon || r.sec.icon, '📜', 20))}</span>
          <span class="menu-achado__textos"><b>${r.item.title}</b><small>${r.sec.title}${r.item.category ? ` · ${r.item.category}` : ''}${r.extra ? ` · ${r.extra}` : ''}</small></span>
        </button></li>`
      : html`<li><button type="button" class="menu-achado" data-acao="menu.atalho" data-arg="ficha">
          <span class="menu-achado__icone">${BW.ui.icone('pergaminho')}</span>
          <span class="menu-achado__textos"><b>${r.name}</b><small>Na ficha · ${r.label}</small></span>
        </button></li>`)}</ul>`;
  };

  function busca() {
    return html`<section class="menu-busca" role="search">
      <div class="menu-busca__linha">
        <input id="menu-search" type="search" class="entrada" value="${menuSearchQuery}" autocomplete="off"
          placeholder="Buscar no livro e na sua ficha: raça, classe, skill, vantagem, item…" aria-label="Buscar no livro e na ficha"
          data-acao-digitar="menu.buscar">
        <button type="button" class="btn" data-acao="menu.buscaCompleta" title="Abrir a busca completa do livro (Enter)">Livro ➜</button>
      </div>
      <div id="menu-search-results" aria-live="polite">${T.achados()}</div>
    </section>`;
  }

  // ------------------------------------------------------------------ primeiros passos
  // Cada passo: [ícone, título, texto, botões [ação, arg, rótulo]]
  const PASSOS = [
    ['🧙', 'Crie seu personagem', 'O Wizard guia raça, classe, atributos e competências pelas regras do livro. Com pressa? O Gerador monta um personagem ou NPC inteiro.',
      [['menu.atalho', 'wizard', 'Wizard de Criação'], ['menu.atalho', 'gerador', 'Gerador']]],
    ['📜', 'Use a Ficha', 'Modo Editar para montar e ajustar. Modo Jogar para a mesa: testes e ataques num toque, HP, MP e PA, e o custo de cada ação.',
      [['menu.atalho', 'ficha', 'Abrir a Ficha']]],
    ['📚', 'Consulte as regras', 'Livro de Regras, Compêndio e Grimório ficam no trilho à esquerda. Ctrl+K abre o Códex, que busca tudo; nomes de habilidade na ficha abrem a regra ao lado.',
      [['codex.buscar', '', 'Abrir o Códex']]],
    ['⬆️', 'Suba de nível', 'Com 100 de EXP e um Descanso Longo, o Level Up rola HP e MP, dá pontos de habilidade e oferece subclasses quando o Valor de Subclasse paga o custo delas.',
      [['menu.atalho', 'levelup', 'Level Up']]],
    ['💾', 'Guarde seu progresso', 'Tudo fica salvo neste navegador. Baixe um Backup Completo de vez em quando (aqui ao lado) e use Fichas Salvas para trocar de personagem.',
      [['menu.atalho', 'fichas', 'Fichas Salvas']]],
    ['🎲', 'Jogue online', 'Na Ficha, o botão Roll20 gera a Bio, os atributos e as macros prontas para colar. Para NPC, marque "Gerar para NPC".',
      []]
  ];

  function primeirosPassos() {
    return janela('🧭 Primeiros Passos', html`<ol class="menu-passos">${PASSOS.map(([ic, titulo, texto, botoes], i) => html`
      <li class="menu-passo">
        <span class="menu-passo__numero" aria-hidden="true">${i + 1}</span>
        <div class="menu-passo__corpo">
          <h4 class="menu-passo__titulo">${BW.ui.rotulo(ic)} ${titulo}</h4>
          <p class="menu-passo__texto">${texto}</p>
          ${botoes.length ? html`<div class="menu-linha">${botoes.map(([acao, arg, rot]) => html`<button type="button" class="btn btn--pequeno" data-acao="${acao}" ${arg ? html`data-arg="${arg}"` : ''}>${rot}</button>`)}</div>` : ''}
        </div>
      </li>`)}</ol>
      ${isGMMode ? '' : html`<p class="menu-texto menu-passos__mestre">É o Mestre? Em ☰ Capítulos, o Modo Mestre libera editar o livro e os capítulos trancados.</p>`}`, { classe: 'menu-quadro' });
  }

  // ------------------------------------------------------------------ personagem
  function personagem(s) {
    const v = s.vitals || {};
    const lvl = Number(s.info?.level) || 1;
    const exp = Number(s.info?.exp) || 0;
    const img = sanitizeImageSrc(s.token) || sanitizeImageSrc(s.portrait);
    const medidor = (rotulo, atual, max, tipo) => C.Medidor({ rotulo, atual: Number(atual) || 0, max: Number(max) || 0, tipo });
    return janela('🧝 Personagem ativo', html`
      <div class="menu-heroi">
        <div class="menu-heroi__retrato">${img ? html`<img src="${img}" alt="">` : '🧙'}</div>
        <div class="menu-heroi__dados">
          <strong class="menu-heroi__nome">${s.info?.name || 'Sem nome'}</strong>
          <span class="menu-heroi__origem">${[s.info?.race, s.info?.mainClass, s.info?.subclasses].filter(Boolean).join(' · ') || 'Crie sua ficha no Wizard'}</span>
          ${medidor('HP', v.hpCur, v.hpMax, 'hp')}
          ${medidor('MP', v.mpCur, v.mpMax, 'mp')}
          ${medidor('EXP', exp, EXP_PER_LEVEL, 'exp')}
        </div>
      </div>
      <div class="menu-linha">
        <button type="button" class="btn btn--pequeno" data-acao="menu.descanso">${BW.ui.icone('descanso')} Descanso Longo</button>
        <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="menu.atalho" data-arg="fichas">${BW.ui.icone('pasta')} Trocar ficha</button>
      </div>`, { tom: 'ouro', acoes: html`<span class="menu-nivel">Nível ${lvl}</span>` });
  }

  function atalhos() {
    const erros = typeof bwDiagUnseenErrors === 'function' ? bwDiagUnseenErrors() : 0;
    return janela('🧭 Atalhos', html`<div class="menu-atalhos">${ATALHOS().map(([k, ic, rot]) => html`
      <button type="button" class="menu-atalho" data-acao="menu.atalho" data-arg="${k}">
        <span class="menu-atalho__icone" aria-hidden="true">${BW.ui.rotulo(ic)}</span><span>${rot}</span>
        ${k === 'diag' ? html`<b class="menu-selo ${erros ? '' : 'hidden'}" data-diag-badge aria-label="erros novos">${erros || ''}</b>` : ''}
      </button>`)}</div>`);
  }

  function backup() {
    const st = backupStatus();
    const ultimo = st.lastBackupAt ? `${new Date(st.lastBackupAt).toLocaleDateString('pt-BR')} (${st.days === 0 ? 'hoje' : `há ${st.days} dia(s)`})` : 'nunca';
    return janela('💾 Backup completo', html`
      <p class="menu-texto">Todas as fichas, o livro (com as suas edições) e o simulador num arquivo só.</p>
      <div class="menu-linha">
        <button type="button" class="btn btn--pequeno btn--primario" data-acao="menu.backup">${BW.ui.icone('salvar')} Baixar backup</button>
        <label class="btn btn--pequeno">${BW.ui.icone('restaurar')} Restaurar<input type="file" accept=".json" hidden data-acao-mudar="menu.restaurar"></label>
        <select class="entrada entrada--mini menu-lembrete" aria-label="Lembrete de backup" data-acao-mudar="menu.lembrete">
          ${[[0, '🔕 Sem lembrete'], [3, '🔔 A cada 3 dias'], [7, '🔔 A cada 7 dias'], [14, '🔔 A cada 14 dias'], [30, '🔔 A cada 30 dias']].map(([d, l]) => html`<option value="${d}" ${st.intervalDays === d ? 'selected' : ''}>${l}</option>`)}
        </select>
      </div>`, { acoes: html`<span class="janela__dica ${st.due ? 'menu-atrasado' : ''}">último: ${ultimo}</span>` });
  }

  function rolagens() {
    const ultimas = (simState?.history || []).slice(0, 3);
    if (!ultimas.length) return '';
    return janela('🎲 Últimas rolagens', html`<ul class="menu-rolagens">${ultimas.map(h => html`
      <li><span>${h.label}</span><b>${h.totalTest}${h.mode !== 'teste' ? html` <em>· ${h.finalDamage}</em>` : ''}</b></li>`)}</ul>`);
  }

  function capitulos() {
    return janela('📚 Capítulos do livro', html`<div class="menu-capitulos">${appData.sections.map(sec => {
      const trancado = sec.restricted && !isGMMode;
      return html`<button type="button" class="menu-capitulo ${trancado ? 'is-trancado' : ''}" data-acao="menu.capitulo" data-arg="${sec.id}">
        <span class="menu-capitulo__icone">${cru(renderIconHTML(sec.icon, '📜', 24))}</span>
        <b>${sec.title}</b><small>${trancado ? BW.ui.rotulo('🔒 trancado') : `${sec.items.length} ${sec.items.length === 1 ? 'item' : 'itens'}`}</small>
      </button>`;
    })}</div>`);
  }

  // ------------------------------------------------------------------ tela
  T.render = () => {
    setHeaderIcon('🏰');
    $('current-section-title').textContent = 'Campanha — Primeiros Passos';
    $('current-section-subtitle').textContent = 'Como usar o site, busca rápida e atalhos para todas as telas';
    $('subcategory-tabs').classList.add('hidden');
    $('header-actions-bar').classList.add('hidden');
    const s = playerSheet;
    $('content-area').innerHTML = String(html`<div class="menu">
      ${busca()}
      <div class="menu-colunas">
        ${primeirosPassos()}
        <div class="menu-coluna">
          ${personagem(s)}
          ${atalhos()}
          ${backup()}
          ${rolagens()}
        </div>
      </div>
      ${capitulos()}
    </div>`);
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('menu.buscar', (_, el) => {
    menuSearchQuery = el.value;
    const box = $('menu-search-results');
    if (box) box.innerHTML = String(T.achados());
  });
  A('menu.buscaCompleta', () => menuSearchInGrimoire());
  A('menu.abrirItem', a => { const [sec, item] = String(a).split('|'); openDetailModal(sec, item); });
  A('menu.atalho', k => { const at = ATALHOS().find(x => x[0] === k); if (at) at[3](); });
  A('menu.capitulo', id => selectSection(id));
  A('menu.descanso', () => { applyLongRest(); T.render(); });
  A('menu.backup', () => downloadFullBackup());
  A('menu.restaurar', (_, el, ev) => importFullBackup(ev));
  A('menu.lembrete', (_, el) => setBackupInterval(el.value));

  // Enter na busca abre a busca completa do livro
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target?.id === 'menu-search') { e.preventDefault(); menuSearchInGrimoire(); }
  });
})();
