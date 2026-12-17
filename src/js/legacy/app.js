// =========================================================================
// REDESENHO SEM "PULO": as telas são redesenhadas por inteiro a cada mudança.
// Quando a MESMA tela é redesenhada, guardamos e devolvemos a posição de
// rolagem (página e corpo dos modais) e o campo que estava em foco, com o
// cursor no mesmo lugar. Trocar de tela/passo continua começando do topo.
// =========================================================================
// Caixas com rolagem própria (além da página): guardadas por seletor + posição na página
const KEEP_VIEW_SCROLL_SELECTORS = ['#wizard-body', '#generator-body', '#sheets-manager-body', '.bw-lu-body', '.bw-sim-arsenal', '.bw-sim-sticky', '.overflow-y-auto', '.bw-keep-scroll'];

function focusSignature(el) {
  if (!el || el === document.body || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return null;
  if (el.id) return { id: el.id };
  const attrs = ['oninput', 'onchange', 'name', 'placeholder', 'type'].map(a => el.getAttribute(a) || '').join('|');
  const sig = `${el.tagName}|${attrs}`;
  const same = [...document.querySelectorAll(el.tagName)].filter(x => `${x.tagName}|${['oninput', 'onchange', 'name', 'placeholder', 'type'].map(a => x.getAttribute(a) || '').join('|')}` === sig);
  return { sig, index: same.indexOf(el) };
}

function findBySignature(fs) {
  if (!fs) return null;
  if (fs.id) return document.getElementById(fs.id);
  const tag = fs.sig.split('|')[0];
  const same = [...document.querySelectorAll(tag)].filter(x => `${x.tagName}|${['oninput', 'onchange', 'name', 'placeholder', 'type'].map(a => x.getAttribute(a) || '').join('|')}` === fs.sig);
  return same[fs.index] || null;
}

function captureViewState() {
  const el = document.activeElement;
  let sel = null;
  try { if (el && typeof el.selectionStart === 'number') sel = [el.selectionStart, el.selectionEnd]; } catch (e) { bwDiagLog('tela', 'Não consegui ler a posição do cursor', e, 'info'); }
  return {
    y: window.scrollY,
    boxes: KEEP_VIEW_SCROLL_SELECTORS.flatMap(sel => [...document.querySelectorAll(sel)].map((b, i) => [sel, i, b.scrollTop]).filter(x => x[2] > 0)),
    focus: focusSignature(el),
    sel
  };
}

// =========================================================================
// CAIXAS DE TEXTO QUE CRESCEM COM O CONTEÚDO (todas as <textarea> do app).
// Exceção: a História (.bw-story-textarea) começa maior, com limite; dali
// em diante o jogador arrasta o canto para expandir o resto.
// Para excluir uma caixa: classe "bw-no-autosize".
// =========================================================================
const STORY_TEXTAREA_MIN = 240;
const STORY_TEXTAREA_MAX = 520;

function autoSizeTextarea(el) {
  if (!el || el.tagName !== 'TEXTAREA' || el.classList.contains('bw-no-autosize')) return;
  if (!el.offsetParent && el.style.display !== 'contents') return; // escondida: mede quando aparecer
  if (el.classList.contains('bw-story-textarea')) {
    // Se o jogador já arrastou o canto, respeita o tamanho que ele escolheu
    if (el.dataset.userSized === '1') return;
    el.style.height = 'auto';
    const h = Math.min(STORY_TEXTAREA_MAX, Math.max(STORY_TEXTAREA_MIN, el.scrollHeight + 2));
    el.style.height = `${h}px`;
    el.style.overflowY = el.scrollHeight > h + 2 ? 'auto' : 'hidden';
    el.dataset.autoH = String(h);
    return;
  }
  el.style.overflowY = 'hidden';
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
}

function autoSizeTextareasIn(root = document) {
  (root.querySelectorAll ? root.querySelectorAll('textarea') : []).forEach(autoSizeTextarea);
}

document.addEventListener('input', (e) => { if (e.target && e.target.tagName === 'TEXTAREA') autoSizeTextarea(e.target); }, true);
document.addEventListener('focusin', (e) => { if (e.target && e.target.tagName === 'TEXTAREA') autoSizeTextarea(e.target); }, true);
// História: quando o jogador arrasta o canto, para de ajustar sozinho
document.addEventListener('mouseup', (e) => {
  const t = e.target;
  if (t && t.classList && t.classList.contains('bw-story-textarea') && t.dataset.autoH && Math.abs(t.offsetHeight - Number(t.dataset.autoH)) > 6) {
    t.dataset.userSized = '1';
  }
}, true);
new MutationObserver((muts) => {
  for (const m of muts) {
    m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.tagName === 'TEXTAREA') autoSizeTextarea(n);
      else if (n.querySelector && n.querySelector('textarea')) autoSizeTextareasIn(n);
    });
  }
}).observe(document.documentElement, { childList: true, subtree: true });
// Caixas que estavam escondidas (abas, <details>, modais) são medidas ao aparecer
document.addEventListener('toggle', (e) => autoSizeTextareasIn(e.target), true);
window.addEventListener('resize', () => autoSizeTextareasIn());

