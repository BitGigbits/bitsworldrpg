// =========================================================================
// GERADOR SEMI-ALEATÓRIO DE PERSONAGEM / NPC (9 ARQUÉTIPOS + REGRAS OFICIAIS)
// =========================================================================
const GENERATOR_ARCHETYPES = [
  {
    id: 'random',
    icon: '🎲',
    name: 'Totalmente Aleatório (Imprevisível)',
    desc: 'Distribui atributos (+8/+8/+5/+5/+3/+3/+1/+1), perícias, maestrias e fontes sem filtro de sinergia — pode gerar combinações inusitadas!',
    attrPriority: null,
    socialPriority: null,
    compKeywords: [],
    masteryKeywords: [],
    sourceKeywords: [],
    advCategories: [],
    preferredElements: []
  },
  {
    id: 'melee',
    icon: '⚔️',
    name: 'Combatente Físico (Corpo a Corpo)',
    desc: 'Foco em dano corpo a corpo e pressão constante. Prioriza FOR, VIT e DES/AGI, vantagens de Luta e fontes Marciais/Armamentistas.',
    attrPriority: ['FOR', 'VIT', 'DES', 'AGI', 'CON', 'MEN', 'SOR', 'INT'],
    socialPriority: ['Intimidacao', 'Labia', 'Psique', 'Aparencia', 'Enganacao'],
    compKeywords: ['aeróbico', 'impulso', 'fortitude', 'reflexos', 'acrobacia', 'percepção'],
    masteryKeywords: ['espada', 'machado', 'lança', 'martelo', 'manopla', 'combate', 'versátil', 'arma pesada'],
    sourceKeywords: ['marciais', 'armamentista', 'incremento'],
    advCategories: ['Luta'],
    preferredElements: ['fogo', 'terra', 'trovao']
  },
  {
    id: 'agile',
    icon: '🏹',
    name: 'Ágil / Furtivo / Atirador',
    desc: 'Alta mobilidade, precisão crítica e ataques à distância ou emboscadas. Prioriza AGI, DES e SOR.',
    attrPriority: ['AGI', 'DES', 'SOR', 'FOR', 'MEN', 'CON', 'VIT', 'INT'],
    socialPriority: ['Enganacao', 'Labia', 'Aparencia', 'Psique', 'Intimidacao'],
    compKeywords: ['furtividade', 'acrobacia', 'ladinagem', 'reflexos', 'percepção', 'intuição'],
    masteryKeywords: ['ágil', 'longo alcance', 'distância', 'arremesso', 'fogo simples'],
    sourceKeywords: ['armamentista', 'marciais', 'incremento'],
    advCategories: ['Luta', 'Aventura'],
    preferredElements: ['vento', 'escuridao', 'trovao']
  },
  {
    id: 'tank',
    icon: '🛡️',
    name: 'Tanque / Linha de Frente',
    desc: 'Muralha defensiva com alto HP, Defesa e resistência a controle. Prioriza VIT, FOR e MEN.',
    attrPriority: ['VIT', 'FOR', 'MEN', 'CON', 'DES', 'AGI', 'SOR', 'INT'],
    socialPriority: ['Intimidacao', 'Psique', 'Labia', 'Aparencia', 'Enganacao'],
    compKeywords: ['fortitude', 'aeróbico', 'percepção', 'impulso', 'sobrevivência', 'religião'],
    masteryKeywords: ['arma pesada', 'marcial corpo', 'versátil', 'combate'],
    sourceKeywords: ['incremento', 'armamentista', 'marciais'],
    advCategories: ['Luta', 'Devoção'],
    preferredElements: ['terra', 'agua', 'luz']
  },
  {
    id: 'caster',
    icon: '🔮',
    name: 'Conjurador Elemental / Ofensivo',
    desc: 'Especialista em magias destrutivas e alto Controle Elemental. Prioriza INT, MEN e CON.',
    attrPriority: ['INT', 'MEN', 'CON', 'DES', 'SOR', 'AGI', 'VIT', 'FOR'],
    socialPriority: ['Psique', 'Labia', 'Enganacao', 'Aparencia', 'Intimidacao'],
    compKeywords: ['controle elemental', 'misticismo', 'investigação', 'sobrenatural', 'história', 'percepção'],
    masteryKeywords: ['catalisador'],
    sourceKeywords: ['elemental', 'potencializar'],
    advCategories: ['Arcano'],
    preferredElements: ['fogo', 'trovao', 'agua', 'vento']
  },
  {
    id: 'support',
    icon: '✨',
    name: 'Suporte / Curandeiro / Utilidade',
    desc: 'Mantém o grupo vivo, purifica penalidades e concede bônus táticos. Prioriza MEN, CON e INT.',
    attrPriority: ['MEN', 'CON', 'INT', 'SOR', 'VIT', 'DES', 'AGI', 'FOR'],
    socialPriority: ['Labia', 'Psique', 'Aparencia', 'Enganacao', 'Intimidacao'],
    compKeywords: ['medicina', 'religião', 'misticismo', 'natureza', 'sobrenatural', 'percepção'],
    masteryKeywords: ['catalisador', 'marcial corpo'],
    sourceKeywords: ['elemental', 'potencializar', 'vida diária'],
    advCategories: ['Devoção', 'Arcano'],
    preferredElements: ['luz', 'agua', 'vento']
  },
  {
    id: 'debuffer',
    icon: '🕸️',
    name: 'Debuffer / Controle de Grupo & Área',
    desc: 'Especialista em travar inimigos, aplicar penalidades em área, drenar PA/status e dominar o campo de batalha. Prioriza INT, MEN e DES.',
    attrPriority: ['INT', 'MEN', 'DES', 'CON', 'SOR', 'AGI', 'VIT', 'FOR'],
    socialPriority: ['Intimidacao', 'Enganacao', 'Psique', 'Labia', 'Aparencia'],
    compKeywords: ['misticismo', 'controle elemental', 'sobrenatural', 'investigação', 'intuição', 'percepção'],
    masteryKeywords: ['catalisador', 'ágil', 'longo alcance'],
    sourceKeywords: ['elemental', 'potencializar', 'incremento'],
    advCategories: ['Arcano', 'Aventura'],
    preferredElements: ['veneno', 'escuridao', 'terra', 'trovao', 'vento']
  },
  {
    id: 'social',
    icon: '🎭',
    name: 'Social / Diplomata / Estrategista',
    desc: 'Domina negociações, blefes, leitura de intenções e liderança tática. Prioriza atributos Sociais, INT, CON e SOR.',
    attrPriority: ['INT', 'CON', 'SOR', 'MEN', 'DES', 'AGI', 'VIT', 'FOR'],
    socialPriority: ['Labia', 'Enganacao', 'Aparencia', 'Psique', 'Intimidacao'],
    compKeywords: ['intuição', 'investigação', 'história', 'local', 'jogos de azar', 'percepção'],
    masteryKeywords: ['ágil', 'versátil', 'fogo simples'],
    sourceKeywords: ['vida diária', 'potencializar', 'incremento'],
    advCategories: ['Aventura', 'Devoção'],
    preferredElements: ['luz', 'vento', 'psiquico']
  },
  {
    id: 'hybrid',
    icon: '⚡',
    name: 'Híbrido / Mágico-Marcial',
    desc: 'Combina golpes armados com encantamentos elementais e reforço físico. Equilibra FOR/DES com INT/MEN.',
    attrPriority: ['FOR', 'INT', 'DES', 'MEN', 'VIT', 'AGI', 'CON', 'SOR'],
    socialPriority: ['Labia', 'Intimidacao', 'Psique', 'Aparencia', 'Enganacao'],
    compKeywords: ['controle elemental', 'reflexos', 'acrobacia', 'misticismo', 'fortitude', 'impulso'],
    masteryKeywords: ['versátil', 'ágil', 'catalisador', 'combate'],
    sourceKeywords: ['marciais', 'elemental', 'incremento', 'armamentista'],
    advCategories: ['Luta', 'Arcano'],
    preferredElements: ['trovao', 'fogo', 'agua']
  }
];

