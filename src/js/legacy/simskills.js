// =========================================================================
// ROLAGEM INTELIGENTE — habilidades e armas do jogador com perfil de rolagem
// editável "por dentro" e combinação de componentes (ex.: técnica + espada
// + magia que encantou a espada).
// O perfil fica salvo no próprio item da ficha (obj.roll); os vínculos usam
// um id estável (obj.uid), então reordenar as listas não quebra nada.
// =========================================================================
const SIM_GROUPS = [
  { key: 'weapons', label: 'Ataques Básicos & Armas Equipadas', icon: '🗡️' },
  { key: 'techniques', label: 'Técnicas', icon: '⚔️' },
  { key: 'spells', label: 'Magias', icon: '🔮' },
  { key: 'classSkills', label: 'Habilidades de Classe', icon: '🛡️' },
  { key: 'raceSkills', label: 'Habilidades de Raça', icon: '🧬' },
  { key: 'sourceSkills', label: 'Habilidades Fonte', icon: '✨' }
];
const SIM_ATTRS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
const SIM_PHYSICAL = 'Físico / Neutro';
const SIM_MODES = {
  ataque: { label: 'Ataque', icon: '⚔️', hint: 'Rola acerto (3d6) e dano' },
  cura: { label: 'Cura', icon: '💚', hint: 'Rola acerto e o "dano" vira cura' },
  escudo: { label: 'Escudo', icon: '🛡️', hint: 'Rola acerto e o "dano" vira escudo (PV temporário)' },
  teste: { label: 'Só teste', icon: '🎯', hint: 'Rola apenas o 3d6' },
  complemento: { label: 'Complemento', icon: '🔗', hint: 'Feita para somar a outra ação (encantamento, buff...)' }
};
let simEditingUid = '';
let simOpenDescUid = '';

function simNewUid() {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// Todas as fontes de rolagem da ficha ativa, com uid estável
function getSimSources(sheet = playerSheet) {
  const out = [];
  let changed = false;
  const push = (obj, listKey, idx, group) => {
    if (!obj || typeof obj !== 'object' || !String(obj.name || '').trim()) return;
    if (!obj.uid) { obj.uid = simNewUid(); changed = true; }
    out.push({ uid: obj.uid, obj, listKey, idx, group });
  };
  const inv = sheet.inventoryData || {};
  // Ataques do corpo (ficha) + só os itens marcados como equipados no inventário
  (sheet.basicAttacks || []).forEach((it, i) => push(it, 'basicAttacks', i, 'weapons'));
  (inv.weightedItems || []).forEach((it, i) => { if (it && it.equipped) push(it, 'inv:weightedItems', i, 'weapons'); });
  (inv.freeItems || []).forEach((it, i) => { if (it && it.equipped) push(it, 'inv:freeItems', i, 'weapons'); });
  ['techniques', 'spells', 'classSkills', 'raceSkills', 'sourceSkills'].forEach(k => {
    (sheet[k] || []).forEach((o, i) => push(o, k, i, k));
  });
  if (changed && sheet === playerSheet) savePlayerSheet();
  return out;
}

// Os perfis podem ser editados no simulador ou no painel de Ataques Básicos da ficha
function simRerender() {
  if (typeof currentView !== 'undefined' && currentView === 'SHEET') renderCharacterSheetView();
  else if (typeof currentView !== 'undefined' && currentView === 'MULTIPLAYER' && typeof renderMultiplayerView === 'function') renderMultiplayerView();
  else if (typeof currentView !== 'undefined' && currentView === 'TABLE' && typeof renderTableModeView === 'function') renderTableModeView();
  else renderDiceSimulatorView();
}

// ---------------- Ataques Básicos (painel da ficha) ----------------
function addBasicAttack() {
  if (!Array.isArray(playerSheet.basicAttacks)) playerSheet.basicAttacks = [];
  playerSheet.basicAttacks.push({ name: 'Novo ataque corporal', notes: '', roll: { mode: 'ataque', hitAttrs: ['FOR'], hitMastery: 'Combate Desarmado', dmgDice: '1d2', dmgAttrs: ['FOR'] } });
  savePlayerSheet();
  renderCharacterSheetView();
}

function removeBasicAttack(idx) {
  const it = (playerSheet.basicAttacks || [])[idx];
  if (!it) return;
  playerSheet.basicAttacks.splice(idx, 1);
  const a = getSimAction();
  if (a.main === it.uid) simState.action = { main: '', links: [], aff: a.aff };
  a.links = a.links.filter(u => u !== it.uid);
  saveSimState();
  savePlayerSheet();
  renderCharacterSheetView();
}

function setBasicAttackName(uid, value) {
  const src = findSimSource(uid);
  if (!src) return;
  src.obj.name = value;
  savePlayerSheet();
}

// Atributo único (atalho do painel); vários atributos continuam possíveis pelo ✏️ do simulador
function setRollSingleAttr(uid, field, attr) {
  const src = findSimSource(uid);
  if (!src) return;
  const prof = getRollProfile(src);
  prof[field] = attr ? [attr] : [];
  saveRollProfile(src, prof);
  simRerender();
}

function stepRollDice(uid, dir) {
  const src = findSimSource(uid);
  if (!src) return;
  const prof = getRollProfile(src);
  if (!/^\d+d\d+/i.test(prof.dmgDice || '')) { showToast('⚠️ Coloque um dado de dano (ex.: 1d4) antes de mudar o passo.', 'warning'); return; }
  prof.dmgDice = dir > 0 ? stepUpDice(prof.dmgDice) : stepDownDice(prof.dmgDice);
  saveRollProfile(src, prof);
  simRerender();
}

function toggleInventoryEquipped(listKey, idx) {
  const list = playerSheet.inventoryData?.[listKey];
  const it = list && list[idx];
  if (!it) return;
  if (!it.equipped && !String(it.name || '').trim()) { showToast('⚠️ Dê um nome ao item antes de equipar.', 'warning'); return; }
  it.equipped = !it.equipped;
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(it.equipped ? `⚔️ "${it.name}" equipada — já aparece nos Ataques Básicos e no simulador.` : `🎒 "${it.name}" guardada.`, 'info');
}

// Rola uma arma/habilidade na tela atual (Ficha, Modo Mesa), sem abrir o Simulador
function rollSimSourceInPlace(uid) {
  if (!findSimSource(uid)) return;
  simUseAsMain(uid, true);
  executeSimAction();
}

function findSimSource(uid) {
  return getSimSources().find(s => s.uid === uid) || null;
}

function simGuessDice(text) {
  const m = String(text || '').match(/(\d+\s*d\s*\d+(?:\s*[+-]\s*\d+(?!\s*d))?)/i);
  return m ? m[1].replace(/\s+/g, '').toLowerCase() : '';
}

function simElementName(raw) {
  const t = String(raw || '').trim().toLowerCase();
  if (!t || t.startsWith('neutr') || t.startsWith('físic') || t.startsWith('fisic')) return SIM_PHYSICAL;
  const exact = BASE_ELEMENTS_LIST.find(e => e.name.toLowerCase() === t);
  if (exact) return exact.name;
  const sup = (playerSheet.superiorElements || []).find(s => (s.name || '').toLowerCase() === t);
  if (sup) return sup.name;
  const el = findBaseElementInText(t); // inclui Gelo = Água
  return el ? el.name : SIM_PHYSICAL;
}

function simElementIcon(name) {
  if (!name || name === SIM_PHYSICAL) return '🗡️';
  const el = BASE_ELEMENTS_LIST.find(e => e.name === name);
  if (el) return el.icon;
  const sup = (playerSheet.superiorElements || []).find(s => s.name === name);
  // Ícones enviados como imagem não cabem em texto/<option>: usa o emoji padrão
  return sup ? iconText(sup.icon, '💠') : '💠';
}

function simGuessMastery(itemName) {
  const n = String(itemName || '').toLowerCase();
  if (/catalisador|cajado|varinha/.test(wizNorm(n))) {
    const cat = (playerSheet.masteries || []).find(x => wizNorm(x.name).includes('catalisador'));
    if (cat) return cat.name;
  }
  const m = (playerSheet.masteries || []).find(x => {
    const w = String(x.name || '').toLowerCase().split(/\s+/)[0];
    return w && w.length > 3 && w !== 'arma' && w !== 'armas' && n.includes(w);
  });
  if (m) return m.name;
  // Procura a arma na descrição das maestrias do grimório (ex.: "Arma Versátil: Espada curta, espada longa...")
  const words = wizNorm(itemName).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !['arma', 'armas', 'equipamento', 'inicial'].includes(w));
  if (!words.length) return '';
  const catalog = typeof getGrimoireCatalog === 'function' ? getGrimoireCatalog() : { masteries: [] };
  const own = (playerSheet.masteries || []).filter(x => x.name);
  const hit = own.find(x => {
    const def = (catalog.masteries || []).find(c => wizNorm(c.name) === wizNorm(x.name));
    const txt = wizNorm(def ? def.desc : '');
    return txt && words.some(w => new RegExp(`\\b${w}`).test(txt));
  });
  return hit ? hit.name : '';
}

