// =========================================================================
// SISTEMA DE TREINAMENTO, ENERGIA, HUMOR, PREVISÃO & LESÕES
// =========================================================================
const TRAINING_CATEGORIES = {
  arma: {
    id: 'arma',
    label: 'Maestria de Arma',
    icon: '🗡️',
    diceLabel: '1d8 + MOD',
    numDice: 1,
    sides: 8,
    addMod: true,
    intellectual: false,
    badgeCls: 'bg-amber-950 border-amber-500 text-amber-200'
  },
  livro: {
    id: 'livro',
    label: 'Livro / Leitura',
    icon: '📖',
    diceLabel: '2d4 + INT',
    numDice: 2,
    sides: 4,
    addMod: true,
    forceAttr: 'INT',
    intellectual: true,
    badgeCls: 'bg-cyan-950 border-cyan-500 text-cyan-200'
  },
  atributo: {
    id: 'atributo',
    label: 'Atributo',
    icon: '💪',
    diceLabel: '3d6',
    numDice: 3,
    sides: 6,
    addMod: false,
    intellectual: false,
    badgeCls: 'bg-rose-950 border-rose-500 text-rose-200'
  },
  skill: {
    id: 'skill',
    label: 'Skill / Habilidade',
    icon: '✨',
    diceLabel: '1d4 + MOD',
    numDice: 1,
    sides: 4,
    addMod: true,
    intellectual: false,
    badgeCls: 'bg-purple-950 border-purple-500 text-purple-200'
  },
  competencia: {
    id: 'competencia',
    label: 'Competência',
    icon: '🎯',
    diceLabel: '1d4 + MOD',
    numDice: 1,
    sides: 4,
    addMod: true,
    intellectual: false,
    badgeCls: 'bg-emerald-950 border-emerald-500 text-emerald-200'
  },
  vantagem: {
    id: 'vantagem',
    label: 'Vantagem',
    icon: '🌟',
    diceLabel: '1d8 + MOD',
    numDice: 1,
    sides: 8,
    addMod: true,
    intellectual: false,
    badgeCls: 'bg-indigo-950 border-indigo-500 text-indigo-200'
  }
};

const TRAINING_DIFFICULTIES = [
  { name: 'Elementar', dif: 2, expRef: 25 },
  { name: 'Fácil', dif: 6, expRef: 50 },
  { name: 'Normal', dif: 10, expRef: 125 },
  { name: 'Médio', dif: 13, expRef: 300 },
  { name: 'Difícil', dif: 15, expRef: 550 },
  { name: 'Insano', dif: 18, expRef: 800 },
  { name: 'Extremo', dif: 22, expRef: 1200 }
];

const MASTERY_DEFAULT_MAX_EXP = { 0: 75, 1: 350, 2: 700, 3: 2100, 4: 2100 };
// EXP de maestria de arma é ACUMULADA (tabela do livro: Iniciante 75, Amador 350, Intermediário 700,
// Avançado 2.100). Ao subir de nível a EXP continua de onde parou: 350/700 no Amador, não 0/700.
const MASTERY_LEVEL_MIN_EXP = { 0: 0, 1: 75, 2: 350, 3: 700, 4: 2100 };

// Sobe os níveis que a EXP total já alcança, sem descontar nada. Devolve quantos subiu.
function raiseMasteryLevels(m) {
  let maxVal = Number(m.maxExp !== undefined && m.maxExp !== '' ? m.maxExp : (MASTERY_DEFAULT_MAX_EXP[Number(m.level)] || 350));
  let ups = 0;
  while (Number(m.exp) >= maxVal && Number(m.level) < 4 && maxVal > 0) {
    m.level = Number(m.level) + 1;
    maxVal = MASTERY_DEFAULT_MAX_EXP[m.level] || 2100;
    m.maxExp = maxVal;
    ups++;
  }
  return ups;
}

// Fichas antigas guardavam só o "excedente" (0/700 no Amador): sobe para o mínimo do nível (350/700).
function normalizeMasteryExp(m) {
  const min = MASTERY_LEVEL_MIN_EXP[Number(m.level)] || 0;
  if ((Number(m.exp) || 0) < min) m.exp = min;
  return m;
}

// ---- Regras de treino por tipo (grimório: tabelas de Dificuldade / EXP) ----
const TRAIN_RANKS = ['E', 'D', 'C', 'B', 'A'];
const TRAIN_INTELLECTUAL_ATTRS = ['INT', 'MEN', 'CON'];
const TRAIN_FAIL_EXP_RATE = 0.25;
const TRAIN_PAUSE_RECOVERIES_PER_DAY = 2;
// Mentor: profissional = +50% EXP + nível dele (competência/atributo) nos testes; amador = só o nível nos testes
const TRAINING_MENTOR_KINDS = {
  '': { label: 'Sem mentor', expBonus: 0, addLevel: false },
  amador: { label: 'Amador', expBonus: 0, addLevel: true },
  pro: { label: 'Profissional', expBonus: 0.5, addLevel: true }
};
const TRAINING_AIDS = [
  { id: 'equip', icon: '🛠️', label: 'Equipamento adequado', expBonus: 0, testBonus: 1, hint: '+1 nos testes' },
  { id: 'partner', icon: '🤝', label: 'Parceiro de treino', expBonus: 0, testBonus: 1, hint: '+1 nos testes' },
  { id: 'practice', icon: '📜', label: 'Prática de ensinamento', expBonus: 0.25, testBonus: 1, hint: '+25% de EXP e +1 nos testes' }
];
const BOOK_SIZES = [
  { id: 'curto', label: 'Curto', dif: 'Fácil' },
  { id: 'mediano', label: 'Mediano', dif: 'Fácil' },
  { id: 'longo', label: 'Longo', dif: 'Médio' },
  { id: 'extremo', label: 'Extremamente longo', dif: 'Difícil' }
];

function trainDif(name) {
  return TRAINING_DIFFICULTIES.find(d => d.name === name) || TRAINING_DIFFICULTIES[2];
}

function attrTrainingDifName(val) {
  const v = Number(val) || 0;
  if (v <= 4) return 'Fácil';
  if (v <= 8) return 'Normal';
  if (v <= 11) return 'Médio';
  if (v <= 14) return 'Difícil';
  if (v <= 17) return 'Insano';
  return 'Extremo';
}

// Tipos das classes que o personagem possui (física / mágica / mítica / mista), lidos do grimório.
// normClassTitle vem do levelup.js; getClassKinds do charbuild.js (Míticas contam como mistas).
function getSheetClassKinds(sheet) {
  const catalog = getGrimoireCatalog();
  const all = [...(catalog.classes || []), ...(catalog.subclasses || [])];
  const titles = [sheet.info?.mainClass, ...((sheet.progression?.classes) || []).map(c => c.title)].filter(Boolean);
  const kinds = new Set();
  titles.forEach(t => {
    const n = normClassTitle(t);
    const obj = all.find(c => normClassTitle(c.title) === n) || all.find(c => n && normClassTitle(c.title).startsWith(n));
    if (obj) getClassKinds(obj).forEach(k => kinds.add(k));
  });
  return kinds;
}

function isIdealClassForAdvantage(advCategory, sheet) {
  const cat = String(advCategory || '').toLowerCase();
  if (cat.includes('devo')) return true;
  const kinds = getSheetClassKinds(sheet);
  if (cat.includes('luta')) return kinds.has('fisica');
  if (cat.includes('aventura')) return kinds.has('mista');
  if (cat.includes('arcan')) return kinds.has('magica');
  return false;
}

// Atributo do modificador de EXP de um treino
function getTrainingModAttr(target) {
  if (!target) return trainingSession.expModAttrKey || 'FOR';
  if (target.category === 'livro') return target.bookKind === 'tecnico-luta' ? 'MEN' : 'INT';
  if (target.category === 'atributo') return target.attrRef || 'FOR';
  return trainingSession.expModAttrKey || target.attrRef || 'FOR';
}

// Regras de um treino: dificuldade do teste, EXP necessária e se é intelectual.
function getTrainingRules(target) {
  const s = playerSheet;
  const out = { test: trainDif('Normal'), expDif: null, expNeed: null, maxed: false, autoIntellectual: false, why: '' };
  if (!target) return out;
  const lvl = Number(target.level) || 0;
  switch (target.category) {
    case 'arma': {
      const seq = ['Fácil', 'Normal', 'Difícil', 'Insano'];
      out.test = trainDif(seq[Math.min(3, Math.max(0, lvl))]);
      out.expNeed = Number(MASTERY_DEFAULT_MAX_EXP[lvl] || 2100);
      out.maxed = lvl >= 4;
      out.autoIntellectual = false; // maestrias (inclusive Catalisador Mágico) são treino físico
      out.why = `Maestria Nv ${lvl} → ${lvl + 1}`;
      break;
    }
    case 'competencia': {
      out.autoIntellectual = TRAIN_INTELLECTUAL_ATTRS.includes(target.attrRef);
      if (target.isLanguage) {
        out.test = trainDif('Elementar');
        out.expDif = trainDif('Médio');
        out.autoIntellectual = true;
        out.why = 'Idioma: teste Elementar, EXP Médio';
      } else {
        const L = Math.min(3, Math.max(0, lvl));
        out.test = trainDif(['Fácil', 'Normal', 'Difícil', 'Insano'][L]);
        out.expDif = trainDif(['Médio', 'Difícil', 'Insano', 'Extremo'][L]);
        out.maxed = lvl >= 4;
        out.why = `Competência ${lvl} → ${lvl + 1}: teste ${out.test.name}, EXP ${out.expDif.name}`;
      }
      break;
    }
    case 'livro': {
      out.autoIntellectual = true;
      if (target.bookKind === 'tecnico' || target.bookKind === 'tecnico-luta') {
        const r = Math.max(0, TRAIN_RANKS.indexOf(target.rank || 'E'));
        const d = trainDif(['Fácil', 'Normal', 'Médio', 'Difícil', 'Insano'][r]);
        out.test = d;
        out.expDif = d;
        out.why = `Livro Técnico Rank ${TRAIN_RANKS[r]}: ${d.name}${target.bookKind === 'tecnico-luta' ? ' (Técnica de Luta usa MEN)' : ''}`;
      } else {
        const size = BOOK_SIZES.find(b => b.id === target.bookSize) || BOOK_SIZES[0];
        out.test = trainDif('Elementar');
        out.expDif = trainDif(size.dif);
        out.why = `Livro comum ${size.label.toLowerCase()}: teste Elementar, EXP ${size.dif}`;
      }
      break;
    }
    case 'skill': {
      const r = Math.max(0, TRAIN_RANKS.indexOf(target.rank || 'E'));
      out.test = trainDif(['Fácil', 'Normal', 'Médio', 'Difícil', 'Insano'][r]);
      out.expDif = trainDif(['Normal', 'Médio', 'Difícil', 'Insano', 'Extremo'][r]);
      out.autoIntellectual = TRAIN_INTELLECTUAL_ATTRS.includes(target.attrRef);
      out.why = `Habilidade Rank ${TRAIN_RANKS[r]}: teste ${out.test.name}, EXP ${out.expDif.name}`;
      break;
    }
    case 'atributo': {
      if (target.attrRef === 'SOR') {
        out.test = trainDif('Extremo');
        out.maxed = true;
        out.blocked = true;
        out.why = 'Sorte não pode ser treinada';
        break;
      }
      const v = Number(s.attributes?.[target.attrRef]) || 0;
      const d = trainDif(attrTrainingDifName(v));
      out.test = d;
      out.expDif = d;
      out.autoIntellectual = TRAIN_INTELLECTUAL_ATTRS.includes(target.attrRef);
      out.why = `${target.attrRef || 'Atributo'} ${v}: ${d.name}`;
      break;
    }
    case 'vantagem': {
      const ideal = typeof target.idealOverride === 'boolean' ? target.idealOverride : isIdealClassForAdvantage(target.advCategory, s);
      out.test = trainDif(ideal ? 'Normal' : 'Médio');
      out.expDif = trainDif('Difícil');
      out.autoIntellectual = /arcan|devo/i.test(target.advCategory || '');
      out.ideal = ideal;
      out.why = `Vantagem${target.advCategory ? ' de ' + target.advCategory : ''}: teste ${out.test.name}${ideal ? '' : ' (classe não ideal)'}, EXP Difícil`;
      break;
    }
  }
  if (out.expDif && out.expNeed === null) out.expNeed = out.expDif.expRef;
  return out;
}