const GENERATOR_NAMES_M = ['Kaelen', 'Darius', 'Roran', 'Lucian', 'Vaelen', 'Garrick', 'Soren', 'Aldric', 'Zeph', 'Orin', 'Tarek', 'Cassian', 'Draven', 'Renji', 'Kuro', 'Bram'];
const GENERATOR_NAMES_F = ['Lyra', 'Seraphina', 'Kaelis', 'Mira', 'Isolde', 'Vespera', 'Nymeria', 'Freya', 'Elowen', 'Ayla', 'Soraia', 'Yuki', 'Thalia', 'Rivena', 'Nyx', 'Celeste'];
const GENERATOR_SURNAMES = ['Vance', 'Blackwood', 'Solstice', 'Ironhart', 'Nightveil', 'Stormborn', 'Ashford', 'Duskwalker', 'Frostwhisper', 'Valen', 'Kurosawa', 'Pendragon', 'Silverwind', 'Grimm'];

let generatorConfig = {
  name: '',
  gender: 'RANDOM',
  level: 1,
  raceId: 'RANDOM',
  subraceIdx: 'RANDOM',
  baseRaceId: 'RANDOM',
  classId: 'RANDOM',
  archetypeId: 'melee',
  levelDice: 'media', // níveis acima do 1: 'media' (média dos dados) ou 'rolar'
  subclassMode: 'auto', // 'auto' (quando o Valor permitir), 'none' ou o id de uma subclasse
  includeStarterGear: true,
  createInNewSlot: true
};

function openGeneratorModal() {
  const modal = document.getElementById('generator-modal');
  modal.classList.remove('hidden');
  renderGeneratorModal();
  document.getElementById('generator-body').scrollTop = 0;
}