// Atributo padrão de uma arma pelo nome: catalisador (carga mágica) → INT;
// arcos, bestas, armas de fogo e armas ágeis (acuidade) → DES; o resto → FOR
function simGuessWeaponAttr(itemName) {
  const n = wizNorm(itemName);
  if (/catalisador|cajado|varinha|grimorio|orbe/.test(n)) return 'INT';
  if (/arco|besta|pistola|rifle|mosquete|arma de fogo|adaga|florete|chicote|dardo|funda|zarabatana/.test(n)) return 'DES';
  return 'FOR';
}

const simHasOwnCosts =(group) => group === 'techniques' || group === 'spells';

// Perfil de rolagem (salvo em obj.roll; sem perfil, deduz da ficha/descrição)
function getRollProfile(src) {
  const o = src.obj;
  const g = src.group;
  const r = o.roll || {};
  const isSpell = g === 'spells';
  const attacky = g === 'weapons' || g === 'techniques' || isSpell;
  const defAttr = isSpell ? 'INT' : (g === 'weapons' ? simGuessWeaponAttr(o.name) : 'FOR');
  const desc = o.desc || o.notes || '';
  return {
    mode: SIM_MODES[r.mode] ? r.mode : (attacky ? 'ataque' : 'complemento'),
    hitAttrs: Array.isArray(r.hitAttrs) ? r.hitAttrs : (attacky ? [defAttr] : []),
    hitComp: r.hitComp ?? '',
    hitMastery: r.hitMastery ?? (g === 'weapons' ? simGuessMastery(o.name) : ''),
    hitBonus: Number(r.hitBonus) || 0,
    dmgDice: r.dmgDice ?? (simGuessDice(desc) || (g === 'weapons' ? '1d8' : '')),
    dmgAttrs: Array.isArray(r.dmgAttrs) ? r.dmgAttrs : (attacky ? [defAttr] : []),
    dmgBonus: Number(r.dmgBonus) || 0,
    dmgMultPct: Number(r.dmgMultPct) || 0, // buff: +X% no dano total (aplicado no valor final)
    element: r.element || (isSpell ? simElementName(o.element) : SIM_PHYSICAL),
    // Ataque básico / arma: 2 PA pela regra 11.2 quando o perfil não define outro custo
    costPA: simHasOwnCosts(g) ? (parseInt(o.costPA, 10) || 0) : (r.costPA === undefined || r.costPA === '' ? (g === 'weapons' ? 2 : 0) : (Number(r.costPA) || 0)),
    costMP: simHasOwnCosts(g) ? (parseInt(o.costMP, 10) || 0) : (Number(r.costMP) || 0),
    chargeWhenLinked: Boolean(r.chargeWhenLinked),
    // Controle Elemental do elemento escolhido: no acerto (padrão: não) e no dano/efeito/cura/escudo (padrão: sim)
    ctrlHit: Boolean(r.ctrlHit),
    ctrlDmg: r.ctrlDmg === undefined ? true : Boolean(r.ctrlDmg),
    links: Array.isArray(r.links) ? r.links : []
  };
}

