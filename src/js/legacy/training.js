// =========================================================================
// SISTEMA DE TREINAMENTO, ENERGIA, HUMOR, PREVISÃO & LESÕES (regras e estado)
// O desenho da tela é de screens/treino.js.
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
    intellectual: false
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
    intellectual: true
  },
  atributo: {
    id: 'atributo',
    label: 'Atributo',
    icon: '💪',
    diceLabel: '3d6',
    numDice: 3,
    sides: 6,
    addMod: false,
    intellectual: false
  },
  skill: {
    id: 'skill',
    label: 'Skill / Habilidade',
    icon: '✨',
    diceLabel: '1d4 + MOD',
    numDice: 1,
    sides: 4,
    addMod: true,
    intellectual: false
  },
  competencia: {
    id: 'competencia',
    label: 'Competência',
    icon: '🎯',
    diceLabel: '1d4 + MOD',
    numDice: 1,
    sides: 4,
    addMod: true,
    intellectual: false
  },
  vantagem: {
    id: 'vantagem',
    label: 'Vantagem',
    icon: '🌟',
    diceLabel: '1d8 + MOD',
    numDice: 1,
    sides: 8,
    addMod: true,
    intellectual: false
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

// Previsão de uma hora de pausa ou de treino. "sim" guarda energia, humor, horas
// intelectuais e pausas usadas e é atualizado conforme as horas passam.
function forecastPauseStage(st, idx, sim) {
  const enBefore = sim.energy;
  const mdBefore = sim.mood;
  const pz = resolvePause(enBefore, sim.pauses);
  sim.pauses = pz.used;
  sim.energy = pz.energy;
  return {
    idx, hourNum: st.hourNum, type: 'pause', enBefore, enAfter: pz.energy, mdBefore, mdAfter: mdBefore,
    enInfo: getEnergyStateInfo(enBefore), mdInfo: getMoodStateInfo(mdBefore),
    difEff: null, totalMod: null, chancePct: null, minExp: 0, avgExp: 0, maxExp: 0, note: pz.note
  };
}

function forecastTrainStage(st, idx, sim, ctx) {
  const enBefore = sim.energy;
  const mdBefore = sim.mood;
  const enInfo = getEnergyStateInfo(enBefore);
  const mdInfo = getMoodStateInfo(mdBefore);
  const difEff = ctx.difBase + enInfo.difDelta;
  const totalMod = ctx.attrMod + ctx.bonusExtra + mdInfo.testMod;
  const chancePct = calc3d6SuccessChance(difEff, totalMod);
  const mult = getTrainingExpMult(enInfo);
  const p = chancePct / 100;

  // Mín = falha com dado mínimo (25%); Máx = sucesso com dado máximo; Médio pondera a chance de sucesso
  const succMin = Math.round(ctx.diceStats.minRaw * mult);
  const succAvg = ctx.diceStats.avgRaw * mult;
  const minExp = failExpFrom(succMin);
  const avgExp = Math.max(0, Math.round(p * succAvg + (1 - p) * succAvg * TRAIN_FAIL_EXP_RATE));
  const maxExp = Math.max(0, Math.round(ctx.diceStats.maxRaw * mult));

  // Evolução prevista em caso de sucesso
  sim.energy = Math.max(-3, enBefore - 1);
  let mdAfter = mdBefore;
  let note = '';
  if (ctx.intellectual) {
    sim.intellHours += 1;
    if (sim.intellHours % 2 === 0) {
      mdAfter = Math.max(-3, mdBefore - 1);
      note = 'Atividade intelectual (2h): -1 Humor';
    }
  }
  sim.mood = mdAfter;
  return { idx, hourNum: st.hourNum, type: 'train', enBefore, enAfter: sim.energy, mdBefore, mdAfter, enInfo, mdInfo, difEff, totalMod, chancePct, minExp, avgExp, maxExp, note };
}

function computeTrainingForecast() {
  const target = getSelectedTrainingTarget();
  const plan = buildTrainingSchedulePlan();
  const s = playerSheet;
  const sim = {
    energy: Number(s.vitals.energy ?? 3),
    mood: Number(s.vitals.mood ?? 3),
    intellHours: trainingSession.intellectualHoursDone || 0,
    pauses: Number(s.vitals.pauseRecoveriesToday) || 0
  };
  const ctx = {
    attrMod: calcBitsWorldModifier(s.attributes[trainingSession.attrKey] ?? 5),
    bonusExtra: (Number(trainingSession.bonusExtra) || 0) + getTrainingAidTotals().testBonus,
    difBase: getEffectiveTestDif(target),
    diceStats: getExpDiceStats(target),
    intellectual: isTrainingIntellectual(target)
  };
  const stages = plan.map((st, idx) => (st.type === 'pause' ? forecastPauseStage(st, idx, sim) : forecastTrainStage(st, idx, sim, ctx)));
  const soma = k => stages.reduce((t, x) => t + x[k], 0);
  const totalMinExp = soma('minExp');
  const totalAvgExp = soma('avgExp');
  const totalMaxExp = soma('maxExp');

  const curExp = target ? target.exp : 0;
  const maxExp = target ? target.maxExp : 1;
  return {
    target,
    diceStats: ctx.diceStats,
    difBase: ctx.difBase,
    intellectual: ctx.intellectual,
    stages,
    finalEnergy: sim.energy,
    finalMood: sim.mood,
    totalMinExp,
    totalAvgExp,
    totalMaxExp,
    willLevelMin: (curExp + totalMinExp) >= maxExp,
    willLevelAvg: (curExp + totalAvgExp) >= maxExp,
    willLevelMax: (curExp + totalMaxExp) >= maxExp
  };
}

function rollCategoryExpGain(target, enInfo) {
  const cat = TRAINING_CATEGORIES[target.category] || TRAINING_CATEGORIES.arma;
  const rolls = [];
  let rawSum = 0;
  for (let i = 0; i < cat.numDice; i++) {
    const r = BW.core.sorteio.d(cat.sides);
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

// Uma hora do plano de treino. Partes: trainingHourBlocked (pode treinar?),
// trainingPauseHour (pausa), trainingHourSuccess / trainingHourFail (resultado do 3d6).
function trainingHourBlocked(target) {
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
  return '';
}

function trainingPauseHour(step, plan, enBefore) {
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
  if (trainingSession.currentStepIndex >= plan.length) trainingSession.status = 'COMPLETED';
  return 'OK';
}

// r: { target, step, plan, enBefore, mdBefore, enInfo, dice, totalRoll, difEff, intellectual, intellMoodLoss }
function trainingHourSuccess(r) {
  const expRes = rollCategoryExpGain(r.target, r.enInfo);
  const levelMsgs = applyExpToTrainingTarget(r.target, expRes.finalExp);
  const v = playerSheet.vitals;
  v.energy = Math.max(-3, r.enBefore - 1);
  v.mood = Math.max(-3, r.mdBefore - r.intellMoodLoss);
  v.trainingInjuryFails = 0; // sucesso quebra sequência de falhas consecutivas

  trainingSession.logs.unshift({
    hourNum: r.step.hourNum,
    type: 'train',
    outcome: 'SUCCESS',
    dice: r.dice,
    totalRoll: r.totalRoll,
    difEff: r.difEff,
    expGained: expRes.finalExp,
    summary: `✅ Hora ${r.step.hourNum} — SUCESSO (${r.totalRoll} vs Dif ${r.difEff}) | +${expRes.finalExp} EXP [${expRes.formulaText}] | Energia ${r.enBefore}→${v.energy}${r.intellMoodLoss ? ` | Humor ${r.mdBefore}→${v.mood} (2h intelectual)` : ''}`,
    levelMsgs
  });
  trainingSession.currentStepIndex += 1;
  trainingSession.status = trainingSession.currentStepIndex >= r.plan.length ? 'COMPLETED' : 'IDLE';
  return 'OK';
}

// Falha: ganha 25% da EXP, perde 1 Energia; Humor: intelectual = toda falha, físico = a partir da 2ª falha do dia
function trainingHourFail(r) {
  const expRes = rollCategoryExpGain(r.target, r.enInfo);
  const failExp = failExpFrom(expRes.finalExp);
  const levelMsgs = failExp > 0 ? applyExpToTrainingTarget(r.target, failExp) : [];
  const v = playerSheet.vitals;
  v.trainingFailsToday = (Number(v.trainingFailsToday) || 0) + 1;
  const moodLoss = failMoodLoss(r.intellectual, v.trainingFailsToday);
  v.energy = Math.max(-3, r.enBefore - 1);
  v.mood = Math.max(-3, r.mdBefore - moodLoss - r.intellMoodLoss);
  const injuryAdd = r.enInfo.failInjuryWeight;
  v.trainingInjuryFails = (Number(v.trainingInjuryFails) || 0) + injuryAdd;

  const gotInjured = v.trainingInjuryFails >= 3;
  if (gotInjured) v.trainingInjured = true;
  trainingSession.status = gotInjured ? 'STOPPED_INJURY' : 'PAUSED_FAIL';

  trainingSession.logs.unshift({
    hourNum: r.step.hourNum,
    type: 'train',
    outcome: gotInjured ? 'INJURY' : 'FAIL',
    dice: r.dice,
    totalRoll: r.totalRoll,
    difEff: r.difEff,
    expGained: failExp,
    summary: `${gotInjured ? '🏥 LESÃO' : '❌ FALHA'} na Hora ${r.step.hourNum} (${r.totalRoll} vs Dif ${r.difEff}) | +${failExp} EXP (25% de ${expRes.finalExp}) | Energia ${r.enBefore}→${v.energy} | Humor ${r.mdBefore}→${v.mood}${r.intellectual ? ' (intelectual)' : ` (falha ${v.trainingFailsToday} do dia)`} | Lesão: +${injuryAdd} (${v.trainingInjuryFails}/3)`,
    levelMsgs
  });
  trainingSession.currentStepIndex += 1;
  return gotInjured ? 'INJURY' : 'FAIL';
}

function executeSingleTrainingHour() {
  const target = getSelectedTrainingTarget();
  const bloqueio = trainingHourBlocked(target);
  if (bloqueio) return bloqueio;

  const plan = buildTrainingSchedulePlan();
  if (trainingSession.currentStepIndex >= plan.length) {
    trainingSession.status = 'COMPLETED';
    renderTrainingView();
    return 'DONE';
  }

  const step = plan[trainingSession.currentStepIndex];
  const enBefore = Number(playerSheet.vitals.energy ?? 3);
  const mdBefore = Number(playerSheet.vitals.mood ?? 3);
  const res = trainingHourOutcome(target, step, plan, enBefore, mdBefore);
  savePlayerSheet();
  renderTrainingView();
  return res;
}

// Regra de uma hora já sorteada: pausa, sucesso ou falha. Muda a ficha e a sessão e
// devolve 'OK' | 'FAIL' | 'INJURY'; não grava nem desenha (executeSingleTrainingHour faz).
function trainingHourOutcome(target, step, plan, enBefore, mdBefore) {
  if (step.type === 'pause') return trainingPauseHour(step, plan, enBefore);

  // Etapa de treino real: rola 3d6 + MOD + Bônus + Humor vs Dificuldade Efetiva
  const enInfo = getEnergyStateInfo(enBefore);
  const mdInfo = getMoodStateInfo(mdBefore);
  const dice = BW.core.sorteio.r3d6();
  const attrMod = calcBitsWorldModifier(playerSheet.attributes[trainingSession.attrKey] ?? 5);
  const bonusExtra = (Number(trainingSession.bonusExtra) || 0) + getTrainingAidTotals().testBonus;
  const totalRoll = dice.reduce((a, b) => a + b, 0) + attrMod + bonusExtra + mdInfo.testMod;
  const difEff = getEffectiveTestDif(target) + enInfo.difDelta;
  const intellectual = isTrainingIntellectual(target);

  // Desconto de Humor por atividade intelectual a cada 2h de treino
  let intellMoodLoss = 0;
  if (intellectual) {
    trainingSession.intellectualHoursDone += 1;
    if (trainingSession.intellectualHoursDone % 2 === 0) intellMoodLoss = 1;
  }
  const r = { target, step, plan, enBefore, mdBefore, enInfo, dice, totalRoll, difEff, intellectual, intellMoodLoss };
  return totalRoll >= difEff ? trainingHourSuccess(r) : trainingHourFail(r);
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

// A tela é desenhada por screens/treino.js; este nome continua valendo.
function renderTrainingView() {
  BW.telas.treino.render();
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
