// =========================================================================
// WIZARD DE CRIAÇÃO DE FICHA (REGRAS OFICIAIS: MÁX NV 20, SEM PONTOS/NÍVEL)
// Estado, rascunho e navegação. O desenho dos passos: screens/wizard.js.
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
  renderWizardStep();
  modal.querySelector('.modal__corpo').scrollTop = 0;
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

function closeWizardModal() {
  const modal = document.getElementById('wizard-modal');
  if (modal) {
    modal.classList.add('hidden');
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

// Escolhas que a habilidade de classe pede (controle, resistências, maestria que sobe)
function setWizardClassExtra(kind, i, value) {
  if (!wizardData.classChoiceExtra || typeof wizardData.classChoiceExtra !== 'object') wizardData.classChoiceExtra = {};
  const x = wizardData.classChoiceExtra;
  if (kind === 'masteryUp') x.masteryUp = value;
  else { if (!Array.isArray(x[kind])) x[kind] = []; x[kind][i] = value; }
  saveWizardDraft();
  renderWizardStep();
}

// O passo atual é desenhado por screens/wizard.js; este nome continua valendo.
function renderWizardStep() {
  BW.telas.wizard.render();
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
