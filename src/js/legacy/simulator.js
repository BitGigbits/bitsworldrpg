// =========================================================================
// SIMULADOR DE ROLAGENS, DANO & CÁLCULO AUTOMÁTICO DE CUSTOS (3D6)
// Os testes rápidos (atributo, social, competência) rolam onde foram pedidos:
// na Ficha, o resultado aparece no painel BW.ui.rolagem (ver simAfterChange).
// =========================================================================
function quickRollAttribute(attrKey) {
  simState.rollType = 'attribute';
  simState.attrKey = attrKey;
  simState.compIndex = -1;
  simState.masteryIndex = -1;
  saveSimState();
  execute3d6Simulation(`Teste de ${attrKey}`);
}

// Teste Social: 3d6 + [Atributo Social], isolado. Não soma atributo, competência,
// maestria nem o bônus extra do Simulador; só efeitos que valem para todo teste 3d6
// (ex.: Motivado), Vantagem/Desvantagem e Ponto Heroico. Não mexe no estado do Simulador.
function quickRollSocial(label, val) {
  const social = Number(val) || 0;
  const fx = typeof effectRollContext === 'function'
    ? effectRollContext(playerSheet, 'test', { attrs: [] })
    : { flat: 0, terms: [], forceDisadv: false, warnings: [] };
  fx.warnings.forEach(w => showToast(`⚠️ ${w}`, 'warning'));
  const advMode = fx.forceDisadv ? 'disadvantage' : simState.advantageMode;
  const rollSet = () => [1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
  const soma = d => d.reduce((a, b) => a + b, 0);
  let dice;
  let altInfo = '';
  if (simState.useHeroPoint) {
    dice = [6, 6, 5];
    altInfo = 'Ponto Heroico ativo: 3d6 garantido como [6, 6, 5] (17)';
  } else {
    dice = rollSet();
    if (advMode !== 'normal') {
      const b = rollSet();
      const vant = advMode === 'advantage';
      const a = dice;
      dice = vant ? (soma(b) > soma(a) ? b : a) : (soma(b) < soma(a) ? b : a);
      altInfo = `${vant ? 'Vantagem' : 'Desvantagem'}: [${a.join(',')}] (${soma(a)}) vs [${b.join(',')}] (${soma(b)})`;
    }
  }
  const raw = soma(dice);
  const arauto = simState.arautoCritico || (playerSheet.advantages || []).some(a => (a.name || '').toLowerCase().includes('arauto do crítico'));
  simState.history.unshift({
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    label: `Teste Social: ${label}`,
    mode: 'teste',
    social: true,
    dice,
    dmgFaces: [],
    rawDiceSum: raw,
    totalTest: raw + social + fx.flat,
    testBreakdown: `${raw} (${simState.useHeroPoint ? 'Heroico: 6,6,5' : '3d6'}) ${formatMod(social)} (${label})${fx.terms.map(t => ` ${formatMod(t.v)} (${t.label})`).join('')}`,
    isCritSuccess: !simState.useHeroPoint && (raw === 18 || (arauto && raw >= 17)),
    isCritFail: raw === 3,
    altInfo,
    finalDamage: 0,
    dmgBreakdown: '',
    costs: { finalPA: 0, finalMP: 0, finalATP: 0 }
  });
  if (simState.history.length > 15) simState.history.pop();
  saveSimState();
  simAnimatePending = true;
  if (typeof mpOnLocalRoll === 'function') mpOnLocalRoll(simState.history[0]);
  simAfterChange();
}

function quickRollCompetency(compIdx) {
  const comp = playerSheet.competencies[compIdx];
  if (!comp) return;
  simState.rollType = 'competency';
  simState.attrKey = comp.attr;
  simState.compIndex = compIdx;
  saveSimState();
  execute3d6Simulation(`Competência: ${comp.name}`);
}

// Técnica/magia de um slot da Ficha: rola ali mesmo, com o perfil de rolagem dela
function rollSheetSlotSkill(kind, idx) {
  const item = kind === 'technique' ? playerSheet.techniques[idx] : playerSheet.spells[idx];
  if (!item) return;
  if (!String(item.name || '').trim()) {
    showToast('⚠️ Dê um nome à habilidade antes de rolar.', 'warning');
    return;
  }
  getSimSources(); // garante o uid
  rollSimSourceInPlace(item.uid);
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
  else if (currentView === 'SHEET') {
    renderCharacterSheetView();
    // rolagem feita na Ficha: dados e resultado no painel, sem sair da Ficha
    if (simAnimatePending) { simAnimatePending = false; BW.ui.rolagem.mostrar(simState.history[0]); }
  }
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

// A tela é desenhada por screens/simulador.js; este nome continua valendo.
function renderDiceSimulatorView() {
  BW.telas.simulador.render();
}

let simAnimatePending = false;

// Dados girando: cada dado para em sequência e só então o resultado aparece
function animateSimulatorDice() {
  const details = document.getElementById('sim-result-details');
  BW.ui.dados.animar(document.querySelectorAll('#sim-dice-test .dado, #sim-dice-dmg .dado'), {
    aoFim: () => { if (details) details.classList.remove('is-escondido'); }
  });
}
