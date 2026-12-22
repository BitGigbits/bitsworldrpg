// =========================================================================
// NÚCLEO DE CRIAÇÃO DE PERSONAGEM — usado pelo Wizard E pelo Gerador.
//
//   escolhas ("choices")  →  getCreationIssues()  →  buildCharacterSheetFromChoices()
//
// O Wizard monta as escolhas com o jogador; o Gerador monta as escolhas
// sozinho (pelo arquétipo). Os dois passam pela MESMA validação e pela MESMA
// montagem da ficha, então um personagem gerado segue exatamente as regras
// de um personagem feito à mão. Nada aqui lê variáveis globais de tela.
//
// Formato das escolhas:
//   name, player, sex, age, height, work, bond, goals,
//   raceId, subraceIdx ('' = nenhuma), baseRaceId (Morto-Vivo), classId,
//   allocations {FOR..SOR: 8|5|3|1},
//   socialDice {Labia..Psique: 1..4}, socialHigh [3 chaves com +1], socialRerolled,
//   socialBonusPicks [chave por ponto social da raça] (social {..} = formato antigo),
//   birthResists [elId], birthWeaknesses [elId],
//   selectedAdvantageIdx, classAdvantages [advIdx],
//   selectedComps [{idx, level}] (5, ou mais com Iniciante extra da raça), classCompPicks [optionKey],
//   raceCompPicks [optionKey por competência "à escolha" da raça],
//   selectedMasteries [mastIdx], selectedSources [srcIdx],
//   selectedRaceChoiceSkillIdx, selectedClassChoiceSkillIdx ('' = ainda não escolhida)
// =========================================================================
const CHAR_ATTR_KEYS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
const CHAR_SOCIAL_KEYS = ['Labia', 'Enganacao', 'Intimidacao', 'Aparencia', 'Psique'];
const CHAR_SOCIAL_LABELS = { Labia: 'Lábia', Enganacao: 'Enganação', Intimidacao: 'Intimidação', Aparencia: 'Aparência', Psique: 'Psique' };
const CREATION_ATTR_POOL = [8, 8, 5, 5, 3, 3, 1, 1]; // dois +8, dois +5, dois +3, dois +1
const WIZ_CREATION_COMP_LEVELS = [2, 2, 1, 1, 1];    // 2 Amadoras (+2) e 3 Iniciantes (+1)
const WIZ_CREATION_MASTERIES = 1;                    // Combate Desarmado + 1 Iniciante (+ extras da classe)
const SOCIAL_MAX = 6;

// ---------------- utilitários ----------------
function wizNorm(s) {
  return BW.core.texto.chave(s);
}

function pickRandom(arr) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

// Fisher–Yates (embaralhamento sem viés — "sort(() => Math.random() - 0.5)" é enviesado)
function shuffleCopy(arr) {
  const a = [...(arr || [])];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const d4 = () => BW.core.sorteio.d(4);

// Atributos sociais iniciais: 5 dados d4; três recebem +1 (1d4+1) e dois −2 (1d4−2).
// O jogador escolhe quais três são os altos e pode rerrolar 1 dado. Máximo inicial +6.
//   socialDice {Labia..Psique: 1..4}, socialHigh [3 chaves], socialRerolled bool
function rollSocialDice() {
  const out = {};
  CHAR_SOCIAL_KEYS.forEach(k => { out[k] = d4(); });
  return out;
}

function socialFromDice(dice, high) {
  const out = {};
  CHAR_SOCIAL_KEYS.forEach(k => {
    const d = Number(dice?.[k]) || 0;
    out[k] = d ? d + ((high || []).includes(k) ? 1 : -2) : 0;
  });
  return out;
}

// Para o Gerador: rola e põe os altos nas prioridades do arquétipo
function rollCreationSocial(priority) {
  const order = priority && priority.length ? [...priority] : shuffleCopy(CHAR_SOCIAL_KEYS);
  const dice = rollSocialDice();
  const high = order.filter(k => CHAR_SOCIAL_KEYS.includes(k)).slice(0, 3);
  return { dice, high, social: socialFromDice(dice, high) };
}

// Pontos sociais da raça que o jogador distribui (pode repetir o atributo; máx. +6) e sociais travados.
// Vêm dos efeitos do livro: "🗣️ Pontos Sociais" e "🔒 Social Fixo" (raça, sub-raça, raça original e
// habilidade racial escolhida). Ex.: Humano +1, Anjo +2, Ghoul +2 com Aparência fixa em −5.
function getRacialSocialPoints(races, raceChoiceSkill) {
  const fx = bwMergeStaticFx(getRaceFxSources(races, raceChoiceSkill));
  return { count: fx.socialPoints, fixed: fx.socialFixed, blocked: Object.keys(fx.socialFixed) };
}

// Tipo de classe pelo grimório: física, mágica, mítica (míticas contam como mistas)
function getClassKinds(classObj) {
  const kinds = new Set();
  const txt = `${classObj?.badge || ''} ${classObj?.category || ''}`.toLowerCase();
  if (/f[ií]sic/.test(txt)) kinds.add('fisica');
  if (/m[aá]gic/.test(txt)) kinds.add('magica');
  if (/m[ií]tic/.test(txt)) { kinds.add('mitica'); kinds.add('mista'); }
  if (/mist/.test(txt)) kinds.add('mista');
  return kinds;
}

const skillTypeOf = (sk) => String(sk?.type || '').toLowerCase();
const isInnateRaceSkill = (sk) => skillTypeOf(sk).includes('inata') || skillTypeOf(sk).includes('traço');
const isInnateClassSkill = (sk) => skillTypeOf(sk).includes('inata');

// Sub-raça opcional (ex.: Anjo pode ser comum ou Caído). Livro antigo sem a marca: lê "(podem iniciar assim)".
function isSubraceOptional(raceObj) {
  if (!raceObj || !(raceObj.subraces || []).length) return true;
  if (typeof raceObj.subraceOptional === 'boolean') return raceObj.subraceOptional;
  return raceObj.subraces.every(sr => /podem? iniciar assim/i.test(`${sr.name || ''} ${sr.desc || ''}`));
}

// Classes proibidas pela raça, lidas do livro: "Não podem ser White Mage, Necromancer ou Summoner."
function getRaceForbiddenClassNames(raceObj) {
  const txt = `${raceObj?.lore || ''}\n${raceObj?.stats || ''}\n${raceObj?.summary || ''}`;
  const m = txt.match(/n[ãa]o podem? ser ([^.\n]+)/i);
  return m ? m[1].split(/,|\s+ou\s+|\s+e\s+/i).map(x => x.trim()).filter(Boolean) : [];
}

function isClassForbiddenForRace(classObj, raceObj) {
  if (!classObj) return false;
  const t = wizNorm(classObj.title);
  return getRaceForbiddenClassNames(raceObj).some(n => t.includes(wizNorm(n)));
}

function getActiveSubrace(raceObj, subraceIdx) {
  if (!raceObj || !Array.isArray(raceObj.subraces) || subraceIdx === '' || subraceIdx === null || subraceIdx === undefined) return null;
  return raceObj.subraces[Number(subraceIdx)] || null;
}

// ---------------- leitura das escolhas ----------------
function resolveCreationRaces(catalog, choices) {
  const raceObj = catalog.races.find(r => r.id === choices.raceId) || catalog.races[0] || null;
  const undead = isUndeadRace(raceObj);
  const baseRaceObj = undead
    ? (catalog.races.find(r => r.id === choices.baseRaceId && !isUndeadRace(r)) || catalog.races.find(r => !isUndeadRace(r)) || null)
    : null;
  const subraceObj = getActiveSubrace(raceObj, choices.subraceIdx);
  return { raceObj, baseRaceObj, subraceObj, undead, effectiveRace: undead ? baseRaceObj : raceObj };
}

function resolveCreationClass(catalog, choices) {
  return catalog.classes.find(c => c.id === choices.classId) || null;
}

// Habilidades de raça: as inatas vêm sozinhas; das outras, o jogador escolhe 1.
// (Fonte única para a tela do Wizard e para a ficha — antes as duas listas divergiam.)
function getRaceSkillLists(raceObj, subraceObj, baseRaceObj) {
  const all = [
    ...(baseRaceObj ? (baseRaceObj.skills || []).filter(sk => skillTypeOf(sk).includes('inata')) : []),
    ...(raceObj ? (raceObj.skills || []) : []),
    ...(subraceObj ? getNormalizedSubraceSkills(subraceObj) : [])
  ];
  return { innate: all.filter(isInnateRaceSkill), choice: all.filter(sk => !isInnateRaceSkill(sk)) };
}

function getClassSkillLists(classObj) {
  const all = classObj ? (classObj.skills || []) : [];
  return { innate: all.filter(isInnateClassSkill), choice: all.filter(sk => !isInnateClassSkill(sk)) };
}

// Lista de competências de classe/subclasse ("Impulso, +1 Aeróbico, Sobrenatural, Sobrenatural, Medicina (até 2x)").
// Cada nome pode ser escolhido tantas vezes quantas aparece escrito na lista ("até 2x" conta como 2).
// ---------------- competências da raça (lidas do livro) ----------------
// "• Competências: +1 Sobrevivência e +1 Fortitude." / "• Bônus Raciais: +1 competência Iniciante extra ..."
// e frases da sub-raça ("...; +1 Sobrevivência e +1 Percepção.").
// Controle de um elemento fixo já vem pelas afinidades da raça: não entra aqui (senão somaria 2x).
//   fixed   [{name, attr, level}]
//   choices [{label, level, options:[{key, name, attr, elementId?}]}]  (key 'ctrl:<el>' = Controle Elemental)
//   extraBeginner  nº de competências Iniciantes (+1) extras na criação (Humano)
function getRaceCompetencyRules(races, catalog) {
  const out = { fixed: [], choices: [], extraBeginner: 0, unknown: [] };
  const comps = catalog.competencies || [];
  const compOpt = (c) => ({ key: c.name, name: c.name, attr: c.attr });
  const ctrlOpts = () => BASE_ELEMENTS_LIST.map(el => ({ key: `ctrl:${el.id}`, name: elementControlCompName(el), attr: 'INT', elementId: el.id }));
  const byCategory = (word) => comps.filter(c => wizNorm(c.category).includes(wizNorm(word)) && !findControlElementByCompName(c.name)).map(compOpt);
  const findComp = (txt) => comps.find(c => wizNorm(c.name) === wizNorm(txt)) || null;

  const parseBody = (body) => {
    body.split(/,|\s+e\s+(?=[+-]\s*\d)/i).map(t => t.trim().replace(/\.$/, '')).forEach(tok => {
      const m = tok.match(/^([+-]\s*\d+)\s*(?:em\s+)?(.+)$/i);
      if (!m) return;
      const level = Number(m[1].replace(/\s/g, ''));
      const name = m[2].trim();
      const n = wizNorm(name);
      if (/atributos? socia|ponto de atributo social/.test(n)) return; // pontos sociais: Passo 2
      if (/competencia iniciante extra/.test(n)) { out.extraBeginner += level; return; }
      if (/^controle/.test(n)) {
        if (/livre|a escolha/.test(n)) out.choices.push({ label: name, level, options: ctrlOpts() });
        return; // controle de elemento fixo: já está nas afinidades
      }
      if (/oficio a escolha/.test(n)) { out.choices.push({ label: 'Ofício à escolha', level, options: byCategory('Ofício') }); return; }
      if (/\sou\s/.test(n)) {
        const opts = [];
        name.split(/\s+ou\s+/i).forEach(part => {
          const c = findComp(part);
          if (c) opts.push(compOpt(c));
          else {
            const cat = byCategory(part.replace(/s$/i, ''));
            if (!cat.length) out.unknown.push(part.trim());
            cat.forEach(o => { if (!opts.some(x => x.key === o.key)) opts.push(o); });
          }
        });
        if (opts.length) out.choices.push({ label: name, level, options: opts });
        return;
      }
      const c = findComp(name);
      if (c) out.fixed.push({ name: c.name, attr: c.attr, level });
      else out.unknown.push(name); // nome que não existe na lista de competências (conferido em tests/book-check.mjs)
    });
  };

  const er = races.effectiveRace;
  if (er) {
    String(er.stats || '').split('\n').forEach(line => {
      const i = line.indexOf(':');
      if (i < 0) return;
      const label = wizNorm(line.slice(0, i)).replace(/^[•\s]+/, '');
      if (/^(competencias?(\s+(comum|comuns))?|bonus(\s+raciais)?)$/.test(label)) parseBody(line.slice(i + 1).trim());
    });
  }
  const sub = races.undead ? null : races.subraceObj;
  if (sub) String(sub.desc || '').split(/[;\n]/).filter(seg => /[+-]\s*\d/.test(seg)).forEach(parseBody);
  return out;
}

// Níveis das competências da criação: 2 Amadoras (+2), 3 Iniciantes (+1) e as Iniciantes extras da raça
function getCreationCompLevels(races, catalog) {
  const extra = getRaceCompetencyRules(races, catalog).extraBeginner;
  return [...WIZ_CREATION_COMP_LEVELS, ...Array.from({ length: Math.max(0, extra) }, () => 1)];
}

// ---------------- requisitos das Habilidades Fonte (lidos do livro) ----------------
// Elementais: Maestria Catalisador Mágico + Controle Elemental +1 no elemento (Gelo = Água; Refua só o Catalisador)
// "(Req: MEN 10)" • "(Req: Classe Mágica + Catalisador)" • "(Req: Classe Mágica ou Mítica)"
// Devolve a lista de requisitos NÃO cumpridos pela ficha (vazia = pode).
function getSourceSkillUnmet(src, sheet, classObj) {
  const unmet = [];
  if (!src) return unmet;
  const t = wizNorm(`${src.type || ''} ${src.sourceItemTitle || ''}`);
  const hasCatalyst = (sheet.masteries || []).some(m => wizNorm(m.name) === 'catalisador magico');
  const kinds = getClassKinds(classObj);
  if (/fonte elemental|fontes elementais/.test(t)) {
    if (!hasCatalyst) unmet.push('Maestria Catalisador Mágico');
    const inside = wizNorm((src.name.match(/\(([^)]+)\)/) || [])[1] || '');
    const alias = { gelo: 'agua' };
    const el = BASE_ELEMENTS_LIST.find(e => wizNorm(e.name).startsWith(inside) || e.id === inside || e.id === alias[inside]);
    if (el && (Number(sheet.elements?.[el.id]?.control) || 0) < 1) unmet.push(`Controle de ${el.name.split(' ')[0]} +1`);
  }
  const req = (String(src.type || '').match(/req:\s*([^)]+)/i) || [])[1] || '';
  if (req) {
    const r = wizNorm(req);
    const attr = r.match(/\b(for|vit|agi|des|int|men|con|sor)\s*(\d+)/);
    if (attr && (Number(sheet.attributes?.[attr[1].toUpperCase()]) || 0) < Number(attr[2])) unmet.push(`${attr[1].toUpperCase()} ${attr[2]}`);
    if (/classe magica/.test(r)) {
      const okClass = /ou mitica/.test(r) ? (kinds.has('magica') || kinds.has('mitica')) : kinds.has('magica');
      if (!okClass) unmet.push(/ou mitica/.test(r) ? 'Classe Mágica ou Mítica' : 'Classe Mágica');
    }
    if (/catalisador/.test(r) && !hasCatalyst) unmet.push('Maestria Catalisador Mágico');
  }
  return [...new Set(unmet)];
}

