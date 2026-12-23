// =========================================================================
// MODAL DE CONFIRMAÇÃO REUTILIZÁVEL (AÇÕES DESTRUTIVAS)
// =========================================================================
let pendingConfirmAction = null;

function showConfirmModal({ title = '⚠️ Confirmar Ação', message = 'Tem certeza?', confirmText = 'Confirmar', onConfirm }) {
  pendingConfirmAction = onConfirm;
  document.getElementById('confirm-modal-title').textContent = title;
  document.getElementById('confirm-modal-message').textContent = message;
  const okBtn = document.getElementById('confirm-modal-ok-btn');
  okBtn.textContent = confirmText;
  okBtn.onclick = () => {
    const fn = pendingConfirmAction;
    closeConfirmModal();
    if (typeof fn === 'function') fn();
  };
  const modal = document.getElementById('confirm-modal');
  modal.classList.remove('hidden');
}

function closeConfirmModal() {
  pendingConfirmAction = null;
  const modal = document.getElementById('confirm-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

// =========================================================================
// AUTENTICAÇÃO DO MODO MESTRE
// =========================================================================
function openGMPasswordModal(action = 'UNLOCK_GM') {
  pendingPasswordAction = action;
  const titleEl = document.getElementById('gm-pw-modal-title');
  const descEl = document.getElementById('gm-pw-modal-desc');

  if (action === 'SET_BOOK_DEFAULT') {
    titleEl.innerHTML = '📌 Confirmar Novo Padrão do Livro';
    descEl.innerHTML = 'Confirme a <strong>palavra-chave do Mestre</strong> para definir o estado atual do grimório como o <strong>novo Padrão do Livro</strong>.';
  } else {
    titleEl.innerHTML = '🔑 Selo Arcano do Mestre';
    descEl.innerHTML = 'Insira a <strong>palavra-chave do Mestre</strong> para liberar a edição completa do grimório e acessar a seção confidencial de <strong>Monstros &amp; NPCs</strong>.';
  }

  document.getElementById('gm-password-input').value = '';
  const modal = document.getElementById('gm-password-modal');
  modal.classList.remove('hidden');
  setTimeout(() => document.getElementById('gm-password-input').focus(), 50);
}

function requestSetAsDefaultBook() {
  if (!isGMMode) return;
  openGMPasswordModal('SET_BOOK_DEFAULT');
}

function handleGMButtonClick() {
  if (isGMMode) {
    isGMMode = false;
    updateGMUI();
    if (currentView === 'GRIMOIRE' && getCurrentSection()?.restricted) {
      currentSectionId = appData.sections[0]?.id || 'introducao';
      currentSubcategory = 'ALL';
    }
    renderSidebar();
    refreshCurrentView();
    showToast('🔒 Modo Mestre trancado. Área de Monstros & NPCs oculta.', 'info');
  } else {
    openGMPasswordModal('UNLOCK_GM');
  }
}

function closeGMPasswordModal() {
  const modal = document.getElementById('gm-password-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

async function submitGMPassword(e) {
  e.preventDefault();
  const val = document.getElementById('gm-password-input').value.trim();
  const inputHash = await sha256Hex(val);
  if (inputHash === GM_PASSCODE_HASH) {
    closeGMPasswordModal();
    if (pendingPasswordAction === 'SET_BOOK_DEFAULT') {
      try {
        // Guarda junto a chave desta versão do app: um .html novo não fica preso a um padrão antigo
        localStorage.setItem(CUSTOM_DEFAULT_KEY, JSON.stringify({ buildKey: STORAGE_KEY, data: appData }));
        saveDataToLocal();
        showToast('📌 Novo Padrão do Livro salvo com sucesso!', 'success');
      } catch (err) {
        showToast('⚠️ Espaço local insuficiente. Use "Salvar App Atualizado (.html)"!', 'warning');
      }
    } else {
      isGMMode = true;
      updateGMUI();
      renderSidebar();
      refreshCurrentView();
      showToast('👑 Modo Mestre desbloqueado! Edição, Exportação HTML e Monstros/NPCs liberados.', 'success');
    }
  } else {
    showToast('❌ Palavra-chave incorreta!', 'error');
    const inp = document.getElementById('gm-password-input');
    inp.value = '';
    inp.focus();
  }
}

function updateGMUI() {
  const statusEl = document.getElementById('gm-status-text');
  const authBtn = document.getElementById('gm-auth-btn');
  const gmExtra = document.getElementById('gm-extra-actions');
  const setDefBtn = document.getElementById('set-default-book-btn');
  const expHtmlBtn = document.getElementById('export-html-btn');
  const resetBtn = document.getElementById('reset-db-btn');

  if (isGMMode) {
    statusEl.textContent = 'Ativo (Acesso Total)';
    statusEl.dataset.ativo = '1';
    BW.ui.icone.texto(authBtn, '🔒 Trancar');
    gmExtra.classList.remove('hidden');
    if (setDefBtn) setDefBtn.classList.remove('hidden');
    if (expHtmlBtn) expHtmlBtn.classList.remove('hidden');
    resetBtn.classList.remove('hidden');
  } else {
    statusEl.textContent = 'Trancado (Modo Jogador)';
    statusEl.dataset.ativo = '0';
    BW.ui.icone.texto(authBtn, '🔑 Desbloquear');
    gmExtra.classList.add('hidden');
    if (setDefBtn) setDefBtn.classList.add('hidden');
    if (expHtmlBtn) expHtmlBtn.classList.add('hidden');
    resetBtn.classList.add('hidden');
  }
  BW.shell.sincronizar();
}

function refreshCurrentView() {
  if (currentView === 'SHEET') renderCharacterSheetView();
  else if (currentView === 'TRAINING') renderTrainingView();
  else if (currentView === 'TIMELINE') renderTimelineView();
  else if (currentView === 'MENU') renderMenuView();
  else if (currentView === 'ESTILO') BW.telas.estilo.render();
  else renderMainContent();
}

// =========================================================================
// NAVEGAÇÃO
// =========================================================================
function getCurrentSection() {
  return appData.sections.find(s => s.id === currentSectionId) || appData.sections[0];
}

// Capítulos da gaveta (v1.0). Lista só os do tipo aberto na gaveta (Livro, Compêndio
// ou Grimório: BW.shell.filtroCapitulos) e, no fim, avisa a casca da tela atual.
function renderSidebar() {
  const nav = document.getElementById('sections-nav');
  const filtro = BW.shell.filtroCapitulos();
  const grupos = filtro || [null];
  const { html, cru } = BW.ui;
  const linha = sec => {
    const isActive = currentView === 'GRIMOIRE' && sec.id === currentSectionId && !searchQuery;
    const isLocked = sec.restricted && !isGMMode;
    return html`
      <div role="button" tabindex="0" data-acao="capitulo.abrir" data-arg="${sec.id}" class="capitulo ${isActive ? 'is-ativo' : ''} ${isLocked ? 'is-trancado' : ''}" ${isActive ? cru('aria-current="page"') : ''}>
        <span class="capitulo__nome">
          <span>${cru(renderIconHTML(sec.icon, '📜', 20))}</span>
          <span>${sec.title}</span>
          ${sec.restricted ? html`<span aria-label="${isGMMode ? 'Trancado para jogadores' : 'Trancado'}">${BW.ui.icone(isGMMode ? 'cadeadoAberto' : 'cadeado')}</span>` : ''}
        </span>
        <span class="capitulo__fim">
          <span class="capitulo__conta">${isLocked ? '•••' : String(sec.items.length)}</span>
          ${isGMMode ? html`
            <span class="capitulo__acoes">
              <button type="button" data-acao="capitulo.trancar" data-arg="${sec.id}" title="${sec.restricted ? 'Destrancar capítulo (liberar para jogadores)' : 'Trancar capítulo (só Modo Mestre)'}">${BW.ui.icone(sec.restricted ? 'cadeado' : 'cadeadoAberto')}</button>
              <button type="button" data-acao="capitulo.editar" data-arg="${sec.id}" title="Editar capítulo (nome, ícone, onde aparece, trancar)">${BW.ui.icone('lapis')}</button>
              ${sec.id !== 'introducao' ? html`<button type="button" data-acao="capitulo.remover" data-arg="${sec.id}" title="Remover capítulo">✕</button>` : ''}
            </span>
          ` : ''}
        </span>
      </div>
    `;
  };
  nav.innerHTML = String(html`${grupos.map(tipo => {
    const lista = appData.sections.filter(sec => !tipo || BW.shell.layoutDoCapitulo(sec) === tipo);
    return html`${grupos.length > 1 ? html`<span class="gaveta__bloco-titulo">${BW.shell.LAYOUTS[tipo]}</span>` : ''}${lista.length ? lista.map(linha) : html`<p class="mestre-estado__texto">Nenhum capítulo aqui ainda.</p>`}`;
  })}`);

  BW.shell.sincronizar();
}

// Linhas de capítulo da gaveta (data-acao; o botão interno tem a própria ação e não abre o capítulo)
BW.ui.acao('capitulo.abrir', id => selectSection(id));
BW.ui.acao('capitulo.trancar', id => toggleSectionLock(id));
BW.ui.acao('capitulo.editar', id => openSectionModal(id));
BW.ui.acao('capitulo.remover', id => deleteSection(id));

function selectSection(sectionId) {
  const target = appData.sections.find(s => s.id === sectionId);
  if (target && target.restricted && !isGMMode) {
    showToast('🔒 Seção confidencial! Desbloqueie o Modo Mestre para acessar.', 'warning');
    handleGMButtonClick();
    return;
  }

  currentView = 'GRIMOIRE';
  currentSectionId = sectionId;
  currentSubcategory = 'ALL';
  searchQuery = '';
  document.getElementById('global-search').value = '';
  document.getElementById('clear-search-btn').classList.add('hidden');
  document.getElementById('header-actions-bar').classList.remove('hidden');

  BW.shell.fecharGaveta();

  renderSidebar();
  renderMainContent();
}

function openCharacterSheetView() {
  currentView = 'SHEET';
  searchQuery = '';
  BW.shell.fecharGaveta();
  renderSidebar();
  renderCharacterSheetView();
}

// O Simulador virou o painel "Modificadores da rolagem" do Jogar
function openDiceSimulatorView() {
  searchQuery = '';
  BW.shell.fecharGaveta();
  BW.telas.jogarAjustes.abrirPainel();
}

function openTrainingView() {
  currentView = 'TRAINING';
  searchQuery = '';
  BW.shell.fecharGaveta();
  renderSidebar();
  renderTrainingView();
}

function openTimelineView() {
  currentView = 'TIMELINE';
  searchQuery = '';
  BW.shell.fecharGaveta();
  renderSidebar();
  renderTimelineView();
}

function selectSubcategory(cat) {
  currentSubcategory = cat;
  renderMainContent();
}

// =========================================================================
// TELA ATUAL: escolhe quem desenha (o livro fica em screens/livro.js)
// =========================================================================
function renderMainContent() {
  if (currentView === 'SHEET') { renderCharacterSheetView(); return; }
  if (currentView === 'TRAINING') { renderTrainingView(); return; }
  if (currentView === 'ESTILO') { BW.telas.estilo.render(); return; }
  if (currentView === 'TIMELINE') { renderTimelineView(); return; }
  if (currentView === 'MENU') { renderMenuView(); return; }

  BW.telas.livro.render(); // capítulo aberto ou resultado da busca (screens/livro.js)
}

// A janela de leitura é desenhada por screens/livro.js; este nome continua valendo.
function openDetailModal(sectionId, itemId) {
  BW.telas.livro.abrir(sectionId, itemId);
}

function closeDetailModal() {
  const modal = document.getElementById('detail-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

// =========================================================================
// EDITOR DO MESTRE (COM INDEXEDDB E DADOS MECÂNICOS ESTRUTURADOS)
// =========================================================================
function compressSquareIcon(file, callback) {
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = async function() {
      const canvas = document.createElement('canvas');
      const SIZE = 128;
      canvas.width = SIZE;
      canvas.height = SIZE;
      const ctx = canvas.getContext('2d');
      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, SIZE, SIZE);
      const dataUrl = bwCompactDataUrl(canvas);
      const storedRef = await saveMediaDataUrl(dataUrl);
      callback(storedRef);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// Partes dinâmicas do editor (mecânica, atributos, habilidades, sub-raças): screens/editor.js

let currentEditingImageFocus = null;

function populateSectionSelect(selectId, selectedId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  sel.innerHTML = String(BW.ui.html`${appData.sections.map(s =>
    BW.ui.html`<option value="${s.id}" ${s.id === selectedId ? 'selected' : ''}>${iconText(s.icon, '📜')} ${s.title}${s.restricted ? ' 🔒' : ''}</option>`)}`);
}

function openEditorImageFramer() {
  const src = document.getElementById('field-image-url').value.trim();
  openImageFramer({
    src,
    aspect: 2.5,
    focus: currentEditingImageFocus,
    title: 'Escolher Área Exibida no Card',
    onConfirm: (focus) => {
      currentEditingImageFocus = focus;
      updateEditorCardPreview();
      showToast('🎯 Enquadramento aplicado! Salve o registro para manter.', 'success');
    }
  });
}

function updateEditorCardPreview() {
  const img = document.getElementById('editor-image-card-preview');
  if (!img) return;
  const resolved = sanitizeImageSrc(document.getElementById('field-image-url').value.trim());
  img.src = resolved || '';
  img.setAttribute('style', getImageFocusStyle(currentEditingImageFocus));
}

function openEditorModal(sectionId, itemId = null) {
  const section = appData.sections.find(s => s.id === sectionId);
  if (!section) return;

  document.getElementById('edit-section-id').value = sectionId;
  document.getElementById('edit-item-id').value = itemId || '';
  document.getElementById('field-image-file').value = '';
  populateSectionSelect('field-target-section', sectionId);

  if (itemId) {
    const item = section.items.find(i => i.id === itemId);
    currentEditingImageFocus = item.imageFocus ? { ...item.imageFocus } : null;
    BW.ui.icone.texto(document.getElementById('editor-modal-title'), `✏️ Editando: ${item.title}`);
    document.getElementById('field-title').value = item.title || '';
    document.getElementById('field-icon').value = item.icon || '📜';
    document.getElementById('field-category').value = item.category || '';
    document.getElementById('field-badge').value = item.badge || '';
    document.getElementById('field-subtitle').value = item.subtitle || '';
    document.getElementById('field-image-url').value = item.image || '';
    document.getElementById('field-summary').value = item.summary || '';
    document.getElementById('field-lore').value = item.lore || '';
    currentEditingAttrTable = item.attributesTable ? JSON.parse(JSON.stringify(item.attributesTable)) : [];
    currentEditingMechData = item.mechanicalData ? JSON.parse(JSON.stringify(item.mechanicalData)) : null;
    currentEditingStructuredEntries = item.structuredEntries ? JSON.parse(JSON.stringify(item.structuredEntries)) : [];

    // Cópia completa: campos que o editor não mostra (ex.: "mechanics" das habilidades) não se perdem ao salvar
    const cloneSkill = (sk) => ({
      ...JSON.parse(JSON.stringify(sk)),
      name: sk.name || '',
      rank: sk.rank || 'E',
      type: sk.type || 'Habilidade',
      icon: sk.icon || '',
      desc: sk.desc || ''
    });
    currentEditingSkills = (item.skills || []).map(cloneSkill);

    currentEditingSubraces = (item.subraces || []).map(sr => ({
      ...JSON.parse(JSON.stringify(sr)),
      name: sr.name || '',
      badge: sr.badge || '',
      desc: sr.desc || '',
      skillChoiceNote: sr.skillChoiceNote || '',
      attributesTable: sr.attributesTable ? JSON.parse(JSON.stringify(sr.attributesTable)) : [],
      skills: getNormalizedSubraceSkills(sr).map(cloneSkill)
    }));

    BW.telas.editor.carregar(item, sectionId); // molde, ficha técnica, destaques, tabela
    BW.telas.editor.desenhar(sectionId);
    previewEditorImage(item.image || '');
  } else {
    BW.ui.icone.texto(document.getElementById('editor-modal-title'), `✦ Novo Registro em "${section.title}"`);
    document.getElementById('item-editor-form').reset();
    document.getElementById('edit-section-id').value = sectionId;
    document.getElementById('edit-item-id').value = '';
    document.getElementById('field-icon').value = section.icon || '📜';
    document.getElementById('field-category').value = currentSubcategory !== 'ALL' ? currentSubcategory : '';
    populateSectionSelect('field-target-section', sectionId);
    currentEditingImageFocus = null;
    currentEditingMechData = null;
    currentEditingStructuredEntries = [];
    currentEditingAttrTable = sectionId === 'racas' ? BW.telas.editor.tabelaRacaPadrao() : [];
    currentEditingSkills = [];
    currentEditingSubraces = [];
    BW.telas.editor.carregar(null, sectionId);
    BW.telas.editor.desenhar(sectionId);
    clearEditorImage();
  }
  refreshIconFieldPreview('field-icon', 'field-icon-preview');

  const modal = document.getElementById('editor-modal');
  modal.classList.remove('hidden');
  modal.querySelector('.modal__corpo').scrollTop = 0; // reaberta começa do topo
}

function closeEditorModal() {
  const modal = document.getElementById('editor-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function handleImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = async function() {
      const canvas = document.createElement('canvas');
      const MAX_W = 800;
      let w = img.width, h = img.height;
      if (w > MAX_W) { h = Math.round((h * MAX_W) / w); w = MAX_W; }
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const dataUrl = bwCompactDataUrl(canvas, { alpha: false, quality: 0.82 });
      const storedRef = await saveMediaDataUrl(dataUrl);
      document.getElementById('field-image-url').value = storedRef;
      currentEditingImageFocus = null;
      previewEditorImage(storedRef);
      showToast('🖼️ Imagem salva! Agora escolha a área exibida no card.', 'success');
      openEditorImageFramer();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function previewEditorImage(src) {
  const box = document.getElementById('image-preview-box');
  const img = document.getElementById('editor-image-preview');
  const resolved = sanitizeImageSrc(src);
  if (resolved) {
    img.src = resolved;
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
    img.src = '';
  }
  updateEditorCardPreview();
}

function clearEditorImage() {
  currentEditingImageFocus = null;
  document.getElementById('field-image-url').value = '';
  document.getElementById('field-image-file').value = '';
  previewEditorImage('');
}

function deleteItem(sectionId, itemId) {
  const section = appData.sections.find(s => s.id === sectionId);
  if (!section) return;
  const target = section.items.find(i => i.id === itemId);
  showConfirmModal({
    title: '🗑️ Excluir Registro',
    message: `Deseja remover permanentemente "${target?.title || 'este registro'}" do capítulo "${section.title}"?`,
    confirmText: 'Excluir Registro',
    onConfirm: () => {
      section.items = section.items.filter(i => i.id !== itemId);
      saveDataToLocal();
      renderSidebar();
      refreshCurrentView();
      showToast('🗑️ Registro removido.', 'info');
    }
  });
}

function openSectionModal(editSectionId = null) {
  document.getElementById('new-section-form').reset();
  const sec = editSectionId ? appData.sections.find(s => s.id === editSectionId) : null;
  document.getElementById('sec-edit-id').value = sec ? sec.id : '';
  document.getElementById('sec-name').value = sec ? sec.title : '';
  document.getElementById('sec-icon').value = sec ? (sec.icon || '📜') : '✨';
  document.getElementById('sec-desc').value = sec ? (sec.subtitle || '') : '';
  document.getElementById('sec-restricted').checked = sec ? !!sec.restricted : false;
  document.getElementById('sec-layout').value = sec && sec.layout ? sec.layout : '';
  document.getElementById('sec-template').value = sec && sec.template ? sec.template : '';
  BW.ui.icone.texto(document.getElementById('section-modal-title'), sec ? `✏️ Editar Capítulo: ${sec.title}` : '✦ Novo Capítulo do Grimório');
  BW.ui.icone.texto(document.getElementById('section-modal-submit'), sec ? '💾 Salvar Capítulo' : 'Criar Capítulo');
  refreshIconFieldPreview('sec-icon', 'sec-icon-preview', '✨');
  const modal = document.getElementById('section-modal');
  modal.classList.remove('hidden');
}

function closeSectionModal() {
  const modal = document.getElementById('section-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function toggleSectionLock(sectionId) {
  if (!isGMMode) return;
  const sec = appData.sections.find(s => s.id === sectionId);
  if (!sec) return;
  sec.restricted = !sec.restricted;
  saveDataToLocal();
  renderSidebar();
  refreshCurrentView();
  showToast(sec.restricted
    ? `🔒 Capítulo "${sec.title}" trancado: só o Modo Mestre acessa.`
    : `🔓 Capítulo "${sec.title}" liberado para os jogadores.`, 'info');
}

// ----- Mover registro entre capítulos -----
let pendingMoveItem = null;

function openMoveItemModal(sectionId, itemId) {
  if (!isGMMode) return;
  const section = appData.sections.find(s => s.id === sectionId);
  const item = section?.items.find(i => i.id === itemId);
  if (!item) return;
  pendingMoveItem = { sectionId, itemId };
  document.getElementById('move-item-desc').innerHTML =
    String(BW.ui.html`Mover <strong>${item.title}</strong> do capítulo <strong>${section.title}</strong> para:`);
  populateSectionSelect('move-item-target', sectionId);
  document.getElementById('move-item-category').value = item.category || '';
  const modal = document.getElementById('move-item-modal');
  modal.classList.remove('hidden');
}

function closeMoveItemModal() {
  const modal = document.getElementById('move-item-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  pendingMoveItem = null;
}

function moveItemToSection(fromSectionId, itemId, toSectionId, newCategory) {
  const from = appData.sections.find(s => s.id === fromSectionId);
  const to = appData.sections.find(s => s.id === toSectionId);
  if (!from || !to) return false;
  const idx = from.items.findIndex(i => i.id === itemId);
  if (idx === -1) return false;
  const [item] = from.items.splice(idx, 1);
  if (typeof newCategory === 'string') item.category = newCategory.trim();
  to.items.push(item);
  return true;
}

function confirmMoveItem() {
  if (!pendingMoveItem) return;
  const { sectionId, itemId } = pendingMoveItem;
  const targetId = document.getElementById('move-item-target').value;
  const newCat = document.getElementById('move-item-category').value;
  const to = appData.sections.find(s => s.id === targetId);
  if (targetId === sectionId) {
    const item = appData.sections.find(s => s.id === sectionId)?.items.find(i => i.id === itemId);
    if (item) item.category = newCat.trim();
  } else if (!moveItemToSection(sectionId, itemId, targetId, newCat)) {
    showToast('❌ Não foi possível mover o registro.', 'error');
    return;
  }
  closeMoveItemModal();
  saveDataToLocal();
  renderSidebar();
  refreshCurrentView();
  showToast(`📦 Registro movido para "${to?.title || targetId}"!`, 'success');
}

function deleteSection(sectionId) {
  const target = appData.sections.find(s => s.id === sectionId);
  showConfirmModal({
    title: '🗑️ Remover Capítulo',
    message: `Tem certeza que deseja excluir todo o capítulo "${target?.title || sectionId}" e todos os seus registros?`,
    confirmText: 'Remover Capítulo',
    onConfirm: () => {
      appData.sections = appData.sections.filter(s => s.id !== sectionId);
      if (currentSectionId === sectionId) currentSectionId = appData.sections[0]?.id || 'introducao';
      saveDataToLocal();
      renderSidebar();
      refreshCurrentView();
      showToast('🗑️ Capítulo removido.', 'info');
    }
  });
}

// =========================================================================
// EXPORTAÇÃO SEGURA DO APP ATUALIZADO (.HTML) & BACKUP JSON
// =========================================================================
// Cópia dos dados SEM capítulos trancados e SEM campanhas secretas (para distribuir aos jogadores)
function buildPlayerSafeData(data) {
  const clone = JSON.parse(JSON.stringify(data));
  clone.sections = (clone.sections || []).filter(s => !s.restricted);
  if (clone.timeline) {
    if (clone.timeline.restricted) {
      clone.timeline = { restricted: true, entries: [] };
    } else {
      const visible = (clone.timeline.entries || []).filter(e => !e.hidden);
      const ids = new Set(visible.map(e => e.id));
      visible.forEach(e => { e.links = (e.links || []).filter(l => ids.has(l.to)); });
      clone.timeline.entries = visible;
    }
  }
  return clone;
}

function exportUpdatedAppHTML(forPlayers = false) {
  if (!isGMMode) {
    showToast('🔒 Apenas o Modo Mestre pode salvar um novo arquivo HTML padrão.', 'error');
    return;
  }
  try {
    const docClone = document.documentElement.cloneNode(true);

    // Remove elementos criados em tempo de execução (painel de dropdown, enquadrador de imagem...)
    docClone.querySelectorAll('[data-runtime-ui], #bw-info-modal').forEach(el => el.remove());
    // Preferências de acessibilidade são de cada pessoa (ficam no navegador), não do arquivo
    docClone.style.zoom = '';
    ['data-contraste', 'data-sem-animacao', 'data-sublinhar'].forEach(a => docClone.removeAttribute(a));

    // Ocultar TODOS os modais e limpar conteúdos transitórios (sem vazar DOM do Modo Mestre!)
    // Casca v1.0: gaveta fechada e trilho vazio (ele é redesenhado ao abrir o arquivo)
    docClone.querySelectorAll('.is-aberta').forEach(el => el.classList.remove('is-aberta'));
    const trilho = docClone.querySelector('#trilho');
    if (trilho) trilho.innerHTML = '';
    docClone.querySelectorAll('[id$="-modal"]').forEach(m => {
      m.classList.add('hidden');
      m.classList.remove('flex');
    });

    ['#toast-container', '#sections-nav', '#subcategory-tabs', '#content-area', '#modal-body', '#wizard-body', '#generator-body', '#sheets-manager-body', '#tl-links-editor'].forEach(sel => {
      const el = docClone.querySelector(sel);
      if (el) el.innerHTML = '';
    });

    // Resetar UI da barra lateral e cabeçalho para estado Trancado (Modo Jogador)
    const statusEl = docClone.querySelector('#gm-status-text');
    if (statusEl) {
      statusEl.textContent = 'Trancado (Modo Jogador)';
      statusEl.dataset.ativo = '0';
    }
    const authBtn = docClone.querySelector('#gm-auth-btn');
    BW.ui.icone.texto(authBtn, '🔑 Desbloquear');
    ['#gm-extra-actions', '#set-default-book-btn', '#export-html-btn', '#reset-db-btn', '#add-item-btn', '#import-item-btn', '#subcategory-tabs'].forEach(sel => {
      const el = docClone.querySelector(sel);
      if (el) el.classList.add('hidden');
    });

    const secIcon = docClone.querySelector('#current-section-icon');
    const secTitle = docClone.querySelector('#current-section-title');
    const secSub = docClone.querySelector('#current-section-subtitle');
    if (secIcon) secIcon.textContent = '📖';
    if (secTitle) secTitle.textContent = 'Introdução & Atributos';
    if (secSub) secSub.textContent = 'Carregando grimório...';
    const searchEl = docClone.querySelector('#global-search');
    if (searchEl) searchEl.setAttribute('value', '');

    // Versão dos jogadores: sem botões/área do Mestre visíveis no arquivo
    if (forPlayers) {
      docClone.querySelectorAll('#export-players-html-btn, #export-players-json-btn').forEach(el => el.classList.add('hidden'));
    }

    // Embutir imagens do IndexedDB em Base64 no JSON exportado para portabilidade total
    const sourceData = forPlayers ? buildPlayerSafeData(appData) : appData;
    const portableData = inlineMediaRefsForExport(sourceData);
    const dbScript = docClone.querySelector('#bits-world-database');
    if (dbScript) {
      // Escapa "<" + "/" para que um texto com a tag de fechamento de script não quebre o arquivo
      dbScript.textContent = '\n' + JSON.stringify(portableData, null, 2).replace(/<\//g, '<\\/') + '\n';
    }

    // Chave própria do arquivo exportado (lida por storage.js): o livro dele não se mistura com o do site
    let chave = docClone.querySelector('meta[name="bw-storage-key"]');
    if (!chave) {
      chave = document.createElement('meta');
      chave.setAttribute('name', 'bw-storage-key');
      docClone.querySelector('head').prepend(chave);
    }
    chave.setAttribute('content', `bits_world_rpg_custom_${Date.now()}`);

    const finalHTML = '<!DOCTYPE html>\n' + docClone.outerHTML;
    const blob = new Blob([finalHTML], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fileName = forPlayers ? 'Bits_World_RPG_Jogadores.html' : 'Bits_World_RPG_Atualizado.html';
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(forPlayers
      ? `👥 "${fileName}" gerado SEM capítulos trancados e campanhas secretas!`
      : `💾 Arquivo "${fileName}" salvo sem vazamentos de DOM!`, 'success');
  } catch (err) {
    showToast('❌ Erro ao exportar HTML.', 'error');
  }
}

// O arquivo do livro (Exportar → Exportar livro / Importar livro) leva SÓ o livro: os capítulos
// (classes, subclasses, raças, regras, elementos, homebrew…), os ícones de elemento, a Linha do
// Tempo, a Loja e o Guia de Treino, mais a identificação e a impressão digital do padrão (bookBase,
// para o aviso de atualização). Fichas, preferências do aparelho e restos antigos ficam de fora,
// tanto ao exportar quanto ao importar.
const BOOK_FILE_KEYS = ['version', 'systemName', 'author', 'bookRevision', 'bookBase', 'layoutV53', 'effectsV54',
  'sections', 'elementIcons', 'timeline', 'shop', 'trainingGuide'];

function bookFileData(data) {
  const out = {};
  BOOK_FILE_KEYS.forEach(k => { if (data && data[k] !== undefined) out[k] = data[k]; });
  return out;
}

function exportJSON(forPlayers = false) {
  if (forPlayers && !isGMMode) return;
  // Versão "jogadores" tira os capítulos trancados e a Linha do Tempo secreta
  const portableData = inlineMediaRefsForExport(bookFileData(forPlayers ? buildPlayerSafeData(appData) : appData));
  const blob = new Blob([JSON.stringify(portableData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = forPlayers ? 'bits_world_livro_jogadores.json' : 'bits_world_livro.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(forPlayers ? '👥 Livro dos jogadores exportado (sem conteúdo trancado)!' : '📤 Livro exportado!', 'success');
}

function importJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (isPlayerSheetData(parsed)) {
        // Este botão é só do livro: ficha entra pela própria Ficha (mesmo se vier com capítulos colados)
        showToast('⚠️ Este arquivo é uma ficha, não o livro. Para trazê-la, use Importar ficha, na Ficha.', 'warning');
        return;
      }
      // Backup Completo (Menu → Backup): este botão é do livro, então usa só o livro de dentro dele
      const doBackup = parsed && parsed.type === 'bitsworld-full-backup' && parsed.book && Array.isArray(parsed.book.sections);
      const livro = bookFileData(doBackup ? parsed.book : parsed);
      if (Array.isArray(livro.sections)) {
        await migrateObjectImagesToIDB(livro);
        // "Lembrar depois" do aviso de atualização é deste aparelho: continua o mesmo
        if (appData && appData.bookUpdateSnooze !== undefined) livro.bookUpdateSnooze = appData.bookUpdateSnooze;
        appData = livro;
        ensureTimelineData(appData);
        saveDataToLocal();
        renderSidebar();
        refreshCurrentView();
        showToast(doBackup
          ? '📥 Livro do Backup Completo carregado! As fichas não mudaram (para restaurá-las, use Restaurar backup no Menu).'
          : '📥 Livro importado!', 'success');
      } else {
        showToast('❌ Estrutura de JSON incompatível.', 'error');
      }
    } catch (err) {
      showToast('❌ JSON inválido.', 'error');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function confirmResetDatabase() {
  showConfirmModal({
    title: '↺ Restaurar Padrão do Livro',
    message: 'Todas as edições locais não exportadas no Grimório serão descartadas para restaurar o Padrão do Livro. Continuar?',
    confirmText: 'Restaurar Padrão',
    onConfirm: () => {
      localStorage.removeItem(STORAGE_KEY);
      loadInitialData();
      renderSidebar();
      refreshCurrentView();
      showToast('↺ Grimório restaurado para o Padrão do Livro atual!', 'info');
    }
  });
}
