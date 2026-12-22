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
  const fx = effectRollContext(playerSheet, 'test', { attrs: [] });
  fx.warnings.forEach(w => showToast(`⚠️ ${w}`, 'warning'));
  const advMode = fx.forceDisadv ? 'disadvantage' : simState.advantageMode;
  const rollSet = BW.core.sorteio.r3d6;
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
        const r = BW.core.sorteio.d(sides);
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

// Redesenha a tela onde a rolagem foi feita (Ficha, Menu)
function simAfterChange() {
  if (currentView === 'SHEET') {
    renderCharacterSheetView();
    // rolagem feita na Ficha: dados e resultado no painel, sem sair da Ficha
    if (simAnimatePending) { simAnimatePending = false; BW.ui.rolagem.mostrar(simState.history[0]); }
  }
  else if (currentView === 'MENU') renderMenuView();
}

// Rolagem livre: teste 3d6 com o atributo/perícia/maestria escolhidos e dano pelos
// dados digitados. Partes: simFreeTest (acerto), simFreeDamage (dano) e o registro.
function simFreeTest(s, fx, dice) {
  const raw = dice.reduce((a, b) => a + b, 0);
  const attrMod = calcBitsWorldModifier(s.attributes[simState.attrKey] ?? 5);
  const compObj = simState.compIndex >= 0 ? s.competencies[simState.compIndex] : null;
  const compBonus = compObj ? (Number(compObj.level) || 0) : 0;
  const mastObj = simState.masteryIndex >= 0 ? s.masteries[simState.masteryIndex] : null;
  const mastBonus = mastObj ? getMasteryBonusFromLevel(mastObj.level) : 0;
  const miscBonus = Number(simState.bonusMisc) || 0;
  const atqPod = getAtaquePoderosoValues(s);
  const penalty = atqPod ? atqPod.hit : 0;
  const hasArauto = simState.arautoCritico || s.advantages.some(a => a.name.toLowerCase().includes('arauto do crítico'));
  const breakdown = `${raw} (${simState.useHeroPoint ? 'Heroico: 6,6,5' : '3d6'}) ${formatMod(attrMod)} (${simState.attrKey})${compBonus ? ` ${formatMod(compBonus)} (${compObj.name})` : ''}${mastBonus ? ` ${formatMod(mastBonus)} (Maestria)` : ''}${fx.terms.map(t => ` ${formatMod(t.v)} (${t.label})`).join('')}${miscBonus ? ` ${formatMod(miscBonus)} (Extra)` : ''}${penalty ? ` -${penalty} (Atq.Pod)` : ''}`;
  return {
    raw, compObj, mastObj, atqPod, breakdown,
    total: raw + attrMod + compBonus + mastBonus + miscBonus - penalty + fx.flat,
    isCritSuccess: !simState.useHeroPoint && (raw === 18 || (hasArauto && raw >= 17)),
    isCritFail: raw === 3
  };
}

// Dano da rolagem livre: 1) dados + modificadores; 2) multiplicadores no valor final;
// 3) afinidade do alvo. Arredonda só no fim.
function simFreeDamage(s, isCrit, atqPod) {
  const roll = rollDiceFormula(simState.damageDice);
  const attrMod = calcBitsWorldModifier(s.attributes[simState.damageAttrKey] ?? 5);
  const misc = Number(simState.damageBonusMisc) || 0;
  const atqBonus = atqPod ? atqPod.dmg : 0;
  const ecal = simState.isEcalATP ? 3 : 0;
  const ctrl = getElementControlBonus(simState.damageElement); // elementos básicos e superiores da ficha
  const base = roll.total + attrMod + misc + atqBonus + ctrl + ecal;
  const mults = simCollectDamageMults(isCrit, 'ataque');
  const multTotal = mults.reduce((t, m) => t * m.mult, 1);
  const aff = SIM_AFFINITY_MULT[simState.targetAffinity] ?? 1.0;
  const final = aff === -1 ? -Math.round(Math.max(0, base) * multTotal) : Math.round(Math.max(0, base) * multTotal * aff);
  const breakdown = `${roll.total} [${roll.rolls.join('+')}] + ${formatMod(attrMod)} (${simState.damageAttrKey})${misc ? ` ${formatMod(misc)} (Extra)` : ''}${ctrl ? ` + ${ctrl} (Elem)` : ''}${atqBonus ? ` + ${atqBonus} (Atq.Pod)` : ''}${ecal ? ` + ${ecal} (ATP E-Cal)` : ''} = ${+base.toFixed(2)}${mults.map(m => ` ×${m.mult} ${m.label}`).join('')}${aff !== 1 ? ` × ${simState.targetAffinity}` : ''}`;
  return { faces: roll.faces, final, breakdown };
}

function execute3d6Simulation(customLabel = '') {
  const s = playerSheet;
  const fx = effectRollContext(s, 'test', { attrs: [simState.attrKey] });
  const advMode = fx.forceDisadv && simState.advantageMode === 'advantage' ? 'normal'
    : fx.forceDisadv ? 'disadvantage' : simState.advantageMode;
  fx.warnings.forEach(w => showToast(`⚠️ ${w}`, 'warning'));
  const { dice, altInfo } = simRollTestDice(advMode);
  const t = simFreeTest(s, fx, dice);
  const d = simFreeDamage(s, t.isCritSuccess, t.atqPod);

  simState.history.unshift({
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    label: customLabel || `Teste (${simState.attrKey}${t.compObj ? ' + ' + t.compObj.name : ''}${t.mastObj ? ' + ' + t.mastObj.name : ''})`,
    dice,
    dmgFaces: d.faces,
    rawDiceSum: t.raw,
    totalTest: t.total,
    testBreakdown: t.breakdown,
    ...(customLabel ? { mode: 'teste' } : {}),
    isCritSuccess: t.isCritSuccess,
    isCritFail: t.isCritFail,
    altInfo: fx.forceDisadv ? [altInfo, 'Desvantagem por efeito ativo'].filter(Boolean).join(' • ') : altInfo,
    finalDamage: d.final,
    dmgBreakdown: d.breakdown,
    targetAffinity: simState.targetAffinity,
    costs: computeDynamicCosts()
  });
  if (simState.history.length > 15) simState.history.pop();
  if (t.atqPod) consumeAtaquePoderoso();

  saveSimState();
  simAnimatePending = true;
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
  const tick = tickSheetEffects(playerSheet);
  savePlayerSheet();
  saveSimState();
  simAfterChange();
  const fxTxt = tick ? tickSummaryText(tick) : '';
  showToast(`🔄 Rodada ${simState.roundNumber}: +${regen} PA regenerados (Atual: ${playerSheet.vitals.paCur}/${maxPA})${fxTxt ? ` • Efeitos: ${fxTxt}` : ''}`, 'info');
}

// O Simulador virou parte do modo Jogar (screens/jogar-ajustes.js). O nome antigo
// só redesenha a tela em que a rolagem acontece.
function renderDiceSimulatorView() { simRerender(); }

let simAnimatePending = false;
