// =========================================================================
// PROGRESSÃO: EXP FIXA (100), VALOR DE SUBCLASSE & LEVEL UP AUTOMÁTICO
// =========================================================================
// Regras lidas do próprio Grimório (stats das Classes/Subclasses). Para
// subclasses com regras relativas à aquisição existe a tabela
// BUILTIN_SUBCLASS_RULES; qualquer item pode sobrescrever tudo via
// mechanicalData.progression = { hpDie, mpDie, score, mythic, points, slots }.

const EXP_PER_LEVEL = 100;
const MAX_CHAR_LEVEL = 20;
const BW_ATTR_KEYS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
const RANK_ORDER = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];

const BUILTIN_SUBCLASS_RULES = {
  // "+1 ponto de habilidade imediato e +1 a cada 2 níveis (máx. 3)"
  // "Se veio de linhagem Física ganha +1 Slot de Magia Rank D (e vice-versa)"
  'arcane warrior': {
    points: [
      { rel: 1, kind: 'free', amount: 1, note: 'Ponto imediato' },
      { rel: 3, kind: 'free', amount: 1, note: '+1 a cada 2 níveis (2º de 3)' },
      { rel: 5, kind: 'free', amount: 1, note: '+1 a cada 2 níveis (3º de 3)' }
    ],
    slots: [{ kind: 'lineage', rank: 'D' }]
  },
  // "+1 slot de Técnica ou de Magia de Rank D" / "+1 ponto de skill baseado no slot escolhido,
  //  +1 ponto de magia no segundo nível e +1 ponto de técnica no terceiro nível"
  'avenger': {
    points: [
      { rel: 1, kind: 'chosen', amount: 1, note: 'Ponto do slot escolhido' },
      { rel: 2, kind: 'spell', amount: 1, note: '2º nível da subclasse' },
      { rel: 3, kind: 'tech', amount: 1, note: '3º nível da subclasse' }
    ],
    slots: [{ kind: 'choice', rank: 'D' }],
    prereqChecks: [
      { label: 'INT 9 ou mais', test: s => (Number(s.attributes.INT) || 0) >= 9 },
      { label: 'MEN 9 ou mais', test: s => (Number(s.attributes.MEN) || 0) >= 9 },
      // "HP maior que 35 NO MOMENTO da aquisição": conferido depois da rolagem do nível,
      // já contando o VIT distribuído (HP retroativo) e o dado deste nível.
      { label: 'HP Máximo maior que 35 no momento da aquisição', after: true, test: (s, ctx) => (ctx ? ctx.hpMaxAfter : (Number(s.vitals.hpMax) || 0)) > 35 },
      { label: 'Última classe adquirida não é Mítica', test: s => !isMythicClassObj(getLastAcquiredClassObj(s)) }
    ],
    manualPrereq: 'Possuir uma cicatriz / trauma (combinar com o Mestre)',
    // "o MP máximo aumenta em (2 * MEN[max])" — aplicado depois das rolagens, com o MEN já com os bônus
    mpBonus: { label: 'Avenger: +2 × MEN', calc: attrs => 2 * (Number(attrs.MEN) || 0) }
  },
  // "Caso você ainda não tenha, escolha uma habilidade do guerreiro. Caso já possua, ela sobe 2 Ranks."
  // "+1 slot de Técnica Rank D. +2 pontos de técnica, um ao adquirir e o próximo 2 níveis depois."
  'warrior+': {
    skillsFromClass: 'warrior',
    requireBase: false, // não precisa ter Warrior: basta ter vindo de classe Física (ou ter declarado)
    skillMode: 'chooseOrUpgrade',
    chooseCount: 1,
    upgradeRanks: 2,
    slots: [{ kind: 'tech', rank: 'D' }],
    points: [
      { rel: 1, kind: 'tech', amount: 1, note: 'Ao adquirir' },
      { rel: 3, kind: 'tech', amount: 1, note: '2 níveis depois' }
    ],
    prereqChecks: [
      { label: 'Veio de uma classe Física (ou declarou desde o início: marque a liberação do Mestre)', test: s => getClassTypeLabel(getLastAcquiredClassObj(s)) === 'Física' }
    ],
    extraNote: s => getClassTypeLabel(getLastAcquiredClassObj(s)) === 'Mágica' ? 'Veio de classe Mágica: +1 maestria de categoria de arma (adicione na seção Maestrias).' : ''
  },
  // Paladin: Punição do Inquisidor é inata e sobe +1 Rank a cada nova aquisição (até A);
  // escolha +1 entre Divine Resistance e Evangelize. Slot pela linhagem.
  'paladin': {
    repeatable: true,
    skillMode: 'chooseOrUpgrade',
    chooseCount: 1,
    upgradeRanks: 1,
    innate: ["inquisitor's punishment", 'punicao do inquisidor'],
    innateUpgrade: 1,
    innateMaxRank: 'A',
    points: [
      { rel: 1, kind: 'chosen', amount: 1, note: 'Ponto do slot recebido' },
      { rel: 2, kind: 'spell', amount: 1, note: '2º nível da subclasse' },
      { rel: 3, kind: 'tech', amount: 1, note: '3º nível da subclasse' }
    ],
    slots: [{ kind: 'lineage', rank: 'D' }],
    prereqChecks: [
      { label: 'INT 11 ou mais', test: s => (Number(s.attributes.INT) || 0) >= 11 },
      { label: 'MEN 11 ou mais', test: s => (Number(s.attributes.MEN) || 0) >= 11 },
      {
        label: 'Veio de White Mage ou Warrior, ou esta é a 3ª subclasse',
        test: s => ['white mage', 'warrior', 'warrior+'].includes(normClassTitle(getLastAcquiredClassObj(s)?.title))
          || (s.progression?.classes || []).filter(c => c.kind === 'sub').length >= 2
      }
    ],
    manualPrereq: 'Escolher o código moral de um Deus para seguir'
  }
};

// Habilidades com efeito automático no Level Up
const DIVINE_RESISTANCE_RE = /divine resistance|resist[eê]ncia divina/i;
function sheetHasDivineResistance(sheet) {
  return (sheet.classSkills || []).some(x => DIVINE_RESISTANCE_RE.test(x.name || ''));
}
// HP/MP aceitam meio ponto (.5), nunca outras frações
function roundHalf(x) {
  return Math.round((Number(x) || 0) * 2) / 2;
}

// ---------- utilidades ----------
function normClassTitle(t) {
  return String(t || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function rollDie(sides) {
  const n = Math.max(1, Number(sides) || 1);
  try {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] % n) + 1;
  } catch (e) {
    return Math.floor(Math.random() * n) + 1;
  }
}

function parseDiceParts(str) {
  const parts = [];
  const re = /(\d+)\s*d\s*(\d+)/gi;
  let m;
  while ((m = re.exec(String(str || '')))) parts.push({ n: Number(m[1]), sides: Number(m[2]) });
  return parts;
}

function diceLabel(parts) {
  return (parts || []).map(p => `${p.n}d${p.sides}`).join(' + ') || '—';
}

function statLines(obj) {
  return String(obj?.stats || '').split('\n').map(l => l.trim()).filter(Boolean);
}

function isMythicClassObj(obj) {
  if (!obj) return false;
  const md = obj.mechanicalData?.progression;
  if (md && typeof md.mythic === 'boolean') return md.mythic;
  return /m[ií]tic/i.test(`${obj.badge || ''} ${obj.category || ''}`);
}

function getClassTypeLabel(obj) {
  if (!obj) return '';
  const txt = `${obj.badge || ''} ${obj.category || ''}`;
  if (/m[ií]tic/i.test(txt)) return 'Mítica';
  if (/m[aá]gic/i.test(txt)) return 'Mágica';
  if (/f[ií]sic/i.test(txt)) return 'Física';
  return obj.badge || 'Classe';
}

// Procura em Classes e Subclasses pelo título (aceita "Warrior (Guerreiro)" e "Arcane Warrior (Nv 3)")
function findProgressionClass(title) {
  const key = normClassTitle(title);
  if (!key) return null;
  const catalog = getGrimoireCatalog();
  const pools = [
    ...catalog.classes.map(o => ({ obj: o, kind: 'main' })),
    ...catalog.subclasses.map(o => ({ obj: o, kind: 'sub' }))
  ];
  return pools.find(p => normClassTitle(p.obj.title) === key)
    || pools.find(p => key.startsWith(normClassTitle(p.obj.title) + ' '))
    || null;
}

function getBuiltinSubclassRules(obj) {
  return BUILTIN_SUBCLASS_RULES[normClassTitle(obj?.title)] || null;
}

// ---------- leitura das regras de cada classe ----------
function parseGrowthDice(obj) {
  const md = obj?.mechanicalData?.progression || {};
  let hp = md.hpDie ? parseDiceParts(md.hpDie) : [];
  let mp = md.mpDie ? parseDiceParts(md.mpDie) : [];
  const line = statLines(obj).find(l => /crescimento/i.test(l)) || '';
  const expr = '((?:\\d+d\\d+)(?:\\s*\\+\\s*\\d+d\\d+)*)';
  if (line) {
    if (!hp.length) {
      const m = line.match(new RegExp(expr + '\\s*(?:\\+\\s*VIT\\s*)?(?:de\\s+)?HP\\b', 'i'));
      if (m) hp = parseDiceParts(m[1]);
    }
    if (!mp.length) {
      const m = line.match(new RegExp(expr + '\\s*(?:\\+\\s*MEN\\s*)?(?:de\\s+)?MP\\b', 'i'));
      if (m) mp = parseDiceParts(m[1]);
    }
    if (/HP\s*e\s*MP|ambos/i.test(line)) {
      const first = line.match(new RegExp(expr, 'i'));
      const both = first ? parseDiceParts(first[1]) : [];
      if (!hp.length) hp = both;
      if (!mp.length) mp = both;
    }
  }
  const sub = obj?.subtitle || '';
  if (!hp.length) { const m = sub.match(/HP:\s*(\d+d\d+)/i); if (m) hp = parseDiceParts(m[1]); }
  if (!mp.length) { const m = sub.match(/MP:\s*(\d+d\d+)/i); if (m) mp = parseDiceParts(m[1]); }
  return { hp, mp };
}

// "+1 nos níveis 1, 3, 5" | "Técnica (+1 nv 2, 4) | Magia (nv 2, 4, 7) + 1 ponto livre no nível 1"
function parseMainClassLevelPoints(obj) {
  const md = obj?.mechanicalData?.progression;
  if (md && Array.isArray(md.points)) return md.points.filter(p => p.at);
  const out = [];
  statLines(obj)
    .filter(l => /pontos/i.test(l) && /n[ií]ve(?:l|is)|\bnv\b/i.test(l))
    .forEach(line => {
      line.replace(/^[•\-\s]*/, '').split('|').forEach(seg => {
        seg.split(/\s\+\s(?=\d+\s*pontos?)/i).forEach(clause => {
          const lvM = clause.match(/(?:n[ií]ve(?:l|is)|\bnv\.?)\s*([\d,\se]+)/i);
          if (!lvM) return;
          const levels = (lvM[1].match(/\d+/g) || []).map(Number).filter(n => n >= 1 && n <= MAX_CHAR_LEVEL);
          if (!levels.length) return;
          const kind = /t[ée]cnica/i.test(clause) ? 'tech' : (/magia/i.test(clause) ? 'spell' : 'free');
          const plus = clause.match(/\+\s*(\d+)/);
          const qty = clause.match(/(\d+)\s*pontos?/i);
          const amount = plus ? Number(plus[1]) : (qty ? Number(qty[1]) : 1);
          levels.forEach(at => out.push({ at, kind, amount }));
        });
      });
    });
  return out;
}

// "Técnica (2 Rank E, 1 Rank D) | Magia (1 Rank E)" ou "1 Técnica E, 1 Magia D (+1 Rank D livre)"
function parseMainClassSlots(obj) {
  const md = obj?.mechanicalData?.progression;
  if (md && Array.isArray(md.slots)) return md.slots;
  const line = statLines(obj).find(l => /espa[çc]os|slots/i.test(l)) || '';
  const slots = [];
  line.split('|').forEach(seg => {
    const hasT = /t[ée]cnica/i.test(seg);
    const hasM = /magia/i.test(seg);
    if (hasT === hasM) return;
    const kind = hasT ? 'tech' : 'spell';
    const re = /(\d+)\s*Rank\s*([FEDCBAS])\b/gi;
    let m;
    while ((m = re.exec(seg))) for (let i = 0; i < Number(m[1]); i++) slots.push({ kind, rank: m[2].toUpperCase() });
  });
  if (!slots.length) {
    const re = /(\d+)\s*(T[ée]cnica|Magia)\s*([FEDCBAS])\b/gi;
    let m;
    while ((m = re.exec(line))) {
      const kind = /magia/i.test(m[2]) ? 'spell' : 'tech';
      for (let i = 0; i < Number(m[1]); i++) slots.push({ kind, rank: m[3].toUpperCase() });
    }
    const free = line.match(/\+?\s*(\d+)\s*Rank\s*([FEDCBAS])\s*livre/i);
    if (free) for (let i = 0; i < Number(free[1]); i++) slots.push({ kind: 'any', rank: free[2].toUpperCase() });
  }
  return slots;
}

function getClassScore(obj) {
  if (!obj) return 2;
  const md = obj.mechanicalData?.progression;
  if (md && typeof md.score === 'number') return md.score;
  const st = obj.stats || '';
  const m = st.match(/Valor de Subclasse:\s*(\d+)/i) || st.match(/\bScore(?: de Classe)?:\s*(\d+)/i);
  if (m) return Number(m[1]);
  const txt = `${obj.category || ''} ${obj.badge || ''}`;
  if (/especializa|t[ií]tulo|b[êe]n[çc][ãa]o/i.test(txt)) return 3;
  return 2;
}