function isTrainingIntellectual(target) {
  if (!target) return false;
  if (target.intelMode === 'yes') return true;
  if (target.intelMode === 'no') return false;
  return getTrainingRules(target).autoIntellectual;
}

function getTrainingAidTotals() {
  const aids = trainingSession.aids || {};
  let expBonus = 0, testBonus = 0;
  TRAINING_AIDS.forEach(a => { if (aids[a.id]) { expBonus += a.expBonus; testBonus += a.testBonus; } });
  const mk = TRAINING_MENTOR_KINDS[trainingSession.mentorKind || ''] || TRAINING_MENTOR_KINDS[''];
  expBonus += mk.expBonus;
  if (mk.addLevel) testBonus += Number(trainingSession.mentorLevel) || 0;
  return { expBonus, testBonus };
}

function getEffectiveTestDif(target) {
  const ov = Number(trainingSession.difOverride);
  if (trainingSession.difOverride !== '' && trainingSession.difOverride !== undefined && !Number.isNaN(ov)) return ov;
  return getTrainingRules(target).test.dif;
}

function getTrainingExpMult(enInfo) {
  return Math.max(0, enInfo.expMult + getTrainingAidTotals().expBonus);
}

let trainingSession = {
  targetKey: 'mastery:0', // 'mastery:idx' | 'training:idx'
  attrKey: 'FOR',
  expModAttrKey: 'FOR',
  bonusExtra: 0,
  difOverride: '', // '' = automática pela regra do tipo de treino
  aids: {}, // { equip, partner, practice }
  mentorKind: '', // '' | 'amador' | 'pro'
  mentorLevel: 0, // nível de competência/atributo do mentor (somado nos testes)
  totalHours: 4,
  pauseEvery: 0, // 0 = sem pausa automática; N = a cada N horas de treino faz 1 pausa
  manualPauses: {}, // { hourIndex (0-based): true/false }
  // Estado da execução em andamento
  status: 'IDLE', // 'IDLE' | 'PAUSED_FAIL' | 'STOPPED_INJURY' | 'COMPLETED'
  currentStepIndex: 0,
  intellectualHoursDone: 0,
  logs: []
};

function getUnifiedTrainingItems() {
  const s = playerSheet;
  const list = [];

  (s.masteries || []).forEach((m, idx) => {
    const lvl = Number(m.level) || 0;
    const maxExp = Number(m.maxExp !== undefined ? m.maxExp : (MASTERY_DEFAULT_MAX_EXP[lvl] || 350));
    const it = {
      key: `mastery:${idx}`,
      source: 'mastery',
      index: idx,
      name: m.name || `Maestria #${idx + 1}`,
      category: 'arma',
      intelMode: m.trainIntelMode || 'auto',
      level: lvl,
      exp: Number(m.exp) || 0,
      maxExp: Math.max(1, maxExp)
    };
    it.rules = getTrainingRules(it);
    it.intellectual = isTrainingIntellectual(it);
    list.push(it);
  });

  (s.trainings || []).forEach((t, idx) => {
    const cat = TRAINING_CATEGORIES[t.category] ? t.category : 'livro';
    const it = {
      key: `training:${idx}`,
      source: 'training',
      index: idx,
      name: t.name || `Treinamento #${idx + 1}`,
      category: cat,
      intelMode: t.intelMode || 'auto',
      level: Number(t.level) || 0,
      exp: Number(t.exp) || 0,
      attrRef: t.attrRef || '',
      rank: t.rank || 'E',
      bookKind: t.bookKind || 'comum',
      bookSize: t.bookSize || 'curto',
      isLanguage: Boolean(t.isLanguage),
      advCategory: t.advCategory || '',
      idealOverride: typeof t.idealOverride === 'boolean' ? t.idealOverride : undefined,
      maxExpManual: Boolean(t.maxExpManual)
    };
    it.rules = getTrainingRules(it);
    it.maxExp = Math.max(1, (it.maxExpManual || !it.rules.expNeed) ? (Number(t.maxExp) || 125) : it.rules.expNeed);
    it.intellectual = isTrainingIntellectual(it);
    list.push(it);
  });

  return list;
}

function getSelectedTrainingTarget() {
  const items = getUnifiedTrainingItems();
  let found = items.find(it => it.key === trainingSession.targetKey);
  if (!found && items.length > 0) {
    found = items[0];
    trainingSession.targetKey = found.key;
  }
  return found || null;
}

function selectTrainingTarget(key) {
  trainingSession.targetKey = key;
  trainingSession.status = 'IDLE';
  trainingSession.currentStepIndex = 0;
  trainingSession.intellectualHoursDone = 0;
  trainingSession.difOverride = '';
  const target = getSelectedTrainingTarget();
  if (target) {
    if (target.category === 'livro') {
      const k = getTrainingModAttr(target);
      trainingSession.attrKey = k;
      trainingSession.expModAttrKey = k;
    } else if (target.attrRef && playerSheet.attributes[target.attrRef] !== undefined) {
      trainingSession.attrKey = target.attrRef;
      trainingSession.expModAttrKey = target.attrRef;
    }
  }
  renderTrainingView();
}

function addCustomTrainingItem(preset = {}) {
  ensureSheetStructure(playerSheet);
  const cat = TRAINING_CATEGORIES[preset.category] ? preset.category : 'livro';
  const catMeta = TRAINING_CATEGORIES[cat];
  playerSheet.trainings.push({
    name: preset.name || '',
    category: cat,
    intelMode: preset.intelMode || 'auto',
    level: preset.level ?? 0,
    exp: preset.exp ?? 0,
    maxExp: preset.maxExp ?? 125,
    attrRef: preset.attrRef || '',
    rank: preset.rank || 'E',
    bookKind: preset.bookKind || 'comum',
    bookSize: preset.bookSize || 'curto',
    isLanguage: Boolean(preset.isLanguage),
    advCategory: preset.advCategory || ''
  });
  const newIdx = playerSheet.trainings.length - 1;
  trainingSession.targetKey = `training:${newIdx}`;
  trainingSession.status = 'IDLE';
  trainingSession.currentStepIndex = 0;
  savePlayerSheet();
  renderTrainingView();
  showToast(`${catMeta.icon} Treinamento adicionado à lista!`, 'success');
}

function pullFromSheetToTraining(kind, rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) return;
  if (kind === 'attribute') {
    if (rawValue === 'SOR') { showToast('🍀 Sorte não pode ser treinada.', 'warning'); return; }
    addCustomTrainingItem({
      name: `Treino de ${rawValue}`,
      category: 'atributo',
      level: 0,
      exp: 0,
      attrRef: rawValue
    });
  } else if (kind === 'competency') {
    const comp = playerSheet.competencies[Number(rawValue)];
    if (comp) {
      addCustomTrainingItem({
        name: comp.name || 'Competência',
        category: 'competencia',
        level: Math.max(0, Number(comp.level) || 0),
        exp: 0,
        attrRef: comp.attr || 'INT',
        isLanguage: /idioma|l[ií]ngua/i.test(comp.name || '')
      });
    }
  } else if (kind === 'advantage') {
    // Treinar vantagem = aprender uma vantagem NOVA (do grimório)
    const adv = getGrimoireCatalog().advantages[Number(rawValue)];
    if (adv) {
      addCustomTrainingItem({
        name: adv.name || 'Vantagem',
        category: 'vantagem',
        level: 0,
        exp: 0,
        advCategory: adv.category || ''
      });
    }
  } else if (kind === 'skill') {
    const [listKey, idxStr] = String(rawValue).split(':');
    const sk = playerSheet[listKey]?.[Number(idxStr)];
    if (sk) {
      const rk = TRAIN_RANKS.includes(String(sk.rank || '').toUpperCase()) ? String(sk.rank).toUpperCase() : 'E';
      addCustomTrainingItem({
        name: sk.name || 'Habilidade',
        category: 'skill',
        level: 0,
        exp: 0,
        rank: rk,
        attrRef: listKey === 'spells' ? 'INT' : 'FOR'
      });
    }
  }
}

// render=false: só grava (usado enquanto o jogador digita, para a caixa não perder o foco);
// o redesenho acontece no "change" (ao sair da caixa, apertar Enter ou usar as setinhas).
function updateTrainingItemField(source, idx, prop, val, render = true) {
  if (source === 'mastery') {
    if (playerSheet.masteries[idx]) {
      playerSheet.masteries[idx][prop === 'intelMode' ? 'trainIntelMode' : prop] = val;
      savePlayerSheet();
    }
  } else {
    const t = playerSheet.trainings[idx];
    if (t) {
      t[prop] = val;
      if (prop === 'maxExp') t.maxExpManual = true;
      if (prop === 'category') { t.maxExpManual = false; t.intelMode = 'auto'; }
      savePlayerSheet();
    }
  }
  const target = getSelectedTrainingTarget();
  if (target && target.category === 'livro' && target.source === source && target.index === idx) {
    trainingSession.attrKey = trainingSession.expModAttrKey = getTrainingModAttr(target);
  }
  if (render) bwRenderWhenIdle(renderTrainingView);
}