function saveRollProfile(src, prof) {
  const { costPA, costMP, ...rest } = prof;
  if (simHasOwnCosts(src.group)) {
    src.obj.costPA = String(costPA);
    src.obj.costMP = String(costMP);
    src.obj.roll = rest;
  } else {
    src.obj.roll = { ...rest, costPA, costMP };
  }
  savePlayerSheet();
}

function setRollField(uid, field, value) {
  const src = findSimSource(uid);
  if (!src) return;
  const prof = getRollProfile(src);
  if (['hitBonus', 'dmgBonus', 'dmgMultPct', 'costPA', 'costMP'].includes(field)) value = Number(value) || 0;
  if (field === 'dmgDice') value = String(value || '').replace(/\s+/g, '').toLowerCase();
  prof[field] = value;
  saveRollProfile(src, prof);
  simRerender();
}

function toggleRollAttr(uid, field, attr) {
  const src = findSimSource(uid);
  if (!src) return;
  const prof = getRollProfile(src);
  const set = new Set(prof[field]);
  if (set.has(attr)) set.delete(attr); else set.add(attr);
  prof[field] = SIM_ATTRS.filter(a => set.has(a));
  saveRollProfile(src, prof);
  simRerender();
}

function toggleRollLink(uid, otherUid) {
  const src = findSimSource(uid);
  if (!src || uid === otherUid) return;
  const prof = getRollProfile(src);
  prof.links = prof.links.includes(otherUid) ? prof.links.filter(x => x !== otherUid) : [...prof.links, otherUid];
  saveRollProfile(src, prof);
  simRerender();
}

// Nome e texto do item (descrição das skills / notas dos itens)
function setSimSourceText(uid, field, value) {
  const src = findSimSource(uid);
  if (!src) return;
  if (field === 'name') src.obj.name = value;
  else if (src.group === 'weapons') src.obj.notes = value;
  else src.obj.desc = value;
  savePlayerSheet();
}

function resetRollProfile(uid) {
  const src = findSimSource(uid);
  if (!src) return;
  delete src.obj.roll;
  savePlayerSheet();
  simRerender();
  showToast('↺ Perfil de rolagem voltou ao padrão.', 'info');
}

function toggleSimEditor(uid) {
  simEditingUid = simEditingUid === uid ? '' : uid;
  simRerender();
}

function toggleSimDesc(uid) {
  simOpenDescUid = simOpenDescUid === uid ? '' : uid;
  renderDiceSimulatorView();
}

function filterSimSources(q) {
  const t = String(q || '').toLowerCase().trim();
  document.querySelectorAll('[data-sim-src]').forEach(el => {
    el.classList.toggle('hidden', !!t && !el.dataset.simSrc.includes(t));
  });
}

// ---------------- Ação montada (principal + complementos) ----------------
function getSimAction() {
  if (!simState.action || typeof simState.action !== 'object') simState.action = { main: '', links: [], aff: {} };
  if (!Array.isArray(simState.action.links)) simState.action.links = [];
  if (!simState.action.aff || typeof simState.action.aff !== 'object') simState.action.aff = {};
  return simState.action;
}

function simUseAsMain(uid, silent = false) {
  const src = findSimSource(uid);
  if (!src) return;
  if (silent) {
    const all = new Set(getSimSources().map(s => s.uid));
    const a = getSimAction();
    a.main = uid;
    a.links = getRollProfile(src).links.filter(u => u !== uid && all.has(u));
    saveSimState();
    return;
  }
  const all = new Set(getSimSources().map(s => s.uid));
  const a = getSimAction();
  a.main = uid;
  a.links = getRollProfile(src).links.filter(u => u !== uid && all.has(u));
  saveSimState();
  simAfterChange();
  showToast(`🎯 "${src.obj.name}" pronta para rolar${a.links.length ? ` (+${a.links.length} junto)` : ''}.`, 'success');
}

function simToggleActionLink(uid) {
  const a = getSimAction();
  if (!a.main) { simUseAsMain(uid); return; }
  if (uid === a.main) return;
  a.links = a.links.includes(uid) ? a.links.filter(x => x !== uid) : [...a.links, uid];
  saveSimState();
  renderDiceSimulatorView();
}

function simClearAction() {
  simState.action = { main: '', links: [], aff: getSimAction().aff };
  saveSimState();
  renderDiceSimulatorView();
}

function simSetAffinity(element, value) {
  getSimAction().aff[element] = value;
  saveSimState();
}

function getElementControlBonus(elementName) {
  const s = playerSheet;
  const low = String(elementName || '').toLowerCase();
  if (!low || elementName === SIM_PHYSICAL) return 0;
  const el = findBaseElementInText(low);
  if (el && s.elements[el.id]) return Number(s.elements[el.id].control) || 0;
  const sup = (s.superiorElements || []).find(x => x.name && low.includes(x.name.toLowerCase()));
  return sup ? (Number(sup.control) || 0) : 0;
}