function parseSubclassAttrs(obj) {
  const line = statLines(obj).find(l => /atributos?\s*(extras|adicionais)/i.test(l)) || '';
  const fixed = {};
  // "+1 FOR", "+1 MEN, +1 AGI" e também "+1 VIT e MEN" (o mesmo bônus para os dois)
  const A = '(?:FOR|VIT|AGI|DES|INT|MEN|CON|SOR)';
  const re = new RegExp(`([+-]\\s*\\d+)\\s*(${A}(?:\\s*(?:,|e|/)\\s*${A}\\b)*)\\b`, 'gi');
  let m;
  while ((m = re.exec(line))) {
    const v = Number(m[1].replace(/\s+/g, ''));
    (m[2].match(new RegExp(A, 'gi')) || []).forEach(k => {
      k = k.toUpperCase();
      fixed[k] = (fixed[k] || 0) + v;
    });
  }
  const freeM = line.match(/\+?\s*(\d+)\s*pontos?\s*(?:de\s*atributos?\s*)?livres?/i);
  return { fixed, free: freeM ? Number(freeM[1]) : 0 };
}

function getSubclassSkillMode(obj) {
  const b = getBuiltinSubclassRules(obj) || {};
  if (b.skillMode) return { mode: b.skillMode, count: b.chooseCount || 1 };
  const note = obj?.skillChoiceNote || '';
  if (/recebe\s+todas/i.test(note)) return { mode: 'all', count: 99 };
  const m = note.match(/escolh[ae]\s*(\d+)/i);
  if (m) return { mode: 'choose', count: Number(m[1]) };
  return { mode: (obj?.skills || []).length ? 'choose' : 'none', count: 1 };
}

function getSubclassRules(obj) {
  const builtin = getBuiltinSubclassRules(obj) || {};
  const md = obj?.mechanicalData?.progression || {};
  return {
    points: Array.isArray(md.points) ? md.points.filter(p => p.rel) : (builtin.points || []),
    slots: Array.isArray(md.slots) ? md.slots : (builtin.slots || []),
    diceOptional: !!builtin.diceOptional,
    prereqChecks: builtin.prereqChecks || [],
    manualPrereq: builtin.manualPrereq || '',
    skillsFromClass: builtin.skillsFromClass || '',
    requireBase: builtin.requireBase !== false,
    upgradeRanks: builtin.upgradeRanks || 0,
    repeatable: !!builtin.repeatable || /evolu/i.test(obj?.category || ''),
    innate: (builtin.innate || []).map(normClassTitle),
    innateUpgrade: builtin.innateUpgrade || 0,
    innateMaxRank: builtin.innateMaxRank || 'S',
    mpBonus: builtin.mpBonus || null,
    extraNote: builtin.extraNote || null,
    masteryExp: parseSubclassMasteryExp(obj),
    advantage: parseSubclassAdvantage(obj),
    compLine: parseSubclassCompLine(obj)
  };
}

// "Maestria: recebe 200 de EXP para distribuir..." → 200 (vai para os Pontos de Maestria livres)
function parseSubclassMasteryExp(obj) {
  const line = statLines(obj).find(l => /^•?\s*maestria/i.test(l)) || '';
  const m = line.match(/(\d+)\s*(?:de\s*)?EXP/i);
  return m ? Number(m[1]) : 0;
}

// "Vantagens: recebe uma vantagem do devoto adicional" → { category: 'Devoção', count: 1 }
function parseSubclassAdvantage(obj) {
  const line = statLines(obj).find(l => /^•?\s*vantage/i.test(l)) || '';
  if (!line) return null;
  const cats = [['devo', 'Devoção'], ['arcan', 'Arcano'], ['luta', 'Luta'], ['aventura', 'Aventura']];
  const cat = cats.find(([k]) => new RegExp(k, 'i').test(line));
  const nums = { uma: 1, um: 1, duas: 2, dois: 2, tres: 3, 'três': 3 };
  const nm = line.match(/(\d+)\s*vantage/i) || line.match(/\b(uma|um|duas|dois|tr[eê]s)\b/i);
  const count = nm ? (Number(nm[1]) || nums[nm[1].toLowerCase()] || 1) : 1;
  return { category: cat ? cat[1] : '', count, text: line.replace(/^•\s*/, '') };
}

// "Competências (escolha 2): +1 Percepção, +1 Religião..." → { count, text }
function parseSubclassCompLine(obj) {
  const line = statLines(obj).find(l => /compet[eê]ncias?\s*\(\s*escolh/i.test(l)) || '';
  const m = line.match(/escolh[ae]\s*(\d+)\s*\)\s*:?\s*(.*)$/i);
  return m ? { count: Number(m[1]), text: m[2] } : null;
}

function getSubclassCompOptions(obj) {
  const cl = getSubclassRules(obj).compLine;
  if (!cl || typeof parseCompetencyChoiceList !== 'function') return { count: 0, options: [] };
  return { count: cl.count, options: parseCompetencyChoiceList(cl.text, getGrimoireCatalog()) };
}

// Mudança de modificador de VIT/MEN vale também para os níveis já passados:
// (mod novo − mod antigo) × (nível novo − 1). Ex.: Nv 7, VIT +1 → +1,5 = +0,5 × 6 = +3 HP.
function computeRetroVitals(oldAttrs, newAttrs, newLevel) {
  const prev = Math.max(0, (Number(newLevel) || 1) - 1);
  const d = k => calcBitsWorldModifier(Number(newAttrs[k]) || 0) - calcBitsWorldModifier(Number(oldAttrs[k]) || 0);
  return { hp: roundHalf(d('VIT') * prev), mp: roundHalf(d('MEN') * prev), levels: prev };
}

// O que muda nas Habilidades de Classe ao adquirir (lista pura, sem mexer na ficha)
function subclassSkillChanges(sheet, obj, picks) {
  const rules = getSubclassRules(obj);
  const out = [];
  luSkillOptionsFor(sheet, obj).forEach(o => {
    if (!(o.auto || (picks || []).includes(o.i))) return;
    if (o.innate && o.owned && rules.innateUpgrade) {
      out.push({ sk: o.sk, upgrade: rules.innateUpgrade, cap: rules.innateMaxRank, label: `${o.sk.name} (+${rules.innateUpgrade} Rank, máx. ${rules.innateMaxRank})` });
    } else if (o.upgrade) {
      out.push({ sk: o.sk, upgrade: rules.upgradeRanks, cap: 'S', label: `${o.sk.name} (+${rules.upgradeRanks} Rank${rules.upgradeRanks > 1 ? 's' : ''})` });
    } else if (!o.owned) {
      out.push({ sk: o.sk, label: o.sk.name });
    }
  });
  return out;
}

function luSkillOptionsFor(sheet, obj) {
  const rules = getSubclassRules(obj);
  let skills = obj.skills || [];
  if (rules.skillsFromClass) {
    const base = getGrimoireCatalog().classes.find(c => normClassTitle(c.title) === rules.skillsFromClass);
    skills = base ? (base.skills || []) : [];
  }
  const mode = getSubclassSkillMode(obj).mode;
  return skills.map((sk, i) => {
    const owned = (sheet.classSkills || []).some(x => (x.name || '').toLowerCase() === (sk.name || '').toLowerCase());
    const innate = rules.innate.includes(normClassTitle(sk.name));
    const auto = mode === 'all' || innate || /inata/i.test(sk.type || '');
    return { i, sk, owned, auto, innate, upgrade: mode === 'chooseOrUpgrade' && owned && !innate };
  });
}

// ---------- aquisição de subclasse (usada pelo Level Up E pelo Gerador) ----------
// ch = { slotChoice, skillPicks:[i], freeAttr:{K:n}, compPicks:[key], advPicks:[nome], diceSwitch:bool }
// Muda a ficha: classe, slots, habilidades, atributos, competências, vantagem, maestria e dados.
// Devolve o que o chamador ainda precisa somar no HP/MP (retroativo e bônus de MP).
function applySubclassAcquisition(sheet, obj, ch, L) {
  ensureSheetProgression(sheet);
  const p = sheet.progression;
  const rules = getSubclassRules(obj);
  const notes = [];
  const attrsBefore = { ...sheet.attributes };
  const percBefore = getSheetCompLevel(sheet, 'Percepção');
  const slotChoice = ch.slotChoice || '';

  // Slots bônus
  rules.slots.forEach(sl => {
    let kind = sl.kind;
    if (kind === 'choice' || kind === 'lineage') kind = slotChoice;
    if (kind) p.bonusSlots.push({ kind, rank: sl.rank, from: obj.title });
  });

  // Habilidades (antes de registrar a classe: "owned" olha a ficha atual)
  subclassSkillChanges(sheet, obj, ch.skillPicks).forEach(x => {
    if (x.upgrade) {
      const owned = sheet.classSkills.find(c => (c.name || '').toLowerCase() === (x.sk.name || '').toLowerCase());
      if (owned) {
        const idx = Math.max(0, RANK_ORDER.indexOf(String(owned.rank || 'E').toUpperCase()));
        const cap = RANK_ORDER.indexOf(x.cap || 'S');
        owned.rank = RANK_ORDER[Math.min(cap >= 0 ? cap : RANK_ORDER.length - 1, idx + x.upgrade)];
        notes.push(`${owned.name} → Rank ${owned.rank}`);
      }
    } else {
      sheet.classSkills.push({ name: x.sk.name, type: x.sk.type || 'Habilidade de Subclasse', rank: x.sk.rank || 'E', icon: x.sk.icon || '', desc: x.sk.desc || '' });
      notes.push(`${x.sk.name} [${x.sk.rank || 'E'}]`);
    }
  });

  // Atributos fixos + livres
  const pa = parseSubclassAttrs(obj);
  Object.entries(pa.fixed).forEach(([k, v]) => { sheet.attributes[k] = (Number(sheet.attributes[k]) || 0) + v; });
  Object.entries(ch.freeAttr || {}).forEach(([k, v]) => { if (v) sheet.attributes[k] = (Number(sheet.attributes[k]) || 0) + v; });

  // Competências (+1 cada, máx. 4; Controle Elemental vai para o elemento)
  const compOpts = getSubclassCompOptions(obj).options;
  (ch.compPicks || []).forEach(key => {
    const op = compOpts.find(o => o.key === key);
    if (!op) return;
    if (op.elementId) {
      const el = sheet.elements[op.elementId] || (sheet.elements[op.elementId] = { control: 0, affinity: 'Neutro' });
      el.control = (Number(el.control) || 0) + 1;
    } else {
      const ex = sheet.competencies.find(c => wizNorm(c.name) === wizNorm(op.name));
      if (ex) ex.level = Math.min(4, (Number(ex.level) || 0) + 1);
      else sheet.competencies.push({ name: op.name, attr: op.attr || 'INT', level: 1 });
    }
    notes.push(`+1 ${op.name}`);
  });
  if ((ch.compPicks || []).some(k => String(k).startsWith('ctrl:')) && typeof syncElementalControlCompetencies === 'function') syncElementalControlCompetencies(sheet);

  // DEF/ESQ/PP/Deslocamento acompanham os atributos e a Percepção novos
  const sec = applySecondaryStatsDelta(sheet, attrsBefore, percBefore);
  const secTxt = [['DEF', sec.def], ['ESQ', sec.esq], ['PP', sec.pp], ['Desl.', sec.speed]].filter(([, d]) => d).map(([l, d]) => `${l} ${d > 0 ? '+' : ''}${String(d).replace('.', ',')}${l === 'Desl.' ? 'm' : ''}`);
  if (secTxt.length) notes.push(secTxt.join(', '));

  // Vantagem extra (ex.: Paladin → Devoção)
  (ch.advPicks || []).filter(Boolean).forEach(name => {
    const adv = getGrimoireCatalog().advantages.find(a => a.name === name);
    if (adv && !sheet.advantages.some(a => a.name === adv.name)) {
      sheet.advantages.push({ name: adv.name, category: adv.category, desc: adv.desc });
      notes.push(`Vantagem ${adv.name}`);
    }
  });

  // EXP de maestria → Pontos de Maestria livres
  if (rules.masteryExp) {
    p.masteryPoints = (Number(p.masteryPoints) || 0) + rules.masteryExp;
    notes.push(`+${rules.masteryExp} EXP de Maestria`);
  }

  const extra = rules.extraNote ? rules.extraNote(sheet) : ''; // antes de registrar (olha a classe anterior)
  // Dados de crescimento: a troca fica até a próxima subclasse
  if (ch.diceSwitch) p.diceSource = obj.title;

  p.classes.push({ title: obj.title, kind: 'sub', level: L, slotChoice });
  sheet.info.subclasses = (sheet.info.subclasses ? sheet.info.subclasses + ', ' : '') + `${obj.title} (Nv ${L})`;
  p.subclassValue = isMythicClassObj(obj) ? -1 : 0;
  p.subclassNeed = getClassScore(obj);
  p.valueEstimated = false;

  const retro = computeRetroVitals(attrsBefore, sheet.attributes, L);
  const mpBonus = rules.mpBonus ? roundHalf(rules.mpBonus.calc(sheet.attributes)) : 0;
  if (extra) notes.push(extra);
  return { attrsBefore, retro, mpBonus, mpBonusLabel: rules.mpBonus?.label || '', notes };
}

// ---------- estrutura de progressão na ficha ----------
function getAcquiredClassObjs(sheet) {
  return (sheet.progression?.classes || []).map(c => ({ entry: c, found: findProgressionClass(c.title) }));
}

function getLastAcquiredClassObj(sheet) {
  const list = sheet.progression?.classes || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const f = findProgressionClass(list[i].title);
    if (f) return f.obj;
  }
  return findProgressionClass(sheet.info.mainClass)?.obj || null;
}