// ---------------- efeitos das habilidades de escolha da classe (nível 1) ----------------
// Lidos do livro: skill.mechanics (editor do livro → habilidade → "⚙️ Mecânica"). Ver mechanics.js.
// DEF base +1 do "Defensivo" continua lido da descrição ("DEF base em 1", computeSecondaryStats).
function getClassChoiceEffect(choices, races, classObj) {
  const sk = getCreationChoiceSkill(choices, races, 'class', classObj);
  if (!sk) return { skill: null };
  const fx = bwFxOfSkill(sk);
  const n = (v) => Math.max(0, Math.floor(Number(v) || 0));
  return {
    skill: sk,
    ...(fx.attrs && Object.keys(fx.attrs).length ? { attrs: fx.attrs } : {}),
    ...(Array.isArray(fx.superior) && fx.superior.length ? { superior: fx.superior } : {}),
    ...(String(fx.advantage || '').trim() ? { advantage: String(fx.advantage).trim() } : {}),
    ...(Array.isArray(fx.slots) && fx.slots.length ? { slots: fx.slots } : {}),
    ...(fx.ctrl && n(fx.ctrl.n) ? { ctrl: { n: n(fx.ctrl.n), maxEls: Math.max(1, n(fx.ctrl.maxEls) || 1) } } : {}),
    ...(fx.resist && n(fx.resist.n) ? { resist: { n: n(fx.resist.n) } } : {}),
    ...(n(fx.extraWeaponMasteries) ? { extraWeaponMasteries: n(fx.extraWeaponMasteries) } : {}),
    ...(fx.masteryUp ? { masteryUp: true } : {})
  };
}

// isWeaponMastery(m): em sheet.js

// Escolhas extras da habilidade de classe: choices.classChoiceExtra = { ctrl: [elId], resist: [elId], masteryUp: nomeDaMaestria }
function getClassChoiceExtra(choices) {
  const x = choices.classChoiceExtra && typeof choices.classChoiceExtra === 'object' ? choices.classChoiceExtra : {};
  const ids = BASE_ELEMENTS_LIST.map(e => e.id);
  return {
    ctrl: (Array.isArray(x.ctrl) ? x.ctrl : []).filter(id => ids.includes(id)),
    resist: (Array.isArray(x.resist) ? x.resist : []).filter(id => ids.includes(id)),
    masteryUp: String(x.masteryUp || '')
  };
}

// Elementos escolhidos para o "+N Controle em elementos distintos" do Bônus de 1ª Classe (só os válidos)
function getFirstClassCtrlPicks(choices, classObj) {
  const n = getFirstClassBonus(classObj).ctrlDistinct;
  const ids = BASE_ELEMENTS_LIST.map(e => e.id);
  return (Array.isArray(choices.firstClassCtrl) ? choices.firstClassCtrl : []).slice(0, n).filter(id => ids.includes(id));
}

// Acerta o tamanho de selectedComps/raceCompPicks para a raça escolhida (mantém o que já foi escolhido)
function fitRaceCreationArrays(choices, races, catalog) {
  const levels = getCreationCompLevels(races, catalog);
  const cur = Array.isArray(choices.selectedComps) ? choices.selectedComps : [];
  choices.selectedComps = levels.map((level, i) => ({ idx: cur[i] && Number.isInteger(cur[i].idx) ? cur[i].idx : -1, level }));
  const n = getRaceCompetencyRules(races, catalog).choices.length;
  const picks = Array.isArray(choices.raceCompPicks) ? choices.raceCompPicks : [];
  choices.raceCompPicks = Array.from({ length: n }, (_, i) => picks[i] || '');
}

// Habilidade de escolha (raça ou classe) pelo índice salvo; null se não escolhida ou fora da lista
// (ex.: o índice ficou de outra raça/classe).
function getCreationChoiceSkill(choices, races, kind, classObj) {
  const raw = kind === 'race' ? choices.selectedRaceChoiceSkillIdx : choices.selectedClassChoiceSkillIdx;
  if (raw === '' || raw === null || raw === undefined) return null;
  const idx = Number(raw);
  if (!Number.isInteger(idx) || idx < 0) return null;
  const list = kind === 'race'
    ? getRaceSkillLists(races.raceObj, races.subraceObj, races.baseRaceObj).choice
    : getClassSkillLists(classObj || resolveCreationClass(getGrimoireCatalog(), choices)).choice;
  return list[idx] || null;
}

function parseCompetencyChoiceList(listText, catalog) {
  const counts = new Map();
  String(listText || '').split(/,|\s+e\s+(?=\+?\s*\d|[A-ZÁ-Ú])/).map(x => x.trim()).filter(Boolean).forEach(raw => {
    const twice = /at[ée]\s*2x/i.test(raw);
    const plus = Number((raw.match(/^\+\s*(\d+)/) || [])[1]) || 1;
    const name = raw.replace(/\(.*?\)/g, '').replace(/^\+\s*\d+\s*/, '').replace(/\.$/, '').trim();
    if (!name) return;
    const key = wizNorm(name);
    const cur = counts.get(key) || { name, n: 0, plus: 1 };
    cur.n += twice ? 2 : 1;
    cur.plus = Math.max(cur.plus, plus);
    counts.set(key, cur);
  });
  const options = [];
  counts.forEach(({ name, n, plus }, key) => {
    if (key === 'controle elemental') {
      // "+2 Controle Elemental" (Arcane Warrior) = +1 em 2 elementos diferentes, contando como 1 escolha
      const bundle = plus > 1 ? plus : 0;
      BASE_ELEMENTS_LIST.forEach(el => options.push({
        key: `ctrl:${el.id}`, name: `Controle Elemental (${el.name.split(' ')[0]})`, attr: 'INT',
        max: bundle ? 1 : n, elementId: el.id, group: 'Controle Elemental', groupMax: bundle || n,
        ...(bundle ? { bundle } : {})
      }));
      return;
    }
    // "Ofício" sozinho (White Mage) = qualquer Ofício, à escolha
    if (key === 'oficio' || key === 'oficio a escolha') {
      catalog.competencies.filter(c => /^oficio\b/.test(wizNorm(c.name))).forEach(c => options.push({
        key: `comp:${wizNorm(c.name)}`, name: c.name, attr: c.attr, max: 1, group: 'Ofício', groupMax: n
      }));
      return;
    }
    // Aceita pequenos erros de digitação ("Sobreviv6encia" → Sobrevivência)
    const found = catalog.competencies.find(c => wizNorm(c.name) === key)
      || catalog.competencies.find(c => wizNorm(c.name).startsWith(key))
      || catalog.competencies.find(c => key.length >= 5 && wizNorm(c.name).slice(0, 7) === key.replace(/[^a-z]/g, '').slice(0, 7));
    options.push({ key: `comp:${found ? wizNorm(found.name) : key}`, name: found ? found.name : name, attr: found ? found.attr : 'INT', max: n,
      ...(!found ? { unknown: true } : wizNorm(found.name) !== key ? { fuzzyFrom: name } : {}) });
  });
  return options;
}

