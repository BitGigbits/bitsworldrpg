// =========================================================================
// COMPONENTE: SELETOR COM BUSCA (substitui <datalist>; funciona em qualquer navegador)
//
//   BW.ui.seletor.html(id, opcoes, aoEscolher, { dica, classe })   → html``
//     opcoes: [{ value, label, group?, icon?, hint?, owned? }]
//     aoEscolher(value, opcao): chamado ao escolher (clique, Enter)
//   BW.ui.seletor.fechar()      fecha a lista aberta
//   BW.ui.seletor.normalizar(t) texto sem acento e minúsculo (para buscas)
//
// O campo é um <input data-seletor="id">; a lista é um painel único fixo no
// <body> (#seletor-painel), posicionado embaixo (ou em cima, se faltar espaço).
// Teclado: ↓/↑ andam, Enter escolhe, Esc fecha. Busca por palavras soltas no
// nome, no grupo e na dica. Mostra no máximo 250 opções.
// Nome antigo: renderSearchPicker(id, options, onPick, { placeholder, inputCls }).
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const S = BW.ui.seletor = {};
  const MAX = 250;
  const registro = {};   // id → { opcoes, aoEscolher }
  let ativo = null;      // { id, campo, filtradas, destaque }

  S.normalizar = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  S.html = (id, opcoes, aoEscolher, { dica = '🔍 Clique ou digite para buscar...', classe = '' } = {}) => {
    registro[id] = { opcoes: opcoes || [], aoEscolher };
    return html`<div class="seletor">
      <input type="text" id="picker-${id}" class="entrada entrada--mini seletor__campo ${classe}" data-seletor="${id}"
        autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="seletor-painel" aria-autocomplete="list"
        placeholder="${dica} (${(opcoes || []).length})" aria-label="${dica}">
      <span class="seletor__seta" aria-hidden="true">▾</span>
    </div>`;
  };

  function painel() {
    let p = document.getElementById('seletor-painel');
    if (!p) {
      p = document.createElement('div');
      p.id = 'seletor-painel';
      p.className = 'seletor-painel hidden no-print';
      p.setAttribute('role', 'listbox');
      p.setAttribute('data-runtime-ui', '1');
      // mousedown (e não click): escolhe antes de o campo perder o foco
      p.addEventListener('mousedown', ev => {
        const op = ev.target.closest('[data-i]');
        ev.preventDefault();
        if (op) escolher(Number(op.dataset.i));
      });
      p.addEventListener('mousemove', ev => {
        const op = ev.target.closest('[data-i]');
        if (op && ativo && Number(op.dataset.i) !== ativo.destaque) destacar(Number(op.dataset.i));
      });
      document.body.appendChild(p);
    }
    return p;
  }

  function abrir(id, campo) {
    if (!registro[id]) return;
    if (ativo && ativo.id === id && ativo.campo === campo) { posicionar(); return; }
    ativo = { id, campo, filtradas: [], destaque: 0 };
    campo.setAttribute('aria-expanded', 'true');
    filtrar(campo.value);
  }

  function filtrar(texto) {
    if (!ativo) return;
    const palavras = S.normalizar(texto).split(/\s+/).filter(Boolean);
    ativo.filtradas = registro[ativo.id].opcoes.filter(op => {
      if (!palavras.length) return true;
      const tudo = S.normalizar(`${op.label} ${op.group || ''} ${op.hint || ''}`);
      return palavras.every(p => tudo.includes(p));
    });
    ativo.destaque = 0;
    desenhar();
  }

  function desenhar() {
    const p = painel();
    if (!ativo) { p.classList.add('hidden'); return; }
    const lista = ativo.filtradas.slice(0, MAX);
    p.innerHTML = String(lista.length
      ? html`${lista.map((op, i) => html`<div class="seletor__opcao ${i === ativo.destaque ? 'is-ativa' : ''}" role="option" aria-selected="${String(i === ativo.destaque)}" data-i="${i}">
          ${op.icon ? html`<span class="seletor__icone">${cru(renderIconHTML(op.icon, '', 18))}</span>` : ''}
          <span class="seletor__nome">${op.label}${op.owned ? html` <em class="seletor__tem">✓ na ficha</em>` : ''}</span>
          ${op.group ? html`<span class="seletor__grupo">${op.group}</span>` : ''}
        </div>`)}`
      : html`<div class="seletor__vazio">Nenhum resultado encontrado.</div>`);
    p.classList.remove('hidden');
    posicionar();
  }

  function posicionar() {
    const p = document.getElementById('seletor-painel');
    if (!ativo || !p || !document.body.contains(ativo.campo)) { S.fechar(); return; }
    const r = ativo.campo.getBoundingClientRect();
    const largura = Math.max(r.width, 280);
    p.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - largura - 8))}px`;
    p.style.width = `${largura}px`;
    const abaixo = window.innerHeight - r.bottom;
    if (abaixo < 240 && r.top > abaixo) {
      p.style.top = '';
      p.style.bottom = `${window.innerHeight - r.top + 2}px`;
      p.style.maxHeight = `${Math.min(320, r.top - 12)}px`;
    } else {
      p.style.bottom = '';
      p.style.top = `${r.bottom + 2}px`;
      p.style.maxHeight = `${Math.min(320, abaixo - 12)}px`;
    }
  }

  function destacar(i) {
    if (!ativo) return;
    ativo.destaque = i;
    document.querySelectorAll('#seletor-painel .seletor__opcao').forEach(el => {
      const sim = Number(el.dataset.i) === i;
      el.classList.toggle('is-ativa', sim);
      el.setAttribute('aria-selected', String(sim));
    });
    const el = document.querySelector('#seletor-painel .seletor__opcao.is-ativa');
    if (el) el.scrollIntoView({ block: 'nearest' });
  }

  function escolher(i) {
    if (!ativo) return;
    const op = ativo.filtradas[i];
    const reg = registro[ativo.id];
    const campo = ativo.campo;
    campo.value = '';
    S.fechar();
    campo.blur();
    if (op && reg && typeof reg.aoEscolher === 'function') reg.aoEscolher(op.value, op);
  }

  S.fechar = () => {
    if (ativo && ativo.campo) ativo.campo.setAttribute('aria-expanded', 'false');
    ativo = null;
    const p = document.getElementById('seletor-painel');
    if (p) p.classList.add('hidden');
  };

  // ------------------------------------------------------------------ eventos (delegados)
  const campoDe = ev => (ev.target && ev.target.closest ? ev.target.closest('[data-seletor]') : null);
  document.addEventListener('focusin', ev => { const c = campoDe(ev); if (c) abrir(c.dataset.seletor, c); });
  document.addEventListener('click', ev => { const c = campoDe(ev); if (c) abrir(c.dataset.seletor, c); });
  document.addEventListener('input', ev => { const c = campoDe(ev); if (c && ativo && ativo.campo === c) filtrar(c.value); });
  document.addEventListener('focusout', ev => {
    const c = campoDe(ev);
    if (!c) return;
    setTimeout(() => { if (ativo && ativo.campo === c && document.activeElement !== c) S.fechar(); }, 120);
  });
  // Captura na janela: roda antes do Esc global (que fecha janelas e a gaveta)
  window.addEventListener('keydown', ev => {
    const c = campoDe(ev);
    if (!c) return;
    if (!ativo || ativo.campo !== c) { if (ev.key === 'ArrowDown') abrir(c.dataset.seletor, c); return; }
    const ultimo = Math.min(ativo.filtradas.length, MAX) - 1;
    if (ev.key === 'ArrowDown') { ev.preventDefault(); destacar(Math.min(ultimo, ativo.destaque + 1)); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); destacar(Math.max(0, ativo.destaque - 1)); }
    else if (ev.key === 'Enter') { ev.preventDefault(); if (ativo.filtradas.length) escolher(ativo.destaque); }
    else if (ev.key === 'Escape') { ev.stopPropagation(); S.fechar(); c.blur(); }
  }, true);
  window.addEventListener('scroll', () => { if (ativo) posicionar(); }, true);
  window.addEventListener('resize', () => { if (ativo) posicionar(); });
})();
