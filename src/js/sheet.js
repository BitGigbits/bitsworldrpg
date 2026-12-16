// =========================================================================
// CÁLCULOS DA FICHA, MÚLTIPLOS SLOTS, BARRAS VISUAIS & DESCANSOS
// =========================================================================
function calcBitsWorldModifier(val) {
  const v = Number(val) || 0;
  if (v <= 2) return -4;
  if (v <= 4) return -3;
  if (v <= 6) return -2;
  if (v <= 8) return -1;
  if (v === 9) return 0;
  return (v - 9) * 0.5;
}

function formatMod(mod) {
  return mod > 0 ? `+${mod}` : `${mod}`;
}

function calcRecommendedSlots(attrVal) {
  const v = Number(attrVal) || 0;
  const extras = [];
  if (v >= 10) extras.push('D');
  if (v >= 14) extras.push('D');
  if (v >= 18) extras.push('C');
  if (v >= 22) extras.push('C');
  if (v >= 26) extras.push('B');
  return extras;
}

function getMasteryBonusFromLevel(lvl) {
  const map = { 0: -3, 1: 0, 2: 1, 3: 2, 4: 3 };
  return map[Number(lvl)] ?? 0;
}

function calcExtraBagWeightKg(bag) {
  let usedKg = 0;
  ((bag && bag.items) || []).forEach(it => {
    const qty = Math.max(0, Number(it.qty) || 0);
    const w = parseFloat(String(it.weight || '0').replace(',', '.')) || 0;
    usedKg += qty * Math.max(0, w);
  });
  return Math.round(usedKg * 100) / 100;
}

function calcCarryCapacityKg(sheet) {
  const inv = sheet.inventoryData || { carryAttr: 'FOR' };
  const attrKey = inv.carryAttr || 'FOR';
  const attrVal = Number(sheet.attributes[attrKey]) || 5;
  const maxKg = Math.max(10, attrVal * 3);
  let usedKg = 0;
  (inv.weightedItems || []).forEach(it => {
    const qty = Math.max(0, Number(it.qty) || 0);
    const w = parseFloat(String(it.weight || '0').replace(',', '.')) || 0;
    usedKg += qty * Math.max(0, w);
  });
  (inv.extraBags || []).forEach(bag => {
    if (bag && bag.countsCarry) {
      usedKg += calcExtraBagWeightKg(bag);
    }
  });
  usedKg = Math.round(usedKg * 100) / 100;
  const pct = maxKg > 0 ? Math.min(100, Math.round((usedKg / maxKg) * 100)) : 0;
  return { attrKey, attrVal, usedKg, maxKg, pct, overloaded: usedKg > maxKg };
}

function syncStickyHeaderOffset() {
  const header = document.querySelector('main > header');
  document.documentElement.style.setProperty('--bw-header-h', `${header ? header.offsetHeight : 0}px`);
}

function scrollSheetSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  syncStickyHeaderOffset();
  const nav = document.querySelector('.bw-sheet-nav');
  const header = document.querySelector('main > header');
  const offset = (nav ? nav.offsetHeight : 0) + (header ? header.offsetHeight : 0) + 12;
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top, behavior: 'smooth' });
}

function calcPct(cur, max) {
  const c = Math.max(0, Number(cur) || 0);
  const m = Math.max(1, Number(max) || 1);
  return Math.min(100, Math.round((c / m) * 100));
}

// =========================================================================
// GERENCIADOR DE MÚLTIPLAS FICHAS (SLOTS)
// =========================================================================
function openSheetsManagerModal() {
  renderSheetsManagerBody();
  const modal = document.getElementById('sheets-manager-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeSheetsManagerModal() {
  const modal = document.getElementById('sheets-manager-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function renderSheetsManagerBody() {
  const body = document.getElementById('sheets-manager-body');
  if (!body) return;
  body.innerHTML = sheetsStore.sheets.map(slot => {
    const sh = slot.data;
    const isActive = slot.id === sheetsStore.activeId;
    const name = sh.info?.name?.trim() || 'Personagem Sem Nome';
    const meta = [sh.info?.race, sh.info?.mainClass, `Nv ${sh.info?.level || 1}`].filter(Boolean).join(' • ');
    const portraitSrc = sanitizeImageSrc(sh.portrait);

    return `
      <div class="p-3 rounded border-2 ${isActive ? 'bg-emerald-950/40 border-emerald-400' : 'bg-grimoire-950 border-slate-800'} flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded bg-grimoire-900 border border-grimoire-gold/60 overflow-hidden flex items-center justify-center shrink-0">
            ${portraitSrc ? `<img src="${esc(portraitSrc)}" alt="${esc(name)}" class="w-full h-full object-cover object-top" />` : '<span class="text-lg">🧙</span>'}
          </div>
          <div class="min-w-0">
            <div class="font-display font-bold text-sm ${isActive ? 'text-emerald-300' : 'text-amber-200'} truncate">
              ${esc(name)} ${isActive ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-emerald-900 text-[10px] font-mono text-emerald-200">ATIVA</span>' : ''}
            </div>
            <div class="text-[11px] font-mono text-slate-400 truncate">${esc(meta)}</div>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${!isActive ? `<button type="button" onclick="switchSheetSlot('${escJs(slot.id)}'); renderSheetsManagerBody();" class="px-2.5 py-1.5 rounded mmo-btn-gold text-xs font-bold cursor-pointer">Abrir</button>` : ''}
          <button type="button" onclick="duplicateSheetSlot('${escJs(slot.id)}')" class="px-2.5 py-1.5 rounded mmo-btn text-cyan-200 text-xs font-semibold cursor-pointer" title="Duplicar ficha">📋 Duplicar</button>
          ${sheetsStore.sheets.length > 1 ? `<button type="button" onclick="deleteSheetSlot('${escJs(slot.id)}')" class="px-2.5 py-1.5 rounded bg-red-950 border border-red-700 text-red-300 text-xs cursor-pointer" title="Excluir slot">🗑️</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function createNewSheetSlot() {
  addNewSheetSlot(createDefaultPlayerSheet(), true);
  closeSheetsManagerModal();
  if (currentView !== 'SHEET') openCharacterSheetView();
  else renderCharacterSheetView();
  showToast('📜 Novo slot de ficha criado!', 'success');
}

function duplicateSheetSlot(slotId) {
  const src = sheetsStore.sheets.find(s => s.id === slotId);
  if (!src) return;
  const copy = JSON.parse(JSON.stringify(src.data));
  copy.info.name = `${copy.info.name || 'Personagem'} (Cópia)`;
  addNewSheetSlot(copy, true);
  renderSheetsManagerBody();
  if (currentView === 'SHEET') renderCharacterSheetView();
  showToast('📋 Ficha duplicada para novo slot!', 'success');
}

function deleteSheetSlot(slotId) {
  if (sheetsStore.sheets.length <= 1) {
    showToast('⚠️ É necessário manter pelo menos 1 slot de ficha.', 'warning');
    return;
  }
  const target = sheetsStore.sheets.find(s => s.id === slotId);
  const name = target?.data?.info?.name || 'Sem Nome';
  showConfirmModal({
    title: '🗑️ Excluir Slot de Ficha',
    message: `Deseja excluir permanentemente a ficha "${name}"? Esta ação não pode ser desfeita.`,
    confirmText: 'Excluir Ficha',
    onConfirm: () => {
      if (typeof sheetsDeletedIds !== 'undefined') sheetsDeletedIds.add(slotId);
      sheetsStore.sheets = sheetsStore.sheets.filter(s => s.id !== slotId);
      if (sheetsStore.activeId === slotId) {
        sheetsStore.activeId = sheetsStore.sheets[0].id;
        playerSheet = ensureSheetStructure(sheetsStore.sheets[0].data);
      }
      persistSheetsStore();
      renderSheetsManagerBody();
      if (currentView === 'SHEET') renderCharacterSheetView();
      showToast(`🗑️ Ficha "${name}" removida.`, 'info');
    }
  });
}

// =========================================================================
// BUSCA RÁPIDA COM DIGITAÇÃO (AUTO-PULL DO GRIMÓRIO)
// =========================================================================
function handleQuickPullSearch(type, rawInput) {
  const val = (rawInput || '').trim();
  if (!val) return;
  const catalog = getGrimoireCatalog();
  const lower = val.toLowerCase();

  if (type === 'competency') {
    const idx = catalog.competencies.findIndex(c =>
      `${c.name} (${c.attr})`.toLowerCase() === lower || c.name.toLowerCase() === lower
    );
    if (idx !== -1) { pullCompetencyToSheet(idx); return true; }
  } else if (type === 'mastery') {
    const idx = catalog.masteries.findIndex(m => m.name.toLowerCase() === lower);
    if (idx !== -1) { pullMasteryToSheet(idx); return true; }
  } else if (type === 'advantage') {
    const idx = catalog.advantages.findIndex(v =>
      `[${v.category}] ${v.name}`.toLowerCase() === lower || v.name.toLowerCase() === lower
    );
    if (idx !== -1) { pullAdvantageToSheet(idx); return true; }
  } else if (type === 'sourceSkill') {
    const idx = catalog.sourceSkills.findIndex(sk =>
      `[${sk.category}] ${sk.name}`.toLowerCase() === lower || sk.name.toLowerCase() === lower
    );
    if (idx !== -1) { pullSourceSkillToSheet(idx); return true; }
  } else if (type === 'raceSkill') {
    const idx = catalog.allSkills.findIndex(sk =>
      sk.sectionId === 'racas' &&
      (`[${sk.category}] ${sk.name} (Rank ${sk.rank})`.toLowerCase() === lower || sk.name.toLowerCase() === lower)
    );
    if (idx !== -1) { pullGrimoireSkillToList('raceSkills', idx); return true; }
  } else if (type === 'classSkill') {
    const idx = catalog.allSkills.findIndex(sk =>
      (sk.sectionId === 'classes' || sk.sectionId === 'subclasses') &&
      (`[${sk.sourceItemTitle}] ${sk.name}`.toLowerCase() === lower || sk.name.toLowerCase() === lower)
    );
    if (idx !== -1) { pullGrimoireSkillToList('classSkills', idx); return true; }
  }
  return false;
}

// =========================================================================
// INVENTÁRIO E CONTROLES GRANULARES (SEM PERDER FOCO)
// =========================================================================
function updateInventoryMeta(prop, val) {
  ensureSheetStructure(playerSheet);
  playerSheet.inventoryData[prop] = val;
  savePlayerSheet();
}

function addInventoryFreeItem() {
  playerSheet.inventoryData.freeItems.push({ name: '', qty: 1, durability: '', notes: '' });
  savePlayerSheet();
  renderCharacterSheetView();
}

function updateInventoryFreeItem(idx, prop, val) {
  if (playerSheet.inventoryData.freeItems[idx]) {
    playerSheet.inventoryData.freeItems[idx][prop] = val;
    savePlayerSheet();
  }
}

function removeInventoryFreeItem(idx) {
  playerSheet.inventoryData.freeItems.splice(idx, 1);
  savePlayerSheet();
  renderCharacterSheetView();
}

function addInventoryWeightedItem() {
  playerSheet.inventoryData.weightedItems.push({ name: '', qty: 1, weight: 1.0, durability: '', notes: '' });
  savePlayerSheet();
  renderCharacterSheetView();
}

function refreshInventoryWeightUI() {
  const carry = calcCarryCapacityKg(playerSheet);
  const el = document.getElementById('inventory-carry-badge');
  if (el) {
    el.textContent = `Carga itens: ${carry.usedKg} / ${carry.maxKg} kg (${carry.attrKey})`;
    el.className = `px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
      carry.overloaded ? 'bg-rose-950 border-rose-500 text-rose-300' : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
    }`;
  }
  (playerSheet.inventoryData.extraBags || []).forEach((bag, bIdx) => {
    const bEl = document.getElementById(`extra-bag-weight-${bIdx}`);
    if (bEl) {
      const kg = calcExtraBagWeightKg(bag);
      bEl.textContent = bag.maxWeight ? `${kg} / ${bag.maxWeight}` : `${kg} kg`;
    }
  });
}

function updateInventoryWeightedItem(idx, prop, val) {
  if (playerSheet.inventoryData.weightedItems[idx]) {
    playerSheet.inventoryData.weightedItems[idx][prop] = val;
    savePlayerSheet();
    if (prop === 'qty' || prop === 'weight') {
      refreshInventoryWeightUI();
    }
  }
}

function removeInventoryWeightedItem(idx) {
  playerSheet.inventoryData.weightedItems.splice(idx, 1);
  savePlayerSheet();
  renderCharacterSheetView();
}

function addInventoryExtraBag() {
  ensureSheetStructure(playerSheet);
  const count = (playerSheet.inventoryData.extraBags || []).length + 1;
  playerSheet.inventoryData.extraBags.push({
    name: `Mochila / Local #${count}`,
    icon: '🎒',
    maxWeight: '',
    countsCarry: false,
    items: []
  });
  savePlayerSheet();
  renderCharacterSheetView();
  showToast('🎒 Nova mochila / compartimento adicionado!', 'success');
}

function updateInventoryExtraBagMeta(bagIdx, prop, val) {
  const bag = playerSheet.inventoryData.extraBags?.[bagIdx];
  if (!bag) return;
  bag[prop] = val;
  savePlayerSheet();
  if (prop === 'countsCarry' || prop === 'maxWeight') {
    refreshInventoryWeightUI();
  }
}

function removeInventoryExtraBag(bagIdx) {
  const bag = playerSheet.inventoryData.extraBags?.[bagIdx];
  if (!bag) return;
  const doRemove = () => {
    playerSheet.inventoryData.extraBags.splice(bagIdx, 1);
    savePlayerSheet();
    renderCharacterSheetView();
    showToast('🗑️ Compartimento removido.', 'info');
  };
  if (bag.items && bag.items.length > 0) {
    showConfirmModal({
      title: '🗑️ Remover Mochila / Local',
      message: `Deseja remover "${bag.name || 'Mochila'}" e todos os ${bag.items.length} item(ns) dentro dela?`,
      confirmText: 'Remover',
      onConfirm: doRemove
    });
  } else {
    doRemove();
  }
}

function addInventoryExtraBagItem(bagIdx) {
  const bag = playerSheet.inventoryData.extraBags?.[bagIdx];
  if (!bag) return;
  if (!Array.isArray(bag.items)) bag.items = [];
  bag.items.push({ name: '', qty: 1, weight: 0.5, durability: '', notes: '' });
  savePlayerSheet();
  renderCharacterSheetView();
}

function updateInventoryExtraBagItem(bagIdx, itemIdx, prop, val) {
  const item = playerSheet.inventoryData.extraBags?.[bagIdx]?.items?.[itemIdx];
  if (!item) return;
  item[prop] = val;
  savePlayerSheet();
  if (prop === 'qty' || prop === 'weight') {
    refreshInventoryWeightUI();
  }
}

function removeInventoryExtraBagItem(bagIdx, itemIdx) {
  const bag = playerSheet.inventoryData.extraBags?.[bagIdx];
  if (!bag || !Array.isArray(bag.items)) return;
  bag.items.splice(itemIdx, 1);
  savePlayerSheet();
  renderCharacterSheetView();
}

function toggleSheetPortraitMode(mode) {
  playerSheet.portraitMode = mode;
  savePlayerSheet();
  renderCharacterSheetView();
}

// =========================================================================
// PULL DO GRIMÓRIO PARA FICHA
// =========================================================================
function pullRaceToSheet(raceId) {
  if (!raceId) return;
  const catalog = getGrimoireCatalog();
  const race = catalog.races.find(r => r.id === raceId);
  if (!race) return;

  playerSheet.info.race = race.title;
  playerSheet.info.subrace = '';

  // Deslocamento e PP pela regra do livro (base da raça + FOR/AGI; + MEN e Percepção).
  // Morto-Vivo: herda da raça original, que é escolhida depois (fica como está até lá).
  if (!isUndeadRace(race)) {
    const st = computeSecondaryStats(playerSheet, { raceObj: race });
    if (st.speed) playerSheet.vitals.speed = st.speed;
    if (st.pp !== null) playerSheet.vitals.pp = st.pp;
  }

  const inatas = (race.skills || []).filter(sk => (sk.type || '').toLowerCase().includes('inata'));
  inatas.forEach(sk => {
    if (!playerSheet.raceSkills.some(existing => existing.name === sk.name)) {
      playerSheet.raceSkills.push({
        name: sk.name, type: sk.type || 'Habilidade Inata', rank: sk.rank || 'E', icon: sk.icon || '', desc: sk.desc || ''
      });
    }
  });

  const autoAff = getRaceAutomaticAffinities(race, '', null);
  BASE_ELEMENTS_LIST.forEach(el => {
    const info = autoAff[el.id];
    if (info && (info.step !== 0 || info.control !== 0)) {
      playerSheet.elements[el.id].affinity = stepToAffinityLabel(info.step);
      playerSheet.elements[el.id].control = (Number(playerSheet.elements[el.id].control) || 0) + info.control;
      syncElementToCompetency(el.id);
    }
  });

  if (race.mechanicalData?.hasATP) {
    if (!playerSheet.vitals.extraBars.some(b => b.name.toUpperCase() === 'ATP')) {
      const atpMax = 6 + (Number(playerSheet.info.level) || 1) + Math.floor((Number(playerSheet.vitals.mpMax) || 0) / 10);
      playerSheet.vitals.extraBars.push({ name: 'ATP', cur: atpMax, max: atpMax, color: 'emerald' });
    }
  }

  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`🧬 Raça "${race.title}" puxada para a ficha com suas habilidades inatas!`, 'success');
}

function pullSubraceToSheet(raceTitle, subraceIndex) {
  if (subraceIndex === '' || subraceIndex === null) return;
  const catalog = getGrimoireCatalog();
  const race = catalog.races.find(r => r.title === raceTitle);
  if (!race || !race.subraces || !race.subraces[Number(subraceIndex)]) return;
  const sr = race.subraces[Number(subraceIndex)];
  playerSheet.info.subrace = sr.name.replace(/^Sub-Raça \d+:\s*/i, '');

  const srSkills = getNormalizedSubraceSkills(sr);
  srSkills.forEach(sk => {
    if (!playerSheet.raceSkills.some(existing => existing.name === sk.name)) {
      playerSheet.raceSkills.push({
        name: sk.name, type: sk.type || 'Sub-Raça', rank: sk.rank || 'E', icon: sk.icon || '', desc: sk.desc || ''
      });
    }
  });

  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`⚜️ Sub-raça "${playerSheet.info.subrace}" aplicada!`, 'success');
}

function pullClassToSheet(classId) {
  if (!classId) return;
  const catalog = getGrimoireCatalog();
  const cls = catalog.classes.find(c => c.id === classId);
  if (!cls) return;

  playerSheet.info.mainClass = cls.title;
  registerMainClassOnSheet(playerSheet, cls);
  // DEF/ESQ = base da classe + bônus da raça + mod VIT/AGI (,5 fica; negativo tira)
  const st = computeSheetBaseSecondary(playerSheet, cls);
  playerSheet.vitals.def = st.def;
  playerSheet.vitals.esq = st.esq;

  const inatas = (cls.skills || []).filter(sk => (sk.type || '').toLowerCase().includes('inata'));
  inatas.forEach(sk => {
    if (!playerSheet.classSkills.some(existing => existing.name === sk.name)) {
      playerSheet.classSkills.push({
        name: sk.name, type: sk.type || 'Inata de Classe', rank: sk.rank || 'E', icon: sk.icon || '', desc: sk.desc || ''
      });
    }
  });

  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`⚔️ Classe "${cls.title}" aplicada na ficha!`, 'success');
}

function pullCompetencyToSheet(compIdx) {
  if (compIdx === '' || compIdx === null) return;
  const catalog = getGrimoireCatalog();
  const comp = catalog.competencies[Number(compIdx)];
  if (!comp) return;

  const existing = playerSheet.competencies.find(c => c.name.toLowerCase() === comp.name.toLowerCase());
  if (existing) {
    if (existing.level < 4) existing.level += 1;
    showToast(`🎯 Competência "${comp.name}" elevada para +${existing.level}!`, 'success');
  } else {
    playerSheet.competencies.push({ name: comp.name, attr: comp.attr, level: 1 });
    showToast(`🎯 Competência "${comp.name}" (${comp.attr}) adicionada!`, 'success');
  }
  savePlayerSheet();
  renderCharacterSheetView();
}

function pullMasteryToSheet(mastIdx) {
  if (mastIdx === '' || mastIdx === null) return;
  const catalog = getGrimoireCatalog();
  const m = catalog.masteries[Number(mastIdx)];
  if (!m) return;

  const existing = playerSheet.masteries.find(x => x.name.toLowerCase() === m.name.toLowerCase());
  if (existing) {
    if (existing.level < 4) existing.level += 1;
    showToast(`⚒️ Maestria "${m.name}" elevada para nível ${existing.level}!`, 'success');
  } else {
    playerSheet.masteries.push({ name: m.name, category: m.category || 'Arma', level: 1, exp: 75 });
    showToast(`⚒️ Maestria "${m.name}" adicionada!`, 'success');
  }
  savePlayerSheet();
  renderCharacterSheetView();
}

function pullAdvantageToSheet(advIdx) {
  if (advIdx === '' || advIdx === null) return;
  const catalog = getGrimoireCatalog();
  const adv = catalog.advantages[Number(advIdx)];
  if (!adv) return;

  if (playerSheet.advantages.some(a => a.name.toLowerCase() === adv.name.toLowerCase())) {
    showToast(`⚠️ Você já possui a vantagem "${adv.name}" na ficha.`, 'warning');
    return;
  }
  playerSheet.advantages.push({ name: adv.name, category: adv.category, desc: adv.desc });
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`🌟 Vantagem "${adv.name}" adicionada à ficha!`, 'success');
}

function pullSourceSkillToSheet(srcIdx) {
  if (srcIdx === '' || srcIdx === null) return;
  const catalog = getGrimoireCatalog();
  const sk = catalog.sourceSkills[Number(srcIdx)];
  if (!sk) return;

  if (playerSheet.sourceSkills.some(s => s.name.toLowerCase() === sk.name.toLowerCase())) {
    showToast(`⚠️ A Habilidade Fonte "${sk.name}" já está na ficha.`, 'warning');
    return;
  }
  playerSheet.sourceSkills.push({
    name: sk.name, category: sk.category || 'Fonte', icon: sk.icon || '', desc: sk.desc || ''
  });
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`✨ Habilidade Fonte "${sk.name}" puxada!`, 'success');
}

