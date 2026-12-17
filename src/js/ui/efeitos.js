// =========================================================================
// EFEITOS & CONDIÇÕES (BW.ui.efeitos) — o mesmo bloco na Ficha e no Simulador
//   BW.ui.efeitos.chips(ficha, { editavel })  selos dos efeitos ativos
//   BW.ui.efeitos.bloco(ficha)                bloco da Ficha: selos, −1 rodada,
//                                             aplicar efeito (busca + duração)
//   BW.ui.efeitos.editor()                    janela de um efeito ativo (#bw-fx-modal)
//
// Regras, catálogo e estado: legacy/effects.js (resolveActiveEffects,
// addEffectToSheet, tickSheetEffects, fxEditor*…). Os nomes antigos
// renderEffectChipsHTML, renderSheetEffectsHTML e renderEffectEditor repassam
// para cá (o Modo Mesa continua chamando por eles).
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const E = BW.ui.efeitos = {};
  const grupo = def => EFFECT_GROUPS[def.group] || EFFECT_GROUPS.fisico;

  E.chips = (ficha, { editavel = true } = {}) => {
    const ativos = resolveActiveEffects(ficha);
    if (!ativos.length) return html`<span class="efeitos__vazio">Nenhum efeito ativo</span>`;
    return html`${ativos.map(({ a, def }) => {
      const g = grupo(def);
      const dica = `${def.name}${def.mech?.hint ? ' — ' + def.mech.hint : ''}${a.note ? ' • ' + a.note : ''}${a.source ? ' • fonte: ' + a.source : ''}`;
      const dentro = html`<span class="efeito-chip__icone">${cru(renderIconHTML(def.icon, '✨', 16))}</span><span class="efeito-chip__nome">${effectLabel(a, def)}</span><b class="efeito-chip__rodadas">${effectRoundsText(a)}</b>`;
      if (editavel) return html`<button type="button" class="efeito-chip" style="--fx:${g.color}" data-acao="efeitos.abrir" data-arg="${a.uid}" title="${dica}">${dentro}</button>`;
      // Só leitura: o selo leva ao verbete do efeito no Códex (painel lateral)
      return def.itemId
        ? html`<button type="button" class="efeito-chip" style="--fx:${g.color}" data-acao="codex.abrir" data-arg="${def.sectionId}|${def.itemId}" title="${dica} • ler no Códex">${dentro}</button>`
        : html`<span class="efeito-chip" style="--fx:${g.color}" title="${dica}">${dentro}</span>`;
    })}`;
  };

  E.bloco = ficha => {
    const n = ensureSheetEffects(ficha).length;
    return html`<section class="efeitos" id="sheet-effects-box" aria-label="Efeitos e condições">
      <div class="efeitos__topo">
        <span class="efeitos__titulo">${BW.ui.icone('brilho')} Efeitos &amp; Condições${n ? html` <span class="janela__conta">${n}</span>` : ''}</span>
        <span class="efeitos__acoes no-print">
          <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="efeitos.passar" title="Passar 1 rodada: diminui a duração de todos os efeitos">${BW.ui.icone('proximo')} −1 rodada</button>
          <button type="button" class="btn btn--pequeno btn--fantasma btn--icone" data-acao="efeitos.capitulo" title="Ver todos os efeitos no grimório" aria-label="Ver efeitos no grimório">${BW.ui.icone('livro')}</button>
        </span>
      </div>
      <div class="efeitos__lista">${E.chips(ficha)}</div>
      <div class="efeitos__aplicar no-print">
        <div class="efeitos__busca">${cru(renderSearchPicker('sheet-effect', effectPickerOptions(ficha), id => addEffectFromPicker(id), { placeholder: '＋ Aplicar efeito' }))}</div>
        <label class="efeitos__duracao" title="Duração em rodadas (vazio = até remover)">
          <input type="number" class="entrada entrada--mini" min="0" value="${fxAddRounds}" placeholder="∞" data-acao-digitar="efeitos.duracao" aria-label="Duração em rodadas">
          <span>rod.</span>
        </label>
      </div>
    </section>`;
  };

  // ------------------------------------------------------------------ janela de um efeito
  E.editor = () => {
    const ficha = fxEditorSheet();
    const achado = resolveActiveEffects(ficha).find(x => x.a.uid === fxEditorUid);
    if (!achado) { closeEffectEditor(); return; }
    const { a, def } = achado;
    const g = grupo(def);
    let m = document.getElementById('bw-fx-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'bw-fx-modal';
      m.setAttribute('data-runtime-ui', '1');
      m.className = 'modal no-print';
      m.setAttribute('role', 'dialog');
      m.setAttribute('aria-modal', 'true');
      m.setAttribute('aria-labelledby', 'fx-editor-titulo');
      m.addEventListener('mousedown', ev => { if (ev.target === m) closeEffectEditor(); });
      document.body.appendChild(m);
    }
    const it = def.mech?.intensity;
    const semFim = a.rounds === null || a.rounds === undefined;
    m.innerHTML = String(html`
      <div class="modal__caixa modal__caixa--estreita efeito-janela" style="--fx:${g.color}">
        <div class="modal__topo">
          <span class="modal__icone" aria-hidden="true">${cru(renderIconHTML(def.icon, '✨', 30))}</span>
          <div class="modal__textos">
            <h3 id="fx-editor-titulo" class="modal__titulo">${def.name}</h3>
            <p class="modal__sub">${g.label}${def.mech?.hint ? ` • ${def.mech.hint}` : ''}</p>
          </div>
          <button type="button" class="btn btn--icone btn--fantasma modal__fechar" data-acao="efeitos.fechar" aria-label="Fechar">✕</button>
        </div>
        <div class="modal__corpo">
          <p class="efeito-janela__texto">${def.text || 'Sem descrição.'}</p>
          <div class="efeito-janela__linha">
            <span class="campo__rotulo">${BW.ui.icone('tempo')} Duração</span>
            <button type="button" class="btn btn--pequeno btn--icone" data-acao="efeitos.rodadas" data-arg="-1" aria-label="Menos 1 rodada">−</button>
            <b class="efeito-janela__valor">${semFim ? '∞ até remover' : `${a.rounds} rodada(s)`}</b>
            <button type="button" class="btn btn--pequeno btn--icone" data-acao="efeitos.rodadas" data-arg="1" aria-label="Mais 1 rodada">＋</button>
            <button type="button" class="btn btn--pequeno btn--icone ${semFim ? 'is-ativo' : ''}" data-acao="efeitos.rodadas" data-arg="sem" title="Sem duração (até remover)" aria-label="Sem duração">∞</button>
          </div>
          ${it ? html`<label class="efeito-janela__linha">
            <span class="campo__rotulo">📶 ${it.label}</span>
            <input type="range" class="efeito-janela__faixa" min="${it.min}" max="${it.max}" step="1" value="${Number(a.intensity ?? it.def)}" data-acao-digitar="efeitos.intensidade">
            <b class="efeito-janela__valor" id="fx-int-val">${formatMod(Number(a.intensity ?? it.def))}</b>
          </label>` : ''}
          <label class="campo"><span class="campo__rotulo">${BW.ui.icone('nota')} Nota</span>
            <input type="text" class="entrada" value="${a.note || ''}" placeholder="Ex.: dif. 14, −2 FOR, 1d4 por rodada…" data-acao-digitar="efeitos.campo" data-arg="note"></label>
          <label class="campo"><span class="campo__rotulo">${BW.ui.icone('alvo')} Fonte</span>
            <input type="text" class="entrada" value="${a.source || ''}" placeholder="Quem ou qual habilidade causou" data-acao-digitar="efeitos.campo" data-arg="source"></label>
          ${def.mech?.confusion ? html`<div class="efeito-janela__linha">
            <button type="button" class="btn btn--pequeno" data-acao="efeitos.confusao">${BW.ui.icone('dados')} Rolar 1d4 da Confusão</button>
            <span id="fx-confusion-out" class="efeito-janela__saida" aria-live="polite"></span>
          </div>` : ''}
        </div>
        <div class="modal__rodape">
          ${def.itemId ? html`<button type="button" class="btn btn--fantasma" data-acao="efeitos.grimorio" data-arg="${def.sectionId}|${def.itemId}">${BW.ui.icone('livro')} Grimório</button>` : ''}
          <button type="button" class="btn btn--perigo" data-acao="efeitos.remover">${BW.ui.icone('lixo')} Remover efeito</button>
        </div>
      </div>`);
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('efeitos.abrir', uid => openEffectEditor(uid));
  A('efeitos.passar', () => tickActiveSheetEffects());
  A('efeitos.capitulo', () => openEffectsChapter());
  A('efeitos.duracao', (_, el) => { fxAddRounds = el.value; });
  A('efeitos.fechar', () => closeEffectEditor());
  A('efeitos.rodadas', d => fxEditorRounds(d === 'sem' ? null : Number(d)));
  A('efeitos.intensidade', (_, el) => fxEditorIntensity(el.value));
  A('efeitos.campo', (prop, el) => fxEditorField(prop, el.value));
  A('efeitos.confusao', () => rollConfusionTable());
  A('efeitos.remover', () => fxEditorRemove());
  A('efeitos.grimorio', arg => { const [sec, item] = String(arg).split('|'); closeEffectEditor(); openDetailModal(sec, item); });
})();
