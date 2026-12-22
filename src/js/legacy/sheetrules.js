// =========================================================================
// REGRAS DA FICHA SEM TELA
// Cada função recebe a ficha (s) e o que vem do livro, muda só os dados e devolve o
// resultado. Não grava, não desenha e não avisa: isso fica com quem chama, em
// sheet.js (pullRaceToSheet, adjustSheetVital, applyLongRest…). Assim a mesma regra
// serve à ficha, ao Gerador, aos testes e a telas futuras.
// =========================================================================

// Controle de um elemento → competência "Controle Elemental (X)" com o mesmo nível
function sheetSyncElementCompetency(s, elId) {
  const elMeta = BASE_ELEMENTS_LIST.find(e => e.id === elId);
  if (!elMeta || !s.elements[elId]) return;
  const shortName = elMeta.name.split(' ')[0];
  const targetCompName = `Controle Elemental (${shortName})`;
  const newControlVal = Number(s.elements[elId].control) || 0;

  const compIdx = s.competencies.findIndex(c => (c.name || '').toLowerCase() === targetCompName.toLowerCase());
  if (compIdx !== -1) {
    s.competencies[compIdx].level = newControlVal;
  } else if (newControlVal !== 0) {
    s.competencies.push({ name: targetCompName, attr: 'INT', level: newControlVal });
  }
}

// Acrescenta skills do livro a uma lista da ficha, sem repetir nome
function sheetAddBookSkills(list, skills, defaultType) {
  skills.forEach(sk => {
    if (!list.some(existing => existing.name === sk.name)) {
      list.push({
        name: sk.name, type: sk.type || defaultType, rank: sk.rank || 'E', icon: sk.icon || '', desc: sk.desc || ''
      });
    }
  });
}

// Raça: nome, deslocamento/PP, inatas, afinidades automáticas e barra de ATP
function sheetApplyRace(s, race) {
  s.info.race = race.title;
  s.info.subrace = '';

  // Deslocamento e PP pela regra do livro (base da raça + FOR/AGI; + MEN e Percepção).
  // Morto-Vivo: herda da raça original, que é escolhida depois (fica como está até lá).
  if (!isUndeadRace(race)) {
    const st = computeSecondaryStats(s, { raceObj: race });
    if (st.speed) s.vitals.speed = st.speed;
    if (st.pp !== null) s.vitals.pp = st.pp;
  }

  sheetAddBookSkills(s.raceSkills, (race.skills || []).filter(sk => (sk.type || '').toLowerCase().includes('inata')), 'Habilidade Inata');

  const autoAff = getRaceAutomaticAffinities(race, '', null);
  BASE_ELEMENTS_LIST.forEach(el => {
    const info = autoAff[el.id];
    if (info && (info.step !== 0 || info.control !== 0)) {
      s.elements[el.id].affinity = stepToAffinityLabel(info.step);
      s.elements[el.id].control = (Number(s.elements[el.id].control) || 0) + info.control;
      sheetSyncElementCompetency(s, el.id);
    }
  });
  if (autoAff.fisico && autoAff.fisico.step !== 0) {
    s.elements.fisico = { control: 0, affinity: stepToAffinityLabel(autoAff.fisico.step), visible: true };
  }

  if (race.mechanicalData?.hasATP) {
    if (!s.vitals.extraBars.some(b => b.name.toUpperCase() === 'ATP')) {
      const atpMax = 6 + (Number(s.info.level) || 1) + Math.floor((Number(s.vitals.mpMax) || 0) / 10);
      s.vitals.extraBars.push({ name: 'ATP', cur: atpMax, max: atpMax, color: 'emerald' });
    }
  }
}

// Sub-raça (sr = race.subraces[i]): nome e skills
function sheetApplySubrace(s, sr) {
  s.info.subrace = sr.name.replace(/^Sub-Raça \d+:\s*/i, '');
  sheetAddBookSkills(s.raceSkills, getNormalizedSubraceSkills(sr), 'Sub-Raça');
}

// Classe principal: registro, DEF/ESQ e inatas
function sheetApplyClass(s, cls) {
  s.info.mainClass = cls.title;
  registerMainClassOnSheet(s, cls);
  // DEF/ESQ = base da classe + bônus da raça + mod VIT/AGI (,5 fica; negativo tira)
  const st = computeSheetBaseSecondary(s, cls);
  s.vitals.def = st.def;
  s.vitals.esq = st.esq;
  sheetAddBookSkills(s.classSkills, (cls.skills || []).filter(sk => (sk.type || '').toLowerCase().includes('inata')), 'Inata de Classe');
}

// HP / MP / PA atual somando delta, preso entre 0 e o máximo.
// Devolve o aviso da Porta da Morte, se o HP cruzou o 0 (ou '' se não).
function sheetAdjustVital(s, kind, delta) {
  const v = s.vitals;
  if (kind === 'hp') {
    const hpBefore = Number(v.hpCur) || 0;
    v.hpCur = Math.max(0, Math.min(Number(v.hpMax) || 999, hpBefore + delta));
    return bwDeathAfterHpChange(s, hpBefore, delta) || '';
  }
  if (kind === 'mp') v.mpCur = Math.max(0, Math.min(Number(v.mpMax) || 999, (Number(v.mpCur) || 0) + delta));
  else if (kind === 'pa') v.paCur = Math.max(0, Math.min(Number(v.paMax) || 20, (Number(v.paCur) || 0) + delta));
  return '';
}

// Barra extra (ATP, Fúria…): soma delta preso entre 0 e o máximo. Devolve a barra (ou null).
function sheetAdjustExtraBar(s, idx, delta) {
  const bar = s.vitals.extraBars?.[idx];
  if (!bar) return null;
  bar.cur = Math.max(0, Math.min(Number(bar.max) || 999, (Number(bar.cur) || 0) + delta));
  return bar;
}

// Descanso Curto: recupera pct do HP e do MP máximos (mínimo 1). Devolve os ganhos.
function sheetShortRest(s, pct) {
  const v = s.vitals;
  const hpGain = Math.max(1, Math.round((Number(v.hpMax) || 0) * pct));
  const mpGain = Math.max(1, Math.round((Number(v.mpMax) || 0) * pct));
  v.hpCur = Math.min(Number(v.hpMax) || 0, (Number(v.hpCur) || 0) + hpGain);
  v.mpCur = Math.min(Number(v.mpMax) || 0, (Number(v.mpCur) || 0) + mpGain);
  return { hpGain, mpGain };
}

// Descanso Longo (7h+): HP, MP, PA inicial, Energia, Humor, lesão de treino, barras extras e Porta da Morte
function sheetLongRest(s) {
  const v = s.vitals;
  v.hpCur = Number(v.hpMax) || 0;
  v.mpCur = Number(v.mpMax) || 0;
  v.paCur = Number(v.paInit) || 6;
  v.energy = 3;
  v.mood = 3;
  v.trainingInjuryFails = 0;
  v.trainingInjured = false;
  v.pauseRecoveriesToday = 0; // novo dia: pausas voltam a recuperar Energia
  v.trainingFailsToday = 0;
  bwDeathReset(v);
  (v.extraBars || []).forEach(b => {
    b.cur = Number(b.max) || 0;
  });
}
