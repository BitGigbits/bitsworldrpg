// =========================================================================
// WIZARD DE CRIAÇÃO DE FICHA (REGRAS OFICIAIS: MÁX NV 20, SEM PONTOS/NÍVEL)
// =========================================================================
let wizardStep = 1;
let wizardData = null;
let wizardDraftOffer = null; // rascunho anterior oferecido no passo 1
const WIZARD_DRAFT_KEY = 'bits_world_wizard_draft_v1';

// ---- Rascunho automático: fechar o Wizard (ou a aba) não perde o personagem ----
function saveWizardDraft() {
  if (!wizardData) return;
  if (wizardDraftOffer) {
    // Enquanto o rascunho antigo é oferecido ele não é sobrescrito; avançar de passo = começar um novo
    if (wizardStep === 1) return;
    wizardDraftOffer = null;
  }
  try { localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify({ step: wizardStep, data: wizardData, at: Date.now() })); } catch (e) { bwDiagLog('wizard', 'Não consegui salvar o rascunho do Wizard', e, 'aviso'); }
}

function loadWizardDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(WIZARD_DRAFT_KEY) || 'null');
    return d && d.data && (String(d.data.name || '').trim() || d.step > 1) ? d : null;
  } catch (e) { return null; }
}

function clearWizardDraft() {
  try { localStorage.removeItem(WIZARD_DRAFT_KEY); } catch (e) { bwDiagLog('wizard', 'Não consegui apagar o rascunho do Wizard', e, 'info'); }
  wizardDraftOffer = null;
}

function resumeWizardDraft() {
  if (!wizardDraftOffer) return;
  wizardData = { ...createWizardDefaults(), ...wizardDraftOffer.data, gmOverride: false };
  wizardStep = Math.min(6, Math.max(1, Number(wizardDraftOffer.step) || 1));
  wizardDraftOffer = null;
  renderWizardStep();
  showToast('📝 Rascunho do Wizard recuperado.', 'success');
}

function discardWizardDraft() {
  clearWizardDraft();
  renderWizardStep();
}

