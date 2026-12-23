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

// Nível de uma maestria na ficha (Leigo 0, Iniciante 1 … Avançado 4); não tem = −1
function sheetMasteryLevel(sheet, name) {
  const key = normClassTitle(name);
  const m = (sheet.masteries || []).find(x => normClassTitle(x.name) === key);
  return m ? (Number(m.level) || 0) : -1;
}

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
  return BW.core.texto.norm(t)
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
    return BW.core.sorteio.d(n);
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
  // Sem "Valor de Subclasse: N" escrito: Especialização/Título/Bênção 4, as outras 3 (dez/2026: +1 em todas)
  if (!obj) return 3;
  const md = obj.mechanicalData?.progression;
  if (md && typeof md.score === 'number') return md.score;
  const st = obj.stats || '';
  const m = st.match(/Valor de Subclasse:\s*(\d+)/i) || st.match(/\bScore(?: de Classe)?:\s*(\d+)/i);
  if (m) return Number(m[1]);
  const txt = `${obj.category || ''} ${obj.badge || ''}`;
  if (/especializa|t[ií]tulo|b[êe]n[çc][ãa]o/i.test(txt)) return 4;
  return 3;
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

// ---------- subclasse nova sem regra no código: lê do texto do livro ----------
// As subclasses de BUILTIN_SUBCLASS_RULES (e mechanicalData.progression) continuam valendo primeiro.
const SUB_ORDINAIS = { primeiro: 1, segundo: 2, terceiro: 3, quarto: 4, quinto: 5, sexto: 6, setimo: 7, oitavo: 8, nono: 9, decimo: 10 };
const SUB_ATTR = '(?:FOR|VIT|AGI|DES|INT|MEN|CON|SOR)';
const subLinha = (obj, re) => statLines(obj).map(l => l.replace(/^[•\-\s]*/, '')).find(l => re.test(l)) || '';
const subCorpo = l => l.slice(l.indexOf(':') + 1).trim();

// "Slots: +1 slot de Técnica Rank D" | "+1 Slot de Magia Rank D" | "+1 slot de Técnica ou de Magia de Rank D"
// | "Se veio de linhagem Física ganha +1 Slot de Magia (e vice-versa)" / "caso a classe anterior seja…" → pela linhagem
function parseSubclassSlots(obj) {
  const linha = subLinha(obj, /^(Slots|Espa[çc]os)/i);
  if (!linha) return [];
  const corpo = subCorpo(linha);
  const out = [];
  const re = /(\d+)\s*slots?\s*de\s*(t[ée]cnica\s*ou\s*(?:de\s*)?magia|magia\s*ou\s*(?:de\s*)?t[ée]cnica|t[ée]cnica|magia)\s*(?:de\s*)?(?:Rank\s*)?([FEDCBAS])\b/gi;
  const pelaLinhagem = /linhagem|classe anterior|vice-?versa/i.test(corpo);
  let m;
  while ((m = re.exec(corpo))) {
    const kind = pelaLinhagem ? 'lineage' : (/ou/i.test(m[2]) ? 'choice' : (/magia/i.test(m[2]) ? 'spell' : 'tech'));
    for (let i = 0; i < Number(m[1]); i++) out.push({ kind, rank: m[3].toUpperCase() });
    if (pelaLinhagem) break; // "e vice-versa" descreve o mesmo slot
  }
  return out;
}

// "Pontos de Habilidade: +1 ponto de Técnica no momento de aquisição. Depois, +1 ponto livre no segundo
// nível e quarto nível após adquirir" → rel 1 (aquisição), rel 2 e rel 4. "N níveis depois" → rel 1+N.
function parseSubclassPoints(obj) {
  const linha = subLinha(obj, /^Pontos\b/i) || subLinha(obj, /^Slots\s*&\s*Pontos/i);
  if (!linha) return [];
  const out = [];
  subCorpo(linha).split(/(?=\+\s*\d+\s*pontos?)/i).forEach(trecho => {
    const q = trecho.match(/^\+\s*(\d+)\s*pontos?\b(.*)$/is);
    if (!q) return;
    const amount = Number(q[1]);
    const resto = q[2];
    const kind = /t[ée]cnica/i.test(resto) ? 'tech' : (/magia/i.test(resto) ? 'spell' : 'free');
    const rels = [];
    if (/aquisi|adquirir|imediat/i.test(resto) && !/(ap[óo]s|depois de)\s+adquirir/i.test(resto)) rels.push(1);
    const norm = BW.core.texto.norm(resto);
    Object.entries(SUB_ORDINAIS).forEach(([w, n]) => { if (new RegExp(`\\b${w}\\s+n[ií]vel`).test(norm)) rels.push(n); });
    (resto.match(/(\d+)\s*[ºo°]\s*n[ií]vel/gi) || []).forEach(x => rels.push(Number(x.match(/\d+/)[0])));
    const depois = resto.match(/(\d+)\s*n[ií]veis\s*depois/i);
    if (depois) rels.push(1 + Number(depois[1]));
    [...new Set(rels)].filter(r => r >= 1 && r <= MAX_CHAR_LEVEL).sort((a, b) => a - b)
      .forEach(rel => out.push({ rel, kind, amount, note: rel === 1 ? 'Ao adquirir' : `${rel}º nível da subclasse` }));
  });
  return out;
}