// Monta a ação: termos de acerto, componentes de dano e custos (sem rolar)
function computeSimAction() {
  const a = getSimAction();
  if (!a.main) return null;
  const sources = getSimSources();
  const byUid = Object.fromEntries(sources.map(x => [x.uid, x]));
  const main = byUid[a.main];
  if (!main) return null;
  const s = playerSheet;
  const parts = [main, ...a.links.map(u => byUid[u]).filter(x => x && x.uid !== main.uid)];
  const profs = parts.map(p => ({ src: p, pr: getRollProfile(p) }));
  const mp = profs[0].pr;

  const hitTerms = [];
  mp.hitAttrs.forEach(k => hitTerms.push({ label: k, v: calcBitsWorldModifier(s.attributes[k] ?? 5) }));
  if (mp.hitComp) {
    const c = (s.competencies || []).find(x => x.name === mp.hitComp);
    if (c) hitTerms.push({ label: c.name, v: Number(c.level) || 0 });
  }
  const mastName = mp.hitMastery || (profs.find(x => x.pr.hitMastery) || {}).pr?.hitMastery || '';
  if (mastName) {
    const m = (s.masteries || []).find(x => x.name === mastName);
    if (m) hitTerms.push({ label: `Maestria ${m.name}`, v: getMasteryBonusFromLevel(m.level) });
  }
  profs.forEach(({ src, pr }) => { if (pr.hitBonus) hitTerms.push({ label: src.obj.name, v: pr.hitBonus }); });
  if (mp.ctrlHit && mp.element && mp.element !== SIM_PHYSICAL) {
    const c = getElementControlBonus(mp.element);
    if (c) hitTerms.push({ label: `Controle ${mp.element.split(' ')[0]}`, v: c });
  }

  // Cada atributo soma no dano uma vez só na ação inteira (vai para o 1º componente que o usa)
  const usedAttrs = new Set();
  const dmgComps = profs.map(({ src, pr }) => {
    const attrs = pr.dmgAttrs.filter(k => !usedAttrs.has(k));
    attrs.forEach(k => usedAttrs.add(k));
    const attrMod = attrs.reduce((sum, k) => sum + calcBitsWorldModifier(s.attributes[k] ?? 5), 0);
    return { src, pr, dice: pr.dmgDice, attrs, flat: attrMod + pr.dmgBonus, element: pr.element };
  }).filter(d => d.dice || d.flat);

  // Multiplicadores de buff (+X% no dano total) vindos de qualquer componente
  const buffMults = profs.filter(x => x.pr.dmgMultPct).map(x => ({ label: x.src.obj.name, mult: 1 + x.pr.dmgMultPct / 100 }));

  const elements = [...new Set(dmgComps.map(d => d.element))];
  let pa = mp.costPA;
  let mpc = mp.costMP;
  profs.slice(1).forEach(({ pr }) => { if (pr.chargeWhenLinked) { pa += pr.costPA; mpc += pr.costMP; } });

  return {
    main, parts, profs, mode: mp.mode === 'complemento' ? 'ataque' : mp.mode,
    hitTerms, hitMod: hitTerms.reduce((t, x) => t + x.v, 0),
    dmgComps, elements, pa, mpc, buffMults,
    rank: String(main.obj.rank || 'E').toUpperCase()
  };
}

