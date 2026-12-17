// =========================================================================
// CASCA (v1.0): trilho de medalhões, gaveta, topo (com o "?" da janela de atalhos) e rotas.
//
// Navegação por intenção (UI/UX 2.2): Jogar · Personagem · Códex · Campanha.
//   Jogar       Ficha no modo Jogar (#jogar, #mesa) · Ajustes avançados = Simulador (#simulador)
//   Personagem  Ficha no modo Editar (#ficha) · Treino (#treino)
//   Códex       gaveta com Livro de Regras, Compêndio e Grimório (#codex, #livro, #compendio, #grimorio)
//   Campanha    Quadro de Avisos (#menu) · Linha do Tempo (#tempo)
// Rotas (endereço depois do #, dá para salvar nos favoritos):
//   #jogar #ficha #codex #menu #livro #compendio #grimorio #simulador #mesa #tempo #treino #estilo
//   #cap-<id do capítulo>      abre um capítulo do livro
//
// As telas antigas (js/legacy) ainda desenham o conteúdo; a casca só chama as
// funções delas (openCharacterSheetView…) e acompanha a tela atual pelo
// currentView. Cada tela migrada nas próximas fases troca a função chamada aqui.
// =========================================================================
(() => {
  const { html, icone } = BW.ui;
  const S = BW.shell;
  const $ = id => document.getElementById(id);

  // ---- Onde cada capítulo aparece: Livro, Compêndio ou Grimório ----
  // O Mestre pode trocar no capítulo (campo "Aparece em"); sem escolha, vale este mapa.
  S.LAYOUTS = { livro: 'Livro de Regras', compendio: 'Compêndio', grimorio: 'Grimório' };
  // Livro, Compêndio e Grimório: um medalhão só (Códex), gaveta em três grupos.
  // "livro" e "compendio" seguem como modos de gaveta para as rotas antigas.
  const MEDALHAO_DO_LAYOUT = { livro: 'codex', compendio: 'codex', grimorio: 'codex' };
  const LAYOUTS_DO_MEDALHAO = { codex: ['livro', 'compendio', 'grimorio'], livro: ['livro'], compendio: ['compendio', 'grimorio'] };
  const NOME_GAVETA = { codex: 'Códex', livro: 'Livro de Regras', compendio: 'Compêndio & Grimório' };
  const LAYOUT_PADRAO = {
    introducao: 'livro', competencias: 'livro', maestrias: 'livro', elementos: 'livro', combate: 'livro',
    racas: 'compendio', classes: 'compendio', subclasses: 'compendio', 'monstros-npcs': 'compendio', itens: 'compendio',
    'habilidades-fonte': 'grimorio', vantagens: 'grimorio'
  };
  S.layoutDoCapitulo = sec => (sec && S.LAYOUTS[sec.layout] ? sec.layout : (LAYOUT_PADRAO[sec?.id] || 'livro'));

  // ---- Medalhões do trilho (ordem = teclas 1…9) ----
  const fichaEm = modo => () => { BW.telas.ficha.definirModo(modo); openCharacterSheetView(); };
  const ITENS = [
    { id: 'jogar', nome: 'Jogar', icone: 'dados', titulo: 'Jogar: barras, ações com Usar, testes e histórico da sessão', abrir: fichaEm('jogar') },
    { id: 'personagem', nome: 'Personagem', icone: 'ficha', titulo: 'Personagem: a ficha completa para editar e o Treino (entre sessões)', abrir: fichaEm('editar') },
    { id: 'codex', nome: 'Códex', icone: 'livro', capitulos: true, titulo: 'Códex: Livro de Regras, Compêndio e Grimório' },
    { id: 'campanha', nome: 'Campanha', icone: 'tempo', titulo: 'Campanha: Quadro de Avisos e Linha do Tempo', abrir: () => openMenuView() }
  ];
  // Telas de cada medalhão (sub-navegação no topo). A 1ª é a que o medalhão abre.
  const SUBTELAS = {
    jogar: [['jogar', 'Jogar', 'dados'], ['simulador', 'Ajustes avançados', 'engrenagem']],
    personagem: [['ficha', 'Ficha', 'ficha'], ['treino', 'Treino', 'treino']],
    campanha: [['menu', 'Quadro de Avisos', 'alfinete'], ['tempo', 'Linha do Tempo', 'tempo']]
  };
  // Rotas de tela (sem medalhão próprio) → como abrir e qual medalhão acende
  const ROTAS = {
    jogar: { medalhao: 'jogar', abrir: fichaEm('jogar') },
    mesa: { medalhao: 'jogar', abrir: () => openTableModeView() },
    simulador: { medalhao: 'jogar', abrir: () => openDiceSimulatorView() },
    ficha: { medalhao: 'personagem', abrir: fichaEm('editar') },
    treino: { medalhao: 'personagem', abrir: () => openTrainingView() },
    menu: { medalhao: 'campanha', abrir: () => openMenuView() },
    tempo: { medalhao: 'campanha', abrir: () => openTimelineView() }
  };
  const BAIXO = [
    { id: 'gaveta-mestre', nome: 'Mestre', icone: 'mestre', titulo: 'Modo Mestre: senha, edição do livro e exportações' },
    { id: 'gaveta-dados', nome: 'Dados', icone: 'salvar', titulo: 'Backup, carregar JSON e guia de estilo' }
  ];
  const VIEW_PARA_ROTA = { MENU: 'menu', SHEET: 'ficha', SIMULATOR: 'simulador', TABLE: 'mesa', TIMELINE: 'tempo', TRAINING: 'treino', ESTILO: 'estilo' };

  function desenharTrilho() {
    const med = (it, i) => html`<button type="button" class="medalhao" data-acao="casca.medalhao" data-arg="${it.id}" data-rota="${it.id}"
        title="${(it.titulo || it.nome) + (i !== undefined && i < 9 ? ` (tecla ${i + 1})` : '')}">
        <span class="medalhao__disco">${icone(it.icone)}</span><span class="medalhao__nome">${it.nome}</span>
      </button>`;
    const emblema = document.querySelector('link[rel="icon"]')?.getAttribute('href') || '';
    $('trilho').innerHTML = html`<div class="trilho__marca">${emblema ? html`<img class="trilho__emblema" src="${emblema}" alt="" width="40" height="40">` : ''}<b>BIT'S</b>WORLD</div>
      ${ITENS.map((it, i) => med(it, i))}
      <button type="button" class="medalhao medalhao--rolar" data-acao="casca.rolar" title="Rolar: abre o Jogar nos testes">
        <span class="medalhao__disco">${icone('dados')}</span><span class="medalhao__nome">Rolar</span>
      </button>
      <span class="trilho__sep"></span>
      ${BAIXO.map(it => med(it))}`.toString();
  }

  // ---- Gaveta ----
  // modo: 'livro' | 'compendio' (Compêndio + Grimório) | 'mestre' | 'dados'
  S.modoGaveta = null;
  S.abrirGaveta = modo => {
    S.modoGaveta = modo;
    const g = $('sidebar');
    g.dataset.modo = modo;
    g.querySelectorAll('[data-gaveta]').forEach(b => { b.hidden = !b.dataset.gaveta.split(' ').includes(modo); });
    $('gaveta-titulo').textContent = NOME_GAVETA[modo] || (modo === 'mestre' ? 'Modo Mestre' : 'Dados & Backup');
    g.dataset.capitulos = LAYOUTS_DO_MEDALHAO[modo] ? '1' : '';
    if (LAYOUTS_DO_MEDALHAO[modo] && typeof renderSidebar === 'function') renderSidebar();
    g.classList.add('is-aberta');
    $('sidebar-backdrop').classList.add('is-aberta');
    sincronizarTrilho();
  };
  S.fecharGaveta = () => {
    $('sidebar')?.classList.remove('is-aberta');
    $('sidebar-backdrop')?.classList.remove('is-aberta');
    S.modoGaveta = null;
    sincronizarTrilho();
  };
  S.gavetaAberta = () => $('sidebar')?.classList.contains('is-aberta');

  // Tipos de capítulo que a gaveta lista agora (renderSidebar agrupa por eles)
  S.filtroCapitulos = () => LAYOUTS_DO_MEDALHAO[S.modoGaveta] || null;

  // ---- Tela atual → medalhão aceso e endereço ----
  function rotaAtual() {
    if (typeof currentView === 'undefined') return '';
    if (currentView === 'GRIMOIRE') {
      if (typeof searchQuery !== 'undefined' && searchQuery) return 'livro';
      return 'cap-' + currentSectionId;
    }
    if (currentView === 'SHEET' && BW.telas.ficha && BW.telas.ficha.modo() === 'jogar') return 'jogar';
    return VIEW_PARA_ROTA[currentView] || '';
  }
  function medalhaoDaRota(rota) {
    if (ROTAS[rota]) return ROTAS[rota].medalhao;
    if (rota.startsWith('cap-')) return 'codex';
    return rota;
  }
  // Sub-navegação do medalhão aceso (Ficha · Treino; Quadro de Avisos · Linha do Tempo; Jogar · Ajustes avançados)
  function desenharSubnav(rota) {
    const nav = $('casca-subnav');
    if (!nav) return;
    const lista = SUBTELAS[medalhaoDaRota(rota)];
    nav.hidden = !lista;
    nav.innerHTML = lista ? lista.map(([id, nome, ic]) => html`<button type="button" class="subnav__item ${id === rota ? 'is-ativo' : ''}" data-acao="casca.ir" data-arg="${id}" ${id === rota ? 'aria-current="page"' : ''}>${icone(ic)} ${nome}</button>`).join('') : '';
  }
  function sincronizarTrilho() {
    const rota = rotaAtual();
    const aceso = S.gavetaAberta() ? (LAYOUTS_DO_MEDALHAO[S.modoGaveta] ? 'codex' : 'gaveta-' + S.modoGaveta) : medalhaoDaRota(rota);
    desenharSubnav(rota);
    document.querySelectorAll('.medalhao').forEach(b => {
      const on = b.dataset.rota === aceso;
      b.classList.toggle('is-ativo', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    const m = document.querySelector('.medalhao[data-rota="gaveta-mestre"]');
    if (m) m.classList.toggle('is-mestre', typeof isGMMode !== 'undefined' && isGMMode);
  }

  // Chamado pelo código antigo sempre que a tela muda (fim de renderSidebar e updateGMUI)
  S.sincronizar = () => {
    sincronizarTrilho();
    const rota = rotaAtual();
    document.body.dataset.rota = rota || ''; // CSS do celular: no Jogar, o "Rolar" vira botão flutuante
    if (rota && location.hash.slice(1) !== rota) {
      try { history.replaceState(null, '', '#' + rota); } catch { /* file:// em alguns navegadores */ }
    }
    const mestre = typeof isGMMode !== 'undefined' && isGMMode;
    const est = $('atalhos-mestre');
    if (est) { est.textContent = mestre ? 'Modo Mestre: ativo' : 'Modo Mestre: trancado'; est.dataset.ativo = mestre ? '1' : '0'; }
  };

  // ---- Janela de atalhos ("?" no topo ou a tecla ?) ----
  // Fica aqui o que antes era o rodapé fixo: teclas, estado do Modo Mestre e versão.
  const ATALHOS = [
    ['Em qualquer tela', [[['1', '…', '4'], 'Jogar, Personagem, Códex, Campanha'], [['Ctrl', 'K'], 'Buscar no Códex (regras, efeitos, ficha, telas)'], [['/'], 'Filtrar o capítulo aberto'], [['Ctrl', 'Z'], 'Desfazer (Ficha)'], [['Ctrl', 'Y'], 'Refazer (Ficha)'], [['Esc'], 'Fechar janela, gaveta ou ajuste'], [['?'], 'Abrir esta janela']]],
    ['Ficha', [[['Q'], 'Aba anterior'], [['E'], 'Próxima aba']]]
  ];
  S.atalhos = () => {
    const { html } = BW.ui;
    const mestre = typeof isGMMode !== 'undefined' && isGMMode;
    const tecla = k => k === '…' ? '…' : html`<kbd class="tecla">${k}</kbd>`;
    BW.ui.janela.abrir('bw-atalhos-modal', {
      titulo: 'Atalhos do teclado', icone: '❓', tamanho: 'estreita',
      corpo: html`${ATALHOS.map(([grupo, itens]) => html`<h4 class="atalhos-grupo">${grupo}</h4>
        <dl class="atalhos-lista">${itens.map(([teclas, o]) => html`<dt>${teclas.map(tecla)}</dt><dd>${o}</dd>`)}</dl>`)}
        <p class="atalhos-estado"><span id="atalhos-mestre" class="atalhos-estado__mestre" data-ativo="${mestre ? '1' : '0'}">${mestre ? 'Modo Mestre: ativo' : 'Modo Mestre: trancado'}</span>
          <span id="atalhos-versao" class="atalhos-estado__versao">v${BW.VERSAO}</span></p>`
    });
  };
  BW.ui.acao('casca.atalhos', () => S.atalhos());

  // O subtítulo da tela saiu da vista (cabeçalho de uma linha): vira a dica do título
  const sub = $('current-section-subtitle'), tit = $('current-section-title');
  if (sub && tit) {
    const copiar = () => { tit.title = sub.textContent.trim(); };
    new MutationObserver(copiar).observe(sub, { childList: true, characterData: true, subtree: true });
    copiar();
  }

  // ---- Ir para uma rota ----
  S.ir = rota => {
    rota = String(rota || '').replace(/^#/, '');
    if (!rota) return false;
    if (rota.startsWith('cap-')) {
      const id = rota.slice(4);
      if (!appData.sections.some(s => s.id === id)) return false;
      selectSection(id);
      return true;
    }
    if (LAYOUTS_DO_MEDALHAO[rota]) { abrirPrimeiroCapitulo(rota); return true; }
    if (rota === 'grimorio') { abrirPrimeiroCapitulo('compendio', 'grimorio'); return true; }
    if (rota === 'estilo') { BW.telas.estilo.abrir(); return true; }
    if (ROTAS[rota]) { S.fecharGaveta(); ROTAS[rota].abrir(); return true; }
    const it = ITENS.find(i => i.id === rota && i.abrir);
    if (!it) return false;
    it.abrir();
    return true;
  };

  // Abre o 1º capítulo visível do medalhão (ou só de um tipo, quando "so" é dado)
  function abrirPrimeiroCapitulo(medalhao, so) {
    const tipos = so ? [so] : LAYOUTS_DO_MEDALHAO[medalhao];
    const visiveis = appData.sections.filter(s => tipos.includes(S.layoutDoCapitulo(s)) && (!s.restricted || isGMMode));
    if (visiveis.length) selectSection(visiveis[0].id);
  }

  // Medalhão: telas abrem direto; Livro/Compêndio/Grimório só abrem a gaveta de capítulos
  // (a tela atual fica; o capítulo abre quando o usuário escolhe um na gaveta)
  BW.ui.acao('casca.medalhao', id => {
    if (id === 'gaveta-mestre' || id === 'gaveta-dados') {
      const modo = id.slice(7);
      if (S.gavetaAberta() && S.modoGaveta === modo) S.fecharGaveta(); else S.abrirGaveta(modo);
      return;
    }
    const it = ITENS.find(i => i.id === id);
    if (!it) return;
    if (it.capitulos) {
      if (S.gavetaAberta() && S.modoGaveta === id) { S.fecharGaveta(); return; }
      S.abrirGaveta(id);
      return;
    }
    S.fecharGaveta();
    it.abrir();
  });
  BW.ui.acao('casca.fecharGaveta', () => S.fecharGaveta());
  BW.ui.acao('casca.ir', rota => S.ir(rota));
  // Celular: "Rolar" abre o Jogar já nos testes
  BW.ui.acao('casca.rolar', () => {
    S.ir('jogar');
    BW.telas.fichaJogar.irAba('testes', false);
  });
  BW.ui.acao('casca.capitulos', () => S.abrirGaveta('codex'));
  // Botões fixos da gaveta (Mestre, livro, exportar) e do topo do livro
  BW.ui.acao('gaveta.mestre', () => handleGMButtonClick());
  BW.ui.acao('gaveta.novoCapitulo', () => openSectionModal());
  BW.ui.acao('gaveta.padrao', () => requestSetAsDefaultBook());
  BW.ui.acao('gaveta.exportarHtml', quem => exportUpdatedAppHTML(quem === 'jogadores'));
  BW.ui.acao('gaveta.exportarJson', quem => (quem === 'jogadores' ? exportJSON(true) : exportJSON()));
  BW.ui.acao('gaveta.importar', (_, el, ev) => importJSON(ev));
  BW.ui.acao('gaveta.restaurar', () => confirmResetDatabase());
  BW.ui.acao('livro.novoRegistro', () => openEditorModal(currentSectionId));
  BW.ui.acao('casca.estilo', () => { S.fecharGaveta(); S.ir('estilo'); });

  // ---- Teclado ----
  const digitando = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  // Janelas do código antigo: id terminado em "-modal", escondidas com a classe "hidden"
  const modalAberto = () => !!document.querySelector('[id$="-modal"]:not(.hidden)');
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && S.gavetaAberta()) { S.fecharGaveta(); return; }
    if (ev.ctrlKey || ev.altKey || ev.metaKey || digitando(ev.target) || modalAberto()) return;
    if (/^[1-9]$/.test(ev.key)) {
      const it = ITENS[Number(ev.key) - 1];
      if (it) { ev.preventDefault(); document.querySelector(`.medalhao[data-rota="${it.id}"]`)?.click(); }
    } else if (ev.key === '?') {
      ev.preventDefault(); S.atalhos();
    } else if (ev.key === '/') {
      const busca = $('global-search');
      if (busca && busca.offsetParent) { ev.preventDefault(); busca.focus(); }
    }
  });

  window.addEventListener('hashchange', () => {
    const rota = location.hash.slice(1);
    if (rota && rota !== rotaAtual()) S.ir(rota);
  });

  // ---- Início: chamado pelo código antigo depois de carregar o livro e as fichas ----
  S.iniciar = () => {
    desenharTrilho();
    const rota = location.hash.slice(1);
    if (!(rota && S.ir(rota))) S.sincronizar();
  };
})();