function removeCustomTrainingItem(idx) {
  playerSheet.trainings.splice(idx, 1);
  if (trainingSession.targetKey === `training:${idx}`) {
    trainingSession.targetKey = playerSheet.masteries.length > 0 ? 'mastery:0' : '';
  }
  savePlayerSheet();
  renderTrainingView();
}

function calc3d6SuccessChance(targetDif, totalMod) {
  let successes = 0;
  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      for (let d3 = 1; d3 <= 6; d3++) {
        if (d1 + d2 + d3 + totalMod >= targetDif) successes++;
      }
    }
  }
  return Math.round((successes / 216) * 1000) / 10;
}

function buildTrainingSchedulePlan() {
  const total = Math.max(1, Math.min(24, Number(trainingSession.totalHours) || 1));
  const pauseEvery = Math.max(0, Number(trainingSession.pauseEvery) || 0);
  const steps = [];
  let trainStreak = 0;

  for (let i = 0; i < total; i++) {
    let isPause = false;
    if (trainingSession.manualPauses[i] !== undefined) {
      isPause = Boolean(trainingSession.manualPauses[i]);
    } else if (pauseEvery > 0 && trainStreak >= pauseEvery) {
      isPause = true;
    }

    if (isPause) {
      trainStreak = 0;
      steps.push({ hourNum: i + 1, type: 'pause' });
    } else {
      trainStreak++;
      steps.push({ hourNum: i + 1, type: 'train' });
    }
  }
  return steps;
}

function toggleTrainingHourPause(hourIdx) {
  const plan = buildTrainingSchedulePlan();
  const cur = plan[hourIdx]?.type === 'pause';
  trainingSession.manualPauses[hourIdx] = !cur;
  renderTrainingView();
}

// Livro comum: valor mínimo de 2 EXP por hora
function getExpFloor(target) {
  return (target && target.category === 'livro' && (target.bookKind || 'comum') === 'comum') ? 2 : 0;
}

// EXP de uma falha: 25% do que ganharia (arredondado; 0,5 sobe)
function failExpFrom(successExp) {
  return Math.round(Math.max(0, successExp) * TRAIN_FAIL_EXP_RATE);
}

// Pausa: +1 Energia (máx. 2), e só recupera 2 vezes por dia (zera no Descanso Longo)
function resolvePause(energy, recoveriesUsed) {
  if (energy >= 2) return { energy, used: recoveriesUsed, note: 'Pausa (Energia já ≥ 2; só dormir chega a 3)' };
  if (recoveriesUsed >= TRAIN_PAUSE_RECOVERIES_PER_DAY) return { energy, used: recoveriesUsed, note: `Pausa sem efeito (já recuperou ${TRAIN_PAUSE_RECOVERIES_PER_DAY}x hoje)` };
  return { energy: Math.min(2, energy + 1), used: recoveriesUsed + 1, note: `Pausa (+1 Energia • ${recoveriesUsed + 1}/${TRAIN_PAUSE_RECOVERIES_PER_DAY} hoje)` };
}

// Humor perdido numa falha: intelectual = toda falha; físico = a partir da 2ª falha do dia
function failMoodLoss(intellectual, failsTodayAfter) {
  if (intellectual) return 1;
  return failsTodayAfter >= 2 ? 1 : 0;
}

function getExpDiceStats(target) {
  const cat = TRAINING_CATEGORIES[target?.category] || TRAINING_CATEGORIES.arma;
  const modAttrKey = getTrainingModAttr(target);
  const modVal = cat.addMod ? calcBitsWorldModifier(playerSheet.attributes[modAttrKey] ?? 5) : 0;
  const floor = getExpFloor(target);
  const minRaw = cat.numDice * 1 + modVal;
  const maxRaw = cat.numDice * cat.sides + modVal;
  const avgRaw = cat.numDice * ((1 + cat.sides) / 2) + modVal;
  return {
    cat,
    modAttrKey,
    modVal,
    floor,
    minRaw: Math.max(floor, minRaw),
    maxRaw: Math.max(floor, maxRaw),
    avgRaw: Math.max(floor, avgRaw)
  };
}

function computeTrainingForecast() {
  const target = getSelectedTrainingTarget();
  const plan = buildTrainingSchedulePlan();
  const s = playerSheet;
  let simEnergy = Number(s.vitals.energy ?? 3);
  let simMood = Number(s.vitals.mood ?? 3);
  let simIntellHours = trainingSession.intellectualHoursDone || 0;
  let simPauses = Number(s.vitals.pauseRecoveriesToday) || 0;
  const attrMod = calcBitsWorldModifier(s.attributes[trainingSession.attrKey] ?? 5);
  const bonusExtra = (Number(trainingSession.bonusExtra) || 0) + getTrainingAidTotals().testBonus;
  const difBase = getEffectiveTestDif(target);
  const diceStats = getExpDiceStats(target);
  const intellectual = isTrainingIntellectual(target);

  let totalMinExp = 0;
  let totalAvgExp = 0;
  let totalMaxExp = 0;

  const stages = plan.map((st, idx) => {
    const enBefore = simEnergy;
    const mdBefore = simMood;
    const enInfo = getEnergyStateInfo(enBefore);
    const mdInfo = getMoodStateInfo(mdBefore);

    if (st.type === 'pause') {
      const pz = resolvePause(enBefore, simPauses);
      const enAfter = pz.energy;
      simPauses = pz.used;
      simEnergy = enAfter;
      return {
        idx,
        hourNum: st.hourNum,
        type: 'pause',
        enBefore,
        enAfter,
        mdBefore,
        mdAfter: mdBefore,
        enInfo,
        mdInfo,
        difEff: null,
        totalMod: null,
        chancePct: null,
        minExp: 0,
        avgExp: 0,
        maxExp: 0,
        note: pz.note
      };
    }

    const difEff = difBase + enInfo.difDelta;
    const totalMod = attrMod + bonusExtra + mdInfo.testMod;
    const chancePct = calc3d6SuccessChance(difEff, totalMod);
    const mult = getTrainingExpMult(enInfo);
    const p = chancePct / 100;

    // Mín = falha com dado mínimo (25%); Máx = sucesso com dado máximo; Médio pondera a chance de sucesso
    const succMin = Math.round(diceStats.minRaw * mult);
    const succAvg = diceStats.avgRaw * mult;
    const minExp = failExpFrom(succMin);
    const avgExp = Math.max(0, Math.round(p * succAvg + (1 - p) * succAvg * TRAIN_FAIL_EXP_RATE));
    const maxExp = Math.max(0, Math.round(diceStats.maxRaw * mult));

    totalMinExp += minExp;
    totalAvgExp += avgExp;
    totalMaxExp += maxExp;

    // Evolução prevista em caso de sucesso
    simEnergy = Math.max(-3, enBefore - 1);
    let mdAfter = mdBefore;
    let intellNote = '';
    if (intellectual) {
      simIntellHours += 1;
      if (simIntellHours % 2 === 0) {
        mdAfter = Math.max(-3, mdBefore - 1);
        intellNote = 'Atividade intelectual (2h): -1 Humor';
      }
    }
    simMood = mdAfter;

    return {
      idx,
      hourNum: st.hourNum,
      type: 'train',
      enBefore,
      enAfter: simEnergy,
      mdBefore,
      mdAfter,
      enInfo,
      mdInfo,
      difEff,
      totalMod,
      chancePct,
      minExp,
      avgExp,
      maxExp,
      note: intellNote
    };
  });

  const curExp = target ? target.exp : 0;
  const maxExp = target ? target.maxExp : 1;
  const willLevelAvg = (curExp + totalAvgExp) >= maxExp;
  const willLevelMax = (curExp + totalMaxExp) >= maxExp;
  const willLevelMin = (curExp + totalMinExp) >= maxExp;

  return {
    target,
    diceStats,
    difBase,
    intellectual,
    stages,
    finalEnergy: simEnergy,
    finalMood: simMood,
    totalMinExp,
    totalAvgExp,
    totalMaxExp,
    willLevelMin,
    willLevelAvg,
    willLevelMax
  };
}

function rollCategoryExpGain(target, enInfo) {
  const cat = TRAINING_CATEGORIES[target.category] || TRAINING_CATEGORIES.arma;
  const rolls = [];
  let rawSum = 0;
  for (let i = 0; i < cat.numDice; i++) {
    const r = Math.floor(Math.random() * cat.sides) + 1;
    rolls.push(r);
    rawSum += r;
  }
  const modAttrKey = getTrainingModAttr(target);
  const modVal = cat.addMod ? calcBitsWorldModifier(playerSheet.attributes[modAttrKey] ?? 5) : 0;
  const baseTotal = Math.max(getExpFloor(target), rawSum + modVal);
  const finalExp = Math.max(0, Math.round(baseTotal * getTrainingExpMult(enInfo)));
  return {
    rolls,
    modVal,
    modAttrKey,
    baseTotal,
    finalExp,
    formulaText: `${rolls.join('+')}${cat.addMod ? ` ${formatMod(modVal)} (${modAttrKey})` : ''}`
  };
}

function applyExpToTrainingTarget(target, gainedExp) {
  const logs = [];
  if (target.source === 'mastery') {
    const m = playerSheet.masteries[target.index];
    if (!m) return logs;
    normalizeMasteryExp(m);
    m.exp = (Number(m.exp) || 0) + gainedExp;
    const from = Number(m.level) || 0;
    if (raiseMasteryLevels(m)) logs.push(`🎉 "${m.name}" subiu do Nível ${from} para o ${m.level}! EXP: ${m.exp}/${m.maxExp}.`);
  } else {
    const t = playerSheet.trainings[target.index];
    if (!t) return logs;
    t.exp = (Number(t.exp) || 0) + gainedExp;
    let guard = 0;
    while (guard++ < 10) {
      // A EXP necessária é recalculada a cada etapa (a dificuldade muda com o nível/atributo)
      const cur = getUnifiedTrainingItems().find(x => x.key === `training:${target.index}`);
      const maxVal = Math.max(1, cur ? cur.maxExp : (Number(t.maxExp) || 125));
      if (t.exp < maxVal || (cur && cur.rules.maxed)) break;
      t.exp -= maxVal;
      t.level = (Number(t.level) || 0) + 1;
      if (t.category === 'atributo' && t.attrRef && playerSheet.attributes[t.attrRef] !== undefined) {
        playerSheet.attributes[t.attrRef] = Number(playerSheet.attributes[t.attrRef]) + 1;
        logs.push(`💪 Atributo ${t.attrRef} aumentou para ${playerSheet.attributes[t.attrRef]}! (Excedente: ${t.exp} EXP)`);
      } else if (t.category === 'competencia') {
        const comp = (playerSheet.competencies || []).find(c => (c.name || '').toLowerCase() === (t.name || '').toLowerCase());
        if (comp) comp.level = Math.min(4, Math.max(Number(comp.level) || 0, t.level));
        logs.push(`🎯 Competência "${t.name}" subiu para +${t.level}${comp ? ' (atualizada na ficha)' : ''}! Excedente: ${t.exp} EXP.`);
        if (t.isLanguage) break;
      } else if (t.category === 'vantagem') {
        const owned = (playerSheet.advantages || []).some(a => (a.name || '').toLowerCase() === (t.name || '').toLowerCase());
        if (!owned) {
          const adv = getGrimoireCatalog().advantages.find(a => (a.name || '').toLowerCase() === (t.name || '').toLowerCase());
          playerSheet.advantages.push({ name: t.name, category: adv?.category || t.advCategory || 'Luta', desc: adv?.desc || '' });
        }
        logs.push(`🌟 Vantagem "${t.name}" aprendida${owned ? '' : ' e adicionada à ficha'}!`);
        break;
      } else {
        logs.push(`🎉 "${t.name}" completou o treino (Etapa ${t.level})! Excedente: ${t.exp} EXP.`);
        break;
      }
    }
  }
  return logs;
}