function closeGeneratorModal() {
  const modal = document.getElementById('generator-modal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

// Sexo/gênero: Masculino e Feminino na maioria das vezes; Neutro, Outro e Indefinido raramente (~10%)
const GENERATOR_GENDERS = ['Masculino', 'Feminino', 'Neutro', 'Outro', 'Indefinido'];
function rollGeneratorGender() {
  return Math.random() < 0.9 ? pickRandom(['Masculino', 'Feminino']) : pickRandom(['Neutro', 'Outro', 'Indefinido']);
}

function generateRandomCharacterName(gender) {
  const g = gender === 'RANDOM' ? rollGeneratorGender() : gender;
  const first = g === 'Feminino' ? pickRandom(GENERATOR_NAMES_F)
    : g === 'Masculino' ? pickRandom(GENERATOR_NAMES_M)
    : pickRandom([...GENERATOR_NAMES_M, ...GENERATOR_NAMES_F]);
  const last = pickRandom(GENERATOR_SURNAMES);
  return `${first} ${last}`;
}

function randomizeGeneratorOptions() {
  const catalog = getGrimoireCatalog();
  const randRace = pickRandom(catalog.races);
  const nonUndead = catalog.races.filter(r => !isUndeadRace(r));
  const randBase = pickRandom(nonUndead);
  const randClass = pickRandom(catalog.classes);
  const randArch = pickRandom(GENERATOR_ARCHETYPES);

  generatorConfig.gender = rollGeneratorGender();
  generatorConfig.name = generateRandomCharacterName(generatorConfig.gender);
  generatorConfig.raceId = randRace ? randRace.id : 'RANDOM';
  generatorConfig.subraceIdx = 'RANDOM'; // o sorteio da sub-raça (inclusive "nenhuma" no Anjo) fica na geração
  generatorConfig.baseRaceId = randBase ? randBase.id : 'RANDOM';
  generatorConfig.classId = randClass ? randClass.id : 'RANDOM';
  generatorConfig.archetypeId = randArch ? randArch.id : 'random';
  renderGeneratorModal();
}

// As opções são desenhadas por screens/gerador.js; este nome continua valendo.
function renderGeneratorModal() {
  BW.telas.gerador.render();
}

// ---------------- escolhas automáticas (mesmo formato do Wizard) ----------------
// Classes preferidas por arquétipo: as de id listado mais qualquer classe do livro do mesmo tipo (física/mágica/mista).
const GENERATOR_ARCH_CLASSES = {
  melee: { ids: ['class-warrior', 'class-brawler'], kinds: ['fisica'] },
  agile: { ids: ['class-brawler', 'class-warrior', 'class-olhosmisticos'], kinds: ['fisica'] },
  tank: { ids: ['class-warrior', 'class-antimage'], kinds: ['fisica', 'mista'] },
  caster: { ids: ['class-mage', 'class-olhosmisticos'], kinds: ['magica'] },
  support: { ids: ['class-whitemage', 'class-olhosmisticos'], kinds: ['magica'] },
  debuffer: { ids: ['class-mage', 'class-antimage', 'class-olhosmisticos'], kinds: ['magica', 'mista'] },
  social: { ids: ['class-olhosmisticos', 'class-whitemage', 'class-mage'], kinds: ['magica', 'mista'] },
  hybrid: { ids: ['class-antimage', 'class-warrior', 'class-mage'], kinds: ['mista'] }
};

const textHasAny = (txt, kws) => (kws || []).some(kw => wizNorm(txt).includes(wizNorm(kw)));

// Ordena índices de uma lista: primeiro os que batem com o arquétipo (embaralhados), depois o resto (embaralhado)
function preferredIndexOrder(list, matches) {
  const idx = list.map((_, i) => i);
  const good = shuffleCopy(idx.filter(i => matches(list[i])));
  const rest = shuffleCopy(idx.filter(i => !matches(list[i])));
  return [...good, ...rest];
}

// true = sorteia entre todas as classes permitidas (sem a preferência do arquétipo).
// Usado quando a subclasse escolhida pede uma classe de origem que o arquétipo não costuma ter.
let genAnyClass = false;

function pickGeneratorClass(catalog, arch, raceObj) {
  if (generatorConfig.classId !== 'RANDOM') return catalog.classes.find(c => c.id === generatorConfig.classId) || catalog.classes[0];
  // Classes que a raça não pode ter ("Não podem ser White Mage..." no livro) ficam fora do sorteio
  const allowed = catalog.classes.filter(c => !isClassForbiddenForRace(c, raceObj) && !isDraftClass(c));
  const pool = allowed.length ? allowed : catalog.classes;
  const pref = genAnyClass ? null : GENERATOR_ARCH_CLASSES[arch.id];
  if (!pref) return pickRandom(pool);
  // Preferidas pelo id OU pelo tipo (física/mágica/mista): uma classe nova do livro entra no sorteio pelo tipo
  const prefer = pool.filter(c => pref.ids.includes(c.id) || pref.kinds.some(k => getClassKinds(c).has(k)));
  return pickRandom(prefer.length ? prefer : pool);
}

// Altura e idade pelas faixas do livro ("Altura: 1,45m a 2,10m | Idade: 80–100 anos").
// A "Idade" do livro é a expectativa de vida: o personagem começa adulto jovem, entre ~18% e ~40% dela.
// Morto-Vivo usa a raça original. Sem faixa no livro: 1,55–1,95m e 18–39 anos.
function rollGeneratorAgeHeight(raceObj, subraceObj) {
  const txt = bwRaceText(subraceObj, raceObj);
  const num = s => Number(String(s).replace(',', '.'));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const h = txt.match(/Altura:\s*(\d+(?:[.,]\d+)?)\s*m?\s*a\s*(\d+(?:[.,]\d+)?)\s*m/i);
  const [hMin, hMax] = h ? [num(h[1]), num(h[2])] : [1.55, 1.95];
  const a = txt.match(/Idade:\s*(\d+)\s*[–-]\s*(\d+)\s*anos/i);
  let age;
  if (a) {
    const life = rnd(num(a[1]), num(a[2]));
    const lo = Math.max(18, Math.round(life * 0.18));
    age = Math.round(rnd(lo, Math.max(lo, life * 0.40)));
  } else age = 18 + Math.floor(Math.random() * 22);
  return { age: `${age} anos`, height: `${rnd(hMin, hMax).toFixed(2).replace('.', ',')}m` };
}

// Escolhas de criação do Gerador (mesmo formato do Wizard), na ordem dos sorteios.
// Cada parte recebe (choices, g): g guarda catálogo, arquétipo, raça, classe, regras e o
// nível já acumulado por competência (compLvl / lvlOf), para nada passar de +4.
function generateCreationChoices(catalog, arch) {
  const { choices, raceObj, baseRaceObj, subraceIdx, classObj } = genChoicesIdentity(catalog, arch);
  // Habilidades de escolha de raça e de classe primeiro: algumas mudam o resto (Mestre de Armas = +2 maestrias,
  // Alta Socialização = +2 pontos sociais)
  const races = resolveCreationRaces(catalog, choices);
  const raceChoice = getRaceSkillLists(races.raceObj, races.subraceObj, races.baseRaceObj).choice;
  const classChoice = getClassSkillLists(classObj).choice;
  choices.selectedRaceChoiceSkillIdx = raceChoice.length ? Math.floor(Math.random() * raceChoice.length) : '';
  choices.selectedClassChoiceSkillIdx = classChoice.length ? Math.floor(Math.random() * classChoice.length) : '';
  const rules = getCreationClassRules(classObj, catalog, choices);
  const elIds = BASE_ELEMENTS_LIST.map(e => e.id);
  const g = {
    catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, elIds,
    prefEls: (arch.preferredElements || []).filter(id => elIds.includes(id)),
    compLvl: {}, lvlOf: null
  };
  [genChoicesAttributes, genChoicesBirth, genChoicesAdvantages, genChoicesCompetencies, genChoicesClassComps,
    genChoicesFirstClassCtrl, genChoicesMasteries, genChoicesClassExtra, genChoicesSources, genChoicesSocialPoints].forEach(fn => fn(choices, g));
  return choices;
}

// Raça (e a original do Morto-Vivo), sub-raça, classe, nome, gênero, idade e altura
function genChoicesIdentity(catalog, arch) {
  const nonUndead = catalog.races.filter(r => !isUndeadRace(r));
  const raceObj = generatorConfig.raceId === 'RANDOM'
    ? pickRandom(catalog.races)
    : (catalog.races.find(r => r.id === generatorConfig.raceId) || catalog.races[0]);
  const baseRaceObj = isUndeadRace(raceObj)
    ? (generatorConfig.baseRaceId === 'RANDOM' ? pickRandom(nonUndead) : (nonUndead.find(r => r.id === generatorConfig.baseRaceId) || nonUndead[0]))
    : null;
  const subCount = (raceObj?.subraces || []).length;
  // Sub-raça opcional (Anjo): "nenhuma" também entra no sorteio
  const subOptional = isSubraceOptional(raceObj);
  const rollSub = () => {
    const i = Math.floor(Math.random() * (subCount + (subOptional ? 1 : 0)));
    return i < subCount ? String(i) : '';
  };
  const cfgSub = generatorConfig.subraceIdx;
  const subraceIdx = !subCount ? ''
    : cfgSub === 'NONE' && subOptional ? ''
    : (cfgSub === 'RANDOM' || cfgSub === '' || cfgSub === 'NONE' || !raceObj.subraces[Number(cfgSub)] ? rollSub() : String(cfgSub));
  const classObj = pickGeneratorClass(catalog, arch, raceObj);

  const sex = generatorConfig.gender === 'RANDOM' ? rollGeneratorGender() : generatorConfig.gender;
  const choices = {
    name: generatorConfig.name.trim() || generateRandomCharacterName(sex),
    player: '', sex,
    ...rollGeneratorAgeHeight(baseRaceObj || raceObj, raceObj?.subraces?.[Number(subraceIdx)]),
    work: '', bond: '', goals: '',
    raceId: raceObj ? raceObj.id : '', subraceIdx, baseRaceId: baseRaceObj ? baseRaceObj.id : '',
    classId: classObj ? classObj.id : ''
  };
  // Morto-Vivo: +2/−2 aleatórios (traços perdidos ficam a cargo do Mestre: o Gerador não remove nenhum)
  if (hasUndeadAttrSwing(resolveCreationRaces(catalog, choices))) choices.undeadSwing = rollUndeadAttrSwing();
  return { choices, raceObj, baseRaceObj, subraceIdx, classObj };
}

function genChoicesAttributes(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds } = g;
  // Atributos: o pool oficial (+8/+8/+5/+5/+3/+3/+1/+1) na ordem de prioridade do arquétipo,
  // com leve variação (pares vizinhos às vezes trocam de lugar)
  let order = arch.attrPriority ? [...arch.attrPriority] : shuffleCopy(CHAR_ATTR_KEYS);
  if (arch.attrPriority) {
    for (let i = 0; i < order.length - 1; i += 2) if (Math.random() < 0.45) [order[i], order[i + 1]] = [order[i + 1], order[i]];
  }
  choices.allocations = {};
  order.forEach((k, i) => { choices.allocations[k] = CREATION_ATTR_POOL[i]; });
  // Nenhum atributo final abaixo de 1 (raça fraca + sub-raça + −2 aleatório): o atributo
  // em falta troca de pontos com o próximo valor maior da distribuição
  for (let guard = 0; guard < 8; guard++) {
    const fin = computeFinalCreationAttributes(choices, races, classObj);
    const low = CHAR_ATTR_KEYS.find(k => Number(fin[k]) < 1);
    if (!low) break;
    const cur = choices.allocations[low];
    const swap = CHAR_ATTR_KEYS.filter(k => choices.allocations[k] > cur).sort((a, b) => choices.allocations[a] - choices.allocations[b])[0];
    if (!swap) break;
    [choices.allocations[low], choices.allocations[swap]] = [choices.allocations[swap], cur];
  }
  const soc = rollCreationSocial(arch.socialPriority);
  choices.socialDice = soc.dice;
  choices.socialHigh = soc.high;
}

function genChoicesBirth(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds } = g;
  // Nascença: a 1ª resistência puxa para um elemento do arquétipo (70%)
  const counts = getRaceBirthRollCounts(raceObj, subraceIdx, baseRaceObj);
  choices.birthResists = Array.from({ length: counts.resist }, (_, i) => (i === 0 && prefEls.length && Math.random() < 0.7) ? pickRandom(prefEls) : pickRandom(elIds));
  choices.birthWeaknesses = Array.from({ length: counts.weakness }, () => pickRandom(elIds));
}

