// =========================================================================
// TELA: LINHA DO TEMPO DAS CAMPANHAS
//   BW.telas.linhaTempo.render()           desenha a tela (renderTimelineView repassa)
//   BW.telas.linhaTempo.leitura(id)        corpo da janela de leitura de uma campanha
//   BW.telas.linhaTempo.conexoesEditor(id) lista de conexões do editor (Modo Mestre)
//   BW.telas.linhaTempo.ordenar(entradas)  ordem de exibição
//   BW.telas.linhaTempo.ligar(quadro)      liga o arrastar no #timeline-board
//   BW.telas.linhaTempo.autoOrganizar()    ordem automática (core/linha-tempo.js)
//
// Ordem: sem ordem manual, por data (ano, mês, dia) e nome. Com ordem manual
// (appData.timeline.order = [ids]), vale essa lista; campanha que não está nela
// (nova, importada) entra pela data, antes da primeira campanha mais nova.
// Arrastar e as setas (Alt+↑/↓) só no Modo Mestre, como as outras edições.
// Dados e regras (campanhas, conexões, trancar, salvar): legacy/timeline.js.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const $ = id => document.getElementById(id);
  const T = BW.telas.linhaTempo = {};
  const icone = (ic, tam) => cru(renderIconHTML(ic, '📜', tam));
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

  // Auto-organizar: cada ano fica no lugar; dentro do ano, a ordem que deixa as
  // conexões curtas e sem cruzar. Vira a ordem manual (o Mestre ainda pode arrastar).
  T.autoOrganizar = () => {
    const tl = getTimelineData();
    const atual = T.ordenar(tl.entries);
    const ids = BW.core.linhaTempo.organizar(tl.entries);
    const porId = new Map(tl.entries.map(e => [e.id, e]));
    const antes = BW.core.linhaTempo.medir(atual);
    const depois = BW.core.linhaTempo.medir(ids.map(id => porId.get(id)));
    if (ids.join('|') === atual.map(e => e.id).join('|')) {
      showToast('✨ A Linha do Tempo já está organizada.', 'info');
      return;
    }
    const aplicar = () => {
      tl.order = ids;
      saveDataToLocal();
      renderTimelineView();
      showToast(`✨ Linha do Tempo organizada: cruzamentos ${antes.cruzamentos} → ${depois.cruzamentos}.`, 'success');
    };
    if (Array.isArray(tl.order) && tl.order.length) {
      showConfirmModal({
        title: '✨ Auto-organizar a Linha do Tempo',
        message: 'A ordem arrastada à mão será trocada pela automática (os anos não mudam de lugar). Continuar?',
        confirmText: 'Organizar',
        onConfirm: aplicar
      });
    } else aplicar();
  };

  // ------------------------------------------------------------------ desenho
  const LEGENDA = html`<span class="tl-legenda" data-tipo="sequencia"><svg width="34" height="10" aria-hidden="true"><line x1="0" y1="5" x2="26" y2="5"/><path d="M26,1 L34,5 L26,9 z"/></svg> Sequência</span>
    <span class="tl-legenda" data-tipo="relacionada"><svg width="34" height="10" aria-hidden="true"><line x1="0" y1="5" x2="34" y2="5"/></svg> Relacionada</span>`;

  function cartao(e, conexoes) {
    const cor = safeTimelineColor(e.color);
    const origem = timelineLinkMode && timelineLinkMode.from === e.id;
    const alvo = timelineLinkMode && !origem;
    const n = countTimelineConnections(e.id, conexoes);
    return html`<div class="tl-cartao ${origem ? 'is-origem' : ''} ${alvo ? 'is-alvo' : ''}" data-tl-id="${e.id}" style="--tl-cor:${cor}"
      role="button" tabindex="0" data-acao="tempo.cartao" data-arg="${e.id}" aria-label="${e.name}, ${formatTimelineDate(e)}">
      <div class="tl-cartao__topo">
        <span class="tl-cartao__icone">${icone(e.icon, 30)}</span>
        <span class="tl-cartao__textos"><b>${e.name}</b><small>${formatTimelineDate(e)}</small></span>
        ${e.hidden ? html`<span title="Secreta: só o Mestre vê" aria-label="Secreta">${BW.ui.icone('cadeado')}</span>` : ''}
      </div>
      ${e.summary ? html`<p class="tl-cartao__resumo">${e.summary}</p>` : ''}
      <div class="tl-cartao__pe">
        <span>${n > 0 ? `🔗 ${n} ${n === 1 ? 'conexão' : 'conexões'}` : 'Sem conexões'}</span>
        ${isGMMode ? html`<span class="tl-cartao__botoes">
          <button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="tempo.ligar" data-arg="${e.id}" title="Ligar a outra campanha" aria-label="Ligar ${e.name} a outra campanha">${BW.ui.icone('link')}</button>
          <button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="tempo.editar" data-arg="${e.id}" title="Editar" aria-label="Editar ${e.name}">${BW.ui.icone('lapis')}</button>
        </span>` : ''}
      </div>
    </div>`;
  }

  function faixaLigar(entradas) {
    if (!timelineLinkMode) return '';
    const de = entradas.find(e => e.id === timelineLinkMode.from);
    return html`<div class="tl-faixa" role="status">
      <p>${BW.ui.icone('link')} Ligando <strong>${de?.name || '?'}</strong>: clique em outra campanha para criar (ou remover) a conexão.</p>
      <div class="tl-faixa__botoes">
        ${Object.entries(TIMELINE_LINK_TYPES).map(([k, x]) => html`<button type="button" class="btn btn--pequeno ${timelineLinkMode.type === k ? 'btn--primario' : ''}" aria-pressed="${timelineLinkMode.type === k ? 'true' : 'false'}" data-acao="tempo.tipoLigacao" data-arg="${k}">${x.icon} ${x.label}</button>`)}
        <button type="button" class="btn btn--pequeno btn--perigo" data-acao="tempo.cancelarLigar">Cancelar</button>
      </div>
    </div>`;
  }

  T.render = () => {
    const tl = getTimelineData();
    const manual = Array.isArray(tl.order) && tl.order.length > 0;
    setHeaderIcon('⏳', '', { tela: true });
    $('current-section-title').textContent = 'Linha do Tempo das Campanhas';
    $('current-section-subtitle').textContent = manual
      ? 'Na ordem escolhida pelo Mestre. Campanhas vizinhas do mesmo ano ficam lado a lado.'
      : 'Da campanha mais antiga (topo) à mais recente (base). Campanhas do mesmo ano ficam lado a lado.';
    $('subcategory-tabs').classList.add('hidden');
    $('header-actions-bar').classList.add('hidden');

    if (tl.restricted && !isGMMode) {
      $('content-area').innerHTML = String(html`<div class="tl"><div class="tl-aviso"><span aria-hidden="true">${BW.ui.icone('cadeado')}</span><strong>Linha do Tempo trancada pelo Mestre</strong><p>Desbloqueie o Modo Mestre para ver.</p></div></div>`);
      return;
    }

    const entradas = T.ordenar(getVisibleTimelineEntries());
    const conexoes = getTimelineConnections(entradas);
    // Mesmo ano de início em sequência = lado a lado
    const linhas = [];
    entradas.forEach(e => {
      const ano = Number(e.year) || 0;
      const ult = linhas[linhas.length - 1];
      if (ult && ult.ano === ano) ult.itens.push(e);
      else linhas.push({ ano, itens: [e] });
    });

    $('content-area').innerHTML = String(html`<div class="tl">
      <div class="tl-barra">
        <div class="tl-barra__info">
          <strong>${BW.ui.icone('tempo')} ${entradas.length} ${entradas.length === 1 ? 'campanha' : 'campanhas'}</strong>
          ${LEGENDA}
          ${tl.restricted ? html`<span class="tl-barra__trancada">${BW.ui.icone('cadeado')} Trancada para jogadores</span>` : ''}
          ${isGMMode && entradas.length > 1 && !timelineLinkMode ? html`<span class="tl-barra__dica">✋ Arraste as campanhas para mudar a ordem</span>` : ''}
        </div>
        ${isGMMode ? html`<div class="tl-barra__botoes">
          ${entradas.length > 1 ? html`<button type="button" class="btn btn--pequeno" data-acao="tempo.organizar" title="Dentro de cada ano, põe as campanhas na ordem que deixa as conexões curtas e sem cruzar">${BW.ui.icone('brilho')} Auto-organizar</button>` : ''}
          ${manual ? html`<button type="button" class="btn btn--pequeno" data-acao="tempo.porData" title="Desfaz a ordem arrastada e volta a ordenar por data">↺ Ordem por data</button>` : ''}
          <button type="button" class="btn btn--pequeno" data-acao="tempo.trancar" title="Trancar ou destrancar a Linha do Tempo para jogadores">${tl.restricted ? BW.ui.rotulo('🔓 Destrancar') : BW.ui.rotulo('🔒 Trancar')}</button>
          <button type="button" class="btn btn--pequeno btn--primario" data-acao="tempo.nova">＋ Nova campanha</button>
        </div>` : html`<span class="tl-barra__dica">Desbloqueie o Modo Mestre para editar.</span>`}
      </div>
      ${faixaLigar(entradas)}
      <div class="tl-moldura">
        ${entradas.length ? html`<div id="timeline-board" class="tl-quadro">
          <div class="tl-eixo" aria-hidden="true"></div>
          <svg id="timeline-links" class="tl-ligacoes" aria-hidden="true"></svg>
          ${linhas.map(l => html`<div class="tl-linha">
            <div class="tl-ano"><span class="tl-ano__ponto"></span><span class="tl-ano__rotulo">Ano ${l.ano}</span></div>
            <div class="tl-cartoes">${l.itens.map(e => cartao(e, conexoes))}</div>
          </div>`)}
        </div>` : html`<div class="tl-aviso"><span aria-hidden="true">${BW.ui.icone('tempo')}</span><strong>Nenhuma campanha na Linha do Tempo</strong>
          <p>${isGMMode ? 'Clique em "＋ Nova campanha" para começar.' : 'O Mestre ainda não registrou campanhas.'}</p></div>`}
      </div>
    </div>`);

    T.ligar($('timeline-board'));
    requestAnimationFrame(drawTimelineLinks);
    setTimeout(drawTimelineLinks, 350);
  };

  // Corpo da janela de leitura (#detail-modal)
  T.leitura = id => {
    const entradas = getVisibleTimelineEntries();
    const e = entradas.find(x => x.id === id);
    if (!e) return html``;
    const conexoes = getTimelineConnections(entradas).filter(c => c.from === id || c.to === id);
    const porId = Object.fromEntries(entradas.map(x => [x.id, x]));
    return html`
      <section class="tl-leitura__resumo">
        <h4 class="tl-leitura__titulo">${BW.ui.icone('pergaminho')} Resumo da campanha</h4>
        ${e.summary ? html`<p>${e.summary}</p>` : html`<p class="tl-leitura__vazio">Sem resumo registrado.</p>`}
      </section>
      <section class="tl-leitura__conexoes">
        <h4 class="tl-leitura__titulo">${BW.ui.icone('link')} Conexões (${conexoes.length})</h4>
        ${conexoes.length ? html`<ul class="tl-leitura__lista">${conexoes.map(c => {
          const outroId = c.from === id ? c.to : c.from;
          const o = porId[outroId];
          const x = TIMELINE_LINK_TYPES[c.type];
          return html`<li><button type="button" class="tl-conexao" data-acao="tempo.abrir" data-arg="${outroId}">
            <span class="tl-conexao__icone">${icone(o.icon, 20)}</span>
            <span class="tl-conexao__nome"><b>${o.name}</b><small>${formatTimelineDate(o)}</small></span>
            <span class="tl-conexao__tipo" data-tipo="${c.type}">${x.icon} ${x.label}</span>
          </button></li>`;
        })}</ul>` : html`<p class="tl-leitura__vazio">Nenhuma conexão com outras campanhas.</p>`}
      </section>`;
  };

  // Conexões no editor: uma linha por campanha existente
  T.conexoesEditor = id => {
    const outras = getTimelineData().entries.filter(x => x.id !== id).sort((a, b) => timelineSortKey(a) - timelineSortKey(b));
    if (!outras.length) return html`<p class="tl-leitura__vazio">Crie outras campanhas para poder conectá-las.</p>`;
    return html`${outras.map(o => {
      const tipo = id ? (findTimelineLink(id, o.id)?.link.type || '') : '';
      return html`<div class="tl-form-conexao">
        <span class="tl-conexao__icone">${icone(o.icon, 18)}</span>
        <span class="tl-conexao__nome"><b>${o.name}</b><small>${formatTimelineDate(o)}</small></span>
        <select class="entrada entrada--mini" data-tl-link-to="${o.id}" aria-label="Conexão com ${o.name}">
          <option value="" ${tipo === '' ? 'selected' : ''}>— Sem conexão —</option>
          <option value="sequencia" ${tipo === 'sequencia' ? 'selected' : ''}>➡️ Sequência</option>
          <option value="relacionada" ${tipo === 'relacionada' ? 'selected' : ''}>🔗 Relacionada</option>
        </select>
      </div>`;
    })}`;
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('tempo.cartao', id => handleTimelineCardClick(id));
  A('tempo.abrir', id => openTimelineEntryDetail(id));
  A('tempo.ligar', id => startTimelineLink(id));
  A('tempo.editar', id => openTimelineModal(id));
  A('tempo.tipoLigacao', k => setTimelineLinkType(k));
  A('tempo.cancelarLigar', () => cancelTimelineLink());
  A('tempo.porData', () => T.porData());
  A('tempo.organizar', () => T.autoOrganizar());
  A('tempo.trancar', () => toggleTimelineLock());
  A('tempo.nova', () => openTimelineModal());
  A('tempo.fecharEditor', () => closeTimelineModal());
  A('tempo.excluir', () => deleteTimelineEntryFromModal());
  document.addEventListener('submit', ev => { if (ev.target.id === 'timeline-form') submitTimelineEntry(ev); });
  // Cartão com foco: Enter ou espaço abre (para todos; o Alt+setas é só do Mestre)
  document.addEventListener('keydown', ev => {
    const c = ev.target;
    if ((ev.key === 'Enter' || ev.key === ' ') && !ev.altKey && c?.classList?.contains('tl-cartao')) { ev.preventDefault(); c.click(); }
  });

  // ------------------------------------------------------------------ arrastar
  const LIMIAR = 6;          // px antes de virar arrasto (abaixo disso é clique)
  const SEGURAR_TOQUE = 320; // ms segurando o dedo para arrastar no celular
  let a = null;              // arrasto em curso

  const cartoes = quadro => [...quadro.querySelectorAll('.tl-cartao')];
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
    a.fantasma.removeAttribute('data-acao');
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
    const cartao = ev.target.closest('.tl-cartao');
    if (!cartao || ev.target.closest('button, a, input, select, textarea')) return;
    a = { id: ev.pointerId, cartao, quadro: ev.currentTarget, x0: ev.clientX, y0: ev.clientY, toque: ev.pointerType === 'touch', ativo: false };
    if (a.toque) a.timer = setTimeout(() => { if (a && !a.ativo) { comecar(); navigator.vibrate?.(15); } }, SEGURAR_TOQUE);
    window.addEventListener('pointermove', aoMover, { passive: false });
    window.addEventListener('pointerup', aoSoltar);
    window.addEventListener('pointercancel', aoCancelar);
  }

  // Teclado: Alt+↑/← sobe, Alt+↓/→ desce
  function aoTeclar(ev) {
    const cartao = ev.target.closest?.('.tl-cartao');
    if (!cartao || !isGMMode || ev.target !== cartao) return;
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
    if (quadro.dataset.arrasteLigado) return; // o mesmo quadro não liga duas vezes (o arrasto andaria em dobro)
    quadro.dataset.arrasteLigado = '1';
    quadro.addEventListener('pointerdown', aoApertar);
    quadro.addEventListener('keydown', aoTeclar);
    // celular: depois de segurar, o dedo arrasta o cartão em vez de rolar a página
    quadro.addEventListener('touchmove', ev => { if (a && a.ativo) ev.preventDefault(); }, { passive: false });
    quadro.addEventListener('contextmenu', ev => { if (a) ev.preventDefault(); });
  };

  window.addEventListener('keydown', ev => { if (ev.key === 'Escape' && a && a.ativo) { ev.stopPropagation(); terminar(false); } }, true);
})();