function simRollTestDice(modeOverride) {
  const rollSet = () => [1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
  if (simState.useHeroPoint) return { dice: [6, 6, 5], altInfo: 'Ponto Heroico ativo: 3d6 garantido como [6, 6, 5] (17)' };
  const mode = modeOverride || simState.advantageMode;
  const set1 = rollSet();
  const sum1 = set1.reduce((x, y) => x + y, 0);
  if (mode === 'normal') return { dice: set1, altInfo: '' };
  const set2 = rollSet();
  const sum2 = set2.reduce((x, y) => x + y, 0);
  if (mode === 'advantage') {
    return { dice: sum2 > sum1 ? set2 : set1, altInfo: `Vantagem: [${set1.join(',')}] (${sum1}) vs [${set2.join(',')}] (${sum2})` };
  }
  return { dice: sum2 < sum1 ? set2 : set1, altInfo: `Desvantagem: [${set1.join(',')}] (${sum1}) vs [${set2.join(',')}] (${sum2})` };
}

// Multiplicadores do dano total, aplicados depois de dados + modificadores
function simCollectDamageMults(isCrit, mode, buffMults = []) {
  const out = [];
  if (isCrit) out.push({ label: 'Crítico', mult: 1.5 });
  if (mode === 'ataque' || mode === undefined) {
    if (simState.isSurpriseMelee) out.push({ label: 'Surpresa C-a-C', mult: 1.5 });
    if (simState.isSurpriseRanged) out.push({ label: 'Surpresa à Distância', mult: 1.25 });
  }
  buffMults.forEach(b => out.push(b));
  const extra = Number(simState.damageMultPct) || 0;
  if (extra) out.push({ label: 'Multiplicador extra', mult: 1 + extra / 100 });
  return out;
}

const SIM_AFFINITY_MULT = {
  'Fraqueza': 1.5, 'Neutro': 1.0, 'Meia-Resistência': 0.75, 'Resistência (Re)': 0.5,
  'Resistência Superior (Rs)': 0.25, 'Nulificação (Nl)': 0, 'Absorção (Ab)': -1
};

function executeSimAction() {
  const act = computeSimAction();
  if (!act) { showToast('⚠️ Escolha uma habilidade ou arma em "Usar" primeiro.', 'warning'); return; }
  const s = playerSheet;
  const a = getSimAction();

  // Custos da ação alimentam a calculadora de custos (repetição, reação, vantagens...)
  simState.basePA = act.pa;
  simState.baseMP = act.mpc;
  simState.skillRank = act.rank;
  simState.damageElement = act.dmgComps[0]?.element || SIM_PHYSICAL;

  // Efeitos ativos na ficha (Exausto, Motivado, Eufórico, Nauseado, Silenciado...)
  const isSkill = ['techniques', 'spells', 'classSkills', 'raceSkills', 'sourceSkills'].includes(act.main.listKey);
  const fx = typeof effectRollContext === 'function'
    ? effectRollContext(s, 'action', { attrs: act.profs[0].pr.hitAttrs || [], isSkill })
    : { flat: 0, terms: [], dice: [], forceDisadv: false, warnings: [] };
  const fxDice = fx.dice.length ? rollEffectDice(fx) : { total: 0, parts: [] };
  const rollMode = fx.forceDisadv && simState.advantageMode === 'advantage' ? 'normal'
    : fx.forceDisadv ? 'disadvantage' : simState.advantageMode;
  const { dice, altInfo } = simRollTestDice(rollMode);
  const rawDiceSum = dice.reduce((x, y) => x + y, 0);
  const lvl = Number(s.info.level) || 1;
  const miscBonus = Number(simState.bonusMisc) || 0;
  const atqPod = act.mode === 'ataque' ? getAtaquePoderosoValues(s) : null;
  const atqPodPenalty = atqPod ? atqPod.hit : 0;
  const hasArauto = simState.arautoCritico || (s.advantages || []).some(x => (x.name || '').toLowerCase().includes('arauto do crítico'));
  const isCritSuccess = !simState.useHeroPoint && (rawDiceSum === 18 || (hasArauto && rawDiceSum >= 17));
  const isCritFail = rawDiceSum === 3;
  const fxTerms = [...fx.terms, ...fxDice.parts];
  const totalTest = rawDiceSum + act.hitMod + miscBonus - atqPodPenalty + fx.flat + fxDice.total;
  fx.warnings.forEach(w => showToast(`⚠️ ${w}`, 'warning'));

  const dmgFaces = [];
  const dmgParts = [];
  let finalDamage = 0;
  if (act.mode !== 'teste') {
    const groups = {};
    act.dmgComps.forEach(d => {
      const g = groups[d.element] || (groups[d.element] = { element: d.element, raw: 0, terms: [], ctrl: false });
      if (d.pr.ctrlDmg) g.ctrl = true;
      const r = d.dice ? rollDiceFormula(d.dice) : { total: 0, rolls: [], faces: [] };
      r.faces.forEach(f => dmgFaces.push({ ...f, el: d.element }));
      g.raw += r.total + d.flat;
      g.terms.push(`${d.src.obj.name}: ${d.dice ? `${d.dice}=[${r.rolls.join('+')}]` : ''}${d.flat ? ` ${formatMod(d.flat)}${d.attrs.length ? ` (${d.attrs.join('+')}${d.pr.dmgBonus ? '+bônus' : ''})` : ''}` : ''}`);
    });
    // 1) Soma dados + modificadores (atributos, bônus, Controle Elemental, Atq. Poderoso, E-Cal)
    const order = Object.keys(groups);
    order.forEach((el, i) => {
      const g = groups[el];
      const ctrl = g.ctrl ? getElementControlBonus(el) : 0;
      if (ctrl) { g.raw += ctrl; g.terms.push(`Controle Elemental ${formatMod(ctrl)}`); }
      if (i === 0 && atqPod) { g.raw += atqPod.dmg; g.terms.push(`Atq. Poderoso +${atqPod.dmg}`); }
      if (i === 0 && act.mode === 'ataque' && simState.isEcalATP) { g.raw += 3; g.terms.push('ATP E-Cal +3'); }
    });
    // 2) Multiplicadores sobre o valor final (crítico, surpresa, buffs, extra) — um após o outro
    const mults = simCollectDamageMults(isCritSuccess, act.mode, act.buffMults);
    const M = mults.reduce((t, m) => t * m.mult, 1);
    // 3) Afinidade do alvo por elemento; arredonda só no fim
    let exact = 0;
    order.forEach(el => {
      const g = groups[el];
      const base = Math.max(0, g.raw);
      const aff = act.mode === 'ataque' ? (a.aff[el] || 'Neutro') : 'Neutro';
      const am = SIM_AFFINITY_MULT[aff] ?? 1;
      const val = am === -1 ? -(base * M) : base * M * am;
      exact += val;
      dmgParts.push({ element: el, icon: simElementIcon(el), affinity: aff, base, final: Math.round(val), terms: g.terms });
    });
    finalDamage = Math.round(exact);
    if (mults.length) dmgParts.multsText = mults.map(m => `×${+m.mult.toFixed(3)} ${m.label}`).join(' ');
  }

  const costs = computeDynamicCosts();
  const names = act.parts.map(p => p.obj.name);
  simState.history.unshift({
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    label: `${SIM_MODES[act.mode]?.icon || '🎲'} ${names[0]}${names.length > 1 ? ` + ${names.slice(1).join(' + ')}` : ''}`,
    mode: act.mode,
    dice,
    dmgFaces,
    rawDiceSum,
    totalTest,
    testBreakdown: `${rawDiceSum} (${simState.useHeroPoint ? 'Heroico: 6,6,5' : '3d6'})${act.hitTerms.map(t => ` ${formatMod(t.v)} (${t.label})`).join('')}${fxTerms.map(t => ` ${formatMod(t.v)} (${t.label})`).join('')}${miscBonus ? ` ${formatMod(miscBonus)} (Extra)` : ''}${atqPodPenalty ? ` -${atqPodPenalty} (Atq.Pod)` : ''}`,
    isCritSuccess,
    isCritFail,
    altInfo: [altInfo, fx.forceDisadv ? 'Desvantagem por efeito ativo' : ''].filter(Boolean).join(' • '),
    finalDamage,
    dmgParts,
    // Para o Multiplayer recalcular com as afinidades verdadeiras do alvo
    dmgMult: act.mode !== 'teste' ? +(simCollectDamageMults(isCritSuccess, act.mode, act.buffMults).reduce((t, m) => t * m.mult, 1)).toFixed(4) : 1,
    dmgBases: dmgParts.map(p => ({ element: p.element, icon: p.icon, base: p.base })),
    skillName: names[0],
    // Cura em quem está na Porta da Morte: quantos sucessos vale (texto da habilidade; padrão 1)
    deathSucc: act.mode === 'cura' ? Math.max(...act.parts.map(p => bwDeathHealSuccesses(`${p.obj.desc || ''} ${p.obj.notes || ''}`))) : null,
    skillRank: act.rank,
    isSkill,
    dmgBreakdown: dmgParts.map(p => `${p.icon} ${p.element}: ${p.terms.join(' • ')} = ${+p.base.toFixed(2)}${dmgParts.multsText ? ` ${dmgParts.multsText}` : ''}${p.affinity !== 'Neutro' ? ` × ${p.affinity}` : ''} → ${p.final}`).join(' | '),
    targetAffinity: act.elements.length > 1 ? 'por elemento' : (a.aff[act.elements[0]] || 'Neutro'),
    costs
  });
  if (simState.history.length > 15) simState.history.pop();
  if (atqPod) consumeAtaquePoderoso();
  saveSimState();
  simAnimatePending = true;
  if (typeof mpOnLocalRoll === 'function') mpOnLocalRoll(simState.history[0]);
  simAfterChange();
}

// Ataque Poderoso (vantagem de Luta): −2 no acerto e +5 de dano (+8 a partir do nível 5).
// O dano entra antes dos multiplicadores. Vale só no primeiro golpe: depois de rolar, desmarca sozinho.
function getAtaquePoderosoValues(sheet) {
  if (!simState.isAtaquePoderoso) return null;
  const lvl = Number(sheet?.info?.level) || 1;
  return { hit: 2, dmg: lvl >= 5 ? 8 : 5 };
}

function consumeAtaquePoderoso() {
  simState.isAtaquePoderoso = false;
  showToast('💪 Ataque Poderoso usado no primeiro golpe — desmarcado para os próximos.', 'info');
}

// ---------------- Render ----------------
function simElementOptions(selected) {
  const sups = (playerSheet.superiorElements || []).filter(x => x.name && x.name.trim());
  return [`<option value="${SIM_PHYSICAL}" ${selected === SIM_PHYSICAL ? 'selected' : ''}>🗡️ ${SIM_PHYSICAL}</option>`,
    ...BASE_ELEMENTS_LIST.map(el => `<option value="${esc(el.name)}" ${selected === el.name ? 'selected' : ''}>${el.icon} ${esc(el.name)}</option>`),
    ...sups.map(x => `<option value="${esc(x.name)}" ${selected === x.name ? 'selected' : ''}>${esc(iconText(x.icon, '💠'))} ${esc(x.name)}</option>`)].join('');
}

function simProfileSummary(src, pr) {
  const s = playerSheet;
  const bits = [];
  if (pr.mode !== 'complemento') {
    const hit = [...pr.hitAttrs, pr.hitComp, pr.hitMastery ? `Maestria` : ''].filter(Boolean);
    if (hit.length || pr.hitBonus) bits.push(`🎯 ${hit.join('+') || '—'}${pr.hitBonus ? ` ${formatMod(pr.hitBonus)}` : ''}`);
  } else if (pr.hitBonus) bits.push(`🎯 ${formatMod(pr.hitBonus)}`);
  if (pr.dmgDice || pr.dmgAttrs.length || pr.dmgBonus) {
    bits.push(`${pr.mode === 'cura' ? '💚' : pr.mode === 'escudo' ? '🛡️' : '💥'} ${[pr.dmgDice, ...pr.dmgAttrs].filter(Boolean).join('+')}${pr.dmgBonus ? ` ${formatMod(pr.dmgBonus)}` : ''} ${simElementIcon(pr.element)}`);
  }
  if (pr.dmgMultPct) bits.push(`×${+(1 + pr.dmgMultPct / 100).toFixed(3)} dano total`);
  if (pr.costPA || pr.costMP) bits.push(`⚡ ${pr.costPA} PA${pr.costMP ? ` • ${pr.costMP} MP` : ''}`);
  if (pr.links.length) bits.push(`🔗 ${pr.links.length}`);
  return bits.map(b => esc(b)).join('  ·  ') || '<span class="italic">sem perfil — clique em ✏️</span>';
}

function renderSimSourceEditor(src, pr, sources) {
  const s = playerSheet;
  const u = src.uid;
  const chips = (field) => SIM_ATTRS.map(k => `<button type="button" onclick="toggleRollAttr('${u}', '${field}', '${k}')" class="bw-sim-chip ${pr[field].includes(k) ? 'is-on' : ''}">${k}<small>${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))}</small></button>`).join('');
  const others = sources.filter(x => x.uid !== u);
  const text = src.group === 'weapons' ? (src.obj.notes || '') : (src.obj.desc || '');
  return `
    <div class="bw-sim-editor">
      <div class="bw-sim-ed-row">
        <label class="bw-sim-ed-field grow"><span>Nome</span><input type="text" value="${esc(src.obj.name)}" onchange="setSimSourceText('${u}', 'name', this.value); simRerender();" class="sheet-input w-full" /></label>
        <label class="bw-sim-ed-field"><span>Tipo de uso</span>
          <select onchange="setRollField('${u}', 'mode', this.value)" class="sheet-input">
            ${Object.entries(SIM_MODES).map(([k, m]) => `<option value="${k}" ${pr.mode === k ? 'selected' : ''} title="${esc(m.hint)}">${m.icon} ${m.label}</option>`).join('')}
          </select>
        </label>
      </div>

      <fieldset class="bw-sim-ed-box">
        <legend>🎯 Acerto (3d6 + ...)</legend>
        <div class="bw-sim-chips">${chips('hitAttrs')}</div>
        <div class="bw-sim-ed-row">
          <label class="bw-sim-ed-field grow"><span>Competência</span>
            <select onchange="setRollField('${u}', 'hitComp', this.value)" class="sheet-input w-full">
              <option value="">Nenhuma</option>
              ${(s.competencies || []).map(c => `<option value="${esc(c.name)}" ${pr.hitComp === c.name ? 'selected' : ''}>${esc(c.name)} (${formatMod(Number(c.level) || 0)})</option>`).join('')}
            </select>
          </label>
          <label class="bw-sim-ed-field grow"><span>Maestria</span>
            <select onchange="setRollField('${u}', 'hitMastery', this.value)" class="sheet-input w-full">
              <option value="">Nenhuma</option>
              ${(s.masteries || []).map(m => `<option value="${esc(m.name)}" ${pr.hitMastery === m.name ? 'selected' : ''}>${esc(m.name)} (${formatMod(getMasteryBonusFromLevel(m.level))})</option>`).join('')}
            </select>
          </label>
          <label class="bw-sim-ed-field"><span>Bônus</span><input type="number" value="${pr.hitBonus}" onchange="setRollField('${u}', 'hitBonus', this.value)" class="sheet-input w-14 text-center" /></label>
        </div>
      </fieldset>

      <fieldset class="bw-sim-ed-box is-dmg">
        <legend>💥 Dano / Cura</legend>
        <div class="bw-sim-ed-row">
          <label class="bw-sim-ed-field"><span>Dados</span><input type="text" value="${esc(pr.dmgDice)}" onchange="setRollField('${u}', 'dmgDice', this.value)" placeholder="2d6+1" class="sheet-input w-24 font-mono font-bold text-rose-200" /></label>
          <label class="bw-sim-ed-field"><span>Bônus</span><input type="number" value="${pr.dmgBonus}" onchange="setRollField('${u}', 'dmgBonus', this.value)" class="sheet-input w-14 text-center" /></label>
          <label class="bw-sim-ed-field grow"><span>Elemento</span><select onchange="setRollField('${u}', 'element', this.value)" class="sheet-input w-full">${simElementOptions(pr.element)}</select></label>
        </div>
        <div class="bw-sim-chips">${chips('dmgAttrs')}</div>
        ${(() => {
          const phys = !pr.element || pr.element === SIM_PHYSICAL;
          const ctrl = phys ? 0 : getElementControlBonus(pr.element);
          const tip = phys ? 'Elemento físico não tem Controle Elemental' : `Controle Elemental de ${pr.element}: ${formatMod(ctrl)}`;
          return `
        <div class="bw-sim-ed-row bw-sim-ctrl ${phys ? 'is-off' : ''}" title="${esc(tip)}">
          <span class="bw-sim-ctrl-label">🔮 Controle Elemental ${phys ? '(físico: sem controle)' : `(${esc(pr.element.split(' ')[0])} ${formatMod(ctrl)})`}</span>
          <label class="bw-sim-ed-check"><input type="checkbox" ${pr.ctrlHit && !phys ? 'checked' : ''} ${phys ? 'disabled' : ''} onchange="setRollField('${u}', 'ctrlHit', this.checked)" /> Soma no acerto</label>
          <label class="bw-sim-ed-check"><input type="checkbox" ${pr.ctrlDmg && !phys ? 'checked' : ''} ${phys ? 'disabled' : ''} onchange="setRollField('${u}', 'ctrlDmg', this.checked)" /> Soma no dano / efeito / cura / escudo</label>
        </div>`;
        })()}
        <div class="bw-sim-ed-row">
          <label class="bw-sim-ed-field"><span>Multiplica o dano total (+%)</span><input type="number" value="${pr.dmgMultPct}" onchange="setRollField('${u}', 'dmgMultPct', this.value)" placeholder="50" class="sheet-input w-20 text-center" /></label>
          <small class="text-[9px] text-slate-500 self-center">Para buffs: aplicado no valor final, depois de somar dados e modificadores de toda a ação.</small>
        </div>
      </fieldset>

      <div class="bw-sim-ed-row">
        <label class="bw-sim-ed-field"><span>Custo PA</span><input type="number" min="0" value="${pr.costPA}" onchange="setRollField('${u}', 'costPA', this.value)" class="sheet-input w-14 text-center" /></label>
        <label class="bw-sim-ed-field"><span>Custo MP</span><input type="number" min="0" value="${pr.costMP}" onchange="setRollField('${u}', 'costMP', this.value)" class="sheet-input w-14 text-center" /></label>
        <label class="bw-sim-ed-check"><input type="checkbox" ${pr.chargeWhenLinked ? 'checked' : ''} onchange="setRollField('${u}', 'chargeWhenLinked', this.checked)" /> Cobrar o custo quando entrar como complemento</label>
      </div>

      ${others.length ? `
      <fieldset class="bw-sim-ed-box is-link">
        <legend>🔗 Sempre usar junto com</legend>
        <div class="bw-sim-chips">
          ${others.map(o => `<button type="button" onclick="toggleRollLink('${u}', '${o.uid}')" class="bw-sim-chip is-wide ${pr.links.includes(o.uid) ? 'is-on' : ''}">${esc(o.obj.name)}</button>`).join('')}
        </div>
        <small>Ao clicar em "Usar", estes entram juntos na ação (ex.: a espada e o encantamento dela).</small>
      </fieldset>` : ''}

      <label class="bw-sim-ed-field grow"><span>${src.group === 'weapons' ? 'Notas do item' : 'Descrição'}</span>
        <textarea rows="3" onchange="setSimSourceText('${u}', 'desc', this.value)" class="sheet-input w-full text-[11px]">${esc(text)}</textarea>
      </label>
      <div class="flex justify-between items-center">
        <button type="button" onclick="resetRollProfile('${u}')" class="text-[10px] font-mono text-slate-400 hover:text-amber-300 cursor-pointer">↺ Voltar ao perfil automático</button>
        <button type="button" onclick="toggleSimEditor('${u}')" class="px-2.5 py-1 rounded mmo-btn-gold text-[11px] font-bold cursor-pointer">✓ Pronto</button>
      </div>
    </div>`;
}

function renderSimArsenalHTML() {
  const sources = getSimSources();
  const a = getSimAction();
  if (!sources.length) {
    return `<div class="mmo-window p-4 text-xs text-slate-400 italic">Nenhuma arma, técnica, magia ou habilidade na ficha ainda. Cadastre na Ficha e elas aparecem aqui automaticamente.</div>`;
  }
  return `
    <div class="mmo-window overflow-hidden">
      <div class="px-4 py-2.5 mmo-titlebar flex flex-wrap items-center justify-between gap-2">
        <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">📚 Arsenal do Personagem (${sources.length})</span>
        <input type="search" oninput="filterSimSources(this.value)" placeholder="🔍 filtrar..." class="sheet-input text-[11px] w-40" />
      </div>
      <div class="bw-sim-arsenal">
        ${SIM_GROUPS.map(g => {
          const list = sources.filter(x => x.group === g.key);
          if (!list.length) return '';
          return `
            <div class="bw-sim-group">
              <div class="bw-sim-group-title">${g.icon} ${g.label} <span>${list.length}</span></div>
              ${list.map(src => {
                const pr = getRollProfile(src);
                const isMain = a.main === src.uid;
                const isLinked = a.links.includes(src.uid);
                const open = simEditingUid === src.uid;
                const descOpen = simOpenDescUid === src.uid;
                const text = src.group === 'weapons' ? (src.obj.notes || '') : (src.obj.desc || '');
                return `
                  <div class="bw-sim-src ${isMain ? 'is-main' : isLinked ? 'is-linked' : ''}" data-sim-src="${esc(String(src.obj.name).toLowerCase())}">
                    <div class="bw-sim-src-head">
                      <span class="bw-sim-src-icon">${renderIconHTML(src.obj.icon, g.icon, 22)}</span>
                      <div class="min-w-0 flex-1">
                        <div class="bw-sim-src-name">${esc(src.obj.name)}${src.obj.rank ? ` <em>${esc(src.obj.rank)}</em>` : ''}${isMain ? ' <b class="bw-sim-tag">PRINCIPAL</b>' : isLinked ? ' <b class="bw-sim-tag is-link">JUNTO</b>' : ''}</div>
                        <div class="bw-sim-src-sum">${SIM_MODES[pr.mode].icon} ${simProfileSummary(src, pr)}</div>
                      </div>
                      <div class="bw-sim-src-btns">
                        <button type="button" onclick="simUseAsMain('${src.uid}')" class="bw-sim-btn is-use" title="Usar como ação principal">🎯 Usar</button>
                        <button type="button" onclick="simToggleActionLink('${src.uid}')" class="bw-sim-btn ${isLinked ? 'is-on' : ''}" title="Juntar à ação atual">＋🔗</button>
                        <button type="button" onclick="toggleSimEditor('${src.uid}')" class="bw-sim-btn ${open ? 'is-on' : ''}" title="Editar por dentro">✏️</button>
                        ${text ? `<button type="button" onclick="toggleSimDesc('${src.uid}')" class="bw-sim-btn ${descOpen ? 'is-on' : ''}" title="Ver descrição">📖</button>` : ''}
                      </div>
                    </div>
                    ${descOpen && !open ? `<div class="bw-sim-src-desc">${esc(text)}</div>` : ''}
                    ${open ? renderSimSourceEditor(src, pr, sources) : ''}
                  </div>`;
              }).join('')}
            </div>`;
        }).join('')}
      </div>
    </div>`;
}

function renderSimActionHTML() {
  const act = computeSimAction();
  const a = getSimAction();
  if (!act) {
    return `
      <div class="mmo-window-gold overflow-hidden">
        <div class="px-4 py-2.5 mmo-titlebar-gold"><span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">⚔️ Ação Montada</span></div>
        <div class="p-4 text-xs text-slate-300">Clique em <strong class="text-amber-200">🎯 Usar</strong> numa arma ou habilidade do Arsenal. Use <strong class="text-cyan-200">＋🔗</strong> para juntar outras (ex.: técnica + espada + encantamento da espada).</div>
      </div>`;
  }
  const affOpts = (sel) => Object.keys(SIM_AFFINITY_MULT).map(k => `<option value="${esc(k)}" ${sel === k ? 'selected' : ''}>${esc(k)} (${SIM_AFFINITY_MULT[k] === -1 ? 'cura' : SIM_AFFINITY_MULT[k] + 'x'})</option>`).join('');
  return `
    <div class="mmo-window-gold overflow-hidden">
      <div class="px-4 py-2.5 mmo-titlebar-gold flex items-center justify-between gap-2">
        <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">⚔️ Ação Montada • ${SIM_MODES[act.mode].icon} ${SIM_MODES[act.mode].label}</span>
        <button type="button" onclick="simClearAction()" class="text-[10px] font-mono text-red-400 hover:underline cursor-pointer">Limpar</button>
      </div>
      <div class="p-4 space-y-3 text-xs">
        <div class="bw-sim-combo">
          ${act.parts.map((p, i) => `
            <span class="bw-sim-combo-part ${i === 0 ? 'is-main' : ''}">
              ${i === 0 ? '🎯' : '🔗'} ${esc(p.obj.name)}
              ${i > 0 ? `<button type="button" onclick="simToggleActionLink('${p.uid}')" title="Tirar da ação">✕</button>` : ''}
            </span>${i < act.parts.length - 1 ? '<span class="bw-sim-plus">+</span>' : ''}`).join('')}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-[11px]">
          <div class="p-2.5 rounded bg-grimoire-950 border border-cyan-500/40">
            <div class="text-cyan-300 font-bold mb-1">🎯 Acerto: 3d6 ${formatMod(act.hitMod)}</div>
            <div class="text-slate-400">${act.hitTerms.length ? act.hitTerms.map(t => `${formatMod(t.v)} ${esc(t.label)}`).join(' • ') : 'sem modificadores'}</div>
          </div>
          <div class="p-2.5 rounded bg-grimoire-950 border border-rose-500/40">
            <div class="text-rose-300 font-bold mb-1">${act.mode === 'cura' ? '💚 Cura' : act.mode === 'escudo' ? '🛡️ Escudo' : act.mode === 'teste' ? '🎯 Só teste' : '💥 Dano'}</div>
            <div class="text-slate-400">${act.mode === 'teste' ? '—' : act.dmgComps.map(d => `${simElementIcon(d.element)} ${esc(d.src.obj.name)}: ${esc(d.dice || '0')}${d.flat ? ` ${formatMod(d.flat)}` : ''}`).join('<br>') || 'sem dados de dano'}</div>
            ${act.mode !== 'teste' && act.buffMults.length ? `<div class="text-amber-300 mt-1">${act.buffMults.map(b => `×${+b.mult.toFixed(3)} ${esc(b.label)}`).join(' • ')} <span class="text-slate-500">(no total)</span></div>` : ''}
          </div>
        </div>
        ${act.mode === 'ataque' && act.elements.length ? `
          <div class="flex flex-wrap gap-2 items-center">
            <span class="text-[10px] font-mono uppercase text-purple-300">Afinidade do alvo:</span>
            ${act.elements.map(el => `
              <label class="flex items-center gap-1 text-[11px]">${simElementIcon(el)} ${esc(el.split(' ')[0])}
                <select onchange="simSetAffinity('${escJs(el)}', this.value)" class="sheet-input text-[11px]">${affOpts(a.aff[el] || 'Neutro')}</select>
              </label>`).join('')}
          </div>` : ''}
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono text-amber-300 font-bold">⚡ Custo base: ${act.pa} PA • ${act.mpc} MP <span class="text-slate-400 font-normal">(repetição, reação e vantagens na calculadora abaixo)</span></span>
          <button type="button" onclick="executeSimAction()" class="py-2 px-5 rounded mmo-btn-gold font-display font-bold text-sm tracking-wider cursor-pointer shadow-lg bw-roll-btn">🎲 ROLAR AÇÃO</button>
        </div>
      </div>
    </div>`;
}
