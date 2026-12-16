// =========================================================================
// SIMULADOR DE ROLAGENS, DANO & CÁLCULO AUTOMÁTICO DE CUSTOS (3D6)
// =========================================================================
function quickRollAttribute(attrKey) {
  simState.rollType = 'attribute';
  simState.attrKey = attrKey;
  simState.compIndex = -1;
  simState.masteryIndex = -1;
  saveSimState();
  openDiceSimulatorView();
  execute3d6Simulation();
}

function quickRollSocial(label, val) {
  simState.rollType = 'custom';
  simState.bonusMisc = val;
  saveSimState();
  openDiceSimulatorView();
  execute3d6Simulation(`Teste Social: ${label}`);
}

function quickRollCompetency(compIdx) {
  const comp = playerSheet.competencies[compIdx];
  if (!comp) return;
  simState.rollType = 'competency';
  simState.attrKey = comp.attr;
  simState.compIndex = compIdx;
  saveSimState();
  openDiceSimulatorView();
  execute3d6Simulation(`Competência: ${comp.name}`);
}

function loadSkillIntoSimulator(kind, idx) {
  const item = kind === 'technique' ? playerSheet.techniques[idx] : playerSheet.spells[idx];
  if (!item) return;
  if (!String(item.name || '').trim()) {
    showToast('⚠️ Dê um nome à habilidade antes de levá-la ao simulador.', 'warning');
    return;
  }
  getSimSources(); // garante o uid
  currentView = 'SIMULATOR';
  simUseAsMain(item.uid);
  openDiceSimulatorView();
}

function computeDynamicCosts() {
  const s = playerSheet;
  const hasAproveitamento = simState.aproveitamentoFraqueza || s.advantages.some(a => a.name.toLowerCase().includes('aproveitamento'));
  const hasAmbidestro = simState.ambidestroNv5 || s.advantages.some(a => a.name.toLowerCase().includes('ambidestro'));
  const hasMestreConjuracao = s.advantages.some(a => a.name.toLowerCase().includes('mestre da conjuração'));

  let paCost = Number(simState.basePA) || 0;
  let mpCost = Number(simState.baseMP) || 0;
  const isMagicAttack = simState.damageElement !== 'Físico / Neutro' || mpCost > 0;
  const atpCost = simState.isEcalATP ? (isMagicAttack ? 3 : 2) : 0;
  const notes = [];

  if (simState.repeatCount > 0) {
    const repPenalty = hasAmbidestro ? Math.max(0, simState.repeatCount - 1) : simState.repeatCount;
    paCost += repPenalty;
    notes.push(`+${repPenalty} PA por repetição${hasAmbidestro ? ' (Ambidestro Nv 5 aplicado)' : ''}`);
  }

  if (simState.isReaction && simState.reactionCount > 1) {
    const reactExtra = simState.reactionCount - 1;
    paCost += reactExtra;
    notes.push(`+${reactExtra} PA (Reação #${simState.reactionCount} na rodada)`);
  }

  if (hasAproveitamento && paCost > 1) {
    paCost = Math.max(1, paCost - 1);
    notes.push(`-1 PA (Vantagem: Aproveitamento de Fraquezas)`);
  }

  if (simState.comboLinkActive && paCost > 1) {
    paCost = Math.max(1, paCost - 1);
    notes.push(`-1 PA (Combo Link ativo)`);
  }

  if (hasMestreConjuracao && mpCost > 1 && ['D','C','B','A','S'].includes(simState.skillRank)) {
    mpCost = Math.max(1, mpCost - 2);
    notes.push(`-2 MP (Mestre da Conjuração)`);
  }

  if (atpCost > 0) {
    notes.push(`-${atpCost} ATP (E-Cal: +3 dano final ${isMagicAttack ? 'mágico' : 'físico'})`);
  }

  if (simState.useHeroPoint) {
    notes.push(`-1 Ponto Heroico (3d6 fixo: 6, 6 e 5 = 17)`);
  }

  return { finalPA: Math.max(0, paCost), finalMP: Math.max(0, mpCost), finalATP: atpCost, notes };
}

function rollDiceFormula(formulaStr) {
  const clean = String(formulaStr || '1d6').replace(/\s+/g, '').toLowerCase();
  const regex = /([+-]?\d*)d(\d+)|([+-]?\d+)/g;
  let total = 0;
  const rolls = [];
  const faces = [];
  let match;
  while ((match = regex.exec(clean)) !== null) {
    if (match[2]) {
      const count = match[1] === '' || match[1] === '+' ? 1 : match[1] === '-' ? -1 : parseInt(match[1], 10);
      const sides = parseInt(match[2], 10);
      const sign = count < 0 ? -1 : 1;
      for (let i = 0; i < Math.abs(count); i++) {
        const r = Math.floor(Math.random() * sides) + 1;
        total += sign * r;
        rolls.push(`${sign < 0 ? '-' : ''}${r}(d${sides})`);
        faces.push({ v: r, s: sides, neg: sign < 0 });
      }
    } else if (match[3]) {
      total += parseInt(match[3], 10);
    }
  }
  return { total, rolls, faces };
}