// "Pré-requisitos: Maestria em Armas de Arremesso nível 1 ou mais e 10 de FOR e DES" | "INT e MEN de valor 9 ou mais"
// | "FOR 10 ou mais". O que não dá para conferir sozinho fica como lembrete (manualPrereq).
function parseSubclassPrereqs(obj) {
  const linha = subLinha(obj, /^Pr[ée]-?requisitos?/i);
  if (!linha) return { checks: [], manual: '' };
  const corpo = subCorpo(linha).replace(/\.$/, '');
  const checks = [];
  const minimos = {}; // atributo → { min, pos }: pos = onde aparece no texto (os checks seguem a ordem do livro)
  const addAttrs = (lista, min, pos) => (lista.match(new RegExp(SUB_ATTR, 'gi')) || []).forEach((k, i) => {
    k = k.toUpperCase();
    minimos[k] = { min: Math.max(minimos[k]?.min || 0, min), pos: Math.min(minimos[k]?.pos ?? Infinity, pos + i / 100) };
  });
  const grupo = `(${SUB_ATTR}(?:\\s*(?:,|e|/)\\s*${SUB_ATTR}\\b)*)`;
  let m;
  const reNumDe = new RegExp(`(\\d+)\\s*(?:de|em)\\s*${grupo}`, 'gi');
  while ((m = reNumDe.exec(corpo))) addAttrs(m[2], Number(m[1]), m.index);
  const reOuMais = new RegExp(`${grupo}\\s*(?:de\\s*valor\\s*)?(\\d+)\\s*ou\\s*mais`, 'gi');
  while ((m = reOuMais.exec(corpo))) addAttrs(m[1], Number(m[2]), m.index);
  Object.entries(minimos).forEach(([k, { min, pos }]) => checks.push({ pos, label: `${k} ${min} ou mais`, test: s => (Number(s.attributes[k]) || 0) >= min }));
  const reMae = /Maestria\s+(?:em|de)\s+(.+?)\s+n[íi]vel\s+(\d+)/gi;
  while ((m = reMae.exec(corpo))) {
    const nome = m[1].trim(), min = Number(m[2]);
    checks.push({ pos: m.index, label: `Maestria em ${nome} nível ${min} ou mais`, test: s => sheetMasteryLevel(s, nome) >= min });
  }
  checks.sort((a, b) => a.pos - b.pos).forEach(c => delete c.pos);
  // Lembrete só quando sobra algo que não virou conferência automática
  const sobra = [reNumDe, reOuMais, reMae].reduce((t, re) => t.replace(new RegExp(re.source, 'gi'), ' '), corpo)
    .replace(/\b(ter|ou mais|de valor|e|ou|em|de)\b|[,.;:()]/gi, ' ').trim();
  return { checks, manual: /[a-zà-ú]{3,}/i.test(sobra) ? corpo : '' };
}