function ensureSheetProgression(sheet) {
  if (!sheet || !sheet.info) return sheet;
  if (!sheet.progression || typeof sheet.progression !== 'object') sheet.progression = {};
  const p = sheet.progression;
  if (!p.points || typeof p.points !== 'object') p.points = { tech: 0, spell: 0, free: 0 };
  ['tech', 'spell', 'free'].forEach(k => { p.points[k] = Number(p.points[k]) || 0; });
  if (!p.manualSlots || typeof p.manualSlots !== 'object') p.manualSlots = { tech: 0, spell: 0 };
  if (!Array.isArray(p.bonusSlots)) p.bonusSlots = [];
  if (!Array.isArray(p.log)) p.log = [];
  if (typeof p.masteryPoints !== 'number') p.masteryPoints = 0;
  delete p.subclassTrainExp;

  const canReadCatalog = typeof getGrimoireCatalog === 'function' && typeof appData !== 'undefined' && appData && Array.isArray(appData.sections);
  if (!Array.isArray(p.classes)) {
    p.classes = [];
    if (sheet.info.mainClass) p.classes.push({ title: sheet.info.mainClass, kind: 'main', level: 1 });
    String(sheet.info.subclasses || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).forEach(t => {
      const lv = t.match(/n[ií]?v\.?\s*(\d+)/i);
      p.classes.push({ title: t.replace(/\(.*?\)/g, '').trim(), kind: 'sub', level: lv ? Number(lv[1]) : null });
    });
  }
  if (typeof p.subclassValue !== 'number' || typeof p.subclassNeed !== 'number') {
    if (!canReadCatalog) return sheet;
    const lvl = Math.max(1, Number(sheet.info.level) || 1);
    const subs = p.classes.filter(c => c.kind === 'sub');
    const last = getLastAcquiredClassObj(sheet);
    const lastEntry = p.classes[p.classes.length - 1];
    const since = lastEntry && lastEntry.level ? lvl - lastEntry.level : (subs.length ? 0 : lvl - 1);
    p.subclassValue = since + (isMythicClassObj(last) ? -1 : 0);
    p.subclassNeed = getClassScore(last);
    p.valueEstimated = subs.some(c => !c.level);
  }
  return sheet;
}

function registerMainClassOnSheet(sheet, clsObj) {
  ensureSheetProgression(sheet);
  const p = sheet.progression;
  const main = p.classes.find(c => c.kind === 'main');
  if (main) { main.title = clsObj.title; main.level = main.level || 1; }
  else p.classes.unshift({ title: clsObj.title, kind: 'main', level: 1 });
  if (!p.classes.some(c => c.kind === 'sub')) {
    const lvl = Math.max(1, Number(sheet.info.level) || 1);
    p.subclassValue = (lvl - 1) + (isMythicClassObj(clsObj) ? -1 : 0);
    p.subclassNeed = getClassScore(clsObj);
    p.valueEstimated = false;
  }
}

// Anotação manual (picker da ficha): não mexe no Valor de Subclasse
function registerSubclassNoteOnSheet(sheet, title) {
  ensureSheetProgression(sheet);
  if (!sheet.progression.classes.some(c => normClassTitle(c.title) === normClassTitle(title))) {
    sheet.progression.classes.push({ title, kind: 'sub', level: Number(sheet.info.level) || 1, manual: true });
  }
}

// ---------- cálculos de ganhos e slots ----------
function resolvePointKind(kind, entry) {
  if (kind === 'chosen') return entry?.slotChoice || 'free';
  return kind;
}

function computeLevelGains(sheet, targetLevel, pending) {
  const gains = [];
  const mainFound = findProgressionClass(sheet.info.mainClass);
  if (mainFound) {
    parseMainClassLevelPoints(mainFound.obj)
      .filter(pt => pt.at === targetLevel)
      .forEach(pt => gains.push({ source: mainFound.obj.title, kind: pt.kind, amount: pt.amount, note: `Nível ${targetLevel} da classe` }));
  }
  (sheet.progression?.classes || []).filter(c => c.kind === 'sub' && c.level).forEach(c => {
    const f = findProgressionClass(c.title);
    if (!f) return;
    getSubclassRules(f.obj).points
      .filter(pt => pt.rel > 1 && c.level + pt.rel - 1 === targetLevel)
      .forEach(pt => gains.push({ source: f.obj.title, kind: resolvePointKind(pt.kind, c), amount: pt.amount, note: pt.note || '' }));
  });
  if (pending && pending.obj) {
    getSubclassRules(pending.obj).points
      .filter(pt => pt.rel === 1)
      .forEach(pt => gains.push({ source: pending.obj.title, kind: resolvePointKind(pt.kind, pending), amount: pt.amount, note: pt.note || 'Ao adquirir' }));
  }
  return gains;
}

function computeExpectedSlots(sheet, extraBonus) {
  const res = { tech: [], spell: [], any: [] };
  const mainFound = findProgressionClass(sheet.info.mainClass);
  if (mainFound) parseMainClassSlots(mainFound.obj).forEach(sl => res[sl.kind]?.push({ rank: sl.rank, from: 'Classe' }));
  calcRecommendedSlots(sheet.attributes.DES).forEach(r => res.tech.push({ rank: r, from: 'DES' }));
  calcRecommendedSlots(sheet.attributes.CON).forEach(r => res.spell.push({ rank: r, from: 'CON' }));
  const p = sheet.progression || {};
  [...(p.bonusSlots || []), ...(extraBonus || [])].forEach(b => res[b.kind]?.push({ rank: b.rank, from: b.from || 'Subclasse' }));
  for (let i = 0; i < (Number(p.manualSlots?.tech) || 0); i++) res.tech.push({ rank: '?', from: 'Manual' });
  for (let i = 0; i < (Number(p.manualSlots?.spell) || 0); i++) res.spell.push({ rank: '?', from: 'Manual' });
  return res;
}

function countFilledSlots(list) {
  return (list || []).filter(x => String(x?.name || '').trim()).length;
}

function slotSummaryText(expected, list, extraAny) {
  const total = expected.length + (extraAny || 0);
  const filled = countFilledSlots(list);
  const free = total - filled;
  return { total, filled, free };
}

function paFormulas(a) {
  const n = k => Number(a[k]) || 0;
  const paMax = Math.min(20, Math.max(8, 8 + Math.floor(n('VIT') / 3) + Math.floor(n('MEN') / 5)));
  return {
    paMax,
    paInit: Math.min(paMax, Math.max(6, Math.floor((n('DES') + n('CON')) / 2))), // nunca passa do Máximo

    paRegen: Math.max(4, Math.floor((n('AGI') + n('INT')) / 3))
  };
}

// =========================================================================
// PAINEL DE PROGRESSÃO NA FICHA
// =========================================================================
function renderProgressionPanel(s) {
  ensureSheetProgression(s);
  const p = s.progression;
  const lvl = Math.min(MAX_CHAR_LEVEL, Math.max(1, Number(s.info.level) || 1));
  const exp = Number(s.info.exp) || 0;
  const pct = Math.max(0, Math.min(100, Math.round((exp / EXP_PER_LEVEL) * 100)));
  const ready = exp >= EXP_PER_LEVEL && lvl < MAX_CHAR_LEVEL;
  const value = Number(p.subclassValue) || 0;
  const need = Number(p.subclassNeed) || 2;
  const subReady = value >= need;
  const nextReady = value + 1 >= need;
  const missing = Math.max(0, need - value);
  const mainFound = findProgressionClass(s.info.mainClass);
  const mythicMain = mainFound && isMythicClassObj(mainFound.obj);

  const chips = (p.classes || []).map(c => {
    const f = findProgressionClass(c.title);
    const mythic = f && isMythicClassObj(f.obj);
    return `<span class="bw-prog-chip ${c.kind === 'main' ? 'is-main' : ''} ${mythic ? 'is-mythic' : ''}" title="${esc(f ? getClassTypeLabel(f.obj) : 'Fora do grimório')}">
      ${f ? renderIconHTML(f.obj.icon, c.kind === 'main' ? '⚔️' : '⚜️', 16) : '❔'} ${esc(c.title)}
      <em>${c.level ? `Nv ${c.level}` : 'Nv ?'}${mythic ? ' • Mítica' : ''}</em>
    </span>`;
  }).join('') || '<span class="text-[11px] text-slate-400 italic">Escolha a classe principal na Identidade.</span>';

  const subStatus = subReady
    ? `<span class="bw-prog-status is-ok">⚜️ Pode adquirir subclasse no próximo Level Up</span>`
    : (nextReady
      ? `<span class="bw-prog-status is-ok">⚜️ Subclasse liberada ao subir para o Nv ${lvl + 1}</span>`
      : `<span class="bw-prog-status">⏳ Faltam ${missing} nível(is) para nova subclasse</span>`);

  const logHtml = (p.log || []).slice().reverse().slice(0, 8).map(e => `
    <li><strong>Nv ${e.to}</strong> — ❤️ +${e.hp?.total ?? 0} HP (${esc(e.hp?.label || '')}) • 💧 +${e.mp?.total ?? 0} MP (${esc(e.mp?.label || '')})
      ${(e.points || []).length ? ` • ${(e.points || []).map(g => `+${g.amount} ${pointKindLabel(g.kind)}`).join(', ')}` : ''}
      ${e.subclass ? ` • ⚜️ ${esc(e.subclass)}` : ''}
      <span class="text-slate-500">${esc(e.date || '')}</span></li>`).join('');

  return `
    <div id="sheet-sec-progress" class="bw-prog-panel no-print-break">
      <div class="bw-prog-head">
        <div class="bw-prog-level" title="Nível atual">
          <small>NÍVEL</small>
          <strong>${lvl}</strong>
          <small>de ${MAX_CHAR_LEVEL}</small>
        </div>
        <div class="bw-prog-exp">
          <div class="flex items-center justify-between gap-2 text-[11px] font-mono">
            <span class="text-amber-300 font-bold">✨ EXPERIÊNCIA</span>
            <span class="text-slate-300">Todo nível exige <strong class="text-amber-200">${EXP_PER_LEVEL} EXP</strong></span>
          </div>
          <div class="bw-prog-bar ${ready ? 'is-ready' : ''}"><div style="width:${pct}%"></div><span>${exp} / ${EXP_PER_LEVEL}</span></div>
          <div class="flex flex-wrap items-center gap-1.5 no-print">
            <input type="number" value="${exp}" onchange="updateSheetExp(this.value)" class="sheet-input w-20 text-center font-mono font-bold text-amber-200" title="EXP atual" />
            ${[5, 10, 25, 50].map(v => `<button type="button" onclick="addSheetExp(${v})" class="px-2 py-1 rounded mmo-btn text-amber-200 text-[10px] font-mono cursor-pointer">+${v}</button>`).join('')}
            <button type="button" onclick="addSheetExp(-5)" class="px-2 py-1 rounded mmo-btn text-rose-200 text-[10px] font-mono cursor-pointer">-5</button>
            <span class="text-[10px] text-slate-500 font-mono">EXP ganha também vira Pontos de Maestria livres • o excedente acima de ${EXP_PER_LEVEL} passa para o próximo nível</span>
          </div>
        </div>
        <div class="bw-prog-cta no-print">
          ${lvl >= MAX_CHAR_LEVEL
            ? `<div class="bw-prog-ascend">🌟 Nível Máximo<br><small>Próximo passo: Ascensão de Personagem</small></div>`
            : `<button type="button" onclick="openLevelUpModal()" class="bw-levelup-btn ${ready ? 'is-ready' : ''}">
                 <span>⬆️</span> Subir para o Nível ${lvl + 1}
                 <small>${ready ? 'EXP suficiente!' : `faltam ${Math.max(0, EXP_PER_LEVEL - exp)} EXP`}</small>
               </button>`}
          ${p.undo ? `<button type="button" onclick="undoLastLevelUp()" class="mt-1.5 w-full px-2 py-1 rounded mmo-btn text-[10px] text-slate-300 cursor-pointer" title="Volta a ficha para como estava antes do último Level Up">↩ Desfazer último Level Up</button>` : ''}
        </div>
      </div>

      <div class="bw-prog-grid">
        <div class="bw-prog-box">
          <div class="bw-prog-box-title text-purple-300">⚜️ Valor de Subclasse</div>
          <div class="flex items-center gap-1.5 font-mono">
            <input type="number" value="${value}" oninput="updateProgressionNumber('subclassValue', this.value)" class="sheet-input w-14 text-center font-bold text-purple-200" title="Sobe +1 a cada nível. Volta a 0 ao adquirir uma subclasse (ou -1 se ela for Mítica)." />
            <span class="text-slate-400 text-[11px]">de</span>
            <input type="number" min="0" value="${need}" oninput="updateProgressionNumber('subclassNeed', this.value)" class="sheet-input w-12 text-center text-purple-300" title="Score da última classe adquirida (Básica 2, Especialização/Título 3)" />
            <span class="text-[10px] text-slate-400">necessários</span>
          </div>
          ${subStatus}
          <p class="text-[10px] text-slate-400 leading-snug">+1 por nível. Classe Mítica: começa em −1${mythicMain ? ' <strong class="text-purple-300">(sua classe principal é Mítica)</strong>' : ''}; pegar subclasse Mítica depois também reduz −1.${p.valueEstimated ? ' <span class="text-amber-300">Valor estimado: confira com o Mestre.</span>' : ''}</p>
        </div>

        <div class="bw-prog-box">
          <div class="bw-prog-box-title text-amber-300">🎯 Pontos de Habilidade a gastar</div>
          ${['tech', 'spell', 'free'].map(k => `
            <div class="flex items-center justify-between gap-1.5 text-[11px] font-mono">
              <span>${pointKindLabel(k, true)}</span>
              <span class="flex items-center gap-1">
                <button type="button" onclick="adjustProgressionPoints('${k}', -1)" class="px-1.5 rounded mmo-btn text-rose-200 cursor-pointer no-print" title="Gastar 1 ponto">−</button>
                <strong class="w-6 text-center ${p.points[k] > 0 ? 'text-amber-200' : 'text-slate-500'}">${p.points[k]}</strong>
                <button type="button" onclick="adjustProgressionPoints('${k}', 1)" class="px-1.5 rounded mmo-btn text-emerald-200 cursor-pointer no-print" title="Adicionar 1 ponto (Mestre)">+</button>
              </span>
            </div>`).join('')}
          <p class="text-[10px] text-slate-400 leading-snug">Criar skill em slot vazio: 1 ponto. Evoluir slot: E→D 1, D→C 1, C→B 2, B→A 3.</p>
        </div>

        <div class="bw-prog-box">
          <div class="bw-prog-box-title text-cyan-300">📚 Classes Adquiridas</div>
          <div class="flex flex-wrap gap-1">${chips}</div>
          <div class="flex items-center justify-between gap-1.5 text-[11px] font-mono pt-1">
            <span class="text-slate-300" title="Toda EXP ganha pelo personagem vira Pontos de Maestria livres. Aloque na seção Maestrias.">⚒️ Pontos de Maestria livres</span>
            <button type="button" onclick="scrollSheetSection('sheet-sec-comp')" class="px-2 py-0.5 rounded mmo-btn text-amber-200 font-bold cursor-pointer" title="Ir para Maestrias">${Number(p.masteryPoints) || 0} ➜</button>
          </div>
        </div>
      </div>

      ${logHtml ? `
        <details class="bw-prog-log">
          <summary>📜 Histórico de Level Up (${p.log.length})</summary>
          <ul>${logHtml}</ul>
        </details>` : ''}
    </div>
  `;
}