function genChoicesAdvantages(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds } = g;
  // Vantagens: inicial (preferindo as categorias do arquétipo) + as da classe, sem repetir
  const usedAdv = new Set();
  const advOrder = preferredIndexOrder(catalog.advantages, a => textHasAny(a.category, arch.advCategories));
  const takeAdv = (fits) => {
    const i = advOrder.find(ix => !usedAdv.has(ix) && fits(catalog.advantages[ix]));
    if (i === undefined) return -1;
    usedAdv.add(i);
    return i;
  };
  choices.selectedAdvantageIdx = takeAdv(() => true);
  choices.classAdvantages = rules.advantageSlots.map(slot => takeAdv(a => advantageFitsCats(a, slot.cats)));
}

function genChoicesCompetencies(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds } = g;
  // Competências da criação: 5 diferentes (palavras-chave do arquétipo primeiro) → 2 Amadoras e 3 Iniciantes
  // Nível já acumulado por competência (o Controle Elemental já começa com o que raça e nascença dão): nada passa de +4
  const ctrlNow = applyBirthAffinities(getRaceAutomaticAffinities(raceObj, subraceIdx, baseRaceObj), choices.birthResists, choices.birthWeaknesses);
  const compLvl = g.compLvl;
  const lvlOf = (name, elId) => {
    const k = wizNorm(name);
    if (compLvl[k] === undefined) compLvl[k] = elId ? (Number(ctrlNow[elId]?.control) || 0) : 0;
    return compLvl[k];
  };
  g.lvlOf = lvlOf;
  // Competências da raça: as fixas já contam no teto; as "à escolha" preferem o arquétipo
  const racesNow = resolveCreationRaces(catalog, choices);
  const raceComp = getRaceCompetencyRules(racesNow, catalog);
  raceComp.fixed.forEach(f => { lvlOf(f.name); compLvl[wizNorm(f.name)] += f.level; });
  choices.raceCompPicks = raceComp.choices.map(rc => {
    const ordered = preferredIndexOrder(rc.options, o => o.elementId ? prefEls.includes(o.elementId) : textHasAny(o.name, arch.compKeywords));
    const i = ordered.find(ix => lvlOf(rc.options[ix].name, rc.options[ix].elementId) + rc.level <= 4);
    if (i === undefined) return '';
    compLvl[wizNorm(rc.options[i].name)] += rc.level;
    return rc.options[i].key;
  });

  const compOrder = preferredIndexOrder(catalog.competencies, c => textHasAny(c.name, arch.compKeywords));
  choices.selectedComps = [];
  getCreationCompLevels(racesNow, catalog).forEach(level => {
    const idx = compOrder.find(i => {
      const c = catalog.competencies[i];
      return !choices.selectedComps.some(sc => sc.idx === i) && lvlOf(c.name, findControlElementByCompName(c.name)?.id) + level <= 4;
    });
    if (idx === undefined) return;
    choices.selectedComps.push({ idx, level });
    compLvl[wizNorm(catalog.competencies[idx].name)] += level;
  });
}

