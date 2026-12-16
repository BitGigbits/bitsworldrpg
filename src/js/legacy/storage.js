// =========================================================================
// ARMAZENAMENTO, INDEXEDDB DE MÍDIA, MÚLTIPLAS FICHAS & UTILITÁRIOS
// =========================================================================
const STORAGE_KEY = 'bits_world_rpg_custom_v44';
const CUSTOM_DEFAULT_KEY = 'bits_world_rpg_custom_book_default_v43';
const LEGACY_SHEET_STORAGE_KEY = 'bits_world_rpg_player_sheet_v2';
const SHEETS_STORE_KEY = 'bits_world_rpg_sheets_store_v1';
const SIM_STORAGE_KEY = 'bits_world_rpg_sim_state_v1';
const GM_PASSCODE_HASH = 'cc133ced3788150fc6c3b64f61f194c606942fea5beb3d1ffcaf6866662503d0';

let appData = null;
let currentSectionId = 'introducao';
let currentSubcategory = 'ALL';
let isGMMode = false;
let currentView = 'GRIMOIRE'; // 'GRIMOIRE' | 'SHEET' | 'SIMULATOR'
let searchQuery = '';
let pendingPasswordAction = 'UNLOCK_GM';

let currentEditingSkills = [];
let currentEditingSubraces = [];
let currentEditingAttrTable = [];
let currentEditingMechData = null;
let currentEditingStructuredEntries = [];

let sheetsStore = { activeId: '', sheets: [] };
let playerSheet = null;

// =========================================================================
// INDEXEDDB PARA IMAGENS, RETRATOS E ÍCONES (EVITA ESTOURO DO LOCALSTORAGE)
// =========================================================================
const MEDIA_DB_NAME = 'bits_world_rpg_media_db';
const MEDIA_STORE_NAME = 'media';
const mediaCache = new Map();
let mediaDbInstance = null;

function openMediaDB() {
  if (mediaDbInstance) return Promise.resolve(mediaDbInstance);
  if (!window.indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(MEDIA_DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
          db.createObjectStore(MEDIA_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => {
        mediaDbInstance = e.target.result;
        resolve(mediaDbInstance);
      };
      req.onerror = () => resolve(null);
    } catch (err) {
      resolve(null);
    }
  });
}

async function initMediaDB() {
  const db = await openMediaDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
      const store = tx.objectStore(MEDIA_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        (req.result || []).forEach(entry => {
          if (entry && entry.id && entry.dataUrl) {
            mediaCache.set(entry.id, entry.dataUrl);
          }
        });
        resolve();
      };
      req.onerror = () => resolve();
    } catch (err) {
      resolve();
    }
  });
}

async function saveMediaDataUrl(dataUrl, preferredId = null) {
  if (!dataUrl || !dataUrl.startsWith('data:')) return dataUrl || '';
  const id = preferredId || `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  mediaCache.set(id, dataUrl);
  const db = await openMediaDB();
  if (!db) return dataUrl;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_STORE_NAME).put({ id, dataUrl, updatedAt: Date.now() });
      tx.oncomplete = () => resolve(`idb://${id}`);
      tx.onerror = () => resolve(dataUrl);
    } catch (err) {
      resolve(dataUrl);
    }
  });
}

function resolveMediaSrc(src) {
  if (!src || typeof src !== 'string') return '';
  const trimmed = src.trim();
  if (trimmed.startsWith('idb://')) {
    const id = trimmed.slice(6);
    return mediaCache.get(id) || '';
  }
  return trimmed;
}

async function migrateObjectImagesToIDB(obj) {
  if (!obj || typeof obj !== 'object') return false;
  let changed = false;
  const walk = async (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        await walk(node[i]);
      }
      return;
    }
    for (const key of Object.keys(node)) {
      const val = node[key];
      if ((key === 'image' || key === 'icon' || key === 'portrait' || key === 'token') && typeof val === 'string' && val.startsWith('data:image/')) {
        node[key] = await saveMediaDataUrl(val);
        changed = true;
      } else if (val && typeof val === 'object') {
        await walk(val);
      }
    }
  };
  await walk(obj);
  return changed;
}

function inlineMediaRefsForExport(obj) {
  const clone = JSON.parse(JSON.stringify(obj));
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    for (const key of Object.keys(node)) {
      const val = node[key];
      if (typeof val === 'string' && val.startsWith('idb://')) {
        const resolved = resolveMediaSrc(val);
        if (resolved) node[key] = resolved;
      } else if (val && typeof val === 'object') {
        walk(val);
      }
    }
  };
  walk(clone);
  return clone;
}