// ---------------- regras de criação lidas do texto da classe ----------------
function getCreationClassRules(classObj, catalog, choices) {
  const lines = String(classObj?.stats || '').split('\n').map(l => l.trim());
  const rules = { compCount: 0, compOptions: [], sourceCount: 2, sourceRequired: [], advantageSlots: [], autoMasteries: [] };

  // "Competências (escolha N para +1 nível): A, B (até 2x), ..."
  const compLine = lines.find(l => /compet[êe]ncias?\s*\(escolha\s*\d+/i.test(l));
  if (compLine) {
    rules.compCount = Number(compLine.match(/escolha\s*(\d+)/i)[1]) || 0;
    const list = compLine.split(':').slice(1).join(':').replace(/\.$/, '');
    rules.compOptions = parseCompetencyChoiceList(list, catalog);
  }

  // "Habilidades Fonte: 2 (1 obrigatoriamente Armamentista ou Artes Marciais)"
  const srcLine = lines.find(l => /(habilidades\s+)?fontes?:\s*\d+/i.test(l));
  if (srcLine) {
    const m = srcLine.match(/fontes?:\s*(\d+)\s*(?:livres)?\s*(?:\(([^)]*)\))?/i);
    if (m) {
      rules.sourceCount = Number(m[1]) || 2;
      const req = (m[2] || '').match(/obrigatoriamente\s+(.+)/i);
      if (req) rules.sourceRequired = req[1].split(/\s+ou\s+/i).map(x => x.trim()).filter(Boolean);
    }
  }

  // Vantagens da classe
  const cats = (txt) => (txt || '').split(/\s+ou\s+|,/i).map(x => x.trim()).filter(Boolean);
  const vantLine = lines.find(l => /^•?\s*vantagem:/i.test(l));
  if (vantLine) {
    const m = vantLine.match(/vantagem\s+de\s+([^.]+)/i);
    rules.advantageSlots.push({ label: 'Vantagem da Classe', cats: m && !/livre/i.test(vantLine) ? cats(m[1]) : null });
  }
  const bonusLine = lines.find(l => /b[ôo]nus de 1[ªa] classe/i.test(l) && /vantagem adicional/i.test(l));
  if (bonusLine) {
    const m = bonusLine.match(/al[ée]m da vantagem de\s+([^)]+?)\s+da classe/i);
    if (m && !vantLine) rules.advantageSlots.push({ label: 'Vantagem da Classe', cats: cats(m[1]) });
    rules.advantageSlots.push({ label: 'Bônus de 1ª Classe (livre)', cats: null });
  }

  // Maestrias automáticas
  const mastLine = lines.find(l => /^•?\s*maestrias?:/i.test(l)) || '';
  if (/catalisador m[áa]gico n[íi]vel 1/i.test(mastLine)) rules.autoMasteries.push({ name: 'Catalisador Mágico', level: 1 });
  if (/combate desarmado j[áa] inicia no n[íi]vel 2/i.test(mastLine)) rules.autoMasteries.push({ name: 'Combate Desarmado', level: 2 });
  rules.masteryCount = WIZ_CREATION_MASTERIES + getClassExtraMasteryCount(classObj);
  // Habilidade de escolha que dá maestrias de arma a mais (Warrior: Mestre de Armas)
  rules.weaponMasteryExtra = 0;
  if (choices) {
    const fx = getClassChoiceEffect(choices, resolveCreationRaces(catalog, choices), classObj);
    rules.weaponMasteryExtra = fx.extraWeaponMasteries || 0;
    rules.masteryCount += rules.weaponMasteryExtra;
  }
  return rules;
}

// Garante que as listas das escolhas têm o tamanho que a classe pede
function ensureCreationArrays(choices, rules) {
  const fit = (key, len, filler) => {
    if (!Array.isArray(choices[key])) choices[key] = [];
    while (choices[key].length < len) choices[key].push(filler);
    choices[key] = choices[key].slice(0, len);
  };
  fit('classCompPicks', rules.compCount, '');
  fit('classAdvantages', rules.advantageSlots.length, -1);
  fit('selectedSources', rules.sourceCount, -1);
  fit('selectedMasteries', rules.masteryCount, -1);
}

function advantageFitsCats(adv, cats) {
  if (!cats || !cats.length) return true;
  return cats.some(c => wizNorm(adv.category).includes(wizNorm(c)) || wizNorm(c).includes(wizNorm(adv.category)));
}

function sourceMatchesRequired(src, required) {
  return required.some(r => wizNorm(src.category).includes(wizNorm(r)) || wizNorm(src.name).includes(wizNorm(r)));
}

// ---------------- validação (passos 1, 2, 4 e 5 do Wizard) ----------------
// Erros que impedem avançar um passo da criação (Wizard e Gerador). Cada passo tem
// a sua função; elas recebem (choices, ctx, issues) e acrescentam mensagens em issues.
function getCreationIssues(choices, step) {
  const catalog = getGrimoireCatalog();
  const races = resolveCreationRaces(catalog, choices);
  const classObj = resolveCreationClass(catalog, choices);
  const rules = getCreationClassRules(classObj, catalog, choices);
  ensureCreationArrays(choices, rules);
  fitRaceCreationArrays(choices, races, catalog);
  const ctx = { catalog, races, raceObj: races.raceObj, baseRaceObj: races.baseRaceObj, classObj, rules };
  const issues = [];
  const passos = { 1: [creationIssuesIdentity], 2: [creationIssuesAttributes], 4: [creationIssuesAdvantages, creationIssuesCompetencies, creationIssuesCompetencyCap], 5: [creationIssuesMasteriesSources, creationIssuesClassChoice, creationIssuesBuiltSheet] };
  (passos[step] || []).forEach(fn => fn(choices, ctx, issues));
  return issues;
}

// Passo 1: nome, raça, sub-raça e classe
function creationIssuesIdentity(choices, ctx, issues) {
  const { catalog, races, raceObj, baseRaceObj, classObj, rules } = ctx;
  if (!String(choices.name || '').trim()) issues.push('Dê um nome ao personagem.');
  if (!raceObj) issues.push('Escolha uma raça.');
  if (raceObj && isUndeadRace(raceObj) && !baseRaceObj) issues.push('Morto-Vivo precisa de uma Raça Original.');
  if (raceObj && !isSubraceOptional(raceObj) && (choices.subraceIdx === '' || choices.subraceIdx === undefined)) issues.push(`Escolha uma Sub-Raça de ${raceObj.title}.`);
  if (!classObj) issues.push('Escolha uma classe.');
  else if (isClassForbiddenForRace(classObj, raceObj)) issues.push(`${raceObj.title} não pode ser ${classObj.title}.`);
  else if (isDraftClass(classObj)) issues.push(`${classObj.title} ainda está em escrita (rascunho) e não pode ser escolhida.`);
}

// Passo 2: atributos (8/5/3/1), +2/−2 do Morto-Vivo e atributos sociais
function creationIssuesAttributes(choices, ctx, issues) {
  const { catalog, races, raceObj, baseRaceObj, classObj, rules } = ctx;
  const vals = CHAR_ATTR_KEYS.map(k => Number(choices.allocations?.[k]));
  const ok = [8, 5, 3, 1].every(v => vals.filter(x => x === v).length === 2);
  if (!ok) issues.push('Distribua exatamente dois +8, dois +5, dois +3 e dois +1 nos atributos.');
  else if (raceObj && classObj) {
    const fin = computeFinalCreationAttributes(choices, races, classObj);
    CHAR_ATTR_KEYS.filter(k => Number(fin[k]) < 1).forEach(k => issues.push(`${k} ficaria em ${fin[k]} (mínimo 1): ponha mais pontos em ${k}.`));
  }
  if (hasUndeadAttrSwing(races) && !getUndeadAttrSwing(choices)) issues.push(`Role o +2/−2 aleatório da raça (${String(races.subraceObj?.name || races.raceObj?.title || '').replace(/^Sub-Raça \d+:\s*/i, '').replace(/\s*\(.*\)$/, '')}).`);
  const dice = choices.socialDice || {};
  if (!CHAR_SOCIAL_KEYS.every(k => [1, 2, 3, 4].includes(Number(dice[k])))) issues.push('Role os dados dos atributos sociais.');
  else {
    const high = [...new Set((choices.socialHigh || []).filter(k => CHAR_SOCIAL_KEYS.includes(k)))];
    if (high.length !== 3) issues.push('Escolha os 3 atributos sociais que ficam com 1d4+1 (os outros 2 ficam com 1d4−2).');
  }
  const sp = getRacialSocialPoints(races, getCreationChoiceSkill(choices, races, 'race'));
  const picks = (choices.socialBonusPicks || []).filter(k => CHAR_SOCIAL_KEYS.includes(k) && !sp.blocked.includes(k));
  if (picks.length < sp.count) issues.push(`Distribua ${sp.count === 1 ? 'o ponto social' : `os ${sp.count} pontos sociais`} da raça/habilidade racial.`);
  else if (choices.socialDice) {
    const base = socialFromDice(choices.socialDice, choices.socialHigh);
    CHAR_SOCIAL_KEYS.forEach(k => {
      const n = picks.slice(0, sp.count).filter(x => x === k).length;
      if (n && base[k] + n > SOCIAL_MAX) issues.push(`${CHAR_SOCIAL_LABELS[k]} passaria de +${SOCIAL_MAX} com os pontos da raça: ponha o excedente em outro atributo social.`);
    });
  }
}

// Passo 4: Vantagem inicial e as da classe
function creationIssuesAdvantages(choices, ctx, issues) {
  const { catalog, races, raceObj, baseRaceObj, classObj, rules } = ctx;
  if (!catalog.advantages[choices.selectedAdvantageIdx]) issues.push('Escolha a Vantagem inicial.');
  rules.advantageSlots.forEach((slot, i) => {
    const adv = catalog.advantages[choices.classAdvantages[i]];
    if (!adv) issues.push(`Escolha a ${slot.label}.`);
    else if (!advantageFitsCats(adv, slot.cats)) issues.push(`${slot.label}: "${adv.name}" não é de ${slot.cats.join(' ou ')}.`);
  });
  const validAdv = [choices.selectedAdvantageIdx, ...choices.classAdvantages].filter(i => i >= 0 && catalog.advantages[i]);
  if (new Set(validAdv).size !== validAdv.length) issues.push('A mesma Vantagem foi escolhida mais de uma vez.');
}