function genChoicesClassComps(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds, compLvl, lvlOf } = g;
  // Competências da classe: respeita o "até 2x"; prefere as do arquétipo e o Controle dos elementos preferidos
  const compPicks = [];
  const opPref = (op) => op.elementId ? prefEls.includes(op.elementId) : textHasAny(op.name, arch.compKeywords);
  const opOrder = preferredIndexOrder(rules.compOptions, opPref);
  for (let n = 0; n < rules.compCount; n++) {
    const groupCount = (g) => compPicks.filter(k => rules.compOptions.find(o => o.key === k)?.group === g).length;
    const i = opOrder.find(ix => {
      const op = rules.compOptions[ix];
      if (compPicks.filter(k => k === op.key).length >= op.max) return false;
      if (lvlOf(op.name, op.elementId) + 1 > 4) return false;
      return !op.group || groupCount(op.group) < (op.groupMax || op.max);
    });
    if (i !== undefined) compLvl[wizNorm(rules.compOptions[i].name)] += 1;
    compPicks.push(i === undefined ? '' : rules.compOptions[i].key);
  }
  choices.classCompPicks = compPicks;
}

function genChoicesFirstClassCtrl(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds, compLvl, lvlOf } = g;
  // Bônus de 1ª Classe: +1 Controle em N elementos distintos (preferindo os do arquétipo, sem passar de +4)
  const fcN = getFirstClassBonus(classObj).ctrlDistinct;
  choices.firstClassCtrl = [];
  if (fcN) {
    const elOrder = [...prefEls, ...shuffleCopy(elIds)].filter((id, i, a) => a.indexOf(id) === i);
    elOrder.forEach(id => {
      if (choices.firstClassCtrl.length >= fcN) return;
      const el = BASE_ELEMENTS_LIST.find(e => e.id === id);
      if (lvlOf(elementControlCompName(el), id) + 1 > 4) return;
      compLvl[wizNorm(elementControlCompName(el))] += 1;
      choices.firstClassCtrl.push(id);
    });
  }
}

