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
  modal.classList.add('flex');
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
    descEl.innerHTML = 'Confirme a <strong class="text-amber-300">palavra-chave do Mestre</strong> para definir o estado atual do grimório como o <strong class="text-cyan-300">novo Padrão do Livro</strong>.';
  } else {
    titleEl.innerHTML = '🔑 Selo Arcano do Mestre';
    descEl.innerHTML = 'Insira a <strong class="text-amber-300">palavra-chave do Mestre</strong> para liberar a edição completa do grimório e acessar a seção confidencial de <strong class="text-purple-300">Monstros &amp; NPCs</strong>.';
  }

  document.getElementById('gm-password-input').value = '';
  const modal = document.getElementById('gm-password-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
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
    statusEl.className = 'text-[11px] font-mono text-emerald-400 font-bold';
    authBtn.textContent = '🔒 Trancar';
    gmExtra.classList.remove('hidden');
    if (setDefBtn) setDefBtn.classList.remove('hidden');
    if (expHtmlBtn) expHtmlBtn.classList.remove('hidden');
    resetBtn.classList.remove('hidden');
  } else {
    statusEl.textContent = 'Trancado (Modo Jogador)';
    statusEl.className = 'text-[11px] font-mono text-slate-400';
    authBtn.textContent = '🔑 Desbloquear';
    gmExtra.classList.add('hidden');
    if (setDefBtn) setDefBtn.classList.add('hidden');
    if (expHtmlBtn) expHtmlBtn.classList.add('hidden');
    resetBtn.classList.add('hidden');
  }
}

function refreshCurrentView() {
  if (currentView === 'SHEET') renderCharacterSheetView();
  else if (currentView === 'SIMULATOR') renderDiceSimulatorView();
  else if (currentView === 'TRAINING') renderTrainingView();
  else if (currentView === 'TIMELINE') renderTimelineView();
  else if (currentView === 'MENU') renderMenuView();
  else if (currentView === 'TABLE') renderTableModeView();
  else if (currentView === 'MULTIPLAYER') renderMultiplayerView();
  else renderMainContent();
}

// =========================================================================
// NAVEGAÇÃO
// =========================================================================
function getCurrentSection() {
  return appData.sections.find(s => s.id === currentSectionId) || appData.sections[0];
}

function renderSidebar() {
  const nav = document.getElementById('sections-nav');
  const sheetBtn = document.getElementById('nav-character-sheet-btn');
  const simBtn = document.getElementById('nav-dice-sim-btn');

  if (sheetBtn) {
    sheetBtn.className = currentView === 'SHEET'
      ? 'w-full py-2 px-3 rounded bg-gradient-to-r from-emerald-800 via-teal-700 to-emerald-800 border-2 border-emerald-300 text-white font-display font-bold text-xs tracking-wider flex items-center justify-between shadow-lg cursor-pointer'
      : 'w-full py-2 px-3 rounded bg-gradient-to-r from-emerald-950 via-teal-900 to-emerald-950 hover:from-emerald-900 hover:to-emerald-900 border-2 border-emerald-500/70 text-emerald-200 font-display font-bold text-xs tracking-wider flex items-center justify-between shadow cursor-pointer';
  }

  if (simBtn) {
    simBtn.className = currentView === 'SIMULATOR'
      ? 'w-full py-2 px-3 rounded bg-gradient-to-r from-rose-800 via-amber-800 to-rose-800 border-2 border-amber-300 text-white font-display font-bold text-xs tracking-wider flex items-center justify-between shadow-lg cursor-pointer'
      : 'w-full py-2 px-3 rounded bg-gradient-to-r from-rose-950 via-amber-950 to-rose-950 hover:from-rose-900 hover:to-amber-900 border border-rose-500/80 text-rose-200 font-display font-bold text-xs tracking-wider flex items-center justify-between shadow cursor-pointer';
  }
  const trainBtn = document.getElementById('nav-training-btn');
  if (trainBtn) {
    trainBtn.className = currentView === 'TRAINING'
      ? 'w-full py-2 px-3 rounded bg-gradient-to-r from-cyan-800 via-indigo-800 to-cyan-800 border-2 border-cyan-300 text-white font-display font-bold text-xs tracking-wider flex items-center justify-between shadow-lg cursor-pointer'
      : 'w-full py-2 px-3 rounded bg-gradient-to-r from-cyan-950 via-indigo-950 to-cyan-950 hover:from-cyan-900 hover:to-indigo-900 border border-cyan-500/80 text-cyan-200 font-display font-bold text-xs tracking-wider flex items-center justify-between shadow cursor-pointer';
  }
  const menuBtn = document.getElementById('nav-menu-btn');
  if (menuBtn) menuBtn.classList.toggle('is-active', currentView === 'MENU');
  const mpBtn = document.getElementById('nav-mp-btn');
  if (mpBtn) mpBtn.classList.toggle('is-active', currentView === 'MULTIPLAYER');
  const tblBtn = document.getElementById('nav-table-btn');
  if (tblBtn) tblBtn.classList.toggle('is-active', currentView === 'TABLE');
  const tlBtn = document.getElementById('nav-timeline-btn');
  if (tlBtn) {
    tlBtn.className = currentView === 'TIMELINE'
      ? 'w-full py-2 px-3 rounded bg-gradient-to-r from-purple-800 via-indigo-800 to-purple-800 border-2 border-purple-300 text-white font-display font-bold text-xs tracking-wider flex items-center justify-between shadow-lg cursor-pointer'
      : 'w-full py-2 px-3 rounded bg-gradient-to-r from-purple-950 via-indigo-950 to-purple-950 hover:from-purple-900 hover:to-indigo-900 border border-purple-500/80 text-purple-200 font-display font-bold text-xs tracking-wider flex items-center justify-between shadow cursor-pointer';
  }

  let html = '';
  appData.sections.forEach(sec => {
    const isActive = currentView === 'GRIMOIRE' && sec.id === currentSectionId && !searchQuery;
    const isLocked = sec.restricted && !isGMMode;

    html += `
      <div onclick="selectSection('${escJs(sec.id)}')" class="bw-sec-row ${isActive ? 'is-active' : ''} flex items-center justify-between px-3 py-2 rounded text-xs font-medium cursor-pointer border ${
        isActive
          ? 'bg-amber-500/15 border-grimoire-gold text-amber-300 font-bold'
          : isLocked
            ? 'bg-grimoire-950/60 border-slate-800/70 text-slate-500 hover:text-slate-300'
            : 'bg-grimoire-850/60 border-transparent hover:border-grimoire-border text-slate-200'
      }">
        <div class="flex items-center gap-2 truncate">
          <span class="text-sm flex items-center">${renderIconHTML(sec.icon, '📜', 20)}</span>
          <span class="truncate">${esc(sec.title)}</span>
          ${sec.restricted ? `<span class="text-[10px]">${isGMMode ? '🔓' : '🔒'}</span>` : ''}
        </div>
        <div class="flex items-center gap-1">
          <span class="px-1.5 py-0.5 rounded bg-grimoire-950 border border-slate-800 font-mono text-[10px] text-slate-400">
            ${isLocked ? '•••' : sec.items.length}
          </span>
          ${isGMMode ? `
            <span class="bw-sec-actions">
              <button onclick="event.stopPropagation(); toggleSectionLock('${escJs(sec.id)}')" class="px-0.5 text-xs" title="${sec.restricted ? 'Destrancar capítulo (liberar para jogadores)' : 'Trancar capítulo (só Modo Mestre)'}">${sec.restricted ? '🔒' : '🔓'}</button>
              <button onclick="event.stopPropagation(); openSectionModal('${escJs(sec.id)}')" class="px-0.5 text-xs" title="Editar capítulo (nome, ícone, trancar)">✏️</button>
              ${sec.id !== 'introducao' ? `<button onclick="deleteSection('${escJs(sec.id)}', event)" class="px-0.5 text-red-400 hover:text-red-300 text-xs" title="Remover Capítulo">✕</button>` : ''}
            </span>
          ` : ''}
        </div>
      </div>
    `;
  });

  nav.innerHTML = html;
}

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

  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('sidebar-backdrop').classList.add('hidden');

  renderSidebar();
  renderMainContent();
}