function executeSingleTrainingHour() {
  const target = getSelectedTrainingTarget();
  if (!target) {
    showToast('⚠️ Adicione ou selecione um treinamento/maestria primeiro!', 'warning');
    return 'STOP';
  }
  if (playerSheet.vitals.trainingInjured) {
    trainingSession.status = 'STOPPED_INJURY';
    showToast('🏥 Personagem lesionado! Cure a lesão antes de continuar treinando.', 'error');
    renderTrainingView();
    return 'INJURY';
  }
  if (target.rules && target.rules.maxed) {
    showToast(target.rules.blocked ? `🚫 ${target.rules.why}.` : '🏆 Este treino já está no nível máximo.', 'warning');
    return 'STOP';
  }

  const plan = buildTrainingSchedulePlan();
  if (trainingSession.currentStepIndex >= plan.length) {
    trainingSession.status = 'COMPLETED';
    renderTrainingView();
    return 'DONE';
  }

  const step = plan[trainingSession.currentStepIndex];
  const enBefore = Number(playerSheet.vitals.energy ?? 3);
  const mdBefore = Number(playerSheet.vitals.mood ?? 3);
  const enInfo = getEnergyStateInfo(enBefore);
  const mdInfo = getMoodStateInfo(mdBefore);

  if (step.type === 'pause') {
    const pz = resolvePause(enBefore, Number(playerSheet.vitals.pauseRecoveriesToday) || 0);
    playerSheet.vitals.energy = pz.energy;
    playerSheet.vitals.pauseRecoveriesToday = pz.used;
    trainingSession.logs.unshift({
      hourNum: step.hourNum,
      type: 'pause',
      outcome: 'PAUSE',
      summary: `☕ Hora ${step.hourNum} — Energia ${enBefore} → ${pz.energy} • ${pz.note}`
    });
    trainingSession.currentStepIndex += 1;
    if (trainingSession.currentStepIndex >= plan.length) {
      trainingSession.status = 'COMPLETED';
    }
    savePlayerSheet();
    renderTrainingView();
    return 'OK';
  }

  // Etapa de treino real: rola 3d6 + MOD + Bônus + Humor vs Dificuldade Efetiva
  const dice = [1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
  const rawSum = dice.reduce((a, b) => a + b, 0);
  const attrMod = calcBitsWorldModifier(playerSheet.attributes[trainingSession.attrKey] ?? 5);
  const bonusExtra = (Number(trainingSession.bonusExtra) || 0) + getTrainingAidTotals().testBonus;
  const totalMod = attrMod + bonusExtra + mdInfo.testMod;
  const totalRoll = rawSum + totalMod;
  const difEff = getEffectiveTestDif(target) + enInfo.difDelta;
  const isSuccess = totalRoll >= difEff;
  const intellectual = isTrainingIntellectual(target);

  // Desconto de Humor por atividade intelectual a cada 2h de treino
  let intellMoodLoss = 0;
  if (intellectual) {
    trainingSession.intellectualHoursDone += 1;
    if (trainingSession.intellectualHoursDone % 2 === 0) {
      intellMoodLoss = 1;
    }
  }

  if (isSuccess) {
    const expRes = rollCategoryExpGain(target, enInfo);
    const levelMsgs = applyExpToTrainingTarget(target, expRes.finalExp);

    playerSheet.vitals.energy = Math.max(-3, enBefore - 1);
    playerSheet.vitals.mood = Math.max(-3, mdBefore - intellMoodLoss);
    playerSheet.vitals.trainingInjuryFails = 0; // sucesso quebra sequência de falhas consecutivas

    trainingSession.logs.unshift({
      hourNum: step.hourNum,
      type: 'train',
      outcome: 'SUCCESS',
      dice,
      totalRoll,
      difEff,
      expGained: expRes.finalExp,
      summary: `✅ Hora ${step.hourNum} — SUCESSO (${totalRoll} vs Dif ${difEff}) | +${expRes.finalExp} EXP [${expRes.formulaText}] | Energia ${enBefore}→${playerSheet.vitals.energy}${intellMoodLoss ? ` | Humor ${mdBefore}→${playerSheet.vitals.mood} (2h intelectual)` : ''}`,
      levelMsgs
    });

    trainingSession.currentStepIndex += 1;
    if (trainingSession.currentStepIndex >= plan.length) {
      trainingSession.status = 'COMPLETED';
    } else {
      trainingSession.status = 'IDLE';
    }
    savePlayerSheet();
    renderTrainingView();
    return 'OK';
  } else {
    // Falha: ganha 25% da EXP, perde 1 Energia; Humor: intelectual = toda falha, físico = a partir da 2ª falha do dia
    const expRes = rollCategoryExpGain(target, enInfo);
    const failExp = failExpFrom(expRes.finalExp);
    const levelMsgs = failExp > 0 ? applyExpToTrainingTarget(target, failExp) : [];
    playerSheet.vitals.trainingFailsToday = (Number(playerSheet.vitals.trainingFailsToday) || 0) + 1;
    const moodLoss = failMoodLoss(intellectual, playerSheet.vitals.trainingFailsToday);
    playerSheet.vitals.energy = Math.max(-3, enBefore - 1);
    playerSheet.vitals.mood = Math.max(-3, mdBefore - moodLoss - intellMoodLoss);
    const injuryAdd = enInfo.failInjuryWeight;
    playerSheet.vitals.trainingInjuryFails = (Number(playerSheet.vitals.trainingInjuryFails) || 0) + injuryAdd;

    const gotInjured = playerSheet.vitals.trainingInjuryFails >= 3;
    if (gotInjured) {
      playerSheet.vitals.trainingInjured = true;
      trainingSession.status = 'STOPPED_INJURY';
    } else {
      trainingSession.status = 'PAUSED_FAIL';
    }

    trainingSession.logs.unshift({
      hourNum: step.hourNum,
      type: 'train',
      outcome: gotInjured ? 'INJURY' : 'FAIL',
      dice,
      totalRoll,
      difEff,
      expGained: failExp,
      summary: `${gotInjured ? '🏥 LESÃO' : '❌ FALHA'} na Hora ${step.hourNum} (${totalRoll} vs Dif ${difEff}) | +${failExp} EXP (25% de ${expRes.finalExp}) | Energia ${enBefore}→${playerSheet.vitals.energy} | Humor ${mdBefore}→${playerSheet.vitals.mood}${intellectual ? ' (intelectual)' : ` (falha ${playerSheet.vitals.trainingFailsToday} do dia)`} | Lesão: +${injuryAdd} (${playerSheet.vitals.trainingInjuryFails}/3)`,
      levelMsgs
    });

    trainingSession.currentStepIndex += 1;
    savePlayerSheet();
    renderTrainingView();
    return gotInjured ? 'INJURY' : 'FAIL';
  }
}

function runTrainingSequence(fromContinue = false) {
  if (fromContinue && trainingSession.status === 'PAUSED_FAIL') {
    trainingSession.status = 'IDLE';
  }
  const plan = buildTrainingSchedulePlan();
  if (trainingSession.currentStepIndex >= plan.length) {
    trainingSession.currentStepIndex = 0;
    trainingSession.intellectualHoursDone = 0;
    trainingSession.status = 'IDLE';
  }

  let guard = 0;
  while (trainingSession.currentStepIndex < plan.length && guard < 30) {
    guard++;
    const res = executeSingleTrainingHour();
    if (res === 'FAIL' || res === 'INJURY' || res === 'STOP' || res === 'DONE') {
      break;
    }
  }
}

function resetTrainingSessionProgress() {
  trainingSession.status = 'IDLE';
  trainingSession.currentStepIndex = 0;
  trainingSession.intellectualHoursDone = 0;
  trainingSession.logs = [];
  renderTrainingView();
}

function healTrainingInjury() {
  playerSheet.vitals.trainingInjuryFails = 0;
  playerSheet.vitals.trainingInjured = false;
  if (trainingSession.status === 'STOPPED_INJURY') {
    trainingSession.status = 'IDLE';
  }
  savePlayerSheet();
  renderTrainingView();
  showToast('🩹 Lesão limpa e contador de falhas zerado!', 'success');
}

function resetTrainingMaxExp(idx) {
  const t = playerSheet.trainings[idx];
  if (!t) return;
  t.maxExpManual = false;
  savePlayerSheet();
  renderTrainingView();
}

function toggleTrainingAid(id, on) {
  trainingSession.aids = trainingSession.aids || {};
  trainingSession.aids[id] = Boolean(on);
  renderTrainingView();
}

// Campos específicos de cada tipo de treino + a linha da regra aplicada
function renderTrainingItemFields(it) {
  const src = it.source;
  const i = it.index;
  const upd = (prop, expr) => `updateTrainingItemField('${src}', ${i}, '${prop}', ${expr})`;
  const attrOpts = (sel) => ['FOR','VIT','AGI','DES','INT','MEN','CON','SOR'].map(k => `<option value="${k}" ${sel === k ? 'selected' : ''}>${k}</option>`).join('');
  const rankOpts = (sel) => TRAIN_RANKS.map(r => `<option value="${r}" ${sel === r ? 'selected' : ''}>Rank ${r}</option>`).join('');
  const fields = [];
  const lab = (txt, inner) => `<label class="bw-train-field"><span>${txt}</span>${inner}</label>`;

  if (it.category === 'competencia') {
    fields.push(lab('Nível atual', `<input type="number" min="0" max="4" value="${it.level}" onchange="${upd('level', 'Number(this.value)')}" class="sheet-input w-12 text-center" />`));
    fields.push(lab('Atributo', `<select onchange="${upd('attrRef', 'this.value')}" class="sheet-input">${attrOpts(it.attrRef || 'INT')}</select>`));
    fields.push(`<label class="bw-train-field is-check"><input type="checkbox" ${it.isLanguage ? 'checked' : ''} onchange="${upd('isLanguage', 'this.checked')}" /><span>Idioma</span></label>`);
  } else if (it.category === 'livro') {
    fields.push(lab('Livro', `<select onchange="${upd('bookKind', 'this.value')}" class="sheet-input">
      <option value="comum" ${it.bookKind === 'comum' ? 'selected' : ''}>Comum</option>
      <option value="tecnico" ${it.bookKind === 'tecnico' ? 'selected' : ''}>Técnico</option>
      <option value="tecnico-luta" ${it.bookKind === 'tecnico-luta' ? 'selected' : ''}>Técnico (Técnica de Luta, MEN)</option>
    </select>`));
    if (it.bookKind === 'comum') {
      fields.push(lab('Tamanho', `<select onchange="${upd('bookSize', 'this.value')}" class="sheet-input">${BOOK_SIZES.map(b => `<option value="${b.id}" ${it.bookSize === b.id ? 'selected' : ''}>${b.label}</option>`).join('')}</select>`));
    } else {
      fields.push(lab('Rank', `<select onchange="${upd('rank', 'this.value')}" class="sheet-input">${rankOpts(it.rank)}</select>`));
    }
  } else if (it.category === 'skill') {
    fields.push(lab('Rank', `<select onchange="${upd('rank', 'this.value')}" class="sheet-input">${rankOpts(it.rank)}</select>`));
    fields.push(lab('Atributo', `<select onchange="${upd('attrRef', 'this.value')}" class="sheet-input">${attrOpts(it.attrRef || 'FOR')}</select>`));
  } else if (it.category === 'atributo') {
    fields.push(lab('Atributo', `<select onchange="${upd('attrRef', 'this.value')}" class="sheet-input">${['FOR','VIT','AGI','DES','INT','MEN','CON'].map(k => `<option value="${k}" ${(it.attrRef || 'FOR') === k ? 'selected' : ''}>${k}</option>`).join('')}</select>`));
    fields.push(`<span class="bw-train-field"><span>Valor atual</span><strong class="text-rose-200">${Number(playerSheet.attributes?.[it.attrRef]) || 0}</strong></span>`);
  } else if (it.category === 'vantagem') {
    fields.push(lab('Categoria', `<select onchange="${upd('advCategory', 'this.value')}" class="sheet-input">${['Luta','Aventura','Arcano','Devoção'].map(c => `<option value="${c}" ${it.advCategory === c ? 'selected' : ''}>${c}</option>`).join('')}</select>`));
    const idealSel = typeof it.idealOverride === 'boolean' ? (it.idealOverride ? 'yes' : 'no') : 'auto';
    fields.push(lab('Classe ideal', `<select onchange="${upd('idealOverride', "this.value === 'auto' ? undefined : this.value === 'yes'")}" class="sheet-input">
      <option value="auto" ${idealSel === 'auto' ? 'selected' : ''}>Auto (${isIdealClassForAdvantage(it.advCategory, playerSheet) ? 'sim' : 'não'})</option>
      <option value="yes" ${idealSel === 'yes' ? 'selected' : ''}>Sim</option>
      <option value="no" ${idealSel === 'no' ? 'selected' : ''}>Não</option>
    </select>`));
  }

  const autoIntel = it.rules.autoIntellectual;
  fields.push(lab('Tipo', `<select onchange="${upd('intelMode', 'this.value')}" class="sheet-input" title="Intelectual: perde 1 Humor a cada falha e a cada 2h. Físico: perde Humor só a partir da 2ª falha do dia.">
    <option value="auto" ${it.intelMode === 'auto' ? 'selected' : ''}>Auto (${autoIntel ? 'Intelectual' : 'Físico'})</option>
    <option value="no" ${it.intelMode === 'no' ? 'selected' : ''}>Físico</option>
    <option value="yes" ${it.intelMode === 'yes' ? 'selected' : ''}>Intelectual</option>
  </select>`));

  const r = it.rules;
  return `
    <div class="bw-train-fields">${fields.join('')}</div>
    <div class="bw-train-rule ${r.maxed ? 'is-maxed' : ''}">
      📏 ${esc(r.blocked ? r.why : r.maxed ? 'Nível máximo atingido' : r.why)} • Teste <strong>${esc(r.test.name)} (${r.test.dif})</strong> • Subir: <strong>${it.maxExp} EXP</strong>${it.maxExpManual ? ' (manual)' : ''} • ${it.intellectual ? '🧠 Intelectual' : '💪 Físico'}
    </div>`;
}

function renderTrainingView() {
  document.getElementById('current-section-icon').textContent = '🏋️';
  document.getElementById('current-section-title').textContent = "Centro de Treinamento — Bit's World RPG";
  document.getElementById('current-section-subtitle').textContent = 'Maestrias, livros, atributos, skills, previsão completa, Energia, Humor e risco de lesão';
  document.getElementById('subcategory-tabs').classList.add('hidden');
  document.getElementById('header-actions-bar').classList.add('hidden');

  const s = playerSheet;
  const enVal = Number(s.vitals.energy ?? 3);
  const mdVal = Number(s.vitals.mood ?? 3);
  const enInfo = getEnergyStateInfo(enVal);
  const mdInfo = getMoodStateInfo(mdVal);
  const injFails = Number(s.vitals.trainingInjuryFails) || 0;
  const items = getUnifiedTrainingItems();
  const target = getSelectedTrainingTarget();
  const forecast = computeTrainingForecast();
  const plan = buildTrainingSchedulePlan();

  const contentArea = document.getElementById('content-area');
  contentArea.innerHTML = `
    <div class="space-y-6 pb-10">

      <!-- BARRA DE STATUS DO PERSONAGEM NO TREINO (CONECTADA À FICHA) -->
      <div class="mmo-window-gold p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3 text-xs font-mono">
          <div>
            <span class="text-slate-400 block text-[10px]">PERSONAGEM</span>
            <strong class="text-amber-300 text-sm">${esc(s.info.name || 'Sem Nome')} (Nv ${s.info.level})</strong>
          </div>

          <div class="px-3 py-1.5 rounded ${enInfo.bg} border ${enInfo.border} flex items-center gap-2">
            <div>
              <span class="block text-[9px] text-slate-400">ENERGIA (${esc(enInfo.label)})</span>
              <span class="${enInfo.color} font-bold">${enVal} • ${esc(enInfo.effect)}</span>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" onclick="adjustSheetEnergyMood('energy', -1); renderTrainingView();" class="px-1.5 py-0.5 rounded bg-grimoire-950 border border-slate-700 text-slate-200 cursor-pointer">-1</button>
              <button type="button" onclick="adjustSheetEnergyMood('energy', 1); renderTrainingView();" class="px-1.5 py-0.5 rounded bg-grimoire-950 border border-slate-700 text-slate-200 cursor-pointer">+1</button>
            </div>
          </div>

          <div class="px-3 py-1.5 rounded ${mdInfo.bg} border ${mdInfo.border} flex items-center gap-2">
            <div>
              <span class="block text-[9px] text-slate-400">HUMOR (${esc(mdInfo.label)})</span>
              <span class="${mdInfo.color} font-bold">${mdVal} • ${esc(mdInfo.effect)}</span>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" onclick="adjustSheetEnergyMood('mood', -1); renderTrainingView();" class="px-1.5 py-0.5 rounded bg-grimoire-950 border border-slate-700 text-slate-200 cursor-pointer">-1</button>
              <button type="button" onclick="adjustSheetEnergyMood('mood', 1); renderTrainingView();" class="px-1.5 py-0.5 rounded bg-grimoire-950 border border-slate-700 text-slate-200 cursor-pointer">+1</button>
            </div>
          </div>

          <div class="px-3 py-1.5 rounded ${s.vitals.trainingInjured ? 'bg-rose-950 border-rose-500' : 'bg-grimoire-950 border-slate-700'} border flex items-center gap-2">
            <div>
              <span class="block text-[9px] text-slate-400">RISCO DE LESÃO</span>
              <span class="${s.vitals.trainingInjured ? 'text-rose-300' : 'text-amber-200'} font-bold">
                ${s.vitals.trainingInjured ? '🏥 LESIONADO!' : `${injFails} / 3 falhas`}
              </span>
            </div>
            ${(injFails > 0 || s.vitals.trainingInjured) ? `
              <button type="button" onclick="healTrainingInjury()" class="px-2 py-0.5 rounded mmo-btn text-[10px] text-emerald-300 cursor-pointer">🩹 Limpar</button>
            ` : ''}
          </div>

          <div class="px-3 py-1.5 rounded bg-grimoire-950 border border-slate-700" title="Zera ao dormir (Descanso Longo)">
            <span class="block text-[9px] text-slate-400">HOJE</span>
            <span class="text-slate-200 font-bold">☕ Pausas ${Math.min(TRAIN_PAUSE_RECOVERIES_PER_DAY, Number(s.vitals.pauseRecoveriesToday) || 0)}/${TRAIN_PAUSE_RECOVERIES_PER_DAY} • ❌ Falhas ${Number(s.vitals.trainingFailsToday) || 0}</span>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <button type="button" onclick="applyLongRest(); renderTrainingView();" class="px-3 py-1.5 rounded bg-emerald-900 hover:bg-emerald-800 border border-emerald-400 text-white text-xs font-bold cursor-pointer" title="Dormir / Descanso Longo restaura Energia 3, Humor 3 e limpa lesão">
            🏕️ Dormir (Energia/Humor = 3)
          </button>
          <button type="button" onclick="openCharacterSheetView()" class="px-3 py-1.5 rounded mmo-btn text-amber-300 text-xs font-bold cursor-pointer">
            📜 Ficha
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- COLUNA ESQUERDA: LISTA DE MAESTRIAS & TREINAMENTOS DA FICHA -->
        <div class="lg:col-span-5 space-y-4">
          <div class="mmo-window overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar flex flex-wrap items-center justify-between gap-2">
              <span class="font-display font-bold text-xs sm:text-sm text-cyan-300 uppercase">📚 Maestrias &amp; Treinamentos (${items.length})</span>
              <button type="button" onclick="addCustomTrainingItem({ category: 'livro' })" class="px-2.5 py-1 rounded mmo-btn text-amber-300 text-[11px] font-bold cursor-pointer">
                ＋ Novo Treino / Livro
              </button>
            </div>
            <div class="p-3.5 space-y-3 text-xs">
              <!-- Puxar rápido da Ficha -->
              <div class="p-2.5 rounded bg-grimoire-950 border border-slate-800 space-y-2">
                <div class="text-[10px] font-mono uppercase text-slate-400 font-bold">⚡ Puxar Item da Ficha para Treinar:</div>
                <div class="grid grid-cols-2 gap-1.5">
                  <select onchange="pullFromSheetToTraining('attribute', this.value); this.value='';" class="sheet-input text-[11px] text-rose-200">
                    <option value="">+ Atributo (3d6)</option>
                    ${['FOR','VIT','AGI','DES','INT','MEN','CON'].map(k => `<option value="${k}">${k} (Atual: ${s.attributes[k] ?? 5})</option>`).join('')}
                  </select>
                  <select onchange="pullFromSheetToTraining('competency', this.value); this.value='';" class="sheet-input text-[11px] text-emerald-200">
                    <option value="">+ Competência (1d4+MOD)</option>
                    ${(s.competencies || []).map((c, idx) => `<option value="${idx}">${esc(c.name)} (+${c.level})</option>`).join('')}
                  </select>
                  <select onchange="pullFromSheetToTraining('skill', this.value); this.value='';" class="sheet-input text-[11px] text-purple-200">
                    <option value="">+ Skill / Magia (1d4+MOD)</option>
                    ${[
                      ...(s.techniques || []).map((t, i) => ({ val: `techniques:${i}`, lbl: `Técnica: ${t.name || '#'+(i+1)}` })),
                      ...(s.spells || []).map((sp, i) => ({ val: `spells:${i}`, lbl: `Magia: ${sp.name || '#'+(i+1)}` })),
                      ...(s.classSkills || []).map((cl, i) => ({ val: `classSkills:${i}`, lbl: `Classe: ${cl.name}` })),
                      ...(s.raceSkills || []).map((r, i) => ({ val: `raceSkills:${i}`, lbl: `Raça: ${r.name}` }))
                    ].filter(x => x.lbl).map(x => `<option value="${esc(x.val)}">${esc(x.lbl)}</option>`).join('')}
                  </select>
                  <select onchange="pullFromSheetToTraining('advantage', this.value); this.value='';" class="sheet-input text-[11px] text-indigo-200">
                    <option value="">+ Aprender Vantagem (1d8+MOD)</option>
                    ${getGrimoireCatalog().advantages.map((a, idx) => ({ a, idx }))
                      .filter(({ a }) => !(s.advantages || []).some(x => (x.name || '').toLowerCase() === (a.name || '').toLowerCase()))
                      .map(({ a, idx }) => `<option value="${idx}">${esc(a.name)} (${esc(a.category || '')})</option>`).join('')}
                  </select>
                </div>
              </div>

              ${items.length === 0
                ? `<p class="text-slate-400 italic text-center py-4">Nenhuma maestria ou treinamento cadastrado.</p>`
                : `<div class="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                    ${items.map(it => {
                      const cat = TRAINING_CATEGORIES[it.category] || TRAINING_CATEGORIES.arma;
                      const isSel = target && target.key === it.key;
                      const pct = Math.min(100, Math.round((it.exp / Math.max(1, it.maxExp)) * 100));
                      return `
                        <div class="p-2.5 rounded border-2 ${isSel ? 'bg-cyan-950/35 border-cyan-400' : 'bg-grimoire-950 border-slate-800'} space-y-2">
                          <div class="flex flex-wrap items-center justify-between gap-1.5">
                            <div class="flex items-center gap-1.5 min-w-0 flex-1">
                              <span class="px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold shrink-0 ${cat.badgeCls}">
                                ${cat.icon} ${cat.label}
                              </span>
                              <span class="px-1.5 py-0.5 rounded bg-grimoire-900 border border-slate-700 font-mono text-[10px] text-amber-300 shrink-0">
                                🎲 ${cat.diceLabel}
                              </span>
                            </div>
                            <div class="flex items-center gap-1">
                              <button type="button" onclick="selectTrainingTarget('${escJs(it.key)}')" class="px-2 py-0.5 rounded ${isSel ? 'mmo-btn-gold font-bold' : 'mmo-btn text-cyan-200'} text-[10px] cursor-pointer">
                                ${isSel ? '✓ Treinando' : 'Selecionar'}
                              </button>
                              ${it.source === 'training' ? `<button type="button" onclick="removeCustomTrainingItem(${it.index})" class="px-1.5 py-0.5 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer">✕</button>` : ''}
                            </div>
                          </div>

                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            <input type="text" value="${esc(it.name)}" oninput="updateTrainingItemField('${it.source}', ${it.index}, 'name', this.value, false)" onchange="renderTrainingView()" placeholder="Nome do treino / livro..." class="sheet-input w-full font-semibold text-white text-xs" />
                            ${it.source === 'training' ? `
                              <select onchange="updateTrainingItemField('training', ${it.index}, 'category', this.value)" class="sheet-input w-full text-[11px]">
                                ${Object.values(TRAINING_CATEGORIES).map(c => `<option value="${c.id}" ${it.category === c.id ? 'selected' : ''}>${c.icon} ${c.label} (${c.diceLabel})</option>`).join('')}
                              </select>
                            ` : `<div class="px-2 py-1 rounded bg-grimoire-900 border border-slate-800 text-[11px] font-mono text-amber-300 flex items-center justify-between"><span>Maestria Ficha</span><strong>Nv ${it.level}</strong></div>`}
                          </div>

                          <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                            <div class="flex items-center gap-1">
                              <span class="text-slate-400">EXP:</span>
                              <input type="number" min="0" value="${it.exp}" oninput="updateTrainingItemField('${it.source}', ${it.index}, 'exp', Number(this.value), false)" onchange="bwRenderWhenIdle(renderTrainingView)" class="sheet-input w-16 text-center text-emerald-300 font-bold" />
                              <span class="text-slate-500">/</span>
                              <input type="number" min="1" value="${it.maxExp}" onchange="updateTrainingItemField('${it.source}', ${it.index}, 'maxExp', Number(this.value))" class="sheet-input w-16 text-center text-cyan-300" title="EXP para subir (automática pela regra; editar torna manual)" />
                              ${it.source === 'training' && it.maxExpManual ? `<button type="button" onclick="resetTrainingMaxExp(${it.index})" class="px-1.5 py-0.5 rounded mmo-btn text-[10px] text-amber-200 cursor-pointer" title="Voltar à EXP automática da regra">↺ auto</button>` : ''}
                            </div>
                          </div>
                          ${renderTrainingItemFields(it)}

                          <div class="vital-bar-track">
                            <div class="vital-bar-fill bg-cyan-400" style="width:${pct}%"></div>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>`
              }
            </div>
          </div>
        </div>

        <!-- COLUNA DIREITA: CONFIGURADOR, PREVISÃO & EXECUÇÃO DO TREINO -->
        <div class="lg:col-span-7 space-y-4">
          <div class="mmo-window-gold overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar-gold flex flex-wrap items-center justify-between gap-2">
              <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">⚙️ Configurar Sessão de Treino</span>
              ${target ? `<span class="font-mono text-xs text-cyan-300 font-bold">${TRAINING_CATEGORIES[target.category]?.icon || ''} ${esc(target.name)}</span>` : ''}
            </div>
            <div class="p-4 space-y-3 text-xs">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Dificuldade do Teste</label>
                  <select onchange="trainingSession.difOverride = this.value === '' ? '' : Number(this.value); renderTrainingView();" class="sheet-input w-full font-mono" title="Automática: segue a regra do tipo de treino. Escolha outra só se o Mestre mandar.">
                    <option value="" ${trainingSession.difOverride === '' ? 'selected' : ''}>${target ? `${esc(target.rules.test.name)} ${target.rules.test.dif} • auto` : 'Automática'}</option>
                    ${TRAINING_DIFFICULTIES.map(d => `<option value="${d.dif}" ${trainingSession.difOverride !== '' && Number(trainingSession.difOverride) === d.dif ? 'selected' : ''}>Mestre: ${d.name} (${d.dif})</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-cyan-300 mb-1">Atributo do Teste (3d6)</label>
                  <select onchange="trainingSession.attrKey = this.value; renderTrainingView();" class="sheet-input w-full font-mono">
                    ${['FOR','VIT','AGI','DES','INT','MEN','CON','SOR'].map(k => `<option value="${k}" ${trainingSession.attrKey === k ? 'selected' : ''}>${k} (${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))})</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-purple-300 mb-1">Atributo no EXP</label>
                  <select onchange="trainingSession.expModAttrKey = this.value; renderTrainingView();" class="sheet-input w-full font-mono">
                    ${['FOR','VIT','AGI','DES','INT','MEN','CON','SOR'].map(k => `<option value="${k}" ${trainingSession.expModAttrKey === k ? 'selected' : ''}>${k} (${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))})</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-emerald-300 mb-1">Bônus Extra (Teste)</label>
                  <input type="number" value="${trainingSession.bonusExtra}" oninput="trainingSession.bonusExtra = Number(this.value);" onchange="bwRenderWhenIdle(renderTrainingView)" placeholder="0" class="sheet-input w-full text-center font-mono font-bold" />
                </div>
              </div>

              <div class="bw-train-aids">
                <span class="bw-train-aids-title">Apoio ao treino</span>
                <div class="bw-train-aid bw-train-mentor ${trainingSession.mentorKind ? 'is-on' : ''}">
                  <span>🧙 Mentor</span>
                  <span class="flex items-center gap-1">
                    <select onchange="trainingSession.mentorKind = this.value; renderTrainingView();" class="sheet-input text-[11px]">
                      ${Object.entries(TRAINING_MENTOR_KINDS).map(([k, m]) => `<option value="${k}" ${(trainingSession.mentorKind || '') === k ? 'selected' : ''}>${m.label}</option>`).join('')}
                    </select>
                    ${trainingSession.mentorKind ? `<label class="flex items-center gap-1 text-[10px] text-slate-300" title="Nível de competência/atributo do mentor naquilo que ensina">Nível <input type="number" value="${Number(trainingSession.mentorLevel) || 0}" onchange="trainingSession.mentorLevel = Number(this.value) || 0; bwRenderWhenIdle(renderTrainingView);" class="sheet-input w-12 text-center" /></label>` : ''}
                  </span>
                  <small>${trainingSession.mentorKind === 'pro' ? '+50% de EXP e +nível nos testes' : trainingSession.mentorKind === 'amador' ? '+nível nos testes' : 'Profissional: +50% EXP e nível • Amador: só o nível'}</small>
                </div>
                ${TRAINING_AIDS.map(a => `
                  <label class="bw-train-aid ${trainingSession.aids?.[a.id] ? 'is-on' : ''}">
                    <input type="checkbox" ${trainingSession.aids?.[a.id] ? 'checked' : ''} onchange="toggleTrainingAid('${a.id}', this.checked)" />
                    <span>${a.icon} ${esc(a.label)}</span><small>${esc(a.hint)}</small>
                  </label>`).join('')}
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 items-end">
                <div>
                  <label class="block text-[10px] font-mono uppercase text-slate-300 mb-1">Total de Horas do Plano</label>
                  <input type="number" min="1" max="24" value="${trainingSession.totalHours}" oninput="trainingSession.totalHours = Math.max(1, Math.min(24, Number(this.value)||1)); trainingSession.manualPauses = {};" onchange="bwRenderWhenIdle(renderTrainingView)" class="sheet-input w-full text-center font-mono font-bold" />
                </div>
                <div>
                  <label class="block text-[10px] font-mono uppercase text-slate-300 mb-1">Pausa automática</label>
                  <select onchange="trainingSession.pauseEvery = Number(this.value); trainingSession.manualPauses = {}; renderTrainingView();" class="sheet-input w-full font-mono">
                    <option value="0" ${trainingSession.pauseEvery === 0 ? 'selected' : ''}>Sem pausa automática</option>
                    <option value="1" ${trainingSession.pauseEvery === 1 ? 'selected' : ''}>1h pausa a cada 1h treino</option>
                    <option value="2" ${trainingSession.pauseEvery === 2 ? 'selected' : ''}>1h pausa a cada 2h treino</option>
                    <option value="3" ${trainingSession.pauseEvery === 3 ? 'selected' : ''}>1h pausa a cada 3h treino</option>
                    <option value="4" ${trainingSession.pauseEvery === 4 ? 'selected' : ''}>1h pausa a cada 4h treino</option>
                  </select>
                </div>
                <div class="text-[10px] font-mono text-slate-400">
                  Clique em qualquer hora na previsão abaixo para alternar <strong>Treinar ↔ Pausa</strong>.
                </div>
              </div>

              <!-- Controles de Execução / Alerta de Falha ou Lesão -->
              ${trainingSession.status === 'PAUSED_FAIL' ? `
                <div class="p-3 rounded bg-amber-950/60 border-2 border-amber-400 space-y-2">
                  <div class="font-display font-bold text-xs text-amber-200">
                    ⚠️ Treinamento interrompido por FALHA! (Lesão: ${injFails}/3 • Energia: ${enVal} • Humor: ${mdVal})
                  </div>
                  <p class="text-[11px] text-slate-200">Deseja continuar treinando na próxima hora com os novos modificadores?</p>
                  <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="runTrainingSequence(true)" class="px-3.5 py-1.5 rounded mmo-btn-gold text-xs font-bold cursor-pointer">
                      ▶️ Sim, Continuar Treinando
                    </button>
                    <button type="button" onclick="resetTrainingSessionProgress()" class="px-3 py-1.5 rounded bg-red-950 border border-red-600 text-red-200 text-xs font-bold cursor-pointer">
                      🛑 Parar Treino
                    </button>
                  </div>
                </div>
              ` : trainingSession.status === 'STOPPED_INJURY' ? `
                <div class="p-3 rounded bg-rose-950/70 border-2 border-rose-500 space-y-2">
                  <div class="font-display font-bold text-xs text-rose-200">
                    🏥 LESÃO RECEBIDA! O treinamento foi encerrado automaticamente (3 falhas acumuladas).
                  </div>
                  <button type="button" onclick="healTrainingInjury()" class="px-3 py-1.5 rounded mmo-btn text-emerald-300 text-xs font-bold cursor-pointer">
                    🩹 Limpar Lesão (Após Descanso/Cura)
                  </button>
                </div>
              ` : `
                <div class="flex flex-wrap gap-2 pt-1">
                  <button type="button" onclick="runTrainingSequence(false)" class="flex-1 py-2.5 px-4 rounded mmo-btn-gold font-display font-bold text-xs sm:text-sm tracking-wider cursor-pointer shadow-lg">
                    🏋️ EXECUTAR TREINAMENTO (${plan.length}h)
                  </button>
                  <button type="button" onclick="executeSingleTrainingHour()" class="py-2.5 px-3.5 rounded mmo-btn text-cyan-200 font-bold text-xs cursor-pointer">
                    ⏭️ +1 Hora
                  </button>
                  <button type="button" onclick="resetTrainingSessionProgress()" class="py-2.5 px-3 rounded bg-slate-900 border border-slate-700 text-slate-300 text-xs cursor-pointer">
                    ↺ Reiniciar Plano
                  </button>
                </div>
              `}
            </div>
          </div>

          <!-- PREVISÃO DO TREINAMENTO -->
          <div class="mmo-window overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar flex flex-wrap items-center justify-between gap-2">
              <span class="font-display font-bold text-xs sm:text-sm text-cyan-300 uppercase">🔮 Previsão do Treinamento</span>
              ${target ? `
                <span class="px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                  forecast.willLevelMin ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                  : forecast.willLevelAvg ? 'bg-emerald-950/70 border-emerald-500 text-emerald-200'
                  : forecast.willLevelMax ? 'bg-amber-950 border-amber-500 text-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
                }">
                  ${forecast.willLevelMin ? '✨ Sobe de Nível Garantido'
                    : forecast.willLevelAvg ? '✨ Provável Subir de Nível'
                    : forecast.willLevelMax ? '🎲 Possível Subir (rolagens altas)'
                    : `⏳ Não sobe ainda (faltará ~${Math.max(0, target.maxExp - (target.exp + forecast.totalAvgExp))} EXP)`}
                </span>
              ` : ''}
            </div>
            <div class="p-3.5 space-y-3 text-xs">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-center">
                <div class="p-2 rounded bg-grimoire-950 border border-slate-800">
                  <span class="block text-[9px] text-slate-400">EXP PREVISTO (MÍN–MÁX)</span>
                  <strong class="text-emerald-300">${forecast.totalMinExp} – ${forecast.totalMaxExp}</strong>
                </div>
                <div class="p-2 rounded bg-grimoire-950 border border-slate-800">
                  <span class="block text-[9px] text-slate-400">EXP MÉDIO ESPERADO</span>
                  <strong class="text-cyan-300">~${forecast.totalAvgExp} EXP</strong>
                </div>
                <div class="p-2 rounded bg-grimoire-950 border border-slate-800">
                  <span class="block text-[9px] text-slate-400">ENERGIA FINAL PREV.</span>
                  <strong class="${getEnergyStateInfo(forecast.finalEnergy).color}">${forecast.finalEnergy} (${getEnergyStateInfo(forecast.finalEnergy).label})</strong>
                </div>
                <div class="p-2 rounded bg-grimoire-950 border border-slate-800">
                  <span class="block text-[9px] text-slate-400">HUMOR FINAL PREV.</span>
                  <strong class="${getMoodStateInfo(forecast.finalMood).color}">${forecast.finalMood} (${getMoodStateInfo(forecast.finalMood).label})</strong>
                </div>
              </div>

              <div class="overflow-x-auto">
                <table class="w-full text-[11px] font-mono border-collapse">
                  <thead>
                    <tr class="bg-grimoire-950 text-amber-300 border-b border-grimoire-border">
                      <th class="py-1.5 px-2 text-left">Etapa</th>
                      <th class="py-1.5 px-2 text-center">Energia</th>
                      <th class="py-1.5 px-2 text-center">Humor</th>
                      <th class="py-1.5 px-2 text-center">Dif.</th>
                      <th class="py-1.5 px-2 text-center">MOD</th>
                      <th class="py-1.5 px-2 text-center">Chance</th>
                      <th class="py-1.5 px-2 text-right">EXP Previsto</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/80">
                    ${forecast.stages.map(st => {
                      const isDone = st.idx < trainingSession.currentStepIndex;
                      const isCur = st.idx === trainingSession.currentStepIndex;
                      return `
                        <tr class="${isCur ? 'bg-cyan-950/30' : isDone ? 'opacity-60 bg-grimoire-950/40' : ''}">
                          <td class="py-1.5 px-2">
                            <button type="button" onclick="toggleTrainingHourPause(${st.idx})" class="px-1.5 py-0.5 rounded border ${st.type === 'pause' ? 'bg-emerald-950 border-emerald-500/60 text-emerald-300' : 'bg-grimoire-900 border-slate-700 text-slate-200'} cursor-pointer" title="Clique para alternar Treinar / Pausa">
                              ${isDone ? '✓ ' : ''}H${st.hourNum}: ${st.type === 'pause' ? '☕ Pausa' : '🏋️ Treino'}
                            </button>
                          </td>
                          <td class="py-1.5 px-2 text-center ${st.enInfo.color}">${st.enBefore}→${st.enAfter}</td>
                          <td class="py-1.5 px-2 text-center ${st.mdInfo.color}">${st.mdBefore}→${st.mdAfter}</td>
                          <td class="py-1.5 px-2 text-center text-amber-300">${st.difEff !== null ? st.difEff : '—'}</td>
                          <td class="py-1.5 px-2 text-center text-cyan-300">${st.totalMod !== null ? formatMod(st.totalMod) : '—'}</td>
                          <td class="py-1.5 px-2 text-center font-bold ${st.chancePct === null ? 'text-slate-500' : st.chancePct >= 70 ? 'text-emerald-400' : st.chancePct >= 40 ? 'text-amber-300' : 'text-rose-400'}">
                            ${st.chancePct !== null ? `${st.chancePct}%` : '—'}
                          </td>
                          <td class="py-1.5 px-2 text-right text-emerald-300">
                            ${st.type === 'pause' ? '0 EXP' : `${st.minExp}–${st.maxExp} (~${st.avgExp})`}
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- LOG DO TREINAMENTO EXECUTADO -->
          <div class="mmo-window overflow-hidden">
            <div class="px-4 py-2 mmo-titlebar flex items-center justify-between">
              <span class="font-display font-bold text-xs text-slate-300 uppercase">📜 Registro da Sessão (${trainingSession.logs.length})</span>
              ${trainingSession.logs.length > 0 ? `<button type="button" onclick="trainingSession.logs = []; renderTrainingView();" class="text-[10px] font-mono text-red-400 hover:underline cursor-pointer">Limpar</button>` : ''}
            </div>
            <div class="p-3 space-y-2 max-h-72 overflow-y-auto text-xs font-mono">
              ${trainingSession.logs.length === 0
                ? `<p class="text-slate-500 italic text-center py-3">Nenhuma hora de treinamento executada ainda.</p>`
                : trainingSession.logs.map(l => `
                  <div class="p-2 rounded border ${
                    l.outcome === 'SUCCESS' ? 'bg-emerald-950/30 border-emerald-600/50 text-emerald-200'
                    : l.outcome === 'PAUSE' ? 'bg-cyan-950/30 border-cyan-600/50 text-cyan-200'
                    : l.outcome === 'INJURY' ? 'bg-rose-950/60 border-rose-500 text-rose-200'
                    : 'bg-amber-950/40 border-amber-500/60 text-amber-200'
                  } space-y-1">
                    <div>${esc(l.summary)}</div>
                    ${(l.levelMsgs || []).map(msg => `<div class="text-amber-300 font-bold">${esc(msg)}</div>`).join('')}
                  </div>
                `).join('')
              }
            </div>
          </div>
        </div>
      </div>

      ${renderTrainingGuideHTML()}
    </div>
  `;
  // Botões − / + no lugar das setinhas nativas: a tela é redesenhada a cada mudança e,
  // com o mouse parado sobre a caixa nova, o Chrome/Edge passava a só diminuir.
  bwAddNumberSteppers(contentArea);
}

// =========================================================================
// GUIA DO TREINAMENTO (texto para o jogador, editável no Modo Mestre)
// =========================================================================
const DEFAULT_TRAINING_GUIDE = `# Como funciona o Treinamento
Treinar é como o personagem melhora fora de combate: Maestrias de arma, Competências, Habilidades, Vantagens, Atributos e Livros. Cada treino é dividido em horas, e cada hora é um teste.

## 1. Escolha o que treinar
• Selecione uma Maestria da ficha ou crie um treino (Livro, Atributo, Habilidade, Competência ou Vantagem).
• Cada tipo rola um dado diferente de EXP por hora:
• 🗡️ Maestria de Arma: 1d8 + MOD
• 🎯 Competência: 1d4 + MOD (MOD = atributo da competência)
• ✨ Habilidade: 1d4 + MOD (atributo principal da habilidade)
• 🌟 Vantagem: 1d8 + MOD (serve para aprender vantagens novas)
• 💪 Atributo: 3d6, sem modificadores (ao completar, a Base do atributo sobe +1)
• 📖 Livro: 2d4 + INT (Livro Técnico de Luta pode usar MEN; Livro comum rende no mínimo 2)

## 2. A dificuldade depende do tipo de treino
• Valores: Elementar 2 • Fácil 6 • Normal 10 • Médio 13 • Difícil 15 • Insano 18 • Extremo 22.
• EXP para completar: Elementar 25 • Fácil 50 • Normal 125 • Médio 300 • Difícil 550 • Insano 800 • Extremo 1200.
• **Maestria:** teste Fácil → Normal → Difícil → Insano, conforme o nível. EXP própria: 75 / 350 / 700 / 2100.
• **Competência:** 0→1 teste Fácil, EXP Médio • 1→2 Normal, Difícil • 2→3 Difícil, Insano • 3→4 Insano, Extremo. **Idiomas:** teste Elementar, EXP Médio.
• **Livro comum:** teste Elementar. EXP: curto ou mediano Fácil • longo Médio • extremamente longo Difícil.
• **Livro técnico:** pelo Rank — E Fácil • D Normal • C Médio • B Difícil • A Insano.
• **Habilidade:** Rank E teste Fácil, EXP Normal • D Normal, Médio • C Médio, Difícil • B Difícil, Insano • A Insano, Extremo.
• **Atributo:** pelo valor atual — 1–4 Fácil • 5–8 Normal • 9–11 Médio • 12–14 Difícil • 15–17 Insano • 18+ Extremo.
• **Vantagem:** teste Normal (Médio se a classe não for a ideal), EXP Difícil. Ideal: Luta = classes físicas • Aventura = classes mistas (as Míticas contam como mistas) • Arcano = classes mágicas • Devoção = qualquer classe.
• O aplicativo calcula tudo isso sozinho. O Mestre pode trocar a dificuldade na sessão.

## 3. O teste de cada hora
• Role **3d6 + modificador do atributo + bônus + Humor** contra a dificuldade do treino.
• **Sucesso:** ganha a EXP do dado e gasta **1 de Energia**.
• **Falha:** ganha **25% da EXP** que ganharia, gasta **1 de Energia**, e o treino **para** para você decidir se continua.

## 4. Apoio ao treino
• 🧙 **Mentor profissional:** +50% de EXP e soma o nível de competência/atributo dele nos testes.
• 🧙 **Mentor amador:** soma apenas o nível de competência/atributo dele nos testes.
• 🛠️ **Equipamento adequado:** +1 nos testes.
• 🤝 **Parceiro de treino:** +1 nos testes.
• 📜 **Prática de ensinamento:** +25% de EXP e +1 nos testes.

## 5. Energia (de −3 a 3)
• **3 — Energizado:** +50% de EXP.
• **1 e 2 — Normal:** sem bônus.
• **0 — Cansado:** Dificuldade +2.
• **−1 ou menos — Exausto:** Dificuldade +2, −50% de EXP e cada falha conta **2** para lesão.
• **Pausas de 1h** recuperam +1 de Energia (nunca passam de 2), e só funcionam **2 vezes por dia**. Só dormir (Descanso Longo) volta para 3.

## 6. Humor (de −3 a 3)
• **3 e 2 — Bom Humor:** +3 nos testes.
• **1 e 0 — Normal:** sem bônus.
• **−1 ou menos — Mal Humor:** −3 nos testes.
• **Treino físico:** perde 1 de Humor a partir da **2ª falha do dia**.
• **Treino intelectual:** perde 1 de Humor **a cada falha**, e também 1 a cada 2 horas de estudo.
• Intelectual: livros, idiomas, Vantagens de Arcano e de Devoção, e o que usa INT, MEN ou CON. Físico: o resto (todas as maestrias, inclusive Catalisador Mágico). Dá para trocar no campo "Tipo" de cada treino.
• **Sorte (SOR) não pode ser treinada.**

## 7. Lesão
• **3 falhas seguidas = lesão**, e o treino para na hora.
• Um sucesso zera a sequência de falhas.
• Lesionado, o personagem não treina até ser tratado (combine com o Mestre).

## 8. Antes de começar: a Previsão
• A tela mostra, hora por hora, a chance de sucesso, a EXP esperada e se o treino deve subir de nível.
• Planeje as pausas para não chegar Exausto.
• Energia e Humor voltam para 3 no Descanso Longo.

## 9. EXP de personagem e Maestrias
• Toda EXP que o personagem ganha (em combate, por exemplo) também vira **Pontos de Maestria livres** na ficha.
• Você pode colocar esses pontos em qualquer maestria, além do que ganhar treinando.`;

let trainingGuideEditing = false;

function getTrainingGuideText() {
  return (appData && typeof appData.trainingGuide === 'string' && appData.trainingGuide.trim()) ? appData.trainingGuide : DEFAULT_TRAINING_GUIDE;
}

// Formatação simples: "# título", "## subtítulo", "• item", **negrito**
function formatGuideText(text) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong class="text-amber-200">$1</strong>');
  const out = [];
  let list = [];
  const flush = () => { if (list.length) { out.push(`<ul class="bw-guide-list">${list.join('')}</ul>`); list = []; } };
  String(text).split('\n').forEach(raw => {
    const line = raw.trim();
    if (!line) { flush(); return; }
    if (line.startsWith('## ')) { flush(); out.push(`<h4 class="bw-guide-h2">${inline(line.slice(3))}</h4>`); return; }
    if (line.startsWith('# ')) { flush(); out.push(`<h3 class="bw-guide-h1">${inline(line.slice(2))}</h3>`); return; }
    if (/^[•\-*]\s/.test(line)) { list.push(`<li>${inline(line.replace(/^[•\-*]\s+/, ''))}</li>`); return; }
    flush();
    out.push(`<p>${inline(line)}</p>`);
  });
  flush();
  return out.join('');
}

function renderTrainingGuideHTML() {
  const gm = typeof isGMMode !== 'undefined' && isGMMode;
  const custom = !!(appData && typeof appData.trainingGuide === 'string' && appData.trainingGuide.trim());
  return `
    <div id="training-guide" class="mmo-window-gold overflow-hidden">
      <div class="px-4 py-2.5 mmo-titlebar-gold flex flex-wrap items-center justify-between gap-2">
        <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase tracking-wider">📘 Guia do Treinamento — leia antes de treinar</span>
        ${gm && !trainingGuideEditing ? `<button type="button" onclick="startTrainingGuideEdit()" class="px-2.5 py-1 rounded mmo-btn text-amber-200 text-[11px] font-bold cursor-pointer">✏️ Editar (Mestre)</button>` : ''}
      </div>
      ${gm && trainingGuideEditing ? `
        <div class="p-4 space-y-2">
          <p class="text-[11px] text-slate-400 font-mono">Formatação: "# Título", "## Subtítulo", "• item" e **negrito**. Fica salvo no livro (vai junto no HTML/JSON exportado).</p>
          <textarea id="training-guide-editor" rows="22" class="sheet-input w-full font-mono text-xs leading-relaxed">${esc(getTrainingGuideText())}</textarea>
          <div class="flex flex-wrap gap-2 justify-end">
            ${custom ? `<button type="button" onclick="resetTrainingGuide()" class="px-3 py-1.5 rounded bg-red-950 border border-red-700 text-red-200 text-xs cursor-pointer">↺ Voltar ao texto padrão</button>` : ''}
            <button type="button" onclick="trainingGuideEditing=false; renderTrainingView()" class="px-3 py-1.5 rounded mmo-btn text-slate-200 text-xs cursor-pointer">Cancelar</button>
            <button type="button" onclick="saveTrainingGuide()" class="px-3 py-1.5 rounded mmo-btn-gold font-bold text-xs cursor-pointer">💾 Salvar Guia</button>
          </div>
        </div>
      ` : `<div class="p-4 bw-guide">${formatGuideText(getTrainingGuideText())}</div>`}
    </div>
  `;
}

function startTrainingGuideEdit() {
  if (!isGMMode) return;
  trainingGuideEditing = true;
  renderTrainingView();
  document.getElementById('training-guide')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function saveTrainingGuide() {
  if (!isGMMode) return;
  const val = document.getElementById('training-guide-editor')?.value || '';
  appData.trainingGuide = val.trim() ? val : '';
  saveDataToLocal();
  trainingGuideEditing = false;
  renderTrainingView();
  showToast('📘 Guia do Treinamento salvo!', 'success');
}

function resetTrainingGuide() {
  showConfirmModal({
    title: '↺ Texto padrão',
    message: 'Apagar o seu texto e voltar ao Guia do Treinamento padrão?',
    confirmText: 'Voltar ao padrão',
    onConfirm: () => {
      appData.trainingGuide = '';
      saveDataToLocal();
      trainingGuideEditing = false;
      renderTrainingView();
    }
  });
}