function genChoicesMasteries(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds } = g;
  // Maestrias: Combate Desarmado e as automáticas da classe já vêm; escolhe as outras sem repetir
  const blocked = new Set(['combate desarmado', ...rules.autoMasteries.map(a => wizNorm(a.name))]);
  const mastOrder = preferredIndexOrder(catalog.masteries, m => textHasAny(m.name, arch.masteryKeywords))
    .filter(i => !blocked.has(wizNorm(catalog.masteries[i].name)));
  // As últimas (Mestre de Armas) precisam ser de arma
  const nWeap = rules.weaponMasteryExtra || 0;
  const firstPart = mastOrder.slice(0, rules.masteryCount - nWeap);
  const weapPart = mastOrder.filter(i => !firstPart.includes(i) && isWeaponMastery(catalog.masteries[i])).slice(0, nWeap);
  choices.selectedMasteries = [...firstPart, ...weapPart];
}

function genChoicesClassExtra(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds, compLvl, lvlOf } = g;
  // Escolhas da habilidade de classe (controle, resistências, maestria que sobe)
  const classFx = getClassChoiceEffect(choices, races, classObj);
  choices.classChoiceExtra = { ctrl: [], resist: [], masteryUp: '' };
  if (classFx.ctrl) {
    const els = [...prefEls, ...shuffleCopy(elIds)].filter((id, i, a) => a.indexOf(id) === i);
    for (let i = 0; i < classFx.ctrl.n; i++) {
      const used = [...new Set(choices.classChoiceExtra.ctrl)];
      const id = els.find(e => (used.includes(e) || used.length < classFx.ctrl.maxEls) && lvlOf(elementControlCompName(BASE_ELEMENTS_LIST.find(x => x.id === e)), e) + 1 <= 4);
      if (!id) break;
      compLvl[wizNorm(elementControlCompName(BASE_ELEMENTS_LIST.find(x => x.id === id)))] += 1;
      choices.classChoiceExtra.ctrl.push(id);
    }
  }
  if (classFx.resist) choices.classChoiceExtra.resist = shuffleCopy(elIds).slice(0, classFx.resist.n);
  if (classFx.masteryUp) {
    const w = choices.selectedMasteries.map(i => catalog.masteries[i]).find(m => m && isWeaponMastery(m));
    choices.classChoiceExtra.masteryUp = w ? w.name : '';
  }
}

function genChoicesSources(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds } = g;
  // Habilidades Fonte: a obrigatória da classe primeiro, depois as do arquétipo — só as que a ficha
  // cumpre os requisitos (Catalisador, Controle +1, atributo mínimo, classe mágica...)
  choices.selectedSources = [];
  let probe = null;
  try { probe = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify(choices))); } catch (e) { probe = null; }
  const canTake = (i) => !probe || !getSourceSkillUnmet(catalog.sourceSkills[i], probe, classObj).length;
  const srcOrder = preferredIndexOrder(catalog.sourceSkills, s => textHasAny(`${s.category} ${s.name}`, arch.sourceKeywords)).filter(canTake);
  const srcs = [];
  if (rules.sourceRequired.length) {
    const req = srcOrder.find(i => sourceMatchesRequired(catalog.sourceSkills[i], rules.sourceRequired));
    if (req !== undefined) srcs.push(req);
  }
  srcOrder.forEach(i => { if (srcs.length < rules.sourceCount && !srcs.includes(i)) srcs.push(i); });
  choices.selectedSources = srcs;
}

function genChoicesSocialPoints(choices, g) {
  const { catalog, arch, races, raceObj, baseRaceObj, subraceIdx, classObj, rules, prefEls, elIds } = g;
  // Pontos sociais da raça: no maior social do arquétipo que ainda não está no +6
  const sp = getRacialSocialPoints(races, getCreationChoiceSkill(choices, races, 'race'));
  const socOrder = [...(arch.socialPriority || []), ...shuffleCopy(CHAR_SOCIAL_KEYS)].filter((k, i, a) => CHAR_SOCIAL_KEYS.includes(k) && a.indexOf(k) === i && !sp.blocked.includes(k));
  const socNow = socialFromDice(choices.socialDice, choices.socialHigh);
  choices.socialBonusPicks = [];
  for (let i = 0; i < sp.count; i++) {
    const k = socOrder.find(x => socNow[x] < SOCIAL_MAX) || socOrder[0];
    choices.socialBonusPicks.push(k);
    socNow[k] += 1;
  }
}

// Nomes das skills criadas automaticamente nos slots (o Mestre/jogador ajusta o efeito depois)
const GENERATOR_TECH_NAMES = {
  melee: ['Golpe Firme', 'Investida Brutal', 'Corte em Arco', 'Golpe Duplo', 'Quebra-Guarda', 'Fúria de Lâminas'],
  agile: ['Tiro Certeiro', 'Passo Sombrio', 'Golpe Furtivo', 'Disparo Duplo', 'Rolamento Evasivo', 'Chuva de Flechas'],
  tank: ['Postura de Guarda', 'Golpe de Escudo', 'Provocação', 'Muralha Viva', 'Contra-ataque', 'Bastião'],
  default: ['Golpe Firme', 'Finta', 'Avanço Rápido', 'Contra-ataque', 'Golpe Duplo', 'Postura de Combate']
};
const GENERATOR_SPELL_PATTERNS = {
  support: ['Toque Restaurador', 'Bênção de {el}', 'Barreira de {el}', 'Purificação', 'Aura de {el}', 'Renovação'],
  debuffer: ['Prisão de {el}', 'Névoa de {el}', 'Maldição Enfraquecedora', 'Correntes de {el}', 'Zona de {el}', 'Dreno de Vigor'],
  social: ['Voz Persuasiva', 'Ilusão de {el}', 'Leitura de Intenções', 'Véu de {el}', 'Encanto', 'Presença Imponente'],
  default: ['Rajada de {el}', 'Lança de {el}', 'Barreira de {el}', 'Explosão de {el}', 'Encantar Arma ({el})', 'Tempestade de {el}']
};
const GENERATOR_RANK_COST = { E: 2, D: 3, C: 4, B: 5, A: 6, S: 8 };