function openWizardModal() {
  wizardDraftOffer = loadWizardDraft();
  wizardStep = 1;
  wizardData = createWizardDefaults();
  const modal = document.getElementById('wizard-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  renderWizardStep();
}

function createWizardDefaults() {
  const catalog = getGrimoireCatalog();
  const nonUndeadRaces = catalog.races.filter(r => !isUndeadRace(r));
  const hasExistingNamedChar = Boolean((playerSheet.info.name || '').trim());
  return {
    createInNewSlot: hasExistingNamedChar,
    name: hasExistingNamedChar ? '' : (playerSheet.info.name || ''),
    player: playerSheet.info.player || '',
    sex: '',
    age: '',
    height: '',
    work: '',
    bond: '',
    goals: '',
    personality: '',
    raceId: catalog.races[0]?.id || '',
    subraceIdx: '',
    baseRaceId: nonUndeadRaces[0]?.id || 'raca-humano',
    classId: catalog.classes[0]?.id || '',
    allocations: { FOR: 8, VIT: 5, AGI: 5, DES: 8, INT: 3, MEN: 3, CON: 1, SOR: 1 },
    socialDice: null,        // rolado no passo 2 (5x d4)
    socialHigh: [],          // os 3 que ficam com 1d4+1
    socialRerolled: false,   // a rerrolagem de 1 dado já foi usada
    socialBonusPicks: [],    // onde vão os pontos sociais da raça
    undeadSwing: null,       // Morto-Vivo: { up, down } do +2/−2 aleatório
    undeadLostTraits: [],    // Morto-Vivo: traços da raça original perdidos (sem trava)
    undeadLostText: '',
    birthResists: ['fogo'],
    birthWeaknesses: ['agua'],
    selectedAdvantageIdx: -1,
    selectedComps: WIZ_CREATION_COMP_LEVELS.map(level => ({ idx: -1, level })),
    classCompPicks: [],
    raceCompPicks: [],
    firstClassCtrl: [],
    classChoiceExtra: { ctrl: [], resist: [], masteryUp: '' },
    classAdvantages: [],
    selectedMasteries: [],
    selectedSources: [],
    selectedRaceChoiceSkillIdx: '',
    selectedClassChoiceSkillIdx: '',
    gmOverride: false
  };
}

// =========================================================================
// REGRAS E VALIDAÇÃO: vivem em charbuild.js (compartilhadas com o Gerador).
// Aqui ficam só atalhos que aplicam as regras às escolhas do Wizard.
// =========================================================================
function getWizardStepIssues(step) {
  return getCreationIssues(wizardData, step);
}

function getWizardAllIssues() {
  return getCreationAllIssues(wizardData);
}

function renderWizardIssuesBox(step) {
  const issues = step === 6 ? getWizardAllIssues(5) : getWizardStepIssues(step).map(msg => ({ step, msg }));
  const gm = typeof isGMMode !== 'undefined' && isGMMode;
  if (!issues.length) {
    return `<div class="bw-wiz-ok">✅ Tudo de acordo com as regras${step === 6 ? ' — pode finalizar!' : ' neste passo.'}</div>`;
  }
  return `
    <div class="bw-wiz-issues">
      <strong>⚠️ Ainda fora das regras do sistema:</strong>
      <ul>${issues.map(i => `<li>${step === 6 ? `<em>Passo ${i.step}:</em> ` : ''}${esc(i.msg)}</li>`).join('')}</ul>
      <label class="bw-wiz-gm ${gm ? '' : 'is-disabled'}" title="${gm ? '' : 'Desbloqueie o Modo Mestre para liberar'}">
        <input type="checkbox" ${wizardData.gmOverride ? 'checked' : ''} ${gm ? '' : 'disabled'} onchange="wizardData.gmOverride = this.checked; renderWizardStep();" />
        👑 Mestre libera seguir mesmo assim ${gm ? '' : '(requer Modo Mestre)'}
      </label>
    </div>`;
}

function closeWizardModal() {
  const modal = document.getElementById('wizard-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function goToWizardStep(step) {
  const target = Math.min(6, Math.max(1, step));
  if (target > wizardStep && !wizardData.gmOverride) {
    for (let st = wizardStep; st < target; st++) {
      const issues = getWizardStepIssues(st);
      if (issues.length) {
        wizardStep = st;
        renderWizardStep();
        showToast(`⚠️ Passo ${st}: ${issues[0]}`, 'warning');
        return;
      }
    }
  }
  wizardStep = target;
  renderWizardStep();
}

function prevWizardStep() {
  if (wizardStep > 1) {
    wizardStep--;
    renderWizardStep();
  }
}

function nextWizardStep() {
  if (!wizardData.gmOverride) {
    const issues = wizardStep === 6 ? getWizardAllIssues(5).map(i => `Passo ${i.step}: ${i.msg}`) : getWizardStepIssues(wizardStep);
    if (issues.length) {
      showToast(`⚠️ ${issues[0]}${issues.length > 1 ? ` (+${issues.length - 1})` : ''}`, 'warning');
      renderWizardStep();
      return;
    }
  }
  if (wizardStep < 6) {
    wizardStep++;
    renderWizardStep();
  } else {
    finalizeWizardCharacter();
  }
}

// Sociais: rola os 5 d4 uma vez (de novo só com o Modo Mestre), 1 rerrolagem de um dado
function rollWizardSocialStats() {
  const gm = typeof isGMMode !== 'undefined' && isGMMode;
  if (wizardData.socialDice && !gm) { showToast('Os dados sociais já foram rolados (só o Mestre rola de novo).', 'warning'); return; }
  wizardData.socialDice = rollSocialDice();
  wizardData.socialRerolled = false;
  saveWizardDraft();
  renderWizardStep();
  showToast(`🎲 d4 sociais: ${CHAR_SOCIAL_KEYS.map(k => wizardData.socialDice[k]).join(', ')}. Agora escolha os 3 que ganham +1.`, 'success');
}

// Morto-Vivo: +2/−2 aleatórios, rolados uma vez (de novo só com o Modo Mestre)
function rollWizardUndeadSwing() {
  const gm = typeof isGMMode !== 'undefined' && isGMMode;
  if (getUndeadAttrSwing(wizardData) && !gm) { showToast('O +2/−2 já foi rolado (só o Mestre rola de novo).', 'warning'); return; }
  wizardData.undeadSwing = rollUndeadAttrSwing();
  saveWizardDraft();
  renderWizardStep();
  showToast(`🎲 +2 em ${wizardData.undeadSwing.up}, −2 em ${wizardData.undeadSwing.down}.`, 'success');
}

function baseRaceInnateNames() {
  const catalog = getGrimoireCatalog();
  const base = resolveCreationRaces(catalog, wizardData).baseRaceObj;
  return (base?.skills || []).filter(sk => skillTypeOf(sk).includes('inata')).map(sk => sk.name);
}

function toggleWizardUndeadLost(name, on) {
  const list = getUndeadLostTraits(wizardData).filter(n => n !== name);
  if (on) list.push(name);
  wizardData.undeadLostTraits = list;
  renderWizardStep();
}

function rerollWizardSocialDie(k) {
  if (!wizardData.socialDice || wizardData.socialRerolled || !CHAR_SOCIAL_KEYS.includes(k)) return;
  const before = wizardData.socialDice[k];
  wizardData.socialDice = { ...wizardData.socialDice, [k]: d4() };
  wizardData.socialRerolled = true;
  saveWizardDraft();
  renderWizardStep();
  showToast(`🎲 Rerrolagem: ${before} → ${wizardData.socialDice[k]}.`, 'success');
}

function toggleWizardSocialHigh(k) {
  const high = (wizardData.socialHigh || []).filter(x => CHAR_SOCIAL_KEYS.includes(x));
  if (high.includes(k)) wizardData.socialHigh = high.filter(x => x !== k);
  else if (high.length < 3) wizardData.socialHigh = [...high, k];
  else { showToast('Já são 3 com +1: desmarque um antes.', 'warning'); return; }
  saveWizardDraft();
  renderWizardStep();
}

function setWizardSocialBonus(i, k) {
  if (!Array.isArray(wizardData.socialBonusPicks)) wizardData.socialBonusPicks = [];
  wizardData.socialBonusPicks[i] = k;
  saveWizardDraft();
  renderWizardStep();
}

function getWizardSelectedRaceObjects(catalog) {
  return resolveCreationRaces(catalog, wizardData);
}

function syncWizardBirthArrays(raceObj, subraceIdx, baseRaceObj) {
  const counts = getRaceBirthRollCounts(raceObj, subraceIdx, baseRaceObj);
  if (!Array.isArray(wizardData.birthResists)) wizardData.birthResists = [];
  if (!Array.isArray(wizardData.birthWeaknesses)) wizardData.birthWeaknesses = [];
  while (wizardData.birthResists.length < counts.resist) {
    wizardData.birthResists.push(BASE_ELEMENTS_LIST[wizardData.birthResists.length % BASE_ELEMENTS_LIST.length].id);
  }
  if (wizardData.birthResists.length > counts.resist) {
    wizardData.birthResists = wizardData.birthResists.slice(0, counts.resist);
  }
  while (wizardData.birthWeaknesses.length < counts.weakness) {
    wizardData.birthWeaknesses.push(BASE_ELEMENTS_LIST[(wizardData.birthWeaknesses.length + 1) % BASE_ELEMENTS_LIST.length].id);
  }
  if (wizardData.birthWeaknesses.length > counts.weakness) {
    wizardData.birthWeaknesses = wizardData.birthWeaknesses.slice(0, counts.weakness);
  }
  return counts;
}

function rollWizardBirthElements() {
  const catalog = getGrimoireCatalog();
  const { raceObj, baseRaceObj } = getWizardSelectedRaceObjects(catalog);
  const counts = getRaceBirthRollCounts(raceObj, wizardData.subraceIdx, baseRaceObj);

  wizardData.birthResists = [];
  for (let i = 0; i < counts.resist; i++) {
    const idx = Math.floor(Math.random() * BASE_ELEMENTS_LIST.length);
    wizardData.birthResists.push(BASE_ELEMENTS_LIST[idx].id);
  }

  wizardData.birthWeaknesses = [];
  for (let i = 0; i < counts.weakness; i++) {
    const idx = Math.floor(Math.random() * BASE_ELEMENTS_LIST.length);
    wizardData.birthWeaknesses.push(BASE_ELEMENTS_LIST[idx].id);
  }

  renderWizardStep();
  const resNames = wizardData.birthResists.map(id => BASE_ELEMENTS_LIST.find(e => e.id === id)?.name || id).join(', ') || 'Nenhuma';
  const weakNames = wizardData.birthWeaknesses.map(id => BASE_ELEMENTS_LIST.find(e => e.id === id)?.name || id).join(', ') || 'Nenhuma';
  showToast(`🎲 Nascença (${counts.resist}R / ${counts.weakness}F): Resist. [${resNames}] • Fraq. [${weakNames}]!`, 'success');
}

const WIZ_SOCIAL_LABELS = CHAR_SOCIAL_LABELS;

function renderWizardSocialBlock(catalog) {
  const races = resolveCreationRaces(catalog, wizardData);
  const sp = getRacialSocialPoints(races, getCreationChoiceSkill(wizardData, races, 'race'));
  const dice = wizardData.socialDice;
  const high = wizardData.socialHigh || [];
  const gm = typeof isGMMode !== 'undefined' && isGMMode;
  const final = computeCreationSocial(wizardData, races);
  const keyOpts = (sel) => CHAR_SOCIAL_KEYS.filter(k => !sp.blocked.includes(k))
    .map(k => `<option value="${k}" ${sel === k ? 'selected' : ''}>${WIZ_SOCIAL_LABELS[k]}</option>`).join('');
  const rollBtn = !dice || gm
    ? `<button type="button" onclick="rollWizardSocialStats()" class="px-3 py-1 rounded mmo-btn text-purple-200 text-xs font-bold cursor-pointer">🎲 ${dice ? 'Rolar de novo (Mestre)' : 'Rolar 5d4'}</button>`
    : `<span class="text-[10px] font-mono text-slate-400">${wizardData.socialRerolled ? 'Rerrolagem usada' : 'Pode rerrolar 1 dado (🔁)'}</span>`;
  return `
    <div class="p-3.5 rounded bg-grimoire-950 border border-purple-500/40 space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-display font-bold text-purple-300">🎭 Atributos Sociais: role 5d4 e marque os 3 que ficam com +1 (os outros 2 ficam com −2) • Máx. inicial +6</span>
        ${rollBtn}
      </div>
      ${dice ? `
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
          ${CHAR_SOCIAL_KEYS.map(k => {
            const isHigh = high.includes(k);
            return `
            <div class="p-2 rounded bg-grimoire-900 border ${isHigh ? 'border-emerald-500/60' : 'border-slate-800'} space-y-1 text-center">
              <div class="text-xs text-purple-200 font-bold">${WIZ_SOCIAL_LABELS[k]}</div>
              <div class="font-mono text-[11px] text-slate-300">d4 = <strong class="text-white">${dice[k]}</strong> ${isHigh ? '+1' : '−2'}
                ${!wizardData.socialRerolled ? `<button type="button" onclick="rerollWizardSocialDie('${k}')" title="Rerrolar este dado (1x)" class="ml-1 cursor-pointer">🔁</button>` : ''}
              </div>
              <label class="text-[10px] text-emerald-300 cursor-pointer"><input type="checkbox" ${isHigh ? 'checked' : ''} onchange="toggleWizardSocialHigh('${k}')" /> 1d4+1</label>
              <div class="pt-1 border-t border-slate-800 font-mono text-sm font-bold ${final[k] >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${formatMod(final[k])}</div>
            </div>`;
          }).join('')}
        </div>
        <p class="text-[10px] font-mono ${high.length === 3 ? 'text-emerald-300' : 'text-amber-300'}">Marcados com +1: ${high.length}/3</p>
      ` : `<p class="text-[11px] text-slate-400">Clique em "Rolar 5d4". Depois você escolhe quais 3 ficam com 1d4+1 e pode rerrolar 1 dado.</p>`}
      ${sp.count ? `
        <div class="p-2 rounded bg-grimoire-900 border border-amber-500/40 space-y-1.5">
          <p class="text-[11px] text-amber-200 font-bold">✨ ${sp.count} ponto(s) social(is) da raça${sp.blocked.length ? ` (${sp.blocked.map(k => `${CHAR_SOCIAL_LABELS[k]} fica fixa em ${formatMod(sp.fixed[k])}`).join(', ')})` : ''}: escolha onde vai cada um (pode repetir)</p>
          <div class="flex flex-wrap gap-2">
            ${Array.from({ length: sp.count }, (_, i) => `
              <select onchange="setWizardSocialBonus(${i}, this.value)" class="sheet-input text-xs text-amber-200">
                <option value="">-- +1 em --</option>${keyOpts((wizardData.socialBonusPicks || [])[i])}
              </select>`).join('')}
          </div>
        </div>` : ''}
    </div>`;
}

// Escolhas que a habilidade de classe pede (controle, resistências, maestria que sobe)
function setWizardClassExtra(kind, i, value) {
  if (!wizardData.classChoiceExtra || typeof wizardData.classChoiceExtra !== 'object') wizardData.classChoiceExtra = {};
  const x = wizardData.classChoiceExtra;
  if (kind === 'masteryUp') x.masteryUp = value;
  else { if (!Array.isArray(x[kind])) x[kind] = []; x[kind][i] = value; }
  saveWizardDraft();
  renderWizardStep();
}

function renderWizardClassChoiceExtras(catalog, classObj) {
  const races = resolveCreationRaces(catalog, wizardData);
  const fx = getClassChoiceEffect(wizardData, races, classObj);
  if (!fx.skill) return '';
  const x = (wizardData.classChoiceExtra && typeof wizardData.classChoiceExtra === 'object') ? wizardData.classChoiceExtra : {};
  const elOpts = (sel, disabled = []) => BASE_ELEMENTS_LIST.map(el => `<option value="${el.id}" ${sel === el.id ? 'selected' : ''} ${disabled.includes(el.id) && sel !== el.id ? 'disabled' : ''}>${el.icon} ${esc(el.name)}</option>`).join('');
  const parts = [];
  if (fx.ctrl) {
    parts.push(`<div class="space-y-1"><span class="block text-[10px] font-mono text-emerald-300">+${fx.ctrl.n} Controle Elemental${fx.ctrl.maxEls > 1 ? ` (até ${fx.ctrl.maxEls} elementos)` : ''}</span>
      <div class="flex flex-wrap gap-1.5">${Array.from({ length: fx.ctrl.n }, (_, i) => `
        <select onchange="setWizardClassExtra('ctrl', ${i}, this.value)" class="sheet-input text-xs text-emerald-200"><option value="">-- +1 em --</option>${elOpts((x.ctrl || [])[i])}</select>`).join('')}</div></div>`);
  }
  if (fx.resist) {
    parts.push(`<div class="space-y-1"><span class="block text-[10px] font-mono text-sky-300">Resistência em ${fx.resist.n} elemento(s) (só afinidade, sem Controle)</span>
      <div class="flex flex-wrap gap-1.5">${Array.from({ length: fx.resist.n }, (_, i) => `
        <select onchange="setWizardClassExtra('resist', ${i}, this.value)" class="sheet-input text-xs text-sky-200"><option value="">-- Resistência --</option>${elOpts((x.resist || [])[i], (x.resist || []).filter((_, j) => j !== i))}</select>`).join('')}</div></div>`);
  }
  if (fx.masteryUp) {
    const weap = (wizardData.selectedMasteries || []).map(i => catalog.masteries[i]).filter(m => m && isWeaponMastery(m));
    parts.push(`<div class="space-y-1"><span class="block text-[10px] font-mono text-amber-300">Maestria de arma que sobe para o Nível 2</span>
      <select onchange="setWizardClassExtra('masteryUp', 0, this.value)" class="sheet-input w-full text-xs text-amber-200"><option value="">${weap.length ? '-- Escolha --' : '(escolha uma maestria de arma acima)'}</option>
      ${weap.map(m => `<option value="${esc(m.name)}" ${wizNorm(x.masteryUp) === wizNorm(m.name) ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>`);
  }
  const auto = [];
  if (fx.attrs) auto.push(Object.entries(fx.attrs).map(([k, v]) => `${k} ${formatMod(v)}`).join(', '));
  if (fx.slots) auto.push(fx.slots.map(sl => `+1 slot de ${sl.kind === 'tech' ? 'Técnica' : 'Magia'} Rank ${sl.rank}`).join(', '));
  if (fx.superior) auto.push(fx.superior.map(sp => `+${sp.control} Controle em ${sp.name} (Elemento Superior)`).join(', '));
  if (fx.advantage) auto.push(`Vantagem ${fx.advantage}`);
  if (fx.extraWeaponMasteries) auto.push(`+${fx.extraWeaponMasteries} maestrias de arma (acima)`);
  if (/def base em/i.test(fx.skill.desc || '')) auto.push('DEF base +1');
  if (auto.length) parts.push(`<p class="text-[10px] text-emerald-300">✓ Automático: ${esc(auto.join(' • '))}</p>`);
  return parts.length ? `<div class="mt-1.5 p-2 rounded bg-grimoire-900 border border-emerald-500/30 space-y-1.5">${parts.join('')}</div>` : '';
}

function renderWizardStep() {
  const catalog = getGrimoireCatalog();
  const { raceObj, baseRaceObj } = getWizardSelectedRaceObjects(catalog);
  const classObj = catalog.classes.find(c => c.id === wizardData.classId) || catalog.classes[0];
  const raceBonuses = getCombinedRaceBonuses(raceObj, wizardData.subraceIdx, baseRaceObj);
  const classBonuses = getParsedClassBonuses(classObj);
  const birthCounts = syncWizardBirthArrays(raceObj, wizardData.subraceIdx, baseRaceObj);

  const stepNames = [
    'Passo 1 de 6 • Identidade, Raça, Classe e Antecedentes',
    'Passo 2 de 6 • Atributos Primários (+8/+8/+5/+5/+3/+3/+1/+1) & Sociais',
    `Passo 3 de 6 • Nascença Elemental (${birthCounts.resist} Resist. & ${birthCounts.weakness} Fraq. + Raça)`,
    'Passo 4 de 6 • Vantagens & Competências (2 Amadoras, 3 Iniciantes + Classe)',
    'Passo 5 de 6 • Maestrias Iniciais, Habilidades Fonte & Poderes de Raça/Classe',
    'Passo 6 de 6 • Revisão Final & Geração Automática da Ficha'
  ];
  document.getElementById('wizard-step-subtitle').textContent = stepNames[wizardStep - 1];

  for (let i = 1; i <= 6; i++) {
    const tab = document.getElementById(`wiz-tab-${i}`);
    if (tab) {
      tab.className = i === wizardStep
        ? 'py-1 px-1 rounded border border-emerald-400 bg-emerald-950 text-emerald-200 font-bold cursor-pointer'
        : i < wizardStep
          ? 'py-1 px-1 rounded border border-amber-500/40 bg-amber-950/30 text-amber-300 cursor-pointer'
          : 'py-1 px-1 rounded border border-slate-800 bg-grimoire-900 text-slate-500 cursor-pointer';
    }
  }

  const classRules = getCreationClassRules(classObj, catalog, wizardData);
  ensureCreationArrays(wizardData, classRules);
  document.getElementById('wiz-prev-btn').disabled = wizardStep === 1;
  document.getElementById('wiz-next-btn').textContent = wizardStep === 6 ? '✨ Finalizar e Preencher Ficha!' : 'Próximo →';

  const body = document.getElementById('wizard-body');

  if (wizardStep === 1) {
    body.innerHTML = `
      <div class="space-y-4">
        ${wizardDraftOffer ? `
          <div class="bw-wiz-draft">
            <span>📝 Há um rascunho salvo${wizardDraftOffer.data.name ? ` de <strong>${esc(wizardDraftOffer.data.name)}</strong>` : ''} (parou no passo ${Number(wizardDraftOffer.step) || 1}).</span>
            <span class="bw-wiz-draft-actions">
              <button type="button" onclick="resumeWizardDraft()" class="bw-wiz-draft-yes">Continuar rascunho</button>
              <button type="button" onclick="discardWizardDraft()" class="bw-wiz-draft-no">Descartar</button>
            </span>
          </div>` : ''}
        <div class="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div class="col-span-2 sm:col-span-3">
            <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Nome do Personagem *</label>
            <input type="text" value="${esc(wizardData.name)}" oninput="wizardData.name = this.value; saveWizardDraft();" placeholder="Ex: Arthur Pendragon" class="sheet-input w-full" />
          </div>
          <div class="col-span-2 sm:col-span-3">
            <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Jogador</label>
            <input type="text" value="${esc(wizardData.player)}" oninput="wizardData.player = this.value; saveWizardDraft();" placeholder="Seu nome" class="sheet-input w-full" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-[10px] font-mono uppercase text-pink-300 mb-1">Sexo</label>
            <input type="text" value="${esc(wizardData.sex)}" oninput="wizardData.sex = this.value; saveWizardDraft();" placeholder="Ex: Masculino" class="sheet-input w-full" />
          </div>
          <div class="sm:col-span-2">
            <label class="block text-[10px] font-mono uppercase text-pink-300 mb-1">Idade</label>
            <input type="text" value="${esc(wizardData.age)}" oninput="wizardData.age = this.value; saveWizardDraft();" placeholder="Ex: 21 anos" class="sheet-input w-full" />
          </div>
          <div class="col-span-2 sm:col-span-2">
            <label class="block text-[10px] font-mono uppercase text-pink-300 mb-1">Altura</label>
            <input type="text" value="${esc(wizardData.height)}" oninput="wizardData.height = this.value; saveWizardDraft();" placeholder="Ex: 1,75m" class="sheet-input w-full" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="p-3.5 rounded bg-grimoire-950 border border-purple-500/50 space-y-2.5">
            <label class="block text-xs font-display font-bold text-purple-300">🧬 1. Escolha sua Raça</label>
            <select onchange="wizardData.raceId = this.value; wizardData.subraceIdx = ''; wizardData.selectedRaceChoiceSkillIdx = ''; renderWizardStep();" class="sheet-input w-full font-bold text-purple-200">
              ${catalog.races.map(r => `<option value="${esc(r.id)}" ${r.id === wizardData.raceId ? 'selected' : ''}>${esc(iconText(r.icon, '🧬'))} ${esc(r.title)} (${esc(r.category || 'Raça')})</option>`).join('')}
            </select>
            ${isUndeadRace(raceObj) ? `
              <div class="p-2.5 rounded bg-rose-950/40 border border-rose-500/50 space-y-1.5">
                <label class="block text-[10px] font-mono uppercase text-rose-300 font-bold">💀 Raça Original (Base do Morto-Vivo) *</label>
                <select onchange="wizardData.baseRaceId = this.value; wizardData.selectedRaceChoiceSkillIdx = ''; wizardData.undeadLostTraits = []; renderWizardStep();" class="sheet-input w-full text-rose-200 font-semibold">
                  ${catalog.races.filter(r => !isUndeadRace(r)).map(r => `<option value="${esc(r.id)}" ${r.id === wizardData.baseRaceId ? 'selected' : ''}>${esc(iconText(r.icon, '🧬'))} ${esc(r.title)}</option>`).join('')}
                </select>
                <p class="text-[10px] text-slate-300">Herda automaticamente os atributos base, afinidades e traços da raça original somados aos modificadores da sub-raça de Morto-Vivo.</p>
                ${(() => {
                  const inherited = (baseRaceObj?.skills || []).filter(sk => skillTypeOf(sk).includes('inata'));
                  const lost = getUndeadLostTraits(wizardData);
                  const n = lost.length + (String(wizardData.undeadLostText || '').trim() ? 1 : 0);
                  return `
                  <div class="pt-1.5 border-t border-rose-500/30 space-y-1">
                    <span class="block text-[10px] font-mono uppercase text-rose-300 font-bold">🦴 Traços perdidos (até 3, a critério do Mestre)</span>
                    <p class="text-[10px] text-slate-400">Ao virar Morto-Vivo, perde até 3 traços da raça original: habilidades, aparência ou características simples. Não é obrigatório nem travado.</p>
                    ${inherited.map((sk, i) => `<label class="flex items-center gap-1.5 text-[11px] text-slate-200 cursor-pointer"><input type="checkbox" ${lost.includes(sk.name) ? 'checked' : ''} onchange="toggleWizardUndeadLost((baseRaceInnateNames())[${i}], this.checked)" /> ${esc(sk.name)}</label>`).join('')}
                    <input type="text" value="${esc(wizardData.undeadLostText || '')}" onchange="wizardData.undeadLostText = this.value; renderWizardStep();" placeholder="Outros traços perdidos (ex.: pele, olhos, voz...)" class="sheet-input w-full text-[11px]" />
                    ${n > 3 ? `<p class="text-[10px] text-amber-300">⚠ ${n} traços marcados — o normal é até 3 (o Mestre decide).</p>` : ''}
                  </div>`;
                })()}
              </div>
            ` : ''}
            ${raceObj && raceObj.subraces && raceObj.subraces.length > 0 ? `
              <div>
                <label class="block text-[10px] font-mono uppercase text-purple-300 mb-1">Sub-Raça / Variante</label>
                <select onchange="wizardData.subraceIdx = this.value; wizardData.selectedRaceChoiceSkillIdx = ''; renderWizardStep();" class="sheet-input w-full text-purple-200">
                  <option value="">${isSubraceOptional(raceObj) ? `Nenhuma (${esc(raceObj.title)} comum)` : '-- Escolha uma Sub-Raça --'}</option>
                  ${raceObj.subraces.map((sr, idx) => `<option value="${idx}" ${String(wizardData.subraceIdx) === String(idx) ? 'selected' : ''}>${esc(sr.name)}</option>`).join('')}
                </select>
              </div>
            ` : ''}
            ${raceObj ? `
              <div class="p-2.5 rounded bg-grimoire-900 border border-slate-800 text-[11px] space-y-1">
                <p class="text-cyan-300 font-mono">${esc(raceObj.subtitle)}</p>
                <p class="text-slate-300">${esc(raceObj.summary)}</p>
                <div class="pt-1 border-t border-slate-800/80 text-[10px] font-mono text-emerald-300">
                  Bônus Raciais Ativos: HP ${raceBonuses.HP >= 0 ? '+'+raceBonuses.HP : raceBonuses.HP} • MP ${raceBonuses.MP >= 0 ? '+'+raceBonuses.MP : raceBonuses.MP} • ${['FOR','VIT','AGI','DES','INT','MEN','CON','SOR'].filter(k => raceBonuses[k] !== 0).map(k => `${k} ${raceBonuses[k] > 0 ? '+'+raceBonuses[k] : raceBonuses[k]}`).join(', ') || 'Nenhum atributo extra'}
                </div>
              </div>
            ` : ''}
          </div>

          <div class="p-3.5 rounded bg-grimoire-950 border border-cyan-500/50 space-y-2.5">
            <label class="block text-xs font-display font-bold text-cyan-300">⚔️ 2. Escolha sua Classe Inicial (Nível 1)</label>
            <select onchange="wizardData.classId = this.value; wizardData.selectedClassChoiceSkillIdx = ''; renderWizardStep();" class="sheet-input w-full font-bold text-cyan-200">
              ${catalog.classes.map(c => `<option value="${esc(c.id)}" ${c.id === wizardData.classId ? 'selected' : ''}>${esc(iconText(c.icon, '⚔️'))} ${esc(c.title)} (${esc(c.category || 'Classe')})</option>`).join('')}
            </select>
            ${classObj ? `
              <div class="p-2.5 rounded bg-grimoire-900 border border-slate-800 text-[11px] space-y-1">
                <p class="text-amber-300 font-mono">${esc(classObj.subtitle)}</p>
                <p class="text-slate-300">${esc(classObj.summary)}</p>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Trabalho / Ofício Anterior</label>
            <input type="text" value="${esc(wizardData.work)}" oninput="wizardData.work = this.value" placeholder="Ex: Aprendiz de Ferreiro" class="sheet-input w-full" />
          </div>
          <div>
            <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Vínculo Principal</label>
            <input type="text" value="${esc(wizardData.bond)}" oninput="wizardData.bond = this.value" placeholder="Laço com aliado, mentor ou local" class="sheet-input w-full" />
          </div>
          <div>
            <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">Objetivo de Aventura</label>
            <input type="text" value="${esc(wizardData.goals)}" oninput="wizardData.goals = this.value" placeholder="O que busca em Bit's World?" class="sheet-input w-full" />
          </div>
        </div>
      </div>
    `;
  } else if (wizardStep === 2) {
    const attrKeys = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
    const allocValues = Object.values(wizardData.allocations).map(Number);
    const count8 = allocValues.filter(v => v === 8).length;
    const count5 = allocValues.filter(v => v === 5).length;
    const count3 = allocValues.filter(v => v === 3).length;
    const count1 = allocValues.filter(v => v === 1).length;
    const isValidDist = (count8 === 2 && count5 === 2 && count3 === 2 && count1 === 2);
    const swingOn = hasUndeadAttrSwing(resolveCreationRaces(catalog, wizardData));

    body.innerHTML = `
      <div class="space-y-4">
        <div class="p-3 rounded bg-grimoire-950 border border-amber-500/50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <strong class="text-amber-300 font-display">Regra Oficial de Atributos (Base 5):</strong>
            <p class="text-slate-300 text-[11px]">Distribua exatamente: <strong>dois +8</strong>, <strong>dois +5</strong>, <strong>dois +3</strong> e <strong>dois +1</strong>. Máximo = Base + 15.</p>
          </div>
          <span class="px-2.5 py-1 rounded font-mono text-[11px] font-bold ${isValidDist ? 'bg-emerald-950 border border-emerald-500 text-emerald-300' : 'bg-amber-950 border border-amber-500 text-amber-300'}">
            +8: ${count8}/2 • +5: ${count5}/2 • +3: ${count3}/2 • +1: ${count1}/2
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          ${attrKeys.map(k => {
            const rB = raceBonuses[k] || 0;
            const cB = classBonuses.attrs[k] || 0;
            const alloc = Number(wizardData.allocations[k]) || 1;
            const total = 5 + rB + cB + alloc;
            const maxAllowed = (5 + rB) + 15;
            const sw = swingOn ? getUndeadAttrSwing(wizardData) : null;
            const swD = sw ? (k === sw.up ? 2 : k === sw.down ? -2 : 0) : 0;
            const finalVal = Math.min(total, maxAllowed) + swD;
            const mod = calcBitsWorldModifier(finalVal);
            return `
              <div class="p-3 rounded bg-grimoire-950 border border-grimoire-border space-y-1.5 text-center">
                <div class="font-display font-bold text-sm text-amber-300">${k}</div>
                <div class="text-[10px] font-mono text-slate-400">
                  Base 5 ${rB !== 0 ? `| Raça ${rB > 0 ? '+'+rB : rB}` : ''} ${cB !== 0 ? `| Classe +${cB}` : ''} ${swD ? `| 🎲 ${swD > 0 ? '+' : ''}${swD}` : ''}
                </div>
                <select onchange="wizardData.allocations['${k}'] = Number(this.value); renderWizardStep();" class="sheet-input w-full text-center font-mono font-bold text-cyan-300">
                  ${[8, 5, 3, 1].map(opt => `<option value="${opt}" ${alloc === opt ? 'selected' : ''}>Alocar +${opt}</option>`).join('')}
                </select>
                <div class="pt-1 border-t border-slate-800 flex items-center justify-between font-mono text-xs">
                  <span class="text-white font-bold">Total: ${finalVal}</span>
                  <span class="${mod >= 0 ? 'text-emerald-400' : 'text-rose-400'} font-bold">${formatMod(mod)}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        ${swingOn ? (() => {
          const sw = getUndeadAttrSwing(wizardData);
          const gm = typeof isGMMode !== 'undefined' && isGMMode;
          return `
          <div class="p-3 rounded bg-rose-950/40 border border-rose-500/50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <strong class="text-rose-300 font-display">💀 Morto-Vivo: +2 em 1 atributo aleatório e −2 em outro</strong>
              <p class="text-[11px] text-slate-300">${sw ? `Resultado: <strong class="text-emerald-300">+2 ${sw.up}</strong> e <strong class="text-rose-300">−2 ${sw.down}</strong>.` : 'Role para descobrir quais atributos mudam.'}</p>
            </div>
            ${!sw || gm ? `<button type="button" onclick="rollWizardUndeadSwing()" class="px-3 py-1.5 rounded mmo-btn text-rose-200 font-bold cursor-pointer">🎲 ${sw ? 'Rolar de novo (Mestre)' : 'Rolar ±2'}</button>` : ''}
          </div>`;
        })() : ''}

        ${renderWizardSocialBlock(catalog)}
      </div>
    `;
  } else if (wizardStep === 3) {
    const fixedRaceAffs = getRaceAutomaticAffinities(raceObj, wizardData.subraceIdx, baseRaceObj);
    // Físico só aparece quando a raça dá afinidade física
    const affElems = fixedRaceAffs.fisico ? [...BASE_ELEMENTS_LIST, { id: 'fisico', name: 'Físico', icon: '🗡️', physical: true }] : BASE_ELEMENTS_LIST;
    const fixedEntries = affElems
      .filter(el => fixedRaceAffs[el.id] && (fixedRaceAffs[el.id].step !== 0 || fixedRaceAffs[el.id].control !== 0))
      .map(el => {
        const info = fixedRaceAffs[el.id];
        return `${el.icon} ${el.name}: ${stepToAffinityLabel(info.step)}${info.control ? ` (${info.control > 0 ? '+' + info.control : info.control} Ctrl)` : ''}`;
      });

    const previewMap = getRaceAutomaticAffinities(raceObj, wizardData.subraceIdx, baseRaceObj);
    applyBirthAffinities(previewMap, wizardData.birthResists, wizardData.birthWeaknesses);
    const finalNonNeutral = affElems
      .filter(el => previewMap[el.id] && (previewMap[el.id].step !== 0 || previewMap[el.id].control !== 0))
      .map(el => {
        const info = previewMap[el.id];
        const lbl = stepToAffinityLabel(info.step);
        const badgeCls = info.step < 0 ? 'bg-red-950 border-red-500 text-red-200' : info.step >= 3 ? 'bg-purple-950 border-purple-400 text-purple-200' : 'bg-emerald-950 border-emerald-500 text-emerald-200';
        return `<span class="px-2 py-0.5 rounded border text-[10px] font-mono ${badgeCls} inline-flex items-center gap-1">${el.physical ? el.icon : renderElementIconHTML(el, 13)} ${el.name}: ${lbl}${info.control ? ` (${info.control > 0 ? '+' + info.control : info.control})` : ''}</span>`;
      });

    const totalRolls = birthCounts.resist + birthCounts.weakness;
    body.innerHTML = `
      <div class="space-y-4">
        <div class="p-4 rounded bg-grimoire-950 border border-cyan-500/50 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="font-display font-bold text-sm text-cyan-300">🔥 Resistências &amp; Fraquezas de Nascença (${totalRolls}d10)</h4>
              <p class="text-xs text-slate-300">
                Para a raça <strong class="text-purple-300">${esc(raceObj?.title || 'Selecionada')}</strong>: role
                <strong class="text-emerald-300">${birthCounts.resist} Resistência(s) (+1 Controle)</strong> e
                <strong class="text-rose-300">${birthCounts.weakness} Fraqueza(s) (-1 Controle)</strong> na tabela dos 10 elementos básicos.
              </p>
            </div>
            ${totalRolls > 0 ? `
              <button type="button" onclick="rollWizardBirthElements()" class="px-3.5 py-2 rounded mmo-btn-gold text-xs font-bold cursor-pointer">
                🎲 Rolar ${totalRolls}d10 de Nascença
              </button>
            ` : ''}
          </div>

          <div class="p-2.5 rounded bg-grimoire-900 border border-slate-800 text-[11px] font-mono">
            <span class="text-amber-300 font-bold">🧬 Afinidades Fixas da Raça:</span>
            <span class="text-slate-300 ml-1">${fixedEntries.length > 0 ? fixedEntries.join(' • ') : 'Nenhuma afinidade fixa racial'}</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div class="p-3 rounded bg-emerald-950/30 border border-emerald-500/50 space-y-2">
              <label class="block text-xs font-mono font-bold text-emerald-300">
                🛡️ Resistências de Nascença (+1 Controle cada) — ${birthCounts.resist}x
              </label>
              ${birthCounts.resist === 0
                ? `<p class="text-[11px] text-slate-400 italic">Esta raça não rola resistências de nascença.</p>`
                : wizardData.birthResists.map((elId, idx) => `
                  <div class="space-y-1">
                    ${birthCounts.resist > 1 ? `<span class="block text-[10px] font-mono text-emerald-200/80">Resistência de Nascença #${idx + 1}</span>` : ''}
                    <select onchange="wizardData.birthResists[${idx}] = this.value; renderWizardStep();" class="sheet-input w-full text-emerald-200 font-bold">
                      ${BASE_ELEMENTS_LIST.map(el => `<option value="${el.id}" ${elId === el.id ? 'selected' : ''}>${el.icon} ${el.name}</option>`).join('')}
                    </select>
                  </div>
                `).join('')
              }
            </div>

            <div class="p-3 rounded bg-rose-950/30 border border-rose-500/50 space-y-2">
              <label class="block text-xs font-mono font-bold text-rose-300">
                ⚠️ Fraquezas de Nascença (-1 Controle cada) — ${birthCounts.weakness}x
              </label>
              ${birthCounts.weakness === 0
                ? `<p class="text-[11px] text-slate-400 italic">Esta raça não rola fraquezas de nascença.</p>`
                : wizardData.birthWeaknesses.map((elId, idx) => `
                  <div class="space-y-1">
                    ${birthCounts.weakness > 1 ? `<span class="block text-[10px] font-mono text-rose-200/80">Fraqueza de Nascença #${idx + 1}</span>` : ''}
                    <select onchange="wizardData.birthWeaknesses[${idx}] = this.value; renderWizardStep();" class="sheet-input w-full text-rose-200 font-bold">
                      ${BASE_ELEMENTS_LIST.map(el => `<option value="${el.id}" ${elId === el.id ? 'selected' : ''}>${el.icon} ${el.name}</option>`).join('')}
                    </select>
                  </div>
                `).join('')
              }
            </div>
          </div>

          <div class="p-2.5 rounded bg-grimoire-900 border border-cyan-500/30 space-y-1.5">
            <div class="text-[10px] font-mono uppercase text-cyan-300 font-bold">✨ Resultado Combinado na Ficha (Raça + Nascença):</div>
            <div class="flex flex-wrap gap-1.5">
              ${finalNonNeutral.length > 0 ? finalNonNeutral.join('') : '<span class="text-[11px] text-slate-400 italic">Todos os elementos em Neutro (anularam-se entre si).</span>'}
            </div>
          </div>

          <p class="text-[11px] font-mono text-amber-300/90">
            Nota: Resistência e Fraqueza no mesmo elemento se anulam; resistências repetidas acumulam até Resistência Superior (Rs) / Nulificação / Absorção.
          </p>
        </div>
      </div>
    `;
  } else if (wizardStep === 4) {
    const races4 = resolveCreationRaces(catalog, wizardData);
    fitRaceCreationArrays(wizardData, races4, catalog);
    const raceComp = getRaceCompetencyRules(races4, catalog);
    const nAmad = wizardData.selectedComps.filter(sc => sc.level === 2).length;
    const nIni = wizardData.selectedComps.length - nAmad;
    const advSelect = (current, onchangeJs, cats) => `
      <select onchange="${onchangeJs}; renderWizardStep();" class="sheet-input w-full text-purple-200 font-bold">
        <option value="-1">-- Escolha --</option>
        ${catalog.advantages.map((v, idx) => advantageFitsCats(v, cats) ? `<option value="${idx}" ${current === idx ? 'selected' : ''}>[${esc(v.category)}] ${esc(v.name)}</option>` : '').join('')}
      </select>
      ${catalog.advantages[current] ? `<p class="text-[11px] text-slate-300 bg-grimoire-900 p-2 rounded border border-slate-800">${esc(catalog.advantages[current].desc)}</p>` : ''}`;
    body.innerHTML = `
      <div class="space-y-4">
        <div class="p-3.5 rounded bg-grimoire-950 border border-purple-500/50 space-y-2">
          <label class="block text-xs font-display font-bold text-purple-300">🌟 Vantagem Inicial (1 Vantagem do Grimório)</label>
          ${advSelect(wizardData.selectedAdvantageIdx, 'wizardData.selectedAdvantageIdx = Number(this.value)', null)}
          ${classRules.advantageSlots.map((slot, i) => `
            <label class="block text-[11px] font-mono font-bold text-purple-300 pt-1">⚔️ ${esc(slot.label)} — ${slot.cats ? `apenas ${esc(slot.cats.join(' ou '))}` : 'livre'} (${esc(classObj?.title || '')})</label>
            ${advSelect(wizardData.classAdvantages[i], `wizardData.classAdvantages[${i}] = Number(this.value)`, slot.cats)}
          `).join('')}
        </div>

        <div class="p-3.5 rounded bg-grimoire-950 border border-cyan-500/50 space-y-2.5">
          <div>
            <h4 class="text-xs font-display font-bold text-cyan-300">🎯 Competências da Criação (${nAmad} Amadoras +2 e ${nIni} Iniciantes +1${raceComp.extraBeginner ? `, ${raceComp.extraBeginner} extra da raça` : ''})</h4>
            <p class="text-[11px] text-slate-400">Todas diferentes. Bônus de raça e classe somam por cima (máximo +4).</p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${wizardData.selectedComps.map((sc, slotIdx) => `
              <div class="p-2.5 rounded bg-grimoire-900 border border-slate-800 space-y-1">
                <label class="block text-[10px] font-mono text-amber-300">${slotIdx + 1}ª — ${sc.level === 2 ? 'Amadora (+2)' : 'Iniciante (+1)'}</label>
                <select onchange="wizardData.selectedComps[${slotIdx}].idx = Number(this.value); renderWizardStep();" class="sheet-input w-full text-xs text-cyan-200">
                  <option value="-1">-- Escolha --</option>
                  ${catalog.competencies.map((c, cIdx) => `<option value="${cIdx}" ${sc.idx === cIdx ? 'selected' : ''}>${esc(c.name)} (${c.attr})</option>`).join('')}
                </select>
              </div>
            `).join('')}
          </div>
        </div>

        ${raceComp.fixed.length || raceComp.choices.length ? `
          <div class="p-3.5 rounded bg-grimoire-950 border border-purple-500/50 space-y-2">
            <h4 class="text-xs font-display font-bold text-purple-300">🧬 Competências da Raça (${esc(races4.effectiveRace?.title || raceObj?.title || '')})</h4>
            ${raceComp.fixed.length ? `<p class="text-[11px] text-emerald-300">✓ Automático: ${raceComp.fixed.map(f => `${esc(f.name)} ${formatMod(f.level)}`).join(', ')}</p>` : ''}
            ${raceComp.choices.length ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${raceComp.choices.map((rc, i) => `
                <div class="space-y-1">
                  <label class="block text-[10px] font-mono text-amber-300">${formatMod(rc.level)} ${esc(rc.label)}</label>
                  <select onchange="wizardData.raceCompPicks[${i}] = this.value; renderWizardStep();" class="sheet-input w-full text-xs text-purple-200">
                    <option value="">-- Escolha --</option>
                    ${rc.options.map(o => `<option value="${esc(o.key)}" ${wizardData.raceCompPicks[i] === o.key ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}
                  </select>
                </div>`).join('')}
            </div>` : ''}
          </div>` : ''}

        ${classRules.compCount ? `
          <div class="p-3.5 rounded bg-grimoire-950 border border-amber-500/50 space-y-2.5">
            <h4 class="text-xs font-display font-bold text-amber-300">⚔️ Competências da Classe ${esc(classObj?.title || '')} (escolha ${classRules.compCount} para +1 nível)</h4>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${wizardData.classCompPicks.map((pick, i) => `
                <select onchange="wizardData.classCompPicks[${i}] = this.value; renderWizardStep();" class="sheet-input w-full text-xs text-amber-200">
                  <option value="">-- Competência da classe #${i + 1} --</option>
                  ${classRules.compOptions.map(op => {
                    const others = wizardData.classCompPicks.filter((p, j) => j !== i);
                    const usedSelf = others.filter(p => p === op.key).length;
                    const usedGroup = op.group ? others.filter(p => classRules.compOptions.find(o => o.key === p)?.group === op.group).length : 0;
                    const full = usedSelf >= op.max || (op.group && usedGroup >= (op.groupMax || op.max));
                    return `<option value="${esc(op.key)}" ${pick === op.key ? 'selected' : ''} ${full && pick !== op.key ? 'disabled' : ''}>${esc(op.name)}${op.max > 1 ? ` (até ${op.max}x)` : ''}${full && pick !== op.key ? ' — já escolhida' : ''}</option>`;
                  }).join('')}
                </select>
              `).join('')}
            </div>
            <p class="text-[10px] text-slate-400">Controle Elemental escolhido aqui soma no controle daquele elemento (tabela de Elementos), junto com raça e nascença. Máximo +4.</p>
          </div>` : ''}

        ${(() => {
          const fcb = getFirstClassBonus(classObj);
          if (!fcb.text) return '';
          if (!Array.isArray(wizardData.firstClassCtrl)) wizardData.firstClassCtrl = [];
          return `
          <div class="p-3.5 rounded bg-grimoire-950 border border-emerald-500/50 space-y-2">
            <h4 class="text-xs font-display font-bold text-emerald-300">🏅 ${esc(fcb.text)}</h4>
            ${fcb.ctrlDistinct ? `<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              ${Array.from({ length: fcb.ctrlDistinct }, (_, i) => `
                <select onchange="wizardData.firstClassCtrl[${i}] = this.value; renderWizardStep();" class="sheet-input w-full text-xs text-emerald-200">
                  <option value="">-- +1 Controle em --</option>
                  ${BASE_ELEMENTS_LIST.map(el => {
                    const usedElsewhere = wizardData.firstClassCtrl.some((x, j) => j !== i && x === el.id);
                    return `<option value="${el.id}" ${wizardData.firstClassCtrl[i] === el.id ? 'selected' : ''} ${usedElsewhere ? 'disabled' : ''}>${el.icon} ${esc(el.name)}</option>`;
                  }).join('')}
                </select>`).join('')}
            </div>` : `<p class="text-[11px] text-slate-400">Aplicado automaticamente na ficha.</p>`}
          </div>`;
        })()}
      </div>
    `;
  } else if (wizardStep === 5) {
    const { subraceObj } = getWizardSelectedRaceObjects(catalog);
    const raceLists = getRaceSkillLists(raceObj, subraceObj, baseRaceObj);
    const classLists = getClassSkillLists(classObj);
    const raceInnateSkills = raceLists.innate;
    const raceChoiceSkills = raceLists.choice;
    const classInnateSkills = classLists.innate;
    const classChoiceSkills = classLists.choice;

    // Índice que ficou de outra raça/classe: volta para "não escolhido" (a validação pede a escolha)
    if (!getCreationChoiceSkill(wizardData, resolveCreationRaces(catalog, wizardData), 'race')) wizardData.selectedRaceChoiceSkillIdx = '';
    if (!getCreationChoiceSkill(wizardData, null, 'class', classObj)) wizardData.selectedClassChoiceSkillIdx = '';
    const raceChoiceSel = wizardData.selectedRaceChoiceSkillIdx === '' ? -1 : Number(wizardData.selectedRaceChoiceSkillIdx);
    const classChoiceSel = wizardData.selectedClassChoiceSkillIdx === '' ? -1 : Number(wizardData.selectedClassChoiceSkillIdx);
    const raceSkSel = raceChoiceSkills[raceChoiceSel];
    const altaSoc = Number(bwFxOfSkill(raceSkSel).socialPoints) || 0; // efeito "🗣️ Pontos Sociais" da habilidade racial

    const totalSelectableMasteries = classRules.masteryCount;
    const classExtraCount = totalSelectableMasteries - WIZ_CREATION_MASTERIES;

    body.innerHTML = `
      <div class="space-y-4">
        <div class="p-3.5 rounded bg-grimoire-950 border border-amber-500/40 space-y-2">
          <h4 class="text-xs font-display font-bold text-amber-300">
            ⚒️ Maestrias Iniciais (Combate Desarmado incluso + ${WIZ_CREATION_MASTERIES} da Criação${classExtraCount > 0 ? ` + ${classExtraCount} da Classe ${esc(classObj?.title || '')}` : ''})
          </h4>
          ${classRules.autoMasteries.length ? `<p class="text-[11px] text-emerald-300">✓ Automático pela classe: ${classRules.autoMasteries.map(a => `${esc(a.name)} (Nv ${a.level})`).join(', ')}</p>` : ''}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${Array.from({ length: totalSelectableMasteries }).map((_, mSlot) => {
              const weaponFrom = totalSelectableMasteries - (classRules.weaponMasteryExtra || 0);
              const slotTitle = mSlot < WIZ_CREATION_MASTERIES
                ? `Maestria da Criação #${mSlot + 1} (Nível 1 • Iniciante)`
                : mSlot >= weaponFrom
                  ? `Mestre de Armas #${mSlot - weaponFrom + 1} — maestria de ARMA (Nível 1)`
                  : `Maestria Extra #${mSlot - WIZ_CREATION_MASTERIES + 1} da Classe ${esc(classObj?.title || '')} (Nível 1 • Iniciante)`;
              return `
                <div>
                  <label class="block text-[10px] font-mono text-slate-400 mb-1">${slotTitle}</label>
                  <select onchange="wizardData.selectedMasteries[${mSlot}] = Number(this.value); renderWizardStep();" class="sheet-input w-full text-amber-200">
                    <option value="-1">-- Escolha --</option>
                    ${catalog.masteries.map((m, idx) => `<option value="${idx}" ${wizardData.selectedMasteries[mSlot] === idx ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
                  </select>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="p-3.5 rounded bg-grimoire-950 border border-cyan-500/40 space-y-2">
          <h4 class="text-xs font-display font-bold text-cyan-300">✨ Habilidades Fonte Iniciais (${classRules.sourceCount} pela classe${classRules.sourceRequired.length ? ` • 1 obrigatoriamente ${esc(classRules.sourceRequired.join(' ou '))}` : ''})</h4>
          <p class="text-[10px] text-slate-500">Opções marcadas com ⚠ ainda não têm o requisito cumprido (ex.: Fonte Elemental pede a Maestria Catalisador Mágico e Controle +1 no elemento).</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${(() => {
              let probe = null;
              try { probe = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify({ ...wizardData, selectedSources: [] }))); } catch (e) { probe = null; }
              const unmetOf = sk => (probe ? getSourceSkillUnmet(sk, probe, classObj) : []);
              const labels = catalog.sourceSkills.map(sk => { const u = unmetOf(sk); return u.length ? ` ⚠ pede: ${u.join(', ')}` : ''; });
              return wizardData.selectedSources.map((cur, sSlot) => `
              <div>
                <label class="block text-[10px] font-mono text-slate-400 mb-1">Habilidade Fonte #${sSlot + 1}</label>
                <select onchange="wizardData.selectedSources[${sSlot}] = Number(this.value); renderWizardStep();" class="sheet-input w-full text-cyan-200">
                  <option value="-1">-- Escolha --</option>
                  ${catalog.sourceSkills.map((sk, idx) => `<option value="${idx}" ${cur === idx ? 'selected' : ''}>[${esc(sk.category)}] ${esc(sk.name)}${esc(labels[idx])}</option>`).join('')}
                </select>
              </div>
            `).join('');
            })()}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3 rounded bg-grimoire-950 border border-purple-500/40 space-y-2">
            <div class="text-[11px] font-mono font-bold text-purple-300">🧬 Poderes Raciais (${esc(raceObj?.title || '')})</div>
            ${raceInnateSkills.length > 0 ? `
              <div class="p-2 rounded bg-purple-950/30 border border-purple-500/30 text-[11px] text-purple-200 space-y-1">
                <div class="font-mono text-[10px] uppercase text-emerald-300 font-bold">✓ Inatas Recebidas Automaticamente:</div>
                ${raceInnateSkills.map(sk => `<div>• <strong>${esc(sk.name)}</strong> (Rank ${esc(sk.rank)})</div>`).join('')}
              </div>
            ` : ''}
            ${raceChoiceSkills.length > 0 ? `
              <div class="space-y-1">
                <label class="block text-[10px] font-mono text-amber-300">📌 Escolha 1 Habilidade Racial:</label>
                <select onchange="wizardData.selectedRaceChoiceSkillIdx = this.value; saveWizardDraft(); renderWizardStep();" class="sheet-input w-full text-xs text-purple-200">
                  <option value="" ${raceChoiceSel < 0 ? 'selected' : ''}>-- Escolha --</option>
                  ${raceChoiceSkills.map((sk, idx) => `<option value="${idx}" ${raceChoiceSel === idx ? 'selected' : ''}>${esc(sk.name)} (Rank ${sk.rank})</option>`).join('')}
                </select>
                ${altaSoc ? `<p class="text-[10px] text-amber-300">✨ ${esc(raceSkSel.name)}: distribua ${altaSoc === 1 ? 'o +1 ponto social' : `os +${altaSoc} pontos sociais`} no Passo 2.</p>` : ''}
              </div>
            ` : `<p class="text-[11px] text-slate-400 italic">Esta raça recebe todas as suas habilidades automaticamente.</p>`}
          </div>

          <div class="p-3 rounded bg-grimoire-950 border border-cyan-500/40 space-y-2">
            <div class="text-[11px] font-mono font-bold text-cyan-300">⚔️ Poderes de Classe (${esc(classObj?.title || '')})</div>
            ${classInnateSkills.length > 0 ? `
              <div class="p-2 rounded bg-cyan-950/30 border border-cyan-500/30 text-[11px] text-cyan-200 space-y-1">
                <div class="font-mono text-[10px] uppercase text-emerald-300 font-bold">✓ Inatas Recebidas Automaticamente:</div>
                ${classInnateSkills.map(sk => `<div>• <strong>${esc(sk.name)}</strong> (Rank ${esc(sk.rank)})</div>`).join('')}
              </div>
            ` : ''}
            ${classChoiceSkills.length > 0 ? `
              <div class="space-y-1">
                <label class="block text-[10px] font-mono text-amber-300">📌 Escolha 1 Especialização / Estilo:</label>
                <select onchange="wizardData.selectedClassChoiceSkillIdx = this.value; saveWizardDraft(); renderWizardStep();" class="sheet-input w-full text-xs text-cyan-200">
                  <option value="" ${classChoiceSel < 0 ? 'selected' : ''}>-- Escolha --</option>
                  ${classChoiceSkills.map((sk, idx) => `<option value="${idx}" ${classChoiceSel === idx ? 'selected' : ''}>${esc(sk.name)} (Rank ${sk.rank})</option>`).join('')}
                </select>
                ${renderWizardClassChoiceExtras(catalog, classObj)}
              </div>
            ` : `<p class="text-[11px] text-slate-400 italic">Esta classe recebe todas as suas habilidades automaticamente.</p>`}
          </div>
        </div>
      </div>
    `;
  } else if (wizardStep === 6) {
    // A prévia é a própria ficha que será salva (mesma função do finalizar)
    const preview = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify(wizardData)));
    const previewAttrs = {};
    CHAR_ATTR_KEYS.forEach(k => { previewAttrs[k] = preview.attributes[k]; });
    const pv = preview.vitals;
    const listNames = (arr, fmt) => (arr || []).map(fmt).join(', ') || '—';

    body.innerHTML = `
      <div class="space-y-4">
        <div class="p-4 rounded bg-emerald-950/30 border-2 border-emerald-500/60 space-y-3">
          <h4 class="font-display font-bold text-base text-emerald-300">✨ Resumo do Personagem Pronto (Nível 1 • Máx 20)</h4>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div class="p-2 rounded bg-grimoire-950 border border-slate-800"><span class="text-slate-400 block text-[10px]">NOME</span><strong class="text-amber-300">${esc(wizardData.name || 'Sem Nome')}</strong></div>
            <div class="p-2 rounded bg-grimoire-950 border border-slate-800"><span class="text-slate-400 block text-[10px]">RAÇA</span><strong class="text-purple-300">${esc(raceObj?.title || '')}</strong></div>
            <div class="p-2 rounded bg-grimoire-950 border border-slate-800"><span class="text-slate-400 block text-[10px]">CLASSE</span><strong class="text-cyan-300">${esc(classObj?.title || '')}</strong></div>
            <div class="p-2 rounded bg-grimoire-950 border border-slate-800"><span class="text-slate-400 block text-[10px]">HP / MP INICIAL</span><strong class="text-emerald-300">${pv.hpMax} HP • ${pv.mpMax} MP</strong></div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div class="p-2 rounded bg-grimoire-950 border border-slate-800"><span class="text-slate-400 block text-[10px]">PA (INICIAL / MÁX)</span><strong class="text-amber-200">${esc(String(pv.paInit ?? '—'))} / ${esc(String(pv.paMax ?? '—'))}</strong></div>
            <div class="p-2 rounded bg-grimoire-950 border border-slate-800"><span class="text-slate-400 block text-[10px]">DEFESA / ESQUIVA</span><strong class="text-cyan-200">${pv.def} • ${pv.esq}</strong></div>
            <div class="p-2 rounded bg-grimoire-950 border border-slate-800"><span class="text-slate-400 block text-[10px]">DESLOCAMENTO</span><strong class="text-slate-200">${esc(String(pv.speed || '—'))}</strong></div>
            <div class="p-2 rounded bg-grimoire-950 border border-slate-800"><span class="text-slate-400 block text-[10px]">IDENTIDADE</span><strong class="text-pink-300">${esc([preview.info.sex, preview.info.age, preview.info.height].filter(Boolean).join(' • ') || '—')}</strong></div>
          </div>
          <div class="bw-wiz-summary">
            <div><span>Vantagens</span>${esc(listNames(preview.advantages, a => a.name))}</div>
            <div><span>Competências</span>${esc(listNames(preview.competencies, c => `${c.name} ${c.level}`))}</div>
            <div><span>Maestrias</span>${esc(listNames(preview.masteries, m => `${m.name} Nv${m.level}`))}</div>
            <div><span>Fontes</span>${esc(listNames(preview.sourceSkills, x => x.name))}</div>
            <div><span>Raciais</span>${esc(listNames(preview.raceSkills, x => x.name))}</div>
            <div><span>De Classe</span>${esc(listNames(preview.classSkills, x => x.name))}</div>
          </div>
          <div class="grid grid-cols-4 sm:grid-cols-8 gap-1.5 text-center font-mono text-xs">
            ${Object.entries(previewAttrs).map(([k, v]) => `
              <div class="p-1.5 rounded bg-grimoire-950 border border-grimoire-border">
                <div class="text-[10px] text-amber-300">${k}</div>
                <div class="font-bold text-white">${v}</div>
                <div class="text-[10px] text-cyan-300">${formatMod(calcBitsWorldModifier(v))}</div>
              </div>
            `).join('')}
          </div>
          <p class="text-[11px] text-amber-200/90">📌 Depois, complete na ficha: <b>Peso</b> e <b>Locais</b>. Para o Roll20, retrato e ícones precisam ser <b>links</b> de imagem (ex.: imgur).</p>
          <label class="flex items-center gap-2 pt-2 text-xs text-emerald-200 cursor-pointer">
            <input type="checkbox" ${wizardData.createInNewSlot ? 'checked' : ''} onchange="wizardData.createInNewSlot = this.checked" />
            <span>🗂️ Salvar em um <strong>novo slot de ficha</strong> (desmarcado = substitui a ficha ativa atual)</span>
          </label>
        </div>
      </div>
    `;
  }
  body.insertAdjacentHTML('afterbegin', renderWizardIssuesBox(wizardStep));
  const hasIssues = (wizardStep === 6 ? getWizardAllIssues(5).length : getWizardStepIssues(wizardStep).length) > 0;
  document.getElementById('wiz-next-btn').classList.toggle('bw-wiz-blocked', hasIssues && !wizardData.gmOverride);
  saveWizardDraft();
}

function finalizeWizardCharacter() {
  const newSheet = buildCharacterSheetFromChoices(wizardData);
  commitCreatedSheet(newSheet, wizardData.createInNewSlot);
  clearWizardDraft();
  closeWizardModal();
  closeGeneratorModal();
  renderCharacterSheetView();
  showToast(`🎉 Ficha de "${playerSheet.info.name}" criada com sucesso pelo Wizard!`, 'success');
}