function pullGrimoireSkillToList(targetListKey, skillIdx) {
  if (skillIdx === '' || skillIdx === null) return;
  const catalog = getGrimoireCatalog();
  const sk = catalog.allSkills[Number(skillIdx)];
  if (!sk) return;

  playerSheet[targetListKey].push({
    name: sk.rawName || sk.name,
    type: sk.type || 'Habilidade',
    rank: sk.rank || 'E',
    icon: sk.icon || '',
    desc: sk.desc || ''
  });
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`✦ Habilidade "${sk.rawName || sk.name}" adicionada!`, 'success');
}

// =========================================================================
// ATUALIZAÇÕES GRANULARES DE DOM (SEM PERDA DE FOCO) + VITAIS & DESCANSOS
// =========================================================================
function refreshVitalBarsDOM() {
  const s = playerSheet;
  const hpLbl = document.getElementById('vital-label-hp');
  const hpBar = document.getElementById('vital-bar-hp');
  if (hpLbl) hpLbl.textContent = `${s.vitals.hpCur}/${s.vitals.hpMax}`;
  if (hpBar) hpBar.style.width = `${calcPct(s.vitals.hpCur, s.vitals.hpMax)}%`;

  const mpLbl = document.getElementById('vital-label-mp');
  const mpBar = document.getElementById('vital-bar-mp');
  if (mpLbl) mpLbl.textContent = `${s.vitals.mpCur}/${s.vitals.mpMax}`;
  if (mpBar) mpBar.style.width = `${calcPct(s.vitals.mpCur, s.vitals.mpMax)}%`;

  const paLbl = document.getElementById('vital-label-pa');
  const paBar = document.getElementById('vital-bar-pa');
  if (paLbl) paLbl.textContent = `${s.vitals.paCur}/${s.vitals.paMax}`;
  if (paBar) paBar.style.width = `${calcPct(s.vitals.paCur, s.vitals.paMax)}%`;

  (s.vitals.extraBars || []).forEach((bar, idx) => {
    const ebBar = document.getElementById(`vital-bar-extra-${idx}`);
    if (ebBar) ebBar.style.width = `${calcPct(bar.cur, bar.max)}%`;
  });
}

function adjustSheetVital(kind, delta) {
  if (kind === 'hp') {
    const hpBefore = Number(playerSheet.vitals.hpCur) || 0;
    playerSheet.vitals.hpCur = Math.max(0, Math.min(Number(playerSheet.vitals.hpMax) || 999, hpBefore + delta));
    const deathMsg = bwDeathAfterHpChange(playerSheet, hpBefore, delta);
    if (deathMsg) showToast(deathMsg, delta < 0 ? 'warning' : 'success');
    const inp = document.getElementById('input-hpCur');
    if (inp) inp.value = playerSheet.vitals.hpCur;
  } else if (kind === 'mp') {
    playerSheet.vitals.mpCur = Math.max(0, Math.min(Number(playerSheet.vitals.mpMax) || 999, (Number(playerSheet.vitals.mpCur) || 0) + delta));
    const inp = document.getElementById('input-mpCur');
    if (inp) inp.value = playerSheet.vitals.mpCur;
  } else if (kind === 'pa') {
    playerSheet.vitals.paCur = Math.max(0, Math.min(Number(playerSheet.vitals.paMax) || 20, (Number(playerSheet.vitals.paCur) || 0) + delta));
    const inp = document.getElementById('input-paCur');
    if (inp) inp.value = playerSheet.vitals.paCur;
  }
  savePlayerSheet();
  refreshVitalBarsDOM();
}

function resetSheetPAInit() {
  playerSheet.vitals.paCur = Number(playerSheet.vitals.paInit) || 6;
  const inp = document.getElementById('input-paCur');
  if (inp) inp.value = playerSheet.vitals.paCur;
  savePlayerSheet();
  refreshVitalBarsDOM();
  showToast(`⚡ PA retornado ao Inicial (${playerSheet.vitals.paCur})!`, 'info');
}

function adjustSheetEnergyMood(prop, delta) {
  const cur = Number(playerSheet.vitals[prop] ?? 3);
  playerSheet.vitals[prop] = cur + delta;
  savePlayerSheet();
  renderCharacterSheetView();
}

function adjustSheetExtraBar(idx, delta) {
  const bar = playerSheet.vitals.extraBars?.[idx];
  if (!bar) return;
  bar.cur = Math.max(0, Math.min(Number(bar.max) || 999, (Number(bar.cur) || 0) + delta));
  const inp = document.getElementById(`input-extraCur-${idx}`);
  if (inp) inp.value = bar.cur;
  savePlayerSheet();
  refreshVitalBarsDOM();
}

function applyShortRest(pct) {
  const v = playerSheet.vitals;
  const hpGain = Math.max(1, Math.round((Number(v.hpMax) || 0) * pct));
  const mpGain = Math.max(1, Math.round((Number(v.mpMax) || 0) * pct));
  v.hpCur = Math.min(Number(v.hpMax) || 0, (Number(v.hpCur) || 0) + hpGain);
  v.mpCur = Math.min(Number(v.mpMax) || 0, (Number(v.mpCur) || 0) + mpGain);
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`⛺ Descanso Curto (${Math.round(pct * 100)}%): +${hpGain} HP e +${mpGain} MP recuperados!`, 'success');
}

// =========================================================================
// 7.4 MUDANÇA DE SKILLS POR DESCANSO LONGO (só MAGIAS; Técnicas de Luta não têm reserva)
// Cada slot de Magia ganha um "duplicado": uma skill reserva do MESMO Rank, guardada
// na cabeça e inutilizável. No Descanso Longo o jogador pode trocar a skill do
// slot pela reserva daquele slot (só por ela). Máx. 2 trocas de Magia por nível.
// Raças que não fazem Descanso Longo não usam esta função.
// =========================================================================
const SLOT_SWAP_FIELDS = ['name', 'desc', 'costPA', 'costMP', 'element', 'sources', 'icon', 'roll', 'uid'];
const SLOT_SWAP_SPELL_LIMIT = 2;

function sheetCannotLongRest(s = playerSheet) {
  if (s.noLongRest === true) return true;
  if (s.noLongRest === false) return false;
  const catalog = getGrimoireCatalog();
  const race = catalog.races.find(r => r.title === s.info.race) || catalog.races.find(r => s.info.race && String(s.info.race).startsWith(r.title));
  if (!race) return false;
  const texts = [race.stats, race.summary, race.desc, ...(race.skills || []).map(k => k.desc), ...(race.subraces || []).filter(sr => String(s.info.race).includes(sr.name)).flatMap(sr => [sr.desc, ...(sr.skills || []).map(k => k.desc)])].join(' ');
  return /n[ãa]o (pode|podem|consegue|conseguem|realiza|realizam|faz|fazem)[^.]{0,30}descansos? longos?|n[ãa]o (dorme|dormem|precisam? dormir)/i.test(texts);
}

function slotSwapsUsed(s = playerSheet) {
  const lv = String(Number(s.info.level) || 1);
  const all = (s.progression && s.progression.skillSwaps) || {};
  return all[lv] || { tech: 0, spell: 0 };
}

function updateSlotReserve(listKey, i, prop, value) {
  const slot = playerSheet[listKey]?.[i];
  if (!slot) return;
  if (!slot.reserve || typeof slot.reserve !== 'object') slot.reserve = { name: '', desc: '', costPA: '', costMP: '', element: '' };
  slot.reserve[prop] = value;
  slot.reserve.rank = slot.rank || 'E'; // a reserva respeita o Rank do slot
  savePlayerSheet();
}

function clearSlotReserve(listKey, i) {
  const slot = playerSheet[listKey]?.[i];
  if (!slot) return;
  delete slot.reserve;
  savePlayerSheet();
  renderCharacterSheetView();
}

function renderSlotReserveHTML(listKey, i, slot) {
  const r = slot.reserve || {};
  const has = String(r.name || '').trim();
  const isSpell = listKey === 'spells';
  const blocked = sheetCannotLongRest();
  return `
    <details class="bw-reserve ${has ? 'has-reserve' : ''}" ${has ? 'open' : ''}>
      <summary>🧠 Skill reserva do slot <span>(troca no Descanso Longo • Rank ${esc(slot.rank || 'E')})</span>${has ? ` <strong>${esc(r.name)}</strong>` : ''}</summary>
      ${blocked ? '<p class="bw-reserve-warn">⚠️ A raça deste personagem não faz Descanso Longo: não pode usar a troca de skills.</p>' : ''}
      <div class="flex items-center gap-2">
        <input type="text" value="${esc(r.name || '')}" onchange="updateSlotReserve('${listKey}', ${i}, 'name', this.value); renderCharacterSheetView();" placeholder="Nome da skill guardada (mesmo Rank ${esc(slot.rank || 'E')})" class="sheet-input flex-1 min-w-0 font-semibold" />
        ${has ? `<button type="button" onclick="clearSlotReserve('${listKey}', ${i})" class="px-2 py-1 rounded bg-red-950 border border-red-700 text-red-300 text-[11px] cursor-pointer no-print" title="Apagar a reserva">✕</button>` : ''}
      </div>
      <div class="grid ${isSpell ? 'grid-cols-3' : 'grid-cols-2'} gap-2 font-mono text-[11px]">
        ${isSpell ? `<label><span class="block text-[9px] text-slate-400">Elemento</span><input type="text" value="${esc(r.element || '')}" oninput="updateSlotReserve('${listKey}', ${i}, 'element', this.value)" class="sheet-input w-full text-emerald-300" /></label>` : ''}
        <label><span class="block text-[9px] text-slate-400">Custo PA</span><input type="text" value="${esc(r.costPA || '')}" oninput="updateSlotReserve('${listKey}', ${i}, 'costPA', this.value)" class="sheet-input w-full text-amber-300" /></label>
        <label><span class="block text-[9px] text-slate-400">Custo MP</span><input type="text" value="${esc(r.costMP || '')}" oninput="updateSlotReserve('${listKey}', ${i}, 'costMP', this.value)" class="sheet-input w-full text-cyan-300" /></label>
      </div>
      ${renderExpandableSheetTextarea(r.desc || '', `updateSlotReserve('${listKey}', ${i}, 'desc', this.value)`, 'Efeito da skill reserva (fica inutilizável até a troca)...', 2, 'text-xs')}
    </details>`;
}

// Depois do Descanso Longo: escolhe quais slots trocam pela reserva
function openSkillSwapModal() {
  const s = playerSheet;
  const rows = [];
  // Só Magias têm skill reserva (Técnicas de Luta não trocam no Descanso Longo)
  ['spells'].forEach(listKey => (s[listKey] || []).forEach((slot, i) => {
    if (slot && slot.reserve && String(slot.reserve.name || '').trim()) rows.push({ listKey, i, slot });
  }));
  if (!rows.length || sheetCannotLongRest(s)) return;
  const used = slotSwapsUsed(s);
  const left = Math.max(0, SLOT_SWAP_SPELL_LIMIT - (used.spell || 0));
  let modal = document.getElementById('skill-swap-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'skill-swap-modal';
    modal.setAttribute('data-runtime-ui', '1');
    modal.className = 'bw-lu-overlay';
    document.body.appendChild(modal);
  }
  modal.classList.remove('hidden');
  modal.innerHTML = `
    <div class="bw-lu-window mmo-window-gold" style="max-width:560px">
      <div class="px-4 py-2.5 mmo-titlebar-gold flex items-center justify-between">
        <h3 class="font-display font-bold text-sm text-amber-300">🧠 Trocar skills pela reserva (Descanso Longo)</h3>
        <button type="button" onclick="closeSkillSwapModal()" class="w-7 h-7 rounded mmo-btn text-slate-200 text-xs cursor-pointer">✕</button>
      </div>
      <div class="bw-lu-body">
        <p class="text-[11px] text-slate-300 mb-2">Marque os slots que vão trocar. A skill atual vira a reserva daquele slot (dá para destrocar em outro Descanso Longo). Magias: <strong class="text-cyan-300">${left} de ${SLOT_SWAP_SPELL_LIMIT}</strong> trocas restantes neste nível.</p>
        ${rows.map(({ listKey, i, slot }) => `
          <label class="bw-swap-row">
            <input type="checkbox" data-swap="${listKey}:${i}" data-kind="${listKey === 'spells' ? 'spell' : 'tech'}" onchange="enforceSkillSwapLimit()" />
            <span class="bw-swap-kind">🔮 #${i + 1} • Rank ${esc(slot.rank || 'E')}</span>
            <span class="bw-swap-names"><b>${esc(slot.name || '(vazio)')}</b> ⇄ <b class="text-amber-200">${esc(slot.reserve.name)}</b></span>
          </label>`).join('')}
      </div>
      <div class="bw-lu-foot">
        <button type="button" onclick="closeSkillSwapModal()" class="px-3 py-1.5 rounded mmo-btn text-slate-200 text-xs cursor-pointer">Não trocar nada</button>
        <button type="button" onclick="confirmSkillSwaps()" class="px-4 py-1.5 rounded mmo-btn-gold font-bold text-xs cursor-pointer">✅ Trocar marcadas</button>
      </div>
    </div>`;
  enforceSkillSwapLimit();
}

function enforceSkillSwapLimit() {
  const left = Math.max(0, SLOT_SWAP_SPELL_LIMIT - (slotSwapsUsed().spell || 0));
  const boxes = [...document.querySelectorAll('#skill-swap-modal input[data-kind="spell"]')];
  const checked = boxes.filter(b => b.checked).length;
  boxes.forEach(b => { b.disabled = !b.checked && checked >= left; });
}

function closeSkillSwapModal() {
  const m = document.getElementById('skill-swap-modal');
  if (m) m.classList.add('hidden');
}

function confirmSkillSwaps() {
  const s = playerSheet;
  ensureSheetProgression(s);
  const picks = [...document.querySelectorAll('#skill-swap-modal input[data-swap]:checked')].map(b => b.dataset.swap.split(':'));
  const lv = String(Number(s.info.level) || 1);
  if (!s.progression.skillSwaps) s.progression.skillSwaps = {};
  const used = s.progression.skillSwaps[lv] || (s.progression.skillSwaps[lv] = { tech: 0, spell: 0 });
  const names = [];
  picks.forEach(([listKey, idx]) => {
    const slot = s[listKey]?.[Number(idx)];
    if (!slot || !slot.reserve) return;
    const kind = listKey === 'spells' ? 'spell' : 'tech';
    if (kind === 'spell' && used.spell >= SLOT_SWAP_SPELL_LIMIT) return;
    const cur = {};
    SLOT_SWAP_FIELDS.forEach(f => { cur[f] = slot[f]; });
    SLOT_SWAP_FIELDS.forEach(f => {
      if (slot.reserve[f] === undefined) delete slot[f];
      else slot[f] = slot.reserve[f];
    });
    slot.reserve = { ...cur, rank: slot.rank };
    used[kind] = (used[kind] || 0) + 1;
    names.push(`${cur.name || '(vazio)'} → ${slot.name}`);
  });
  closeSkillSwapModal();
  savePlayerSheet();
  renderCharacterSheetView();
  if (names.length) showToast(`🧠 Skills trocadas: ${names.join(' • ')}`, 'success');
}

function applyLongRest() {
  const v = playerSheet.vitals;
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
  savePlayerSheet();
  renderCharacterSheetView();
  showToast('🏕️ Descanso Longo (7h+): HP, MP, Energia, Humor, barras extras e Porta da Morte restaurados!', 'success');
  openSkillSwapModal(); // 7.4: se houver skills reserva, oferece a troca
}

function updateSheetField(path, value) {
  const parts = path.split('.');
  let obj = playerSheet;
  for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
  obj[parts[parts.length - 1]] = value;
  savePlayerSheet();

  if (path === 'info.level') {
    const lvlBadge = document.getElementById('sheet-header-level-label');
    if (lvlBadge) lvlBadge.textContent = `NÍVEL ${value} / 20`;
  } else if (path === 'info.name') {
    const activeOpt = document.querySelector(`#sheet-slot-selector option[value="${sheetsStore.activeId}"]`);
    if (activeOpt) activeOpt.textContent = `${value || 'Sem Nome'} (Nv ${playerSheet.info.level || 1})`;
  } else if (path.startsWith('vitals.hp') || path.startsWith('vitals.mp') || path.startsWith('vitals.pa')) {
    refreshVitalBarsDOM();
  }
}

function updateSheetAttr(attrKey, value) {
  playerSheet.attributes[attrKey] = value;
  savePlayerSheet();

  const mod = calcBitsWorldModifier(value);
  const modEl = document.getElementById(`attr-mod-${attrKey}`);
  if (modEl) {
    modEl.textContent = `MOD ${formatMod(mod)}`;
    const modColor = mod > 0 ? 'text-emerald-400' : mod < 0 ? 'text-rose-400' : 'text-slate-300';
    modEl.className = `font-mono text-xs font-bold ${modColor} bg-grimoire-900 rounded py-0.5 border border-slate-800`;
  }

  if (attrKey === 'DES') {
    const desEl = document.getElementById('slots-des-summary');
    if (desEl) {
      const desExtras = calcRecommendedSlots(value);
      desEl.textContent = `Bônus por Destreza (${value}): ${desExtras.length > 0 ? desExtras.map(r => `+1 Rank ${r}`).join(', ') : 'Nenhum extra (DES < 10)'}`;
    }
  }
  if (attrKey === 'CON') {
    const conEl = document.getElementById('slots-con-summary');
    if (conEl) {
      const conExtras = calcRecommendedSlots(value);
      conEl.textContent = `Bônus por Conhecimento (${value}): ${conExtras.length > 0 ? conExtras.map(r => `+1 Rank ${r}`).join(', ') : 'Nenhum extra (CON < 10)'}`;
    }
  }
  if (attrKey === 'FOR') {
    refreshInventoryWeightUI();
  }
}

function syncElementToCompetency(elId) {
  const elMeta = BASE_ELEMENTS_LIST.find(e => e.id === elId);
  if (!elMeta || !playerSheet.elements[elId]) return;
  const shortName = elMeta.name.split(' ')[0];
  const targetCompName = `Controle Elemental (${shortName})`;
  const newControlVal = Number(playerSheet.elements[elId].control) || 0;

  const compIdx = playerSheet.competencies.findIndex(c => (c.name || '').toLowerCase() === targetCompName.toLowerCase());
  if (compIdx !== -1) {
    playerSheet.competencies[compIdx].level = newControlVal;
  } else if (newControlVal !== 0) {
    playerSheet.competencies.push({ name: targetCompName, attr: 'INT', level: newControlVal });
  }
}

function updateSheetCompetency(index, prop, value) {
  if (!playerSheet.competencies || !playerSheet.competencies[index]) return;
  const oldComp = playerSheet.competencies[index];
  const oldVal = Number(oldComp.level) || 0;
  oldComp[prop] = value;

  if (prop === 'level') {
    const newVal = Number(value) || 0;
    const delta = newVal - oldVal;
    const compNameLower = (oldComp.name || '').toLowerCase();
    if (compNameLower.startsWith('controle elemental')) {
      const matchedEl = findBaseElementInText(compNameLower);
      if (matchedEl && playerSheet.elements[matchedEl.id]) {
        playerSheet.elements[matchedEl.id].control = (Number(playerSheet.elements[matchedEl.id].control) || 0) + delta;
        const elInp = document.getElementById(`elem-ctrl-${matchedEl.id}`);
        if (elInp) elInp.value = playerSheet.elements[matchedEl.id].control;
      }
    }
  }
  savePlayerSheet();
}