function restoreViewState(st) {
  const apply = () => {
    autoSizeTextareasIn();
    window.scrollTo(0, st.y);
    st.boxes.forEach(([sel, i, top]) => { const b = document.querySelectorAll(sel)[i]; if (b) b.scrollTop = top; });
  };
  apply();
  const el = findBySignature(st.focus);
  if (el && document.activeElement !== el) {
    el.focus({ preventScroll: true });
    try {
      if (st.sel) el.setSelectionRange(st.sel[0], st.sel[1]);
      else if (el.type === 'number') { // caixas numéricas não aceitam cursor: coloca no fim
        el.type = 'text';
        el.setSelectionRange(el.value.length, el.value.length);
        el.type = 'number';
      }
    } catch (e) { bwDiagLog('tela', 'Não consegui devolver o cursor ao campo', e, 'info'); }
  }
  requestAnimationFrame(apply); // imagens/ícones que terminam de carregar depois
}

// Última tela desenhada por grupo ('page' = a página principal; modais têm o seu)
const keepViewLast = {};

function keepViewOnRerender(fnName, group, keyOf) {
  const orig = window[fnName];
  if (typeof orig !== 'function' || orig.__keepView) return;
  const wrapped = function (...args) {
    const st = keyOf() === keepViewLast[group] ? captureViewState() : null;
    const out = orig.apply(this, args);
    keepViewLast[group] = keyOf();
    if (st) restoreViewState(st);
    return out;
  };
  wrapped.__keepView = true;
  window[fnName] = wrapped;
}

// Navegar (menu lateral, capítulos, abrir outra tela) não é "redesenho": esquece a posição
function forgetViewOnNavigate(fnName, group = 'page') {
  const orig = window[fnName];
  if (typeof orig !== 'function' || orig.__forgetView) return;
  const wrapped = function (...args) { keepViewLast[group] = null; return orig.apply(this, args); };
  wrapped.__forgetView = true;
  window[fnName] = wrapped;
}

keepViewOnRerender('renderCharacterSheetView', 'page', () => `SHEET:${currentView}:${sheetsStore?.activeId || ''}`);
keepViewOnRerender('renderDiceSimulatorView', 'page', () => `SIM:${currentView}`);
keepViewOnRerender('renderTrainingView', 'page', () => `TRAIN:${currentView}`);
keepViewOnRerender('renderTimelineView', 'page', () => `TL:${currentView}`);
keepViewOnRerender('renderMenuView', 'page', () => `MENU:${currentView}`);
keepViewOnRerender('renderTableModeView', 'page', () => `TABLE:${currentView}:${sheetsStore?.activeId || ''}`);
keepViewOnRerender('renderMultiplayerView', 'page', () => `MP:${currentView}:${typeof MP !== 'undefined' ? `${MP.role}:${MP.actingCid}` : ''}`);
keepViewOnRerender('renderWizardStep', 'wiz', () => `WIZ:${typeof wizardStep !== 'undefined' ? wizardStep : ''}`);
keepViewOnRerender('renderGeneratorModal', 'gen', () => 'GEN');
keepViewOnRerender('renderLevelUpModal', 'lu', () => `LU:${typeof luState !== 'undefined' && luState ? luState.stepIdx : ''}`);
keepViewOnRerender('renderSheetsManagerBody', 'sm', () => 'SM');
forgetViewOnNavigate('openLevelUpModal', 'lu');
['openCharacterSheetView', 'openDiceSimulatorView', 'openTrainingView', 'openTimelineView', 'openMenuView', 'openTableModeView', 'openMultiplayerView', 'selectSection', 'renderMainContent']
  .forEach(fn => forgetViewOnNavigate(fn));
forgetViewOnNavigate('openWizardModal', 'wiz');
forgetViewOnNavigate('openGeneratorModal', 'gen');