function pointKindLabel(kind, long) {
  if (kind === 'tech') return long ? '🗡️ Técnica' : 'pt. Técnica';
  if (kind === 'spell') return long ? '🔮 Magia' : 'pt. Magia';
  return long ? '✨ Livre (qualquer)' : 'pt. Livre';
}

// Toda EXP de personagem ganha também vira Pontos de Maestria livres.
// Correções para baixo (ou o consumo de 100 EXP no Level Up) não tiram pontos.
function gainMasteryPointsFromExp(delta) {
  if (delta <= 0) return;
  ensureSheetProgression(playerSheet);
  playerSheet.progression.masteryPoints = (Number(playerSheet.progression.masteryPoints) || 0) + delta;
}

function updateSheetExp(val) {
  const before = Number(playerSheet.info.exp) || 0;
  playerSheet.info.exp = Number(val) || 0;
  const delta = playerSheet.info.exp - before;
  gainMasteryPointsFromExp(delta);
  savePlayerSheet();
  renderCharacterSheetView();
  if (delta > 0) showToast(`✨ +${delta} EXP • +${delta} Pontos de Maestria livres`, 'success');
}

function addSheetExp(delta) {
  playerSheet.info.exp = (Number(playerSheet.info.exp) || 0) + delta;
  gainMasteryPointsFromExp(delta);
  savePlayerSheet();
  renderCharacterSheetView();
}

function refreshProgressionExpDOM() {
  const bar = document.querySelector('#sheet-sec-progress .bw-prog-bar');
  if (!bar) return;
  const exp = Number(playerSheet.info.exp) || 0;
  const lvl = Number(playerSheet.info.level) || 1;
  const ready = exp >= EXP_PER_LEVEL && lvl < MAX_CHAR_LEVEL;
  bar.classList.toggle('is-ready', ready);
  bar.querySelector('div').style.width = `${Math.max(0, Math.min(100, Math.round((exp / EXP_PER_LEVEL) * 100)))}%`;
  bar.querySelector('span').textContent = `${exp} / ${EXP_PER_LEVEL}`;
  const btn = document.querySelector('#sheet-sec-progress .bw-levelup-btn');
  if (btn) {
    btn.classList.toggle('is-ready', ready);
    const small = btn.querySelector('small');
    if (small) small.textContent = ready ? 'EXP suficiente!' : `faltam ${Math.max(0, EXP_PER_LEVEL - exp)} EXP`;
  }
}

function updateProgressionNumber(prop, val) {
  ensureSheetProgression(playerSheet);
  playerSheet.progression[prop] = Number(val) || 0;
  if (prop === 'subclassValue') playerSheet.progression.valueEstimated = false;
  savePlayerSheet();
}

function adjustProgressionPoints(kind, delta) {
  ensureSheetProgression(playerSheet);
  playerSheet.progression.points[kind] = Math.max(0, (Number(playerSheet.progression.points[kind]) || 0) + delta);
  savePlayerSheet();
  renderCharacterSheetView();
}

function adjustManualSlots(kind, delta) {
  ensureSheetProgression(playerSheet);
  playerSheet.progression.manualSlots[kind] = (Number(playerSheet.progression.manualSlots[kind]) || 0) + delta;
  savePlayerSheet();
  renderCharacterSheetView();
}

// Texto curto exibido no cabeçalho dos Slots de Técnica/Magia
function renderSlotsBudgetLine(s, kind) {
  ensureSheetProgression(s);
  const exp = computeExpectedSlots(s);
  const list = kind === 'tech' ? s.techniques : s.spells;
  const mine = exp[kind];
  const anyCount = exp.any.length;
  const filled = countFilledSlots(list);
  const free = mine.length - filled;
  const parts = {};
  mine.forEach(sl => { const key = sl.from; (parts[key] = parts[key] || []).push(sl.rank); });
  const breakdown = Object.entries(parts).map(([from, ranks]) => `${from}: ${ranks.join(', ')}`).join(' • ');
  const freeCls = free > 0 ? 'text-emerald-300' : (free < 0 ? 'text-rose-300' : 'text-slate-400');
  return `
    <p class="text-[10px] font-mono text-slate-300">
      📦 Previstos <strong>${mine.length}</strong>${anyCount ? ` (+${anyCount} livre p/ Técnica ou Magia)` : ''} • Preenchidos <strong>${filled}</strong> •
      <strong class="${freeCls}">${free >= 0 ? `${free} disponível(is)` : `${-free} acima do previsto`}</strong>
      <span class="no-print">
        <button type="button" onclick="adjustManualSlots('${kind}', 1)" class="px-1 rounded mmo-btn text-[9px] text-slate-300 cursor-pointer" title="Slot bônus manual (ex: Path, item, Mestre)">+</button><button type="button" onclick="adjustManualSlots('${kind}', -1)" class="px-1 rounded mmo-btn text-[9px] text-slate-300 cursor-pointer" title="Remover slot bônus manual">−</button>
      </span>
    </p>
    <p class="text-[9px] font-mono text-slate-500">${esc(breakdown || 'Sem classe reconhecida no grimório')}</p>
  `;
}

// =========================================================================
// ASSISTENTE DE LEVEL UP (com rolagens visíveis)
// =========================================================================
let luState = null;

function openLevelUpModal() {
  const s = playerSheet;
  ensureSheetProgression(s);
  const lvl = Math.max(1, Number(s.info.level) || 1);
  const mainFound = findProgressionClass(s.info.mainClass);
  const p = s.progression;
  luState = {
    from: lvl,
    to: Math.min(MAX_CHAR_LEVEL, lvl + 1),
    stepIdx: 0,
    rest: false,
    force: false,
    subId: '',
    skipSub: false,
    ignorePrereq: false,
    skillPicks: [],
    slotChoice: '',
    freeAttr: Object.fromEntries(BW_ATTR_KEYS.map(k => [k, 0])),
    compPicks: [],
    advPicks: [],
    diceSwitch: null, // null = ainda não respondeu; true = troca pelos dados da subclasse nova
    diceSource: p.diceSource || (mainFound ? mainFound.obj.title : ''),
    rolls: { hp: null, mp: null, divine: null },
    rolling: false
  };
  let modal = document.getElementById('levelup-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'levelup-modal';
    modal.setAttribute('data-runtime-ui', '1');
    modal.className = 'bw-lu-overlay';
    modal.innerHTML = `<div class="bw-lu-window mmo-window-gold"><div id="levelup-modal-body"></div></div>`;
    document.body.appendChild(modal);
  }
  modal.classList.remove('hidden');
  renderLevelUpModal();
}

function closeLevelUpModal() {
  const modal = document.getElementById('levelup-modal');
  if (modal) modal.classList.add('hidden');
  luState = null;
}

function luPendingSub() {
  if (!luState || !luState.subId || luState.skipSub) return null;
  const catalog = getGrimoireCatalog();
  const obj = catalog.subclasses.find(sc => sc.id === luState.subId);
  if (!obj) return null;
  return { obj, slotChoice: luResolvedSlotKind(obj) };
}

function luSubAvailable() {
  const p = playerSheet.progression;
  return (Number(p.subclassValue) || 0) + 1 >= (Number(p.subclassNeed) || 2);
}

function luSteps() {
  const steps = ['intro'];
  if (luState.to > luState.from && luSubAvailable()) {
    steps.push('subclass');
    if (luPendingSub()) steps.push('benefits');
  }
  steps.push('dice', 'points', 'summary');
  return steps;
}

function luGo(delta) {
  if (!luState || luState.rolling) return;
  const steps = luSteps();
  const err = luValidateStep(steps[luState.stepIdx]);
  if (delta > 0 && err) { showToast(err, 'warning'); return; }
  luState.stepIdx = Math.max(0, Math.min(steps.length - 1, luState.stepIdx + delta));
  renderLevelUpModal();
}

function luValidateStep(step) {
  const s = playerSheet;
  if (step === 'intro') {
    if (luState.from >= MAX_CHAR_LEVEL) return 'Nível máximo atingido. O próximo passo é a Ascensão.';
    if ((Number(s.info.exp) || 0) < EXP_PER_LEVEL && !luState.force) return `EXP insuficiente (${s.info.exp}/${EXP_PER_LEVEL}). Marque a liberação do Mestre para continuar.`;
    if (!luState.rest) return 'Subir de nível exige um Descanso Longo (7h+). Confirme o descanso.';
  }
  if (step === 'subclass') {
    if (!luState.skipSub && !luState.subId) return 'Escolha uma subclasse ou "Seguir sem subclasse agora".';
    const pend = luPendingSub();
    if (pend) {
      const elig = luEligibility(pend.obj);
      if (!elig.ok && !luState.ignorePrereq) return `Pré-requisito: ${elig.reasons.join('; ')}`;
    }
  }
  if (step === 'benefits') {
    const pend = luPendingSub();
    const mode = getSubclassSkillMode(pend.obj);
    const opts = luSkillOptions(pend.obj);
    if ((mode.mode === 'choose' || mode.mode === 'chooseOrUpgrade') && opts.some(o => !o.auto) && luState.skillPicks.length < Math.min(mode.count, opts.filter(o => !o.auto).length)) {
      return `Escolha ${mode.count} habilidade(s) da subclasse.`;
    }
    if (luNeedsSlotChoice(pend.obj) && !luState.slotChoice) return 'Escolha se o slot bônus será de Técnica ou de Magia.';
    const free = parseSubclassAttrs(pend.obj).free;
    const spent = Object.values(luState.freeAttr).reduce((a, b) => a + b, 0);
    if (spent < free) return `Distribua os ${free} pontos de atributo livres (${spent}/${free}).`;
    const comp = getSubclassCompOptions(pend.obj);
    if (comp.count) {
      const st = luCompPickStatus(luState.compPicks, comp.options);
      if (st.used < Math.min(comp.count, comp.options.length)) return `Escolha ${comp.count} competência(s) da subclasse (${st.used}/${comp.count}).`;
      if (st.incomplete.length) return `${st.incomplete.join('; ')}.`;
    }
    const adv = getSubclassRules(pend.obj).advantage;
    if (adv && adv.category && luAdvantageOptions(adv).length && luState.advPicks.filter(Boolean).length < adv.count) return `Escolha a vantagem de ${adv.category} da subclasse.`;
  }
  if (step === 'dice') {
    const pend = luPendingSub();
    if (pend && luDiceSwitchOffer() && luState.diceSwitch === null) return 'Responda se quer trocar para os dados de crescimento da nova subclasse.';
    if (!luState.rolls.hp || !luState.rolls.mp) return 'Role os dados de HP e de MP antes de seguir.';
    if (luNeedsDivineRoll() && !luState.rolls.divine) return 'Role o HP retroativo da Divine Resistance.';
    if (pend && !luState.ignorePrereq) {
      const fails = luAfterChecksFailing(pend.obj);
      if (fails.length) return `Pré-requisito no momento da aquisição: ${fails.join('; ')}. Siga sem a subclasse ou peça a liberação do Mestre.`;
    }
  }
  return '';
}

// ctx (opcional) = { hpMaxAfter } para os requisitos conferidos depois da rolagem
function luEligibility(obj, ctx) {
  const s = playerSheet;
  const reasons = [];
  const pending = [];
  const rules = getSubclassRules(obj);
  const owned = (s.progression.classes || []).some(c => normClassTitle(c.title) === normClassTitle(obj.title));
  if (owned && !rules.repeatable) reasons.push('já possui esta subclasse');
  if (isDraftClass(obj)) reasons.push('regras em escrita (rascunho)');
  const raceObj = findSheetRaces(s).raceObj;
  if (raceObj && isClassForbiddenForRace(obj, raceObj)) reasons.push(`${raceObj.title} não pode ser ${obj.title}`);
  if (rules.skillsFromClass && rules.requireBase) {
    const hasBase = (s.progression.classes || []).some(c => normClassTitle(c.title) === rules.skillsFromClass)
      || normClassTitle(s.info.mainClass) === rules.skillsFromClass;
    if (!hasBase) reasons.push(`precisa ter a classe ${rules.skillsFromClass}`);
  }
  rules.prereqChecks.forEach(chk => {
    if (chk.after && !ctx) { pending.push(chk.label); return; }
    if (!chk.test(s, ctx)) reasons.push(chk.label);
  });
  return { ok: reasons.length === 0, reasons, pending };
}

// HP Máximo que o personagem terá ao fim deste Level Up (dado + VIT retroativo + Divine Resistance)
function luHpMaxAfter() {
  const s = playerSheet;
  const pend = luPendingSub();
  const retro = pend ? computeRetroVitals(s.attributes, luProjectedAttrs(), luState.to) : { hp: 0 };
  return roundHalf((Number(s.vitals.hpMax) || 0) + (luState.rolls.hp?.total || 0) + retro.hp + (luState.rolls.divine?.total || 0));
}