function getSubclassRules(obj) {
  const builtin = getBuiltinSubclassRules(obj) || {};
  const md = obj?.mechanicalData?.progression || {};
  const texto = getBuiltinSubclassRules(obj) ? null : parseSubclassPrereqs(obj);
  return {
    points: Array.isArray(md.points) ? md.points.filter(p => p.rel) : (builtin.points || parseSubclassPoints(obj)),
    slots: Array.isArray(md.slots) ? md.slots : (builtin.slots || parseSubclassSlots(obj)),
    diceOptional: !!builtin.diceOptional,
    prereqChecks: builtin.prereqChecks || (texto ? texto.checks : []),
    manualPrereq: builtin.manualPrereq || (texto ? texto.manual : ''),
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
    compLine: parseSubclassCompLine(obj),
    sources: parseSubclassSources(obj)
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

// "Habilidades Fonte: +1 Habilidade fonte à escolha do jogador" → 1 (Fontes que o jogador escolhe)
function parseSubclassSources(obj) {
  const line = statLines(obj).find(l => /^•?\s*habilidades?\s+fontes?\s*:/i.test(l)) || '';
  const m = line.match(/\+\s*(\d+)/);
  return m ? Number(m[1]) : 0;
}

// Fontes do grimório que a ficha ainda não tem
function subclassSourceOptions(sheet) {
  return getGrimoireCatalog().sourceSkills.filter(sk => !(sheet.sourceSkills || []).some(x => x.name === sk.name));
}

// "Competências (escolha 2): +1 Percepção, +1 Religião..." → { count, text }
function parseSubclassCompLine(obj) {
  const line = statLines(obj).find(l => /compet[eê]ncias?\s*\(\s*escolh/i.test(l)) || '';
  const m = line.match(/escolh[ae]\s*(\d+)\s*\)\s*:?\s*(.*)$/i);
  return m ? { count: Number(m[1]), text: m[2] } : null;
}

function getSubclassCompOptions(obj) {
  const cl = getSubclassRules(obj).compLine;
  if (!cl) return { count: 0, options: [] };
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
// ch = { slotChoice, skillPicks:[i], freeAttr:{K:n}, compPicks:[key], advPicks:[nome], srcPicks:[nome], diceSwitch:bool }
// Muda a ficha: classe, slots, habilidades, atributos, competências, vantagem, maestria e dados.
// Devolve o que o chamador ainda precisa somar no HP/MP (retroativo e bônus de MP).
function applySubclassAcquisition(sheet, obj, ch, L) {
  ensureSheetProgression(sheet);
  const p = sheet.progression;
  const rules = getSubclassRules(obj);
  const notes = [];
  const attrsBefore = { ...sheet.attributes };
  const percBefore = getSheetCompLevel(sheet, 'Percepção');
  const defBaseBefore = sheetSkillDefBase(sheet);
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
  if ((ch.compPicks || []).some(k => String(k).startsWith('ctrl:'))) syncElementalControlCompetencies(sheet);

  // DEF/ESQ/PP/Deslocamento acompanham os atributos e a Percepção novos
  const sec = applySecondaryStatsDelta(sheet, attrsBefore, percBefore, defBaseBefore);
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

  // Habilidades Fonte escolhidas (ex.: Pitcher +1)
  (ch.srcPicks || []).filter(Boolean).slice(0, rules.sources).forEach(name => {
    const sk = getGrimoireCatalog().sourceSkills.find(x => x.name === name);
    if (!Array.isArray(sheet.sourceSkills)) sheet.sourceSkills = [];
    if (sk && !sheet.sourceSkills.some(x => x.name === sk.name)) {
      sheet.sourceSkills.push({ name: sk.name, category: sk.category || 'Fonte', icon: sk.icon || '', desc: sk.desc || '' });
      notes.push(`Fonte ${sk.name}`);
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
  p.subclassValue = subclassValueAfter(sheet, obj);
  p.subclassNeed = getClassScore(obj);
  p.valueEstimated = false;

  const retro = computeRetroVitals(attrsBefore, sheet.attributes, L);
  const mpBonus = rules.mpBonus ? roundHalf(rules.mpBonus.calc(sheet.attributes)) : 0;
  if (extra) notes.push(extra);
  return { attrsBefore, retro, mpBonus, mpBonusLabel: rules.mpBonus?.label || '', notes };
}

// ---------- Valor de Subclasse ----------
// Cada subclasse custa o próprio Valor ("Valor de Subclasse: 2"). Adquirir gasta esse custo do
// Valor que o personagem tem NESTE nível (o de antes + 1); Mítica tira mais 1.
function subclassValueAfter(sheet, obj) {
  const atual = (Number(sheet.progression?.subclassValue) || 0) + 1;
  const piso = isMythicClassObj(obj) ? -1 : 0;
  return Math.max(piso, atual - getClassScore(obj) + piso);
}

// Subclasses do grimório que um Valor já paga (sem rascunho, sem as que não se repetem e já tem)
function subclassesInReach(sheet, valor) {
  const tem = t => (sheet.progression?.classes || []).some(c => normClassTitle(c.title) === normClassTitle(t));
  return getGrimoireCatalog().subclasses.filter(sc => isPlayableSubclass(sc, 4)
    && !(tem(sc.title) && !getSubclassRules(sc).repeatable)
    && getClassScore(sc) <= valor);
}

// ---------- estrutura de progressão na ficha ----------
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

  const canReadCatalog = typeof appData !== 'undefined' && appData && Array.isArray(appData.sections);
  if (!Array.isArray(p.classes)) {
    p.classes = [];
    if (sheet.info.mainClass) p.classes.push({ title: sheet.info.mainClass, kind: 'main', level: 1 });
    String(sheet.info.subclasses || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).forEach(t => {
      const lv = t.match(/n[ií]?v\.?\s*(\d+)/i);
      p.classes.push({ title: t.replace(/\(.*?\)/g, '').trim(), kind: 'sub', level: lv ? Number(lv[1]) : null });
    });
  }
  // subclassNeed não decide mais nada (cada subclasse tem o próprio custo), mas a falta dele marca
  // uma ficha de antes do Valor de Subclasse: só então o Valor é estimado. Por isso continua sendo gravado.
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

function countFilledSlots(list) { return BW.core.slotsPreenchidos(list); }

function slotSummaryText(expected, list, extraAny) { return BW.core.resumoSlots(expected, list, extraAny); }

function paFormulas(a) { return BW.core.formulasPA(a); }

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
    srcPicks: [],
    diceSwitch: null, // null = ainda não respondeu; true = troca pelos dados da subclasse nova
    diceSource: p.diceSource || (mainFound ? mainFound.obj.title : ''),
    rolls: { hp: null, mp: null, divine: null },
    rolling: false
  };
  renderLevelUpModal();
}

function closeLevelUpModal() {
  BW.ui.janela.fechar('levelup-modal');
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
  return subclassesInReach(playerSheet, (Number(playerSheet.progression.subclassValue) || 0) + 1).length > 0;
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
    const opts = luSkillOptionsFor(playerSheet, pend.obj);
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
    const nFontes = Math.min(getSubclassRules(pend.obj).sources, subclassSourceOptions(s).length);
    if (nFontes && new Set(luState.srcPicks.filter(Boolean)).size < nFontes) return `Escolha ${nFontes} Habilidade(s) Fonte da subclasse.`;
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
// Pode pegar esta subclasse? Regra única do Level Up e do Gerador.
//   valor: Valor de Subclasse disponível na aquisição · ctx: { hpMaxAfter } para os testes "depois do nível"
//   → { ok, reasons, pending, jaPossui, semValor }
function subclassEligibility(s, obj, { valor = Number(s.progression.subclassValue) || 0, ctx = null } = {}) {
  const reasons = [];
  const pending = [];
  const rules = getSubclassRules(obj);
  const owned = (s.progression.classes || []).some(c => normClassTitle(c.title) === normClassTitle(obj.title));
  const jaPossui = owned && !rules.repeatable;
  if (jaPossui) reasons.push('já possui esta subclasse');
  const semValor = getClassScore(obj) > valor;
  if (semValor) reasons.push(`custa ${getClassScore(obj)} de Valor de Subclasse (você terá ${valor})`);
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
  return { ok: reasons.length === 0, reasons, pending, jaPossui, semValor };
}

// Level Up: durante a subida o Valor já conta o nível novo (+1)
function luEligibility(obj, ctx) {
  const s = playerSheet;
  return subclassEligibility(s, obj, { valor: (Number(s.progression.subclassValue) || 0) + (luState ? 1 : 0), ctx });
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
  const strip = BW.core.texto.norm;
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
    srcPicks: [...new Set(luState.srcPicks.filter(Boolean))],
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
  luState.srcPicks = [];
  luState.diceSwitch = null;
  renderLevelUpModal();
}

function luSkipSub() {
  luState.subId = '';
  luState.skipSub = true;
  luState.diceSwitch = null;
  luState.compPicks = [];
  luState.advPicks = [];
  luState.srcPicks = [];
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
  document.querySelectorAll('#levelup-modal [data-lu-trava]').forEach(b => { b.disabled = true; });
  const tray = document.getElementById(`lu-tray-${kind}`);
  const resultEl = document.getElementById(`lu-result-${kind}`);
  if (tray) {
    tray.innerHTML = faces.map(f => BW.ui.dados.html(f.sides, f.value, { estado: 'rolando', tamanho: tray.classList.contains('is-pequena') ? 'p' : 'm' })).join('');
  }
  if (resultEl) resultEl.innerHTML = '<p class="lu-resultado">Rolando…</p>';
  const fim = () => {
    luState.rolls[kind] = result;
    luState.rolling = false;
    renderLevelUpModal();
  };
  if (tray) BW.ui.dados.animar(tray.querySelectorAll('.dado'), { duracao: Math.max(500, 1100 - (faces.length - 1) * 120), intervalo: 120, aoFim: () => setTimeout(fim, 60) });
  else fim();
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

// Desenho da janela: js/screens/levelup.js
function renderLevelUpModal() { BW.telas.levelup.render(); }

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
    srcs: [...new Set(luState.srcPicks.filter(Boolean))],
    masteryExp: rules?.masteryExp || 0,
    diceAfter: luCurrentDice().title,
    bonusSlots: luPendingBonusSlots(pend),
    subclassValue: pend ? subclassValueAfter(s, pend.obj) : (Number(p.subclassValue) || 0) + 1,
    subclassNeed: pend ? getClassScore(pend.obj) : p.subclassNeed
  };
}

// Aplica na ficha o plano do Level Up (luBuildPlan): guarda o "desfazer", sobe o nível,
// pontos, PA, subclasse (ou Valor de Subclasse e atributos), HP/MP e o registro.
// Só dados: quem chama valida, grava, desenha e avisa.
// lv: { from, to, rolls, pend, subChoices, diceSwitch, baseDice() → título do dado base }
function applyLevelUpPlan(s, plan, lv) {
  const p = s.progression;
  const pend = lv.pend;
  const snapshot = JSON.parse(JSON.stringify(s));
  if (snapshot.progression) delete snapshot.progression.undo;
  p.undo = { fromLevel: lv.from, data: snapshot };

  s.info.level = lv.to;
  s.info.exp = plan.exp;
  plan.gains.forEach(g => { p.points[g.kind] = (Number(p.points[g.kind]) || 0) + g.amount; });
  plan.paChanges.forEach(c => { s.vitals[c.key] = c.to; });

  let notes = [];
  if (pend) {
    // Mesmo motor do Gerador: classe, slots, skills, atributos, competências, vantagem, maestria, dados
    const res = applySubclassAcquisition(s, pend.obj, lv.subChoices, lv.to);
    notes = res.notes;
  } else {
    p.subclassValue = plan.subclassValue;
    p.subclassNeed = plan.subclassNeed;
    p.valueEstimated = false;
    BW_ATTR_KEYS.forEach(k => { s.attributes[k] = plan.newAttrs[k]; });
  }
  if (!pend || lv.diceSwitch !== true) p.diceSource = lv.baseDice(); // lido depois da subclasse entrar na ficha

  s.vitals.hpMax = plan.hpMax;
  s.vitals.hpCur = roundHalf((Number(s.vitals.hpCur) || 0) + plan.hpGain);
  s.vitals.mpMax = plan.mpMax;
  s.vitals.mpCur = roundHalf((Number(s.vitals.mpCur) || 0) + plan.mpGain);

  p.log.push({
    from: lv.from, to: lv.to,
    date: new Date().toLocaleDateString('pt-BR'),
    hp: { label: lv.rolls.hp.label, faces: lv.rolls.hp.faces.map(f => f.value), mod: lv.rolls.hp.mod, total: plan.hpGain, roll: plan.hpRoll, retro: plan.retro.hp, divine: plan.divine },
    mp: { label: lv.rolls.mp.label, faces: lv.rolls.mp.faces.map(f => f.value), mod: lv.rolls.mp.mod, total: plan.mpGain, roll: plan.mpRoll, retro: plan.retro.mp, bonus: plan.mpBonus },
    points: plan.gains.map(g => ({ kind: g.kind, amount: g.amount, source: g.source })),
    subclass: pend ? pend.obj.title : '',
    notes
  });
}

function confirmLevelUp() {
  if (!luState) return;
  for (const st of luSteps().slice(0, -1)) {
    const err = luValidateStep(st);
    if (err) { showToast(err, 'warning'); return; }
  }
  const s = playerSheet;
  const pend = luPendingSub();
  const plan = luBuildPlan();
  applyLevelUpPlan(s, plan, {
    from: luState.from, to: luState.to, rolls: luState.rolls, pend,
    subChoices: pend ? luSubclassChoices() : null, diceSwitch: luState.diceSwitch, baseDice: () => luBaseDice().title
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