function openCharacterSheetView() {
  currentView = 'SHEET';
  searchQuery = '';
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('sidebar-backdrop').classList.add('hidden');
  renderSidebar();
  renderCharacterSheetView();
}

function openDiceSimulatorView() {
  currentView = 'SIMULATOR';
  searchQuery = '';
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('sidebar-backdrop').classList.add('hidden');
  renderSidebar();
  renderDiceSimulatorView();
}

function openTrainingView() {
  currentView = 'TRAINING';
  searchQuery = '';
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('sidebar-backdrop').classList.add('hidden');
  renderSidebar();
  renderTrainingView();
}

function openTimelineView() {
  currentView = 'TIMELINE';
  searchQuery = '';
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('sidebar-backdrop').classList.add('hidden');
  renderSidebar();
  renderTimelineView();
}

function selectSubcategory(cat) {
  currentSubcategory = cat;
  renderMainContent();
}

// =========================================================================
// RENDERIZAÇÃO PRINCIPAL DO GRIMÓRIO
// =========================================================================
function renderMainContent() {
  if (currentView === 'SHEET') { renderCharacterSheetView(); return; }
  if (currentView === 'SIMULATOR') { renderDiceSimulatorView(); return; }
  if (currentView === 'TRAINING') { renderTrainingView(); return; }
  if (currentView === 'TIMELINE') { renderTimelineView(); return; }
  if (currentView === 'MENU') { renderMenuView(); return; }
  if (currentView === 'TABLE') { renderTableModeView(); return; }
  if (currentView === 'MULTIPLAYER') { renderMultiplayerView(); return; }

  const contentArea = document.getElementById('content-area');
  const tabsBar = document.getElementById('subcategory-tabs');
  const addItemBtn = document.getElementById('add-item-btn');
  document.getElementById('header-actions-bar').classList.remove('hidden');

  if (searchQuery.trim().length > 0) {
    setHeaderIcon('🔍');
    document.getElementById('current-section-title').textContent = `Busca: "${searchQuery}"`;
    document.getElementById('current-section-subtitle').textContent = 'Filtrando registros em todos os capítulos liberados';
    tabsBar.innerHTML = '';
    tabsBar.classList.add('hidden');
    addItemBtn.classList.add('hidden');

    const q = searchQuery.toLowerCase();
    const results = [];

    appData.sections.forEach(sec => {
      if (sec.restricted && !isGMMode) return;
      sec.items.forEach(item => {
        const subBlob = (item.subraces || []).map(sr => `${sr.name} ${sr.desc} ${(sr.skills || []).map(s => `${s.name} ${s.desc}`).join(' ')}`).join(' ');
        const blob = `${item.title} ${item.category} ${item.badge} ${item.subtitle} ${item.summary} ${item.lore} ${item.stats} ${subBlob}`.toLowerCase();
        if (blob.includes(q)) results.push({ sec, item });
      });
    });

    if (results.length === 0) {
      contentArea.innerHTML = `
        <div class="mmo-window p-8 text-center space-y-2">
          <div class="text-3xl">📜</div>
          <p class="font-display font-bold text-amber-300">Nenhum registro encontrado no grimório</p>
          <p class="text-xs text-slate-400">Tente buscar por outro termo ou verifique se o Modo Mestre está ativo para itens restritos.</p>
        </div>
      `;
      return;
    }

    contentArea.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      ${results.map(r => buildCardHTML(r.sec, r.item, true)).join('')}
    </div>`;
    return;
  }

  const section = getCurrentSection();
  if (!section) return;

  if (section.restricted && !isGMMode) {
    currentSectionId = 'introducao';
    renderSidebar();
    renderMainContent();
    return;
  }

  setHeaderIcon(section.icon, '📖');
  document.getElementById('current-section-title').textContent = section.title;
  document.getElementById('current-section-subtitle').textContent = section.subtitle || '';

  if (isGMMode) addItemBtn.classList.remove('hidden');
  else addItemBtn.classList.add('hidden');

  const getItemCat = (i) => (i.category && i.category.trim()) ? i.category.trim() : 'Geral';
  const categories = [...new Set(section.items.map(getItemCat))];
  if (categories.length > 1) {
    tabsBar.classList.remove('hidden');
    tabsBar.innerHTML = [
      `<button onclick="selectSubcategory('ALL')" class="px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer border ${
        currentSubcategory === 'ALL'
          ? 'bg-amber-500/20 border-grimoire-gold text-amber-300 font-bold'
          : 'bg-grimoire-950 border-slate-800 text-slate-400 hover:text-slate-200'
      }">Todos (${section.items.length})</button>`,
      ...categories.map(cat => {
        const count = section.items.filter(i => getItemCat(i) === cat).length;
        const active = currentSubcategory === cat;
        return `<button onclick="selectSubcategory('${escJs(cat)}')" class="px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer border ${
          active
            ? 'bg-cyan-950 border-cyan-400 text-cyan-200 font-bold'
            : 'bg-grimoire-950 border-slate-800 text-slate-400 hover:text-slate-200'
        }">${esc(cat)} (${count})</button>`;
      })
    ].join('');
  } else {
    tabsBar.classList.add('hidden');
    tabsBar.innerHTML = '';
  }

  const filteredItems = currentSubcategory === 'ALL'
    ? section.items
    : section.items.filter(i => getItemCat(i) === currentSubcategory);

  if (filteredItems.length === 0) {
    contentArea.innerHTML = `
      <div class="mmo-window p-8 text-center space-y-3">
        <div class="text-3xl">📜</div>
        <p class="font-display font-bold text-amber-300 text-base">Página em Branco</p>
        <p class="text-xs text-slate-400 max-w-md mx-auto">
          ${isGMMode
            ? 'O Modo Mestre está ativo! Clique no botão dourado "+ Novo Registro" no topo direito para começar a escrever neste capítulo.'
            : 'Desbloqueie o Modo Mestre na barra lateral esquerda para adicionar registros a este capítulo.'}
        </p>
      </div>
    `;
    return;
  }

  if (currentSubcategory === 'ALL' && categories.length > 1) {
    contentArea.innerHTML = categories.map(cat => {
      const groupItems = filteredItems.filter(i => getItemCat(i) === cat);
      return `
        <div class="mb-7">
          <div class="flex items-center gap-2 mb-3 pb-1.5 border-b border-grimoire-border">
            <span class="text-grimoire-gold text-xs">✦</span>
            <h3 class="font-display font-bold text-sm sm:text-base text-amber-300 uppercase tracking-wider">${esc(cat)}</h3>
            <span class="text-[11px] font-mono text-slate-400">(${groupItems.length})</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            ${groupItems.map(item => buildCardHTML(section, item, false)).join('')}
          </div>
        </div>
      `;
    }).join('');
  } else {
    contentArea.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        ${filteredItems.map(item => buildCardHTML(section, item, false)).join('')}
      </div>
    `;
  }
}

function buildCardHTML(section, item, showSectionName) {
  const imgUrl = sanitizeImageSrc(item.image);
  const hasImg = imgUrl.length > 0;
  const skillCount = (item.skills && item.skills.length) || 0;
  const subraceCount = (item.subraces && item.subraces.length) || 0;

  return `
    <article onclick="openDetailModal('${escJs(section.id)}', '${escJs(item.id)}')" class="mmo-window hover:border-grimoire-gold transition-colors duration-150 cursor-pointer flex flex-col justify-between overflow-hidden group">
      <div>
        <div class="px-3.5 py-2 mmo-titlebar flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-base shrink-0 flex items-center">${renderIconHTML(item.icon, '📜', 24)}</span>
            <h4 class="font-display font-bold text-sm text-amber-200 group-hover:text-amber-300 truncate">${esc(item.title)}</h4>
          </div>
          ${item.badge ? `<span class="px-1.5 py-0.5 rounded bg-grimoire-950 border border-cyan-500/40 font-mono text-[10px] text-cyan-300 shrink-0">${esc(item.badge)}</span>` : ''}
        </div>

        ${hasImg ? `
          <div class="bw-card-image">
            <img src="${esc(imgUrl)}" alt="${esc(item.title)}" onerror="this.parentElement.style.display='none'" style="${getImageFocusStyle(item.imageFocus)}" />
          </div>
        ` : ''}

        <div class="p-3.5 space-y-2">
          ${showSectionName ? `<div class="text-[10px] font-mono uppercase text-amber-400">${esc(section.title)} • ${esc(item.category || '')}</div>` : ''}
          ${item.subtitle ? `<p class="text-[11px] font-mono text-cyan-300/90 leading-snug">${esc(item.subtitle)}</p>` : ''}
          <p class="text-xs text-slate-300 leading-relaxed line-clamp-3">${esc(item.summary)}</p>
        </div>
      </div>

      <div class="px-3.5 py-2 bg-grimoire-950 border-t border-slate-800/90 flex items-center justify-between text-[11px]">
        <div class="flex items-center gap-2 font-mono text-[10px]">
          ${skillCount > 0 ? `<span class="px-1.5 py-0.5 rounded bg-purple-950 border border-purple-500/40 text-purple-300">✦ ${skillCount} Habilidade(s)</span>` : ''}
          ${subraceCount > 0 ? `<span class="px-1.5 py-0.5 rounded bg-amber-950 border border-amber-500/40 text-amber-300">🧬 ${subraceCount} Sub-raça(s)</span>` : ''}
          ${skillCount === 0 && subraceCount === 0 ? `<span class="text-slate-400 group-hover:text-amber-300">Abrir ficha →</span>` : ''}
        </div>

        ${isGMMode ? `
          <div class="flex items-center gap-1" onclick="event.stopPropagation()">
            <button onclick="openEditorModal('${escJs(section.id)}', '${escJs(item.id)}')" class="px-2 py-0.5 rounded mmo-btn text-amber-300 text-[10px] font-bold cursor-pointer" title="Editar">✏️</button>
            <button onclick="openMoveItemModal('${escJs(section.id)}', '${escJs(item.id)}')" class="px-2 py-0.5 rounded mmo-btn text-purple-200 text-[10px] font-bold cursor-pointer" title="Mover para outro capítulo">📦</button>
            <button onclick="deleteItem('${escJs(section.id)}', '${escJs(item.id)}')" class="px-2 py-0.5 rounded bg-red-950 border border-red-700 text-red-300 text-[10px] cursor-pointer">🗑️</button>
          </div>
        ` : ''}
      </div>
    </article>
  `;
}

// =========================================================================
// MODAL DE DETALHES
// =========================================================================
function renderAttributesTableHTML(rows, captionTitle = 'Tabela de Atributos Raciais') {
  if (!rows || rows.length === 0) return '';
  return `
    <div class="mmo-window overflow-hidden">
      <div class="px-3.5 py-2 mmo-titlebar flex items-center justify-between">
        <span class="font-display font-bold text-xs text-amber-300 uppercase tracking-wider">📊 ${esc(captionTitle)}</span>
        <span class="font-mono text-[10px] text-slate-400">Bônus Base</span>
      </div>
      <table class="w-full text-xs font-mono border-collapse">
        <thead>
          <tr class="bg-grimoire-950 text-slate-400 border-b border-grimoire-border">
            <th class="text-left py-2 px-3.5 font-semibold">Atributo</th>
            <th class="text-right py-2 px-3.5 font-semibold">Modificação Racial</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-800/80">
          ${rows.map((r, idx) => {
            const isPos = String(r.bonus).startsWith('+') && r.bonus !== '+0';
            const isNeg = String(r.bonus).startsWith('-');
            const valColor = isPos ? 'text-emerald-400 font-bold' : isNeg ? 'text-rose-400 font-bold' : 'text-slate-400';
            const rowBg = idx % 2 === 0 ? 'bg-grimoire-900/70' : 'bg-grimoire-950/50';
            return `
              <tr class="${rowBg}">
                <td class="py-1.5 px-3.5 text-slate-200">${esc(r.attr)}</td>
                <td class="py-1.5 px-3.5 text-right ${valColor}">${esc(r.bonus)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function getRankBadgeClass(rank) {
  const r = (rank || 'E').trim().toUpperCase();
  const map = {
    F: 'bg-slate-800 text-slate-200 border-slate-500',
    E: 'bg-emerald-950 text-emerald-300 border-emerald-500',
    D: 'bg-cyan-950 text-cyan-300 border-cyan-400',
    C: 'bg-blue-950 text-blue-300 border-blue-400',
    B: 'bg-purple-950 text-purple-300 border-purple-400',
    A: 'bg-amber-950 text-amber-300 border-amber-400',
    S: 'bg-rose-950 text-rose-300 border-rose-500'
  };
  return map[r] || map.E;
}

function renderSkillsGrimoireHTML(skills, choiceNote = '', title = 'Grimório de Habilidades', variant = 'gold') {
  if (!skills || skills.length === 0) return '';
  const isPurple = variant === 'purple';
  const windowCls = isPurple ? 'mmo-window-purple' : 'mmo-window-gold';
  const titlebarCls = isPurple ? 'mmo-titlebar-purple' : 'mmo-titlebar-gold';
  const headerTextCls = isPurple ? 'text-purple-200' : 'text-amber-300';
  const subTagCls = isPurple ? 'text-purple-300/75' : 'text-amber-200/70';
  const cardCls = isPurple ? 'subrace-skill-card' : 'skill-card';
  const starCls = isPurple ? 'text-purple-400' : 'text-amber-400';
  const skillNameCls = isPurple ? 'text-purple-200' : 'text-amber-200';
  const iconBorderColor = isPurple ? '#a855f7' : '#d4af37';

  return `
    <div class="${windowCls} overflow-hidden">
      <div class="px-4 py-2.5 ${titlebarCls} flex items-center justify-between">
        <span class="font-display font-bold text-xs sm:text-sm ${headerTextCls} uppercase tracking-wider flex items-center gap-2">
          <span>✨</span> ${esc(title)} (${skills.length})
        </span>
        <span class="font-mono text-[10px] ${subTagCls}">PODERES &amp; TRAÇOS</span>
      </div>
      ${choiceNote ? `
        <div class="px-4 py-2.5 bg-amber-950/70 border-b border-amber-500/50 flex items-center gap-2 text-xs text-amber-200">
          <span class="text-base shrink-0">📌</span>
          <div><strong class="font-mono uppercase text-amber-300">Regra de Escolha (Nível 1):</strong> ${esc(choiceNote)}</div>
        </div>
      ` : ''}
      <div class="p-4 space-y-3 bg-grimoire-950/80">
        ${skills.map(sk => {
          const iconSrc = sanitizeImageSrc(sk.icon);
          const hasIconImg = iconSrc.length > 0;
          return `
          <div class="${cardCls} rounded p-3.5 flex gap-3.5 items-start">
            ${hasIconImg ? `
              <div class="moba-skill-icon" style="border-color: ${iconBorderColor};">
                <img src="${esc(iconSrc)}" alt="${esc(sk.name)}" onerror="this.parentElement.style.display='none'" />
              </div>
            ` : ''}
            <div class="flex-1 min-w-0 space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/70 pb-1.5">
                <div class="flex items-center gap-2">
                  ${!hasIconImg ? `<span class="${starCls} text-xs">✦</span>` : ''}
                  <h5 class="font-display font-bold text-sm ${skillNameCls}">${esc(sk.name)}</h5>
                </div>
                <div class="flex items-center gap-1.5">
                  ${sk.type ? `<span class="text-[10px] font-mono text-cyan-300 bg-grimoire-950 px-2 py-0.5 rounded border border-cyan-500/30">${esc(sk.type)}</span>` : ''}
                  ${sk.rank ? `<span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${getRankBadgeClass(sk.rank)}">Rank ${esc(sk.rank)}</span>` : ''}
                </div>
              </div>
              <p class="text-xs text-slate-200 leading-relaxed">${esc(sk.desc).replace(/\n/g, '<br>')}</p>
            </div>
          </div>
        `}).join('')}
      </div>
    </div>
  `;
}

function formatBulletLines(text) {
  if (!text) return '';
  return esc(text)
    .replace(/^•\s(.+?):/gm, '<span class="text-amber-400">▸</span> <strong class="text-cyan-300">$1:</strong>')
    .replace(/^(\d+\.\s.+?):/gm, '<strong class="text-amber-300">$1:</strong>')
    .replace(/\n/g, '<br>');
}

function openDetailModal(sectionId, itemId) {
  const section = appData.sections.find(s => s.id === sectionId);
  if (!section) return;
  if (section.restricted && !isGMMode) {
    showToast('🔒 Conteúdo restrito ao Modo Mestre.', 'warning');
    return;
  }
  const item = section.items.find(i => i.id === itemId);
  if (!item) return;

  document.getElementById('modal-icon').innerHTML = renderIconHTML(item.icon, '📜', 36);
  document.getElementById('modal-title').textContent = item.title;
  document.getElementById('modal-subtitle').textContent = item.subtitle || section.title;

  const badgeEl = document.getElementById('modal-badge');
  if (item.badge) {
    badgeEl.textContent = item.badge;
    badgeEl.classList.remove('hidden');
  } else {
    badgeEl.classList.add('hidden');
  }

  const editBtn = document.getElementById('modal-edit-btn');
  const delBtn = document.getElementById('modal-delete-btn');
  if (isGMMode) {
    editBtn.classList.remove('hidden');
    delBtn.classList.remove('hidden');
    editBtn.onclick = () => { closeDetailModal(); openEditorModal(sectionId, itemId); };
    delBtn.onclick = () => { closeDetailModal(); deleteItem(sectionId, itemId); };
  } else {
    editBtn.classList.add('hidden');
    delBtn.classList.add('hidden');
  }

  const imgSrc = sanitizeImageSrc(item.image);
  const hasImg = imgSrc.length > 0;
  const loreHTML = item.lore ? `
    <div class="lore-box p-4 rounded">
      <div class="text-[11px] font-display font-bold uppercase tracking-widest text-grimoire-gold mb-1.5 flex items-center gap-1.5">
        <span>📜</span> Crônicas &amp; Descrição
      </div>
      <p class="font-lore text-base sm:text-[17px] text-amber-100/90 leading-relaxed italic">
        ${esc(item.lore).replace(/\n/g, '<br>')}
      </p>
    </div>
  ` : '';

  const statsHTML = item.stats ? `
    <div class="stats-box rounded overflow-hidden">
      <div class="px-3.5 py-2 bg-grimoire-850 border-b border-grimoire-border flex items-center justify-between">
        <span class="font-display font-bold text-xs text-cyan-300 uppercase tracking-wider">⚙️ Características Básicas &amp; Regras</span>
        <span class="font-mono text-[10px] text-slate-400">STATUS</span>
      </div>
      <div class="p-4 text-xs sm:text-[13px] text-slate-200 leading-relaxed space-y-1">
        ${formatBulletLines(item.stats)}
      </div>
    </div>
  ` : '';

  const customTableHTML = (item.customTable && item.customTable.rows) ? `
    <div class="mmo-window-gold overflow-hidden">
      <div class="px-4 py-2.5 mmo-titlebar-gold flex items-center justify-between">
        <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase tracking-wider">📐 ${esc(item.customTable.title || 'Tabela Oficial')}</span>
        <span class="font-mono text-[10px] text-amber-200/70">CONSULTA RÁPIDA</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs sm:text-sm font-mono border-collapse">
          <thead>
            <tr class="bg-grimoire-950 text-amber-300 border-b border-grimoire-border">
              ${item.customTable.headers.map(h => `<th class="py-2.5 px-4 text-center font-bold border-r border-slate-800/80 last:border-r-0">${esc(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800/80">
            ${item.customTable.rows.map((row, idx) => `
              <tr class="${idx % 2 === 0 ? 'bg-grimoire-900/80' : 'bg-grimoire-950/60'}">
                ${row.map((cell, cIdx) => {
                  const isModCol = cIdx % 2 === 1;
                  const isPos = isModCol && String(cell).startsWith('+') && cell !== '+0';
                  const isNeg = isModCol && String(cell).startsWith('-');
                  const cls = isModCol
                    ? (isPos ? 'text-emerald-400 font-bold' : isNeg ? 'text-rose-400 font-bold' : 'text-cyan-300 font-bold')
                    : 'text-slate-200 font-semibold';
                  return `<td class="py-2 px-4 text-center border-r border-slate-800/80 last:border-r-0 ${cls}">${esc(cell)}</td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  ` : '';

  const attrTableHTML = renderAttributesTableHTML(item.attributesTable, `Atributos Base — ${item.title}`);
  const skillsHTML = renderSkillsGrimoireHTML(
    item.skills,
    item.skillChoiceNote,
    item.subraces && item.subraces.length > 0 ? 'Grimório de Habilidades Base (Comuns)' : 'Grimório de Habilidades',
    'gold'
  );

  const subracesHTML = (item.subraces && item.subraces.length > 0) ? `
    <div class="space-y-4 pt-2">
      <div class="flex items-center gap-2 pb-1.5 border-b-2 border-purple-500/60">
        <span class="text-lg">🧬</span>
        <h4 class="font-display font-bold text-base text-purple-300 uppercase tracking-wider">Sub-Raças &amp; Linhagens Variantes (${item.subraces.length})</h4>
      </div>
      <div class="space-y-5">
        ${item.subraces.map(sr => {
          const srSkills = getNormalizedSubraceSkills(sr);
          return `
            <div class="subrace-card rounded overflow-hidden shadow-lg">
              <div class="px-4 py-2.5 bg-purple-950/90 border-b border-purple-500/50 flex flex-wrap items-center justify-between gap-2">
                <h5 class="font-display font-bold text-sm sm:text-base text-purple-200">⚜️ ${esc(sr.name)}</h5>
                ${sr.badge ? `<span class="px-2 py-0.5 rounded bg-grimoire-950 border border-purple-400/50 font-mono text-[10px] text-purple-300">${esc(sr.badge)}</span>` : ''}
              </div>
              <div class="p-4 space-y-4">
                ${sr.desc ? `<p class="font-lore text-base text-slate-200 italic leading-relaxed">${esc(sr.desc).replace(/\n/g, '<br>')}</p>` : ''}
                ${sr.attributesTable && sr.attributesTable.length > 0 ? renderAttributesTableHTML(sr.attributesTable, `Atributos — ${sr.name}`) : ''}
                ${renderSkillsGrimoireHTML(srSkills, sr.skillChoiceNote, `Grimório de Habilidades — ${sr.name}`, 'purple')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  ` : '';

  document.getElementById('modal-body').innerHTML = `
    ${hasImg ? `
      <div class="rounded border-2 border-grimoire-border bg-grimoire-950 p-2 flex justify-center">
        <img src="${esc(imgSrc)}" alt="${esc(item.title)}" onerror="this.parentElement.style.display='none'" class="max-h-72 object-contain" />
      </div>
    ` : ''}
    ${loreHTML}
    ${customTableHTML}
    <div class="grid grid-cols-1 ${attrTableHTML ? 'lg:grid-cols-3' : ''} gap-4 items-start">
      <div class="${attrTableHTML ? 'lg:col-span-2' : ''}">${statsHTML}</div>
      ${attrTableHTML ? `<div>${attrTableHTML}</div>` : ''}
    </div>
    ${skillsHTML}
    ${subracesHTML}
  `;

  const modal = document.getElementById('detail-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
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

function renderStructuredMechanicalEditor(sectionId) {
  const box = document.getElementById('structured-mechanical-editor');
  if (!box) return;

  if (sectionId === 'classes') {
    if (!currentEditingMechData) {
      currentEditingMechData = { hpBase: 10, mpBase: 10, defBase: 10, esqBase: 10, extraMasteries: 0, attrs: { FOR: 0, VIT: 0, AGI: 0, DES: 0, INT: 0, MEN: 0, CON: 0, SOR: 0 } };
    }
    const md = currentEditingMechData;
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="text-[11px] font-mono uppercase text-emerald-300 font-bold">⚙️ Dados Mecânicos Estruturados da Classe (Sincronia Direta com Wizard &amp; Ficha)</div>
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono">
        <div><label class="block text-[10px] text-slate-400">HP Base (+VIT)</label><input type="number" value="${md.hpBase ?? 10}" oninput="currentEditingMechData.hpBase = Number(this.value)" class="sheet-input w-full text-center" /></div>
        <div><label class="block text-[10px] text-slate-400">MP Base (+MEN)</label><input type="number" value="${md.mpBase ?? 10}" oninput="currentEditingMechData.mpBase = Number(this.value)" class="sheet-input w-full text-center" /></div>
        <div><label class="block text-[10px] text-slate-400">DEF Base</label><input type="number" value="${md.defBase ?? 10}" oninput="currentEditingMechData.defBase = Number(this.value)" class="sheet-input w-full text-center" /></div>
        <div><label class="block text-[10px] text-slate-400">ESQ Base</label><input type="number" value="${md.esqBase ?? 10}" oninput="currentEditingMechData.esqBase = Number(this.value)" class="sheet-input w-full text-center" /></div>
        <div><label class="block text-[10px] text-slate-400">Maestrias Extras</label><input type="number" min="0" value="${md.extraMasteries ?? 0}" oninput="currentEditingMechData.extraMasteries = Number(this.value)" class="sheet-input w-full text-center text-amber-300" /></div>
      </div>
      <div class="grid grid-cols-4 sm:grid-cols-8 gap-1.5 text-xs font-mono">
        ${['FOR','VIT','AGI','DES','INT','MEN','CON','SOR'].map(k => `
          <div><label class="block text-[10px] text-center text-cyan-300">+${k}</label><input type="number" value="${md.attrs?.[k] ?? 0}" oninput="if(!currentEditingMechData.attrs) currentEditingMechData.attrs={}; currentEditingMechData.attrs['${k}']=Number(this.value)" class="sheet-input w-full text-center" /></div>
        `).join('')}
      </div>
      ${renderDraftToggleHTML()}
    `;
  } else if (sectionId === 'subclasses') {
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="text-[11px] font-mono uppercase text-emerald-300 font-bold">⚙️ Situação da Subclasse</div>
      ${renderDraftToggleHTML()}
    `;
  } else if (sectionId === 'racas') {
    if (!currentEditingMechData) {
      currentEditingMechData = { speed: '2m', basePP: 8, isUndead: false, hasATP: false, birthResistCount: 1, birthWeaknessCount: 1, affinities: {} };
    }
    if (!currentEditingMechData.affinities) currentEditingMechData.affinities = {};
    if (typeof currentEditingMechData.birthResistCount !== 'number') currentEditingMechData.birthResistCount = 1;
    if (typeof currentEditingMechData.birthWeaknessCount !== 'number') currentEditingMechData.birthWeaknessCount = 1;
    const md = currentEditingMechData;
    const affStepOptions = [
      { val: 0, label: 'Neutro (0)' },
      { val: -1, label: 'Fraqueza (-1)' },
      { val: 0.5, label: 'Meia-Resist. (+0.5)' },
      { val: 1, label: 'Resistência (+1)' },
      { val: 2, label: 'Resist. Sup. (+2)' },
      { val: 3, label: 'Nulificação (+3)' },
      { val: 4, label: 'Absorção (+4)' }
    ];
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="text-[11px] font-mono uppercase text-emerald-300 font-bold">🧬 Dados Mecânicos Estruturados da Raça</div>
      <div class="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs font-mono items-center">
        <div><label class="block text-[10px] text-slate-400">Deslocamento</label><input type="text" value="${esc(md.speed || '2m')}" oninput="currentEditingMechData.speed = this.value" class="sheet-input w-full text-center" /></div>
        <div><label class="block text-[10px] text-slate-400">PP Base</label><input type="number" value="${md.basePP ?? 8}" oninput="currentEditingMechData.basePP = Number(this.value)" class="sheet-input w-full text-center" /></div>
        <div><label class="block text-[10px] text-emerald-300" title="Quantas resistências de nascença o Wizard rola para esta raça">Nasc. Resist.</label><input type="number" min="0" max="10" value="${md.birthResistCount ?? 1}" oninput="currentEditingMechData.birthResistCount = Math.max(0, Math.floor(Number(this.value) || 0))" class="sheet-input w-full text-center text-emerald-300 font-bold" /></div>
        <div><label class="block text-[10px] text-rose-300" title="Quantas fraquezas de nascença o Wizard rola para esta raça">Nasc. Fraq.</label><input type="number" min="0" max="10" value="${md.birthWeaknessCount ?? 1}" oninput="currentEditingMechData.birthWeaknessCount = Math.max(0, Math.floor(Number(this.value) || 0))" class="sheet-input w-full text-center text-rose-300 font-bold" /></div>
        <label class="flex items-center gap-1.5 pt-3 cursor-pointer"><input type="checkbox" ${md.hasATP ? 'checked' : ''} onchange="currentEditingMechData.hasATP = this.checked" /><span>Barra ATP</span></label>
        <label class="flex items-center gap-1.5 pt-3 cursor-pointer"><input type="checkbox" ${md.isUndead ? 'checked' : ''} onchange="currentEditingMechData.isUndead = this.checked" /><span>Undead (Base)</span></label>
      </div>
      <div class="pt-2 border-t border-slate-800 space-y-1.5">
        <div class="text-[10px] font-mono uppercase text-cyan-300 font-bold">🔥 Afinidades Elementais Fixas da Raça (Opcional — aplicadas além da nascença)</div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-1.5 text-[11px] font-mono">
          ${BASE_ELEMENTS_LIST.map(el => {
            const curAff = md.affinities?.[el.id] || { step: 0, control: 0 };
            return `
              <div class="p-1.5 rounded bg-grimoire-950 border border-slate-800 space-y-1">
                <div class="text-[10px] font-bold text-slate-200 truncate flex items-center gap-1">${renderElementIconHTML(el, 14)} ${el.name}</div>
                <select onchange="updateEditingRaceAffinity('${el.id}', 'step', Number(this.value))" class="sheet-input w-full text-[10px] py-0.5 px-1">
                  ${affStepOptions.map(op => `<option value="${op.val}" ${Number(curAff.step || 0) === op.val ? 'selected' : ''}>${op.label}</option>`).join('')}
                </select>
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[9px] text-slate-400">Ctrl:</span>
                  <input type="number" value="${curAff.control || 0}" oninput="updateEditingRaceAffinity('${el.id}', 'control', Number(this.value))" class="sheet-input w-14 text-center text-[10px] py-0.5 text-cyan-300" />
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
      <div class="pt-2 border-t border-slate-800 space-y-1.5">
        <div class="text-[10px] font-mono uppercase text-emerald-300 font-bold">⚙️ Mecânica da Raça (aplicada pelo Wizard, Gerador e Level Up)</div>
        ${renderFxEditor(md.effects, "bwFxEnsure(currentEditingMechData, 'effects')", 'race', "renderStructuredMechanicalEditor('racas')")}
      </div>
    `;
  } else {
    box.classList.add('hidden');
    box.innerHTML = '';
  }
}

// "🚧 Em escrita": a classe/subclasse aparece no livro, mas ninguém consegue escolher
function renderDraftToggleHTML() {
  const on = Boolean(currentEditingMechData && currentEditingMechData.draft);
  return `
    <label class="flex items-center gap-2 text-xs cursor-pointer pt-1">
      <input type="checkbox" ${on ? 'checked' : ''} onchange="if (this.checked) { currentEditingMechData = currentEditingMechData || {}; currentEditingMechData.draft = true; } else if (currentEditingMechData) { delete currentEditingMechData.draft; }" />
      <span>🚧 <strong class="text-amber-300">Em escrita (rascunho)</strong>: aparece no livro para referência, mas não pode ser escolhida na criação, no Gerador nem no Level Up.</span>
    </label>`;
}

// Escopo do formulário de mecânica pelo capítulo sendo editado
function editingFxScope() {
  const sec = document.getElementById('edit-section-id')?.value;
  return sec === 'classes' ? 'class' : (sec === 'racas' ? 'race' : '');
}

function updateEditingRaceAffinity(elId, prop, val) {
  if (!currentEditingMechData) return;
  if (!currentEditingMechData.affinities) currentEditingMechData.affinities = {};
  const cur = currentEditingMechData.affinities[elId] || { step: 0, control: 0 };
  cur[prop] = Number(val) || 0;
  if (cur.step === 0 && cur.control === 0) {
    delete currentEditingMechData.affinities[elId];
  } else {
    currentEditingMechData.affinities[elId] = cur;
  }
}

function renderRaceAttrEditorGrid() {
  const container = document.getElementById('race-attr-editor-grid');
  if (!container) return;
  if (!currentEditingAttrTable || currentEditingAttrTable.length === 0) {
    container.innerHTML = `<p class="col-span-full text-[11px] text-slate-400 italic">Sem tabela de bônus de atributos (clique no botão acima se estiver criando uma Raça).</p>`;
    return;
  }
  container.innerHTML = currentEditingAttrTable.map((row, idx) => `
    <div class="p-2 rounded bg-grimoire-900 border border-slate-800 text-xs">
      <div class="text-[10px] font-mono text-slate-400 truncate">${esc(row.attr)}</div>
      <input type="text" value="${esc(row.bonus)}" oninput="currentEditingAttrTable[${idx}].bonus = this.value" class="sheet-input w-full text-center font-mono font-bold text-emerald-300 mt-1" />
    </div>
  `).join('');
}

function populateDefaultRaceAttrEditor() {
  currentEditingAttrTable = [
    { attr: 'Pontos de Vida (HP)', bonus: '+2' },
    { attr: 'Pontos de Mana (MP)', bonus: '+2' },
    { attr: 'Força (FOR)', bonus: '+0' },
    { attr: 'Vitalidade (VIT)', bonus: '+0' },
    { attr: 'Agilidade (AGI)', bonus: '+0' },
    { attr: 'Destreza (DES)', bonus: '+0' },
    { attr: 'Inteligência (INT)', bonus: '+0' },
    { attr: 'Mentalidade (MEN)', bonus: '+0' },
    { attr: 'Conhecimento (CON)', bonus: '+0' },
    { attr: 'Sorte (SOR)', bonus: '+0' }
  ];
  renderRaceAttrEditorGrid();
}

function renderSkillCardEditorBlock(sk, onUpdatePrefix, onRemoveCall, onIconUploadCall, borderColor = 'border-amber-500/40') {
  const iconSrc = sanitizeImageSrc(sk.icon);
  const hasIcon = iconSrc.length > 0;
  return `
    <div class="p-3 rounded bg-grimoire-900 border ${borderColor} space-y-2.5">
      <div class="flex flex-col sm:flex-row gap-3 items-start">
        <div class="flex flex-col items-center gap-1.5 shrink-0">
          <div class="moba-skill-icon">
            ${hasIcon
              ? `<img src="${esc(iconSrc)}" alt="Ícone" />`
              : `<span class="text-slate-500 text-lg">⚔️</span>`}
          </div>
          <label class="px-2 py-0.5 rounded mmo-btn text-[10px] text-cyan-300 font-mono cursor-pointer text-center">
            🖼️ Ícone
            <input type="file" accept="image/*" class="hidden" onchange="${onIconUploadCall}" />
          </label>
          ${hasIcon ? `<button type="button" onclick="${onUpdatePrefix}.icon = ''; renderMainSkillsEditorList(); renderSubracesEditorList();" class="text-[9px] text-red-400 hover:underline cursor-pointer">Limpar</button>` : ''}
        </div>

        <div class="flex-1 w-full space-y-2">
          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div class="sm:col-span-5">
              <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Nome da Habilidade *</label>
              <input type="text" value="${esc(sk.name || '')}" oninput="${onUpdatePrefix}.name = this.value" placeholder="Ex: Bola de Fogo" class="w-full px-2.5 py-1.5 rounded bg-grimoire-950 border border-grimoire-border text-xs text-white" />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Rank</label>
              <select onchange="${onUpdatePrefix}.rank = this.value" class="w-full px-2 py-1.5 rounded bg-grimoire-950 border border-grimoire-border text-xs text-amber-300 font-mono font-bold">
                ${['F','E','D','C','B','A','S'].map(r => `<option value="${r}" ${(sk.rank || 'E').toUpperCase() === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
            <div class="sm:col-span-4">
              <label class="block text-[10px] font-mono uppercase text-slate-400 mb-0.5">Tipo / Tag</label>
              <input type="text" value="${esc(sk.type || '')}" oninput="${onUpdatePrefix}.type = this.value" placeholder="Ex: Habilidade Inata" class="w-full px-2.5 py-1.5 rounded bg-grimoire-950 border border-grimoire-border text-xs text-cyan-300" />
            </div>
            <div class="sm:col-span-1 flex items-end justify-end">
              <button type="button" onclick="${onRemoveCall}" class="w-full sm:w-auto px-2 py-1.5 rounded bg-red-950 border border-red-700 text-red-300 text-xs cursor-pointer" title="Remover Habilidade">🗑️</button>
            </div>
          </div>

          <div>
            <input type="text" value="${esc(sk.icon || '')}" oninput="${onUpdatePrefix}.icon = this.value" placeholder="Ou cole URL do ícone da habilidade..." class="w-full px-2.5 py-1 rounded bg-grimoire-950/70 border border-slate-800 text-[11px] text-slate-300" />
          </div>

          <div>
            <textarea rows="2" oninput="${onUpdatePrefix}.desc = this.value" placeholder="Descrição, custo de PA/MP, alcance e efeitos..." aria-label="Descrição da habilidade" class="w-full px-2.5 py-1.5 rounded bg-grimoire-950 border border-grimoire-border text-xs text-slate-100">${esc(sk.desc || '')}</textarea>
          </div>
          ${editingFxScope() ? `
          <details class="bw-fx-details" ${Object.keys(bwFxOfSkill(sk)).length ? 'open' : ''}>
            <summary>⚙️ Mecânica${Object.keys(bwFxOfSkill(sk)).length ? ` (${Object.keys(bwFxOfSkill(sk)).length} efeito${Object.keys(bwFxOfSkill(sk)).length > 1 ? 's' : ''})` : ''}</summary>
            ${renderFxEditor(bwFxOfSkill(sk), `bwFxEnsure(${onUpdatePrefix}, 'mechanics')`, editingFxScope(), 'renderMainSkillsEditorList(); renderSubracesEditorList();')}
          </details>` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderMainSkillsEditorList() {
  const container = document.getElementById('main-skills-editor-list');
  if (!container) return;
  if (currentEditingSkills.length === 0) {
    container.innerHTML = `<p class="text-[11px] text-slate-400 italic">Nenhuma habilidade base cadastrada. Clique em "+ Adicionar Habilidade".</p>`;
    return;
  }
  container.innerHTML = currentEditingSkills.map((sk, idx) =>
    renderSkillCardEditorBlock(
      sk,
      `currentEditingSkills[${idx}]`,
      `removeMainSkillEditorBlock(${idx})`,
      `handleMainSkillIconUpload(event, ${idx})`,
      'border-amber-500/40'
    )
  ).join('');
}

function addMainSkillEditorBlock() {
  currentEditingSkills.push({ name: '', rank: 'E', type: 'Habilidade', icon: '', desc: '' });
  renderMainSkillsEditorList();
}

function removeMainSkillEditorBlock(idx) {
  currentEditingSkills.splice(idx, 1);
  renderMainSkillsEditorList();
}

function handleMainSkillIconUpload(event, idx) {
  const file = event.target.files[0];
  if (!file) return;
  compressSquareIcon(file, (storedRef) => {
    currentEditingSkills[idx].icon = storedRef;
    renderMainSkillsEditorList();
    showToast('🖼️ Ícone salvo no IndexedDB!', 'success');
  });
}

function renderSubracesEditorList() {
  const container = document.getElementById('subraces-editor-list');
  if (!container) return;
  if (currentEditingSubraces.length === 0) {
    container.innerHTML = `<p class="text-[11px] text-slate-400 italic">Nenhuma sub-raça ou linhagem variante cadastrada.</p>`;
    return;
  }
  container.innerHTML = currentEditingSubraces.map((sr, idx) => `
    <div class="p-3.5 rounded bg-grimoire-900 border-2 border-purple-500/50 space-y-3">
      <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-purple-500/30">
        <span class="text-xs font-display font-bold text-purple-300">⚜️ Sub-Raça / Variante #${idx + 1}</span>
        <button type="button" onclick="removeSubraceEditorBlock(${idx})" class="px-2 py-0.5 rounded bg-red-950 border border-red-700 text-red-300 text-[10px] cursor-pointer">Remover Sub-Raça</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label class="block text-[10px] font-mono uppercase text-purple-300 mb-1">Nome da Sub-Raça / Variante *</label>
          <input type="text" value="${esc(sr.name || '')}" oninput="currentEditingSubraces[${idx}].name = this.value" placeholder="Ex: Sub-Raça 1: Lagarto da Montanha" class="w-full px-2.5 py-1.5 rounded bg-grimoire-950 border border-grimoire-border text-xs text-white" />
        </div>
        <div>
          <label class="block text-[10px] font-mono uppercase text-purple-300 mb-1">Badge / Afinidade</label>
          <input type="text" value="${esc(sr.badge || '')}" oninput="currentEditingSubraces[${idx}].badge = this.value" placeholder="Ex: Afinidade: Terra & Metálico" class="w-full px-2.5 py-1.5 rounded bg-grimoire-950 border border-grimoire-border text-xs text-purple-200" />
        </div>
      </div>
      <div>
        <label class="block text-[10px] font-mono uppercase text-purple-300 mb-1">Lore / Características da Sub-Raça</label>
        <textarea rows="2" oninput="currentEditingSubraces[${idx}].desc = this.value" class="w-full px-2.5 py-1.5 rounded bg-grimoire-950 border border-grimoire-border text-xs text-slate-200">${esc(sr.desc || '')}</textarea>
      </div>
      <details class="bw-fx-details" ${Object.keys(bwFxOfRace(sr)).length ? 'open' : ''}>
        <summary>⚙️ Mecânica da Sub-Raça${Object.keys(bwFxOfRace(sr)).length ? ` (${Object.keys(bwFxOfRace(sr)).length})` : ''}</summary>
        ${renderFxEditor(bwFxOfRace(sr), `bwFxEnsure(bwFxEnsure(currentEditingSubraces[${idx}], 'mechanicalData'), 'effects')`, 'race', 'renderSubracesEditorList()')}
      </details>
      <div class="p-2.5 rounded bg-grimoire-950 border border-purple-500/40 space-y-2.5">
        <div>
          <label class="block text-[10px] font-mono uppercase text-amber-300 mb-1">📌 Regra de Escolha da Sub-Raça (Opcional)</label>
          <input type="text" value="${esc(sr.skillChoiceNote || '')}" oninput="currentEditingSubraces[${idx}].skillChoiceNote = this.value" class="w-full px-2.5 py-1.5 rounded bg-grimoire-900 border border-grimoire-border text-amber-200 text-xs" />
        </div>
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-mono uppercase text-purple-300 font-bold">✨ Habilidades da Sub-Raça (${(sr.skills || []).length})</span>
          <button type="button" onclick="addSubraceSkillEditorBlock(${idx})" class="px-2 py-0.5 rounded mmo-btn text-purple-200 text-[11px] font-bold cursor-pointer">
            ＋ Adicionar Skill na Sub-Raça
          </button>
        </div>
        <div class="space-y-2">
          ${(sr.skills || []).length === 0
            ? `<p class="text-[11px] text-slate-500 italic">Nenhuma habilidade nesta sub-raça.</p>`
            : (sr.skills || []).map((sk, sIdx) =>
                renderSkillCardEditorBlock(
                  sk,
                  `currentEditingSubraces[${idx}].skills[${sIdx}]`,
                  `removeSubraceSkillEditorBlock(${idx}, ${sIdx})`,
                  `handleSubraceSkillIconUpload(event, ${idx}, ${sIdx})`,
                  'border-purple-500/40'
                )
              ).join('')
          }
        </div>
      </div>
    </div>
  `).join('');
}

function addSubraceEditorBlock() {
  currentEditingSubraces.push({ name: '', badge: '', desc: '', skillChoiceNote: '', attributesTable: [], skills: [] });
  renderSubracesEditorList();
}

function removeSubraceEditorBlock(idx) {
  currentEditingSubraces.splice(idx, 1);
  renderSubracesEditorList();
}

function addSubraceSkillEditorBlock(srIdx) {
  if (!currentEditingSubraces[srIdx].skills) currentEditingSubraces[srIdx].skills = [];
  currentEditingSubraces[srIdx].skills.push({ name: '', rank: 'E', type: 'Habilidade Inata', icon: '', desc: '' });
  renderSubracesEditorList();
}

function removeSubraceSkillEditorBlock(srIdx, skIdx) {
  currentEditingSubraces[srIdx].skills.splice(skIdx, 1);
  renderSubracesEditorList();
}

function handleSubraceSkillIconUpload(event, srIdx, skIdx) {
  const file = event.target.files[0];
  if (!file) return;
  compressSquareIcon(file, (storedRef) => {
    currentEditingSubraces[srIdx].skills[skIdx].icon = storedRef;
    renderSubracesEditorList();
    showToast('🖼️ Ícone salvo no IndexedDB!', 'success');
  });
}

let currentEditingImageFocus = null;

function populateSectionSelect(selectId, selectedId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  sel.innerHTML = appData.sections.map(s =>
    `<option value="${esc(s.id)}" ${s.id === selectedId ? 'selected' : ''}>${esc(iconText(s.icon, '📜'))} ${esc(s.title)}${s.restricted ? ' 🔒' : ''}</option>`
  ).join('');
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
    document.getElementById('editor-modal-title').textContent = `✏️ Editando: ${item.title}`;
    document.getElementById('field-title').value = item.title || '';
    document.getElementById('field-icon').value = item.icon || '📜';
    document.getElementById('field-category').value = item.category || '';
    document.getElementById('field-badge').value = item.badge || '';
    document.getElementById('field-subtitle').value = item.subtitle || '';
    document.getElementById('field-image-url').value = item.image || '';
    document.getElementById('field-summary').value = item.summary || '';
    document.getElementById('field-lore').value = item.lore || '';
    document.getElementById('field-stats').value = item.stats || '';
    document.getElementById('field-skill-choice-note').value = item.skillChoiceNote || '';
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

    ensureFxAdvantageDatalist();
    renderStructuredMechanicalEditor(sectionId);
    renderRaceAttrEditorGrid();
    renderMainSkillsEditorList();
    renderSubracesEditorList();
    previewEditorImage(item.image || '');
  } else {
    document.getElementById('editor-modal-title').textContent = `✦ Novo Registro em "${section.title}"`;
    document.getElementById('item-editor-form').reset();
    document.getElementById('edit-section-id').value = sectionId;
    document.getElementById('edit-item-id').value = '';
    document.getElementById('field-icon').value = section.icon || '📜';
    document.getElementById('field-category').value = currentSubcategory !== 'ALL' ? currentSubcategory : '';
    document.getElementById('field-skill-choice-note').value = '';
    populateSectionSelect('field-target-section', sectionId);
    currentEditingImageFocus = null;
    currentEditingMechData = null;
    currentEditingStructuredEntries = [];
    currentEditingAttrTable = sectionId === 'racas' ? [
      { attr: 'Pontos de Vida (HP)', bonus: '+2' },
      { attr: 'Pontos de Mana (MP)', bonus: '+2' },
      { attr: 'Força (FOR)', bonus: '+0' },
      { attr: 'Vitalidade (VIT)', bonus: '+0' },
      { attr: 'Agilidade (AGI)', bonus: '+0' },
      { attr: 'Destreza (DES)', bonus: '+0' },
      { attr: 'Inteligência (INT)', bonus: '+0' },
      { attr: 'Mentalidade (MEN)', bonus: '+0' },
      { attr: 'Conhecimento (CON)', bonus: '+0' },
      { attr: 'Sorte (SOR)', bonus: '+0' }
    ] : [];
    currentEditingSkills = [];
    currentEditingSubraces = [];
    ensureFxAdvantageDatalist();
    renderStructuredMechanicalEditor(sectionId);
    renderRaceAttrEditorGrid();
    renderMainSkillsEditorList();
    renderSubracesEditorList();
    clearEditorImage();
  }
  refreshIconFieldPreview('field-icon', 'field-icon-preview');

  const modal = document.getElementById('editor-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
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
  document.getElementById('section-modal-title').textContent = sec ? `✏️ Editar Capítulo: ${sec.title}` : '✦ Novo Capítulo do Grimório';
  document.getElementById('section-modal-submit').textContent = sec ? '💾 Salvar Capítulo' : 'Criar Capítulo';
  refreshIconFieldPreview('sec-icon', 'sec-icon-preview', '✨');
  const modal = document.getElementById('section-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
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
    `Mover <strong class="text-amber-300">${esc(item.title)}</strong> do capítulo <strong class="text-cyan-300">${esc(section.title)}</strong> para:`;
  populateSectionSelect('move-item-target', sectionId);
  document.getElementById('move-item-category').value = item.category || '';
  const modal = document.getElementById('move-item-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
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

function deleteSection(sectionId, event) {
  event.stopPropagation();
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
    docClone.classList.remove('bw-high-contrast', 'bw-reduce-motion', 'bw-underline-links');

    // Ocultar TODOS os modais e limpar conteúdos transitórios (sem vazar DOM do Modo Mestre!)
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
      statusEl.className = 'text-[11px] font-mono text-slate-400';
    }
    const authBtn = docClone.querySelector('#gm-auth-btn');
    if (authBtn) authBtn.textContent = '🔑 Desbloquear';
    ['#gm-extra-actions', '#set-default-book-btn', '#export-html-btn', '#reset-db-btn', '#add-item-btn', '#subcategory-tabs'].forEach(sel => {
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

    const scripts = docClone.querySelectorAll('script:not(#bits-world-database)');
    const buildKey = `bits_world_rpg_custom_${Date.now()}`;
    scripts.forEach(sc => {
      if (sc.textContent.includes('const STORAGE_KEY =')) {
        // Âncora no início da linha: evita que a exportação reescreva esta própria linha de código
        sc.textContent = sc.textContent.replace(/^const STORAGE_KEY = '[^']+';/m, `const STORAGE_KEY = '${buildKey}';`);
      }
    });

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

function exportJSON(forPlayers = false) {
  if (forPlayers && !isGMMode) return;
  // Backup normal continua sempre completo (como antes); só a versão "Jogadores" filtra
  const portableData = inlineMediaRefsForExport(forPlayers ? buildPlayerSafeData(appData) : appData);
  const blob = new Blob([JSON.stringify(portableData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = forPlayers ? 'bits_world_rpg_jogadores.json' : 'bits_world_rpg_backup.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(forPlayers ? '👥 JSON dos jogadores exportado (sem conteúdo trancado)!' : '📤 Backup JSON exportado!', 'success');
}

function importJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (parsed && Array.isArray(parsed.sections)) {
        await migrateObjectImagesToIDB(parsed);
        appData = parsed;
        ensureTimelineData(appData);
        applyRulesPatches(appData);
        saveDataToLocal();
        renderSidebar();
        refreshCurrentView();
        showToast('📥 Dados importados e sincronizados com a ficha!', 'success');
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