// Redesenha a tela onde a rolagem foi feita (Simulador, Ficha, Modo Mesa, Multiplayer...)
function simAfterChange() {
  if (currentView === 'SIMULATOR') renderDiceSimulatorView();
  else if (currentView === 'TABLE' && typeof renderTableModeView === 'function') renderTableModeView();
  else if (currentView === 'MULTIPLAYER' && typeof renderMultiplayerView === 'function') renderMultiplayerView();
  else if (currentView === 'SHEET') renderCharacterSheetView();
  else if (currentView === 'MENU' && typeof renderMenuView === 'function') renderMenuView();
}

function execute3d6Simulation(customLabel = '') {
  const s = playerSheet;
  const rollSet = () => [1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
  let chosenDice = [];
  let altInfo = '';
  const fx = typeof effectRollContext === 'function'
    ? effectRollContext(s, 'test', { attrs: [simState.attrKey] })
    : { flat: 0, terms: [], dice: [], forceDisadv: false, warnings: [] };
  const advMode = fx.forceDisadv && simState.advantageMode === 'advantage' ? 'normal'
    : fx.forceDisadv ? 'disadvantage' : simState.advantageMode;
  fx.warnings.forEach(w => showToast(`⚠️ ${w}`, 'warning'));

  if (simState.useHeroPoint) {
    chosenDice = [6, 6, 5];
    altInfo = 'Ponto Heroico ativo: 3d6 garantido como [6, 6, 5] (17)';
  } else {
    const set1 = rollSet();
    const sum1 = set1.reduce((a, b) => a + b, 0);
    chosenDice = set1;

    if (advMode !== 'normal') {
      const set2 = rollSet();
      const sum2 = set2.reduce((a, b) => a + b, 0);
      if (advMode === 'advantage') {
        chosenDice = sum2 > sum1 ? set2 : set1;
        altInfo = `Vantagem: [${set1.join(',')}] (${sum1}) vs [${set2.join(',')}] (${sum2})`;
      } else {
        chosenDice = sum2 < sum1 ? set2 : set1;
        altInfo = `Desvantagem: [${set1.join(',')}] (${sum1}) vs [${set2.join(',')}] (${sum2})`;
      }
    }
  }

  const rawDiceSum = chosenDice.reduce((a, b) => a + b, 0);
  const attrMod = calcBitsWorldModifier(s.attributes[simState.attrKey] ?? 5);
  const compObj = simState.compIndex >= 0 ? s.competencies[simState.compIndex] : null;
  const compBonus = compObj ? (Number(compObj.level) || 0) : 0;
  const mastObj = simState.masteryIndex >= 0 ? s.masteries[simState.masteryIndex] : null;
  const mastBonus = mastObj ? getMasteryBonusFromLevel(mastObj.level) : 0;
  const miscBonus = Number(simState.bonusMisc) || 0;
  const atqPod = getAtaquePoderosoValues(s);
  const atqPoderosoPenalty = atqPod ? atqPod.hit : 0;

  const hasArauto = simState.arautoCritico || s.advantages.some(a => a.name.toLowerCase().includes('arauto do crítico'));
  const isCritSuccess = !simState.useHeroPoint && (rawDiceSum === 18 || (hasArauto && rawDiceSum >= 17));
  const isCritFail = rawDiceSum === 3;

  const totalTest = rawDiceSum + attrMod + compBonus + mastBonus + miscBonus - atqPoderosoPenalty + fx.flat;
  if (fx.forceDisadv) altInfo = [altInfo, 'Desvantagem por efeito ativo'].filter(Boolean).join(' • ');

  const dmgRoll = rollDiceFormula(simState.damageDice);
  const dmgAttrMod = calcBitsWorldModifier(s.attributes[simState.damageAttrKey] ?? 5);
  const dmgMisc = Number(simState.damageBonusMisc) || 0;
  const atqPoderosoBonus = atqPod ? atqPod.dmg : 0;
  const ecalATPBonus = simState.isEcalATP ? 3 : 0;

  // Controle Elemental: procura em elementos básicos E elementos superiores da ficha
  let elemControlBonus = 0;
  const dmgElLower = (simState.damageElement || '').toLowerCase();
  const matchedEl = findBaseElementInText(dmgElLower);
  if (matchedEl && s.elements[matchedEl.id]) {
    elemControlBonus = Number(s.elements[matchedEl.id].control) || 0;
  } else if (Array.isArray(s.superiorElements)) {
    const matchedSup = s.superiorElements.find(sup => sup.name && dmgElLower.includes(sup.name.toLowerCase()));
    if (matchedSup) {
      elemControlBonus = Number(matchedSup.control) || 0;
    }
  }

  // 1) Dados + todos os modificadores; 2) multiplicadores no valor final; arredonda só no fim
  const baseDamage = dmgRoll.total + dmgAttrMod + dmgMisc + atqPoderosoBonus + elemControlBonus + ecalATPBonus;
  const dmgMults = simCollectDamageMults(isCritSuccess, 'ataque');
  const multTotal = dmgMults.reduce((t, m) => t * m.mult, 1);

  const affMultMap = {
    'Fraqueza': 1.5,
    'Neutro': 1.0,
    'Meia-Resistência': 0.75,
    'Resistência (Re)': 0.5,
    'Resistência Superior (Rs)': 0.25,
    'Nulificação (Nl)': 0,
    'Absorção (Ab)': -1
  };
  const mult = affMultMap[simState.targetAffinity] ?? 1.0;
  const finalDamage = mult === -1
    ? -Math.round(Math.max(0, baseDamage) * multTotal)
    : Math.round(Math.max(0, baseDamage) * multTotal * mult);

  const costs = computeDynamicCosts();

  simState.history.unshift({
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    label: customLabel || `Teste (${simState.attrKey}${compObj ? ' + ' + compObj.name : ''}${mastObj ? ' + ' + mastObj.name : ''})`,
    dice: chosenDice,
    dmgFaces: dmgRoll.faces,
    rawDiceSum,
    totalTest,
    testBreakdown: `${rawDiceSum} (${simState.useHeroPoint ? 'Heroico: 6,6,5' : '3d6'}) ${formatMod(attrMod)} (${simState.attrKey})${compBonus ? ` ${formatMod(compBonus)} (${compObj.name})` : ''}${mastBonus ? ` ${formatMod(mastBonus)} (Maestria)` : ''}${fx.terms.map(t => ` ${formatMod(t.v)} (${t.label})`).join('')}${miscBonus ? ` ${formatMod(miscBonus)} (Extra)` : ''}${atqPoderosoPenalty ? ` -${atqPoderosoPenalty} (Atq.Pod)` : ''}`,
    ...(customLabel ? { mode: 'teste' } : {}),
    isCritSuccess,
    isCritFail,
    altInfo,
    finalDamage,
    dmgBreakdown: `${dmgRoll.total} [${dmgRoll.rolls.join('+')}] + ${formatMod(dmgAttrMod)} (${simState.damageAttrKey})${dmgMisc ? ` ${formatMod(dmgMisc)} (Extra)` : ''}${elemControlBonus ? ` + ${elemControlBonus} (Elem)` : ''}${atqPoderosoBonus ? ` + ${atqPoderosoBonus} (Atq.Pod)` : ''}${ecalATPBonus ? ` + ${ecalATPBonus} (ATP E-Cal)` : ''} = ${+baseDamage.toFixed(2)}${dmgMults.map(m => ` ×${m.mult} ${m.label}`).join('')}${mult !== 1 ? ` × ${simState.targetAffinity}` : ''}`,
    targetAffinity: simState.targetAffinity,
    costs
  });
  if (simState.history.length > 15) simState.history.pop();
  if (atqPod) consumeAtaquePoderoso();

  saveSimState();
  simAnimatePending = true;
  if (typeof mpOnLocalRoll === 'function') mpOnLocalRoll(simState.history[0]);
  simAfterChange();
}

function applyCalculatedCostsToSheet() {
  const costs = computeDynamicCosts();
  playerSheet.vitals.paCur = Math.max(0, (Number(playerSheet.vitals.paCur) || 0) - costs.finalPA);
  playerSheet.vitals.mpCur = Math.max(0, (Number(playerSheet.vitals.mpCur) || 0) - costs.finalMP);

  const msgs = [`-${costs.finalPA} PA`, `-${costs.finalMP} MP`];

  if (costs.finalATP > 0) {
    const atpBar = (playerSheet.vitals.extraBars || []).find(b => (b.name || '').toUpperCase() === 'ATP');
    if (atpBar) {
      atpBar.cur = Math.max(0, (Number(atpBar.cur) || 0) - costs.finalATP);
      msgs.push(`-${costs.finalATP} ATP`);
    } else {
      showToast('⚠️ Barra ATP não encontrada na ficha (use Raça E-Cal ou adicione barra ATP).', 'warning');
    }
  }

  if (simState.useHeroPoint) {
    if ((Number(playerSheet.vitals.heroPoints) || 0) > 0) {
      playerSheet.vitals.heroPoints = Number(playerSheet.vitals.heroPoints) - 1;
      msgs.push(`-1 Heroico`);
    } else {
      showToast('⚠️ Sem Pontos Heroicos disponíveis na ficha!', 'warning');
    }
  }

  savePlayerSheet();
  simAfterChange();
  showToast(`⚡ Gasto aplicado na ficha: ${msgs.join(', ')}!`, 'success');
}

function advanceSimulatorRound() {
  simState.roundNumber += 1;
  simState.repeatCount = 0;
  simState.isReaction = false;
  simState.reactionCount = 1;
  const regen = Number(playerSheet.vitals.paRegen) || 4;
  const maxPA = Number(playerSheet.vitals.paMax) || 8;
  playerSheet.vitals.paCur = Math.min(maxPA, (Number(playerSheet.vitals.paCur) || 0) + regen);
  const tick = typeof tickSheetEffects === 'function' ? tickSheetEffects(playerSheet) : null;
  savePlayerSheet();
  saveSimState();
  simAfterChange();
  const fxTxt = tick ? tickSummaryText(tick) : '';
  showToast(`🔄 Rodada ${simState.roundNumber}: +${regen} PA regenerados (Atual: ${playerSheet.vitals.paCur}/${maxPA})${fxTxt ? ` • Efeitos: ${fxTxt}` : ''}`, 'info');
}

function renderDiceSimulatorView() {
  document.getElementById('current-section-icon').textContent = '🎲';
  document.getElementById('current-section-title').textContent = 'Simulador de Rolagens, Dano & Custos — 3d6';
  document.getElementById('current-section-subtitle').textContent = 'Puxa atributos, perícias, maestrias, vantagens e calcula PA/MP/ATP e dano elemental automaticamente';
  document.getElementById('subcategory-tabs').classList.add('hidden');
  document.getElementById('header-actions-bar').classList.add('hidden');

  const s = playerSheet;
  const costs = computeDynamicCosts();
  const latest = simState.history[0] || null;
  const anim = !!(simAnimatePending && latest);
  simAnimatePending = false;
  const atpBar = (s.vitals.extraBars || []).find(b => (b.name || '').toUpperCase() === 'ATP');
  const superiorOpts = (s.superiorElements || []).filter(sup => sup.name && sup.name.trim());

  const contentArea = document.getElementById('content-area');
  contentArea.innerHTML = `
    <div class="space-y-6 pb-10">

      <!-- PAINEL DE STATUS ATIVOS DA FICHA EM COMBATE -->
      <div class="mmo-window-gold p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3 text-xs font-mono">
          <div>
            <span class="text-slate-400 block text-[10px]">PERSONAGEM</span>
            <strong class="text-amber-300 text-sm">${esc(s.info.name || 'Sem Nome')} (Nv ${s.info.level})</strong>
          </div>
          <div class="px-3 py-1 rounded bg-rose-950/60 border border-rose-500/50">
            <span class="text-rose-300 font-bold">❤️ HP: ${s.vitals.hpCur}/${s.vitals.hpMax}</span>
          </div>
          <div class="px-3 py-1 rounded bg-blue-950/60 border border-blue-500/50">
            <span class="text-cyan-300 font-bold">💧 MP: ${s.vitals.mpCur}/${s.vitals.mpMax}</span>
          </div>
          <div class="px-3 py-1 rounded bg-amber-950/60 border border-amber-500/50">
            <span class="text-amber-300 font-bold">⚡ PA: ${s.vitals.paCur}/${s.vitals.paMax}</span>
          </div>
          ${atpBar ? `
            <div class="px-3 py-1 rounded bg-emerald-950/60 border border-emerald-500/50">
              <span class="text-emerald-300 font-bold">🧬 ATP: ${atpBar.cur}/${atpBar.max}</span>
            </div>
          ` : ''}
          <div class="px-3 py-1 rounded bg-grimoire-950 border border-amber-500/40">
            <span class="text-amber-200 font-bold">👑 Heroico: ${s.vitals.heroPoints}</span>
          </div>
          <div class="px-3 py-1 rounded bg-grimoire-950 border border-grimoire-border">
            <span class="text-emerald-300 font-bold">🔄 Rodada #${simState.roundNumber}</span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="advanceSimulatorRound()" class="px-3 py-1.5 rounded mmo-btn text-emerald-300 text-xs font-bold cursor-pointer">
            ⏭️ Próxima Rodada (+${s.vitals.paRegen} PA)
          </button>
          <button onclick="resetSheetPAInit(); renderDiceSimulatorView();" class="px-3 py-1.5 rounded mmo-btn text-cyan-300 text-xs font-bold cursor-pointer" title="Retornar PA Atual ao PA Inicial">
            ↺ PA Inicial (${s.vitals.paInit})
          </button>
          <button onclick="openCharacterSheetView()" class="px-3 py-1.5 rounded mmo-btn text-amber-300 text-xs font-bold cursor-pointer">
            📜 Voltar à Ficha
          </button>
        </div>
        ${typeof renderEffectChipsHTML === 'function' ? `
          <div class="w-full bw-fx-inline">
            <span class="bw-fx-inline-label">✨ Efeitos:</span>
            ${renderEffectChipsHTML(s)}
          </div>` : ''}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- COLUNA ESQUERDA: CONFIGURAÇÃO DE TESTE 3D6 & DANO -->
        <div class="lg:col-span-7 space-y-5">
          ${renderSimActionHTML()}
          ${renderSimArsenalHTML()}

          <div class="bw-sim-divider">🎲 Rolagem livre &amp; modificadores da rodada</div>

          <!-- Rolagem 3d6 -->
          <div class="mmo-window overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar flex items-center justify-between">
              <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">🎲 Teste Oficial 3d6 (Puxando da Ficha)</span>
              <span class="font-mono text-[10px] text-cyan-300">Crítico: 18 (ou 17+ c/ Arauto)</span>
            </div>
            <div class="p-4 space-y-3 text-xs">
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Atributo Base</label>
                  <select onchange="simState.attrKey = this.value; saveSimState(); renderDiceSimulatorView();" class="sheet-input w-full font-mono font-bold">
                    ${['FOR','VIT','AGI','DES','INT','MEN','CON','SOR'].map(k => {
                      const mod = calcBitsWorldModifier(s.attributes[k] ?? 5);
                      return `<option value="${k}" ${simState.attrKey === k ? 'selected' : ''}>${k} (${s.attributes[k] ?? 5} → ${formatMod(mod)})</option>`;
                    }).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-cyan-300 mb-1">Competência (Perícia)</label>
                  <select onchange="simState.compIndex = Number(this.value); saveSimState(); renderDiceSimulatorView();" class="sheet-input w-full">
                    <option value="-1">Nenhuma (+0)</option>
                    ${s.competencies.map((c, idx) => `<option value="${idx}" ${simState.compIndex === idx ? 'selected' : ''}>${esc(c.name)} (+${c.level})</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-purple-300 mb-1">Maestria de Arma/Item</label>
                  <select onchange="simState.masteryIndex = Number(this.value); saveSimState(); renderDiceSimulatorView();" class="sheet-input w-full">
                    <option value="-1">Nenhuma (+0)</option>
                    ${s.masteries.map((m, idx) => {
                      const mb = getMasteryBonusFromLevel(m.level);
                      return `<option value="${idx}" ${simState.masteryIndex === idx ? 'selected' : ''}>${esc(m.name)} (Nv ${m.level} → ${formatMod(mb)})</option>`;
                    }).join('')}
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label class="block text-[10px] font-mono uppercase text-slate-400 mb-1">Condição de Rolagem</label>
                  <select onchange="simState.advantageMode = this.value; saveSimState();" class="sheet-input w-full">
                    <option value="normal" ${simState.advantageMode === 'normal' ? 'selected' : ''}>Normal (3d6)</option>
                    <option value="advantage" ${simState.advantageMode === 'advantage' ? 'selected' : ''}>Vantagem (2x 3d6, maior)</option>
                    <option value="disadvantage" ${simState.advantageMode === 'disadvantage' ? 'selected' : ''}>Desvantagem (2x 3d6, menor)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-slate-400 mb-1">Bônus / Penalidade Extra</label>
                  <input type="number" value="${simState.bonusMisc}" oninput="simState.bonusMisc = Number(this.value); saveSimState();" class="sheet-input w-full font-mono" />
                </div>
                <div class="flex flex-col justify-center gap-1 pt-3">
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" ${simState.useHeroPoint ? 'checked' : ''} onchange="simState.useHeroPoint = this.checked; saveSimState(); renderDiceSimulatorView();" />
                    <span class="text-amber-300 font-semibold">👑 Ponto Heroico (3d6 = 6, 6, 5)</span>
                  </label>
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" ${simState.arautoCritico ? 'checked' : ''} onchange="simState.arautoCritico = this.checked; saveSimState();" />
                    <span class="text-rose-300 font-semibold">⚔️ Arauto do Crítico (17–18)</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          <!-- Cálculo de Dano & Modificadores Elementais -->
          <div class="mmo-window-rose overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar-rose flex items-center justify-between">
              <span class="font-display font-bold text-xs sm:text-sm text-rose-200 uppercase">💥 Calculadora de Dano, Surpresa &amp; Resistência Elemental</span>
            </div>
            <div class="p-4 space-y-3 text-xs">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label class="block text-[10px] font-mono uppercase text-rose-300 mb-1">Dados de Dano</label>
                  <input type="text" value="${esc(simState.damageDice)}" oninput="simState.damageDice = this.value; saveSimState();" placeholder="Ex: 2d8+2" class="sheet-input w-full font-mono font-bold text-rose-200" />
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Atributo no Dano</label>
                  <select onchange="simState.damageAttrKey = this.value; saveSimState();" class="sheet-input w-full font-mono">
                    ${['FOR','DES','INT','MEN','VIT','AGI','CON','SOR'].map(k => `<option value="${k}" ${simState.damageAttrKey === k ? 'selected' : ''}>${k} (${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))})</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-cyan-300 mb-1">Elemento do Golpe</label>
                  <select onchange="simState.damageElement = this.value; saveSimState(); renderDiceSimulatorView();" class="sheet-input w-full">
                    <option value="Físico / Neutro" ${simState.damageElement === 'Físico / Neutro' ? 'selected' : ''}>Físico / Neutro</option>
                    ${BASE_ELEMENTS_LIST.map(el => `<option value="${el.name}" ${simState.damageElement === el.name ? 'selected' : ''}>${el.icon} ${el.name}</option>`).join('')}
                    ${superiorOpts.map(sup => `<option value="${esc(sup.name)}" ${simState.damageElement === sup.name ? 'selected' : ''}>${esc(iconText(sup.icon, '💠'))} ${esc(sup.name)} (Sup. ${formatMod(Number(sup.control) || 0)})</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-purple-300 mb-1">Afinidade do Alvo</label>
                  <select onchange="simState.targetAffinity = this.value; saveSimState();" class="sheet-input w-full font-bold">
                    <option value="Fraqueza" ${simState.targetAffinity === 'Fraqueza' ? 'selected' : ''}>Fraqueza (1.5x)</option>
                    <option value="Neutro" ${simState.targetAffinity === 'Neutro' ? 'selected' : ''}>Neutro (1.0x)</option>
                    <option value="Meia-Resistência" ${simState.targetAffinity === 'Meia-Resistência' ? 'selected' : ''}>Meia-Resist. (0.75x)</option>
                    <option value="Resistência (Re)" ${simState.targetAffinity === 'Resistência (Re)' ? 'selected' : ''}>Resistência (0.5x)</option>
                    <option value="Resistência Superior (Rs)" ${simState.targetAffinity === 'Resistência Superior (Rs)' ? 'selected' : ''}>Resist. Sup. (0.25x)</option>
                    <option value="Nulificação (Nl)" ${simState.targetAffinity === 'Nulificação (Nl)' ? 'selected' : ''}>Nulificação (0x)</option>
                    <option value="Absorção (Ab)" ${simState.targetAffinity === 'Absorção (Ab)' ? 'selected' : ''}>Absorção (Cura)</option>
                  </select>
                </div>
              </div>

              <div class="flex flex-wrap gap-4 pt-1 text-[11px]">
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" ${simState.isSurpriseMelee ? 'checked' : ''} onchange="simState.isSurpriseMelee = this.checked; saveSimState();" />
                  <span class="text-amber-300">🗡️ Surpresa Corpo-a-Corpo (1.5x)</span>
                </label>
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" ${simState.isSurpriseRanged ? 'checked' : ''} onchange="simState.isSurpriseRanged = this.checked; saveSimState();" />
                  <span class="text-cyan-300">🏹 Surpresa à Distância (1.25x)</span>
                </label>
                <label class="flex items-center gap-1.5 cursor-pointer" title="Vantagem de Luta. Soma no dano antes dos multiplicadores. Vale só no primeiro golpe: desmarca sozinho depois da rolagem.">
                  <input type="checkbox" ${simState.isAtaquePoderoso ? 'checked' : ''} onchange="simState.isAtaquePoderoso = this.checked; saveSimState();" />
                  <span class="text-rose-300">💪 Ataque Poderoso (+${(Number(s.info.level) || 1) >= 5 ? 8 : 5} dano / −2 acerto • só no 1º golpe)</span>
                </label>
                <label class="flex items-center gap-1.5" title="Buff que multiplica o dano total (aplicado no valor final). Vale também para a Ação Montada.">
                  <span class="text-amber-200">✖️ Multiplicador extra</span>
                  <input type="number" value="${Number(simState.damageMultPct) || 0}" onchange="simState.damageMultPct = Number(this.value) || 0; saveSimState(); renderDiceSimulatorView();" class="sheet-input w-16 text-center font-mono" />
                  <span class="text-slate-400">%</span>
                </label>
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" ${simState.isEcalATP ? 'checked' : ''} onchange="simState.isEcalATP = this.checked; saveSimState(); renderDiceSimulatorView();" />
                  <span class="text-emerald-300">🧬 ATP E-Cal (+3 dano final • 2–3 ATP)</span>
                </label>
              </div>
            </div>
          </div>

          <!-- Calculadora Automática de Custos de PA, MP & ATP -->
          <div class="mmo-window overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar flex items-center justify-between">
              <span class="font-display font-bold text-xs sm:text-sm text-cyan-300 uppercase">⚡ Calculadora Automática de Custos (PA / MP / ATP)</span>
              <span class="font-mono text-xs font-bold text-amber-300">Total: ${costs.finalPA} PA • ${costs.finalMP} MP${costs.finalATP ? ` • ${costs.finalATP} ATP` : ''}</span>
            </div>
            <div class="p-4 space-y-3 text-xs">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono">
                <div>
                  <label class="block text-[10px] text-amber-300 mb-1">Custo Base PA</label>
                  <input type="number" min="0" value="${simState.basePA}" oninput="simState.basePA = Number(this.value); saveSimState();" onchange="renderDiceSimulatorView()" class="sheet-input w-full text-center font-bold" />
                </div>
                <div>
                  <label class="block text-[10px] text-cyan-300 mb-1">Custo Base MP</label>
                  <input type="number" min="0" value="${simState.baseMP}" oninput="simState.baseMP = Number(this.value); saveSimState();" onchange="renderDiceSimulatorView()" class="sheet-input w-full text-center font-bold" />
                </div>
                <div>
                  <label class="block text-[10px] text-slate-400 mb-1">Repetições na Rodada</label>
                  <input type="number" min="0" max="10" value="${simState.repeatCount}" oninput="simState.repeatCount = Number(this.value); saveSimState();" onchange="renderDiceSimulatorView()" class="sheet-input w-full text-center" />
                </div>
                <div>
                  <label class="block text-[10px] text-slate-400 mb-1">Nº da Reação</label>
                  <input type="number" min="1" max="10" value="${simState.reactionCount}" oninput="simState.isReaction = true; simState.reactionCount = Number(this.value); saveSimState();" onchange="renderDiceSimulatorView()" class="sheet-input w-full text-center" />
                </div>
              </div>

              <div class="flex flex-wrap gap-4 text-[11px]">
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" ${simState.isReaction ? 'checked' : ''} onchange="simState.isReaction = this.checked; saveSimState(); renderDiceSimulatorView();" />
                  <span>🛡️ É uma Reação</span>
                </label>
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" ${simState.aproveitamentoFraqueza ? 'checked' : ''} onchange="simState.aproveitamentoFraqueza = this.checked; saveSimState(); renderDiceSimulatorView();" />
                  <span class="text-emerald-300">🎯 Aproveitamento de Fraquezas (-1 PA)</span>
                </label>
                <label class="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" ${simState.comboLinkActive ? 'checked' : ''} onchange="simState.comboLinkActive = this.checked; saveSimState(); renderDiceSimulatorView();" />
                  <span class="text-purple-300">🔗 Combo Link (-1 PA)</span>
                </label>
              </div>

              ${costs.notes.length > 0 ? `
                <div class="p-2 rounded bg-grimoire-950 border border-slate-800 text-[11px] font-mono text-emerald-300">
                  Regras aplicadas: ${costs.notes.join(' | ')}
                </div>
              ` : ''}

              <div class="flex flex-wrap gap-2 pt-1">
                <button type="button" onclick="execute3d6Simulation()" class="flex-1 py-2.5 px-4 rounded mmo-btn-gold font-display font-bold text-sm tracking-wider cursor-pointer shadow-lg">
                  🎲 ROLAR 3D6 + CALCULAR DANO
                </button>
                <button type="button" onclick="applyCalculatedCostsToSheet()" class="py-2.5 px-4 rounded mmo-btn text-cyan-200 font-bold text-xs cursor-pointer">
                  ⚡ Descontar ${costs.finalPA} PA, ${costs.finalMP} MP${costs.finalATP ? `, ${costs.finalATP} ATP` : ''}${simState.useHeroPoint ? ', 1 Heroico' : ''} da Ficha
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- COLUNA DIREITA: RESULTADO EM DESTAQUE & HISTÓRICO DE ROLAGENS -->
        <div class="lg:col-span-5 space-y-4 bw-sim-sticky">
          ${(() => {
            const hasAct = typeof computeSimAction === 'function' && computeSimAction();
            return `
          <div class="bw-sim-quickbar" title="Botões de rolagem sempre à mão: a coluna acompanha a rolagem da página">
            ${hasAct ? `<button type="button" onclick="executeSimAction()" class="mmo-btn-gold bw-roll-btn">🎲 Rolar Ação Montada</button>` : `<span class="bw-sim-quickbar-hint">🎯 Escolha uma ação no Arsenal (botão "Usar")</span>`}
            <button type="button" onclick="execute3d6Simulation()" class="mmo-btn text-amber-200">🎲 Rolagem livre</button>
            <button type="button" onclick="applyCalculatedCostsToSheet()" class="mmo-btn text-cyan-200" title="Descontar da ficha os custos calculados">⚡ −${costs.finalPA} PA • −${costs.finalMP} MP</button>
            <button type="button" onclick="advanceSimulatorRound()" class="mmo-btn text-emerald-300">⏭️ Rodada</button>
          </div>`;
          })()}
          <div class="mmo-window-gold overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar-gold flex items-center justify-between">
              <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">🏆 Resultado da Rolagem</span>
              <span class="font-mono text-[10px] text-amber-200/75">BIT'S WORLD ENGINE</span>
            </div>
            <div class="p-4">
              ${!latest ? `
                <div class="text-center py-10 space-y-2">
                  <div class="text-4xl">🎲</div>
                  <p class="font-display font-bold text-amber-300">Pronto para Rolar</p>
                  <p class="text-xs text-slate-400">Clique em "Rolar 3d6 + Calcular Dano" ou clique no ícone 🎲 ao lado de qualquer atributo, perícia ou magia da sua ficha.</p>
                </div>
              ` : `
                <div class="p-4 rounded-lg bg-grimoire-950 border-2 ${latest.isCritSuccess ? 'border-emerald-400' : latest.isCritFail ? 'border-rose-500' : 'border-grimoire-gold'} space-y-3 text-center">
                  <div class="text-xs font-mono text-slate-400">${esc(latest.label)} • ${latest.time}</div>
                  <div class="bw-dice-tray" id="sim-dice-test">
                    ${latest.dice.map(d => `<div class="bw-die ${anim ? 'is-rolling' : (d === 6 ? 'is-max' : d === 1 ? 'is-min' : '')}" data-final="${d}" data-sides="6"><b>${anim ? '?' : d}</b><small>d6</small></div>`).join('')}
                  </div>
                  ${(latest.dmgFaces || []).length ? `
                    <div class="text-[10px] font-mono text-rose-300 uppercase">Dados de dano</div>
                    <div class="bw-dice-tray is-small" id="sim-dice-dmg">
                      ${latest.dmgFaces.map(f => `<div class="bw-die is-dmg ${anim ? 'is-rolling' : ''}" data-final="${f.v}" data-sides="${f.s}"><b>${anim ? '?' : f.v}</b><small>${f.neg ? '−' : ''}d${f.s}</small></div>`).join('')}
                    </div>` : ''}
                  <div id="sim-result-details" class="space-y-3 ${anim ? 'bw-sim-hidden' : ''}">
                  ${latest.isCritSuccess ? `<div class="px-3 py-1 rounded bg-emerald-950 border border-emerald-400 text-emerald-300 font-display font-bold text-xs uppercase tracking-widest">✨ ACERTO CRÍTICO! (Dano 1.5x)</div>` : ''}
                  ${latest.isCritFail ? `<div class="px-3 py-1 rounded bg-rose-950 border border-rose-500 text-rose-300 font-display font-bold text-xs uppercase tracking-widest">💀 FALHA CRÍTICA!</div>` : ''}
                  ${latest.altInfo ? `<div class="text-[11px] font-mono text-cyan-300">${esc(latest.altInfo)}</div>` : ''}
                  <div class="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                    <div class="p-2.5 rounded bg-grimoire-900 border border-cyan-500/40">
                      <span class="block text-[10px] font-mono text-cyan-300 uppercase">Resultado do Teste</span>
                      <span class="font-mono font-bold text-2xl text-white">${latest.totalTest}</span>
                    </div>
                    <div class="p-2.5 rounded bg-grimoire-900 border ${latest.mode === 'cura' ? 'border-emerald-500/50' : latest.mode === 'escudo' ? 'border-sky-500/50' : 'border-rose-500/40'}">
                      <span class="block text-[10px] font-mono ${latest.mode === 'cura' ? 'text-emerald-300' : latest.mode === 'escudo' ? 'text-cyan-300' : 'text-rose-300'} uppercase">${latest.mode === 'cura' ? 'Cura' : latest.mode === 'escudo' ? 'Escudo' : latest.mode === 'teste' ? 'Sem dano' : `Dano Final (${esc(latest.targetAffinity)})`}</span>
                      <span class="font-mono font-bold text-2xl ${latest.mode === 'cura' || latest.finalDamage < 0 ? 'text-emerald-400' : latest.mode === 'escudo' ? 'text-cyan-300' : 'text-rose-300'}">
                        ${latest.mode === 'teste' ? '—' : latest.mode === 'cura' ? `+${latest.finalDamage}` : latest.mode === 'escudo' ? `🛡️ ${latest.finalDamage}` : latest.finalDamage < 0 ? `Cura ${Math.abs(latest.finalDamage)}` : latest.finalDamage}
                      </span>
                    </div>
                  </div>
                  ${(latest.dmgParts || []).length > 1 ? `
                    <div class="bw-sim-parts">
                      ${latest.dmgParts.map(p => `<div><span>${p.icon} ${esc(p.element.split(' ')[0])}${p.affinity !== 'Neutro' ? ` <em>${esc(p.affinity)}</em>` : ''}</span><strong>${p.final}</strong></div>`).join('')}
                    </div>` : ''}
                  ${latest.testBreakdown ? `<div class="text-[11px] font-mono text-cyan-200/80">Teste: ${esc(latest.testBreakdown)}</div>` : ''}
                  <div class="text-[11px] font-mono text-slate-400">
                    Detalhe Dano: ${esc(latest.dmgBreakdown)} | Custo: ${latest.costs.finalPA} PA, ${latest.costs.finalMP} MP${latest.costs.finalATP ? `, ${latest.costs.finalATP} ATP` : ''}
                  </div>
                  </div>
                </div>
              `}
            </div>
          </div>

          <!-- Histórico -->
          <div class="mmo-window overflow-hidden">
            <div class="px-4 py-2 mmo-titlebar flex items-center justify-between">
              <span class="font-display font-bold text-xs text-slate-300 uppercase">📜 Histórico da Sessão (${simState.history.length})</span>
              ${simState.history.length > 0 ? `<button onclick="simState.history = []; saveSimState(); renderDiceSimulatorView();" class="text-[10px] font-mono text-red-400 hover:underline cursor-pointer">Limpar</button>` : ''}
            </div>
            <div class="p-3 space-y-2 max-h-72 overflow-y-auto text-xs font-mono">
              ${simState.history.length === 0
                ? `<p class="text-slate-500 italic text-center py-3">Nenhuma rolagem registrada nesta sessão.</p>`
                : simState.history.map(h => `
                  <div class="p-2 rounded bg-grimoire-950 border border-slate-800 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-amber-200 truncate font-sans font-semibold">${esc(h.label)}</div>
                      <div class="text-[10px] text-slate-400">[${h.dice.join('+')}] • Dano: ${h.finalDamage}</div>
                    </div>
                    <div class="text-right shrink-0">
                      <span class="px-2 py-0.5 rounded bg-grimoire-900 border border-cyan-500/40 text-cyan-300 font-bold">${h.totalTest}</span>
                    </div>
                  </div>
                `).join('')
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  if (anim) animateSimulatorDice();
}

let simAnimatePending = false;

// Dados girando: cada dado para em sequência e só então o resultado aparece
function animateSimulatorDice() {
  const dice = Array.from(document.querySelectorAll('#sim-dice-test .bw-die, #sim-dice-dmg .bw-die'));
  const details = document.getElementById('sim-result-details');
  const start = performance.now();
  const tick = () => {
    const t = performance.now() - start;
    let done = true;
    dice.forEach((el, i) => {
      if (!el.classList.contains('is-rolling')) return;
      const sides = Number(el.dataset.sides) || 6;
      if (t < 750 + i * 140) {
        done = false;
        el.querySelector('b').textContent = Math.floor(Math.random() * sides) + 1;
      } else {
        const v = Number(el.dataset.final);
        el.querySelector('b').textContent = v;
        el.classList.remove('is-rolling');
        el.classList.add('is-final');
        if (v === sides) el.classList.add('is-max');
        if (v === 1) el.classList.add('is-min');
      }
    });
    if (!done) setTimeout(tick, 55);
    else if (details) details.classList.remove('bw-sim-hidden');
  };
  tick();
}