// Passo 4: competências da criação, da raça e da classe
function creationIssuesCompetencies(choices, ctx, issues) {
  const { catalog, races, raceObj, baseRaceObj, classObj, rules } = ctx;
  const compIdxs = (choices.selectedComps || []).map(sc => sc.idx);
  if (compIdxs.some(i => !catalog.competencies[i])) issues.push(`Preencha as ${compIdxs.length} competências da criação.`);
  if (new Set(compIdxs).size !== compIdxs.length) issues.push('As competências da criação precisam ser diferentes entre si.');
  const raceComp = getRaceCompetencyRules(races, catalog);
  raceComp.choices.forEach((rc, i) => {
    if (!rc.options.some(o => o.key === choices.raceCompPicks[i])) issues.push(`Escolha a competência da raça: ${rc.label}.`);
  });
  if (rules.compCount) {
    const picks = choices.classCompPicks;
    if (picks.some(p => !p)) issues.push(`Escolha as ${rules.compCount} competências da classe.`);
    rules.compOptions.forEach(op => {
      const n = picks.filter(p => p === op.key).length;
      if (n > op.max) issues.push(`"${op.name}" só pode ser escolhida ${op.max}x pela classe.`);
    });
    const groups = {};
    rules.compOptions.filter(op => op.group).forEach(op => { groups[op.group] = { max: op.groupMax || op.max, n: (groups[op.group]?.n || 0) + picks.filter(p => p === op.key).length }; });
    Object.entries(groups).forEach(([g, v]) => { if (v.n > v.max) issues.push(`"${g}" só pode ser escolhido ${v.max}x pela classe (somando todos os elementos).`); });
  }
}

// Passo 4: teto +4 por competência e Bônus de 1ª Classe
function creationIssuesCompetencyCap(choices, ctx, issues) {
  const { catalog, races, raceObj, baseRaceObj, classObj, rules } = ctx;
  const raceComp = getRaceCompetencyRules(races, catalog);
  // Teto +4 por competência, somando o que a raça (e a nascença, no Controle) já dá
  const totals = {};
  const ctrl = applyBirthAffinities(getRaceAutomaticAffinities(raceObj, choices.subraceIdx, baseRaceObj), choices.birthResists, choices.birthWeaknesses);
  const raceBase = {};
  raceComp.fixed.forEach(f => { raceBase[wizNorm(f.name)] = (raceBase[wizNorm(f.name)] || 0) + f.level; });
  const display = {};
  const bump = (name, n, elId) => {
    const k = wizNorm(name);
    display[k] = name;
    if (elId && raceBase[k] === undefined) raceBase[k] = Number(ctrl[elId]?.control) || 0;
    totals[k] = (totals[k] || 0) + n;
  };
  (choices.selectedComps || []).forEach(sc => { const c = catalog.competencies[sc.idx]; if (c) bump(c.name, sc.level, findControlElementByCompName(c.name)?.id); });
  choices.classCompPicks.forEach(k => { const op = rules.compOptions.find(o => o.key === k); if (op) bump(op.name, 1, op.elementId); });
  raceComp.choices.forEach((rc, i) => { const o = rc.options.find(x => x.key === choices.raceCompPicks[i]); if (o) bump(o.name, rc.level, o.elementId); });
  // Bônus de 1ª Classe: +1 Controle em N elementos distintos
  const fcN = getFirstClassBonus(classObj).ctrlDistinct;
  if (fcN) {
    const fcPicks = getFirstClassCtrlPicks(choices, classObj);
    if (fcPicks.length < fcN) issues.push(`Bônus de 1ª Classe: escolha ${fcN} elementos para +1 de Controle.`);
    else if (new Set(fcPicks).size !== fcPicks.length) issues.push(`Bônus de 1ª Classe: os ${fcN} pontos de Controle vão em elementos diferentes.`);
    fcPicks.forEach(id => { const el = BASE_ELEMENTS_LIST.find(e => e.id === id); bump(elementControlCompName(el), 1, id); });
  }
  Object.entries(totals).forEach(([n, v]) => {
    const base = raceBase[n] || 0;
    if (v + base > 4) issues.push(`Competência "${display[n]}" passaria de +4 (máximo)${base ? ` — a raça${ctrl && findControlElementByCompName(display[n]) ? '/nascença' : ''} já dá ${formatMod(base)}` : ''}.`);
  });
}

// Passo 5: maestrias, Habilidades Fonte e escolhas de raça/classe
function creationIssuesMasteriesSources(choices, ctx, issues) {
  const { catalog, races, raceObj, baseRaceObj, classObj, rules } = ctx;
  const names = choices.selectedMasteries.map(i => catalog.masteries[i]?.name).filter(Boolean);
  if (names.length < rules.masteryCount) issues.push(`Escolha as ${rules.masteryCount} maestrias iniciais.`);
  if (new Set(names.map(wizNorm)).size !== names.length) issues.push('As maestrias iniciais precisam ser diferentes.');
  if (names.some(n => wizNorm(n) === 'combate desarmado')) issues.push('Combate Desarmado já vem de graça; escolha outras maestrias.');
  const auto = rules.autoMasteries.map(a => wizNorm(a.name));
  if (names.some(n => auto.includes(wizNorm(n)))) issues.push('Uma maestria escolhida já é dada pela classe.');

  const srcs = choices.selectedSources.map(i => catalog.sourceSkills[i]).filter(Boolean);
  if (srcs.length < rules.sourceCount) issues.push(`Escolha as ${rules.sourceCount} Habilidades Fonte da classe.`);
  if (new Set(srcs.map(s => s.name)).size !== srcs.length) issues.push('As Habilidades Fonte precisam ser diferentes.');
  if (rules.sourceRequired.length && !srcs.some(s => sourceMatchesRequired(s, rules.sourceRequired))) {
    issues.push(`Pelo menos 1 Habilidade Fonte deve ser de ${rules.sourceRequired.join(' ou ')}.`);
  }

  const raceChoices = getRaceSkillLists(races.raceObj, races.subraceObj, races.baseRaceObj).choice;
  if (raceChoices.length && !getCreationChoiceSkill(choices, races, 'race')) issues.push('Escolha a Habilidade Racial.');
  if (getClassSkillLists(classObj).choice.length && !getCreationChoiceSkill(choices, races, 'class', classObj)) issues.push('Escolha a Habilidade de Classe (especialização).');
}

// Passo 5: escolhas pedidas pela habilidade de classe (Controle, resistência, maestria)
function creationIssuesClassChoice(choices, ctx, issues) {
  const { catalog, races, raceObj, baseRaceObj, classObj, rules } = ctx;
  const fx = getClassChoiceEffect(choices, races, classObj);
  const xc = getClassChoiceExtra(choices);
  const skName = fx.skill?.name || '';
  if (fx.ctrl) {
    if (xc.ctrl.length < fx.ctrl.n) issues.push(`${skName}: escolha ${fx.ctrl.n === 1 ? 'o elemento' : `os ${fx.ctrl.n} pontos`} de Controle.`);
    else if (new Set(xc.ctrl.slice(0, fx.ctrl.n)).size > fx.ctrl.maxEls) issues.push(`${skName}: no máximo ${fx.ctrl.maxEls} elementos diferentes.`);
  }
  if (fx.resist) {
    const r = xc.resist.slice(0, fx.resist.n);
    if (r.length < fx.resist.n) issues.push(`${skName}: escolha ${fx.resist.n === 1 ? 'o elemento' : `os ${fx.resist.n} elementos`} da resistência.`);
    else if (new Set(r).size !== r.length) issues.push(`${skName}: as resistências precisam ser em elementos diferentes.`);
  }
  if (fx.masteryUp) {
    const picked = choices.selectedMasteries.map(i => catalog.masteries[i]).filter(m => m && isWeaponMastery(m));
    if (!picked.some(m => wizNorm(m.name) === wizNorm(xc.masteryUp))) issues.push(`${skName}: escolha qual maestria de arma (entre as escolhidas) sobe para o Nível 2.`);
  }
  if (rules.weaponMasteryExtra) {
    const extraSlots = choices.selectedMasteries.slice(-rules.weaponMasteryExtra).map(i => catalog.masteries[i]);
    if (extraSlots.some(m => m && !isWeaponMastery(m))) issues.push(`${skName}: as ${rules.weaponMasteryExtra} maestrias extras precisam ser de arma.`);
  }
}

// Passo 5: conferências na ficha montada (Controle acima de +4, requisitos das Fontes)
function creationIssuesBuiltSheet(choices, ctx, issues) {
  const { catalog, races, raceObj, baseRaceObj, classObj, rules } = ctx;
  const fx = getClassChoiceEffect(choices, races, classObj);
  const xc = getClassChoiceExtra(choices);
  const skName = fx.skill?.name || '';
  const srcs = choices.selectedSources.map(i => catalog.sourceSkills[i]).filter(Boolean);
  // Conferências na ficha montada: Controle acima de +4 e requisitos das Habilidades Fonte
  let sheet = null;
  try { sheet = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify(choices))); } catch (e) { sheet = null; }
  if (!sheet) return;
  if (fx.ctrl && xc.ctrl.length) {
    [...new Set(xc.ctrl)].forEach(id => {
      if ((Number(sheet.elements[id]?.control) || 0) > 4) issues.push(`${skName}: o Controle de ${BASE_ELEMENTS_LIST.find(e => e.id === id)?.name || id} passaria de +4.`);
    });
  }
  srcs.forEach(src => {
    const unmet = getSourceSkillUnmet(src, sheet, classObj);
    if (unmet.length) issues.push(`Habilidade Fonte "${src.name}" pede: ${unmet.join(', ')}.`);
  });}

function getCreationAllIssues(choices) {
  const all = [];
  [1, 2, 4, 5].forEach(st => getCreationIssues(choices, st).forEach(msg => all.push({ step: st, msg })));
  return all;
}

// ---------------- cálculos da ficha ----------------
function computeCreationAttributes(raceBonuses, classBonuses, allocations) {
  const out = {};
  CHAR_ATTR_KEYS.forEach(k => {
    const raw = 5 + (raceBonuses[k] || 0) + (classBonuses.attrs[k] || 0) + (Number(allocations?.[k]) || 1);
    const cap = 5 + (raceBonuses[k] || 0) + 15; // máximo = base racial + 15
    out[k] = Math.min(raw, cap);
  });
  return out;
}

// Sociais finais: dados (3 altos / 2 baixos) + pontos da raça onde o jogador escolheu (máx. +6)
// "+2 em 1 atributo aleatório e −2 em outro" (efeito "🎲 +2/−2 Aleatório"; ex.: Ghoul e Esqueleto) — rolado uma vez na criação
function hasUndeadAttrSwing(races) {
  return bwMergeStaticFx(getRaceFxSources(races)).attrSwing;
}
function rollUndeadAttrSwing() {
  const up = pickRandom(CHAR_ATTR_KEYS);
  const down = pickRandom(CHAR_ATTR_KEYS.filter(k => k !== up));
  return { up, down };
}
function getUndeadAttrSwing(choices) {
  const sw = choices?.undeadSwing;
  return sw && CHAR_ATTR_KEYS.includes(sw.up) && CHAR_ATTR_KEYS.includes(sw.down) && sw.up !== sw.down ? sw : null;
}

// Morto-Vivo "perde até 3 traços" da raça original: sugestão, sem trava (fica a cargo do Mestre)
function getUndeadLostTraits(choices) {
  return (Array.isArray(choices?.undeadLostTraits) ? choices.undeadLostTraits : []).filter(Boolean);
}

