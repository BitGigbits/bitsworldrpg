// =========================================================================
// LINHA DO TEMPO: ordem manual e arrastar para reordenar
//   BW.telas.linhaTempo.ordenar(entradas)  ordem de exibição
//   BW.telas.linhaTempo.ligar(quadro)      liga o arrastar no #timeline-board
//
// Ordem: sem ordem manual, por data (ano, mês, dia) e nome. Com ordem manual
// (appData.timeline.order = [ids]), vale essa lista; campanha que não está nela
// (nova, importada) entra pela data, antes da primeira campanha mais nova.
// Arrastar e as setas (Alt+↑/↓) só no Modo Mestre, como as outras edições.
// O desenho dos cartões e das conexões continua em legacy/timeline.js.
// =========================================================================
(() => {
  const T = BW.telas.linhaTempo = {};
  const porData = (a, b) => timelineSortKey(a) - timelineSortKey(b) || String(a.name).localeCompare(String(b.name));

  T.ordenar = entradas => {
    const datadas = entradas.slice().sort(porData);
    const ordem = getTimelineData().order;
    if (!Array.isArray(ordem) || !ordem.length) return datadas;
    const pos = new Map(ordem.map((id, i) => [id, i]));
    const lista = datadas.filter(e => pos.has(e.id)).sort((a, b) => pos.get(a.id) - pos.get(b.id));
    datadas.filter(e => !pos.has(e.id)).forEach(e => {
      const i = lista.findIndex(x => timelineSortKey(x) > timelineSortKey(e));
      lista.splice(i < 0 ? lista.length : i, 0, e);
    });
    return lista;
  };

  // Grava a ordem nova (todas as campanhas, inclusive as que esta tela não mostra)
  function gravar(ids, focoId) {
    const tl = getTimelineData();
    const todas = T.ordenar(tl.entries).map(e => e.id);
    tl.order = [...ids, ...todas.filter(id => !ids.includes(id))];
    saveDataToLocal();
    renderTimelineView();
    if (focoId) document.querySelector(`#timeline-board [data-tl-id="${CSS.escape(focoId)}"]`)?.focus();
  }

  T.porData = () => {
    delete getTimelineData().order;
    saveDataToLocal();
    renderTimelineView();
    showToast('⏳ Linha do Tempo de volta à ordem por data.', 'info');
  };

  // ------------------------------------------------------------------ arrastar
  const LIMIAR = 6;          // px antes de virar arrasto (abaixo disso é clique)
  const SEGURAR_TOQUE = 320; // ms segurando o dedo para arrastar no celular
  let a = null;              // arrasto em curso

  const cartoes = quadro => [...quadro.querySelectorAll('.bw-tl-card')];
  const idsNaTela = quadro => cartoes(quadro).map(c => c.dataset.tlId);

  function alvoEm(quadro, x, y) {
    let melhor = null;
    cartoes(quadro).forEach(c => {
      if (c === a.cartao) return;
      const r = c.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const d = Math.hypot(x - cx, y - cy);
      if (!melhor || d < melhor.d) {
        const lado = c.parentElement.children.length > 1 ? x < cx : y < cy; // lado a lado: compara x; sozinho na linha: y
        melhor = { c, d, antes: lado };
      }
    });
    return melhor;
  }

  function marcar(alvo) {
    a.quadro.querySelectorAll('.is-alvo-antes, .is-alvo-depois').forEach(c => c.classList.remove('is-alvo-antes', 'is-alvo-depois'));
    if (alvo) alvo.c.classList.add(alvo.antes ? 'is-alvo-antes' : 'is-alvo-depois');
  }

  function comecar() {
    a.ativo = true;
    const r = a.cartao.getBoundingClientRect();
    a.dx = a.x0 - r.left;
    a.dy = a.y0 - r.top;
    a.fantasma = a.cartao.cloneNode(true);
    a.fantasma.removeAttribute('data-tl-id');
    a.fantasma.removeAttribute('onclick');
    a.fantasma.removeAttribute('tabindex');
    a.fantasma.classList.add('tl-fantasma');
    a.fantasma.style.width = `${r.width}px`;
    a.fantasma.setAttribute('aria-hidden', 'true');
    document.body.appendChild(a.fantasma);
    a.cartao.classList.add('is-arrastando');
    document.body.classList.add('tl-arrastando');
    mover(a.x0, a.y0);
  }

  function mover(x, y) {
    a.fantasma.style.transform = `translate(${x - a.dx}px, ${y - a.dy}px)`;
    a.alvo = alvoEm(a.quadro, x, y);
    marcar(a.alvo);
    // rolagem perto das bordas da janela
    if (y < 70) window.scrollBy(0, -14);
    else if (y > window.innerHeight - 70) window.scrollBy(0, 14);
  }

  function terminar(soltar) {
    if (!a) return;
    clearTimeout(a.timer);
    window.removeEventListener('pointermove', aoMover);
    window.removeEventListener('pointerup', aoSoltar);
    window.removeEventListener('pointercancel', aoCancelar);
    const { ativo, alvo, cartao, quadro } = a;
    if (ativo) {
      a.fantasma.remove();
      cartao.classList.remove('is-arrastando');
      document.body.classList.remove('tl-arrastando');
      marcar(null);
      // o clique que vem logo depois de soltar não abre a campanha
      const engole = ev => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', engole, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', engole, { capture: true }), 0);
    }
    a = null;
    if (!ativo || !soltar || !alvo) return;
    const ids = idsNaTela(quadro).filter(id => id !== cartao.dataset.tlId);
    const i = ids.indexOf(alvo.c.dataset.tlId) + (alvo.antes ? 0 : 1);
    ids.splice(i, 0, cartao.dataset.tlId);
    if (ids.join('|') === idsNaTela(quadro).join('|')) return;
    gravar(ids);
    showToast('⏳ Ordem da Linha do Tempo salva.', 'success');
  }

  function aoMover(ev) {
    if (!a || ev.pointerId !== a.id) return;
    if (!a.ativo) {
      const longe = Math.hypot(ev.clientX - a.x0, ev.clientY - a.y0) > LIMIAR;
      if (a.toque) { if (longe) terminar(false); return; } // dedo andou antes de segurar: é rolagem
      if (!longe) return;
      comecar();
    }
    ev.preventDefault();
    mover(ev.clientX, ev.clientY);
  }
  const aoSoltar = ev => { if (a && ev.pointerId === a.id) terminar(true); };
  const aoCancelar = () => terminar(false);

  function aoApertar(ev) {
    if (a || ev.button !== 0 || !isGMMode || timelineLinkMode) return;
    const cartao = ev.target.closest('.bw-tl-card');
    if (!cartao || ev.target.closest('button, a, input, select, textarea')) return;
    a = { id: ev.pointerId, cartao, quadro: ev.currentTarget, x0: ev.clientX, y0: ev.clientY, toque: ev.pointerType === 'touch', ativo: false };
    if (a.toque) a.timer = setTimeout(() => { if (a && !a.ativo) { comecar(); navigator.vibrate?.(15); } }, SEGURAR_TOQUE);
    window.addEventListener('pointermove', aoMover, { passive: false });
    window.addEventListener('pointerup', aoSoltar);
    window.addEventListener('pointercancel', aoCancelar);
  }

  // Teclado: Alt+↑/← sobe, Alt+↓/→ desce
  function aoTeclar(ev) {
    const cartao = ev.target.closest?.('.bw-tl-card');
    if (!cartao || !isGMMode) return;
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); cartao.click(); return; }
    if (!ev.altKey) return;
    const d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const ids = idsNaTela(ev.currentTarget);
    const i = ids.indexOf(cartao.dataset.tlId);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    gravar(ids, cartao.dataset.tlId);
  }

  T.ligar = quadro => {
    if (!quadro || !isGMMode || timelineLinkMode) return;
    cartoes(quadro).forEach(c => {
      c.classList.add('tl-arrastavel');
      c.setAttribute('tabindex', '0');
      c.setAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
      c.title = 'Arraste para reordenar (ou Alt+↑/↓). Clique para abrir.';
    });
    quadro.addEventListener('pointerdown', aoApertar);
    quadro.addEventListener('keydown', aoTeclar);
    // celular: depois de segurar, o dedo arrasta o cartão em vez de rolar a página
    quadro.addEventListener('touchmove', ev => { if (a && a.ativo) ev.preventDefault(); }, { passive: false });
    quadro.addEventListener('contextmenu', ev => { if (a) ev.preventDefault(); });
  };

  window.addEventListener('keydown', ev => { if (ev.key === 'Escape' && a && a.ativo) { ev.stopPropagation(); terminar(false); } }, true);
})();