function makeGeneratorSkillNamer(arch, elementName) {
  const el = (elementName || 'Mana').split(' ')[0];
  const techNames = shuffleCopy(GENERATOR_TECH_NAMES[arch.id] || GENERATOR_TECH_NAMES.default);
  const spellNames = shuffleCopy(GENERATOR_SPELL_PATTERNS[arch.id] || GENERATOR_SPELL_PATTERNS.default).map(n => n.replace('{el}', el));
  return (kind, rank, i) => {
    const cost = String(GENERATOR_RANK_COST[rank] || 2);
    const desc = 'Criada automaticamente pelo Gerador — defina o efeito exato com o Mestre.';
    if (kind === 'tech') {
      const base = techNames[i % techNames.length];
      return { name: i < techNames.length ? base : `${base} ${Math.floor(i / techNames.length) + 1}`, rank, costPA: cost, costMP: '0', sources: '', icon: '', desc };
    }
    const base = spellNames[i % spellNames.length];
    return { name: i < spellNames.length ? base : `${base} ${Math.floor(i / spellNames.length) + 1}`, rank, element: el, costPA: cost, costMP: cost, sources: '', icon: '', desc };
  };
}

// Ajusta as escolhas da criação aos pré-requisitos da subclasse escolhida, sem sair das regras:
// "FOR 10 ou mais" troca de lugar os valores do pool de atributos; "Maestria em X nível N" põe X
// entre as maestrias iniciais (nível 1). Mexe em ch e devolve ch.
function genFitSubclassPrereqs(ch, obj, catalog) {
  const labels = getSubclassRules(obj).prereqChecks.filter(c => !c.after).map(c => c.label);
  const classObj = resolveCreationClass(catalog, ch);
  const races = resolveCreationRaces(catalog, ch);
  const needs = labels.map(l => l.match(/^(FOR|VIT|AGI|DES|INT|MEN|CON|SOR) (\d+) ou mais$/)).filter(Boolean).map(m => ({ k: m[1], min: Number(m[2]) }));
  const locked = new Set(needs.map(n => n.k));
  needs.forEach(({ k, min }) => {
    const fin = computeFinalCreationAttributes(ch, races, classObj);
    const falta = min - Number(fin[k]);
    if (falta <= 0) return;
    const atual = ch.allocations[k];
    // o menor valor do pool que já basta, vindo de um atributo que não é pedido
    const troca = CHAR_ATTR_KEYS.filter(x => !locked.has(x) && ch.allocations[x] - atual >= falta)
      .sort((a, b) => ch.allocations[a] - ch.allocations[b])[0];
    if (troca) [ch.allocations[k], ch.allocations[troca]] = [ch.allocations[troca], atual];
  });
  labels.map(l => l.match(/^Maestria em (.+?) n[íi]vel (\d+)/i)).filter(Boolean).forEach(m => {
    const idx = catalog.masteries.findIndex(x => wizNorm(x.name) === wizNorm(m[1]));
    const sel = ch.selectedMasteries || [];
    if (idx < 0 || sel.includes(idx) || !sel.length) return;
    sel[sel.length - 1] = idx;
  });
  return ch;
}