function computeCreationSocial(choices, races) {
  const out = choices.socialDice ? socialFromDice(choices.socialDice, choices.socialHigh) : { ...(choices.social || {}) };
  CHAR_SOCIAL_KEYS.forEach(k => { out[k] = Number(out[k]) || 0; });
  const sp = getRacialSocialPoints(races, getCreationChoiceSkill(choices, races, 'race'));
  (choices.socialBonusPicks || [])
    .filter(k => CHAR_SOCIAL_KEYS.includes(k) && !sp.blocked.includes(k))
    .slice(0, sp.count)
    .forEach(k => { out[k] = Math.min(SOCIAL_MAX, out[k] + 1); });
  Object.entries(sp.fixed).forEach(([k, v]) => { out[k] = v; });
  return out;
}

// Nascença sobre o mapa de afinidades da raça ({elId: {step, control}}).
// Resistências repetidas acumulam (viram Superior); fraquezas repetidas não acumulam.
// Resistência e fraqueza no mesmo elemento se anulam.
function applyBirthAffinities(map, resists, weaknesses) {
  (resists || []).forEach(id => { if (map[id]) { map[id].step += 1; map[id].control += 1; } });
  [...new Set(weaknesses || [])].forEach(id => { if (map[id]) { map[id].step -= 1; map[id].control -= 1; } });
  return map;
}

function computeEcalATP(sheet) {
  return 6 + (Number(sheet.info.level) || 1) + Math.floor((Number(sheet.vitals.mpMax) || 0) / 10);
}

function applyStartingVitals(sheet, raceBonuses, classBonuses, races) {
  const a = sheet.attributes;
  const vitMod = calcBitsWorldModifier(a.VIT);
  const menMod = calcBitsWorldModifier(a.MEN);
  const v = sheet.vitals;
  v.hpMax = Math.max(1, roundHalf(classBonuses.hpBase + raceBonuses.HP + vitMod)); // HP/MP aceitam .5
  v.hpCur = v.hpMax;
  v.mpMax = Math.max(1, roundHalf(classBonuses.mpBase + raceBonuses.MP + menMod))
  v.mpCur = v.mpMax;
  // DEF, ESQ, PP e Deslocamento: applyCreationSecondaryStats (depois das competências, por causa da Percepção)
  Object.assign(v, paFormulas(a)); // mesmas fórmulas de PA do Level Up
  v.paCur = v.paInit;
  if (races.raceObj?.mechanicalData?.hasATP || (races.undead && races.baseRaceObj?.mechanicalData?.hasATP)) { // "Barra ATP" no editor da raça
    const atp = computeEcalATP(sheet);
    v.extraBars.push({ name: 'ATP', cur: atp, max: atp, color: 'emerald' });
  }
}

// Morto-Vivo herda deslocamento e PP da raça original; o bônus de DEF/ESQ vem da raça efetiva
function applyCreationSecondaryStats(sheet, classObj, races) {
  const st = computeSecondaryStats(sheet, {
    classObj,
    raceObj: races.effectiveRace,
    subraceObj: races.undead ? null : races.subraceObj
  });
  const v = sheet.vitals;
  if (st.def !== null) v.def = st.def;
  if (st.esq !== null) v.esq = st.esq;
  if (st.pp !== null) v.pp = st.pp;
  if (st.speed) v.speed = st.speed;
}

// A competência "Controle Elemental (X)" é um ESPELHO do controle na tabela de Elementos
// (a tabela é a fonte). Só aparece quando o controle é diferente de 0.
const elementControlCompName = (el) => `Controle Elemental (${el.name.split(' ')[0]})`;

function findControlElementByCompName(name) {
  const n = wizNorm(name);
  return BASE_ELEMENTS_LIST.find(el => n === wizNorm(elementControlCompName(el))) || null;
}

function syncElementalControlCompetencies(sheet) {
  BASE_ELEMENTS_LIST.forEach(el => {
    const compName = elementControlCompName(el);
    const ctrlVal = Number(sheet.elements[el.id]?.control) || 0;
    const matches = sheet.competencies.filter(c => wizNorm(c.name) === wizNorm(compName));
    sheet.competencies = sheet.competencies.filter(c => !matches.includes(c));
    if (ctrlVal !== 0) sheet.competencies.push({ name: compName, attr: matches[0]?.attr || 'INT', level: ctrlVal });
  });
}

const toSheetSkill = (sk, fallbackType) => ({ name: sk.name, type: sk.type || fallbackType, rank: sk.rank || 'E', icon: sk.icon || '', desc: sk.desc || '' });

// Passo de dado: 1d2 → 1d4 → 1d6 → 1d8 → 1d10 → 1d12 → 2d8 → 2d10 → 2d12 → 3d8 ...
// (a partir do 1d12 a regra é a mesma: soma um dado e volta para d8)
function stepUpDice(dice, steps = 1) {
  let m = String(dice || '').trim().toLowerCase().match(/^(\d+)d(\d+)(.*)$/);
  if (!m) return dice;
  let n = Number(m[1]);
  let sides = Number(m[2]);
  const rest = m[3] || '';
  for (let i = 0; i < steps; i++) {
    if (sides < 12) sides += 2;
    else { n += 1; sides = 8; }
  }
  return `${n}d${sides}${rest}`;
}

function stepDownDice(dice) {
  const m = String(dice || '').trim().toLowerCase().match(/^(\d+)d(\d+)(.*)$/);
  if (!m) return dice;
  let n = Number(m[1]);
  let sides = Number(m[2]);
  if (n > 1 && sides <= 8) { n -= 1; sides = 12; }
  else if (sides > 2) sides -= 2;
  return `${n}d${sides}${m[3] || ''}`;
}

// Bônus de classe "Aumenta o dano de ataques padrões raciais em 1 passo de dado (mordidas não são afetadas)".
// Punhos contam como ataque padrão.
function applyClassBasicAttackStep(sheet, classObj) {
  if (!/ataques padr[õo]es raciais em 1 passo de dado/i.test(String(classObj?.stats || ''))) return;
  (sheet.basicAttacks || []).forEach(a => {
    if (/mordida/i.test(a.name) || !a.roll?.dmgDice) return;
    const before = a.roll.dmgDice;
    a.roll.dmgDice = stepUpDice(before);
    a.notes = `${a.notes ? `${a.notes} ` : ''}Bônus de ${classObj.title}: ${before} → ${a.roll.dmgDice} (1 passo de dado).`;
  });
}

// Ataques naturais da raça, lidos do texto: "Ataques Naturais Comuns: Mordida (1d4 + FOR perfurante) e Garra (1d2 + FOR cortante; ...)"
function parseRaceNaturalAttacks(raceObj) {
  const txt = `${raceObj?.stats || ''}\n${raceObj?.desc || ''}`;
  const line = (txt.match(/ataques?\s+naturais?[^:\n]*:\s*([^\n]+)/i) || [])[1];
  if (!line) return [];
  const out = [];
  const rx = /([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]*?)\s*\(\s*(\d+d\d+)\s*(?:\+\s*(FOR|VIT|AGI|DES|INT|MEN|CON|SOR))?([^)]*)\)/g;
  let m;
  while ((m = rx.exec(line))) {
    const name = m[1].replace(/^(e|ou)\s+/i, '').trim();
    if (!name) continue;
    const attr = m[3] || 'FOR';
    out.push({
      name: `${name.charAt(0).toUpperCase()}${name.slice(1)} (racial)`,
      notes: `Ataque natural da raça ${raceObj.title}: ${m[2]} + ${attr}${m[4] ? ` ${m[4].trim()}` : ''}.`,
      roll: { mode: 'ataque', hitAttrs: [attr], hitMastery: 'Combate Desarmado', dmgDice: m[2], dmgAttrs: [attr] }
    });
  }
  return out;
}

// Atributos finais da criação: base + raça + classe + pontos + efeitos fixos + o +2/−2 aleatório.
// Uma só conta para a ficha e para o aviso do passo 2 ("ficaria abaixo de 1").
function computeFinalCreationAttributes(choices, races, classObj, pre = {}) {
  const raceBonuses = pre.raceBonuses || getCombinedRaceBonuses(races.raceObj, choices.subraceIdx, races.baseRaceObj);
  const classBonuses = pre.classBonuses || getParsedClassBonuses(classObj);
  const classFx = pre.classFx || getClassChoiceEffect(choices, races, classObj);
  const raceFx = pre.raceFx || bwMergeStaticFx(getRaceFxSources(races, getCreationChoiceSkill(choices, races, 'race')));
  const out = computeCreationAttributes(raceBonuses, classBonuses, choices.allocations);
  [classFx.attrs || {}, raceFx.attrs || {}].forEach(src => Object.entries(src).forEach(([k, v]) => { out[k] = (Number(out[k]) || 0) + (Number(v) || 0); }));
  const swing = hasUndeadAttrSwing(races) ? getUndeadAttrSwing(choices) : null;
  if (swing) { out[swing.up] = (Number(out[swing.up]) || 0) + 2; out[swing.down] = (Number(out[swing.down]) || 0) - 2; }
  return out;
}

// ---------------- montagem da ficha (nível 1) ----------------
// Função pura: não salva nem desenha nada. Serve para o resultado final
// e também para a prévia do Wizard (prévia = ficha real).
// Monta a ficha de nível 1 a partir das escolhas da criação (Wizard e Gerador).
// Cada parte é uma função que recebe (ficha, choices, ctx) e preenche a ficha, nesta ordem.
function buildCharacterSheetFromChoices(choices) {
  const catalog = getGrimoireCatalog();
  const races = resolveCreationRaces(catalog, choices);
  const { raceObj, baseRaceObj } = races;
  const classObj = resolveCreationClass(catalog, choices) || catalog.classes[0];
  const raceBonuses = getCombinedRaceBonuses(raceObj, choices.subraceIdx, baseRaceObj);
  const classBonuses = getParsedClassBonuses(classObj);
  const rules = getCreationClassRules(classObj, catalog, choices);
  ensureCreationArrays(choices, rules);
  fitRaceCreationArrays(choices, races, catalog);

  const s = createDefaultPlayerSheet();
  sheetInfoFromChoices(s, choices, { races, raceObj, baseRaceObj, subraceObj: races.subraceObj, undead: races.undead, classObj });

  // Efeito da habilidade de escolha da classe (Paths, Identidade de Guerrilha, Energia, Anti-Feitiçaria...)
  const classFx = getClassChoiceEffect(choices, races, classObj);
  const classX = getClassChoiceExtra(choices);
  // Efeitos fixos da raça (raça original, raça, sub-raça e habilidade racial escolhida)
  const raceFx = bwMergeStaticFx(getRaceFxSources(races, getCreationChoiceSkill(choices, races, 'race')));

  s.attributes = { ...s.attributes, ...computeFinalCreationAttributes(choices, races, classObj, { raceBonuses, classBonuses, classFx, raceFx }) };
  s.social = computeCreationSocial(choices, races);
  applyStartingVitals(s, raceBonuses, classBonuses, races);

  const ctx = { catalog, races, raceObj, baseRaceObj, subraceObj: races.subraceObj, undead: races.undead, classObj, rules, classFx, classX, raceFx };
  [sheetElementsFromChoices, sheetAdvantagesFromChoices, sheetCompetenciesFromChoices, sheetMasteriesFromChoices,
    sheetFxExtrasFromChoices, sheetSkillsFromChoices, sheetProgressionFromChoices].forEach(fn => fn(s, choices, ctx));
  return s;
}