// ---------------- Controle Elemental em cristais (−2 … +4) ----------------
// Centro branco = 0; para a direita amarela até o dourado (+4); para a esquerda vira rubi (−2).
const CTRL_CRYSTAL_MIN = -2;
const CTRL_CRYSTAL_MAX = 4;
const CTRL_CRYSTAL_COLORS = { '-2': '#9b111e', '-1': '#e0294a', '0': '#f8fafc', '1': '#fef3c7', '2': '#fde68a', '3': '#facc15', '4': '#d4a017' };

// onPick: nome de função global que recebe o novo valor como último argumento; args: argumentos antes dele
function renderControlCrystals(value, onPick, args = []) {
  const v = Number(value) || 0;
  const shown = Math.max(CTRL_CRYSTAL_MIN, Math.min(CTRL_CRYSTAL_MAX, Math.round(v)));
  const argStr = args.map(a => typeof a === 'number' ? a : `'${escJs(String(a))}'`).join(', ');
  const cells = [];
  for (let n = CTRL_CRYSTAL_MIN; n <= CTRL_CRYSTAL_MAX; n++) {
    const lit = n === 0 || (shown > 0 && n > 0 && n <= shown) || (shown < 0 && n < 0 && n >= shown);
    const col = CTRL_CRYSTAL_COLORS[String(n)];
    // Clicar no cristal da ponta atual "recolhe" um passo em direção ao 0
    const target = n === shown && n !== 0 ? n - Math.sign(n) : n;
    cells.push(`<button type="button" class="bw-crystal ${lit ? 'is-lit' : ''} ${n === 0 ? 'is-zero' : ''} ${n === CTRL_CRYSTAL_MAX && lit ? 'is-max' : ''}"
      style="--c:${col}" title="${n > 0 ? '+' : ''}${n}" aria-label="Controle ${n > 0 ? '+' : ''}${n}"
      onclick="${onPick}(${argStr}${argStr ? ', ' : ''}${target})"></button>`);
  }
  const outside = v !== shown ? ` <em class="bw-crystal-out" title="Valor fora da escala de cristais">(${v > 0 ? '+' : ''}${v})</em>` : '';
  return `<span class="bw-crystals" role="group" aria-label="Controle Elemental">${cells.join('')}<b class="bw-crystal-val" style="color:${CTRL_CRYSTAL_COLORS[String(shown)]}">${shown > 0 ? '+' : ''}${shown}</b>${outside}</span>`;
}

function setElementControlCrystal(elId, value) {
  updateSheetElement(elId, 'control', Number(value) || 0);
  renderCharacterSheetView();
}

function setSuperiorControlCrystal(i, value) {
  updateSheetListItem('superiorElements', i, 'control', Number(value) || 0);
  renderCharacterSheetView();
}

// Ícone (emoji ou imagem enviada) dos Elementos Superiores do jogador
function pickSuperiorElementIcon(i) {
  pickAndFrameIcon((icon) => {
    updateSheetListItem('superiorElements', i, 'icon', icon);
    renderCharacterSheetView();
    showToast('🖼️ Ícone do elemento superior atualizado!', 'success');
  });
}

function clearSuperiorElementIcon(i) {
  updateSheetListItem('superiorElements', i, 'icon', '💠');
  renderCharacterSheetView();
}

function updateSheetElement(elId, prop, value) {
  if (!playerSheet.elements[elId]) playerSheet.elements[elId] = { control: 0, affinity: 'Neutro' };
  playerSheet.elements[elId][prop] = value;
  if (prop === 'control') {
    syncElementToCompetency(elId);
    savePlayerSheet();
    // Atualiza inputs de competências Controle Elemental existentes sem re-renderizar tudo, se já existir
    const elMeta = BASE_ELEMENTS_LIST.find(e => e.id === elId);
    const shortName = elMeta ? elMeta.name.split(' ')[0] : '';
    const compIdx = playerSheet.competencies.findIndex(c => (c.name || '').toLowerCase() === `controle elemental (${shortName})`.toLowerCase());
    const compLvlInp = document.getElementById(`comp-lvl-${compIdx}`);
    if (compLvlInp) {
      compLvlInp.value = Number(value) || 0;
    } else {
      renderCharacterSheetView();
    }
    return;
  }
  savePlayerSheet();
}

// Pontos de Maestria livres: nascem da EXP de personagem e o jogador aloca nas maestrias
function setMasteryPool(val) {
  ensureSheetProgression(playerSheet);
  playerSheet.progression.masteryPoints = Math.max(0, Math.floor(Number(val) || 0));
  savePlayerSheet();
  renderCharacterSheetView();
}

function adjustMasteryPool(delta) {
  ensureSheetProgression(playerSheet);
  setMasteryPool((Number(playerSheet.progression.masteryPoints) || 0) + delta);
}

function allocateMasteryPoints(idx, amount) {
  ensureSheetProgression(playerSheet);
  const m = playerSheet.masteries[idx];
  if (!m) return;
  const pool = Number(playerSheet.progression.masteryPoints) || 0;
  const n = Math.min(pool, Math.max(0, Math.floor(Number(amount) || 0)));
  if (n <= 0) { showToast('Nenhum ponto de maestria livre para alocar.', 'warning'); return; }
  m.exp = (Number(m.exp) || 0) + n;
  playerSheet.progression.masteryPoints = pool - n;
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`⚒️ +${n} EXP em "${m.name || 'Maestria'}" (restam ${pool - n} pontos livres).`, 'success');
}

// Maestria de arma? (categoria da ficha ou, se faltar, a do grimório)
function isWeaponMastery(m) {
  if (!m) return false;
  if (m.category) return /arma/i.test(m.category);
  const cat = getGrimoireCatalog().masteries.find(x => (x.name || '').toLowerCase() === String(m.name || '').toLowerCase());
  return !!cat && /arma/i.test(cat.category || '');
}

// Level up automático (só maestrias de arma): sobe +1 e o Máx. passa a ser o do novo nível.
// A EXP é acumulada: continua de onde parou (ex.: 350/700 ao chegar no Amador).
function levelUpWeaponMastery(idx) {
  const m = playerSheet.masteries?.[idx];
  if (!m || !isWeaponMastery(m)) return;
  const from = Number(m.level) || 0;
  if (!raiseMasteryLevels(m)) {
    showToast('Esta maestria ainda não tem EXP para subir de nível.', 'warning');
    return;
  }
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`⚔️ ${m.name || 'Maestria'}: Nv ${from} → ${m.level} (bônus ${formatMod(getMasteryBonusFromLevel(m.level))})`, 'success');
}

function updateSheetMasteryField(idx, prop, value) {
  if (!playerSheet.masteries || !playerSheet.masteries[idx]) return;
  playerSheet.masteries[idx][prop] = value;
  const m = playerSheet.masteries[idx];
  // Nível trocado à mão: o Máx. vira o do nível novo e a EXP vai ao mínimo dele (EXP acumulada)
  if (prop === 'level') {
    m.maxExp = MASTERY_DEFAULT_MAX_EXP[Number(m.level)] || 350;
    normalizeMasteryExp(m);
    savePlayerSheet();
    renderCharacterSheetView();
    return;
  }
  savePlayerSheet();

  const defaultMaxByLvl = { 0: 75, 1: 350, 2: 700, 3: 2100, 4: 2100 };
  const maxVal = m.maxExp !== undefined ? m.maxExp : (defaultMaxByLvl[Number(m.level)] || 350);
  const canLevelUp = Number(m.exp) >= Number(maxVal) && Number(maxVal) > 0 && Number(m.level) < 4;

  const card = document.getElementById(`mastery-card-${idx}`);
  const ready = document.getElementById(`mastery-ready-${idx}`);
  if (card) {
    card.className = `p-2 rounded bg-grimoire-950 border ${canLevelUp ? 'border-emerald-400' : 'border-slate-800'} space-y-1.5`;
  }
  if (ready) {
    ready.classList.toggle('hidden', !canLevelUp);
  }
}

function addSheetListItem(listKey, defaultObj) {
  playerSheet[listKey].push(defaultObj);
  savePlayerSheet();
  renderCharacterSheetView();
}

function removeSheetListItem(listKey, index) {
  playerSheet[listKey].splice(index, 1);
  savePlayerSheet();
  renderCharacterSheetView();
}

// Ordem padrão das competências: maior valor primeiro; empate → alfabética.
function sortCompetenciesByValue(list) {
  if (!Array.isArray(list)) return list;
  return list.sort((a, b) => (Number(b.level) || 0) - (Number(a.level) || 0)
    || String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR', { sensitivity: 'base' }));
}

// Listas que o jogador pode reordenar livremente (Técnicas/Magias ficam de fora: a ordem dos slots importa).
const SHEET_AFFINITY_OPTIONS = ['Fraqueza', 'Neutro', 'Meia-Resistência', 'Resistência (Re)', 'Resistência Superior (Rs)', 'Nulificação (Nl)', 'Absorção (Ab)'];
const SHEET_REORDERABLE_LISTS = ['competencies', 'masteries', 'advantages', 'sourceSkills', 'raceSkills', 'classSkills', 'superiorElements', 'basicAttacks'];

// Painel "Ataques Básicos": ataques do corpo (editáveis aqui) + armas equipadas do inventário.
// Os campos gravam o mesmo perfil de rolagem que o simulador usa (obj.roll).
function renderBasicAttacksPanelHTML(s) {
  const sources = getSimSources(s).filter(x => x.group === 'weapons');
  const body = sources.filter(x => x.listKey === 'basicAttacks');
  const gear = sources.filter(x => x.listKey !== 'basicAttacks');
  const attrSel = (u, field, cur) => `
    <select onchange="setRollSingleAttr('${u}', '${field}', this.value)" class="sheet-input text-[11px]">
      <option value="">—</option>
      ${SIM_ATTRS.map(k => `<option value="${k}" ${cur.length === 1 && cur[0] === k ? 'selected' : ''}>${k} ${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))}</option>`).join('')}
      ${cur.length > 1 ? `<option value="" selected disabled>${cur.join('+')}</option>` : ''}
    </select>`;
  const row = (src, i, len) => {
    const pr = getRollProfile(src);
    const u = src.uid;
    const isBody = src.listKey === 'basicAttacks';
    const hitMod = pr.hitAttrs.reduce((t, k) => t + calcBitsWorldModifier(s.attributes[k] ?? 5), 0)
      + (pr.hitMastery ? getMasteryBonusFromLevel((s.masteries || []).find(m => m.name === pr.hitMastery)?.level) : 0)
      + (Number(pr.hitBonus) || 0);
    const dmgMod = pr.dmgAttrs.reduce((t, k) => t + calcBitsWorldModifier(s.attributes[k] ?? 5), 0) + (Number(pr.dmgBonus) || 0);
    return `
      <div class="bw-basic-atk">
        <div class="bw-basic-atk-name">
          ${isBody
            ? `<input type="text" value="${esc(src.obj.name)}" onchange="setBasicAttackName('${u}', this.value)" class="sheet-input w-full font-semibold text-rose-200" />`
            : `<span class="font-semibold text-amber-200">${esc(src.obj.name)}</span><small>${src.listKey === 'inv:weightedItems' ? 'equipada' : 'item equipado'}</small>`}
        </div>
        <label><span>Dano</span><input type="text" value="${esc(pr.dmgDice)}" onchange="setRollField('${u}', 'dmgDice', this.value)" placeholder="1d8" class="sheet-input w-16 text-center font-mono font-bold text-rose-200" /></label>
        <div class="bw-basic-atk-step no-print">
          <button type="button" onclick="stepRollDice('${u}', 1)" title="Sobe 1 passo de dado (1d2→1d4→…→1d12→2d8)">▲</button>
          <button type="button" onclick="stepRollDice('${u}', -1)" title="Desce 1 passo de dado">▼</button>
        </div>
        <label><span>+ Atrib.</span>${attrSel(u, 'dmgAttrs', pr.dmgAttrs)}</label>
        <label><span>Acerto</span>${attrSel(u, 'hitAttrs', pr.hitAttrs)}</label>
        <label class="grow"><span>Maestria</span>
          <select onchange="setRollField('${u}', 'hitMastery', this.value)" class="sheet-input w-full text-[11px]">
            <option value="">Nenhuma</option>
            ${(s.masteries || []).map(m => `<option value="${esc(m.name)}" ${pr.hitMastery === m.name ? 'selected' : ''}>${esc(m.name)} (${formatMod(getMasteryBonusFromLevel(m.level))})</option>`).join('')}
          </select>
        </label>
        <label><span>Elemento</span><select onchange="setRollField('${u}', 'element', this.value)" class="sheet-input text-[11px] w-28">${simElementOptions(pr.element)}</select></label>
        <div class="bw-basic-atk-sum" title="3d6 ${formatMod(hitMod)} para acertar • dano ${esc(pr.dmgDice || '0')} ${formatMod(dmgMod)}">🎯 ${formatMod(hitMod)} · 💥 ${esc(pr.dmgDice || '0')}${dmgMod ? formatMod(dmgMod) : ''}</div>
        <div class="bw-basic-atk-actions no-print">
          <button type="button" onclick="rollBasicAttackInSimulator('${u}')" class="px-2 py-1 rounded mmo-btn text-amber-200 text-[11px] cursor-pointer" title="Rolar no Simulador">🎲</button>
          ${isBody ? `${renderListMoveButtons('basicAttacks', i, len)}<button type="button" onclick="removeBasicAttack(${i})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer" title="Remover">✕</button>`
                   : `<button type="button" onclick="toggleInventoryEquipped('${src.listKey.replace('inv:', '')}', ${src.idx})" class="px-1.5 py-1 rounded mmo-btn text-slate-300 text-[10px] cursor-pointer" title="Desequipar (volta para a mochila)">🎒</button>`}
        </div>
      </div>`;
  };
  return `
    <div id="sheet-sec-basic-attacks" class="mmo-window overflow-hidden">
      <div class="px-4 py-2.5 mmo-titlebar flex flex-wrap items-center justify-between gap-2">
        <span class="font-display font-bold text-xs sm:text-sm text-rose-300 uppercase tracking-wider">⚔️ Ataques Básicos</span>
        <span class="text-[10px] font-mono text-slate-400">Corpo + armas equipadas • vão direto para o Simulador</span>
        <button type="button" onclick="addBasicAttack()" class="px-2.5 py-1 rounded mmo-btn text-rose-200 text-[11px] font-bold cursor-pointer no-print">＋ Ataque Corporal</button>
      </div>
      <div class="p-3 space-y-1.5 text-xs">
        <div class="bw-basic-atk-group">👊 Corpo (punhos, chutes, mordidas, garras...)</div>
        ${body.length ? body.map((x, i) => row(x, i, body.length)).join('') : '<p class="text-[11px] text-slate-500 italic">Nenhum ataque corporal. Use "＋ Ataque Corporal".</p>'}
        <div class="bw-basic-atk-group">🗡️ Armas equipadas (inventário)</div>
        ${gear.length ? gear.map(x => row(x, 0, 0)).join('') : '<p class="text-[11px] text-slate-500 italic">Nenhuma arma equipada. No Inventário, toque em ⚔️ ao lado de uma arma, catalisador ou escudo para equipar.</p>'}
      </div>
    </div>`;
}

function moveSheetListItem(listKey, index, dir) {
  if (!SHEET_REORDERABLE_LISTS.includes(listKey)) return;
  const list = playerSheet[listKey];
  const to = index + dir;
  if (!Array.isArray(list) || index < 0 || index >= list.length || to < 0 || to >= list.length) return;
  [list[index], list[to]] = [list[to], list[index]];
  savePlayerSheet();
  renderCharacterSheetView();
}

function sortSheetCompetencies() {
  sortCompetenciesByValue(playerSheet.competencies);
  savePlayerSheet();
  renderCharacterSheetView();
  showToast('🎯 Competências ordenadas por valor.', 'success');
}

function renderListMoveButtons(listKey, i, len) {
  return `<span class="bw-move-btns no-print">
    <button type="button" onclick="moveSheetListItem('${listKey}', ${i}, -1)" ${i === 0 ? 'disabled' : ''} title="Mover para cima">▲</button>
    <button type="button" onclick="moveSheetListItem('${listKey}', ${i}, 1)" ${i >= len - 1 ? 'disabled' : ''} title="Mover para baixo">▼</button>
  </span>`;
}

function updateSheetListItem(listKey, index, prop, value) {
  if (playerSheet[listKey] && playerSheet[listKey][index]) {
    playerSheet[listKey][index][prop] = value;
    savePlayerSheet();
  }
}

function addSheetExtraBar() {
  if (!playerSheet.vitals.extraBars) playerSheet.vitals.extraBars = [];
  playerSheet.vitals.extraBars.push({ name: 'ATP', cur: 6, max: 6, color: 'emerald' });
  savePlayerSheet();
  renderCharacterSheetView();
  showToast('⚡ Nova barra extra adicionada!', 'success');
}

function updateSheetExtraBar(idx, prop, value) {
  if (!playerSheet.vitals.extraBars || !playerSheet.vitals.extraBars[idx]) return;
  playerSheet.vitals.extraBars[idx][prop] = value;
  savePlayerSheet();
  refreshVitalBarsDOM();
}

function removeSheetExtraBar(idx) {
  if (!playerSheet.vitals.extraBars) return;
  playerSheet.vitals.extraBars.splice(idx, 1);
  savePlayerSheet();
  renderCharacterSheetView();
}

function renderSheetSkillIconSlot(listKey, idx, iconSrc, borderColor = '#d4af37', fallbackEmoji = '⚔️') {
  const resolved = sanitizeImageSrc(iconSrc);
  const hasIcon = resolved.length > 0;
  return `
    <div class="flex flex-col items-center gap-1 shrink-0">
      <div class="moba-skill-icon" style="border-color: ${borderColor};">
        ${hasIcon
          ? `<img src="${esc(resolved)}" alt="Ícone" onerror="this.style.display='none'" />`
          : `<span class="text-slate-400 text-lg">${fallbackEmoji}</span>`}
      </div>
      <label class="px-1.5 py-0.5 rounded mmo-btn text-[9px] text-cyan-300 font-mono cursor-pointer text-center leading-tight no-print">
        🖼️ Ícone
        <input type="file" accept="image/*" class="hidden" onchange="handleSheetSkillIconUpload(event, '${listKey}', ${idx})" />
      </label>
      <details class="bw-icon-link no-print">
        <summary class="px-1.5 py-0.5 rounded mmo-btn text-[9px] text-cyan-300 font-mono cursor-pointer text-center leading-tight">🔗 Link</summary>
        <div class="bw-icon-link-pop">
          <input type="url" value="${/^https?:\/\//i.test(String(iconSrc || '')) ? esc(iconSrc) : ''}" placeholder="https://... (link da imagem)" onchange="setSheetSkillIconLink('${listKey}', ${idx}, this.value)" class="sheet-input w-full text-[11px]" />
          <small>Cole o link de uma imagem (ex.: i.imgur.com/....png). Ícone por link também aparece na exportação do Roll20.</small>
        </div>
      </details>
      ${hasIcon ? `<button type="button" onclick="clearSheetSkillIcon('${listKey}', ${idx})" class="text-[9px] text-red-400 hover:underline cursor-pointer no-print">Limpar</button>` : ''}
    </div>
  `;
}