// Monta a ficha gerada com a configuração atual (generatorConfig), sem salvar nem mexer na tela.
// Devolve { sheet, arch, issues }. Usado pelo botão Gerar e pelos testes.
function buildGeneratedCharacter() {
  const catalog = getGrimoireCatalog();
  const arch = GENERATOR_ARCHETYPES.find(a => a.id === generatorConfig.archetypeId) || GENERATOR_ARCHETYPES[0];

  // Gera as escolhas e confere com as MESMAS regras do Wizard (algumas tentativas, caso o sorteio caia num beco)
  // Subclasse escolhida: tenta montar um personagem que cumpra os pré-requisitos dela (classe de origem,
  // atributos, maestria…) já no nível 1. Só se nenhuma tentativa der, o Gerador libera e anota.
  const targetLvl = Math.min(MAX_CHAR_LEVEL, Math.max(1, Number(generatorConfig.level) || 1));
  const mode = generatorConfig.subclassMode || 'auto';
  const forcedObj = targetLvl > 1 && mode !== 'auto' && mode !== 'none' ? catalog.subclasses.find(sc => sc.id === mode) : null;
  const preFails = ch => {
    const trial = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify(ch)));
    ensureSheetProgression(trial);
    trial.progression.subclassValue = 99; // aqui só importam os pré-requisitos, não o Valor
    return genPreEligible(trial, forcedObj).filter(r => r !== GEN_SEM_VALOR).length;
  };
  let choices = null;
  let issues = [];
  let best = null;
  for (let attempt = 0; attempt < (forcedObj ? 80 : 8); attempt++) {
    genAnyClass = !!forcedObj && attempt >= 40;
    const ch = generateCreationChoices(catalog, arch);
    if (forcedObj) genFitSubclassPrereqs(ch, forcedObj, catalog);
    const iss = getCreationAllIssues(ch);
    const score = iss.length * 100 + (forcedObj ? preFails(ch) : 0);
    if (!best || score < best.score) best = { ch, iss, score };
    if (score === 0) break;
  }
  genAnyClass = false;
  choices = best.ch;
  issues = best.iss;

  const targetLevel = Math.min(MAX_CHAR_LEVEL, Math.max(1, Number(generatorConfig.level) || 1));
  const newSheet = buildCharacterSheetFromChoices(choices);
  const kinds = getClassKinds(resolveCreationClass(catalog, choices));
  const preferKind = kinds.has('magica') && !kinds.has('fisica') ? 'spell' : (kinds.has('fisica') ? 'tech' : (['caster', 'support', 'debuffer', 'social'].includes(arch.id) ? 'spell' : 'tech'));
  if (targetLevel > 1) advanceSheetLevels(newSheet, targetLevel, generatorConfig.levelDice, { subclassMode: generatorConfig.subclassMode || 'auto', arch, preferKind });
  const genReport = newSheet.__genReport || { acquired: [], notes: [] };
  delete newSheet.__genReport;

  // Distribuição automática: EXP acumulada → maestrias; Pontos de Habilidade → skills nos slots
  const firstPick = catalog.masteries[choices.selectedMasteries[0]];
  // EXP acumulada dos níveis + EXP de Maestria ganha nas subclasses
  const masteryLog = distributeMasteryPoints(newSheet, (targetLevel - 1) * EXP_PER_LEVEL + (Number(newSheet.progression?.masteryPoints) || 0), firstPick ? firstPick.name : '');
  const resistName = BASE_ELEMENTS_LIST.find(e => e.id === choices.birthResists[0])?.name;
  const createdSkills = spendSkillPointsOnSlots(newSheet, preferKind, makeGeneratorSkillNamer(arch, resistName));

  if (generatorConfig.includeStarterGear) {
    newSheet.inventoryData.coins = `${25 + targetLevel * 15} ${getShopData().currency}`;
    newSheet.inventoryData.freeItems.push(
      { name: 'Kit de Aventureiro & Ração (3 dias)', qty: 1, durability: '10/10', notes: 'Corda, pederneira e cantil' },
      { name: 'Poção de Cura Menor', qty: 2, durability: '1/1', notes: 'Recupera 1d8+2 HP' }
    );
    const weaponMastery = newSheet.masteries.find(m => wizNorm(m.name) !== 'combate desarmado');
    newSheet.inventoryData.weightedItems.push(
      { name: `${weaponMastery ? weaponMastery.name : 'Arma Inicial'} (Equipamento Inicial)`, qty: 1, weight: 2.5, durability: '20/20', notes: 'Arma principal da build — ajuste o dado de dano em Ataques Básicos', equipped: true, ...(weaponMastery ? { roll: { hitMastery: weaponMastery.name } } : {}) },
      { name: arch.id === 'tank' ? 'Armadura Reforçada + Escudo' : 'Traje de Viagem Leve', qty: 1, weight: arch.id === 'tank' ? 8.0 : 2.0, durability: '20/20', notes: 'Proteção básica' }
    );
  }

  newSheet.info.personality = `Arquétipo: ${arch.name}.`;
  const elNames = (ids) => ids.map(id => BASE_ELEMENTS_LIST.find(e => e.id === id)?.name || id).join(', ') || 'Nenhuma';
  const pts = newSheet.progression?.points || {};
  const ptsTxt = Object.entries(pts).filter(([, v]) => Number(v) > 0).map(([k, v]) => `${v} de ${({ tech: 'Técnica', spell: 'Magia', free: 'livre escolha' })[k] || k}`).join(', ');
  newSheet.notes = [
    `Gerado automaticamente (${arch.name}) — Nascença: Resistência(s) [${elNames(choices.birthResists)}] / Fraqueza(s) [${elNames(choices.birthWeaknesses)}].`,
    targetLevel > 1 ? `Níveis 2–${targetLevel} aplicados pelas regras do Level Up (${generatorConfig.levelDice === 'rolar' ? 'dados rolados' : 'média dos dados'}).` : '',
    genReport.acquired.length ? `Subclasses adquiridas: ${genReport.acquired.join(', ')}.` : '',
    ...genReport.notes,
    masteryLog.length ? `Pontos de Maestria (EXP acumulada) distribuídos: ${masteryLog.join(', ')}.` : '',
    createdSkills.some(c => !c.evolvedFrom) ? `Pontos de Habilidade — skills criadas (1 pt cada): ${createdSkills.filter(c => !c.evolvedFrom).map(c => `${c.name} (${c.kind === 'tech' ? 'Técnica' : 'Magia'} ${c.rank})`).join(', ')}.` : '',
    createdSkills.some(c => c.evolvedFrom) ? `Slots evoluídos: ${createdSkills.filter(c => c.evolvedFrom).map(c => `${c.name} ${c.evolvedFrom}→${c.rank} (${c.cost} pt)`).join(', ')}.` : '',
    ptsTxt ? `Pontos sem slot livre (guardados): ${ptsTxt}.` : '',
    issues.length ? `⚠️ Fora das regras: ${issues.map(i => i.msg).join(' ')}` : ''
  ].filter(Boolean).join('\n');
  newSheet.__genSummary = { report: genReport, createdSkills };
  return { sheet: newSheet, arch, issues };
}

function executeCharacterGenerator() {
  const { sheet: newSheet, arch, issues } = buildGeneratedCharacter();
  delete newSheet.__genSummary;
  commitCreatedSheet(newSheet, generatorConfig.createInNewSlot);
  closeGeneratorModal();
  renderCharacterSheetView();
  showToast(`🎲 Personagem "${playerSheet.info.name}" (${arch.name}) gerado na ficha!`, issues.length ? 'warning' : 'success');
}