// Nome, jogador, dados pessoais, raça, sub-raça, classe e nível 1
function sheetInfoFromChoices(s, choices, ctx) {
  const { raceObj, baseRaceObj, subraceObj, undead, classObj } = ctx;
  const trim = (x) => String(x || '').trim();
  s.info.name = trim(choices.name) || 'Novo Aventureiro';
  s.info.player = trim(choices.player);
  s.info.sex = trim(choices.sex);
  s.info.age = trim(choices.age);
  if (trim(choices.height)) s.info.height = trim(choices.height);
  s.info.work = trim(choices.work);
  s.info.bond = trim(choices.bond);
  s.info.goals = trim(choices.goals);
  if (trim(choices.personality)) s.info.personality = trim(choices.personality);
  s.info.race = undead && baseRaceObj ? `${raceObj.title} (${baseRaceObj.title})` : (raceObj ? raceObj.title : '');
  s.info.mainClass = classObj ? classObj.title : '';
  s.info.level = 1;
  if (subraceObj) s.info.subrace = subraceObj.name.replace(/^Sub-Raça \d+:\s*/i, '');
}

function sheetElementsFromChoices(s, choices, ctx) {
  const { catalog, races, raceObj, baseRaceObj, subraceObj, undead, classObj, rules, classFx, classX, raceFx } = ctx;
  // Afinidades: raça + nascença (resistência +1 / fraqueza −1, no passo e no controle)
  // + resistências da habilidade de classe (só afinidade, sem controle)
  const affMap = getRaceAutomaticAffinities(raceObj, choices.subraceIdx, baseRaceObj);
  applyBirthAffinities(affMap, choices.birthResists, choices.birthWeaknesses);
  if (classFx.resist) [...new Set(classX.resist.slice(0, classFx.resist.n))].forEach(id => { if (affMap[id]) affMap[id].step += 1; });
  BASE_ELEMENTS_LIST.forEach(el => {
    const info = affMap[el.id] || { step: 0, control: 0 };
    s.elements[el.id] = { control: info.control, affinity: stepToAffinityLabel(info.step) };
  });
  // Afinidade física só quando a raça dá (sem Controle Elemental)
  if (affMap.fisico && affMap.fisico.step !== 0) s.elements.fisico = { control: 0, affinity: stepToAffinityLabel(affMap.fisico.step), visible: true };
}

function sheetAdvantagesFromChoices(s, choices, ctx) {
  const { catalog, races, raceObj, baseRaceObj, subraceObj, undead, classObj, rules, classFx, classX, raceFx } = ctx;
  // Vantagens (inicial + as da classe)
  [choices.selectedAdvantageIdx, ...choices.classAdvantages].forEach(i => {
    const adv = catalog.advantages[i];
    if (adv && !s.advantages.some(a => a.name === adv.name)) s.advantages.push({ name: adv.name, category: adv.category, desc: adv.desc });
  });
}

function sheetCompetenciesFromChoices(s, choices, ctx) {
  const { catalog, races, raceObj, baseRaceObj, subraceObj, undead, classObj, rules, classFx, classX, raceFx } = ctx;
  // Competências: criação + classe. Controle Elemental (da criação ou da classe) soma no controle do
  // elemento; a competência "Controle Elemental (X)" é só o espelho da tabela.
  s.competencies = [];
  const addComp = (name, attr, lvl) => {
    const ex = s.competencies.find(c => wizNorm(c.name) === wizNorm(name));
    if (ex) ex.level = Math.min(4, ex.level + lvl);
    else s.competencies.push({ name, attr, level: Math.min(4, lvl) });
  };
  const addControl = (elId, lvl) => { if (s.elements[elId]) s.elements[elId].control = (Number(s.elements[elId].control) || 0) + lvl; };
  (choices.selectedComps || []).forEach(sc => {
    const c = catalog.competencies[sc.idx];
    if (!c) return;
    const el = findControlElementByCompName(c.name);
    if (el) addControl(el.id, sc.level);
    else addComp(c.name, c.attr, sc.level);
  });
  choices.classCompPicks.forEach(key => {
    const op = rules.compOptions.find(o => o.key === key);
    if (!op) return;
    if (op.elementId) addControl(op.elementId, 1);
    else addComp(op.name, op.attr, 1);
  });
  // Bônus de 1ª Classe: +1 Controle em N elementos distintos (Mago)
  getFirstClassCtrlPicks(choices, classObj).forEach(elId => addControl(elId, 1));
  // Habilidade de classe: +Controle à escolha (Path: Summon / Elemental)
  if (classFx.ctrl) classX.ctrl.slice(0, classFx.ctrl.n).forEach(elId => addControl(elId, 1));
  // Competências da raça: fixas + as "à escolha" (o controle de elemento fixo já veio nas afinidades)
  const raceComp = getRaceCompetencyRules(races, catalog);
  raceComp.fixed.forEach(f => addComp(f.name, f.attr, f.level));
  raceComp.choices.forEach((rc, i) => {
    const o = rc.options.find(x => x.key === choices.raceCompPicks[i]);
    if (!o) return;
    if (o.elementId) addControl(o.elementId, rc.level);
    else addComp(o.name, o.attr, rc.level);
  });
  syncElementalControlCompetencies(s);
  sortCompetenciesByValue(s.competencies);
}

function sheetMasteriesFromChoices(s, choices, ctx) {
  const { catalog, races, raceObj, baseRaceObj, subraceObj, undead, classObj, rules, classFx, classX, raceFx } = ctx;
  // Maestrias: Combate Desarmado + automáticas da classe + escolhidas
  // EXP acumulada: cada maestria começa no mínimo do nível (Iniciante 75/350, Amador 350/700)
  const newMastery = (name, category, level) => ({ name, category, level, exp: MASTERY_LEVEL_MIN_EXP[level] || 0, maxExp: MASTERY_DEFAULT_MAX_EXP[level] || 350 });
  s.masteries = [newMastery('Combate Desarmado', 'Arma', 1)];
  rules.autoMasteries.forEach(a => {
    const ex = s.masteries.find(x => wizNorm(x.name) === wizNorm(a.name));
    if (ex) { ex.level = Math.max(ex.level, a.level); ex.maxExp = MASTERY_DEFAULT_MAX_EXP[ex.level] || 350; normalizeMasteryExp(ex); }
    else s.masteries.push(newMastery(a.name, 'Arma', a.level));
  });
  choices.selectedMasteries.forEach(i => {
    const m = catalog.masteries[i];
    if (m && !s.masteries.some(x => wizNorm(x.name) === wizNorm(m.name))) s.masteries.push(newMastery(m.name, m.category || 'Arma', 1));
  });
  // Especialidade: 1 maestria de arma Nv 1 sobe para Nv 2
  if (classFx.masteryUp && classX.masteryUp) {
    const m = s.masteries.find(x => wizNorm(x.name) === wizNorm(classX.masteryUp) && Number(x.level) === 1);
    if (m) { m.level = 2; m.maxExp = MASTERY_DEFAULT_MAX_EXP[2] || m.maxExp; normalizeMasteryExp(m); }
  }
}

// Vantagens e Elementos Superiores dados por efeito; Habilidades Fonte escolhidas
function sheetFxExtrasFromChoices(s, choices, ctx) {
  const { catalog, races, raceObj, baseRaceObj, subraceObj, undead, classObj, rules, classFx, classX, raceFx } = ctx;
  // Vantagens dadas por efeito (Defensivo → Postura Defensiva; ou da raça)
  [classFx.advantage, ...raceFx.advantages].filter(Boolean).forEach(name => {
    const adv = catalog.advantages.find(a => wizNorm(a.name) === wizNorm(name));
    if (adv && !s.advantages.some(a => a.name === adv.name)) s.advantages.push({ name: adv.name, category: adv.category, desc: adv.desc });
  });
  // Elementos Superiores: da classe (Energia Positiva → Puro, Energia Vital → Vital) e da raça
  // (Morto-Vivo → Energia Negativa, Nulificação). A afinidade mais forte prevalece.
  if (!Array.isArray(s.superiorElements)) s.superiorElements = [];
  const affRank = (a) => BW_FX_AFFINITIES.indexOf(a || 'Neutro');
  [...raceFx.superior, ...(classFx.superior || [])].forEach(sup => {
    const ex = s.superiorElements.find(x => wizNorm(x.name) === wizNorm(sup.name));
    const affinity = sup.affinity || 'Neutro';
    if (ex) {
      ex.control = (Number(ex.control) || 0) + (Number(sup.control) || 0);
      if (affinity !== 'Neutro' && affRank(affinity) > affRank(ex.affinity)) ex.affinity = affinity;
    } else s.superiorElements.push({ name: sup.name, icon: '💠', affinity, control: Number(sup.control) || 0 });
  });

  choices.selectedSources.forEach(i => {
    const sk = catalog.sourceSkills[i];
    if (sk && !s.sourceSkills.some(x => x.name === sk.name)) s.sourceSkills.push({ name: sk.name, category: sk.category || 'Fonte', icon: sk.icon || '', desc: sk.desc || '' });
  });
}

function sheetSkillsFromChoices(s, choices, ctx) {
  const { catalog, races, raceObj, baseRaceObj, subraceObj, undead, classObj, rules, classFx, classX, raceFx } = ctx;
  const trim = (x) => String(x || '').trim();
  // Habilidades de raça e de classe: inatas + 1 escolhida de cada
  const raceSk = getRaceSkillLists(raceObj, subraceObj, baseRaceObj);
  // Morto-Vivo: traços da raça original marcados como perdidos não entram (sem trava de quantidade)
  const lost = undead ? getUndeadLostTraits(choices) : [];
  raceSk.innate.forEach(sk => {
    if (lost.includes(sk.name) && baseRaceObj && (baseRaceObj.skills || []).some(b => b.name === sk.name)) return;
    if (!s.raceSkills.some(x => x.name === sk.name)) s.raceSkills.push(toSheetSkill(sk, 'Inata'));
  });
  const rChoice = getCreationChoiceSkill(choices, races, 'race');
  if (rChoice) s.raceSkills.push(toSheetSkill(rChoice, 'Escolha Racial'));
  const lostText = undead ? trim(choices.undeadLostText) : '';
  if (undead && (lost.length || lostText)) {
    s.raceSkills.push({ name: 'Traços Perdidos (Morto-Vivo)', type: 'Nota', rank: '', icon: '🦴', desc: `Traços da raça original (${baseRaceObj ? baseRaceObj.title : '—'}) perdidos ao virar Morto-Vivo: ${[...lost, ...(lostText ? [lostText] : [])].join('; ')}.` });
  }

  const classSk = getClassSkillLists(classObj);
  classSk.innate.forEach(sk => s.classSkills.push(toSheetSkill(sk, 'Inata de Classe')));
  const cChoice = getCreationChoiceSkill(choices, races, 'class', classObj);
  if (cChoice) s.classSkills.push(toSheetSkill(cChoice, 'Especialização'));

  // Ataques Básicos: punhos (padrão) + ataques naturais da raça (e da raça original do Morto-Vivo)
  s.basicAttacks = createDefaultBasicAttacks();
  [raceObj, baseRaceObj].filter(Boolean).forEach(r => parseRaceNaturalAttacks(r).forEach(a => {
    if (!s.basicAttacks.some(x => wizNorm(x.name) === wizNorm(a.name))) s.basicAttacks.push(a);
  }));
  applyClassBasicAttackStep(s, classObj);
}