// Ícone por link (http/https). Página do Imgur vira o link direto da imagem.
function setSheetSkillIconLink(listKey, idx, value) {
  const item = playerSheet[listKey] && playerSheet[listKey][idx];
  if (!item) return;
  const raw = String(value || '').trim();
  if (!raw) { item.icon = ''; savePlayerSheet(); renderCharacterSheetView(); return; }
  if (!/^https?:\/\//i.test(raw)) { showToast('🔗 O link precisa começar com http:// ou https://', 'warning'); return; }
  const link = typeof r20ImgLink === 'function' ? r20ImgLink(raw) : { url: raw, problem: '' };
  if (!link.url) { showToast(link.problem === 'album' ? '🔗 Isso é um álbum do Imgur: abra a imagem e copie o link dela.' : '🔗 Link inválido.', 'warning'); return; }
  item.icon = link.url;
  savePlayerSheet();
  renderCharacterSheetView();
  showToast(link.problem === 'maybe' ? '🔗 Ícone salvo. Se não aparecer, use o link direto da imagem (termina em .png, .jpg, .webp…).' : '🔗 Ícone por link salvo!', link.problem === 'maybe' ? 'info' : 'success');
}

function handleSheetSkillIconUpload(event, listKey, idx) {
  const file = event.target.files[0];
  if (!file) return;
  compressSquareIcon(file, (storedRef) => {
    if (playerSheet[listKey] && playerSheet[listKey][idx]) {
      playerSheet[listKey][idx].icon = storedRef;
      savePlayerSheet();
      renderCharacterSheetView();
      showToast('🖼️ Ícone da habilidade salvo no IndexedDB!', 'success');
    }
  });
}

function clearSheetSkillIcon(listKey, idx) {
  if (playerSheet[listKey] && playerSheet[listKey][idx]) {
    playerSheet[listKey][idx].icon = '';
    savePlayerSheet();
    renderCharacterSheetView();
  }
}

function autoCalculateSheetDerivedStats() {
  const a = playerSheet.attributes;
  const rawPaMax = 8 + Math.floor((Number(a.VIT) || 0) / 3) + Math.floor((Number(a.MEN) || 0) / 5);
  playerSheet.vitals.paMax = Math.min(20, Math.max(8, rawPaMax));
  const rawPaInit = Math.floor(((Number(a.DES) || 0) + (Number(a.CON) || 0)) / 2);
  playerSheet.vitals.paInit = Math.max(6, rawPaInit);
  const rawPaRegen = Math.floor(((Number(a.AGI) || 0) + (Number(a.INT) || 0)) / 3);
  playerSheet.vitals.paRegen = Math.max(4, rawPaRegen);

  savePlayerSheet();
  renderCharacterSheetView();
  showToast(`⚡ PA recalculado! Máx: ${playerSheet.vitals.paMax} | Inicial: ${playerSheet.vitals.paInit} | Regen: ${playerSheet.vitals.paRegen}`, 'success');
}

const SHEET_GIF_MAX_BYTES = 6 * 1024 * 1024;

// GIF é salvo como está (redimensionar no canvas mataria a animação)
function readGifAsMedia(file) {
  return new Promise((resolve, reject) => {
    if (file.size > SHEET_GIF_MAX_BYTES) {
      reject(new Error(`GIF muito grande (${(file.size / 1048576).toFixed(1)} MB). O limite é ${SHEET_GIF_MAX_BYTES / 1048576} MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => resolve(await saveMediaDataUrl(e.target.result));
    reader.onerror = () => reject(new Error('Não foi possível ler o GIF.'));
    reader.readAsDataURL(file);
  });
}

// Imagem comum: reduz para no máximo maxSide px (JPEG, ou PNG se tiver transparência)
function readImageAsResizedMedia(file, maxSide) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = async () => {
        let w = img.width, h = img.height;
        if (w > h && w > maxSide) { h = Math.round((h * maxSide) / w); w = maxSide; }
        else if (h >= w && h > maxSide) { w = Math.round((w * maxSide) / h); h = maxSide; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const isPng = /png|webp/i.test(file.type);
        resolve(await saveMediaDataUrl(bwCompactDataUrl(canvas, { alpha: isPng })));
      };
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// =========================================================================
// IMAGENS & GIFS DA HISTÓRIA
// =========================================================================
function renderStoryGalleryHTML(s) {
  const list = Array.isArray(s.storyImages) ? s.storyImages : [];
  return `
    <div class="bw-story-gallery">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="font-mono text-[11px] text-amber-300 font-bold uppercase">🖼️ Imagens &amp; GIFs da História (${list.length})</span>
        <label class="px-2.5 py-1 rounded mmo-btn text-amber-200 text-[11px] font-bold cursor-pointer no-print">
          ＋ Adicionar Imagem / GIF
          <input type="file" accept="image/*" multiple class="hidden" onchange="handleStoryImageUpload(event)" />
        </label>
      </div>
      ${list.length === 0 ? `<p class="text-[11px] text-slate-500 italic no-print">Ilustre a história: mapas, cenas, lembranças, retratos de NPCs... GIFs ficam animados.</p>` : `
        <div class="bw-story-grid">
          ${list.map((it, i) => {
            const src = sanitizeImageSrc(it.image);
            return `
              <figure class="bw-story-item">
                ${src ? `<img src="${esc(src)}" alt="${esc(it.caption || 'Imagem da história')}" onclick="openStoryImageViewer(${i})" title="Clique para ampliar" />` : '<div class="bw-story-missing">Imagem indisponível</div>'}
                <figcaption>
                  <input type="text" value="${esc(it.caption || '')}" oninput="updateStoryImageCaption(${i}, this.value)" placeholder="Legenda..." class="sheet-input w-full text-[11px] font-lore" />
                  <span class="flex gap-1 no-print">
                    <button type="button" onclick="moveStoryImage(${i}, -1)" ${i === 0 ? 'disabled' : ''} title="Mover para trás">◀</button>
                    <button type="button" onclick="moveStoryImage(${i}, 1)" ${i === list.length - 1 ? 'disabled' : ''} title="Mover para frente">▶</button>
                    <button type="button" onclick="removeStoryImage(${i})" class="is-danger" title="Remover">✕</button>
                  </span>
                </figcaption>
              </figure>`;
          }).join('')}
        </div>`}
    </div>
  `;
}

async function handleStoryImageUpload(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  if (!Array.isArray(playerSheet.storyImages)) playerSheet.storyImages = [];
  let added = 0;
  for (const file of files) {
    try {
      const image = /gif/i.test(file.type) ? await readGifAsMedia(file) : await readImageAsResizedMedia(file, 1400);
      playerSheet.storyImages.push({ image, caption: '' });
      added++;
    } catch (err) {
      showToast(`⚠️ ${file.name}: ${err.message}`, 'warning');
    }
  }
  savePlayerSheet();
  renderCharacterSheetView();
  if (added) showToast(`🖼️ ${added} imagem(ns) adicionada(s) à história!`, 'success');
}

function updateStoryImageCaption(idx, val) {
  const it = playerSheet.storyImages?.[idx];
  if (!it) return;
  it.caption = val;
  savePlayerSheet();
}

function moveStoryImage(idx, dir) {
  const list = playerSheet.storyImages || [];
  const to = idx + dir;
  if (to < 0 || to >= list.length) return;
  [list[idx], list[to]] = [list[to], list[idx]];
  savePlayerSheet();
  renderCharacterSheetView();
}

function removeStoryImage(idx) {
  showConfirmModal({
    title: '🗑️ Remover Imagem',
    message: 'Remover esta imagem da história do personagem?',
    confirmText: 'Remover',
    onConfirm: () => {
      playerSheet.storyImages.splice(idx, 1);
      savePlayerSheet();
      renderCharacterSheetView();
    }
  });
}

function openStoryImageViewer(idx) {
  const it = playerSheet.storyImages?.[idx];
  const src = it && sanitizeImageSrc(it.image);
  if (!src) return;
  let viewer = document.getElementById('story-image-viewer');
  if (!viewer) {
    viewer = document.createElement('div');
    viewer.id = 'story-image-viewer';
    viewer.setAttribute('data-runtime-ui', '1');
    viewer.className = 'bw-lu-overlay';
    viewer.onclick = () => viewer.classList.add('hidden');
    document.body.appendChild(viewer);
  }
  viewer.innerHTML = `<figure class="bw-story-viewer"><img src="${esc(src)}" alt="" />${it.caption ? `<figcaption>${esc(it.caption)}</figcaption>` : ''}<small>clique para fechar</small></figure>`;
  viewer.classList.remove('hidden');
}

async function handleSheetPortraitUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (/gif/i.test(file.type)) {
    try {
      playerSheet.portrait = await readGifAsMedia(file);
      savePlayerSheet();
      renderCharacterSheetView();
      showToast('🎞️ Retrato animado (GIF) salvo!', 'success');
    } catch (err) {
      showToast(`⚠️ ${err.message}`, 'warning');
    }
    return;
  }
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = async function() {
      const canvas = document.createElement('canvas');
      const MAX_SIDE = 440;
      let w = img.width, h = img.height;
      if (w > h && w > MAX_SIDE) { h = Math.round((h * MAX_SIDE) / w); w = MAX_SIDE; }
      else if (h >= w && h > MAX_SIDE) { w = Math.round((w * MAX_SIDE) / h); h = MAX_SIDE; }
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const dataUrl = bwCompactDataUrl(canvas, { alpha: false });
      playerSheet.portrait = await saveMediaDataUrl(dataUrl);
      savePlayerSheet();
      renderCharacterSheetView();
      showToast('📷 Retrato salvo no IndexedDB!', 'success');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// Token: quadrado, em PNG (mantém a transparência), até 256 px
async function handleSheetTokenUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (/gif/i.test(file.type)) {
    try {
      playerSheet.token = await readGifAsMedia(file);
      savePlayerSheet();
      renderCharacterSheetView();
      showToast('🪙 Token animado salvo!', 'success');
    } catch (err) {
      showToast(`⚠️ ${err.message}`, 'warning');
    }
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = async () => {
      const SIDE = 256;
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = Math.min(SIDE, side);
      // Recorte central quadrado
      canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
      playerSheet.token = await saveMediaDataUrl(bwCompactDataUrl(canvas));
      savePlayerSheet();
      renderCharacterSheetView();
      showToast('🪙 Token salvo!', 'success');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function clearSheetToken() {
  playerSheet.token = '';
  savePlayerSheet();
  renderCharacterSheetView();
}

function exportPlayerSheetJSON() {
  const charName = (playerSheet.info.name || 'personagem').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const portableSheet = inlineMediaRefsForExport(playerSheet);
  const blob = new Blob([JSON.stringify(portableSheet, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Ficha_BitsWorld_${charName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('📤 Ficha exportada com sucesso!', 'success');
}

function importPlayerSheetJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed && parsed.info && parsed.attributes) {
        const structured = ensureSheetStructure(parsed);
        await migrateObjectImagesToIDB(structured);
        addNewSheetSlot(structured, true);
        renderCharacterSheetView();
        showToast(`📥 Ficha de "${playerSheet.info.name || 'Personagem'}" importada em um novo slot!`, 'success');
      } else {
        showToast('❌ Arquivo não é uma ficha válida de Bit\'s World RPG.', 'error');
      }
    } catch (err) {
      showToast('❌ Erro ao ler o arquivo JSON da ficha.', 'error');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function resetPlayerSheet() {
  showConfirmModal({
    title: '↺ Limpar Ficha Atual',
    message: `Deseja limpar todos os campos da ficha "${playerSheet.info.name || 'Sem Nome'}" e voltar aos valores iniciais?`,
    confirmText: 'Limpar Ficha',
    onConfirm: () => {
      playerSheet = createDefaultPlayerSheet();
      savePlayerSheet();
      renderCharacterSheetView();
      showToast('↺ Ficha atual reiniciada!', 'info');
    }
  });
}

function autoResizeTextarea(el) {
  if (!el) return;
  if (typeof autoSizeTextarea === 'function') autoSizeTextarea(el);
  else {
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 44)}px`;
  }
  const mirror = el.nextElementSibling;
  if (mirror && mirror.classList.contains('print-only-mirror')) {
    mirror.textContent = el.value || '';
  }
}

function autoResizeAllTextareas() {
  document.querySelectorAll('#content-area textarea.auto-expand-textarea').forEach(el => {
    autoResizeTextarea(el);
  });
}

function renderExpandableSheetTextarea(value, oninputJs, placeholder, rows = 2, extraClass = 'text-xs') {
  const safeVal = esc(value || '');
  return `
    <textarea rows="${rows}" oninput="${oninputJs}; autoResizeTextarea(this);" placeholder="${esc(placeholder || '')}" class="sheet-input w-full ${extraClass} auto-expand-textarea print-hide-textarea overflow-hidden">${safeVal}</textarea>
    <div class="print-only-mirror ${extraClass}">${safeVal}</div>
  `;
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeprint', autoResizeAllTextareas);
}

function printCharacterSheet() {
  autoResizeAllTextareas();
  window.print();
}

// =========================================================================
// RENDERIZAÇÃO DA FICHA INTERATIVA
// =========================================================================
function renderCharacterSheetView() {
  document.getElementById('current-section-icon').textContent = '📜';
  document.getElementById('current-section-title').textContent = "Ficha Interativa — Bit's World RPG";
  document.getElementById('current-section-subtitle').textContent = 'Puxe raças, vantagens, perícias e fontes direto do grimório ou use o Wizard de Criação';
  document.getElementById('subcategory-tabs').classList.add('hidden');
  document.getElementById('header-actions-bar').classList.add('hidden');

  const s = playerSheet;
  const catalog = getGrimoireCatalog();
  const selectedRaceObj = catalog.races.find(r => r.title.toLowerCase() === (s.info.race || '').toLowerCase());
  const portraitSrc = sanitizeImageSrc(s.portrait);
  const carry = calcCarryCapacityKg(s);

  const attrKeys = [
    { key: 'FOR', label: 'Força' },
    { key: 'VIT', label: 'Vitalidade' },
    { key: 'AGI', label: 'Agilidade' },
    { key: 'DES', label: 'Destreza' },
    { key: 'INT', label: 'Inteligência' },
    { key: 'MEN', label: 'Mentalidade' },
    { key: 'CON', label: 'Conhecimento' },
    { key: 'SOR', label: 'Sorte' }
  ];

  const desExtras = calcRecommendedSlots(s.attributes.DES);
  const conExtras = calcRecommendedSlots(s.attributes.CON);

  const contentArea = document.getElementById('content-area');
  contentArea.innerHTML = `
    <div class="space-y-6 pb-10">

      <!-- BARRA DE CONTROLE DA FICHA + SLOTS + WIZARD + SIMULADOR -->
      <div class="mmo-window-emerald p-3.5 space-y-3 no-print">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 text-xs text-emerald-200">
            <span class="text-xl">🧙</span>
            <div>
              <strong class="font-display text-emerald-300 text-sm">Central do Personagem Interativa</strong>
              <p class="text-[11px] text-slate-300">Gerencie múltiplas fichas, puxe dados do Grimório ou imprima em PDF.</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <select id="sheet-slot-selector" aria-label="Ficha ativa" onchange="switchSheetSlot(this.value)" class="sheet-input text-xs font-bold text-amber-200">
              ${sheetsStore.sheets.map(slot => `
                <option value="${esc(slot.id)}" ${slot.id === sheetsStore.activeId ? 'selected' : ''}>
                  ${esc(slot.data?.info?.name || 'Sem Nome')} (Nv ${slot.data?.info?.level || 1})
                </option>
              `).join('')}
            </select>
            <button type="button" onclick="openSheetsManagerModal()" class="px-2.5 py-1.5 rounded mmo-btn text-emerald-200 font-bold text-xs cursor-pointer">
              🗂️ Fichas (${sheetsStore.sheets.length})
            </button>
            ${typeof renderValidatorBadge === 'function' ? renderValidatorBadge(s) : ''}
            <button type="button" onclick="printCharacterSheetPretty()" class="px-2.5 py-1.5 rounded mmo-btn text-slate-200 font-bold text-xs cursor-pointer" title="Imprimir ou salvar em PDF (layout de ficha em A4, com token e cristais)">
              🖨️ Imprimir / PDF
            </button>
            <button type="button" onclick="openRoll20Export()" class="px-2.5 py-1.5 rounded mmo-btn text-purple-300 font-bold text-xs cursor-pointer" title="Gerar macros prontas (caixas de rolagem) para usar este personagem no Roll20">
              🎲 Roll20
            </button>
            <button type="button" onclick="printCharacterSheet()" class="px-2 py-1.5 rounded mmo-btn text-slate-400 text-[10px] cursor-pointer" title="Imprimir a tela da ficha do jeito que ela aparece aqui">
              🖥️ tela
            </button>
            <button type="button" onclick="openTableModeView()" class="px-2.5 py-1.5 rounded mmo-btn text-emerald-200 font-bold text-xs cursor-pointer" title="Ficha enxuta para jogar pelo celular">📱 Modo Mesa</button>
            ${typeof renderUndoButtonsHTML === 'function' ? renderUndoButtonsHTML() : ''}
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-500/20">
          <button onclick="openWizardModal()" class="px-3.5 py-2 rounded bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border border-emerald-300 text-white font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer">
            <span>🧙</span> Wizard de Criação
          </button>
          <button onclick="openGeneratorModal()" class="px-3.5 py-2 rounded bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-600 hover:to-indigo-600 border border-purple-300 text-white font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer">
            <span>🎲</span> Gerar Personagem
          </button>
          <button onclick="openDiceSimulatorView()" class="px-3.5 py-2 rounded bg-gradient-to-r from-rose-700 to-amber-700 hover:from-rose-600 hover:to-amber-600 border border-amber-300 text-white font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer">
            <span>🎲</span> Simular Rolagens &amp; Dano
          </button>
          <button onclick="exportPlayerSheetJSON()" class="px-3 py-2 rounded mmo-btn-gold font-bold text-xs flex items-center gap-1.5 cursor-pointer">
            <span>📤</span> Exportar (.json)
          </button>
          <label class="px-3 py-2 rounded mmo-btn text-cyan-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer">
            <span>📥</span> Importar (.json)
            <input type="file" accept=".json" class="hidden" onchange="importPlayerSheetJSON(event)" />
          </label>
          <button onclick="resetPlayerSheet()" class="px-2.5 py-2 rounded bg-red-950/80 hover:bg-red-900 border border-red-600/80 text-red-200 text-xs font-semibold cursor-pointer">
            ↺ Limpar
          </button>
        </div>
      </div>

      <!-- NAVEGAÇÃO RÁPIDA DA FICHA -->
      <nav class="bw-sheet-nav no-print">
        ${[
          ['sheet-sec-progress', '📈 Progressão'],
          ['sheet-sec-identity', '⚜️ Identidade'],
          ['sheet-sec-vitals', '🛡️ Vitais'],
          ['sheet-sec-attrs', '💪 Atributos'],
          ['sheet-sec-elements', '🔥 Elementos'],
          ['sheet-sec-comp', '🎯 Perícias'],
          ['sheet-sec-skills', '✨ Habilidades'],
          ['sheet-sec-slots', '🗡️ Slots'],
          ['sheet-sec-basic-attacks', '⚔️ Ataques'],
          ['sheet-sec-inventory', '🎒 Inventário'],
          ['sheet-sec-story', '📜 História']
        ].map(([id, label]) => `<button type="button" onclick="scrollSheetSection('${id}')">${label}</button>`).join('')}
      </nav>

      <!-- PROGRESSÃO: NÍVEL, EXP (100 FIXO), VALOR DE SUBCLASSE & LEVEL UP -->
      ${renderProgressionPanel(s)}

      <!-- BLOCO 1: CABEÇALHO DO PERSONAGEM & STATUS VITAIS -->
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <!-- Identidade -->
        <div id="sheet-sec-identity" class="xl:col-span-7 mmo-window-gold overflow-hidden">
          <div class="px-4 py-2.5 mmo-titlebar-gold flex items-center justify-between">
            <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase tracking-wider">⚜️ Identidade &amp; Antecedentes</span>
            <span id="sheet-header-level-label" class="font-mono text-[10px] text-amber-200/75">NÍVEL ${s.info.level} / 20</span>
          </div>
          <div class="p-4 space-y-3 text-xs">
            <div class="flex flex-col sm:flex-row gap-4 items-start">
              <!-- Retrato (Modo Quadrado ou Card) -->
              <div class="flex flex-col items-center gap-1.5 shrink-0">
                <div class="${s.portraitMode === 'card' ? 'portrait-frame-card' : 'portrait-frame-square'} rounded-lg bg-grimoire-950 border-2 border-grimoire-gold overflow-hidden flex items-center justify-center shadow-inner transition-all">
                  ${portraitSrc
                    ? `<img src="${esc(portraitSrc)}" alt="Retrato" class="w-full h-full object-cover object-top" />`
                    : `<span class="text-3xl text-slate-600">🧙</span>`}
                </div>
                <div class="flex items-center gap-1 no-print">
                  <label class="px-2 py-0.5 rounded mmo-btn text-[10px] text-amber-300 cursor-pointer" title="Enviar imagem do retrato">
                    📷 Foto
                    <input type="file" accept="image/*" class="hidden" onchange="handleSheetPortraitUpload(event)" />
                  </label>
                  <button type="button" onclick="toggleSheetPortraitMode('${s.portraitMode === 'card' ? 'square' : 'card'}')" class="px-1.5 py-0.5 rounded mmo-btn text-[10px] text-cyan-300 font-mono cursor-pointer" title="Alternar formato entre Quadrado (1:1) e Card (5:7)">
                    ${s.portraitMode === 'card' ? '🃏 Card' : '🔲 1:1'}
                  </button>
                </div>
                <!-- Token do personagem (para mapas / VTT) -->
                <div class="bw-token-box">
                  <span class="bw-token-label">Token</span>
                  <div class="bw-token-frame">
                    ${sanitizeImageSrc(s.token)
                      ? `<img src="${esc(sanitizeImageSrc(s.token))}" alt="Token" />`
                      : `<span class="text-xl text-slate-600">🪙</span>`}
                  </div>
                  <div class="flex items-center gap-1 no-print">
                    <label class="px-2 py-0.5 rounded mmo-btn text-[10px] text-amber-300 cursor-pointer" title="Enviar o token (PNG com fundo transparente fica melhor)">
                      🪙 Token
                      <input type="file" accept="image/*" class="hidden" onchange="handleSheetTokenUpload(event)" />
                    </label>
                    ${s.token ? `<button type="button" onclick="clearSheetToken()" class="px-1.5 py-0.5 rounded mmo-btn text-[10px] text-rose-300 cursor-pointer" title="Remover token">✕</button>` : ''}
                  </div>
                </div>
              </div>

              <div class="flex-1 w-full grid grid-cols-1 sm:grid-cols-6 gap-2.5">
                <div class="sm:col-span-3">
                  <label class="block text-[10px] font-mono uppercase text-amber-300 mb-0.5">Nome do Personagem</label>
                  <input type="text" value="${esc(s.info.name)}" oninput="updateSheetField('info.name', this.value)" class="sheet-input w-full font-bold text-sm" placeholder="Ex: Kaelen Drakos" />
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-[10px] font-mono uppercase text-amber-300 mb-0.5">Jogador</label>
                  <input type="text" value="${esc(s.info.player)}" oninput="updateSheetField('info.player', this.value)" class="sheet-input w-full" placeholder="Seu nome" />
                </div>
                <div class="sm:col-span-1">
                  <label class="block text-[10px] font-mono uppercase text-pink-300 mb-0.5">Sexo</label>
                  <input type="text" value="${esc(s.info.sex || '')}" oninput="updateSheetField('info.sex', this.value)" class="sheet-input w-full" placeholder="M / F" />
                </div>

                <!-- Raça -->
                <div class="sm:col-span-2">
                  <label class="block text-[10px] font-mono uppercase text-cyan-300 mb-0.5">Raça (Puxar ou Digitar)</label>
                  <div class="mb-1 no-print">
                    ${renderSearchPicker('sheet-race',
                      catalog.races.map(r => ({ value: r.id, label: r.title, icon: r.icon || '🧬', group: r.category || 'Raça', owned: r.title.toLowerCase() === (s.info.race || '').toLowerCase() })),
                      (id, opt) => opt.owned
                        ? showConfirmModal({
                            title: '🧬 Reaplicar Raça',
                            message: `"${opt.label}" já é a raça desta ficha. Reaplicar soma de novo os bônus de Controle Elemental. Continuar?`,
                            confirmText: 'Reaplicar',
                            onConfirm: () => pullRaceToSheet(id)
                          })
                        : pullRaceToSheet(id),
                      { placeholder: '🧬 Puxar Raça do Grimório', inputCls: 'text-cyan-200' })}
                  </div>
                  <input type="text" value="${esc(s.info.race)}" oninput="updateSheetField('info.race', this.value)" class="sheet-input w-full" placeholder="Raça selecionada..." />
                </div>

                <!-- Sub-raça -->
                <div class="sm:col-span-2">
                  <label class="block text-[10px] font-mono uppercase text-purple-300 mb-0.5">Sub-Raça / Variante</label>
                  ${selectedRaceObj && selectedRaceObj.subraces && selectedRaceObj.subraces.length > 0 ? `
                    <div class="mb-1 no-print">
                      ${renderSearchPicker('sheet-subrace',
                        selectedRaceObj.subraces.map((sr, idx) => ({ value: idx, label: sr.name, group: sr.badge || selectedRaceObj.title })),
                        (idx) => pullSubraceToSheet(selectedRaceObj.title, idx),
                        { placeholder: '⚜️ Escolher Sub-Raça', inputCls: 'text-purple-200' })}
                    </div>
                  ` : ''}
                  <input type="text" value="${esc(s.info.subrace)}" oninput="updateSheetField('info.subrace', this.value)" class="sheet-input w-full" placeholder="Opcional" />
                </div>

                <div class="sm:col-span-2">
                  <label class="block text-[10px] font-mono uppercase text-amber-300 mb-0.5">Tendência</label>
                  <input type="text" value="${esc(s.info.alignment)}" oninput="updateSheetField('info.alignment', this.value)" class="sheet-input w-full" />
                </div>

                <!-- Classe Principal -->
                <div class="sm:col-span-3">
                  <label class="block text-[10px] font-mono uppercase text-cyan-300 mb-0.5">Classe Principal (Puxar ou Digitar)</label>
                  <div class="mb-1 no-print">
                    ${renderSearchPicker('sheet-class',
                      catalog.classes.map(c => ({ value: c.id, label: c.title, icon: c.icon || '⚔️', group: c.category || 'Classe', owned: c.title.toLowerCase() === (s.info.mainClass || '').toLowerCase() })),
                      (id) => pullClassToSheet(id),
                      { placeholder: '⚔️ Puxar Classe do Grimório', inputCls: 'text-cyan-200' })}
                  </div>
                  <input type="text" value="${esc(s.info.mainClass)}" oninput="updateSheetField('info.mainClass', this.value)" class="sheet-input w-full" placeholder="Classe Principal..." />
                </div>

                <div class="sm:col-span-3">
                  <label class="block text-[10px] font-mono uppercase text-purple-300 mb-0.5">Subclasses / Títulos</label>
                  ${catalog.subclasses.length > 0 ? `
                    <div class="mb-1 no-print">
                      ${renderSearchPicker('sheet-subclass',
                        catalog.subclasses.map(sc => ({ value: sc.title, label: sc.title, icon: sc.icon || '⚜️', group: sc.badge || 'Subclasse', owned: (s.info.subclasses || '').toLowerCase().includes(sc.title.toLowerCase()) })),
                        (title) => {
                          updateSheetField('info.subclasses', (playerSheet.info.subclasses ? playerSheet.info.subclasses + ', ' : '') + title);
                          registerSubclassNoteOnSheet(playerSheet, title);
                          savePlayerSheet();
                          renderCharacterSheetView();
                          showToast(`⚜️ Subclasse "${title}" anotada (sem mexer no Valor de Subclasse). Para adquirir com as regras completas, use o ⬆️ Level Up.`, 'success');
                        },
                        { placeholder: '⚜️ Adicionar Subclasse do Grimório', inputCls: 'text-purple-200' })}
                    </div>
                  ` : ''}
                  <input type="text" value="${esc(s.info.subclasses)}" oninput="updateSheetField('info.subclasses', this.value)" class="sheet-input w-full" placeholder="Ex: Arcane Warrior (Nv 3)" />
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
              <div>
                <label class="block text-[10px] font-mono uppercase text-amber-300 mb-0.5" title="Para subir de nível use o botão ⬆️ da Progressão. Este campo é só para correções do Mestre.">Nível (correção manual)</label>
                <input type="number" min="1" max="20" value="${Math.min(20, Math.max(1, Number(s.info.level) || 1))}" onchange="updateSheetField('info.level', Math.min(20, Math.max(1, Number(this.value) || 1))); renderCharacterSheetView();" class="sheet-input w-full font-mono font-bold text-amber-300" />
              </div>
              <div>
                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Idade</label>
                <input type="text" value="${esc(s.info.age)}" oninput="updateSheetField('info.age', this.value)" class="sheet-input w-full" placeholder="Ex: 22 anos" />
              </div>
              <div>
                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Altura</label>
                <input type="text" value="${esc(s.info.height)}" oninput="updateSheetField('info.height', this.value)" class="sheet-input w-full" placeholder="Ex: 1,78m" />
              </div>
              <div>
                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Peso</label>
                <input type="text" value="${esc(s.info.weight)}" oninput="updateSheetField('info.weight', this.value)" class="sheet-input w-full" placeholder="Ex: 79kg" />
              </div>
              <div>
                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Trabalho / Ofício</label>
                <input type="text" value="${esc(s.info.work)}" oninput="updateSheetField('info.work', this.value)" class="sheet-input w-full" placeholder="Ex: Ferreiro, Mercenário" />
              </div>
            </div>

            <div>
              <label class="block text-[10px] font-mono uppercase text-amber-300 mb-0.5">🎭 Traços de Personalidade</label>
              ${renderExpandableSheetTextarea(s.info.personality || '', "updateSheetField('info.personality', this.value)", 'Temperamento, manias, ideais, medos e jeito de agir do personagem...', 2, 'text-xs leading-relaxed')}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Vínculo</label>
                <input type="text" value="${esc(s.info.bond)}" oninput="updateSheetField('info.bond', this.value)" class="sheet-input w-full" placeholder="Laço com o grupo ou NPC..." />
              </div>
              <div>
                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Locais</label>
                <input type="text" value="${esc(s.info.places)}" oninput="updateSheetField('info.places', this.value)" class="sheet-input w-full" placeholder="Lugares importantes para o personagem..." />
              </div>
              <div>
                <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Objetivos</label>
                <input type="text" value="${esc(s.info.goals)}" oninput="updateSheetField('info.goals', this.value)" class="sheet-input w-full" placeholder="Meta pessoal do personagem..." />
              </div>
            </div>
          </div>
        </div>

        <!-- Status Vitais, Combate, Barras Visuais & Descansos -->
        <div id="sheet-sec-vitals" class="xl:col-span-5 mmo-window overflow-hidden">
          <div class="px-4 py-2.5 mmo-titlebar flex items-center justify-between gap-2">
            <span class="font-display font-bold text-xs sm:text-sm text-cyan-300 uppercase tracking-wider">🛡️ Status Vitais &amp; Pontos de Ação</span>
            <div class="flex items-center gap-1.5 no-print">
              <button type="button" onclick="addSheetExtraBar()" class="px-2 py-0.5 rounded mmo-btn text-[10px] text-emerald-300 font-mono font-bold cursor-pointer">
                ＋ Barra Extra
              </button>
              <button type="button" onclick="autoCalculateSheetDerivedStats()" class="px-2 py-0.5 rounded mmo-btn text-[10px] text-amber-300 font-mono cursor-pointer" title="Recalcula PA Máx, PA Inicial, PA Regen pelos atributos atuais">
                ⚡ Auto-PA
              </button>
            </div>
          </div>
          <div class="p-4 space-y-3 text-xs">
            <div class="grid grid-cols-2 gap-3">
              <!-- HP -->
              <div class="p-2.5 rounded bg-rose-950/40 border border-rose-500/50 space-y-1.5">
                <div class="flex items-center justify-between font-mono text-[11px] text-rose-300 font-bold">
                  <span>❤️ HP (VIDA)</span>
                  <span id="vital-label-hp">${s.vitals.hpCur}/${s.vitals.hpMax}</span>
                </div>
                <div class="vital-bar-track">
                  <div id="vital-bar-hp" class="vital-bar-fill bg-rose-500" style="width:${calcPct(s.vitals.hpCur, s.vitals.hpMax)}%"></div>
                </div>
                <div class="flex items-center gap-1">
                  <input id="input-hpCur" type="number" value="${s.vitals.hpCur}" oninput="updateSheetField('vitals.hpCur', Number(this.value))" class="sheet-input w-full text-center font-mono font-bold text-rose-200" />
                  <span class="text-slate-500">/</span>
                  <input type="number" value="${s.vitals.hpMax}" oninput="updateSheetField('vitals.hpMax', Number(this.value))" class="sheet-input w-full text-center font-mono text-rose-300" />
                </div>
                <div class="grid grid-cols-4 gap-1 font-mono text-[10px] no-print">
                  <button type="button" onclick="adjustSheetVital('hp', -5)" class="py-0.5 rounded bg-rose-950 border border-rose-700 text-rose-200 cursor-pointer">-5</button>
                  <button type="button" onclick="adjustSheetVital('hp', -1)" class="py-0.5 rounded bg-rose-950 border border-rose-700 text-rose-200 cursor-pointer">-1</button>
                  <button type="button" onclick="adjustSheetVital('hp', 1)" class="py-0.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-200 cursor-pointer">+1</button>
                  <button type="button" onclick="adjustSheetVital('hp', 5)" class="py-0.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-200 cursor-pointer">+5</button>
                </div>
              </div>

              <!-- MP -->
              <div class="p-2.5 rounded bg-blue-950/40 border border-blue-500/50 space-y-1.5">
                <div class="flex items-center justify-between font-mono text-[11px] text-cyan-300 font-bold">
                  <span>💧 MP (MANA)</span>
                  <span id="vital-label-mp">${s.vitals.mpCur}/${s.vitals.mpMax}</span>
                </div>
                <div class="vital-bar-track">
                  <div id="vital-bar-mp" class="vital-bar-fill bg-cyan-400" style="width:${calcPct(s.vitals.mpCur, s.vitals.mpMax)}%"></div>
                </div>
                <div class="flex items-center gap-1">
                  <input id="input-mpCur" type="number" value="${s.vitals.mpCur}" oninput="updateSheetField('vitals.mpCur', Number(this.value))" class="sheet-input w-full text-center font-mono font-bold text-cyan-200" />
                  <span class="text-slate-500">/</span>
                  <input type="number" value="${s.vitals.mpMax}" oninput="updateSheetField('vitals.mpMax', Number(this.value))" class="sheet-input w-full text-center font-mono text-cyan-300" />
                </div>
                <div class="grid grid-cols-4 gap-1 font-mono text-[10px] no-print">
                  <button type="button" onclick="adjustSheetVital('mp', -5)" class="py-0.5 rounded bg-rose-950 border border-rose-700 text-rose-200 cursor-pointer">-5</button>
                  <button type="button" onclick="adjustSheetVital('mp', -1)" class="py-0.5 rounded bg-rose-950 border border-rose-700 text-rose-200 cursor-pointer">-1</button>
                  <button type="button" onclick="adjustSheetVital('mp', 1)" class="py-0.5 rounded bg-cyan-950 border border-cyan-700 text-cyan-200 cursor-pointer">+1</button>
                  <button type="button" onclick="adjustSheetVital('mp', 5)" class="py-0.5 rounded bg-cyan-950 border border-cyan-700 text-cyan-200 cursor-pointer">+5</button>
                </div>
              </div>

              ${(s.vitals.extraBars || []).map((bar, bIdx) => {
                const colorThemes = {
                  emerald: { box: 'bg-emerald-950/40 border-emerald-500/60', text: 'text-emerald-300', val: 'text-emerald-200', fill: 'bg-emerald-400' },
                  amber: { box: 'bg-amber-950/40 border-amber-500/60', text: 'text-amber-300', val: 'text-amber-200', fill: 'bg-amber-400' },
                  purple: { box: 'bg-purple-950/40 border-purple-500/60', text: 'text-purple-300', val: 'text-purple-200', fill: 'bg-purple-400' },
                  rose: { box: 'bg-rose-950/40 border-rose-500/60', text: 'text-rose-300', val: 'text-rose-200', fill: 'bg-rose-500' },
                  cyan: { box: 'bg-cyan-950/40 border-cyan-500/60', text: 'text-cyan-300', val: 'text-cyan-200', fill: 'bg-cyan-400' }
                };
                const th = colorThemes[bar.color] || colorThemes.emerald;
                return `
                  <div class="p-2.5 rounded ${th.box} border space-y-1.5">
                    <div class="flex items-center justify-between gap-1 font-mono text-[11px] ${th.text} font-bold">
                      <input type="text" value="${esc(bar.name)}" oninput="updateSheetExtraBar(${bIdx}, 'name', this.value)" placeholder="Ex: ATP, Fúria..." class="bg-transparent border-b border-slate-600/70 focus:border-amber-300 focus:outline-none w-full font-bold uppercase text-[11px] ${th.text}" />
                      <select onchange="updateSheetExtraBar(${bIdx}, 'color', this.value); renderCharacterSheetView();" class="bg-grimoire-950 border border-slate-700 rounded text-[9px] px-1 py-0.5 text-slate-300 no-print">
                        <option value="emerald" ${bar.color === 'emerald' ? 'selected' : ''}>🟢</option>
                        <option value="amber" ${bar.color === 'amber' ? 'selected' : ''}>🟡</option>
                        <option value="purple" ${bar.color === 'purple' ? 'selected' : ''}>🟣</option>
                        <option value="cyan" ${bar.color === 'cyan' ? 'selected' : ''}>🔵</option>
                        <option value="rose" ${bar.color === 'rose' ? 'selected' : ''}>🔴</option>
                      </select>
                      <button type="button" onclick="removeSheetExtraBar(${bIdx})" class="text-red-400 hover:text-red-300 text-[10px] px-1 cursor-pointer no-print">✕</button>
                    </div>
                    <div class="vital-bar-track">
                      <div id="vital-bar-extra-${bIdx}" class="vital-bar-fill ${th.fill}" style="width:${calcPct(bar.cur, bar.max)}%"></div>
                    </div>
                    <div class="flex items-center gap-1">
                      <input id="input-extraCur-${bIdx}" type="number" value="${bar.cur}" oninput="updateSheetExtraBar(${bIdx}, 'cur', Number(this.value))" class="sheet-input w-full text-center font-mono font-bold ${th.val}" />
                      <span class="text-slate-500">/</span>
                      <input type="number" value="${bar.max}" oninput="updateSheetExtraBar(${bIdx}, 'max', Number(this.value))" class="sheet-input w-full text-center font-mono ${th.text}" />
                    </div>
                    <div class="grid grid-cols-4 gap-1 font-mono text-[10px] no-print">
                      <button type="button" onclick="adjustSheetExtraBar(${bIdx}, -2)" class="py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer">-2</button>
                      <button type="button" onclick="adjustSheetExtraBar(${bIdx}, -1)" class="py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer">-1</button>
                      <button type="button" onclick="adjustSheetExtraBar(${bIdx}, 1)" class="py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer">+1</button>
                      <button type="button" onclick="adjustSheetExtraBar(${bIdx}, 2)" class="py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer">+2</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <!-- Pontos de Ação (PA) -->
            <div class="p-2.5 rounded bg-amber-950/30 border border-amber-500/40 space-y-1.5">
              <div class="flex items-center justify-between text-[10px] font-mono uppercase text-amber-300 font-bold">
                <span>⚡ Pontos de Ação (PA)</span>
                <span id="vital-label-pa">${s.vitals.paCur}/${s.vitals.paMax}</span>
              </div>
              <div class="vital-bar-track">
                <div id="vital-bar-pa" class="vital-bar-fill bg-amber-400" style="width:${calcPct(s.vitals.paCur, s.vitals.paMax)}%"></div>
              </div>
              <div class="grid grid-cols-4 gap-2 text-center font-mono">
                <div>
                  <label class="block text-[9px] text-slate-400">Atual</label>
                  <input id="input-paCur" type="number" min="0" value="${s.vitals.paCur}" oninput="updateSheetField('vitals.paCur', Number(this.value))" class="sheet-input w-full text-center font-bold text-amber-300" />
                </div>
                <div>
                  <label class="block text-[9px] text-slate-400">Máximo</label>
                  <input type="number" value="${s.vitals.paMax}" oninput="updateSheetField('vitals.paMax', Number(this.value))" class="sheet-input w-full text-center" />
                </div>
                <div>
                  <label class="block text-[9px] text-slate-400">Inicial</label>
                  <input type="number" value="${s.vitals.paInit}" oninput="updateSheetField('vitals.paInit', Number(this.value))" class="sheet-input w-full text-center" />
                </div>
                <div>
                  <label class="block text-[9px] text-slate-400">Regen</label>
                  <input type="number" value="${s.vitals.paRegen}" oninput="updateSheetField('vitals.paRegen', Number(this.value))" class="sheet-input w-full text-center" />
                </div>
              </div>
              <div class="grid grid-cols-6 gap-1 font-mono text-[10px] no-print">
                <button type="button" onclick="adjustSheetVital('pa', -2)" class="py-0.5 rounded bg-rose-950 border border-rose-700 text-rose-200 hover:bg-rose-900 cursor-pointer font-bold">-2 PA</button>
                <button type="button" onclick="adjustSheetVital('pa', -1)" class="py-0.5 rounded bg-rose-950 border border-rose-700 text-rose-200 hover:bg-rose-900 cursor-pointer font-bold">-1 PA</button>
                <button type="button" onclick="adjustSheetVital('pa', 1)" class="py-0.5 rounded bg-amber-950 border border-amber-700 text-amber-200 hover:bg-amber-900 cursor-pointer font-bold">+1 PA</button>
                <button type="button" onclick="adjustSheetVital('pa', 2)" class="py-0.5 rounded bg-amber-950 border border-amber-700 text-amber-200 hover:bg-amber-900 cursor-pointer font-bold">+2 PA</button>
                <button type="button" onclick="adjustSheetVital('pa', Number(playerSheet.vitals.paRegen) || 4)" class="py-0.5 rounded bg-emerald-950 border border-emerald-700 text-emerald-200 hover:bg-emerald-900 cursor-pointer font-bold">+Regen</button>
                <button type="button" onclick="resetSheetPAInit()" class="py-0.5 rounded bg-cyan-950 border border-cyan-600 text-cyan-200 hover:bg-cyan-900 cursor-pointer font-bold" title="Retornar ao PA Inicial (ex: fim de combate)">↺ Inic.</button>
              </div>
            </div>

            <!-- Efeitos & Condições ativos (compacto) -->
            ${typeof renderSheetEffectsHTML === 'function' ? renderSheetEffectsHTML(s) : ''}

            <!-- Energia & Humor (Conectados ao Treinamento) -->
            ${(() => {
              const enVal = Number(s.vitals.energy ?? 3);
              const mdVal = Number(s.vitals.mood ?? 3);
              const enInfo = getEnergyStateInfo(enVal);
              const mdInfo = getMoodStateInfo(mdVal);
              return `
                <div class="grid grid-cols-2 gap-2.5">
                  <div class="p-2 rounded ${enInfo.bg} border ${enInfo.border} space-y-1">
                    <div class="flex items-center justify-between font-mono text-[10px]">
                      <span class="font-bold ${enInfo.color}">🔋 Energia</span>
                      <span class="${enInfo.color} font-bold">${esc(enInfo.label)}</span>
                    </div>
                    <div class="flex items-center gap-1 font-mono">
                      <button type="button" onclick="adjustSheetEnergyMood('energy', -1)" class="px-2 py-0.5 rounded bg-grimoire-950 border border-slate-700 text-slate-200 text-[10px] cursor-pointer no-print">-1</button>
                      <input type="number" min="-10" max="10" value="${enVal}" oninput="updateSheetField('vitals.energy', Number(this.value));" onchange="renderCharacterSheetView()" class="sheet-input bw-no-step w-full text-center font-bold ${enInfo.color}" />
                      <button type="button" onclick="adjustSheetEnergyMood('energy', 1)" class="px-2 py-0.5 rounded bg-grimoire-950 border border-slate-700 text-slate-200 text-[10px] cursor-pointer no-print">+1</button>
                    </div>
                    <div class="text-[9px] font-mono text-slate-300 text-center">${esc(enInfo.effect)}</div>
                  </div>
                  <div class="p-2 rounded ${mdInfo.bg} border ${mdInfo.border} space-y-1">
                    <div class="flex items-center justify-between font-mono text-[10px]">
                      <span class="font-bold ${mdInfo.color}">😊 Humor</span>
                      <span class="${mdInfo.color} font-bold">${esc(mdInfo.label)}</span>
                    </div>
                    <div class="flex items-center gap-1 font-mono">
                      <button type="button" onclick="adjustSheetEnergyMood('mood', -1)" class="px-2 py-0.5 rounded bg-grimoire-950 border border-slate-700 text-slate-200 text-[10px] cursor-pointer no-print">-1</button>
                      <input type="number" min="-10" max="10" value="${mdVal}" oninput="updateSheetField('vitals.mood', Number(this.value));" onchange="renderCharacterSheetView()" class="sheet-input bw-no-step w-full text-center font-bold ${mdInfo.color}" />
                      <button type="button" onclick="adjustSheetEnergyMood('mood', 1)" class="px-2 py-0.5 rounded bg-grimoire-950 border border-slate-700 text-slate-200 text-[10px] cursor-pointer no-print">+1</button>
                    </div>
                    <div class="text-[9px] font-mono text-slate-300 text-center">${esc(mdInfo.effect)}</div>
                  </div>
                </div>
              `;
            })()}

            <!-- Botões de Descanso Curto & Longo -->
            <div class="p-2 rounded bg-grimoire-950 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-1.5 no-print">
              <span class="text-[10px] font-mono text-emerald-300 font-bold">⛺ Descansos:</span>
              <div class="flex flex-wrap gap-1 font-mono text-[10px]">
                <button type="button" onclick="applyShortRest(0.25)" class="px-2 py-1 rounded mmo-btn text-cyan-200 cursor-pointer" title="1–2h: recupera 25% HP/MP">Curto 25%</button>
                <button type="button" onclick="applyShortRest(0.5)" class="px-2 py-1 rounded mmo-btn text-cyan-200 cursor-pointer" title="3–5h: recupera 50% HP/MP">Curto 50%</button>
                <button type="button" onclick="applyShortRest(0.75)" class="px-2 py-1 rounded mmo-btn text-cyan-200 cursor-pointer" title="6h: recupera 75% HP/MP">Curto 75%</button>
                <button type="button" onclick="applyLongRest()" class="px-2 py-1 rounded bg-emerald-800 hover:bg-emerald-700 border border-emerald-400 text-white font-bold cursor-pointer" title="7h+: recupera 100% HP/MP, PA Inicial e limpa Porta da Morte">🏕️ Longo 100%</button>
              </div>
            </div>

            <!-- DEF, ESQ, PP, Deslocamento, Pontos Heroicos -->
            <div class="grid grid-cols-5 gap-2 text-center font-mono">
              <div class="p-1.5 rounded bg-grimoire-950 border border-grimoire-border">
                <label class="block text-[9px] text-cyan-300">🛡️ DEF</label>
                <input type="number" value="${s.vitals.def}" oninput="updateSheetField('vitals.def', Number(this.value))" class="sheet-input w-full text-center font-bold mt-0.5" />
              </div>
              <div class="p-1.5 rounded bg-grimoire-950 border border-grimoire-border">
                <label class="block text-[9px] text-emerald-300">💨 ESQ</label>
                <input type="number" value="${s.vitals.esq}" oninput="updateSheetField('vitals.esq', Number(this.value))" class="sheet-input w-full text-center font-bold mt-0.5" />
              </div>
              <div class="p-1.5 rounded bg-grimoire-950 border border-grimoire-border">
                <label class="block text-[9px] text-purple-300">👁️ PP</label>
                <input type="number" value="${s.vitals.pp}" oninput="updateSheetField('vitals.pp', Number(this.value))" class="sheet-input w-full text-center font-bold mt-0.5" />
              </div>
              <div class="p-1.5 rounded bg-grimoire-950 border border-grimoire-border">
                <label class="block text-[9px] text-slate-300">👟 Desl.</label>
                <input type="text" value="${esc(s.vitals.speed)}" oninput="updateSheetField('vitals.speed', this.value)" class="sheet-input w-full text-center font-bold mt-0.5" />
              </div>
              <div class="p-1.5 rounded bg-grimoire-950 border border-amber-500/50">
                <label class="block text-[9px] text-amber-300">👑 Heroico</label>
                <input type="number" value="${s.vitals.heroPoints}" oninput="updateSheetField('vitals.heroPoints', Number(this.value))" class="sheet-input w-full text-center font-bold text-amber-300 mt-0.5" />
              </div>
            </div>

            <!-- Porta da Morte -->
            <div id="sheet-death-door" class="px-3 py-2 rounded bg-grimoire-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">${bwDeathBoxInner(s)}</div>
          </div>
        </div>
      </div>

      <!-- BLOCO 2: OS 8 ATRIBUTOS PRIMÁRIOS + 5 ATRIBUTOS SOCIAIS -->
      <div id="sheet-sec-attrs" class="mmo-window-gold overflow-hidden">
        <div class="px-4 py-2.5 mmo-titlebar-gold flex flex-wrap items-center justify-between gap-2">
          <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase tracking-wider">📊 Atributos Primários (8) &amp; Atributos Sociais (5)</span>
          <span class="font-mono text-[10px] text-amber-200/80 no-print">Clique em 🎲 em qualquer atributo para rolar 3d6 + MOD no Simulador</span>
        </div>
        <div class="p-4 space-y-4">
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            ${attrKeys.map(a => {
              const val = s.attributes[a.key] ?? 5;
              const mod = calcBitsWorldModifier(val);
              const modColor = mod > 0 ? 'text-emerald-400' : mod < 0 ? 'text-rose-400' : 'text-slate-300';
              return `
                <div class="p-2.5 rounded bg-grimoire-950 border border-grimoire-border text-center space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold text-xs text-amber-300">${a.key}</span>
                    <button type="button" onclick="quickRollAttribute('${a.key}')" class="px-1.5 py-0.5 rounded mmo-btn text-[10px] cursor-pointer no-print" title="Rolar 3d6 + ${a.key} (${formatMod(mod)})">🎲</button>
                  </div>
                  <div class="text-[10px] text-slate-400">${a.label}</div>
                  <input type="number" value="${val}" oninput="updateSheetAttr('${a.key}', Number(this.value))" class="sheet-input w-full text-center font-mono text-base font-bold" />
                  <div id="attr-mod-${a.key}" class="font-mono text-xs font-bold ${modColor} bg-grimoire-900 rounded py-0.5 border border-slate-800">
                    MOD ${formatMod(mod)}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- 5 Atributos Sociais -->
          <div class="pt-2 border-t border-grimoire-border/70">
            <div class="text-[11px] font-mono uppercase text-purple-300 font-bold mb-2">🎭 Atributos Sociais (Substituem Carisma)</div>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              ${[
                { k: 'Labia', label: 'Lábia' },
                { k: 'Enganacao', label: 'Enganação' },
                { k: 'Intimidacao', label: 'Intimidação' },
                { k: 'Aparencia', label: 'Aparência' },
                { k: 'Psique', label: 'Psique' }
              ].map(soc => `
                <div class="px-3 py-2 rounded bg-grimoire-950 border border-purple-500/40 flex items-center justify-between gap-2">
                  <span class="text-xs font-medium text-purple-200">${soc.label}</span>
                  <div class="flex items-center gap-1">
                    <input type="number" value="${s.social[soc.k] ?? 0}" oninput="updateSheetField('social.${soc.k}', Number(this.value))" class="sheet-input w-12 text-center font-mono font-bold text-purple-200" />
                    <button type="button" onclick="quickRollSocial('${soc.label}', ${Number(s.social[soc.k] ?? 0)})" class="px-1.5 py-1 rounded mmo-btn text-[10px] cursor-pointer no-print" title="Rolar 3d6 + ${soc.label}">🎲</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- BLOCO 3: TABELA DOS 10 ELEMENTOS MÁGICOS + ELEMENTOS SUPERIORES -->
      <div id="sheet-sec-elements" class="mmo-window overflow-hidden">
        <div class="px-4 py-2.5 mmo-titlebar flex flex-wrap items-center justify-between gap-2">
          <span class="font-display font-bold text-xs sm:text-sm text-cyan-300 uppercase tracking-wider">🔥 Tabela dos 10 Elementos Mágicos &amp; Afinidades</span>
          <span class="font-mono text-[10px] text-slate-300">Controle Elemental (Mod) &amp; Escala de Resistência</span>
        </div>
        <div class="p-4 space-y-4">
          <div class="overflow-x-auto">
            <table class="w-full text-xs font-mono border-collapse">
              <thead>
                <tr class="bg-grimoire-950 text-amber-300 border-b border-grimoire-border">
                  <th class="py-2 px-3 text-left">Elemento Básico</th>
                  <th class="py-2 px-3 text-center">Controle Elemental (Mod)</th>
                  <th class="py-2 px-3 text-center">Afinidade / Resistência</th>
                  <th class="py-2 px-3 text-left hidden sm:table-cell">Efeito da Afinidade</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/80">
                ${[{ id: 'fisico', name: 'Físico', icon: '🗡️', physical: true }, ...BASE_ELEMENTS_LIST].map((el, idx) => {
                  const entry = s.elements[el.id] || { control: 0, affinity: 'Neutro' };
                  const affDescMap = {
                    'Fraqueza': '+50% dano recebido e -2 PA ao sofrer dano',
                    'Neutro': 'Dano normal (100%)',
                    'Meia-Resistência': 'Reduz dano elemental em 25%',
                    'Resistência (Re)': 'Reduz dano elemental em 50%',
                    'Resistência Superior (Rs)': 'Reduz dano elemental em 75%',
                    'Nulificação (Nl)': 'Anula o dano (0%) e regenera +1 PA',
                    'Absorção (Ab)': 'Anula o dano e cura HP igual ao dano'
                  };
                  const affThemeMap = {
                    'Fraqueza': { dot: '🔴', color: '#f87171', text: '#fecaca', bg: '#450a0a', border: '#ef4444' },
                    'Neutro': { dot: '⚪', color: '#ffffff', text: '#ffffff', bg: '#1e293b', border: '#e2e8f0' },
                    'Meia-Resistência': { dot: '🩵', color: '#38bdf8', text: '#bae6fd', bg: '#082f49', border: '#38bdf8' },
                    'Resistência (Re)': { dot: '🟢', color: '#34d399', text: '#a7f3d0', bg: '#022c22', border: '#10b981' },
                    'Resistência Superior (Rs)': { dot: '🔵', color: '#60a5fa', text: '#bfdbfe', bg: '#172554', border: '#3b82f6' },
                    'Nulificação (Nl)': { dot: '🟣', color: '#c084fc', text: '#e9d5ff', bg: '#3b0764', border: '#a855f7' },
                    'Absorção (Ab)': { dot: '🟡', color: '#fbbf24', text: '#fde68a', bg: '#451a03', border: '#f59e0b' }
                  };
                  const th = affThemeMap[entry.affinity] || affThemeMap['Neutro'];
                  const affOptions = SHEET_AFFINITY_OPTIONS;
                  return `
                    <tr class="${idx % 2 === 0 ? 'bg-grimoire-900/60' : 'bg-grimoire-950/60'}" style="border-left: 4px solid ${th.border};">
                      <td class="py-2 px-3 font-sans font-semibold text-slate-100">
                        <span class="inline-flex items-center gap-1.5">
                          ${el.physical ? `<span style="font-size:18px">${el.icon}</span>` : renderElementIconHTML(el, 20)}${el.name}
                          ${isGMMode && !el.physical ? `<span class="no-print inline-flex gap-0.5">
                            <button type="button" onclick="pickElementIcon('${el.id}')" class="px-1 rounded mmo-btn text-[9px] cursor-pointer" title="Ícone customizado (Mestre)">🖼️</button>
                            ${appData.elementIcons?.[el.id]?.icon ? `<button type="button" onclick="clearElementIcon('${el.id}')" class="px-1 rounded mmo-btn text-[9px] text-rose-300 cursor-pointer" title="Voltar ao emoji">✕</button>` : ''}
                          </span>` : ''}
                        </span>
                      </td>
                      <td class="py-2 px-3 text-center">
                        ${el.physical ? '<span class="text-[10px] text-slate-400 italic" title="Dano físico pode ter resistência ou fraqueza, mas não tem Controle Elemental">— sem Controle (só afinidade)</span>' : renderControlCrystals(entry.control, 'setElementControlCrystal', [el.id])}
                      </td>
                      <td class="py-2 px-3 text-center">
                        <div class="inline-flex items-center gap-1.5">
                          <span class="inline-block w-3 h-3 rounded-full shrink-0 border border-white/40" style="background-color: ${th.color}; box-shadow: 0 0 6px ${th.color};" title="${esc(entry.affinity)}"></span>
                          <select onchange="updateSheetElement('${el.id}', 'affinity', this.value); renderCharacterSheetView();" class="sheet-input text-xs font-bold cursor-pointer" style="background-color: ${th.bg}; border-color: ${th.border}; color: ${th.text};">
                            ${affOptions.map(opt => {
                              const optTh = affThemeMap[opt] || affThemeMap['Neutro'];
                              return `<option value="${opt}" ${entry.affinity === opt ? 'selected' : ''} style="background-color: ${optTh.bg}; color: ${optTh.text};">${optTh.dot} ${opt}</option>`;
                            }).join('')}
                          </select>
                        </div>
                      </td>
                      <td class="py-2 px-3 text-[11px] font-sans hidden sm:table-cell font-medium" style="color: ${th.text};">
                        ${affDescMap[entry.affinity] || ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="flex flex-wrap items-center gap-2 text-[10px] font-mono pt-1">
            <span class="text-slate-400 uppercase">Legenda:</span>
            <span class="px-2 py-0.5 rounded border" style="background-color:#450a0a; border-color:#ef4444; color:#fecaca;">🔴 Fraqueza</span>
            <span class="px-2 py-0.5 rounded border" style="background-color:#1e293b; border-color:#e2e8f0; color:#ffffff;">⚪ Neutro</span>
            <span class="px-2 py-0.5 rounded border" style="background-color:#082f49; border-color:#38bdf8; color:#bae6fd;">🩵 Meia-Resistência</span>
            <span class="px-2 py-0.5 rounded border" style="background-color:#022c22; border-color:#10b981; color:#a7f3d0;">🟢 Resistência</span>
            <span class="px-2 py-0.5 rounded border" style="background-color:#172554; border-color:#3b82f6; color:#bfdbfe;">🔵 Resist. Superior</span>
            <span class="px-2 py-0.5 rounded border" style="background-color:#3b0764; border-color:#a855f7; color:#e9d5ff;">🟣 Nulificação</span>
            <span class="px-2 py-0.5 rounded border" style="background-color:#451a03; border-color:#f59e0b; color:#fde68a;">🟡 Absorção</span>
          </div>

          <!-- Elementos Superiores -->
          <div class="pt-2 border-t border-grimoire-border/70 space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-mono uppercase text-amber-300 font-bold">💠 Elementos Superiores &amp; Fusões</span>
              <button type="button" onclick="addSheetListItem('superiorElements', { icon: '💠', name: '', control: 1, affinity: 'Neutro' })" class="px-2.5 py-1 rounded mmo-btn text-amber-300 text-xs font-bold cursor-pointer no-print">
                ＋ Adicionar Elemento Superior
              </button>
            </div>
            ${s.superiorElements.length === 0
              ? `<p class="text-[11px] text-slate-400 italic">Nenhum elemento superior cadastrado.</p>`
              : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  ${s.superiorElements.map((sup, i) => `
                    <div class="p-2 rounded bg-grimoire-950 border border-amber-500/40 flex flex-col gap-1.5 text-xs">
                      <div class="flex items-center gap-1.5">
                        <button type="button" onclick="pickSuperiorElementIcon(${i})" class="bw-sup-icon" title="Enviar uma imagem como ícone">${renderIconHTML(sup.icon || '💠', '💠', 26)}</button>
                        ${isImageIcon(sup.icon)
                          ? `<button type="button" onclick="clearSuperiorElementIcon(${i})" class="px-1 rounded mmo-btn text-[9px] text-rose-300 cursor-pointer no-print" title="Voltar ao emoji">✕</button>`
                          : `<input type="text" value="${esc(sup.icon || '💠')}" onchange="updateSheetListItem('superiorElements', ${i}, 'icon', this.value); renderCharacterSheetView();" placeholder="💠" title="Emoji do elemento (ou clique no ícone para enviar uma imagem)" class="sheet-input w-10 text-center text-base px-1" />`}
                        <input type="text" value="${esc(sup.name)}" oninput="updateSheetListItem('superiorElements', ${i}, 'name', this.value)" placeholder="Ex: Magma, Puro..." class="sheet-input flex-1 min-w-0" />
                        ${renderListMoveButtons('superiorElements', i, s.superiorElements.length)}
                        <button type="button" onclick="removeSheetListItem('superiorElements', ${i})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                      </div>
                      <div class="flex items-center justify-center">${renderControlCrystals(sup.control, 'setSuperiorControlCrystal', [i])}</div>
                      <select onchange="updateSheetListItem('superiorElements', ${i}, 'affinity', this.value); renderCharacterSheetView();" aria-label="Afinidade com ${esc(sup.name || 'o elemento superior')}" title="Afinidade (resistência/fraqueza) a este elemento" class="sheet-input w-full text-[11px] font-mono">
                        ${SHEET_AFFINITY_OPTIONS.map(o => `<option value="${o}" ${(sup.affinity || 'Neutro') === o ? 'selected' : ''}>${o}</option>`).join('')}
                      </select>
                    </div>
                  `).join('')}
                </div>`
            }
          </div>
        </div>
      </div>

      <!-- BLOCO 4: COMPETÊNCIAS, MAESTRIAS & VANTAGENS -->
      <div id="sheet-sec-comp" class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <!-- Competências -->
        <div class="mmo-window overflow-hidden flex flex-col">
          <div class="px-3.5 py-2.5 mmo-titlebar flex items-center justify-between">
            <span class="font-display font-bold text-xs text-cyan-300 uppercase">🎯 Competências (${s.competencies.length})</span>
            <span class="flex items-center gap-1">
              <button type="button" onclick="sortSheetCompetencies()" title="Ordenar por valor (maior → menor), depois alfabética" class="px-2 py-0.5 rounded mmo-btn text-cyan-200 text-[11px] font-bold cursor-pointer no-print">⇅ Ordenar</button>
              <button type="button" onclick="addSheetListItem('competencies', { name: '', attr: 'INT', level: 1 })" class="px-2 py-0.5 rounded mmo-btn text-cyan-200 text-[11px] font-bold cursor-pointer no-print">＋ Manual</button>
            </span>
          </div>
          <div class="p-3 space-y-2 flex-1 text-xs">
            <div class="space-y-1 no-print">
              ${renderSearchPicker('sheet-comp',
                catalog.competencies.map((c, i) => ({ value: i, label: c.name, group: `${c.attr} • ${c.category || ''}`, hint: c.desc, owned: s.competencies.some(x => (x.name || '').toLowerCase() === c.name.toLowerCase()) })),
                (i) => pullCompetencyToSheet(i),
                { placeholder: '🔍 Buscar competência ou ofício', inputCls: 'text-cyan-200 border-cyan-500/50' })}
            </div>
            <p class="text-[10px] font-mono text-slate-400">-1 Fraqueza • 0 Leigo • +1 Inic. • +2 Amad. • +3 Inter. • +4 Avanç.</p>
            ${s.competencies.map((c, i) => {
              const isElemCtrl = (c.name || '').toLowerCase().startsWith('controle elemental');
              const minVal = isElemCtrl ? -4 : 0;
              const valColor = Number(c.level) < 0 ? 'text-rose-400' : 'text-emerald-300';
              return `
              <div class="flex items-center gap-1.5">
                <input type="text" value="${esc(c.name)}" oninput="updateSheetCompetency(${i}, 'name', this.value)" placeholder="Perícia / Ofício" class="sheet-input flex-1 min-w-0" />
                <select onchange="updateSheetCompetency(${i}, 'attr', this.value)" class="sheet-input text-[11px] font-mono">
                  ${['FOR','VIT','AGI','DES','INT','MEN','CON','SOR'].map(at => `<option value="${at}" ${c.attr === at ? 'selected' : ''}>${at}</option>`).join('')}
                </select>
                <input id="comp-lvl-${i}" type="number" min="${minVal}" max="4" value="${c.level}" oninput="updateSheetCompetency(${i}, 'level', Number(this.value))" class="sheet-input w-12 text-center font-mono font-bold ${valColor}" />
                <button type="button" onclick="quickRollCompetency(${i})" class="px-1.5 py-1 rounded mmo-btn text-[10px] cursor-pointer no-print" title="Rolar teste desta competência">🎲</button>
                ${renderListMoveButtons('competencies', i, s.competencies.length)}
                <button type="button" onclick="removeSheetListItem('competencies', ${i})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
              </div>
            `}).join('')}
          </div>
        </div>

        <!-- Maestrias -->
        <div class="mmo-window overflow-hidden flex flex-col">
          <div class="px-3.5 py-2.5 mmo-titlebar flex items-center justify-between">
            <span class="font-display font-bold text-xs text-amber-300 uppercase">⚒️ Maestrias (${s.masteries.length})</span>
            <button type="button" onclick="addSheetListItem('masteries', { name: '', category: 'Arma', level: 1, exp: 75, maxExp: 350 })" class="px-2 py-0.5 rounded mmo-btn text-amber-200 text-[11px] font-bold cursor-pointer no-print">＋ Manual</button>
          </div>
          <div class="p-3 space-y-2 flex-1 text-xs">
            <div class="space-y-1 no-print">
              ${renderSearchPicker('sheet-mastery',
                catalog.masteries.map((m, i) => ({ value: i, label: m.name, group: m.category || 'Arma', hint: m.desc, owned: s.masteries.some(x => (x.name || '').toLowerCase() === m.name.toLowerCase()) })),
                (i) => pullMasteryToSheet(i),
                { placeholder: '🔍 Buscar maestria', inputCls: 'text-amber-200 border-amber-500/50' })}
            </div>
            <p class="text-[10px] font-mono text-slate-400">Nv 1 (0) • Nv 2 (+1) • Nv 3 (+2) • Nv 4 (+3)</p>
            ${(() => {
              const free = Number(s.progression?.masteryPoints) || 0;
              return `<div class="bw-mastery-pool ${free > 0 ? 'has-points' : ''}">
                <span>⚒️ Pontos de Maestria livres</span>
                <span class="flex items-center gap-1 no-print">
                  <button type="button" onclick="adjustMasteryPool(-1)" class="px-1.5 rounded mmo-btn text-rose-200 cursor-pointer">−</button>
                  <input type="number" min="0" value="${free}" onchange="setMasteryPool(this.value)" class="sheet-input bw-no-step w-16 text-center font-bold text-amber-200" />
                  <button type="button" onclick="adjustMasteryPool(1)" class="px-1.5 rounded mmo-btn text-emerald-200 cursor-pointer">+</button>
                </span>
                <small>Vêm da EXP de personagem. Use "Alocar" em uma maestria para colocar os pontos nela.</small>
              </div>`;
            })()}
            ${s.masteries.map((m, i) => {
              const defaultMaxByLvl = { 0: 75, 1: 350, 2: 700, 3: 2100, 4: 2100 };
              const maxVal = m.maxExp !== undefined ? m.maxExp : (defaultMaxByLvl[Number(m.level)] || 350);
              const canLevelUp = Number(m.exp) >= Number(maxVal) && Number(maxVal) > 0 && Number(m.level) < 4;
              return `
              <div id="mastery-card-${i}" class="p-2 rounded bg-grimoire-950 border ${canLevelUp ? 'border-emerald-400' : 'border-slate-800'} space-y-1.5">
                <div class="flex items-center gap-1.5">
                  <input type="text" value="${esc(m.name)}" oninput="updateSheetListItem('masteries', ${i}, 'name', this.value)" placeholder="Ex: Arma Versátil, Catalisador..." class="sheet-input flex-1 min-w-0 font-semibold text-amber-100" />
                  ${renderListMoveButtons('masteries', i, s.masteries.length)}
                  <button type="button" onclick="removeSheetListItem('masteries', ${i})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span class="text-slate-400">Nv: <input type="number" min="0" max="4" value="${m.level}" onchange="updateSheetMasteryField(${i}, 'level', Number(this.value))" class="sheet-input w-10 text-center text-amber-300 font-bold" /></span>
                  <div class="flex items-center gap-1 text-slate-400">
                    <span>Atual:</span>
                    <input type="number" min="0" value="${m.exp ?? 0}" oninput="updateSheetMasteryField(${i}, 'exp', Number(this.value))" class="sheet-input w-14 text-center text-emerald-300 font-bold" />
                    <span>/ Máx:</span>
                    <input type="number" min="1" value="${maxVal}" oninput="updateSheetMasteryField(${i}, 'maxExp', Number(this.value))" class="sheet-input w-14 text-center text-cyan-300" />
                  </div>
                </div>
                ${(Number(s.progression?.masteryPoints) || 0) > 0 ? `
                  <div class="flex items-center justify-end gap-1 text-[10px] font-mono no-print">
                    <span class="text-slate-400">Alocar</span>
                    <input id="mastery-alloc-${i}" type="number" min="1" max="${Number(s.progression.masteryPoints) || 0}" value="${Math.min(Number(s.progression.masteryPoints) || 0, Math.max(1, Number(maxVal) - (Number(m.exp) || 0)))}" class="sheet-input w-14 text-center text-amber-200" />
                    <button type="button" onclick="allocateMasteryPoints(${i}, document.getElementById('mastery-alloc-${i}').value)" class="px-2 py-0.5 rounded mmo-btn-gold font-bold cursor-pointer">⬇ Alocar</button>
                  </div>` : ''}
                <div id="mastery-ready-${i}" class="${canLevelUp ? '' : 'hidden'} flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-emerald-400 font-bold">
                  <span>✨ Pronto para subir de nível!</span>
                  ${isWeaponMastery(m) ? `<button type="button" onclick="levelUpWeaponMastery(${i})" class="px-2 py-0.5 rounded mmo-btn-gold font-bold cursor-pointer no-print" title="Desconta a EXP do nível, sobe +1 nível e ajusta o Máx. para o próximo nível">⬆️ Subir nível</button>` : ''}
                </div>
              </div>
            `}).join('')}
          </div>
        </div>

        <!-- Vantagens -->
        <div class="mmo-window overflow-hidden flex flex-col">
          <div class="px-3.5 py-2.5 mmo-titlebar flex items-center justify-between">
            <span class="font-display font-bold text-xs text-purple-300 uppercase">🌟 Vantagens (${s.advantages.length})</span>
            <button type="button" onclick="addSheetListItem('advantages', { name: '', category: 'Luta', desc: '' })" class="px-2 py-0.5 rounded mmo-btn text-purple-200 text-[11px] font-bold cursor-pointer no-print">＋ Manual</button>
          </div>
          <div class="p-3 space-y-2 flex-1 text-xs">
            <div class="space-y-1 no-print">
              ${renderSearchPicker('sheet-adv',
                catalog.advantages.map((v, i) => ({ value: i, label: v.name, group: v.category, hint: v.desc, owned: s.advantages.some(x => (x.name || '').toLowerCase() === v.name.toLowerCase()) })),
                (i) => pullAdvantageToSheet(i),
                { placeholder: '🔍 Buscar vantagem', inputCls: 'text-purple-200 border-purple-500/50' })}
            </div>
            ${s.advantages.length === 0
              ? `<p class="text-[11px] text-slate-400 italic">Selecione uma vantagem no dropdown acima para puxar seu efeito automaticamente.</p>`
              : s.advantages.map((v, i) => `
                <div class="p-2 rounded bg-grimoire-950 border border-purple-500/30 space-y-1">
                  <div class="flex items-center gap-1.5">
                    <input type="text" value="${esc(v.name)}" oninput="updateSheetListItem('advantages', ${i}, 'name', this.value)" placeholder="Nome da Vantagem" class="sheet-input flex-1 min-w-0 font-semibold text-purple-200" />
                    <select onchange="updateSheetListItem('advantages', ${i}, 'category', this.value)" class="sheet-input text-[10px] font-mono">
                      ${['Luta','Aventura','Arcano','Devoção'].map(cat => `<option value="${cat}" ${v.category === cat ? 'selected' : ''}>${cat}</option>`).join('')}
                    </select>
                    ${renderListMoveButtons('advantages', i, s.advantages.length)}
                    <button type="button" onclick="removeSheetListItem('advantages', ${i})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                  </div>
                  ${renderExpandableSheetTextarea(v.desc, `updateSheetListItem('advantages', ${i}, 'desc', this.value)`, 'Efeito da vantagem...', 2, 'text-[11px]')}
                </div>
              `).join('')
            }
          </div>
        </div>
      </div>

      <!-- BLOCO 5: HABILIDADES FONTE, RAÇA E CLASSE -->
      <div id="sheet-sec-skills" class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <!-- Fontes -->
        <div class="mmo-window-gold overflow-hidden">
          <div class="px-3.5 py-2.5 mmo-titlebar-gold flex items-center justify-between">
            <span class="font-display font-bold text-xs text-amber-300 uppercase">✨ Habilidades Fonte (${s.sourceSkills.length})</span>
            <button type="button" onclick="addSheetListItem('sourceSkills', { name: '', category: 'Elemental', icon: '', desc: '' })" class="px-2 py-0.5 rounded mmo-btn text-amber-200 text-[11px] font-bold cursor-pointer no-print">＋ Manual</button>
          </div>
          <div class="p-3 space-y-2.5 text-xs">
            <div class="space-y-1 no-print">
              ${renderSearchPicker('sheet-source',
                catalog.sourceSkills.map((sk, i) => ({ value: i, label: sk.name, icon: sk.icon || '✨', group: sk.category, hint: sk.desc, owned: s.sourceSkills.some(x => (x.name || '').toLowerCase() === sk.name.toLowerCase()) })),
                (i) => pullSourceSkillToSheet(i),
                { placeholder: '🔍 Buscar Fonte (Rank F)', inputCls: 'text-amber-200 border-amber-500/50' })}
            </div>
            ${s.sourceSkills.length === 0
              ? `<p class="text-[11px] text-slate-400 italic">Puxe suas Fontes (Kan, Golpeador, Eshar, Mayar...) no seletor acima.</p>`
              : s.sourceSkills.map((f, i) => `
              <div class="p-2.5 rounded bg-grimoire-950 border border-amber-500/40 flex gap-2.5 items-start">
                ${renderSheetSkillIconSlot('sourceSkills', i, f.icon, '#d4af37', '✨')}
                <div class="flex-1 min-w-0 space-y-1.5">
                  <div class="flex items-center gap-1.5">
                    <input type="text" value="${esc(f.name)}" oninput="updateSheetListItem('sourceSkills', ${i}, 'name', this.value)" placeholder="Ex: Kan, Golpeador, Eshar..." class="sheet-input flex-1 min-w-0 font-bold text-amber-200" />
                    ${renderListMoveButtons('sourceSkills', i, s.sourceSkills.length)}
                    <button type="button" onclick="removeSheetListItem('sourceSkills', ${i})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                  </div>
                  ${renderExpandableSheetTextarea(f.desc, `updateSheetListItem('sourceSkills', ${i}, 'desc', this.value)`, 'Efeito base da Fonte (Rank F)...', 2, 'text-[11px]')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Habilidades de Raça -->
        <div class="mmo-window-purple overflow-hidden">
          <div class="px-3.5 py-2.5 mmo-titlebar-purple flex items-center justify-between">
            <span class="font-display font-bold text-xs text-purple-200 uppercase">🧬 Habilidades de Raça (${s.raceSkills.length})</span>
            <button type="button" onclick="addSheetListItem('raceSkills', { name: '', type: 'Habilidade Racial', rank: 'E', icon: '', desc: '' })" class="px-2 py-0.5 rounded mmo-btn text-purple-200 text-[11px] font-bold cursor-pointer no-print">＋ Manual</button>
          </div>
          <div class="p-3 space-y-2.5 text-xs">
            <div class="space-y-1 no-print">
              ${renderSearchPicker('sheet-raceskill',
                catalog.allSkills
                  .map((sk, i) => ({ sk, i }))
                  .filter(({ sk }) => sk.sectionId === 'racas')
                  .map(({ sk, i }) => ({ value: i, label: sk.name, icon: sk.icon || '🧬', group: `${sk.category} • Rank ${sk.rank}`, hint: sk.desc, owned: s.raceSkills.some(x => (x.name || '').toLowerCase() === (sk.rawName || sk.name).toLowerCase()) })),
                (i) => pullGrimoireSkillToList('raceSkills', i),
                { placeholder: '🔍 Buscar habilidade racial', inputCls: 'text-purple-200 border-purple-500/50' })}
            </div>
            ${s.raceSkills.length === 0
              ? `<p class="text-[11px] text-slate-400 italic">Selecione sua Raça no topo ou puxe uma habilidade racial acima.</p>`
              : s.raceSkills.map((r, i) => `
              <div class="p-2.5 rounded bg-grimoire-950 border border-purple-500/40 flex gap-2.5 items-start">
                ${renderSheetSkillIconSlot('raceSkills', i, r.icon, '#a855f7', '🧬')}
                <div class="flex-1 min-w-0 space-y-1.5">
                  <div class="flex items-center gap-1.5">
                    <input type="text" value="${esc(r.name)}" oninput="updateSheetListItem('raceSkills', ${i}, 'name', this.value)" placeholder="Nome da Habilidade Racial" class="sheet-input flex-1 min-w-0 font-bold text-purple-200" />
                    <select onchange="updateSheetListItem('raceSkills', ${i}, 'rank', this.value)" class="sheet-input text-[10px] font-mono text-amber-300">
                      ${['F','E','D','C','B','A','S'].map(rk => `<option value="${rk}" ${r.rank === rk ? 'selected' : ''}>${rk}</option>`).join('')}
                    </select>
                    ${renderListMoveButtons('raceSkills', i, s.raceSkills.length)}
                    <button type="button" onclick="removeSheetListItem('raceSkills', ${i})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                  </div>
                  ${renderExpandableSheetTextarea(r.desc, `updateSheetListItem('raceSkills', ${i}, 'desc', this.value)`, 'Descrição, custos e efeitos...', 2, 'text-[11px]')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Habilidades de Classe -->
        <div class="mmo-window overflow-hidden">
          <div class="px-3.5 py-2.5 mmo-titlebar flex items-center justify-between">
            <span class="font-display font-bold text-xs text-cyan-300 uppercase">⚔️ Habilidades de Classe (${s.classSkills.length})</span>
            <button type="button" onclick="addSheetListItem('classSkills', { name: '', type: 'Habilidade de Classe', rank: 'E', icon: '', desc: '' })" class="px-2 py-0.5 rounded mmo-btn text-cyan-200 text-[11px] font-bold cursor-pointer no-print">＋ Manual</button>
          </div>
          <div class="p-3 space-y-2.5 text-xs">
            <div class="space-y-1 no-print">
              ${renderSearchPicker('sheet-classskill',
                catalog.allSkills
                  .map((sk, i) => ({ sk, i }))
                  .filter(({ sk }) => sk.sectionId === 'classes' || sk.sectionId === 'subclasses')
                  .map(({ sk, i }) => ({ value: i, label: sk.name, icon: sk.icon || '⚔️', group: `${sk.sourceItemTitle} • Rank ${sk.rank}`, hint: sk.desc, owned: s.classSkills.some(x => (x.name || '').toLowerCase() === (sk.rawName || sk.name).toLowerCase()) })),
                (i) => pullGrimoireSkillToList('classSkills', i),
                { placeholder: '🔍 Buscar habilidade de classe/subclasse', inputCls: 'text-cyan-200 border-cyan-500/50' })}
            </div>
            ${s.classSkills.length === 0
              ? `<p class="text-[11px] text-slate-400 italic">Puxe sua especialização de classe ou subclasse no seletor acima.</p>`
              : s.classSkills.map((cl, i) => `
              <div class="p-2.5 rounded bg-grimoire-950 border border-cyan-500/40 flex gap-2.5 items-start">
                ${renderSheetSkillIconSlot('classSkills', i, cl.icon, '#38bdf8', '⚔️')}
                <div class="flex-1 min-w-0 space-y-1.5">
                  <div class="flex items-center gap-1.5">
                    <input type="text" value="${esc(cl.name)}" oninput="updateSheetListItem('classSkills', ${i}, 'name', this.value)" placeholder="Nome da Habilidade de Classe" class="sheet-input flex-1 min-w-0 font-bold text-cyan-200" />
                    <select onchange="updateSheetListItem('classSkills', ${i}, 'rank', this.value)" class="sheet-input text-[10px] font-mono text-amber-300">
                      ${['F','E','D','C','B','A','S'].map(rk => `<option value="${rk}" ${cl.rank === rk ? 'selected' : ''}>${rk}</option>`).join('')}
                    </select>
                    ${renderListMoveButtons('classSkills', i, s.classSkills.length)}
                    <button type="button" onclick="removeSheetListItem('classSkills', ${i})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                  </div>
                  ${renderExpandableSheetTextarea(cl.desc, `updateSheetListItem('classSkills', ${i}, 'desc', this.value)`, 'Descrição, custos e efeitos...', 2, 'text-[11px]')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- BLOCO 6: SLOTS DE TÉCNICAS E MAGIAS -->
      <div id="sheet-sec-slots" class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <!-- SLOTS DE TÉCNICAS -->
        <div class="mmo-window overflow-hidden">
          <div class="px-4 py-2.5 mmo-titlebar flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-display font-bold text-xs sm:text-sm text-rose-300 uppercase tracking-wider">🗡️ Slots de Técnicas (${s.techniques.length})</span>
              <p id="slots-des-summary" class="text-[10px] font-mono text-slate-400">
                Bônus por Destreza (${s.attributes.DES}): ${desExtras.length > 0 ? desExtras.map(r => `+1 Rank ${r}`).join(', ') : 'Nenhum extra (DES < 10)'}
              </p>
              ${renderSlotsBudgetLine(s, 'tech')}
            </div>
            <button type="button" onclick="addSheetListItem('techniques', { name: '', rank: 'E', costPA: '2', costMP: '0', sources: '', icon: '', desc: '' })" class="px-2.5 py-1 rounded mmo-btn text-rose-200 text-xs font-bold cursor-pointer no-print">
              ＋ Slot Técnica
            </button>
          </div>
          <div class="p-3.5 space-y-3 text-xs">
            ${s.techniques.length === 0
              ? `<p class="text-slate-400 italic text-center py-4">Nenhum slot de Técnica alocado.</p>`
              : s.techniques.map((t, i) => `
                <div class="skill-card rounded p-3 border-rose-500/40 flex gap-3 items-start">
                  ${renderSheetSkillIconSlot('techniques', i, t.icon, '#fb7185', '🗡️')}
                  <div class="flex-1 min-w-0 space-y-2">
                    <div class="flex items-center gap-2">
                      <span class="px-1.5 py-0.5 rounded bg-rose-950 border border-rose-500/50 font-mono text-[10px] text-rose-300 font-bold">#${i + 1}</span>
                      <input type="text" value="${esc(t.name)}" oninput="updateSheetListItem('techniques', ${i}, 'name', this.value)" placeholder="Nome da Técnica Criada" class="sheet-input flex-1 min-w-0 font-bold text-rose-200" />
                      <select onchange="updateSheetListItem('techniques', ${i}, 'rank', this.value)" class="sheet-input font-mono font-bold text-amber-300">
                        ${['F','E','D','C','B','A','S'].map(rk => `<option value="${rk}" ${t.rank === rk ? 'selected' : ''}>Rank ${rk}</option>`).join('')}
                      </select>
                      <button type="button" onclick="loadSkillIntoSimulator('technique', ${i})" class="px-2 py-1 rounded mmo-btn text-amber-300 text-[11px] font-bold cursor-pointer no-print" title="Carregar no Simulador de Rolagem & Custos">🎲</button>
                      <button type="button" onclick="removeSheetListItem('techniques', ${i})" class="px-2 py-1 rounded bg-red-950 border border-red-700 text-red-300 text-[11px] cursor-pointer no-print">🗑️</button>
                    </div>
                    <div class="grid grid-cols-3 gap-2 font-mono text-[11px]">
                      <div>
                        <label class="block text-[9px] text-slate-400">Custo PA</label>
                        <input type="text" value="${esc(t.costPA)}" oninput="updateSheetListItem('techniques', ${i}, 'costPA', this.value)" class="sheet-input w-full text-amber-300" />
                      </div>
                      <div>
                        <label class="block text-[9px] text-slate-400">Custo MP</label>
                        <input type="text" value="${esc(t.costMP)}" oninput="updateSheetListItem('techniques', ${i}, 'costMP', this.value)" class="sheet-input w-full text-cyan-300" />
                      </div>
                      <div>
                        <label class="block text-[9px] text-slate-400">Fontes Unidas</label>
                        <input type="text" value="${esc(t.sources)}" oninput="updateSheetListItem('techniques', ${i}, 'sources', this.value)" placeholder="Ex: Kan + Golpeador" class="sheet-input w-full" />
                      </div>
                    </div>
                    ${renderExpandableSheetTextarea(t.desc, `updateSheetListItem('techniques', ${i}, 'desc', this.value)`, 'Efeito da técnica, dano, alcance, condições...', 2, 'text-xs')}
                  </div>
                </div>
              `).join('')
            }
          </div>
        </div>

        <!-- SLOTS DE MAGIAS -->
        <div class="mmo-window overflow-hidden">
          <div class="px-4 py-2.5 mmo-titlebar flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-display font-bold text-xs sm:text-sm text-cyan-300 uppercase tracking-wider">🔮 Slots de Magias (${s.spells.length})</span>
              <p id="slots-con-summary" class="text-[10px] font-mono text-slate-400">
                Bônus por Conhecimento (${s.attributes.CON}): ${conExtras.length > 0 ? conExtras.map(r => `+1 Rank ${r}`).join(', ') : 'Nenhum extra (CON < 10)'}
              </p>
              ${renderSlotsBudgetLine(s, 'spell')}
            </div>
            <button type="button" onclick="addSheetListItem('spells', { name: '', rank: 'E', element: 'Neutro', costPA: '2', costMP: '2', sources: '', icon: '', desc: '' })" class="px-2.5 py-1 rounded mmo-btn text-cyan-200 text-xs font-bold cursor-pointer no-print">
              ＋ Slot Magia
            </button>
          </div>
          <div class="p-3.5 space-y-3 text-xs">
            ${s.spells.length === 0
              ? `<p class="text-slate-400 italic text-center py-4">Nenhum slot de Magia alocado.</p>`
              : s.spells.map((sp, i) => `
                <div class="skill-card rounded p-3 border-cyan-500/40 flex gap-3 items-start">
                  ${renderSheetSkillIconSlot('spells', i, sp.icon, '#38bdf8', '🔮')}
                  <div class="flex-1 min-w-0 space-y-2">
                    <div class="flex items-center gap-2">
                      <span class="px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-500/50 font-mono text-[10px] text-cyan-300 font-bold">#${i + 1}</span>
                      <input type="text" value="${esc(sp.name)}" oninput="updateSheetListItem('spells', ${i}, 'name', this.value)" placeholder="Nome da Magia Criada" class="sheet-input flex-1 min-w-0 font-bold text-cyan-200" />
                      <select onchange="updateSheetListItem('spells', ${i}, 'rank', this.value)" class="sheet-input font-mono font-bold text-amber-300">
                        ${['F','E','D','C','B','A','S'].map(rk => `<option value="${rk}" ${sp.rank === rk ? 'selected' : ''}>Rank ${rk}</option>`).join('')}
                      </select>
                      <button type="button" onclick="loadSkillIntoSimulator('spell', ${i})" class="px-2 py-1 rounded mmo-btn text-amber-300 text-[11px] font-bold cursor-pointer no-print" title="Carregar no Simulador de Rolagem & Custos">🎲</button>
                      <button type="button" onclick="removeSheetListItem('spells', ${i})" class="px-2 py-1 rounded bg-red-950 border border-red-700 text-red-300 text-[11px] cursor-pointer no-print">🗑️</button>
                    </div>
                    <div class="grid grid-cols-4 gap-2 font-mono text-[11px]">
                      <div>
                        <label class="block text-[9px] text-slate-400">Elemento</label>
                        <input type="text" value="${esc(sp.element)}" oninput="updateSheetListItem('spells', ${i}, 'element', this.value)" placeholder="Fogo..." class="sheet-input w-full text-emerald-300" />
                      </div>
                      <div>
                        <label class="block text-[9px] text-slate-400">Custo PA</label>
                        <input type="text" value="${esc(sp.costPA)}" oninput="updateSheetListItem('spells', ${i}, 'costPA', this.value)" class="sheet-input w-full text-amber-300" />
                      </div>
                      <div>
                        <label class="block text-[9px] text-slate-400">Custo MP</label>
                        <input type="text" value="${esc(sp.costMP)}" oninput="updateSheetListItem('spells', ${i}, 'costMP', this.value)" class="sheet-input w-full text-cyan-300" />
                      </div>
                      <div>
                        <label class="block text-[9px] text-slate-400">Fontes</label>
                        <input type="text" value="${esc(sp.sources)}" oninput="updateSheetListItem('spells', ${i}, 'sources', this.value)" placeholder="Eshar + Ruach" class="sheet-input w-full" />
                      </div>
                    </div>
                    ${renderExpandableSheetTextarea(sp.desc, `updateSheetListItem('spells', ${i}, 'desc', this.value)`, 'Efeito da magia, dano, área, duração...', 2, 'text-xs')}
                    ${renderSlotReserveHTML('spells', i, sp)}
                  </div>
                </div>
              `).join('')
            }
          </div>
        </div>
      </div>

      <!-- BLOCO 6.5: ATAQUES BÁSICOS (corpo + armas equipadas) -->
      ${renderBasicAttacksPanelHTML(s)}

      <!-- BLOCO 7: INVENTÁRIO ESTRUTURADO & ANOTAÇÕES -->
      <div id="sheet-sec-inventory" class="space-y-5">
        <div class="mmo-window-gold overflow-hidden">
          <div class="px-4 py-2.5 mmo-titlebar-gold flex flex-wrap items-center justify-between gap-2">
            <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase tracking-wider">🎒 Inventário &amp; Mochilas</span>
            <div class="flex flex-wrap items-center gap-2.5 text-[11px] font-mono">
              <span id="inventory-carry-badge" class="px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${carry.overloaded ? 'bg-rose-950 border-rose-500 text-rose-300' : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'}">
                Carga itens: ${carry.usedKg} / ${carry.maxKg} kg (${carry.attrKey})
              </span>
              <span class="text-slate-300">Moedas (B$): <input type="text" value="${esc(s.inventoryData.coins || '')}" oninput="updateInventoryMeta('coins', this.value)" placeholder="Ex: 150 B$" class="sheet-input w-28 text-amber-300 font-bold" /></span>
              <span class="text-emerald-300 flex items-center gap-1">⚖️ Mochila:
                <input type="text" value="${esc(s.inventoryData.bagWeight || '')}" oninput="updateInventoryMeta('bagWeight', this.value)" placeholder="Ex: 12 / 25 kg" class="sheet-input w-28 text-emerald-200 font-bold text-center" />
              </span>
              <button type="button" onclick="addInventoryExtraBag()" class="px-2.5 py-1 rounded mmo-btn text-emerald-200 text-[11px] font-bold cursor-pointer no-print" title="Adicionar outra bolsa, baú, veículo ou casa">
                ＋ Nova Mochila / Local
              </button>
              ${typeof openShopModal === 'function' ? `<button type="button" onclick="openShopModal()" class="px-2.5 py-1 rounded mmo-btn-gold text-[11px] font-bold cursor-pointer no-print" title="Comprar itens com as moedas da ficha">🏪 Loja</button>` : ''}
            </div>
          </div>
          ${typeof renderEffectsDatalist === 'function' ? renderEffectsDatalist() : ''}

          <div class="p-4 space-y-4 text-xs">
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <!-- Coluna 1: Inventário Livre -->
            <div class="p-3 rounded bg-grimoire-950 border border-cyan-500/40 space-y-2.5">
              <div class="flex items-center justify-between">
                <div>
                  <span class="font-display font-bold text-xs text-cyan-300 uppercase">🪶 Inventário Livre (Itens Leves / Bolsos)</span>
                  <p class="text-[10px] font-mono text-slate-400">Poções, pergaminhos, chaves, amuletos e consumíveis</p>
                </div>
                <button type="button" onclick="addInventoryFreeItem()" class="px-2.5 py-1 rounded mmo-btn text-cyan-200 text-[11px] font-bold cursor-pointer no-print">＋ Item Livre</button>
              </div>
              ${s.inventoryData.freeItems.length === 0
                ? `<p class="text-[11px] text-slate-500 italic py-2">Nenhum item livre cadastrado.</p>`
                : `<div class="space-y-2">
                    ${s.inventoryData.freeItems.map((it, idx) => `
                      <div class="p-2 rounded bg-grimoire-900 border border-slate-800 space-y-1.5">
                        <div class="flex items-center gap-1.5">
                          <input type="text" value="${esc(it.name)}" oninput="updateInventoryFreeItem(${idx}, 'name', this.value)" placeholder="Nome do item leve" class="sheet-input flex-1 min-w-0 font-semibold text-cyan-200" />
                          <input type="number" min="1" value="${it.qty}" oninput="updateInventoryFreeItem(${idx}, 'qty', Number(this.value))" title="Quantidade" class="sheet-input w-12 text-center font-mono" />
                          <input type="text" value="${esc(it.durability || '')}" oninput="updateInventoryFreeItem(${idx}, 'durability', this.value)" placeholder="Durab." class="sheet-input w-16 text-center font-mono text-amber-300" />
                          <button type="button" onclick="removeInventoryFreeItem(${idx})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                        </div>
                        <input type="text" value="${esc(it.notes || '')}" oninput="updateInventoryFreeItem(${idx}, 'notes', this.value)" placeholder="Efeito, cargas ou observação..." class="sheet-input w-full text-[11px] text-slate-300" />
                        ${typeof renderItemMechBar === 'function' ? renderItemMechBar('free', idx, it) : ''}
                      </div>
                    `).join('')}
                  </div>`
              }
            </div>

            <!-- Coluna 2: Equipamentos & Mochila Principal -->
            <div class="p-3 rounded bg-grimoire-950 border border-amber-500/40 space-y-2.5">
              <div class="flex items-center justify-between">
                <div>
                  <span class="font-display font-bold text-xs text-amber-300 uppercase">⚔️ Equipamentos &amp; Mochila Principal</span>
                  <p class="text-[10px] font-mono text-slate-400">Armas, armaduras, escudos, catalisadores e suprimentos</p>
                </div>
                <button type="button" onclick="addInventoryWeightedItem()" class="px-2.5 py-1 rounded mmo-btn text-amber-200 text-[11px] font-bold cursor-pointer no-print">＋ Equipamento</button>
              </div>
              ${s.inventoryData.weightedItems.length === 0
                ? `<p class="text-[11px] text-slate-500 italic py-2">Nenhuma arma, armadura ou equipamento cadastrado.</p>`
                : `<div class="space-y-2">
                    ${s.inventoryData.weightedItems.map((it, idx) => `
                      <div class="p-2 rounded bg-grimoire-900 border ${it.equipped ? 'border-rose-500/60' : 'border-slate-800'} space-y-1.5">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <button type="button" onclick="toggleInventoryEquipped('weightedItems', ${idx})" class="bw-equip-btn ${it.equipped ? 'is-on' : ''} no-print" title="${it.equipped ? 'Equipada: aparece em Ataques Básicos e no Simulador. Clique para guardar.' : 'Equipar (arma, catalisador, escudo...): vira um Ataque Básico no Simulador'}">${it.equipped ? '⚔️ Equipada' : '⚔️ Equipar'}</button>
                          <input type="text" value="${esc(it.name)}" oninput="updateInventoryWeightedItem(${idx}, 'name', this.value)" onchange="if (${Boolean(it.equipped)}) renderCharacterSheetView()" placeholder="Arma, Armadura, Catalisador..." class="sheet-input flex-1 min-w-[120px] font-semibold text-amber-200" />
                          <div class="flex items-center gap-1 font-mono text-[10px]">
                            <span class="text-slate-400">Qtd:</span>
                            <input type="number" min="1" value="${it.qty}" oninput="updateInventoryWeightedItem(${idx}, 'qty', Number(this.value))" class="sheet-input w-11 text-center" />
                            <span class="text-slate-400">Peso:</span>
                            <input type="text" value="${esc(it.weight ?? '')}" oninput="updateInventoryWeightedItem(${idx}, 'weight', this.value)" placeholder="Ex: 2kg" class="sheet-input w-16 text-center text-emerald-300" />
                          </div>
                          <input type="text" value="${esc(it.durability || '')}" oninput="updateInventoryWeightedItem(${idx}, 'durability', this.value)" placeholder="Durab." class="sheet-input w-16 text-center font-mono text-cyan-300" />
                          <button type="button" onclick="removeInventoryWeightedItem(${idx})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                        </div>
                        <input type="text" value="${esc(it.notes || '')}" oninput="updateInventoryWeightedItem(${idx}, 'notes', this.value)" placeholder="Dano, DEF, bônus ou propriedades..." class="sheet-input w-full text-[11px] text-slate-300" />
                        ${typeof renderItemMechBar === 'function' ? renderItemMechBar('weighted', idx, it) : ''}
                      </div>
                    `).join('')}
                  </div>`
              }
            </div>
            </div>

            <!-- Mochilas Extras, Veículos, Casas & Baús -->
            ${(s.inventoryData.extraBags || []).length > 0 ? `
              <div class="pt-3 border-t border-amber-500/30 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="font-display font-bold text-xs text-emerald-300 uppercase">🧳 Mochilas Extras, Veículos, Casas &amp; Depósitos (${s.inventoryData.extraBags.length})</span>
                </div>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  ${s.inventoryData.extraBags.map((bag, bIdx) => {
                    const bagKg = calcExtraBagWeightKg(bag);
                    return `
                      <div class="p-3 rounded bg-grimoire-950 border border-emerald-500/40 space-y-2.5 print-avoid-break">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <select onchange="updateInventoryExtraBagMeta(${bIdx}, 'icon', this.value)" class="sheet-input px-1.5 py-1 text-sm" title="Tipo de compartimento">
                            ${['🎒', '👜', '🧰', '🐎', '🛒', '🏠', '📦'].map(ic => `<option value="${ic}" ${(bag.icon || '🎒') === ic ? 'selected' : ''}>${ic}</option>`).join('')}
                          </select>
                          <input type="text" value="${esc(bag.name || '')}" oninput="updateInventoryExtraBagMeta(${bIdx}, 'name', this.value)" placeholder="Ex: Bolsa Extra, Carroça, Casa..." class="sheet-input flex-1 min-w-[120px] font-bold text-emerald-200" />
                          <span id="extra-bag-weight-${bIdx}" class="px-2 py-1 rounded bg-grimoire-900 border border-emerald-500/40 font-mono text-[10px] text-emerald-300 font-bold">
                            ${bag.maxWeight ? `${bagKg} / ${esc(bag.maxWeight)}` : `${bagKg} kg`}
                          </span>
                          <button type="button" onclick="addInventoryExtraBagItem(${bIdx})" class="px-2 py-1 rounded mmo-btn text-emerald-200 text-[11px] font-bold cursor-pointer no-print">＋ Item</button>
                          <button type="button" onclick="removeInventoryExtraBag(${bIdx})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print" title="Remover mochila/local">🗑️</button>
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-300">
                          <label class="flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" ${bag.countsCarry ? 'checked' : ''} onchange="updateInventoryExtraBagMeta(${bIdx}, 'countsCarry', this.checked)" />
                            <span>Carregada no corpo (somar na carga)</span>
                          </label>
                          <span class="flex items-center gap-1">Cap. Máx:
                            <input type="text" value="${esc(bag.maxWeight || '')}" oninput="updateInventoryExtraBagMeta(${bIdx}, 'maxWeight', this.value)" placeholder="Ex: 50 kg" class="sheet-input w-20 text-center text-[10px]" />
                          </span>
                        </div>
                        ${(!bag.items || bag.items.length === 0)
                          ? `<p class="text-[11px] text-slate-500 italic py-1.5">Compartimento vazio.</p>`
                          : `<div class="space-y-2">
                              ${bag.items.map((it, iIdx) => `
                                <div class="p-2 rounded bg-grimoire-900 border border-slate-800 space-y-1.5">
                                  <div class="flex flex-wrap items-center gap-1.5">
                                    <input type="text" value="${esc(it.name)}" oninput="updateInventoryExtraBagItem(${bIdx}, ${iIdx}, 'name', this.value)" placeholder="Nome do item..." class="sheet-input flex-1 min-w-[120px] font-semibold text-emerald-200" />
                                    <div class="flex items-center gap-1 font-mono text-[10px]">
                                      <span class="text-slate-400">Qtd:</span>
                                      <input type="number" min="1" value="${it.qty}" oninput="updateInventoryExtraBagItem(${bIdx}, ${iIdx}, 'qty', Number(this.value))" class="sheet-input w-11 text-center" />
                                      <span class="text-slate-400">Peso:</span>
                                      <input type="text" value="${esc(it.weight ?? '')}" oninput="updateInventoryExtraBagItem(${bIdx}, ${iIdx}, 'weight', this.value)" placeholder="0.5kg" class="sheet-input w-14 text-center text-emerald-300" />
                                    </div>
                                    <input type="text" value="${esc(it.durability || '')}" oninput="updateInventoryExtraBagItem(${bIdx}, ${iIdx}, 'durability', this.value)" placeholder="Durab." class="sheet-input w-14 text-center font-mono text-cyan-300" />
                                    <button type="button" onclick="removeInventoryExtraBagItem(${bIdx}, ${iIdx})" class="px-1.5 py-1 rounded bg-red-950 text-red-300 text-[10px] cursor-pointer no-print">✕</button>
                                  </div>
                                  <input type="text" value="${esc(it.notes || '')}" oninput="updateInventoryExtraBagItem(${bIdx}, ${iIdx}, 'notes', this.value)" placeholder="Quantidade, conteúdo, notas..." class="sheet-input w-full text-[11px] text-slate-300" />
                                  ${typeof renderItemMechBar === 'function' ? renderItemMechBar(`bag:${bIdx}`, iIdx, it) : ''}
                                </div>
                              `).join('')}
                            </div>`
                        }
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Anotações Gerais -->
        <div class="mmo-window overflow-hidden">
          <div class="px-4 py-2 mmo-titlebar">
            <span class="font-display font-bold text-xs text-slate-300 uppercase">📓 Anotações de Campanha, Idiomas &amp; Sequelas</span>
          </div>
          <div class="p-3.5">
            ${renderExpandableSheetTextarea(s.notes, "updateSheetField('notes', this.value)", 'Idiomas conhecidos, aliados, pactos, contratos e anotações de sessão...', 4, 'text-xs leading-relaxed')}
          </div>
        </div>
      </div>

      <!-- BLOCO 8: BACKGROUND & HISTÓRIA -->
      <div id="sheet-sec-story" class="mmo-window-gold overflow-hidden">
        <div class="px-4 py-2.5 mmo-titlebar-gold flex items-center justify-between">
          <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase tracking-wider">📖 Background &amp; História do Personagem</span>
          <span class="font-mono text-[10px] text-amber-200/75">CRÔNICAS PESSOAIS</span>
        </div>
        <div class="p-4">
          ${renderExpandableSheetTextarea(s.background || '', "updateSheetField('background', this.value)", 'Escreva aqui a história completa do seu personagem... (arraste o canto inferior para expandir mais)', 10, 'font-lore text-base leading-relaxed p-3 bw-story-textarea')}
          ${renderStoryGalleryHTML(s)}
        </div>
      </div>

    </div>
  `;
  autoResizeAllTextareas();
  syncStickyHeaderOffset();
}