// =========================================================================
// SEGURANÇA, HASH & ESCAPAMENTO
// =========================================================================
async function sha256Hex(str) {
  if (window.crypto && window.crypto.subtle) {
    const msgBuffer = new TextEncoder().encode(str);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escJs(str) {
  if (str === null || str === undefined) return '';
  const jsSafe = String(str)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
  return esc(jsSafe);
}

function sanitizeImageSrc(src) {
  const resolved = resolveMediaSrc(src);
  if (!resolved) return '';
  if (/^(https?:\/\/|data:image\/|blob:|\/|\.)/i.test(resolved)) {
    return resolved;
  }
  return '';
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  const styles = {
    success: 'bg-emerald-950 border-emerald-500 text-emerald-200',
    warning: 'bg-amber-950 border-amber-500 text-amber-200',
    error: 'bg-red-950 border-red-500 text-red-200',
    info: 'bg-grimoire-900 border-grimoire-gold text-amber-200'
  };
  toast.className = `pointer-events-auto px-3.5 py-2.5 rounded border-2 shadow-lg text-xs font-medium ${styles[type] || styles.info}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3400);
}

// =========================================================================
// PERSISTÊNCIA DO GRIMÓRIO
// =========================================================================
function getBookDefaultData() {
  try {
    const customDefault = localStorage.getItem(CUSTOM_DEFAULT_KEY);
    if (customDefault) {
      const parsed = JSON.parse(customDefault);
      // Só vale para a mesma versão do app: um .html novo sempre usa o banco embutido nele
      if (parsed && parsed.buildKey === STORAGE_KEY && parsed.data && Array.isArray(parsed.data.sections)) {
        return parsed.data;
      }
    }
  } catch (e) { bwDiagLog('livro', 'Livro padrão personalizado ilegível; usando o embutido', e, 'aviso'); }
  const embeddedRaw = document.getElementById('bits-world-database').textContent.trim();
  return JSON.parse(embeddedRaw);
}

// Garante a estrutura da Linha do Tempo (com 1 campanha de teste na primeira vez)
function ensureTimelineData(data) {
  if (!data) return;
  if (!data.timeline || typeof data.timeline !== 'object') {
    data.timeline = {
      restricted: false,
      entries: [{
        id: 'tl-campanha-teste',
        name: 'Campanha Teste',
        year: 200,
        month: null,
        day: null,
        endYear: null,
        dateLabel: '',
        summary: 'Campanha de exemplo. Edite ou exclua quando quiser.',
        icon: '📜',
        color: '#d4af37',
        hidden: false,
        links: []
      }]
    };
  }
  if (!Array.isArray(data.timeline.entries)) data.timeline.entries = [];
  data.timeline.entries.forEach(e => { if (!Array.isArray(e.links)) e.links = []; });
}

// Atualizações de texto das regras (idempotentes): aplicadas no livro salvo
// do usuário sem apagar nada do que ele escreveu.
function applyRulesPatches(data) {
  if (!data || !Array.isArray(data.sections)) return false;
  let changed = false;
  const findItem = (id) => {
    for (const sec of data.sections) {
      const it = (sec.items || []).find(i => i.id === id);
      if (it) return it;
    }
    return null;
  };

  // EXP fixa de 100 por nível
  const lv = findItem('niveis-descansos');
  if (lv && typeof lv.stats === 'string' && /Nv 2:\s*50/.test(lv.stats)) {
    const lines = lv.stats.split('\n').filter(l => !/^•\s*(N[ií]vel 1:\s*0|Nv 11:)/i.test(l.trim()));
    const out = [
      '• EXP por Nível: todo nível exige sempre 100 de EXP, do Nível 1 ao 20. Ao subir, a EXP volta para 0 (o que passar de 100 fica guardado para o próximo nível).',
      '• EXP de Combate: o Mestre ajusta a EXP ganha conforme a dificuldade e o nível dos inimigos.'
    ];
    lines.forEach(l => {
      if (/Ganhos por N[ií]vel/i.test(l)) {
        out.push('• Ganhos por Nível: Dado de HP + mod. VIT e Dado de MP + mod. MEN (da classe mais recente; subclasses podem trocar os dados); Pontos de Habilidade conforme a classe/subclasse; +1 no Valor de Subclasse (não recebe pontos de atributo por nível).');
      } else out.push(l);
    });
    out.push('• Level Up na Ficha: o botão "⬆️ Subir de Nível" guia o Descanso Longo, as rolagens de HP/MP, os pontos de habilidade, os slots e a escolha (opcional) de subclasse.');
    lv.stats = out.join('\n');
    lv.subtitle = 'EXP fixa de 100 por nível (Nível Máximo 20) • Descanso Curto/Longo';
    changed = true;
  }

  // Sem EXP exclusiva de subclasse; EXP de personagem vira Pontos de Maestria
  if (lv && typeof lv.stats === 'string' && /\+50 EXP exclusiva/i.test(lv.stats)) {
    lv.stats = lv.stats.replace(/;\s*\+50 EXP exclusiva para treinar Subclasses/i, '');
    changed = true;
  }
  if (lv && typeof lv.stats === 'string' && !/Pontos de Maestria/i.test(lv.stats)) {
    lv.stats = lv.stats.replace(
      /(• EXP de Combate:[^\n]*)/,
      '$1\n• EXP vira Maestria: toda EXP que o personagem ganha também vira Pontos de Maestria livres (a mesma quantidade). O jogador aloca esses pontos nas maestrias que quiser, pela ficha.'
    );
    changed = true;
  }

  // Valor de Subclasse
  const sub = findItem('regras-subclasses');
  if (sub && typeof sub.stats === 'string' && !/Valor de Subclasse/i.test(sub.stats)) {
    sub.stats += '\n• Valor de Subclasse: contador da ficha que sobe +1 a cada nível. Uma nova subclasse fica disponível quando o Valor alcança o Score da última classe adquirida — é a única exigência de progressão (não existe EXP de subclasse). Escolher é opcional; se não pegar, o Valor continua subindo. Ao adquirir, o Valor volta a 0.' +
      '\n• Classes Míticas: quem começa com Classe Mítica inicia com Valor −1. Se uma subclasse Mítica for pega depois, o Valor recomeça em −1 (−1 no valor final).';
    changed = true;
  }
  if (sub && typeof sub.stats === 'string' && /alcança o Score da última classe adquirida \(escolher/i.test(sub.stats)) {
    sub.stats = sub.stats.replace(
      'alcança o Score da última classe adquirida (escolher é opcional; se não pegar, o Valor continua subindo).',
      'alcança o Score da última classe adquirida — é a única exigência de progressão (não existe EXP de subclasse). Escolher é opcional; se não pegar, o Valor continua subindo.'
    );
    changed = true;
  }
  const clsSec = data.sections.find(sec => sec.id === 'classes');
  (clsSec?.items || []).forEach(it => {
    if (/m[ií]tic/i.test(`${it.badge || ''} ${it.category || ''}`) && typeof it.stats === 'string' && !/Valor de Subclasse/i.test(it.stats)) {
      it.stats += '\n• Valor de Subclasse: inicia em −1 (Classe Mítica).';
      changed = true;
    }
  });

  // Treinamento v4.9: pausas 2x/dia, Humor por tipo de treino, falha = 25% EXP, apoios
  const tr = findItem('maestrias-treinamento');
  if (tr && typeof tr.stats === 'string' && !/Pausas: \+1 Energia/i.test(tr.stats)) {
    let st = tr.stats;
    st = st.replace(/Treino físico consome 1 Energia\.?/i, 'Cada hora de treino consome 1 Energia.');
    st = st.replace(/Estudo consome 1 Humor\.?/i, 'Treino físico perde 1 Humor a partir da 2ª falha do dia; treino intelectual perde 1 Humor a cada falha (e 1 a cada 2h de estudo).');
    st = st.replace(/\(mas ainda ganha a EXP\)/i, '(ganha 25% da EXP, como toda falha)');
    st += '\n• Pausas: +1 Energia por hora de pausa (máximo 2), no máximo 2 vezes por dia. Só o Descanso Longo volta a 3.' +
      '\n• Falha: ganha 25% da EXP que ganharia na hora.' +
      '\n• Apoio ao treino: Mentor (+50% EXP) • Equipamento adequado (+1 nos testes) • Parceiro (+1 nos testes) • Prática de ensinamento (+25% EXP e +1 nos testes).' +
      '\n• Dificuldade por tipo: cada treino (Maestria, Competência, Idioma, Livro, Habilidade, Atributo, Vantagem) tem sua própria dificuldade de teste e de EXP — o Centro de Treinamento calcula automaticamente.';
    tr.stats = st;
    changed = true;
  }
  if (tr && typeof tr.stats === 'string' && /Mentor \(\+50% EXP\)/.test(tr.stats)) {
    tr.stats = tr.stats.replace('Mentor (+50% EXP)', 'Mentor profissional (+50% EXP e o nível de competência/atributo dele nos testes) • Mentor amador (só o nível dele nos testes)');
    if (!/Sorte \(SOR\) não pode ser treinada/.test(tr.stats)) tr.stats += '\n• Sorte (SOR) não pode ser treinada.';
    changed = true;
  }

  // v5.2.1 — custo completo de evolução de slot e criação de skill
  const hab = findItem('regras-habilidades');
  if (hab && typeof hab.stats === 'string' && !/Rank E->D custa 1/.test(hab.stats)) {
    hab.stats = hab.stats.replace(/•\s*Evolução de Slot:[^\n]*/,
      '• Criar Skill: 1 ponto de habilidade cria uma skill nova em um slot vazio.\n• Evolução de Slot (slot que já existe): Rank E->D custa 1 ponto; D->C custa 1 ponto; C->B custa 2 pontos; B->A custa 3 pontos.');
    changed = true;
  }

  // v5.2.1 — passo de dado do Lutador (punhos contam como ataque padrão)
  const brawler = findItem('class-brawler');
  if (brawler && typeof brawler.stats === 'string' && !/Passo de dado:/.test(brawler.stats)) {
    brawler.stats = brawler.stats.replace(/(Aumenta o dano de ataques padrões raciais em 1 passo de dado \(mordidas não são afetadas\))\.?/,
      '$1. Punhos contam como ataque padrão. Passo de dado: 1d2 → 1d4 → 1d6 → 1d8 → 1d10 → 1d12 → 2d8.');
    changed = true;
  }

  // v5.3 — HP/MP retroativo quando o modificador de VIT/MEN muda, valores com .5
  if (lv && typeof lv.stats === 'string' && !/HP\/MP retroativo/i.test(lv.stats)) {
    lv.stats += '\n• HP/MP retroativo: se o modificador de VIT (ou MEN) muda, a diferença vale para cada nível já passado. Ex.: no Nível 7, VIT +1 → +1,5 = +0,5 × 6 níveis = +3 HP. O mesmo vale para MEN → MP. HP e MP podem ter meio ponto (.5).';
    changed = true;
  }

  // v5.3 — capítulos reorganizados (só a ORDEM e as categorias; nenhum texto é apagado).
  // Itens novos que o Mestre tenha criado continuam no fim, na ordem em que estavam.
  if (!data.layoutV53) {
    const reorg = (secId, plan) => {
      const sec = data.sections.find(s => s.id === secId);
      if (!sec || !Array.isArray(sec.items)) return;
      const byId = Object.fromEntries(sec.items.map(it => [it.id, it]));
      const ordered = [];
      plan.forEach(([id, cat]) => {
        const it = byId[id];
        if (!it) return;
        if (cat) it.category = cat;
        ordered.push(it);
      });
      sec.items.forEach(it => { if (!ordered.includes(it)) ordered.push(it); });
      sec.items = ordered;
    };
    // Introdução: começar → atributos (primários, tabela, secundários) → progressão
    reorg('introducao', [
      ['intro-dados', '1 • Começando'],
      ['criacao-personagem', '1 • Começando'],
      ['atributos-primarios', '2 • Atributos'],
      ['tabela-modificadores', '2 • Atributos'],
      ['atributos-secundarios', '2 • Atributos'],
      ['niveis-descansos', '3 • Progressão & Descansos']
    ]);
    // Maestrias: o conceito geral primeiro, depois as armas, depois o treino (downtime)
    reorg('maestrias', [
      ['maestrias-gerais-auto', '1 • Como as Maestrias evoluem'],
      ['maestrias-armas', '2 • Maestrias de Arma'],
      ['maestrias-treinamento', '3 • Treinamento & Estudo']
    ]);
    // Competências: regras primeiro e depois na mesma ordem de atributos da ficha (categorias mantidas: o Wizard agrupa por elas)
    reorg('competencias', [
      ['comp-regras', null],
      ['comp-forca', null],
      ['comp-vitalidade', null],
      ['comp-agilidade', null],
      ['comp-destreza', null],
      ['comp-inteligencia', null],
      ['comp-mentalidade', null],
      ['comp-conhecimento', null],
      ['comp-sorte', null],
      ['comp-oficios', null]
    ]);
    data.layoutV53 = true;
    changed = true;
  }

  // v5.4 — Efeitos & Condições no capítulo de Elementos (uma vez; o Mestre pode editar depois)
  if (typeof patchEffectsIntoBook === 'function' && patchEffectsIntoBook(data)) changed = true;
  return changed;
}

function loadInitialData() {
  const defaultData = getBookDefaultData();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    appData = saved ? JSON.parse(saved) : defaultData;
    // Livro novo neste navegador: já nasce "em dia" com o padrão deste arquivo
    if (!saved && typeof markBookAsCurrent === 'function') { const emb = getEmbeddedBookData(); if (emb) markBookAsCurrent(emb); }
    if (!saved) saveDataToLocal();
  } catch (e) {
    bwDiagLog('livro', 'Livro salvo ilegível; abrindo o livro padrão', e);
    appData = defaultData;
  }
  ensureTimelineData(appData);
  if (applyRulesPatches(appData)) saveDataToLocal();
  // Livro salvo antigo: completa a mecânica que falta (efeitos, afinidades...) a partir do padrão, sem apagar nada
  if (typeof fillMissingBookMechanics === 'function' && fillMissingBookMechanics(appData, getEmbeddedBookData())) saveDataToLocal();
  loadSheetsStore();
  loadSimState();
}

function saveDataToLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch (e) {
    bwDiagLog('livro', 'Não consegui salvar o livro no navegador (armazenamento cheio?)', e); showToast('⚠️ Armazenamento local cheio. Use "Salvar App Atualizado (.html)"!', 'warning');
  }
}

// =========================================================================
// GERENCIAMENTO DE MÚLTIPLAS FICHAS (SLOTS)
// =========================================================================
const BASE_ELEMENTS_LIST = [
  { id: 'agua', name: 'Água / Gelo', icon: '💧' },
  { id: 'fogo', name: 'Fogo', icon: '🔥' },
  { id: 'terra', name: 'Terra', icon: '🪨' },
  { id: 'vento', name: 'Vento', icon: '🌪️' },
  { id: 'trovao', name: 'Trovão', icon: '⚡' },
  { id: 'veneno', name: 'Veneno', icon: '☠️' },
  { id: 'acido', name: 'Ácido', icon: '🧪' },
  { id: 'psiquico', name: 'Psíquico', icon: '🧠' },
  { id: 'escuridao', name: 'Escuridão', icon: '🌑' },
  { id: 'luz', name: 'Luz', icon: '☀️' }
];

// Acha o elemento básico citado num texto ("Água", "agua", "Gelo", "Controle Elemental (Gelo)", "dano de Trovão").
// Gelo é o mesmo elemento que Água (livro, Elementos Básicos). Sem acento e sem diferença de maiúsculas.
const BASE_ELEMENT_ALIASES = { gelo: 'agua' };
function bwElNorm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
function findBaseElementInText(text) {
  const low = bwElNorm(text);
  if (!low) return null;
  const words = low.split(/[^a-z]+/).filter(Boolean);
  for (const w of words) {
    const id = BASE_ELEMENT_ALIASES[w] || w;
    const el = BASE_ELEMENTS_LIST.find(e => e.id === id || bwElNorm(e.name.split(' ')[0]) === w);
    if (el) return el;
  }
  return null;
}

function createDefaultPlayerSheet() {
  const elementsObj = {};
  BASE_ELEMENTS_LIST.forEach(el => {
    elementsObj[el.id] = { control: 0, affinity: 'Neutro' };
  });
  return {
    sheetVersion: '2.2',
    portrait: '',
    portraitMode: 'square',
    token: '',
    info: {
      name: '',
      player: '',
      sex: '',
      race: '',
      subrace: '',
      mainClass: '',
      subclasses: '',
      level: 1,
      exp: 0,
      alignment: 'Verdadeiro Neutro',
      age: '',
      height: '',
      weight: '',
      work: '',
      places: '',
      personality: '',
      bond: '',
      goals: ''
    },
    vitals: {
      hpCur: 15, hpMax: 15,
      mpCur: 10, mpMax: 10,
      extraBars: [],
      paCur: 6, paMax: 8, paInit: 6, paRegen: 4,
      energy: 3, mood: 3, trainingInjuryFails: 0, trainingInjured: false, pauseRecoveriesToday: 0, trainingFailsToday: 0,
      def: 10, esq: 11, pp: 8, speed: '2m',
      heroPoints: 0,
      deathSuccess: 0, deathFail: 0
    },
    attributes: {
      FOR: 5, VIT: 5, AGI: 5, DES: 5,
      INT: 5, MEN: 5, CON: 5, SOR: 5
    },
    social: {
      Labia: 0, Enganacao: 0, Intimidacao: 0, Aparencia: 0, Psique: 0
    },
    elements: elementsObj,
    superiorElements: [],
    competencies: [
      { name: 'Fortitude', attr: 'VIT', level: 1 },
      { name: 'Percepção', attr: 'MEN', level: 1 }
    ],
    masteries: [
      { name: 'Combate Desarmado', category: 'Arma', level: 1, exp: 75 }
    ],
    advantages: [],
    sourceSkills: [],
    raceSkills: [],
    classSkills: [],
    basicAttacks: createDefaultBasicAttacks(),
    trainings: [],
    techniques: [
      { name: '', rank: 'E', costPA: '2', costMP: '0', sources: '', icon: '', desc: '' }
    ],
    spells: [
      { name: '', rank: 'E', element: 'Neutro', costPA: '2', costMP: '2', sources: '', icon: '', desc: '' }
    ],
    inventory: '',
    inventoryData: {
      carryAttr: 'FOR',
      freeSlotsUsed: 0,
      freeSlotsMax: 5,
      coins: '',
      bagWeight: '',
      freeItems: [],
      weightedItems: [],
      extraBags: []
    },
    notes: '',
    background: ''
  };
}

// Combate Desarmado: "dano corpo padrão 1d2" (+ FOR)
function createDefaultBasicAttacks() {
  return [{
    name: 'Punhos / Chutes',
    notes: 'Ataque corporal padrão (Combate Desarmado).',
    roll: { mode: 'ataque', hitAttrs: ['FOR'], hitMastery: 'Combate Desarmado', dmgDice: '1d2', dmgAttrs: ['FOR'] }
  }];
}

function ensureSheetStructure(sheet) {
  const base = createDefaultPlayerSheet();
  const merged = {
    ...base,
    ...sheet,
    info: { ...base.info, ...(sheet?.info || {}), level: Math.min(20, Math.max(1, Number(sheet?.info?.level) || 1)) },
    vitals: { ...base.vitals, ...(sheet?.vitals || {}) },
    attributes: { ...base.attributes, ...(sheet?.attributes || {}) },
    social: { ...base.social, ...(sheet?.social || {}) },
    elements: { ...base.elements, ...(sheet?.elements || {}) }
  };
  if (!merged.portraitMode) merged.portraitMode = 'square';
  if (!Array.isArray(merged.vitals.extraBars)) merged.vitals.extraBars = [];
  if (!Array.isArray(merged.superiorElements)) merged.superiorElements = [];
  if (!Array.isArray(merged.competencies)) merged.competencies = base.competencies;
  if (!Array.isArray(merged.masteries)) merged.masteries = base.masteries;
  // Livro rev. 4: Misticismo passou de INT para Conhecimento (CON). Migra uma vez só, para não desfazer uma escolha manual depois.
  if (!merged.migMisticismoCon) {
    merged.competencies.forEach(c => { if (c && /^misticismo$/i.test(String(c.name || '').trim()) && String(c.attr || '').toUpperCase() === 'INT') c.attr = 'CON'; });
    merged.migMisticismoCon = true;
  }
  // Livro rev. 5: o Arcane Warrior listava "Corrida" e "Arcanismo", que não existem. Viraram Aeróbico (FOR) e Misticismo (CON).
  if (!merged.migArcaneWarriorComps) {
    const ren = { corrida: { name: 'Aeróbico', attr: 'FOR' }, arcanismo: { name: 'Misticismo', attr: 'CON' } };
    const out = [];
    merged.competencies.forEach(c => {
      const to = c && ren[String(c.name || '').trim().toLowerCase()];
      if (!to) { out.push(c); return; }
      const same = merged.competencies.find(x => x !== c && x && String(x.name || '').trim().toLowerCase() === to.name.toLowerCase());
      if (same) same.level = Math.min(4, (Number(same.level) || 0) + (Number(c.level) || 0)); // já tinha: soma os níveis (máx. 4)
      else out.push({ ...c, name: to.name, attr: to.attr });
    });
    merged.competencies = out;
    merged.migArcaneWarriorComps = true;
  }
  // EXP de maestria é acumulada: fichas antigas (0/700 no Amador) passam para o mínimo do nível (350/700)
  if (typeof normalizeMasteryExp === 'function') merged.masteries.forEach(m => { if (m && typeof m === 'object') normalizeMasteryExp(m); });
  if (!Array.isArray(merged.advantages)) merged.advantages = [];
  if (!Array.isArray(merged.sourceSkills)) merged.sourceSkills = [];
  if (!Array.isArray(merged.raceSkills)) merged.raceSkills = [];
  if (!Array.isArray(merged.classSkills)) merged.classSkills = [];
  if (!Array.isArray(merged.trainings)) merged.trainings = [];
  if (!Array.isArray(merged.storyImages)) merged.storyImages = [];
  if (!Array.isArray(merged.effects)) merged.effects = [];
  if (typeof merged.vitals.energy !== 'number' || Number.isNaN(merged.vitals.energy)) merged.vitals.energy = 3;
  if (typeof merged.vitals.mood !== 'number' || Number.isNaN(merged.vitals.mood)) merged.vitals.mood = 3;
  if (typeof merged.vitals.trainingInjuryFails !== 'number' || Number.isNaN(merged.vitals.trainingInjuryFails)) merged.vitals.trainingInjuryFails = 0;
  if (typeof merged.vitals.trainingInjured !== 'boolean') merged.vitals.trainingInjured = false;
  if (!Array.isArray(merged.techniques)) merged.techniques = base.techniques;
  if (!Array.isArray(merged.spells)) merged.spells = base.spells;

  if (!merged.inventoryData) {
    merged.inventoryData = { ...base.inventoryData };
    if (typeof merged.inventory === 'string' && merged.inventory.trim().length > 0) {
      merged.inventoryData.freeItems.push({
        name: 'Anotações de Itens Anteriores',
        qty: 1,
        durability: '',
        notes: merged.inventory.trim()
      });
    }
  }
  if (!Array.isArray(merged.inventoryData.freeItems)) merged.inventoryData.freeItems = [];
  if (!Array.isArray(merged.inventoryData.weightedItems)) merged.inventoryData.weightedItems = [];
  if (!Array.isArray(merged.inventoryData.extraBags)) merged.inventoryData.extraBags = [];
  // Ataques básicos do corpo (todo personagem tem; o padrão é o soco de Combate Desarmado)
  if (!Array.isArray(merged.basicAttacks)) merged.basicAttacks = createDefaultBasicAttacks();
  // Itens que já tinham perfil de rolagem (v5.0) continuam no simulador como equipados
  [...merged.inventoryData.weightedItems, ...merged.inventoryData.freeItems].forEach(it => {
    if (it && it.roll && it.equipped === undefined) it.equipped = true;
  });
  if (typeof ensureSheetProgression === 'function') ensureSheetProgression(merged);
  return merged;
}

function loadSheetsStore() {
  try {
    const rawStore = localStorage.getItem(SHEETS_STORE_KEY);
    if (rawStore) {
      const parsed = JSON.parse(rawStore);
      if (parsed && Array.isArray(parsed.sheets) && parsed.sheets.length > 0) {
        sheetsStore = {
          activeId: parsed.activeId || parsed.sheets[0].id,
          sheets: parsed.sheets.map(s => ({
            id: s.id || `sheet_${Date.now()}`,
            updatedAt: s.updatedAt || Date.now(),
            data: ensureSheetStructure(s.data || s)
          }))
        };
        const active = sheetsStore.sheets.find(s => s.id === sheetsStore.activeId) || sheetsStore.sheets[0];
        sheetsStore.activeId = active.id;
        playerSheet = active.data;
        return;
      }
    }
  } catch (e) { bwDiagLog('fichas', 'Falha ao ler as fichas salvas', e, 'erro'); }

  // Migração automática da chave legada
  let initialSheet = createDefaultPlayerSheet();
  try {
    const legacyRaw = localStorage.getItem(LEGACY_SHEET_STORAGE_KEY);
    if (legacyRaw) {
      initialSheet = ensureSheetStructure(JSON.parse(legacyRaw));
    }
  } catch (e) { bwDiagLog('fichas', 'Falha ao ler a ficha antiga (formato v2)', e, 'aviso'); }

  const slotId = `sheet_${Date.now()}`;
  sheetsStore = {
    activeId: slotId,
    sheets: [{ id: slotId, updatedAt: Date.now(), data: initialSheet }]
  };
  playerSheet = initialSheet;
  persistSheetsStore();
}

// Várias abas abertas (ex.: Mestre e jogador no mesmo PC no Multiplayer local):
// antes de gravar, traz as fichas que a OUTRA aba criou ou alterou, para uma não apagar a outra.
const sheetsDeletedIds = new Set();
let sheetsChangedInOtherTab = false;
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === SHEETS_STORE_KEY) sheetsChangedInOtherTab = true; });
}

function mergeSheetsFromOtherTabs() {
  if (!sheetsChangedInOtherTab) return;
  sheetsChangedInOtherTab = false;
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(SHEETS_STORE_KEY) || 'null'); } catch (e) { return; }
  if (!stored || !Array.isArray(stored.sheets)) return;
  const mine = new Map(sheetsStore.sheets.map(s => [s.id, s]));
  stored.sheets.forEach(st => {
    if (!st || !st.id || sheetsDeletedIds.has(st.id)) return;
    const m = mine.get(st.id);
    if (!m) {
      sheetsStore.sheets.push({ id: st.id, updatedAt: st.updatedAt || Date.now(), data: ensureSheetStructure(st.data || {}) });
    } else if (st.id !== sheetsStore.activeId && (Number(st.updatedAt) || 0) > (Number(m.updatedAt) || 0)) {
      m.data = ensureSheetStructure(st.data || {});
      m.updatedAt = st.updatedAt;
    }
  });
}

function persistSheetsStore(replaceAll = false) {
  // Multiplayer: o Mestre está agindo com a ficha de um NPC da sala (não é um slot salvo)
  if (typeof mpSheetOverride !== 'undefined' && mpSheetOverride) { mpSheetOverride.save(playerSheet); return; }
  try {
    const active = sheetsStore.sheets.find(s => s.id === sheetsStore.activeId);
    if (active) {
      active.data = playerSheet;
      active.updatedAt = Date.now();
    }
    if (!replaceAll) mergeSheetsFromOtherTabs();
    localStorage.setItem(SHEETS_STORE_KEY, JSON.stringify(sheetsStore));
  } catch (e) {
    bwDiagLog('fichas', 'Não consegui salvar as fichas no navegador (armazenamento cheio?)', e); showToast('⚠️ Armazenamento local cheio ao salvar ficha.', 'warning');
  }
  if (typeof undoTrackSheet === 'function') undoTrackSheet();
  if (typeof mpOnSheetSaved === 'function') mpOnSheetSaved();
}

function savePlayerSheet() {
  persistSheetsStore();
}

function switchSheetSlot(slotId) {
  const found = sheetsStore.sheets.find(s => s.id === slotId);
  if (!found) return;
  sheetsStore.activeId = found.id;
  playerSheet = ensureSheetStructure(found.data);
  persistSheetsStore();
  if (currentView === 'SHEET') renderCharacterSheetView();
  else if (currentView === 'SIMULATOR') renderDiceSimulatorView();
  else if (currentView === 'TRAINING' && typeof renderTrainingView === 'function') renderTrainingView();
  if (typeof r20OnSheetSwitch === 'function') r20OnSheetSwitch();
  showToast(`📜 Ficha ativa: "${playerSheet.info.name || 'Sem Nome'}"`, 'info');
}

function getEnergyStateInfo(val) {
  const v = Number(val) ?? 3;
  if (v >= 3) return { label: 'Energizado', effect: '+50% EXP', expMult: 1.5, difDelta: 0, failInjuryWeight: 1, color: 'text-emerald-300', border: 'border-emerald-500/60', bg: 'bg-emerald-950/40' };
  if (v >= 1) return { label: 'Normal', effect: 'Sem bônus', expMult: 1.0, difDelta: 0, failInjuryWeight: 1, color: 'text-cyan-300', border: 'border-cyan-500/50', bg: 'bg-cyan-950/30' };
  if (v === 0) return { label: 'Cansado', effect: 'Dificuldade +2', expMult: 1.0, difDelta: 2, failInjuryWeight: 1, color: 'text-amber-300', border: 'border-amber-500/60', bg: 'bg-amber-950/40' };
  return { label: 'Exausto', effect: 'Dif +2 • -50% EXP • Falha=2 Lesão', expMult: 0.5, difDelta: 2, failInjuryWeight: 2, color: 'text-rose-300', border: 'border-rose-500/70', bg: 'bg-rose-950/50' };
}

function getMoodStateInfo(val) {
  const v = Number(val) ?? 3;
  if (v >= 2) return { label: 'Bom Humor', effect: '+3 nos testes', testMod: 3, color: 'text-emerald-300', border: 'border-emerald-500/60', bg: 'bg-emerald-950/40' };
  if (v >= 0) return { label: 'Normal', effect: 'Sem bônus (0)', testMod: 0, color: 'text-slate-200', border: 'border-slate-600', bg: 'bg-slate-900/50' };
  return { label: 'Mal Humor', effect: '-3 nos testes', testMod: -3, color: 'text-rose-300', border: 'border-rose-500/70', bg: 'bg-rose-950/50' };
}

function addNewSheetSlot(sheetData, switchTo = true) {
  const id = `sheet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const structured = ensureSheetStructure(sheetData);
  sheetsStore.sheets.push({ id, updatedAt: Date.now(), data: structured });
  if (switchTo) {
    sheetsStore.activeId = id;
    playerSheet = structured;
  }
  persistSheetsStore();
  return id;
}

// =========================================================================
// PERSISTÊNCIA DO SIMULADOR DE DADOS
// =========================================================================
const DEFAULT_SIM_STATE = {
  rollType: 'attack',
  attrKey: 'FOR',
  compIndex: -1,
  masteryIndex: -1,
  skillRank: 'E',
  bonusMisc: 0,
  advantageMode: 'normal',
  useHeroPoint: false,
  arautoCritico: false,
  roundNumber: 1,
  damageDice: '1d8',
  damageAttrKey: 'FOR',
  damageBonusMisc: 0,
  damageElement: 'Físico / Neutro',
  targetAffinity: 'Neutro',
  isSurpriseMelee: false,
  isSurpriseRanged: false,
  isAtaquePoderoso: false,
  isEcalATP: false,
  basePA: 2,
  baseMP: 2,
  repeatCount: 0,
  isReaction: false,
  reactionCount: 1,
  aproveitamentoFraqueza: false,
  ambidestroNv5: false,
  comboLinkActive: false,
  action: { main: '', links: [], aff: {} }, // ação montada na Rolagem Inteligente
  damageMultPct: 0, // buff extra: +X% no dano total
  history: []
};

let simState = { ...DEFAULT_SIM_STATE };

function loadSimState() {
  try {
    const raw = localStorage.getItem(SIM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      simState = {
        ...DEFAULT_SIM_STATE,
        ...parsed,
        history: Array.isArray(parsed.history) ? parsed.history.slice(0, 15) : []
      };
    }
  } catch (e) {
    simState = { ...DEFAULT_SIM_STATE };
  }
}

function saveSimState() {
  try {
    localStorage.setItem(SIM_STORAGE_KEY, JSON.stringify(simState));
  } catch (e) { bwDiagLog('simulador', 'Não consegui salvar o estado do simulador', e, 'aviso'); }
}