// Progressão, pontos do nível 1, Bônus de 1ª Classe, slots extras e DEF/ESQ/PP/Deslocamento
function sheetProgressionFromChoices(s, choices, ctx) {
  const { catalog, races, raceObj, baseRaceObj, subraceObj, undead, classObj, rules, classFx, classX, raceFx } = ctx;
  // Progressão: classe principal registrada (Mítica começa com Valor −1)
  if (classObj) registerMainClassOnSheet(s, classObj);
  // Pontos de Habilidade do nível 1 da classe (ex.: "Pontos de Técnica: +1 nos níveis 1, 3, 5")
  computeLevelGains(s, 1, null).forEach(g => { s.progression.points[g.kind] = (Number(s.progression.points[g.kind]) || 0) + g.amount; });
  // Bônus de 1ª Classe: pontos adicionais e PA Máximo permanente (Iniciativa é somada na rolagem)
  const fcb = getFirstClassBonus(classObj);
  if (fcb.spell) s.progression.points.spell = (Number(s.progression.points.spell) || 0) + fcb.spell;
  if (fcb.tech) s.progression.points.tech = (Number(s.progression.points.tech) || 0) + fcb.tech;
  if (fcb.paMax) s.vitals.paMax = (Number(s.vitals.paMax) || 0) + fcb.paMax;
  // Slots que a habilidade de classe dá (ex.: Path: Elemental → +2 slots de Magia Rank F)
  (classFx.slots || []).forEach(sl => s.progression.bonusSlots.push({ kind: sl.kind, rank: sl.rank, from: classFx.skill?.name || 'Habilidade de Classe' }));
  raceFx.slots.forEach(sl => s.progression.bonusSlots.push({ kind: sl.kind, rank: sl.rank, from: 'Raça' }));
  // DEF/ESQ/PP/Deslocamento por último: dependem de competências (Percepção) e habilidades (Defensivo: DEF base +1)
  applyCreationSecondaryStats(s, classObj, races);
}

// ---------------- distribuição automática (Gerador) ----------------
const SLOT_RANK_ORDER = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
// Evoluir um slot que já existe: E→D 1, D→C 1, C→B 2, B→A 3 pontos de habilidade
const SLOT_EVOLVE_COST = { E: 1, D: 1, C: 2, B: 3 };
const slotRankIdx =(r) => { const i = SLOT_RANK_ORDER.indexOf(String(r || '').toUpperCase()); return i < 0 ? 99 : i; };

// Toda EXP do personagem vira Pontos de Maestria. Quem chegou ao nível L ganhou pelo menos
// (L−1) × EXP_PER_LEVEL. Metade vai para a maestria principal e o resto se divide entre as outras.
// Sobe de nível como no treino: ao encher a barra, o excedente passa para o próximo nível.
function distributeMasteryPoints(sheet, points, primaryName) {
  const list = (sheet.masteries || []).filter(m => m.name);
  let pool = Math.max(0, Math.floor(Number(points) || 0));
  if (!list.length || !pool) return [];
  const primary = list.find(m => wizNorm(m.name) === wizNorm(primaryName)) || list.find(m => wizNorm(m.name) !== 'combate desarmado') || list[0];
  const others = list.filter(m => m !== primary);
  const share = others.length ? Math.floor(pool / 2 / others.length) : 0;
  const plan = others.map(m => [m, share]);
  plan.unshift([primary, pool - share * others.length]);
  const logs = [];
  plan.forEach(([m, n]) => {
    normalizeMasteryExp(m);
    m.exp = (Number(m.exp) || 0) + n;
    raiseMasteryLevels(m);
    logs.push(`${m.name} +${n}`);
  });
  ensureSheetProgression(sheet);
  sheet.progression.masteryPoints = 0;
  return logs;
}

// Gasta os Pontos de Habilidade criando skills nos slots vazios (1 ponto = 1 skill nova no slot,
// do rank mais baixo para o mais alto). Pontos de Técnica → Técnicas, de Magia → Magias,
// livres → o tipo preferido. O que não couber em slot fica guardado.
function spendSkillPointsOnSlots(sheet, preferKind, namer) {
  ensureSheetProgression(sheet);
  const p = sheet.progression;
  const expected = computeExpectedSlots(sheet);
  const listOf = (kind) => (kind === 'tech' ? sheet.techniques : sheet.spells);
  const freeRanks = (kind) => {
    const ranks = expected[kind].map(x => x.rank).filter(r => r !== '?').sort((a, b) => slotRankIdx(a) - slotRankIdx(b));
    return ranks.slice(countFilledSlots(listOf(kind)));
  };
  const created = [];
  const create = (kind) => {
    const rank = freeRanks(kind)[0];
    if (!rank) return false;
    const list = listOf(kind);
    const skill = namer(kind, rank, created.filter(c => c.kind === kind).length);
    const blank = list.findIndex(x => !String(x?.name || '').trim());
    BW.core.skillNivel.completar(skill);
    if (blank >= 0) list[blank] = skill; else list.push(skill);
    created.push({ kind, rank, name: skill.name });
    return true;
  };
  ['tech', 'spell'].forEach(kind => {
    while (p.points[kind] > 0 && create(kind)) p.points[kind]--;
  });
  const order = preferKind === 'spell' ? ['spell', 'tech'] : ['tech', 'spell'];
  while (p.points.free > 0 && order.some(k => create(k))) p.points.free--;

  // Sobrou ponto e não há slot vazio: evolui slots existentes (o de rank mais baixo primeiro)
  const evolve = (kind) => {
    const avail = () => (Number(p.points[kind]) || 0) + (Number(p.points.free) || 0);
    const cands = listOf(kind).filter(x => String(x?.name || '').trim() && SLOT_EVOLVE_COST[String(x.rank || 'E').toUpperCase()])
      .sort((a, b) => slotRankIdx(a.rank) - slotRankIdx(b.rank));
    const sk = cands.find(x => SLOT_EVOLVE_COST[String(x.rank || 'E').toUpperCase()] <= avail());
    if (!sk) return false;
    const from = String(sk.rank || 'E').toUpperCase();
    let cost = SLOT_EVOLVE_COST[from];
    const fromKind = Math.min(cost, Number(p.points[kind]) || 0);
    p.points[kind] -= fromKind;
    p.points.free -= cost - fromKind;
    // sobe 1 Rank e +1 no nível mais baixo (Complexidade ou Poder)
    const atual = BW.core.skillNivel.ler(sk);
    BW.core.skillNivel.evoluir(sk, atual.c <= atual.p && atual.c < 3 ? 'c' : 'p');
    created.push({ kind, rank: sk.rank, name: sk.name, evolvedFrom: from, cost });
    return true;
  };
  let guard = 0;
  while (guard++ < 50 && ['tech', 'spell'].some(k => (Number(p.points[k]) || 0) > 0 && evolve(k))) { /* pontos do próprio tipo */ }
  guard = 0;
  while (guard++ < 50 && (Number(p.points.free) || 0) > 0 && order.some(k => evolve(k))) { /* pontos livres */ }
  return created;
}

// ---------------- níveis acima do 1 (Gerador) ----------------
// Aplica as MESMAS regras do Level Up a cada nível: dado de HP + mod. VIT,
// dado de MP + mod. MEN (mínimo 1, aceita .5), pontos de habilidade da classe e
// +1 no Valor de Subclasse. Quando o Valor permite, adquire subclasse com o
// mesmo motor do Level Up (applySubclassAcquisition), escolhendo as opções sozinho.
// opts = { subclassMode: 'auto' | 'none' | <id da subclasse>, arch, preferKind }
function genGrowthDiceFor(sheet) {
  const p = sheet.progression;
  const src = (p.diceSource && findProgressionClass(p.diceSource)) || findProgressionClass(sheet.info.mainClass);
  const g = src ? parseGrowthDice(src.obj) : { hp: [], mp: [] };
  return {
    title: src ? src.obj.title : '—',
    hp: g.hp.length ? g.hp : [{ n: 1, sides: 8 }],
    mp: g.mp.length ? g.mp : [{ n: 1, sides: 8 }]
  };
}

function genThrowDice(parts, diceMode) {
  const faces = [];
  parts.forEach(pt => { for (let i = 0; i < pt.n; i++) faces.push(diceMode === 'rolar' ? rollDie(pt.sides) : (pt.sides + 1) / 2); });
  return faces;
}

function genAvgDice(parts) {
  return parts.reduce((t, pt) => t + pt.n * (pt.sides + 1) / 2, 0);
}

// Escolhas automáticas para uma subclasse (as mesmas perguntas do Level Up)
function genAutoSubclassChoices(sheet, obj, opts) {
  const rules = getSubclassRules(obj);
  const lastType = getClassTypeLabel(getLastAcquiredClassObj(sheet));
  const lineage = lastType === 'Física' ? 'spell' : (lastType === 'Mágica' ? 'tech' : '');
  const prefer = opts.preferKind || 'tech';
  let slotChoice = '';
  if (rules.slots.some(sl => sl.kind === 'lineage')) slotChoice = lineage || prefer;
  else if (rules.slots.some(sl => sl.kind === 'choice')) slotChoice = prefer;

  const mode = getSubclassSkillMode(obj);
  const sopts = luSkillOptionsFor(sheet, obj).filter(o => !o.auto);
  const fresh = shuffleCopy(sopts.filter(o => !o.owned));
  const owned = shuffleCopy(sopts.filter(o => o.owned && o.upgrade));
  const skillPicks = [...fresh, ...owned].slice(0, mode.mode === 'all' ? 0 : mode.count).map(o => o.i);

  // Atributos livres: se a subclasse confere HP depois da rolagem, reforça VIT; senão segue o arquétipo
  const free = parseSubclassAttrs(obj).free;
  const freeAttr = Object.fromEntries(BW_ATTR_KEYS.map(k => [k, 0]));
  const hpCheck = rules.prereqChecks.some(c => c.after);
  const prio = hpCheck ? ['VIT', ...(opts.arch?.attrPriority || [])] : (opts.arch?.attrPriority || ['VIT', 'MEN']);
  const top = [...new Set(prio)].slice(0, 2);
  for (let i = 0; i < free; i++) freeAttr[top[i % top.length]]++;

  const comp = getSubclassCompOptions(obj);
  const curLvl = (o) => o.elementId ? (Number(sheet.elements[o.elementId]?.control) || 0) : (Number((sheet.competencies.find(c => wizNorm(c.name) === wizNorm(o.name)) || {}).level) || 0);
  const compPicks = shuffleCopy(comp.options.filter(o => curLvl(o) < 4 && !o.elementId)).slice(0, comp.count).map(o => o.key);

  const advPicks = [];
  if (rules.advantage && rules.advantage.category) {
    const strip = BW.core.texto.norm;
    const key = strip(rules.advantage.category).slice(0, 4);
    const pool = shuffleCopy(getGrimoireCatalog().advantages.filter(a => strip(a.category).includes(key) && !sheet.advantages.some(x => x.name === a.name)));
    pool.slice(0, rules.advantage.count).forEach(a => advPicks.push(a.name));
  }

  const srcPicks = shuffleCopy(subclassSourceOptions(sheet)).slice(0, rules.sources).map(sk => sk.name);

  const g = parseGrowthDice(obj);
  const cur = genGrowthDiceFor(sheet);
  const diceSwitch = !!(g.hp.length && g.mp.length && genAvgDice(g.hp) + genAvgDice(g.mp) > genAvgDice(cur.hp) + genAvgDice(cur.mp));
  return { slotChoice, skillPicks, freeAttr, compPicks, advPicks, srcPicks, diceSwitch };
}