function luAfterChecksFailing(obj) {
  if (!luState.rolls.hp || !luState.rolls.mp) return [];
  const ctx = { hpMaxAfter: luHpMaxAfter() };
  return getSubclassRules(obj).prereqChecks.filter(chk => chk.after && !chk.test(playerSheet, ctx)).map(chk => `${chk.label} (ficaria com ${ctx.hpMaxAfter})`);
}

// Desistir da subclasse depois de rolar: se os dados eram os da subclasse, rola de novo com os antigos
function luDropSubAfterRoll() {
  const switched = luState.diceSwitch === true;
  const hadDivine = !!luState.rolls.divine;
  luSkipSub();
  if (switched || hadDivine) luState.rolls = { hp: null, mp: null, divine: null };
  else ['hp', 'mp'].forEach(k => { if (luState.rolls[k]) luRecomputeRoll(luState.rolls[k]); });
  luState.stepIdx = luSteps().indexOf('dice');
  renderLevelUpModal();
  showToast(switched || hadDivine ? '↺ Sem a subclasse: role de novo com os seus dados de antes.' : '↺ Sem a subclasse: rolagens mantidas, modificadores recalculados.', 'info');
}

// Mesmos dados, modificador refeito com os atributos atuais do plano
function luRecomputeRoll(r) {
  const attrs = luProjectedAttrs();
  r.mod = calcBitsWorldModifier(attrs[r.attrKey]);
  r.total = Math.max(1, roundHalf(r.sum + r.mod));
}

// A subclasse nova tem dados de crescimento diferentes dos atuais? Então pergunta.
function luDiceSwitchOffer() {
  const pend = luPendingSub();
  if (!pend) return null;
  const g = parseGrowthDice(pend.obj);
  if (!g.hp.length || !g.mp.length) return null;
  const base = luBaseDice();
  if (diceLabel(base.hp) === diceLabel(g.hp) && diceLabel(base.mp) === diceLabel(g.mp)) return null;
  return { title: pend.obj.title, hp: g.hp, mp: g.mp };
}

function luSetDiceSwitch(v) {
  if (luState.rolls.hp || luState.rolls.mp) return;
  luState.diceSwitch = !!v;
  renderLevelUpModal();
}

// Divine Resistance escolhida AGORA: rola 1d4 de HP por nível do personagem (todos os já passados)
function luNeedsDivineRoll() {
  const pend = luPendingSub();
  if (!pend || sheetHasDivineResistance(playerSheet)) return false;
  return subclassSkillChanges(playerSheet, pend.obj, luState.skillPicks).some(x => !x.upgrade && DIVINE_RESISTANCE_RE.test(x.sk.name || ''));
}

function luRollDivine() {
  if (!luState || luState.rolling || luState.rolls.divine) return;
  const n = luState.to;
  const faces = Array.from({ length: n }, () => ({ sides: 4, value: rollDie(4) }));
  const sum = faces.reduce((a, f) => a + f.value, 0);
  luState.rolls.divine = { label: `${n}d4`, faces, sum, total: sum };
  renderLevelUpModal();
}

function luAdvantageOptions(adv) {
  if (!adv || !adv.category) return [];
  const strip = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const key = strip(adv.category).slice(0, 4);
  return getGrimoireCatalog().advantages.filter(a => strip(a.category).includes(key)
    && !playerSheet.advantages.some(x => x.name === a.name));
}

// Escolhas usadas: cada competência conta 1; um pacote ("+2 Controle Elemental" = +1 em 2 elementos)
// conta 1 no total, e só fica completo com todos os seus elementos.
function luCompPickStatus(picks, options) {
  const byKey = new Map(options.map(o => [o.key, o]));
  const groups = new Map();
  let used = 0;
  (picks || []).forEach(k => {
    const op = byKey.get(k);
    if (!op) return;
    if (op.bundle) {
      if (!groups.has(op.group)) { groups.set(op.group, { need: op.bundle, n: 0 }); used++; }
      groups.get(op.group).n++;
    } else used++;
  });
  const incomplete = [...groups.entries()].filter(([, g]) => g.n < g.need).map(([name, g]) => `${name}: escolha ${g.need} elementos diferentes (${g.n}/${g.need})`);
  return { used, incomplete };
}

function luToggleComp(key) {
  const pend = luPendingSub();
  if (!pend) return;
  const comp = getSubclassCompOptions(pend.obj);
  const op = comp.options.find(o => o.key === key);
  const idx = luState.compPicks.indexOf(key);
  if (idx >= 0) luState.compPicks.splice(idx, 1);
  else {
    const inGroup = (k) => { const o = comp.options.find(x => x.key === k); return !!(o && op && o.bundle && o.group === op.group); };
    const groupPicks = luState.compPicks.filter(inGroup);
    if (op && op.bundle && groupPicks.length >= op.bundle) {
      luState.compPicks.splice(luState.compPicks.indexOf(groupPicks[0]), 1); // troca o elemento mais antigo do pacote
    } else if (!(op && op.bundle && groupPicks.length) && luCompPickStatus(luState.compPicks, comp.options).used >= comp.count) {
      // tira a escolha mais antiga (o pacote inteiro, se for ele)
      const first = luState.compPicks[0];
      const fo = comp.options.find(x => x.key === first);
      luState.compPicks = fo && fo.bundle ? luState.compPicks.filter(k => { const o = comp.options.find(x => x.key === k); return !(o && o.group === fo.group); }) : luState.compPicks.slice(1);
    }
    luState.compPicks.push(key);
  }
  renderLevelUpModal();
}

function luSubclassChoices() {
  const pend = luPendingSub();
  return {
    slotChoice: pend ? pend.slotChoice : '',
    skillPicks: luState.skillPicks.slice(),
    freeAttr: { ...luState.freeAttr },
    compPicks: luState.compPicks.slice(),
    advPicks: luState.advPicks.filter(Boolean),
    diceSwitch: luState.diceSwitch === true
  };
}

function luNeedsSlotChoice(obj) {
  const rules = getSubclassRules(obj);
  return rules.slots.some(sl => sl.kind === 'choice' || (sl.kind === 'lineage' && !luLineageKind()));
}

// Linhagem Física -> slot de Magia; Mágica -> slot de Técnica; Mítica -> escolha
function luLineageKind() {
  const type = getClassTypeLabel(getLastAcquiredClassObj(playerSheet));
  if (type === 'Física') return 'spell';
  if (type === 'Mágica') return 'tech';
  return '';
}

function luResolvedSlotKind(obj) {
  const rules = getSubclassRules(obj);
  if (rules.slots.some(sl => sl.kind === 'lineage') && luLineageKind()) return luLineageKind();
  return luState.slotChoice || '';
}

function luPendingBonusSlots(pend) {
  if (!pend) return [];
  return getSubclassRules(pend.obj).slots.map(sl => {
    let kind = sl.kind;
    if (kind === 'choice' || kind === 'lineage') kind = luResolvedSlotKind(pend.obj);
    return kind ? { kind, rank: sl.rank, from: pend.obj.title } : null;
  }).filter(Boolean);
}

function luSkillOptions(obj) {
  return luSkillOptionsFor(playerSheet, obj);
}

function luToggleSkill(i) {
  const pend = luPendingSub();
  if (!pend) return;
  const mode = getSubclassSkillMode(pend.obj);
  const idx = luState.skillPicks.indexOf(i);
  if (idx >= 0) luState.skillPicks.splice(idx, 1);
  else {
    if (luState.skillPicks.length >= mode.count) luState.skillPicks.shift();
    luState.skillPicks.push(i);
  }
  renderLevelUpModal();
}

function luPickSub(id) {
  luState.subId = id;
  luState.skipSub = false;
  luState.skillPicks = [];
  luState.slotChoice = '';
  luState.ignorePrereq = false;
  luState.freeAttr = Object.fromEntries(BW_ATTR_KEYS.map(k => [k, 0]));
  luState.compPicks = [];
  luState.advPicks = [];
  luState.diceSwitch = null;
  renderLevelUpModal();
}

function luSkipSub() {
  luState.subId = '';
  luState.skipSub = true;
  luState.diceSwitch = null;
  luState.compPicks = [];
  luState.advPicks = [];
  const mainFound = findProgressionClass(playerSheet.info.mainClass);
  luState.diceSource = playerSheet.progression.diceSource || (mainFound ? mainFound.obj.title : '');
  renderLevelUpModal();
}

function luAdjustFreeAttr(k, d) {
  const pend = luPendingSub();
  if (!pend) return;
  const free = parseSubclassAttrs(pend.obj).free;
  const spent = Object.values(luState.freeAttr).reduce((a, b) => a + b, 0);
  if (d > 0 && spent >= free) return;
  luState.freeAttr[k] = Math.max(0, luState.freeAttr[k] + d);
  renderLevelUpModal();
}

// Atributos já com bônus da subclasse pendente
function luProjectedAttrs() {
  const a = { ...playerSheet.attributes };
  const pend = luPendingSub();
  if (pend) {
    const pa = parseSubclassAttrs(pend.obj);
    Object.entries(pa.fixed).forEach(([k, v]) => { a[k] = (Number(a[k]) || 0) + v; });
    Object.entries(luState.freeAttr).forEach(([k, v]) => { a[k] = (Number(a[k]) || 0) + v; });
  }
  return a;
}

function luDiceOptions() {
  const opts = [];
  const add = (obj, tag) => {
    if (!obj || opts.some(o => o.title === obj.title)) return;
    const g = parseGrowthDice(obj);
    if (g.hp.length && g.mp.length) opts.push({ title: obj.title, hp: g.hp, mp: g.mp, tag });
  };
  add(findProgressionClass(playerSheet.info.mainClass)?.obj, 'Classe principal');
  (playerSheet.progression.classes || []).filter(c => c.kind === 'sub').forEach(c => add(findProgressionClass(c.title)?.obj, `Subclasse (Nv ${c.level || '?'})`));
  const pend = luPendingSub();
  if (pend) add(pend.obj, 'Subclasse nova');
  return opts;
}

// Dados atuais do personagem: os da última troca (p.diceSource) ou os da classe principal.
// Só mudam quando o jogador aceita os dados de uma subclasse nova.
function luBaseDice() {
  const opts = luDiceOptions();
  return opts.find(o => o.title === luState.diceSource) || opts[0] || { title: '—', hp: [{ n: 1, sides: 8 }], mp: [{ n: 1, sides: 8 }] };
}

function luCurrentDice() {
  const offer = luDiceSwitchOffer();
  if (offer && luState.diceSwitch === true) return { title: offer.title, hp: offer.hp, mp: offer.mp };
  return luBaseDice();
}

function luRoll(kind) {
  if (!luState || luState.rolling || luState.rolls[kind]) return;
  if (luDiceSwitchOffer() && luState.diceSwitch === null) { showToast('🎲 Antes de rolar: mantenha seus dados ou troque pelos da nova subclasse.', 'warning'); return; }
  const dice = luCurrentDice();
  const parts = kind === 'hp' ? dice.hp : dice.mp;
  const attrKey = kind === 'hp' ? 'VIT' : 'MEN';
  const attrs = luProjectedAttrs();
  const mod = calcBitsWorldModifier(attrs[attrKey]);
  const faces = [];
  parts.forEach(pt => { for (let i = 0; i < pt.n; i++) faces.push({ sides: pt.sides, value: rollDie(pt.sides) }); });
  // Divine Resistance (já na ficha): +1d4 de HP em todo nível
  const divine = kind === 'hp' && sheetHasDivineResistance(playerSheet);
  if (divine) faces.push({ sides: 4, value: rollDie(4), extra: 'Divine Resistance' });
  const sum = faces.reduce((a, f) => a + f.value, 0);
  const total = Math.max(1, roundHalf(sum + mod)); // HP/MP podem ficar com .5
  const result = { label: diceLabel(parts) + (divine ? ' + 1d4 (Divine Resistance)' : ''), faces, sum, attrKey, mod, total, source: dice.title };

  luState.rolling = true;
  document.querySelectorAll('#levelup-modal .bw-roll-btn, #levelup-modal .bw-lu-foot button').forEach(b => { b.disabled = true; });
  const tray = document.getElementById(`lu-tray-${kind}`);
  const resultEl = document.getElementById(`lu-result-${kind}`);
  if (tray) {
    tray.innerHTML = faces.map((f, idx) => `<div class="bw-die is-rolling" data-idx="${idx}"><b>?</b><small>d${f.sides}</small></div>`).join('');
  }
  if (resultEl) resultEl.innerHTML = '<span class="text-slate-400">Rolando…</span>';
  const dieEls = tray ? Array.from(tray.querySelectorAll('.bw-die')) : [];
  const start = performance.now();
  const duration = 1100;
  const tick = () => {
    const t = performance.now() - start;
    dieEls.forEach((el, idx) => {
      const settleAt = duration - (faces.length - 1 - idx) * 120;
      const b = el.querySelector('b');
      if (t < settleAt) b.textContent = rollDie(faces[idx].sides);
      else if (el.classList.contains('is-rolling')) {
        b.textContent = faces[idx].value;
        el.classList.remove('is-rolling');
        el.classList.add('is-final');
        if (faces[idx].value === faces[idx].sides) el.classList.add('is-max');
        if (faces[idx].value === 1) el.classList.add('is-min');
      }
    });
    if (t < duration + 60) setTimeout(tick, 55);
    else {
      luState.rolls[kind] = result;
      luState.rolling = false;
      renderLevelUpModal();
    }
  };
  tick();
}

function luRollBoth() {
  if (luDiceSwitchOffer() && luState.diceSwitch === null) { showToast('🎲 Antes de rolar: mantenha seus dados ou troque pelos da nova subclasse.', 'warning'); return; }
  if (!luState.rolls.hp) {
    luRoll('hp');
    const wait = () => {
      if (!luState) return;
      if (luState.rolling) { setTimeout(wait, 80); return; }
      if (!luState.rolls.mp) luRoll('mp');
    };
    setTimeout(wait, 120);
  } else if (!luState.rolls.mp) luRoll('mp');
}

function luSetDiceSource(title) {
  if (luState.rolls.hp || luState.rolls.mp) return;
  luState.diceSource = title;
  renderLevelUpModal();
}

