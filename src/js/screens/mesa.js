// =========================================================================
// TELA: MODO MESA (#mesa) — ficha enxuta para jogar pelo celular.
// Vida, efeitos, ações e testes num toque. Abre pelo botão 📱 Mesa da Ficha.
//
//   BW.telas.mesa.render()   (renderTableModeView continua valendo)
//
// As rolagens passam pelo simulador de sempre (tableRollSource,
// tableRollAttr, tableRollComp, tableRollInitiative em qol.js); depois de
// rolar, simAfterChange redesenha esta tela.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const C = BW.ui.c;
  const $ = id => document.getElementById(id);
  const M = BW.telas.mesa = {};

  const ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const GRUPOS = [
    ['weapons', '⚔️ Ataques & Armas'], ['techniques', '🗡️ Técnicas'], ['spells', '🔮 Magias'],
    ['classSkills', '🛡️ Classe'], ['raceSkills', '🧬 Raça'], ['sourceSkills', '✨ Fontes']
  ];
  const num = v => Number(v) || 0;

  function medidor(tipo, rotulo, cur, max) {
    return html`<div class="mesa-vital">
      <div class="mesa-vital__topo"><span class="rotulo">${rotulo}</span><b class="medidor__num">${cur}/${max}</b></div>
      ${C.Barra({ atual: cur, max, tipo })}
      <div class="mesa-vital__botoes">
        ${[-5, -1, 1, 5].map(d => html`<button type="button" class="btn ${d < 0 ? 'mesa-vital__menos' : ''}" data-acao="mesa.vital" data-arg="${tipo}|${d}" aria-label="${rotulo} ${d > 0 ? '+' : ''}${d}">${d > 0 ? '+' : '−'}${Math.abs(d)}</button>`)}
      </div>
    </div>`;
  }

  function ultimaRolagem() {
    const r = simState.history[0];
    if (!r) return '';
    const estado = r.isCritSuccess ? 'critico' : r.isCritFail ? 'falha' : 'normal';
    const rotuloDano = r.mode === 'cura' ? 'Cura' : r.mode === 'escudo' ? 'Escudo' : 'Dano';
    return html`<section class="mesa-ultima" data-estado="${estado}" aria-live="polite">
      <div class="mesa-ultima__num"><small>${r.label}</small><b>${r.totalTest}</b>${r.isCritSuccess ? html`<em>CRÍTICO!</em>` : r.isCritFail ? html`<em>Falha crítica</em>` : ''}</div>
      ${r.mode !== 'teste' && r.finalDamage !== undefined ? html`<div class="mesa-ultima__num"><small>${rotuloDano}</small><b>${r.finalDamage}</b></div>` : ''}
      <p class="mesa-ultima__conta">${r.testBreakdown || ''}</p>
    </section>`;
  }

  function acoes(s) {
    const fontes = getSimSources();
    const grupos = GRUPOS.map(([g, rotulo]) => {
      const lista = fontes.filter(x => x.group === g);
      if (!lista.length) return '';
      return html`<div class="mesa-grupo">
        <h3 class="ficha-subtitulo">${rotulo}</h3>
        ${lista.map(src => {
          const pr = getRollProfile(src);
          const detalhes = [src.obj.rank ? `Rank ${src.obj.rank}` : '', pr.costPA ? `${pr.costPA} PA` : '', pr.costMP ? `${pr.costMP} MP` : '', pr.dmgDice || ''].filter(Boolean).join(' • ');
          return html`<button type="button" class="mesa-acao" data-acao="mesa.acao" data-arg="${src.uid}" title="${src.obj.desc || src.obj.notes || ''}">
            <span class="mesa-acao__icone">${src.obj.icon ? cru(renderIconHTML(src.obj.icon, '⚔️', 22)) : (SIM_MODES[pr.mode]?.icon || '🎲')}</span>
            <span class="mesa-acao__texto"><b>${src.obj.name}</b>${detalhes ? html`<small>${detalhes}</small>` : ''}</span>
            <span class="mesa-acao__dado" aria-hidden="true">${BW.ui.icone('dados')}</span>
          </button>`;
        })}
      </div>`;
    }).filter(Boolean);
    return grupos.length ? grupos : html`<p class="ficha-vazio">Nenhuma ação: equipe armas ou dê nome às técnicas e magias na ficha.</p>`;
  }

  function painel(s) {
    const v = s.vitals;
    const token = sanitizeImageSrc(s.token) || sanitizeImageSrc(s.portrait);
    const custos = computeDynamicCosts();
    return html`<div class="mesa">
      <div class="mesa-barra no-print">
        <select class="entrada entrada--mini" aria-label="Ficha ativa" data-acao-mudar="ficha.trocar">
          ${sheetsStore.sheets.map(slot => html`<option value="${slot.id}" ${slot.id === sheetsStore.activeId ? 'selected' : ''}>${slot.data?.info?.name || 'Sem Nome'} (Nv ${slot.data?.info?.level || 1})</option>`)}
        </select>
        ${cru(renderUndoButtonsHTML())}
        <button type="button" class="btn btn--pequeno" data-acao="mesa.ficha" title="Voltar à ficha completa">${BW.ui.icone('pergaminho')} Ficha</button>
      </div>

      <section class="mesa-cabeca janela">
        <div class="mesa-cabeca__token">${token ? html`<img src="${token}" alt="">` : html`<span aria-hidden="true">${BW.ui.icone('personagem')}</span>`}</div>
        <div class="mesa-cabeca__texto">
          <h2 class="mesa-cabeca__nome">${s.info.name || 'Sem nome'}</h2>
          <p class="mesa-cabeca__linha">Nv ${s.info.level} • ${[s.info.race, s.info.mainClass].filter(Boolean).join(' • ')}</p>
          <p class="ficha-ident__chips">
            ${C.Chip({ texto: `🛡️ DEF ${v.def}` })} ${C.Chip({ texto: `💨 ESQ ${v.esq}` })} ${C.Chip({ texto: `👁️ PP ${v.pp}` })} ${C.Chip({ texto: `👑 ${v.heroPoints}`, tom: 'ouro' })}
          </p>
        </div>
      </section>

      <section class="janela mesa-vitais">
        <div class="janela__corpo">
          ${medidor('hp', 'HP', v.hpCur, v.hpMax)}
          ${medidor('mp', 'MP', v.mpCur, v.mpMax)}
          ${medidor('pa', 'PA', v.paCur, v.paMax)}
        </div>
      </section>

      <section class="janela">
        <h3 class="janela__titulo">Efeitos</h3>
        <div class="janela__corpo mesa-efeitos">
          <div class="mesa-efeitos__lista">${BW.ui.efeitos.chips(s)}</div>
          <div class="no-print">${cru(renderSearchPicker('tbl-effect-table', effectPickerOptions(s), id => addEffectFromPicker(id), { placeholder: '＋ efeito' }))}</div>
        </div>
      </section>

      <div class="mesa-rapidos no-print">
        <button type="button" class="btn" data-acao="mesa.rodada" title="Próxima rodada: soma o PA Regen">${BW.ui.icone('proximo')} Rodada (+${num(v.paRegen)} PA)</button>
        <button type="button" class="btn" data-acao="mesa.custo" title="Descontar da ficha o custo da última ação">${BW.ui.icone('raio')} −${custos.finalPA} PA • −${custos.finalMP} MP</button>
        <button type="button" class="btn btn--primario" data-acao="mesa.iniciativa">${BW.ui.icone('bandeira')} Iniciativa</button>
      </div>

      ${ultimaRolagem()}

      <section class="janela">
        <h3 class="janela__titulo">Ações</h3>
        <div class="janela__corpo mesa-acoes">${acoes(s)}</div>
      </section>

      <section class="janela">
        <h3 class="janela__titulo">${BW.ui.icone('alvo')} Testes rápidos</h3>
        <div class="janela__corpo ficha-lista">
          <div class="mesa-atributos">
            ${ATRIBUTOS.map(k => html`<button type="button" class="mesa-atributo" data-acao="mesa.atributo" data-arg="${k}" aria-label="Teste de ${k}"><b>${k}</b><small>${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))}</small></button>`)}
          </div>
          <div class="mesa-comp">
            <select class="entrada entrada--mini" aria-label="Competência" data-acao-mudar="mesa.compEscolher">
              <option value="-1">Competência...</option>
              ${(s.competencies || []).map((c, i) => html`<option value="${i}" ${tableCompIdx === i ? 'selected' : ''}>${c.name} (${num(c.level) >= 0 ? '+' : ''}${c.level} • ${c.attr})</option>`)}
            </select>
            <button type="button" class="btn btn--primario btn--icone" data-acao="mesa.comp" aria-label="Rolar competência" title="Rolar competência">${BW.ui.icone('dados')}</button>
          </div>
        </div>
      </section>
    </div>`;
  }

  M.render = () => {
    setHeaderIcon('📱');
    $('current-section-title').textContent = 'Modo Mesa';
    $('current-section-subtitle').textContent = 'Ficha enxuta para jogar pelo celular: vida, efeitos, ações e testes num toque';
    $('subcategory-tabs').classList.add('hidden');
    $('header-actions-bar').classList.add('hidden');
    if (typeof simAnimatePending !== 'undefined' && simAnimatePending) simAnimatePending = false;
    $('content-area').innerHTML = String(painel(playerSheet));
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('mesa.vital', arg => { const [tipo, d] = String(arg).split('|'); tableAdjust(tipo, Number(d)); });
  A('mesa.rodada', () => advanceSimulatorRound());
  A('mesa.custo', () => applyCalculatedCostsToSheet());
  A('mesa.iniciativa', () => tableRollInitiative());
  A('mesa.acao', uid => tableRollSource(uid));
  A('mesa.atributo', k => tableRollAttr(k));
  A('mesa.compEscolher', (_, el) => { tableCompIdx = Number(el.value); });
  A('mesa.comp', () => tableRollComp());
  A('mesa.ficha', () => openCharacterSheetView());
})();