// =========================================================================
// INICIALIZAÇÃO E LISTENERS DE FORMULÁRIOS / NAVEGAÇÃO
// =========================================================================
window.addEventListener('DOMContentLoaded', async () => {
  await initMediaDB();
  loadInitialData();

  // Migra imagens Base64 legadas para IndexedDB automaticamente
  if (await migrateObjectImagesToIDB(appData)) {
    saveDataToLocal();
  }
  let sheetsMigrated = false;
  for (const slot of sheetsStore.sheets) {
    if (await migrateObjectImagesToIDB(slot.data)) {
      sheetsMigrated = true;
    }
  }
  if (sheetsMigrated) {
    persistSheetsStore();
  }

  updateGMUI();
  renderSidebar();
  renderMainContent();
  BW.shell.iniciar(); // v1.0: trilho, atalhos e rota do endereço (#ficha, #livro…)
  if (typeof undoInit === 'function') undoInit();
  if (typeof checkBackupReminder === 'function') setTimeout(checkBackupReminder, 4000);
  // Livro padrão deste arquivo trouxe correções? Oferece trazer para o livro salvo
  setTimeout(() => { try { checkBookUpdateOnStartup(); } catch (e) { bwDiagLog('livro', 'Falha ao verificar a atualização do livro', e); } }, 700);

  // Submit do Editor do Mestre
  document.getElementById('item-editor-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const sectionId = document.getElementById('edit-section-id').value;
    const itemId = document.getElementById('edit-item-id').value;
    const section = appData.sections.find(s => s.id === sectionId);
    if (!section) return;

    const existing = itemId ? section.items.find(i => i.id === itemId) : null;

    // Campos que o editor não mostra (mecânica, marcas como "subraceOptional"...) são mantidos
    const cleanSkill = (sk) => ({
      ...sk,
      name: (sk.name || 'Habilidade').trim(),
      rank: (sk.rank || 'E').trim().toUpperCase(),
      type: (sk.type || 'Habilidade').trim(),
      icon: (sk.icon || '').trim(),
      desc: (sk.desc || '').trim()
    });
    const cleanedSkills = currentEditingSkills
      .filter(sk => (sk.name && sk.name.trim()) || (sk.desc && sk.desc.trim()))
      .map(cleanSkill);

    const cleanedSubraces = currentEditingSubraces
      .filter(sr => sr.name && sr.name.trim().length > 0)
      .map(sr => {
        const out = {
          ...sr,
          name: sr.name.trim(),
          badge: (sr.badge || '').trim(),
          desc: (sr.desc || '').trim(),
          skills: (sr.skills || [])
            .filter(sk => (sk.name && sk.name.trim()) || (sk.desc && sk.desc.trim()))
            .map(cleanSkill)
        };
        if (sr.skillChoiceNote && sr.skillChoiceNote.trim()) out.skillChoiceNote = sr.skillChoiceNote.trim(); else delete out.skillChoiceNote;
        if (!(sr.attributesTable && sr.attributesTable.length > 0)) delete out.attributesTable;
        if (!sr.mechanicalData) delete out.mechanicalData;
        return out;
      });

    const molde = BW.telas.editor.coletar(); // texto de regras, destaques, tabela, molde (screens/editor.js)
    const updatedObj = {
      ...(existing ? JSON.parse(JSON.stringify(existing)) : {}),
      id: itemId || `item-${Date.now()}`,
      category: document.getElementById('field-category').value.trim(),
      title: document.getElementById('field-title').value.trim(),
      icon: document.getElementById('field-icon').value.trim() || '📜',
      badge: document.getElementById('field-badge').value.trim(),
      subtitle: document.getElementById('field-subtitle').value.trim(),
      image: document.getElementById('field-image-url').value.trim(),
      ...(currentEditingImageFocus && document.getElementById('field-image-url').value.trim()
        ? { imageFocus: normalizeImageFocus(currentEditingImageFocus) } : {}),
      summary: document.getElementById('field-summary').value.trim(),
      lore: document.getElementById('field-lore').value.trim(),
      stats: molde.stats.trim(),
      skillChoiceNote: molde.skillChoiceNote.trim(),
      mechanicalData: currentEditingMechData || undefined,
      ...(currentEditingStructuredEntries.length > 0 ? { structuredEntries: currentEditingStructuredEntries } : {}),
      attributesTable: currentEditingAttrTable || [],
      skills: cleanedSkills,
      subraces: cleanedSubraces
    };

    // Enquadramento só vale com imagem (o que veio do registro antigo não pode "voltar" sozinho)
    if (!(currentEditingImageFocus && updatedObj.image)) delete updatedObj.imageFocus;
    if (!currentEditingStructuredEntries.length) delete updatedObj.structuredEntries;
    // Campos do molde: só existem quando têm conteúdo (registro antigo sem eles continua igual)
    if (molde.customTable) updatedObj.customTable = molde.customTable; else delete updatedObj.customTable;
    if (molde.callouts.length) updatedObj.callouts = molde.callouts; else delete updatedObj.callouts;
    if (molde.template) updatedObj.template = molde.template; else delete updatedObj.template;
    if (typeof molde.subraceOptional === 'boolean') updatedObj.subraceOptional = molde.subraceOptional; else delete updatedObj.subraceOptional;

    if (itemId) {
      const idx = section.items.findIndex(i => i.id === itemId);
      if (idx !== -1) section.items[idx] = updatedObj;
      showToast('✅ Registro atualizado e sincronizado com a ficha!', 'success');
    } else {
      section.items.push(updatedObj);
      showToast('✦ Novo registro inscrito e disponível nos dropdowns da ficha!', 'success');
    }

    // Mover para outro capítulo, se o Mestre trocou o capítulo no editor
    const targetSectionId = document.getElementById('field-target-section').value;
    if (targetSectionId && targetSectionId !== sectionId) {
      if (moveItemToSection(sectionId, updatedObj.id, targetSectionId)) {
        const target = appData.sections.find(s => s.id === targetSectionId);
        showToast(`📦 Registro movido para "${target?.title || targetSectionId}"!`, 'success');
      }
    }

    saveDataToLocal();
    closeEditorModal();
    renderSidebar();
    refreshCurrentView();
  });

  // Submit de Nova Seção
  document.getElementById('new-section-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const title = document.getElementById('sec-name').value.trim();
    const icon = document.getElementById('sec-icon').value.trim() || '✨';
    const subtitle = document.getElementById('sec-desc').value.trim();
    const restricted = document.getElementById('sec-restricted').checked;
    const layout = document.getElementById('sec-layout').value;
    const template = document.getElementById('sec-template').value; // molde dos registros (core/moldes.js)
    const editId = document.getElementById('sec-edit-id').value;

    if (editId) {
      const sec = appData.sections.find(s => s.id === editId);
      if (sec) {
        Object.assign(sec, { title, icon, subtitle, restricted });
        if (layout) sec.layout = layout; else delete sec.layout;
        if (template) sec.template = template; else delete sec.template;
        saveDataToLocal();
        closeSectionModal();
        renderSidebar();
        refreshCurrentView();
        showToast(`✏️ Capítulo "${title}" atualizado!`, 'success');
      }
      return;
    }

    const newSec = { id: `sec-${Date.now()}`, title, icon, subtitle, restricted, items: [] };
    if (layout) newSec.layout = layout;
    if (template) newSec.template = template;
    appData.sections.push(newSec);
    saveDataToLocal();
    closeSectionModal();
    selectSection(newSec.id);
    showToast(`✦ Capítulo "${title}" criado!`, 'success');
  });

  // Redesenha as conexões da Linha do Tempo ao redimensionar a janela
  window.addEventListener('resize', () => {
    if (currentView === 'TIMELINE') drawTimelineLinks();
    if (typeof syncStickyHeaderOffset === 'function') syncStickyHeaderOffset();
  });

  // Busca global
  const searchInput = document.getElementById('global-search');
  const clearBtn = document.getElementById('clear-search-btn');

  searchInput.addEventListener('input', (e) => {
    currentView = 'GRIMOIRE';
    searchQuery = e.target.value;
    clearBtn.classList.toggle('hidden', searchQuery.length === 0);
    renderSidebar();
    renderMainContent();
  });

  clearBtn.addEventListener('click', () => {
    searchQuery = '';
    searchInput.value = '';
    clearBtn.classList.add('hidden');
    renderSidebar();
    renderMainContent();
  });

  // Gaveta (capítulos, Mestre, dados): abrir e fechar ficam em js/shell/shell.js (data-acao)

  // Tecla Escape fecha qualquer modal aberto
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      // O enquadrador fica por cima do editor: fecha só ele primeiro
      if (document.getElementById('image-framer-modal')?.classList.contains('flex')) {
        closeImageFramer();
        return;
      }
      const viewer = document.getElementById('story-image-viewer');
      if (viewer && !viewer.classList.contains('hidden')) {
        viewer.classList.add('hidden');
        return;
      }
      // Pop-ups do v5.4 (efeito, loja, validador)
      if (document.getElementById('bw-fx-modal')) { closeEffectEditor(); return; }
      if (document.getElementById('bw-val-modal')) { closeSheetValidator(); return; }
      if (document.getElementById('bw-shop-modal')) { closeShopModal(); return; }
      const lu = document.getElementById('levelup-modal');
      if (lu && !lu.classList.contains('hidden')) {
        if (!luState || !luState.rolling) closeLevelUpModal();
        return;
      }
      closeBwPicker();
      closeMoveItemModal();
      closeTimelineModal();
      closeGMPasswordModal();
      closeDetailModal();
      closeEditorModal();
      closeSectionModal();
      closeWizardModal();
      closeGeneratorModal();
      closeConfirmModal();
      closeSheetsManagerModal();
    }
  });
});