function renderRollResultHTML(r, kind) {
  if (!r) return '';
  const color = kind === 'hp' ? 'text-rose-300' : 'text-cyan-300';
  return `<div class="bw-lu-result">
    <span class="font-mono text-slate-300">🎲 ${r.faces.map(f => f.value).join(' + ')} = ${r.sum}</span>
    <span class="font-mono text-slate-400">${r.mod >= 0 ? '+' : '−'} ${Math.abs(r.mod)} (mod. ${r.attrKey})</span>
    <strong class="${color}">= +${r.total} ${kind.toUpperCase()} Máx</strong>
  </div>`;
}

function luSnapshotDiceTray(r) {
  if (!r) return '';
  return r.faces.map(f => `<div class="bw-die is-final ${f.value === f.sides ? 'is-max' : ''} ${f.value === 1 ? 'is-min' : ''}"><b>${f.value}</b><small>d${f.sides}</small></div>`).join('');
}

function renderLevelUpModal() {
  const body = document.getElementById('levelup-modal-body');
  if (!body || !luState) return;
  const s = playerSheet;
  const steps = luSteps();
  if (luState.stepIdx >= steps.length) luState.stepIdx = steps.length - 1;
  const step = steps[luState.stepIdx];
  const stepNames = { intro: 'Preparação', subclass: 'Subclasse', benefits: 'Benefícios', dice: 'Rolagens', points: 'Pontos & Slots', summary: 'Confirmar' };
  const pend = luPendingSub();
  let content = '';

  if (step === 'intro') {
    const exp = Number(s.info.exp) || 0;
    const enough = exp >= EXP_PER_LEVEL;
    const maxed = luState.from >= MAX_CHAR_LEVEL;
    const preview = computeLevelGains(s, luState.to, null);
    content = `
      <div class="bw-lu-hero">
        <div class="bw-lu-lv">${luState.from}</div><div class="bw-lu-arrow">➜</div><div class="bw-lu-lv is-next">${maxed ? '★' : luState.to}</div>
      </div>
      <p class="text-center text-xs text-slate-300">${esc(s.info.name || 'Sem Nome')} • ${esc(s.info.mainClass || 'sem classe')}</p>
      ${maxed ? `<div class="bw-lu-note is-warn">🌟 Nível ${MAX_CHAR_LEVEL} atingido. A partir daqui o personagem precisa de uma <strong>Ascensão</strong> (combine com o Mestre).</div>` : `
      <div class="bw-lu-check ${enough ? 'is-ok' : 'is-bad'}">
        <span>${enough ? '✅' : '❌'} EXP: <strong>${exp} / ${EXP_PER_LEVEL}</strong></span>
        ${!enough ? `<label class="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" ${luState.force ? 'checked' : ''} onchange="luState.force=this.checked"> Liberado pelo Mestre</label>` : `<span class="text-[11px] text-slate-400">Sobra para o próximo nível: ${exp - EXP_PER_LEVEL}</span>`}
      </div>
      <label class="bw-lu-check ${luState.rest ? 'is-ok' : ''} cursor-pointer">
        <span><input type="checkbox" ${luState.rest ? 'checked' : ''} onchange="luState.rest=this.checked; renderLevelUpModal()"> 🏕️ O personagem fez um <strong>Descanso Longo (7h+)</strong></span>
        <span class="text-[11px] text-slate-400">exigido para subir de nível</span>
      </label>
      <div class="bw-lu-note">
        <strong class="text-amber-300">O que vem neste nível:</strong>
        <ul>
          <li>🎲 Dado de HP + mod. VIT e Dado de MP + mod. MEN (você vai rolar)</li>
          ${preview.map(g => `<li>🎯 +${g.amount} ${pointKindLabel(g.kind)} — ${esc(g.source)}${g.note ? ` (${esc(g.note)})` : ''}</li>`).join('') || '<li class="text-slate-400">Nenhum ponto de habilidade da classe neste nível</li>'}
          <li>⚜️ ${luSubAvailable() ? '<strong class="text-purple-300">Você poderá escolher uma nova subclasse!</strong>' : `Valor de Subclasse ${s.progression.subclassValue} → ${s.progression.subclassValue + 1} (precisa de ${s.progression.subclassNeed})`}</li>
        </ul>
      </div>`}
    `;
  }

  if (step === 'subclass') {
    const catalog = getGrimoireCatalog();
    // Ordem pedida: Especializações, Evolução de Classe, Ensinamentos, Títulos, Bênçãos (o resto depois)
    const CAT_ORDER = [
      { re: /especializa/i, label: '🌟 Especializações' },
      { re: /evolu/i, label: '⬆️ Evolução de Classe' },
      { re: /ensinamento/i, label: '📖 Ensinamentos' },
      { re: /t[ií]tulo/i, label: '👑 Títulos' },
      { re: /b[êe]n[çc][ãa]o|bencao/i, label: '✨ Bênçãos' }
    ];
    const subs = catalog.subclasses.filter(sc => !/regra/i.test(sc.category || ''));
    const groups = CAT_ORDER.map(g => ({ label: g.label, items: subs.filter(sc => g.re.test(sc.category || '')) }));
    const others = subs.filter(sc => !CAT_ORDER.some(g => g.re.test(sc.category || '')));
    if (others.length) groups.push({ label: '📚 Outras', items: others });
    const card = (sc) => {
      const elig = luEligibility(sc);
      const mythic = isMythicClassObj(sc);
      const empty = !String(sc.stats || '').trim() || String(sc.stats).trim().length < 4;
      const owned = (s.progression.classes || []).some(c => normClassTitle(c.title) === normClassTitle(sc.title));
      return `
        <button type="button" onclick="luPickSub('${escJs(sc.id)}')" class="bw-lu-subcard ${luState.subId === sc.id && !luState.skipSub ? 'is-picked' : ''} ${elig.ok ? '' : 'is-locked'}">
          <div class="flex items-center gap-1.5">${renderIconHTML(sc.icon, '⚜️', 22)}<strong>${esc(sc.title)}</strong>${owned && elig.ok ? '<em class="text-amber-300 text-[10px]">(de novo)</em>' : ''}</div>
          <small>${esc(getClassTypeLabel(sc))} • Score ${getClassScore(sc)}${mythic ? ' • <span class="text-purple-300">Mítica (−1 no Valor)</span>' : ''}</small>
          ${empty ? '<small class="text-amber-300">⚠️ Regras ainda não escritas no grimório</small>' : `<small class="text-slate-400">${esc((sc.summary || '').slice(0, 110))}</small>`}
          ${elig.ok ? '' : `<small class="text-rose-300">🔒 ${esc(elig.reasons.join(' • '))}</small>`}
          ${elig.pending.length ? `<small class="text-cyan-300">⏳ ${esc(elig.pending.join(' • '))}: conferido depois da rolagem</small>` : ''}
        </button>`;
    };
    content = `
      <p class="text-xs text-slate-300 mb-2">Seu Valor de Subclasse alcança <strong class="text-purple-300">${s.progression.subclassValue + 1}/${s.progression.subclassNeed}</strong>. Escolher é opcional: se não pegar agora, o valor continua subindo.</p>
      <div class="bw-lu-subgrid">
        <button type="button" onclick="luSkipSub()" class="bw-lu-subcard ${luState.skipSub ? 'is-picked' : ''}">
          <div class="text-lg">⏭️</div><strong>Seguir sem subclasse agora</strong><small>Guarda o Valor para depois</small>
        </button>
      </div>
      ${groups.filter(g => g.items.length).map(g => `
        <div class="bw-lu-subgroup">${g.label}</div>
        <div class="bw-lu-subgrid">${g.items.map(card).join('')}</div>`).join('')}
      ${pend ? (() => {
        const rules = getSubclassRules(pend.obj);
        const elig = luEligibility(pend.obj);
        const prereqLine = statLines(pend.obj).find(l => /pr[ée]-?requisitos?/i.test(l));
        return `
          <div class="bw-lu-note mt-2">
            ${prereqLine ? `<div>📋 ${esc(prereqLine.replace(/^•\s*/, ''))}</div>` : ''}
            ${rules.prereqChecks.length ? `<ul>${rules.prereqChecks.map(c => c.after
              ? `<li>⏳ ${esc(c.label)} — conferido no fim das rolagens (HP agora: ${s.vitals.hpMax})</li>`
              : `<li>${c.test(s) ? '✅' : '❌'} ${esc(c.label)}</li>`).join('')}${rules.manualPrereq ? `<li>☑️ ${esc(rules.manualPrereq)}</li>` : ''}</ul>` : ''}
            ${!elig.ok ? `<label class="flex items-center gap-1.5 mt-1 text-amber-300 cursor-pointer"><input type="checkbox" ${luState.ignorePrereq ? 'checked' : ''} onchange="luState.ignorePrereq=this.checked"> Mestre libera mesmo assim</label>` : ''}
          </div>`;
      })() : ''}
    `;
  }

  if (step === 'benefits' && pend) {
    const mode = getSubclassSkillMode(pend.obj);
    const opts = luSkillOptions(pend.obj);
    const attrs = parseSubclassAttrs(pend.obj);
    const spent = Object.values(luState.freeAttr).reduce((a, b) => a + b, 0);
    const rules = getSubclassRules(pend.obj);
    const bonusSlots = luPendingBonusSlots(pend);
    const comp = getSubclassCompOptions(pend.obj);
    const advOpts = luAdvantageOptions(rules.advantage);
    const proj = luProjectedAttrs();
    const retro = computeRetroVitals(s.attributes, proj, luState.to);
    const paB = paFormulas(s.attributes);
    const paA = paFormulas(proj);
    const handled = /crescimento|valor de subclasse|classe m[ií]tica|pr[ée]-?requisito|atributos?\s*(extras|adicionais)|compet[eê]ncias?\s*\(|^•?\s*maestria|^•?\s*vantage/i;
    const autoSlotsPoints = rules.slots.length > 0 || rules.points.length > 0;
    const reminders = statLines(pend.obj).filter(l => {
      if (handled.test(l) && !(/maestria/i.test(l) && !rules.masteryExp) && !(/vantage/i.test(l) && !rules.advantage?.category)) return false;
      if (autoSlotsPoints && /^•?\s*(slots|pontos)\b/i.test(l)) return false;
      return !!l.replace(/^•\s*/, '').split(':')[1]?.trim();
    });
    const extraNote = rules.extraNote ? rules.extraNote(s) : '';
    const deltaCell = (a, b, unit = '') => `${a}${unit} → <strong class="${b > a ? 'text-emerald-300' : b < a ? 'text-rose-300' : 'text-slate-300'}">${b}${unit}</strong>`;
    content = `
      <div class="bw-lu-sec">
        <div class="bw-lu-sec-title">✦ Habilidades ${mode.mode === 'all' ? '(recebe todas)' : mode.mode === 'none' ? '' : `(escolha ${mode.count})`}</div>
        ${pend.obj.skillChoiceNote ? `<p class="text-[11px] text-slate-400 mb-1">${esc(pend.obj.skillChoiceNote)}</p>` : ''}
        ${opts.length ? opts.map(o => {
          const picked = o.auto || luState.skillPicks.includes(o.i);
          return `<button type="button" ${o.auto ? 'disabled' : `onclick="luToggleSkill(${o.i})"`} class="bw-lu-skill ${picked ? 'is-picked' : ''}">
            <span>${picked ? '☑' : '☐'}</span>
            <div><strong>${esc(o.sk.name)}</strong> <em>[${esc(o.sk.rank || 'E')}] ${esc(o.sk.type || '')}</em>
            ${o.upgrade ? `<em class="text-amber-300"> — já possui: sobe ${rules.upgradeRanks} Rank${rules.upgradeRanks > 1 ? 's' : ''}</em>` : ''}
            ${o.innate ? `<em class="text-emerald-300"> — inata${o.owned && rules.innateUpgrade ? ` (já possui: +${rules.innateUpgrade} Rank, máx. ${rules.innateMaxRank})` : ''}</em>` : (o.auto ? '<em class="text-emerald-300"> — automática</em>' : '')}
            <p>${esc((o.sk.desc || '').slice(0, 220))}${(o.sk.desc || '').length > 220 ? '…' : ''}</p></div>
          </button>`;
        }).join('') : '<p class="text-[11px] text-slate-400 italic">Esta subclasse não tem habilidades cadastradas.</p>'}
      </div>
      ${luNeedsSlotChoice(pend.obj) || bonusSlots.length ? `
        <div class="bw-lu-sec">
          <div class="bw-lu-sec-title">📦 Slot bônus</div>
          ${luNeedsSlotChoice(pend.obj) ? `
            <div class="flex gap-2">
              <button type="button" onclick="luState.slotChoice='tech'; renderLevelUpModal()" class="bw-lu-pill ${luState.slotChoice === 'tech' ? 'is-picked' : ''}">🗡️ Técnica Rank ${esc(rules.slots[0]?.rank || 'D')}</button>
              <button type="button" onclick="luState.slotChoice='spell'; renderLevelUpModal()" class="bw-lu-pill ${luState.slotChoice === 'spell' ? 'is-picked' : ''}">🔮 Magia Rank ${esc(rules.slots[0]?.rank || 'D')}</button>
            </div>` : `<p class="text-[11px] text-slate-300">${bonusSlots.map(b => `+1 slot de ${b.kind === 'tech' ? 'Técnica' : 'Magia'} Rank ${b.rank}`).join(', ')} ${rules.slots.some(sl => sl.kind === 'lineage') ? `(sua linhagem é ${esc(getClassTypeLabel(getLastAcquiredClassObj(s)))})` : ''}</p>`}
        </div>` : ''}
      ${(Object.keys(attrs.fixed).length || attrs.free) ? `
        <div class="bw-lu-sec">
          <div class="bw-lu-sec-title">💪 Atributos</div>
          ${Object.keys(attrs.fixed).length ? `<p class="text-[11px] text-emerald-300 mb-1">Automático: ${Object.entries(attrs.fixed).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${k}`).join(', ')}</p>` : ''}
          ${attrs.free ? `
            <p class="text-[11px] text-amber-300 mb-1">Distribua ${attrs.free} ponto(s) livre(s): ${spent}/${attrs.free}</p>
            <div class="bw-lu-attrs">
              ${BW_ATTR_KEYS.map(k => `<div><span>${k}</span><b>${(Number(s.attributes[k]) || 0) + (attrs.fixed[k] || 0) + luState.freeAttr[k]}</b>
                <span><button type="button" onclick="luAdjustFreeAttr('${k}', -1)">−</button><button type="button" onclick="luAdjustFreeAttr('${k}', 1)">+</button></span></div>`).join('')}
            </div>` : ''}
          <div class="bw-lu-preview">
            <div><span>⚡ PA Máx</span>${deltaCell(paB.paMax, paA.paMax)}</div>
            <div><span>⚡ PA Inicial</span>${deltaCell(paB.paInit, paA.paInit)}</div>
            <div><span>⚡ PA Regen</span>${deltaCell(paB.paRegen, paA.paRegen)}</div>
            <div title="Diferença do mod. de VIT × ${retro.levels} níveis já passados"><span>❤️ HP retroativo</span><strong class="${retro.hp > 0 ? 'text-emerald-300' : retro.hp < 0 ? 'text-rose-300' : 'text-slate-400'}">${retro.hp > 0 ? '+' : ''}${retro.hp}</strong></div>
            <div title="Diferença do mod. de MEN × ${retro.levels} níveis já passados"><span>💧 MP retroativo</span><strong class="${retro.mp > 0 ? 'text-emerald-300' : retro.mp < 0 ? 'text-rose-300' : 'text-slate-400'}">${retro.mp > 0 ? '+' : ''}${retro.mp}</strong></div>
            ${rules.mpBonus ? `<div title="Somado depois das rolagens"><span>💧 ${esc(rules.mpBonus.label)}</span><strong class="text-cyan-300">+${roundHalf(rules.mpBonus.calc(proj))}</strong></div>` : ''}
          </div>
          <p class="text-[10px] text-slate-400 mt-1">Mudou o modificador de VIT/MEN? A diferença vale para os ${retro.levels} nível(is) já passados (HP/MP podem ficar com .5).</p>
        </div>` : ''}
      ${comp.count ? `
        <div class="bw-lu-sec">
          <div class="bw-lu-sec-title">🎯 Competências (escolha ${comp.count}) <span class="text-slate-400 font-normal">${luCompPickStatus(luState.compPicks, comp.options).used}/${comp.count}</span></div>
          ${comp.options.some(o => o.bundle) ? `<p class="text-[11px] text-slate-300 mb-1">Controle Elemental: +1 em ${comp.options.find(o => o.bundle).bundle} elementos diferentes (conta como 1 escolha).</p>` : ''}
          <div class="flex flex-wrap gap-1.5">
            ${comp.options.map(o => {
              const cur = o.elementId ? (Number(s.elements[o.elementId]?.control) || 0) : (Number((s.competencies.find(c => wizNorm(c.name) === wizNorm(o.name)) || {}).level) || 0);
              const picked = luState.compPicks.includes(o.key);
              return `<button type="button" onclick="luToggleComp('${escJs(o.key)}')" class="bw-lu-pill ${picked ? 'is-picked' : ''}" ${!picked && cur >= 4 && !o.elementId ? 'disabled title="Já está no máximo (4)"' : ''}>${esc(o.name)} <small>${picked ? `${cur} → ${cur + 1}` : `atual ${cur}`}</small></button>`;
            }).join('')}
          </div>
        </div>` : ''}
      ${rules.advantage && rules.advantage.category ? `
        <div class="bw-lu-sec">
          <div class="bw-lu-sec-title">🌟 Vantagem extra de ${esc(rules.advantage.category)}</div>
          ${advOpts.length ? `<select onchange="luState.advPicks=[this.value]; renderLevelUpModal()" class="sheet-input w-full text-xs">
              <option value="">— escolha —</option>
              ${advOpts.map(a => `<option value="${esc(a.name)}" ${luState.advPicks[0] === a.name ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
            </select>
            ${(() => { const a = advOpts.find(x => x.name === luState.advPicks[0]); return a ? `<p class="text-[11px] text-slate-400 mt-1">${esc((a.desc || '').slice(0, 260))}</p>` : ''; })()}`
            : `<p class="text-[11px] text-slate-400 italic">Nenhuma vantagem de ${esc(rules.advantage.category)} disponível no grimório (ou você já tem todas).</p>`}
        </div>` : ''}
      ${rules.masteryExp || extraNote ? `
        <div class="bw-lu-sec">
          <div class="bw-lu-sec-title">⚒️ Maestria</div>
          ${rules.masteryExp ? `<p class="text-[11px] text-emerald-300">+${rules.masteryExp} EXP de Maestria vão para os Pontos de Maestria livres (distribua na seção Maestrias).</p>` : ''}
          ${extraNote ? `<p class="text-[11px] text-amber-300">${esc(extraNote)}</p>` : ''}
        </div>` : ''}
      ${reminders.length ? `
        <div class="bw-lu-sec">
          <div class="bw-lu-sec-title">📜 Aplicar na ficha depois (com o Mestre)</div>
          <ul class="bw-lu-list">${reminders.map(l => `<li>${esc(l.replace(/^•\s*/, ''))}</li>`).join('')}</ul>
        </div>` : ''}
    `;
  }

  if (step === 'dice') {
    const offer = luDiceSwitchOffer();
    const base = luBaseDice();
    const cur = luCurrentDice();
    const locked = !!(luState.rolls.hp || luState.rolls.mp);
    const waiting = offer && luState.diceSwitch === null;
    const attrs = luProjectedAttrs();
    const divineOwned = sheetHasDivineResistance(s);
    const needDivine = luNeedsDivineRoll();
    const retro = pend ? computeRetroVitals(s.attributes, attrs, luState.to) : { hp: 0, mp: 0 };
    const mpBonus = pend && getSubclassRules(pend.obj).mpBonus ? roundHalf(getSubclassRules(pend.obj).mpBonus.calc(attrs)) : 0;
    const fails = pend ? luAfterChecksFailing(pend.obj) : [];
    const idleDice = (parts, extraD4) => parts.map(p => Array.from({ length: p.n }, () => `<div class="bw-die is-idle"><b>?</b><small>d${p.sides}</small></div>`).join('')).join('') + (extraD4 ? '<div class="bw-die is-idle"><b>?</b><small>d4</small></div>' : '');
    content = `
      <div class="bw-lu-sec">
        <div class="bw-lu-sec-title">🎲 Dados de crescimento</div>
        ${offer ? `
          <p class="text-[11px] text-slate-300 mb-1.5">A subclasse <strong class="text-purple-300">${esc(offer.title)}</strong> tem dados próprios. A escolha fica <strong>permanente</strong> no personagem até a próxima subclasse.</p>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" ${locked ? 'disabled' : ''} onclick="luSetDiceSwitch(false)" class="bw-lu-pill ${luState.diceSwitch === false ? 'is-picked' : ''}">Manter: ${esc(base.title)} <small>${diceLabel(base.hp)} HP • ${diceLabel(base.mp)} MP</small></button>
            <button type="button" ${locked ? 'disabled' : ''} onclick="luSetDiceSwitch(true)" class="bw-lu-pill ${luState.diceSwitch === true ? 'is-picked' : ''}">Trocar: ${esc(offer.title)} <small>${diceLabel(offer.hp)} HP • ${diceLabel(offer.mp)} MP</small></button>
          </div>
          ${waiting ? '<p class="text-[11px] text-amber-300 mt-1">👆 Escolha antes de rolar.</p>' : ''}`
          : `<p class="text-[11px] text-slate-300">${esc(cur.title)}: <strong>${diceLabel(cur.hp)} HP • ${diceLabel(cur.mp)} MP</strong> <span class="text-slate-500">(ficam assim até você pegar outra subclasse e escolher trocar)</span></p>`}
      </div>
      <div class="bw-lu-dicegrid ${waiting ? 'opacity-50' : ''}">
        <div class="bw-lu-dicebox is-hp">
          <div class="bw-lu-dicebox-title">❤️ Vida — ${diceLabel(cur.hp)}${divineOwned ? ' + 1d4 (Divine Resistance)' : ''} + mod. VIT (${formatMod(calcBitsWorldModifier(attrs.VIT))})</div>
          <div id="lu-tray-hp" class="bw-dice-tray">${luState.rolls.hp ? luSnapshotDiceTray(luState.rolls.hp) : idleDice(cur.hp, divineOwned)}</div>
          <div id="lu-result-hp">${renderRollResultHTML(luState.rolls.hp, 'hp')}</div>
          ${luState.rolls.hp ? '' : `<button type="button" onclick="luRoll('hp')" class="bw-roll-btn" ${waiting ? 'disabled' : ''}>🎲 Rolar HP</button>`}
        </div>
        <div class="bw-lu-dicebox is-mp">
          <div class="bw-lu-dicebox-title">💧 Mana — ${diceLabel(cur.mp)} + mod. MEN (${formatMod(calcBitsWorldModifier(attrs.MEN))})</div>
          <div id="lu-tray-mp" class="bw-dice-tray">${luState.rolls.mp ? luSnapshotDiceTray(luState.rolls.mp) : idleDice(cur.mp)}</div>
          <div id="lu-result-mp">${renderRollResultHTML(luState.rolls.mp, 'mp')}</div>
          ${luState.rolls.mp ? '' : `<button type="button" onclick="luRoll('mp')" class="bw-roll-btn" ${waiting ? 'disabled' : ''}>🎲 Rolar MP</button>`}
        </div>
      </div>
      ${needDivine ? `
        <div class="bw-lu-dicebox is-hp mt-2">
          <div class="bw-lu-dicebox-title">✨ Divine Resistance — +1d4 de HP por nível já passado (${luState.to}d4)</div>
          <div class="bw-dice-tray is-small">${luState.rolls.divine ? luSnapshotDiceTray(luState.rolls.divine) : Array.from({ length: luState.to }, () => '<div class="bw-die is-idle"><b>?</b><small>d4</small></div>').join('')}</div>
          ${luState.rolls.divine ? `<div class="bw-lu-result"><strong class="text-rose-300">= +${luState.rolls.divine.total} HP Máx</strong></div>` : `<button type="button" onclick="luRollDivine()" class="bw-roll-btn">🎲 Rolar ${luState.to}d4</button>`}
        </div>` : ''}
      ${!luState.rolls.hp && !luState.rolls.mp && !waiting ? `<div class="text-center mt-2"><button type="button" onclick="luRollBoth()" class="px-3 py-1.5 rounded mmo-btn text-amber-200 text-xs font-bold cursor-pointer">🎲🎲 Rolar os dois</button></div>` : ''}
      ${luState.rolls.hp && luState.rolls.mp ? (() => {
        const hpAfter = luHpMaxAfter();
        const mpAfter = roundHalf((Number(s.vitals.mpMax) || 0) + luState.rolls.mp.total + retro.mp + mpBonus);
        return `<p class="text-center text-xs text-emerald-300 mt-2 font-bold">HP Máx ${s.vitals.hpMax} → ${hpAfter}${retro.hp ? ` <span class="text-slate-400 font-normal">(inclui ${retro.hp > 0 ? '+' : ''}${retro.hp} retroativo)</span>` : ''} • MP Máx ${s.vitals.mpMax} → ${mpAfter}${retro.mp || mpBonus ? ` <span class="text-slate-400 font-normal">(${[retro.mp ? `${retro.mp > 0 ? '+' : ''}${retro.mp} retroativo` : '', mpBonus ? `+${mpBonus} ${esc(getSubclassRules(pend.obj).mpBonus.label)}` : ''].filter(Boolean).join(', ')})</span>` : ''}</p>`;
      })() : ''}
      ${fails.length ? `
        <div class="bw-lu-note is-warn mt-2">
          ⚠️ <strong>${esc(pend.obj.title)}</strong> pede, no momento da aquisição: ${esc(fails.join('; '))}.
          <div class="flex flex-wrap gap-2 mt-1.5">
            <button type="button" onclick="luDropSubAfterRoll()" class="px-3 py-1 rounded mmo-btn text-amber-200 text-xs font-bold cursor-pointer">⏭️ Seguir sem a subclasse</button>
            <label class="flex items-center gap-1.5 text-amber-300 cursor-pointer text-xs"><input type="checkbox" ${luState.ignorePrereq ? 'checked' : ''} onchange="luState.ignorePrereq=this.checked; renderLevelUpModal()"> Mestre libera mesmo assim</label>
          </div>
        </div>` : ''}
    `;
  }

  if (step === 'points') {
    const gains = computeLevelGains(s, luState.to, pend);
    const bonus = luPendingBonusSlots(pend);
    const proj = { ...s, attributes: luProjectedAttrs() };
    const exp = computeExpectedSlots(proj, bonus);
    const totals = { tech: 0, spell: 0, free: 0 };
    gains.forEach(g => { totals[g.kind] = (totals[g.kind] || 0) + g.amount; });
    const p = s.progression;
    const newVal = pend ? (isMythicClassObj(pend.obj) ? -1 : 0) : p.subclassValue + 1;
    const newNeed = pend ? getClassScore(pend.obj) : p.subclassNeed;
    content = `
      <div class="bw-lu-sec">
        <div class="bw-lu-sec-title">🎯 Pontos de Habilidade ganhos no Nível ${luState.to}</div>
        <div class="bw-lu-gains">
          ${gains.length ? gains.map((g, i) => `<div class="bw-lu-gain" style="animation-delay:${i * 0.18}s"><b>+${g.amount}</b><span>${pointKindLabel(g.kind, true)}</span><small>${esc(g.source)}${g.note ? ` • ${esc(g.note)}` : ''}</small></div>`).join('')
            : '<p class="text-[11px] text-slate-400 italic">Nenhum ponto de habilidade neste nível.</p>'}
        </div>
        <p class="text-[11px] text-slate-300 mt-1.5">Total para gastar depois: 🗡️ ${p.points.tech + totals.tech} • 🔮 ${p.points.spell + totals.spell} • ✨ ${p.points.free + totals.free}</p>
      </div>
      <div class="bw-lu-sec">
        <div class="bw-lu-sec-title">📦 Slots depois do Level Up</div>
        <div class="grid grid-cols-2 gap-2 text-[11px] font-mono">
          <div>🗡️ Técnicas: <strong>${exp.tech.length}</strong> previstos • ${countFilledSlots(s.techniques)} preenchidos • <strong class="text-emerald-300">${exp.tech.length - countFilledSlots(s.techniques)} livres</strong></div>
          <div>🔮 Magias: <strong>${exp.spell.length}</strong> previstos • ${countFilledSlots(s.spells)} preenchidos • <strong class="text-emerald-300">${exp.spell.length - countFilledSlots(s.spells)} livres</strong></div>
        </div>
        ${exp.any.length ? `<p class="text-[10px] text-slate-400">+${exp.any.length} slot livre (Técnica ou Magia) da classe.</p>` : ''}
        ${bonus.length ? `<p class="text-[11px] text-purple-300">Novo: ${bonus.map(b => `+1 ${b.kind === 'tech' ? 'Técnica' : 'Magia'} Rank ${b.rank}`).join(', ')}</p>` : ''}
      </div>
      <div class="bw-lu-sec">
        <div class="bw-lu-sec-title">⚜️ Valor de Subclasse</div>
        <p class="text-[11px] text-slate-300">${p.subclassValue} → <strong class="text-purple-300">${newVal}</strong> (precisa de ${newNeed})${pend ? ` — zerado ao adquirir ${esc(pend.obj.title)}${isMythicClassObj(pend.obj) ? ' (Mítica: −1)' : ''}` : ''}</p>
      </div>
    `;
  }

  if (step === 'summary') {
    const plan = luBuildPlan();
    content = `
      <div class="bw-lu-sec">
        <div class="bw-lu-sec-title">📋 Resumo do Level Up</div>
        <table class="bw-lu-table">
          <tr><td>Nível</td><td>${luState.from}</td><td>➜ <strong>${luState.to}</strong></td></tr>
          <tr><td>EXP</td><td>${s.info.exp}</td><td>➜ ${plan.exp}</td></tr>
          <tr><td>❤️ HP Máx</td><td>${s.vitals.hpMax}</td><td>➜ <strong class="text-rose-300">${plan.hpMax}</strong> (+${plan.hpGain}${plan.retro.hp || plan.divine || plan.raceHp ? `: dado ${plan.hpRoll}${plan.retro.hp ? `, retroativo ${formatMod(plan.retro.hp)}` : ''}${plan.divine ? `, Divine Resistance +${plan.divine}` : ''}${plan.raceHp ? `, raça +${plan.raceHp}` : ''}` : ''})</td></tr>
          <tr><td>💧 MP Máx</td><td>${s.vitals.mpMax}</td><td>➜ <strong class="text-cyan-300">${plan.mpMax}</strong> (+${plan.mpGain}${plan.retro.mp || plan.mpBonus ? `: dado ${plan.mpRoll}${plan.retro.mp ? `, retroativo ${formatMod(plan.retro.mp)}` : ''}${plan.mpBonus ? `, ${esc(plan.mpBonusLabel)} +${plan.mpBonus}` : ''}` : ''})</td></tr>
          <tr><td>🎲 Dados</td><td colspan="2">${esc(plan.diceAfter)}${pend && luState.diceSwitch === true ? ' <em class="text-purple-300">(trocados: ficam até a próxima subclasse)</em>' : ''}</td></tr>
          ${plan.attrChanges.map(c => `<tr><td>💪 ${c.k}</td><td>${c.from}</td><td>➜ ${c.to}</td></tr>`).join('')}
          ${plan.paChanges.map(c => `<tr><td>⚡ ${c.label}</td><td>${c.from}</td><td>➜ ${c.to}</td></tr>`).join('')}
          <tr><td>🎯 Pontos</td><td colspan="2">${plan.gains.length ? plan.gains.map(g => `+${g.amount} ${pointKindLabel(g.kind)}`).join(', ') : '—'}</td></tr>
          <tr><td>⚜️ Valor Subclasse</td><td>${s.progression.subclassValue}</td><td>➜ ${plan.subclassValue} / ${plan.subclassNeed}</td></tr>
          ${pend ? `<tr><td>⚜️ Subclasse</td><td colspan="2"><strong class="text-purple-300">${esc(pend.obj.title)}</strong></td></tr>` : ''}
          ${plan.skillsAdd.length ? `<tr><td>✦ Habilidades</td><td colspan="2">${plan.skillsAdd.map(x => esc(x.label)).join(', ')}</td></tr>` : ''}
          ${plan.bonusSlots.length ? `<tr><td>📦 Slots</td><td colspan="2">${plan.bonusSlots.map(b => `+1 ${b.kind === 'tech' ? 'Técnica' : 'Magia'} ${b.rank}`).join(', ')}</td></tr>` : ''}
          ${plan.comps.length ? `<tr><td>🎯 Competências</td><td colspan="2">${plan.comps.map(n => `+1 ${esc(n)}`).join(', ')}</td></tr>` : ''}
          ${plan.advs.length ? `<tr><td>🌟 Vantagem</td><td colspan="2">${plan.advs.map(esc).join(', ')}</td></tr>` : ''}
          ${plan.masteryExp ? `<tr><td>⚒️ Maestria</td><td colspan="2">+${plan.masteryExp} EXP (Pontos de Maestria livres)</td></tr>` : ''}
        </table>
        <p class="text-[10px] text-slate-400 mt-1">Dá para desfazer pelo botão "↩ Desfazer último Level Up" na ficha.</p>
      </div>
    `;
  }

  const isLast = luState.stepIdx === steps.length - 1;
  body.innerHTML = `
    <div class="px-4 py-2.5 mmo-titlebar-gold flex items-center justify-between">
      <h3 class="font-display font-bold text-sm text-amber-300">⬆️ Level Up — ${esc(s.info.name || 'Sem Nome')}</h3>
      <button type="button" onclick="closeLevelUpModal()" class="w-7 h-7 rounded mmo-btn text-slate-200 text-xs cursor-pointer">✕</button>
    </div>
    <div class="bw-lu-steps">
      ${steps.map((st, i) => `<span class="${i === luState.stepIdx ? 'is-current' : (i < luState.stepIdx ? 'is-done' : '')}">${i + 1}. ${stepNames[st]}</span>`).join('')}
    </div>
    <div class="bw-lu-body">${content}</div>
    <div class="bw-lu-foot">
      <button type="button" onclick="${luState.stepIdx === 0 ? 'closeLevelUpModal()' : 'luGo(-1)'}" class="px-3 py-1.5 rounded mmo-btn text-slate-200 text-xs cursor-pointer" ${step === 'dice' && (luState.rolls.hp || luState.rolls.mp) ? 'disabled title="Os dados já foram rolados"' : ''}>${luState.stepIdx === 0 ? 'Cancelar' : '← Voltar'}</button>
      ${luState.from >= MAX_CHAR_LEVEL ? '' : (isLast
        ? `<button type="button" onclick="confirmLevelUp()" class="px-4 py-1.5 rounded mmo-btn-gold font-bold text-xs cursor-pointer">✅ Confirmar Level Up</button>`
        : `<button type="button" onclick="luGo(1)" class="px-4 py-1.5 rounded mmo-btn-gold font-bold text-xs cursor-pointer">Avançar →</button>`)}
    </div>
  `;
}

function luBuildPlan() {
  const s = playerSheet;
  const p = s.progression;
  const pend = luPendingSub();
  const newAttrs = luProjectedAttrs();
  const retro = pend ? computeRetroVitals(s.attributes, newAttrs, luState.to) : { hp: 0, mp: 0, levels: 0 };
  const rules = pend ? getSubclassRules(pend.obj) : null;
  const mpBonus = rules && rules.mpBonus ? roundHalf(rules.mpBonus.calc(newAttrs)) : 0;
  const divine = luState.rolls.divine?.total || 0;
  const hpRoll = luState.rolls.hp?.total || 0;
  const mpRoll = luState.rolls.mp?.total || 0;
  const raceHp = getSheetRaceHpPerLevel(s); // Esqueleto: +1 HP por nível
  const hpGain = roundHalf(hpRoll + retro.hp + divine + raceHp);
  const mpGain = roundHalf(mpRoll + retro.mp + mpBonus);
  const attrChanges = BW_ATTR_KEYS.filter(k => (Number(newAttrs[k]) || 0) !== (Number(s.attributes[k]) || 0)).map(k => ({ k, from: s.attributes[k], to: newAttrs[k] }));
  const before = paFormulas(s.attributes);
  const after = paFormulas(newAttrs);
  const paChanges = [];
  [['paMax', 'PA Máx'], ['paInit', 'PA Inicial'], ['paRegen', 'PA Regen']].forEach(([key, label]) => {
    const d = after[key] - before[key];
    if (d) paChanges.push({ key, label, from: s.vitals[key], to: (Number(s.vitals[key]) || 0) + d });
  });
  const gains = computeLevelGains(s, luState.to, pend);
  const skillsAdd = pend ? subclassSkillChanges(s, pend.obj, luState.skillPicks) : [];
  const comp = pend ? getSubclassCompOptions(pend.obj) : { options: [] };
  return {
    exp: Math.max(0, (Number(s.info.exp) || 0) - EXP_PER_LEVEL),
    hpRoll, mpRoll, retro, mpBonus, mpBonusLabel: rules?.mpBonus?.label || '', divine, raceHp,
    hpGain, mpGain,
    hpMax: roundHalf((Number(s.vitals.hpMax) || 0) + hpGain),
    mpMax: roundHalf((Number(s.vitals.mpMax) || 0) + mpGain),
    newAttrs, attrChanges, paChanges, gains, skillsAdd,
    comps: luState.compPicks.map(k => comp.options.find(o => o.key === k)?.name).filter(Boolean),
    advs: luState.advPicks.filter(Boolean),
    masteryExp: rules?.masteryExp || 0,
    diceAfter: luCurrentDice().title,
    bonusSlots: luPendingBonusSlots(pend),
    subclassValue: pend ? (isMythicClassObj(pend.obj) ? -1 : 0) : (Number(p.subclassValue) || 0) + 1,
    subclassNeed: pend ? getClassScore(pend.obj) : p.subclassNeed
  };
}

function confirmLevelUp() {
  if (!luState) return;
  for (const st of luSteps().slice(0, -1)) {
    const err = luValidateStep(st);
    if (err) { showToast(err, 'warning'); return; }
  }
  const s = playerSheet;
  const p = s.progression;
  const pend = luPendingSub();
  const plan = luBuildPlan();

  const snapshot = JSON.parse(JSON.stringify(s));
  if (snapshot.progression) delete snapshot.progression.undo;
  p.undo = { fromLevel: luState.from, data: snapshot };

  s.info.level = luState.to;
  s.info.exp = plan.exp;
  plan.gains.forEach(g => { p.points[g.kind] = (Number(p.points[g.kind]) || 0) + g.amount; });
  plan.paChanges.forEach(c => { s.vitals[c.key] = c.to; });

  let notes = [];
  if (pend) {
    // Mesmo motor do Gerador: classe, slots, skills, atributos, competências, vantagem, maestria, dados
    const res = applySubclassAcquisition(s, pend.obj, luSubclassChoices(), luState.to);
    notes = res.notes;
  } else {
    p.subclassValue = plan.subclassValue;
    p.subclassNeed = plan.subclassNeed;
    p.valueEstimated = false;
    BW_ATTR_KEYS.forEach(k => { s.attributes[k] = plan.newAttrs[k]; });
  }
  if (!pend || luState.diceSwitch !== true) p.diceSource = luBaseDice().title;

  s.vitals.hpMax = plan.hpMax;
  s.vitals.hpCur = roundHalf((Number(s.vitals.hpCur) || 0) + plan.hpGain);
  s.vitals.mpMax = plan.mpMax;
  s.vitals.mpCur = roundHalf((Number(s.vitals.mpCur) || 0) + plan.mpGain);

  p.log.push({
    from: luState.from, to: luState.to,
    date: new Date().toLocaleDateString('pt-BR'),
    hp: { label: luState.rolls.hp.label, faces: luState.rolls.hp.faces.map(f => f.value), mod: luState.rolls.hp.mod, total: plan.hpGain, roll: plan.hpRoll, retro: plan.retro.hp, divine: plan.divine },
    mp: { label: luState.rolls.mp.label, faces: luState.rolls.mp.faces.map(f => f.value), mod: luState.rolls.mp.mod, total: plan.mpGain, roll: plan.mpRoll, retro: plan.retro.mp, bonus: plan.mpBonus },
    points: plan.gains.map(g => ({ kind: g.kind, amount: g.amount, source: g.source })),
    subclass: pend ? pend.obj.title : '',
    notes
  });

  const to = luState.to;
  closeLevelUpModal();
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`🎉 ${s.info.name || 'Personagem'} chegou ao Nível ${to}! +${plan.hpGain} HP • +${plan.mpGain} MP${pend ? ` • Subclasse ${pend.obj.title}` : ''}`, 'success');
}

function undoLastLevelUp() {
  const p = playerSheet.progression;
  if (!p || !p.undo) return;
  showConfirmModal({
    title: '↩ Desfazer Level Up',
    message: `Voltar a ficha para o Nível ${p.undo.fromLevel}, exatamente como estava antes do último Level Up? Mudanças feitas na ficha depois disso também serão desfeitas.`,
    confirmText: 'Desfazer',
    onConfirm: () => {
      const restored = ensureSheetStructure(p.undo.data);
      Object.keys(playerSheet).forEach(k => delete playerSheet[k]);
      Object.assign(playerSheet, restored);
      savePlayerSheet();
      renderCharacterSheetView();
      showToast('↩ Level Up desfeito.', 'info');
    }
  });
}
