// =========================================================================
// CASCA (v1.0): trilho de medalhões, gaveta, topo, barra de atalhos e rotas.
//
// Rotas (endereço depois do #, dá para salvar nos favoritos):
//   #menu #ficha #livro #compendio #grimorio #simulador #sala #mesa #tempo #treino #estilo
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
  // Compêndio e Grimório dividem o mesmo medalhão (e a mesma gaveta, em dois grupos)
  const MEDALHAO_DO_LAYOUT = { livro: 'livro', compendio: 'compendio', grimorio: 'compendio' };
  const LAYOUTS_DO_MEDALHAO = { livro: ['livro'], compendio: ['compendio', 'grimorio'] };
  const NOME_GAVETA = { livro: 'Livro de Regras', compendio: 'Compêndio & Grimório' };
  const LAYOUT_PADRAO = {
    introducao: 'livro', competencias: 'livro', maestrias: 'livro', elementos: 'livro', combate: 'livro',
    racas: 'compendio', classes: 'compendio', subclasses: 'compendio', 'monstros-npcs': 'compendio', itens: 'compendio',
    'habilidades-fonte': 'grimorio', vantagens: 'grimorio'
  };
  S.layoutDoCapitulo = sec => (sec && S.LAYOUTS[sec.layout] ? sec.layout : (LAYOUT_PADRAO[sec?.id] || 'livro'));

  // ---- Medalhões do trilho (ordem = teclas 1…9) ----
  const ITENS = [
    { id: 'menu', nome: 'Menu', icone: 'menu', abrir: () => openMenuView() },
    { id: 'ficha', nome: 'Ficha', icone: 'ficha', abrir: () => openCharacterSheetView() },
    { id: 'livro', nome: 'Livro', icone: 'livro', capitulos: true },
    { id: 'compendio', nome: 'Compêndio', icone: 'compendio', capitulos: true, titulo: 'Compêndio & Grimório: raças, classes, monstros, itens, fontes e vantagens' },
    { id: 'simulador', nome: 'Simular', icone: 'dados', abrir: () => openDiceSimulatorView() },
    { id: 'sala', nome: 'Sala', icone: 'sala', titulo: 'Multiplayer: o Mestre cria a sala, os jogadores entram com a ficha', abrir: () => openMultiplayerView() },
    { id: 'tempo', nome: 'Linha do Tempo', icone: 'tempo', titulo: 'Linha do Tempo das campanhas', abrir: () => openTimelineView() },
    { id: 'treino', nome: 'Treino', icone: 'treino', titulo: 'Treinamento, energia e humor', abrir: () => openTrainingView() }
  ];
  const BAIXO = [
    { id: 'gaveta-mestre', nome: 'Mestre', icone: 'mestre', titulo: 'Modo Mestre: senha, edição do livro e exportações' },
    { id: 'gaveta-dados', nome: 'Dados', icone: 'salvar', titulo: 'Backup, carregar JSON e guia de estilo' }
  ];
  const ROTAS_SEM_MEDALHAO = { mesa: { medalhao: 'ficha', abrir: () => openTableModeView() } };
  const VIEW_PARA_ROTA = { MENU: 'menu', SHEET: 'ficha', SIMULATOR: 'simulador', MULTIPLAYER: 'sala', TABLE: 'mesa', TIMELINE: 'tempo', TRAINING: 'treino', ESTILO: 'estilo' };

  function desenharTrilho() {
    const med = (it, i) => html`<button type="button" class="medalhao" data-acao="casca.medalhao" data-arg="${it.id}" data-rota="${it.id}"
        title="${(it.titulo || it.nome) + (i !== undefined && i < 9 ? ` (tecla ${i + 1})` : '')}">
        <span class="medalhao__disco">${icone(it.icone)}</span><span class="medalhao__nome">${it.nome}</span>
      </button>`;
    const emblema = document.querySelector('link[rel="icon"]')?.getAttribute('href') || '';
    $('trilho').innerHTML = html`<div class="trilho__marca">${emblema ? html`<img class="trilho__emblema" src="${emblema}" alt="" width="40" height="40">` : ''}<b>BIT'S</b>WORLD</div>
      ${ITENS.map((it, i) => med(it, i))}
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
    return VIEW_PARA_ROTA[currentView] || '';
  }
  function medalhaoDaRota(rota) {
    if (ROTAS_SEM_MEDALHAO[rota]) return ROTAS_SEM_MEDALHAO[rota].medalhao;
    if (!rota.startsWith('cap-')) return rota;
    const sec = appData.sections.find(s => s.id === rota.slice(4));
    return MEDALHAO_DO_LAYOUT[S.layoutDoCapitulo(sec)];
  }
  function sincronizarTrilho() {
    const rota = rotaAtual();
    const aceso = S.gavetaAberta() ? (LAYOUTS_DO_MEDALHAO[S.modoGaveta] ? S.modoGaveta : 'gaveta-' + S.modoGaveta) : medalhaoDaRota(rota);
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
    if (rota && location.hash.slice(1) !== rota) {
      try { history.replaceState(null, '', '#' + rota); } catch { /* file:// em alguns navegadores */ }
    }
    const mestre = typeof isGMMode !== 'undefined' && isGMMode;
    const est = $('atalhos-mestre');
    if (est) { est.textContent = mestre ? 'Modo Mestre: ativo' : 'Modo Mestre: trancado'; est.dataset.ativo = mestre ? '1' : '0'; }
  };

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
    if (ROTAS_SEM_MEDALHAO[rota]) { ROTAS_SEM_MEDALHAO[rota].abrir(); return true; }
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

  // Medalhão: telas abrem direto; Livro/Compêndio/Grimório abrem a gaveta de capítulos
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
      if (medalhaoDaRota(rotaAtual()) !== id) abrirPrimeiroCapitulo(id);
      S.abrirGaveta(id);
      return;
    }
    S.fecharGaveta();
    it.abrir();
  });
  BW.ui.acao('casca.fecharGaveta', () => S.fecharGaveta());
  BW.ui.acao('casca.capitulos', () => {
    const sec = getCurrentSection();
    S.abrirGaveta(currentView === 'GRIMOIRE' ? MEDALHAO_DO_LAYOUT[S.layoutDoCapitulo(sec)] : 'livro');
  });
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
    $('atalhos-versao').textContent = 'v' + BW.VERSAO;
    const rota = location.hash.slice(1);
    if (!(rota && S.ir(rota))) S.sincronizar();
  };
})();
