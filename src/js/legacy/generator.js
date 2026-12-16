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
  modal.classList.add('flex');
  renderGeneratorModal();
}

function closeGeneratorModal() {
  const modal = document.getElementById('generator-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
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

function renderGeneratorModal() {
  const catalog = getGrimoireCatalog();
  const selectedRace = generatorConfig.raceId !== 'RANDOM'
    ? catalog.races.find(r => r.id === generatorConfig.raceId)
    : null;
  const activeArch = GENERATOR_ARCHETYPES.find(a => a.id === generatorConfig.archetypeId) || GENERATOR_ARCHETYPES[0];

  const body = document.getElementById('generator-body');
  body.innerHTML = `
    <div class="space-y-4">
      <div class="p-3.5 rounded bg-grimoire-950 border border-purple-500/40 space-y-3">
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div class="sm:col-span-6">
            <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Nome (Vazio = Gerar Automaticamente)</label>
            <div class="flex gap-1.5">
              <input type="text" value="${esc(generatorConfig.name)}" oninput="generatorConfig.name = this.value" placeholder="Ex: Kaelen Vance (ou deixe vazio)" class="sheet-input w-full" />
              <button type="button" onclick="generatorConfig.name = generateRandomCharacterName(generatorConfig.gender); renderGeneratorModal();" class="px-2.5 py-1 rounded mmo-btn text-amber-300 font-bold text-xs shrink-0 cursor-pointer" title="Sortear Nome">🎲</button>
            </div>
          </div>
          <div class="sm:col-span-3">
            <label class="block text-[10px] font-mono uppercase text-pink-300 mb-1">Gênero</label>
            <select onchange="generatorConfig.gender = this.value" class="sheet-input w-full">
              <option value="RANDOM" ${generatorConfig.gender === 'RANDOM' ? 'selected' : ''}>🎲 Aleatório</option>
              ${GENERATOR_GENDERS.map(g => `<option value="${g}" ${generatorConfig.gender === g ? 'selected' : ''}>${g}</option>`).join('')}
            </select>
          </div>
          <div class="sm:col-span-3">
            <label class="block text-[10px] font-mono uppercase text-emerald-300 mb-1">Nível (1 a ${MAX_CHAR_LEVEL})</label>
            <input type="number" min="1" max="${MAX_CHAR_LEVEL}" value="${generatorConfig.level}" oninput="generatorConfig.level = Math.min(MAX_CHAR_LEVEL, Math.max(1, Number(this.value) || 1)); document.getElementById('gen-level-dice').classList.toggle('opacity-40', generatorConfig.level <= 1);" class="sheet-input w-full text-center font-mono font-bold text-emerald-300" />
          </div>
        </div>
        <div id="gen-level-dice" class="flex flex-wrap items-center gap-3 text-xs text-slate-300 ${generatorConfig.level <= 1 ? 'opacity-40' : ''}">
          <span class="font-mono uppercase text-[10px] text-emerald-300">HP/MP por nível (regras do Level Up):</span>
          <label class="flex items-center gap-1.5 cursor-pointer"><input type="radio" name="gen-level-dice" ${generatorConfig.levelDice !== 'rolar' ? 'checked' : ''} onchange="generatorConfig.levelDice = 'media'" /> Média dos dados</label>
          <label class="flex items-center gap-1.5 cursor-pointer"><input type="radio" name="gen-level-dice" ${generatorConfig.levelDice === 'rolar' ? 'checked' : ''} onchange="generatorConfig.levelDice = 'rolar'" /> 🎲 Rolar</label>
          <span class="text-[10px] text-slate-500">Pontos de Maestria e de Habilidade são distribuídos automaticamente.</span>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-xs text-slate-300 ${generatorConfig.level <= 1 ? 'opacity-40' : ''}">
          <span class="font-mono uppercase text-[10px] text-purple-300">⚜️ Subclasses:</span>
          <select onchange="generatorConfig.subclassMode = this.value" class="sheet-input text-xs">
            <option value="auto" ${generatorConfig.subclassMode === 'auto' ? 'selected' : ''}>🎲 Automático (quando o Valor de Subclasse permitir)</option>
            <option value="none" ${generatorConfig.subclassMode === 'none' ? 'selected' : ''}>Nenhuma</option>
            ${catalog.subclasses.filter(sc => !/regra/i.test(sc.category || '') && !isDraftClass(sc) && String(sc.stats || '').trim().length > 20).map(sc => `<option value="${esc(sc.id)}" ${generatorConfig.subclassMode === sc.id ? 'selected' : ''}>${esc(iconText(sc.icon, '⚜️'))} ${esc(sc.title)} (${esc(sc.category || '')})</option>`).join('')}
          </select>
          <span class="text-[10px] text-slate-500">Usa as regras do Level Up: dados, atributos (HP/MP retroativo), skills, slots, competências e pré-requisitos.</span>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="p-3.5 rounded bg-grimoire-950 border border-purple-500/40 space-y-2">
          <label class="block text-xs font-display font-bold text-purple-300">🧬 Raça</label>
          <select onchange="generatorConfig.raceId = this.value; generatorConfig.subraceIdx = 'RANDOM'; renderGeneratorModal();" class="sheet-input w-full text-purple-200 font-semibold">
            <option value="RANDOM" ${generatorConfig.raceId === 'RANDOM' ? 'selected' : ''}>🎲 Qualquer Raça (Aleatória)</option>
            ${catalog.races.map(r => `<option value="${esc(r.id)}" ${generatorConfig.raceId === r.id ? 'selected' : ''}>${esc(iconText(r.icon, '🧬'))} ${esc(r.title)}</option>`).join('')}
          </select>

          ${selectedRace && isUndeadRace(selectedRace) ? `
            <div class="pt-1">
              <label class="block text-[10px] font-mono uppercase text-rose-300 mb-1">💀 Raça Original (Base)</label>
              <select onchange="generatorConfig.baseRaceId = this.value" class="sheet-input w-full text-rose-200 text-xs">
                <option value="RANDOM" ${generatorConfig.baseRaceId === 'RANDOM' ? 'selected' : ''}>🎲 Aleatória</option>
                ${catalog.races.filter(r => !isUndeadRace(r)).map(r => `<option value="${esc(r.id)}" ${generatorConfig.baseRaceId === r.id ? 'selected' : ''}>${esc(r.title)}</option>`).join('')}
              </select>
            </div>
          ` : ''}

          ${selectedRace && selectedRace.subraces && selectedRace.subraces.length > 0 ? `
            <div class="pt-1">
              <label class="block text-[10px] font-mono uppercase text-purple-300 mb-1">Sub-Raça / Linhagem</label>
              <select onchange="generatorConfig.subraceIdx = this.value" class="sheet-input w-full text-purple-200 text-xs">
                <option value="RANDOM" ${generatorConfig.subraceIdx === 'RANDOM' ? 'selected' : ''}>🎲 Aleatória</option>
                ${isSubraceOptional(selectedRace) ? `<option value="NONE" ${generatorConfig.subraceIdx === 'NONE' ? 'selected' : ''}>Nenhuma (${esc(selectedRace.title)} comum)</option>` : ''}
                ${selectedRace.subraces.map((sr, idx) => `<option value="${idx}" ${String(generatorConfig.subraceIdx) === String(idx) ? 'selected' : ''}>${esc(sr.name)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
        </div>

        <div class="p-3.5 rounded bg-grimoire-950 border border-cyan-500/40 space-y-2">
          <label class="block text-xs font-display font-bold text-cyan-300">⚔️ Classe</label>
          <select onchange="generatorConfig.classId = this.value; renderGeneratorModal();" class="sheet-input w-full text-cyan-200 font-semibold">
            <option value="RANDOM" ${generatorConfig.classId === 'RANDOM' ? 'selected' : ''}>🎲 Coerente com o Arquétipo / Aleatória</option>
            ${catalog.classes.map(c => `<option value="${esc(c.id)}" ${generatorConfig.classId === c.id ? 'selected' : ''}>${esc(iconText(c.icon, '⚔️'))} ${esc(c.title)}</option>`).join('')}
          </select>
          <label class="flex items-center gap-2 pt-2 text-xs text-slate-300 cursor-pointer">
            <input type="checkbox" ${generatorConfig.includeStarterGear ? 'checked' : ''} onchange="generatorConfig.includeStarterGear = this.checked" />
            <span>🎒 Gerar kit inicial de equipamentos e mochila coerente</span>
          </label>
          <label class="flex items-center gap-2 text-xs text-emerald-300 cursor-pointer">
            <input type="checkbox" ${generatorConfig.createInNewSlot ? 'checked' : ''} onchange="generatorConfig.createInNewSlot = this.checked" />
            <span>🗂️ Criar em novo slot (não sobrescreve sua ficha atual)</span>
          </label>
        </div>
      </div>

      <div class="p-3.5 rounded bg-grimoire-950 border border-amber-500/40 space-y-2.5">
        <div class="flex items-center justify-between">
          <label class="text-xs font-display font-bold text-amber-300">🎯 Arquétipo / Estilo de Build</label>
          <span class="text-[10px] font-mono text-slate-400">Define distribuição de atributos, perícias e habilidades</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          ${GENERATOR_ARCHETYPES.map(arch => {
            const isSel = arch.id === generatorConfig.archetypeId;
            return `
              <button type="button" onclick="generatorConfig.archetypeId = '${arch.id}'; renderGeneratorModal();"
                class="p-2.5 rounded border text-left transition cursor-pointer ${isSel
                  ? 'bg-purple-950/80 border-purple-400 text-white shadow-md'
                  : 'bg-grimoire-900 border-slate-800 text-slate-300 hover:border-slate-600'}">
                <div class="font-display font-bold text-xs ${isSel ? 'text-purple-200' : 'text-amber-200'}">${arch.icon} ${esc(arch.name)}</div>
              </button>
            `;
          }).join('')}
        </div>
        <div class="p-2.5 rounded bg-grimoire-900 border border-purple-500/30 text-xs text-slate-300">
          <strong class="text-purple-300">${activeArch.icon} ${esc(activeArch.name)}:</strong> ${esc(activeArch.desc)}
        </div>
      </div>
    </div>
  `;
}

// ---------------- escolhas automáticas (mesmo formato do Wizard) ----------------
// Classes preferidas por arquétipo; se nenhuma existir no grimório, usa o tipo (física/mágica/mista).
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

function pickGeneratorClass(catalog, arch, raceObj) {
  if (generatorConfig.classId !== 'RANDOM') return catalog.classes.find(c => c.id === generatorConfig.classId) || catalog.classes[0];
  // Classes que a raça não pode ter ("Não podem ser White Mage..." no livro) ficam fora do sorteio
  const allowed = catalog.classes.filter(c => !isClassForbiddenForRace(c, raceObj) && !isDraftClass(c));
  const pool = allowed.length ? allowed : catalog.classes;
  const pref = GENERATOR_ARCH_CLASSES[arch.id];
  if (!pref) return pickRandom(pool);
  const byId = pool.filter(c => pref.ids.includes(c.id));
  if (byId.length) return pickRandom(byId);
  const byKind = pool.filter(c => pref.kinds.some(k => getClassKinds(c).has(k)));
  return pickRandom(byKind.length ? byKind : pool);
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

function generateCreationChoices(catalog, arch) {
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

  // Habilidades de escolha de raça e de classe primeiro: algumas mudam o resto (Mestre de Armas = +2 maestrias,
  // Alta Socialização = +2 pontos sociais)
  const races = resolveCreationRaces(catalog, choices);
  const raceChoice = getRaceSkillLists(races.raceObj, races.subraceObj, races.baseRaceObj).choice;
  const classChoice = getClassSkillLists(classObj).choice;
  choices.selectedRaceChoiceSkillIdx = raceChoice.length ? Math.floor(Math.random() * raceChoice.length) : '';
  choices.selectedClassChoiceSkillIdx = classChoice.length ? Math.floor(Math.random() * classChoice.length) : '';
  const rules = getCreationClassRules(classObj, catalog, choices);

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

  // Nascença: a 1ª resistência puxa para um elemento do arquétipo (70%)
  const counts = getRaceBirthRollCounts(raceObj, subraceIdx, baseRaceObj);
  const elIds = BASE_ELEMENTS_LIST.map(e => e.id);
  const prefEls = (arch.preferredElements || []).filter(id => elIds.includes(id));
  choices.birthResists = Array.from({ length: counts.resist }, (_, i) => (i === 0 && prefEls.length && Math.random() < 0.7) ? pickRandom(prefEls) : pickRandom(elIds));
  choices.birthWeaknesses = Array.from({ length: counts.weakness }, () => pickRandom(elIds));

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

  // Competências da criação: 5 diferentes (palavras-chave do arquétipo primeiro) → 2 Amadoras e 3 Iniciantes
  // Nível já acumulado por competência (o Controle Elemental já começa com o que raça e nascença dão): nada passa de +4
  const ctrlNow = applyBirthAffinities(getRaceAutomaticAffinities(raceObj, subraceIdx, baseRaceObj), choices.birthResists, choices.birthWeaknesses);
  const compLvl = {};
  const lvlOf = (name, elId) => {
    const k = wizNorm(name);
    if (compLvl[k] === undefined) compLvl[k] = elId ? (Number(ctrlNow[elId]?.control) || 0) : 0;
    return compLvl[k];
  };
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

  // Maestrias: Combate Desarmado e as automáticas da classe já vêm; escolhe as outras sem repetir
  const blocked = new Set(['combate desarmado', ...rules.autoMasteries.map(a => wizNorm(a.name))]);
  const mastOrder = preferredIndexOrder(catalog.masteries, m => textHasAny(m.name, arch.masteryKeywords))
    .filter(i => !blocked.has(wizNorm(catalog.masteries[i].name)));
  // As últimas (Mestre de Armas) precisam ser de arma
  const nWeap = rules.weaponMasteryExtra || 0;
  const firstPart = mastOrder.slice(0, rules.masteryCount - nWeap);
  const weapPart = mastOrder.filter(i => !firstPart.includes(i) && isWeaponMastery(catalog.masteries[i])).slice(0, nWeap);
  choices.selectedMasteries = [...firstPart, ...weapPart];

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
  return choices;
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

function executeCharacterGenerator() {
  const catalog = getGrimoireCatalog();
  const arch = GENERATOR_ARCHETYPES.find(a => a.id === generatorConfig.archetypeId) || GENERATOR_ARCHETYPES[0];

  // Gera as escolhas e confere com as MESMAS regras do Wizard (algumas tentativas, caso o sorteio caia num beco)
  let choices = null;
  let issues = [];
  for (let attempt = 0; attempt < 8; attempt++) {
    choices = generateCreationChoices(catalog, arch);
    issues = getCreationAllIssues(choices);
    if (!issues.length) break;
  }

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

  commitCreatedSheet(newSheet, generatorConfig.createInNewSlot);
  closeGeneratorModal();
  renderCharacterSheetView();
  showToast(`🎲 Personagem "${playerSheet.info.name}" (${arch.name}) gerado na ficha!`, issues.length ? 'warning' : 'success');
}
