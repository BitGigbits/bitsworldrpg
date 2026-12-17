// =========================================================================
// CÓDEX (UI/UX 2.3): busca única, links para os verbetes e leitura lateral.
//
//   BW.codex.achar(nome)        { sec, item } do verbete com esse título (ou que
//                               traz uma habilidade com esse nome), ou null
//   BW.codex.link(nome, rotulo) botão que abre o verbete; sem verbete, só o texto
//   BW.codex.buscar(q)          resultados da busca única (telas, livro, efeitos, ficha)
//   BW.codex.abrirBusca()       janela da busca (Ctrl+K ou o botão do topo)
//
// A leitura continua sendo BW.telas.livro.abrir (janela #detail-modal), agora
// num painel lateral que deixa a ficha visível e usável (components/modal.css).
// Capítulos trancados só aparecem no Modo Mestre.
// =========================================================================
(() => {
  const { html } = BW.ui;
  const X = BW.codex = {};
  const ID_BUSCA = 'bw-codex-busca';

  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  // "Kan |F|", "Fenda de Magma (Rank D)" → "kan", "fenda de magma"
  const nucleo = s => norm(String(s || '').replace(/\|[^|]*\|/g, '').replace(/\([^)]*\)/g, ''));

  // Índice título → verbete (refeito quando o livro ou o Modo Mestre mudam)
  let cache = { chave: '', mapa: null };
  function indice() {
    const total = (appData.sections || []).reduce((n, s) => n + (s.items || []).length, 0);
    const chave = `${(appData.sections || []).length}:${total}:${isGMMode ? 1 : 0}`;
    if (cache.chave === chave && cache.mapa) return cache.mapa;
    const mapa = new Map();
    const por = (nome, sec, item) => { const k = nucleo(nome); if (k && !mapa.has(k)) mapa.set(k, { sec, item }); };
    (appData.sections || []).forEach(sec => {
      if (sec.restricted && !isGMMode) return;
      (sec.items || []).forEach(item => por(item.title, sec, item));
    });
    // nomes de habilidades levam ao verbete que as traz (raça, classe, fonte…)
    (appData.sections || []).forEach(sec => {
      if (sec.restricted && !isGMMode) return;
      (sec.items || []).forEach(item => (item.skills || []).forEach(sk => por(sk.name, sec, item)));
    });
    cache = { chave, mapa };
    return mapa;
  }
  X.achar = nome => indice().get(nucleo(nome)) || null;

  X.link = (nome, rotulo = nome) => {
    const a = X.achar(nome);
    return a
      ? html`<button type="button" class="codex-link" data-acao="codex.abrir" data-arg="${a.sec.id}|${a.item.id}" title="Ler no Códex: ${a.item.title}">${rotulo}</button>`
      : html`${rotulo}`;
  };

  // ---- Busca única ----
  const TELAS = [
    ['jogar', 'Jogar', 'dados', 'Ficha em modo de jogo'], ['ficha', 'Personagem · Ficha', 'ficha', 'Editar a ficha'],
    ['treino', 'Personagem · Treino', 'treino', 'Centro de Treinamento'], ['menu', 'Campanha · Quadro de Avisos', 'alfinete', 'Avisos do Mestre'],
    ['tempo', 'Campanha · Linha do Tempo', 'tempo', 'Campanhas em ordem'], ['simulador', 'Ajustes avançados (Simulador)', 'engrenagem', 'Afinidade do alvo, multiplicadores, Combo Link']
  ];
  const ABA_DA_FICHA = { techniques: 'habilidades', spells: 'habilidades', classSkills: 'habilidades', raceSkills: 'habilidades', sourceSkills: 'habilidades', advantages: 'pericias', competencies: 'pericias', masteries: 'pericias', itens: 'inventario' };

  X.buscar = q => {
    const t = norm(q);
    if (t.length < 2) return [];
    const out = [];
    TELAS.forEach(([rota, nome, icone, sub]) => { if (norm(nome).includes(t)) out.push({ tipo: 'tela', nota: 0, nome, sub, icone, arg: rota }); });
    (appData.sections || []).forEach(sec => {
      if (sec.restricted && !isGMMode) return;
      if (norm(sec.title).includes(t)) out.push({ tipo: 'capitulo', nota: 1, nome: sec.title, sub: 'Capítulo do Códex', icone: 'livro', arg: sec.id });
      (sec.items || []).forEach(item => {
        const titulo = norm(item.title);
        const hab = (item.skills || []).find(sk => norm(sk.name).includes(t));
        const efeito = /^efeitos?\b/i.test(String(item.category || ''));
        const texto = norm(`${item.category} ${item.badge} ${item.subtitle} ${item.summary}`);
        if (titulo.includes(t) || hab || texto.includes(t)) {
          out.push({
            tipo: efeito ? 'efeito' : 'verbete', nota: titulo.startsWith(t) ? 0.2 : titulo.includes(t) ? 0.5 : hab ? 1.2 : 2,
            nome: item.title, sub: hab && !titulo.includes(t) ? `Habilidade: ${hab.name} · ${sec.title}` : `${efeito ? 'Efeito' : sec.title}${item.category ? ' · ' + item.category : ''}`,
            icone: efeito ? 'brilho' : 'pergaminho', arg: `${sec.id}|${item.id}`
          });
        }
      });
    });
    const s = playerSheet;
    const naFicha = (lista, rotulo, campo) => (s[lista] || []).forEach(x => {
      if (norm(x.name).includes(t)) out.push({ tipo: 'ficha', nota: 0.8, nome: x.name, sub: `Na sua ficha · ${rotulo}`, icone: 'ficha', arg: campo });
    });
    [['techniques', 'Técnica'], ['spells', 'Magia'], ['classSkills', 'Hab. de Classe'], ['raceSkills', 'Hab. de Raça'], ['sourceSkills', 'Fonte'], ['advantages', 'Vantagem'], ['competencies', 'Competência'], ['masteries', 'Maestria']]
      .forEach(([k, r]) => naFicha(k, r, ABA_DA_FICHA[k]));
    const inv = s.inventoryData || {};
    [...(inv.weightedItems || []), ...(inv.freeItems || [])].forEach(x => { if (norm(x.name).includes(t)) out.push({ tipo: 'ficha', nota: 0.8, nome: x.name, sub: 'Na sua ficha · Item', icone: 'mochila', arg: 'inventario' }); });
    return out.sort((a, b) => a.nota - b.nota || a.nome.localeCompare(b.nome)).slice(0, 40);
  };

  const ACAO_DO_TIPO = { tela: 'codex.tela', capitulo: 'codex.capitulo', verbete: 'codex.abrir', efeito: 'codex.abrir', ficha: 'codex.ficha' };
  const ROTULO_DO_TIPO = { tela: 'Tela', capitulo: 'Capítulo', verbete: 'Códex', efeito: 'Efeito', ficha: 'Ficha' };
  let termo = '';

  function resultadosHTML() {
    const r = X.buscar(termo);
    if (norm(termo).length < 2) return html`<p class="codex-busca__dica">Digite 2 letras ou mais: regras, raças, classes, habilidades, efeitos, itens, a sua ficha e as telas.</p>`;
    if (!r.length) return html`<p class="codex-busca__dica">Nada encontrado para "${termo}".</p>`;
    return html`<ul class="codex-busca__lista" role="listbox" aria-label="Resultados">${r.map((x, i) => html`<li role="option" aria-selected="${String(i === 0)}">
      <button type="button" class="codex-achado ${i === 0 ? 'is-atual' : ''}" data-acao="${ACAO_DO_TIPO[x.tipo]}" data-arg="${x.arg}" data-tipo="${x.tipo}">
        <span class="codex-achado__icone">${BW.ui.icone(x.icone)}</span>
        <span class="codex-achado__textos"><b>${x.nome}</b><small>${x.sub}</small></span>
        <span class="codex-achado__tipo">${ROTULO_DO_TIPO[x.tipo]}</span>
      </button></li>`)}</ul>`;
  }

  X.abrirBusca = () => {
    BW.ui.janela.abrir(ID_BUSCA, {
      titulo: 'Buscar no Códex', icone: '🔍', classe: 'codex-busca',
      faixa: html`<div class="codex-busca__campo"><input id="codex-busca-campo" type="search" class="entrada" autocomplete="off" value="${termo}"
        placeholder="Regra, raça, habilidade, efeito, item da ficha, tela…" aria-label="Buscar no Códex" data-acao-digitar="codex.digitar"></div>`,
      corpo: html`<div id="codex-busca-resultados">${resultadosHTML()}</div>`
    });
    const c = document.getElementById('codex-busca-campo');
    if (c) { c.focus(); c.select(); }
  };
  const fecharBusca = () => BW.ui.janela.fechar(ID_BUSCA);

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('codex.buscar', () => X.abrirBusca());
  A('codex.digitar', (_, el) => {
    termo = el.value;
    const box = document.getElementById('codex-busca-resultados');
    if (box) box.innerHTML = String(resultadosHTML());
  });
  A('codex.abrir', arg => {
    const i = String(arg).indexOf('|');
    fecharBusca();
    BW.telas.livro.abrir(arg.slice(0, i), arg.slice(i + 1));
  });
  A('codex.capitulo', id => { fecharBusca(); BW.shell.fecharGaveta(); selectSection(id); });
  A('codex.tela', rota => { fecharBusca(); BW.shell.ir(rota); });
  A('codex.ficha', aba => {
    fecharBusca();
    BW.shell.ir('ficha');
    if (aba && BW.telas.ficha.aba) BW.telas.ficha.aba(aba, true);
  });

  // Ctrl+K (ou ⌘K) abre a busca em qualquer tela; ↑ ↓ escolhem; Enter abre
  document.addEventListener('keydown', ev => {
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      if (BW.ui.janela.aberta(ID_BUSCA)) document.getElementById('codex-busca-campo')?.focus();
      else X.abrirBusca();
      return;
    }
    if (!BW.ui.janela.aberta(ID_BUSCA) || !['ArrowDown', 'ArrowUp', 'Enter'].includes(ev.key)) return;
    const itens = [...document.querySelectorAll(`#${ID_BUSCA} .codex-achado`)];
    if (!itens.length) return;
    let i = itens.findIndex(b => b.classList.contains('is-atual'));
    if (ev.key === 'Enter') { ev.preventDefault(); (itens[i] || itens[0]).click(); return; }
    ev.preventDefault();
    i = (i + (ev.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length;
    itens.forEach((b, k) => { b.classList.toggle('is-atual', k === i); b.parentElement.setAttribute('aria-selected', String(k === i)); });
    itens[i].scrollIntoView({ block: 'nearest' });
  });
})();