// Subclasses que o Gerador tenta, na ordem
function genSubclassCandidates(sheet, mode) {
  const subs = getGrimoireCatalog().subclasses.filter(sc => isPlayableSubclass(sc));
  if (mode && mode !== 'auto' && mode !== 'none') {
    // A escolhida primeiro; depois de adquirida (e se não for repetível), as próximas são automáticas
    const chosen = subs.filter(sc => sc.id === mode);
    const ownedChosen = chosen.some(sc => (sheet.progression.classes || []).some(c => normClassTitle(c.title) === normClassTitle(sc.title)) && !getSubclassRules(sc).repeatable);
    return ownedChosen ? genVarietyOrder(sheet, subs.filter(sc => sc.id !== mode)) : chosen;
  }
  return genVarietyOrder(sheet, subs);
}

// Sorteio com variedade: primeiro as subclasses que a ficha ainda não tem; repetir (Warrior+, Paladin) fica por último
function genVarietyOrder(sheet, list) {
  const tem = sc => (sheet.progression?.classes || []).some(c => normClassTitle(c.title) === normClassTitle(sc.title));
  return [...shuffleCopy(list.filter(sc => !tem(sc))), ...shuffleCopy(list.filter(tem))];
}

const GEN_SEM_VALOR = 'Valor de Subclasse insuficiente';

// Pré-requisitos conferíveis antes de rolar (manuais ficam como "combinado com o Mestre")
// Mesma regra do Level Up (subclassEligibility), com o Valor do nível que está subindo (+1).
// "já possui" e GEN_SEM_VALOR vêm como marcas fixas: a subclasse escolhida passa por cima do resto, nunca delas.
function genPreEligible(sheet, obj) {
  const e = subclassEligibility(sheet, obj, { valor: (Number(sheet.progression.subclassValue) || 0) + 1 });
  return [
    ...(e.jaPossui ? ['já possui'] : []),
    ...(e.semValor ? [GEN_SEM_VALOR] : []),
    ...e.reasons.slice((e.jaPossui ? 1 : 0) + (e.semValor ? 1 : 0))
  ];
}

// HP e MP de um nível do Gerador (média dos dados ou rolados) + VIT/MEN
function genRollLevel(sheet, diceMode) {
  const dice = genGrowthDiceFor(sheet);
  const vitMod = calcBitsWorldModifier(sheet.attributes.VIT);
  const menMod = calcBitsWorldModifier(sheet.attributes.MEN);
  const hpFaces = genThrowDice(dice.hp, diceMode);
  if (sheetHasDivineResistance(sheet)) hpFaces.push(diceMode === 'rolar' ? rollDie(4) : 2.5);
  const mpFaces = genThrowDice(dice.mp, diceMode);
  return {
    dice, vitMod, menMod, hpFaces, mpFaces,
    hp: Math.max(1, roundHalf(hpFaces.reduce((x, y) => x + y, 0) + vitMod)),
    mp: Math.max(1, roundHalf(mpFaces.reduce((x, y) => x + y, 0) + menMod))
  };
}

// Tenta adquirir uma subclasse no nível L. Devolve { acquired, roll } (os dois podem ser null).
// Se um pré-requisito "depois" falhar (ex.: Avenger sem HP > 35), desfaz a ficha e tenta a próxima.
function genTryLevelSubclass(sheet, L, { mode, forced, diceMode, opts, report }) {
  for (const obj of genSubclassCandidates(sheet, mode)) {
    const pre = genPreEligible(sheet, obj);
    // Só a 1ª aquisição da escolhida é "pedida": repetir (Warrior+, Paladin) segue as regras normais
    const isChosen = forced && obj.id === mode && !(sheet.progression.classes || []).some(c => normClassTitle(c.title) === normClassTitle(obj.title));
    // A escolhida passa por cima dos pré-requisitos (fica nas notas), mas nunca do Valor nem de "já possui"
    if (pre.length && (!isChosen || pre.includes('já possui') || pre.includes(GEN_SEM_VALOR))) continue;
    const snapshot = JSON.stringify(sheet);
    const ch = genAutoSubclassChoices(sheet, obj, opts);
    const pendGains = computeLevelGains(sheet, L, { obj, slotChoice: ch.slotChoice });
    const divineNow = !sheetHasDivineResistance(sheet);
    const res = applySubclassAcquisition(sheet, obj, ch, L);
    const roll = genRollLevel(sheet, diceMode);
    let divine = 0;
    if (divineNow && sheetHasDivineResistance(sheet)) {
      // Divine Resistance escolhida agora: 1d4 por nível (o deste nível já está no genRollLevel)
      divine = roundHalf(genThrowDice([{ n: L - 1, sides: 4 }], diceMode).reduce((x, y) => x + y, 0));
    }
    const hpAfter = roundHalf((Number(sheet.vitals.hpMax) || 0) + roll.hp + res.retro.hp + divine);
    const after = getSubclassRules(obj).prereqChecks.filter(c => c.after && !c.test(sheet, { hpMaxAfter: hpAfter }));
    if (after.length) {
      const restored = JSON.parse(snapshot);
      Object.keys(sheet).forEach(k => delete sheet[k]);
      Object.assign(sheet, restored);
      report.skipped.push(`${obj.title} no Nv ${L} (HP ficaria ${hpAfter})`);
      continue;
    }
    return { acquired: { obj, res, divine, pendGains, pre }, roll };
  }
  return { acquired: null, roll: null };
}

// Subclasse adquirida no nível: PA acompanha os atributos novos e as notas vão para o relatório
function genApplyAcquiredReport(sheet, acquired, L, report) {
  const before = paFormulas(acquired.res.attrsBefore);
  const now = paFormulas(sheet.attributes);
  ['paMax', 'paInit', 'paRegen'].forEach(k => { sheet.vitals[k] = (Number(sheet.vitals[k]) || 0) + (now[k] - before[k]); });
  report.acquired.push(`${acquired.obj.title} (Nv ${L})`);
  if (acquired.pre.length) report.notes.push(`${acquired.obj.title}: pré-requisito não cumprido (${acquired.pre.join('; ')}) — liberado pelo Gerador`);
  const manual = getSubclassRules(acquired.obj).manualPrereq;
  if (manual) report.notes.push(`${acquired.obj.title}: ${manual}${/mestre/i.test(manual) ? '' : ' (combinar com o Mestre)'}`);
  acquired.res.notes.forEach(n => report.notes.push(`${acquired.obj.title}: ${n}`));
  if (acquired.res.mpBonus) report.notes.push(`${acquired.res.mpBonusLabel} = +${acquired.res.mpBonus} MP Máx`);
  if (acquired.res.retro.hp || acquired.res.retro.mp) report.notes.push(`${acquired.obj.title}: HP/MP retroativo ${formatMod(acquired.res.retro.hp)} HP / ${formatMod(acquired.res.retro.mp)} MP`);
  if (acquired.divine) report.notes.push(`Divine Resistance: +${acquired.divine} HP retroativo`);
}

function advanceSheetLevels(sheet, targetLevel, diceMode = 'media', opts = {}) {
  ensureSheetProgression(sheet);
  const target = Math.min(MAX_CHAR_LEVEL, Math.max(1, Number(targetLevel) || 1));
  const mode = opts.subclassMode || 'none';
  const forced = mode !== 'auto' && mode !== 'none';
  const report = { acquired: [], skipped: [], notes: [] };

  for (let L = (Number(sheet.info.level) || 1) + 1; L <= target; L++) {
    const gains = computeLevelGains(sheet, L, null);
    let acquired = null;
    let roll = null;
    if (mode !== 'none' && subclassesInReach(sheet, (Number(sheet.progression.subclassValue) || 0) + 1).length) {
      ({ acquired, roll } = genTryLevelSubclass(sheet, L, { mode, forced, diceMode, opts, report }));
    }
    const p = sheet.progression; // desfazer uma tentativa troca o objeto: lido de novo a cada nível

    if (!roll) roll = genRollLevel(sheet, diceMode);
    const levelGains = acquired ? acquired.pendGains : gains;
    const hpGain = roundHalf(roll.hp + getSheetRaceHpPerLevel(sheet) + (acquired ? acquired.res.retro.hp + acquired.divine : 0));
    const mpGain = roundHalf(roll.mp + (acquired ? acquired.res.retro.mp + acquired.res.mpBonus : 0));
    sheet.vitals.hpMax = roundHalf((Number(sheet.vitals.hpMax) || 0) + hpGain);
    sheet.vitals.mpMax = roundHalf((Number(sheet.vitals.mpMax) || 0) + mpGain);
    sheet.info.level = L;
    levelGains.forEach(g => { p.points[g.kind] = (Number(p.points[g.kind]) || 0) + g.amount; });
    if (!acquired) p.subclassValue = (Number(p.subclassValue) || 0) + 1;
    if (acquired) genApplyAcquiredReport(sheet, acquired, L, report);
    p.log.push({
      from: L - 1, to: L, date: new Date().toLocaleDateString('pt-BR'), generated: true,
      hp: { label: diceLabel(roll.dice.hp), faces: diceMode === 'rolar' ? roll.hpFaces : [], mod: roll.vitMod, total: hpGain },
      mp: { label: diceLabel(roll.dice.mp), faces: diceMode === 'rolar' ? roll.mpFaces : [], mod: roll.menMod, total: mpGain },
      points: levelGains.map(g => ({ kind: g.kind, amount: g.amount, source: g.source })),
      subclass: acquired ? acquired.obj.title : ''
    });
  }
  sheet.vitals.hpCur = sheet.vitals.hpMax;
  sheet.vitals.mpCur = sheet.vitals.mpMax;
  sheet.progression.valueEstimated = false;
  const atpBar = (sheet.vitals.extraBars || []).find(b => (b.name || '').toUpperCase() === 'ATP');
  if (atpBar) { atpBar.max = computeEcalATP(sheet); atpBar.cur = atpBar.max; }
  if (forced && !report.acquired.length) report.notes.push(`Subclasse escolhida não foi adquirida até o Nv ${target}${report.skipped.length ? ` (${report.skipped.join('; ')})` : ' (Valor de Subclasse insuficiente)'}.`);
  sheet.__genReport = report;
  return sheet;
}

// ---------------- salvar a ficha criada ----------------
function commitCreatedSheet(newSheet, inNewSlot) {
  if (inNewSlot) addNewSheetSlot(newSheet, true);
  else {
    playerSheet = ensureSheetStructure(newSheet);
    savePlayerSheet();
  }
}
