// =========================================================================
// MENU: painel inicial com Quadro de Avisos, busca, atalhos e o personagem ativo.
// Os avisos ficam no próprio livro (appData.notices): o Mestre escreve,
// todos leem — e vão junto no "Salvar App Atualizado" / Backup JSON.
// =========================================================================
let menuSearchQuery = '';
let menuEditingNoticeId = '';

const NOTICE_COLORS = {
  gold: { label: 'Dourado', border: '#d4a017', bg: 'rgba(66, 32, 6, 0.55)' },
  ruby: { label: 'Urgente', border: '#e0294a', bg: 'rgba(69, 10, 10, 0.55)' },
  sky: { label: 'Informação', border: '#38bdf8', bg: 'rgba(8, 47, 73, 0.55)' },
  jade: { label: 'Sessão', border: '#34d399', bg: 'rgba(2, 44, 34, 0.55)' },
  violet: { label: 'Lore', border: '#a855f7', bg: 'rgba(59, 7, 100, 0.5)' }
};

function getNotices() {
  if (!Array.isArray(appData.notices)) appData.notices = [];
  return appData.notices;
}

function openMenuView() {
  currentView = 'MENU';
  searchQuery = '';
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('sidebar-backdrop').classList.add('hidden');
  renderSidebar();
  renderMenuView();
}

function addNotice() {
  if (!isGMMode) return;
  const n = { id: 'n' + Date.now().toString(36), title: 'Novo aviso', text: '', date: new Date().toLocaleDateString('pt-BR'), pinned: false, color: 'gold' };
  getNotices().unshift(n);
  menuEditingNoticeId = n.id;
  saveDataToLocal();
  renderMenuView();
}

function updateNotice(id, prop, value) {
  if (!isGMMode) return;
  const n = getNotices().find(x => x.id === id);
  if (!n) return;
  n[prop] = value;
  saveDataToLocal();
}

function toggleNoticeEdit(id) {
  menuEditingNoticeId = menuEditingNoticeId === id ? '' : id;
  renderMenuView();
}

function toggleNoticePin(id) {
  if (!isGMMode) return;
  const n = getNotices().find(x => x.id === id);
  if (!n) return;
  n.pinned = !n.pinned;
  saveDataToLocal();
  renderMenuView();
}

function deleteNotice(id) {
  if (!isGMMode) return;
  showConfirmModal({
    title: '🗑️ Apagar aviso',
    message: 'Apagar este aviso do quadro?',
    confirmText: 'Apagar',
    onConfirm: () => {
      appData.notices = getNotices().filter(x => x.id !== id);
      saveDataToLocal();
      renderMenuView();
    }
  });
}

// Busca no grimório + na ficha ativa (skills, itens, vantagens)
function menuSearchResults(q) {
  const t = String(q || '').trim().toLowerCase();
  if (t.length < 2) return [];
  const out = [];
  appData.sections.forEach(sec => {
    if (sec.restricted && !isGMMode) return;
    sec.items.forEach(item => {
      const inTitle = String(item.title || '').toLowerCase().includes(t);
      const skillHit = (item.skills || []).find(sk => String(sk.name || '').toLowerCase().includes(t));
      const blob = `${item.category} ${item.badge} ${item.summary} ${item.stats}`.toLowerCase();
      if (inTitle || skillHit || blob.includes(t)) {
        out.push({ kind: 'grim', score: inTitle ? 0 : (skillHit ? 1 : 2), sec, item, extra: skillHit ? `Habilidade: ${skillHit.name}` : '' });
      }
    });
  });
  const s = playerSheet;
  [['techniques', '🗡️ Técnica'], ['spells', '🔮 Magia'], ['classSkills', '🛡️ Hab. de Classe'], ['raceSkills', '🧬 Hab. de Raça'], ['sourceSkills', '✨ Fonte'], ['advantages', '🌟 Vantagem']].forEach(([k, label]) => {
    (s[k] || []).forEach(x => { if (String(x.name || '').toLowerCase().includes(t)) out.push({ kind: 'sheet', score: 0.5, label, name: x.name }); });
  });
  const inv = s.inventoryData || {};
  [...(inv.weightedItems || []), ...(inv.freeItems || [])].forEach(x => { if (String(x.name || '').toLowerCase().includes(t)) out.push({ kind: 'sheet', score: 0.5, label: '🎒 Item', name: x.name }); });
  return out.sort((a, b) => a.score - b.score).slice(0, 30);
}

function setMenuSearch(v) {
  menuSearchQuery = v;
  const box = document.getElementById('menu-search-results');
  if (box) box.innerHTML = renderMenuSearchResultsHTML();
}

function menuSearchInGrimoire() {
  const input = document.getElementById('global-search');
  if (!input || !menuSearchQuery.trim()) return;
  input.value = menuSearchQuery;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function renderMenuSearchResultsHTML() {
  const res = menuSearchResults(menuSearchQuery);
  if (!menuSearchQuery.trim()) return '';
  if (!res.length) return `<p class="text-[11px] text-slate-400 italic px-1">Nada encontrado para "${esc(menuSearchQuery)}".</p>`;
  return res.map(r => r.kind === 'grim'
    ? `<button type="button" class="bw-menu-hit" onclick="openDetailModal('${escJs(r.sec.id)}', '${escJs(r.item.id)}')">
        <span>${renderIconHTML(r.item.icon || r.sec.icon, '📜', 18)}</span>
        <span class="min-w-0"><b>${esc(r.item.title)}</b><small>${esc(r.sec.title)}${r.item.category ? ` • ${esc(r.item.category)}` : ''}${r.extra ? ` • ${esc(r.extra)}` : ''}</small></span>
      </button>`
    : `<button type="button" class="bw-menu-hit" onclick="openCharacterSheetView()">
        <span>📜</span><span class="min-w-0"><b>${esc(r.name)}</b><small>Na ficha • ${esc(r.label)}</small></span>
      </button>`).join('');
}

function renderMenuView() {
  setHeaderIcon('🏰');
  document.getElementById('current-section-title').textContent = "Menu — Bit's World";
  document.getElementById('current-section-subtitle').textContent = 'Quadro de avisos, busca rápida e atalhos para todas as telas';
  document.getElementById('subcategory-tabs').classList.add('hidden');
  document.getElementById('header-actions-bar').classList.add('hidden');
  const s = playerSheet;
  const v = s.vitals || {};
  const lvl = Number(s.info?.level) || 1;
  const exp = Number(s.info?.exp) || 0;
  const tokenSrc = sanitizeImageSrc(s.token) || sanitizeImageSrc(s.portrait);
  const pct = (a, b) => Math.max(0, Math.min(100, Math.round(((Number(a) || 0) / Math.max(1, Number(b) || 1)) * 100)));
  const notices = getNotices().slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  const last = (typeof simState !== 'undefined' && simState.history) ? simState.history.slice(0, 3) : [];

  const nav = [
    ['📜', 'Ficha', 'openCharacterSheetView()', 'emerald'],
    ['🎲', 'Simulador', 'openDiceSimulatorView()', 'rose'],
    ['🏋️', 'Treinamento', 'openTrainingView()', 'cyan'],
    ['⏳', 'Linha do Tempo', 'openTimelineView()', 'purple'],
    ['🧙', 'Wizard de Criação', 'openWizardModal()', 'amber'],
    ['🎰', 'Gerador de NPC', 'openGeneratorModal()', 'amber'],
    ['🗂️', 'Fichas Salvas', 'openSheetsManagerModal()', 'slate'],
    ['🌐', 'Multiplayer', 'openMultiplayerView()', 'cyan'],
    ['📱', 'Modo Mesa', 'openTableModeView()', 'emerald'],
    ['🩺', 'Validar Ficha', 'openSheetValidator()', 'emerald'],
    ['🏪', 'Loja', 'openShopModal()', 'amber'],
    ['⬆️', `Level Up (Nv ${Math.min(MAX_CHAR_LEVEL, lvl + 1)})`, 'openCharacterSheetView(); openLevelUpModal()', 'gold'],
    ['📚', `Atualização do Livro${bookUpdatePendingCount() ? ` (${bookUpdatePendingCount()})` : ''}`, 'openBookUpdateModal()', 'gold'],
    ['🔎', 'Verificar Mecânicas', 'openBookMechanicsCheck()', 'slate'],
    ['🛠️', 'Diagnóstico', 'openDiagnosticsPanel()', 'rose', true],
    ['♿', 'Acessibilidade', 'openA11yPanel()', 'cyan']
  ];

  document.getElementById('content-area').innerHTML = `
    <div class="bw-menu">
      <!-- Busca -->
      <div class="bw-menu-search mmo-window-gold">
        <div class="flex items-center gap-2">
          <span class="text-lg">🔍</span>
          <input id="menu-search" type="text" value="${esc(menuSearchQuery)}" oninput="setMenuSearch(this.value)" onkeydown="if(event.key==='Enter') menuSearchInGrimoire()" placeholder="Buscar no grimório e na sua ficha: raça, classe, skill, vantagem, item..." class="sheet-input flex-1 text-sm" />
          <button type="button" onclick="menuSearchInGrimoire()" class="px-3 py-1.5 rounded mmo-btn text-amber-200 text-xs font-bold cursor-pointer" title="Abrir a busca completa do grimório (Enter)">Grimório ➜</button>
        </div>
        <div id="menu-search-results" class="bw-menu-hits">${renderMenuSearchResultsHTML()}</div>
      </div>

      <div class="bw-menu-grid">
        <!-- Quadro de avisos -->
        <section class="mmo-window overflow-hidden bw-menu-board">
          <div class="px-4 py-2.5 mmo-titlebar flex items-center justify-between">
            <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">📌 Quadro de Avisos</span>
            ${isGMMode ? `<button type="button" onclick="addNotice()" class="px-2.5 py-1 rounded mmo-btn text-amber-200 text-xs font-bold cursor-pointer">＋ Novo aviso</button>` : '<span class="text-[10px] font-mono text-slate-400">o Mestre escreve aqui</span>'}
          </div>
          <div class="p-3 space-y-2.5">
            ${notices.length ? notices.map(n => {
              const c = NOTICE_COLORS[n.color] || NOTICE_COLORS.gold;
              const editing = isGMMode && menuEditingNoticeId === n.id;
              return `
                <article class="bw-notice ${n.pinned ? 'is-pinned' : ''}" style="--nb:${c.border}; --nbg:${c.bg}">
                  ${editing ? `
                    <div class="flex flex-wrap items-center gap-2 mb-1.5">
                      <input type="text" value="${esc(n.title)}" oninput="updateNotice('${n.id}', 'title', this.value)" class="sheet-input flex-1 min-w-0 font-bold" placeholder="Título" />
                      <select onchange="updateNotice('${n.id}', 'color', this.value); renderMenuView();" class="sheet-input text-xs">
                        ${Object.entries(NOTICE_COLORS).map(([k, x]) => `<option value="${k}" ${n.color === k ? 'selected' : ''}>${x.label}</option>`).join('')}
                      </select>
                    </div>
                    <textarea oninput="updateNotice('${n.id}', 'text', this.value)" class="sheet-input w-full text-xs" rows="3" placeholder="Texto do aviso (data da sessão, regra nova, recado...)">${esc(n.text)}</textarea>
                  ` : `
                    <header><strong>${n.pinned ? '📌 ' : ''}${esc(n.title || 'Aviso')}</strong><small>${esc(n.date || '')}</small></header>
                    ${n.text ? `<p>${esc(n.text).replace(/\n/g, '<br>')}</p>` : ''}
                  `}
                  ${isGMMode ? `
                    <div class="bw-notice-actions no-print">
                      <button type="button" onclick="toggleNoticeEdit('${n.id}')">${editing ? '✓ Pronto' : '✏️ Editar'}</button>
                      <button type="button" onclick="toggleNoticePin('${n.id}')">${n.pinned ? 'Desafixar' : '📌 Fixar'}</button>
                      <button type="button" onclick="deleteNotice('${n.id}')" class="text-rose-300">🗑️</button>
                    </div>` : ''}
                </article>`;
            }).join('') : `<p class="text-[11px] text-slate-400 italic text-center py-6">Nenhum aviso por enquanto.${isGMMode ? ' Clique em "＋ Novo aviso".' : ''}</p>`}
          </div>
        </section>

        <div class="space-y-4">
          <!-- Personagem ativo -->
          <section class="mmo-window-gold overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar-gold flex items-center justify-between">
              <span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">🧝 Personagem Ativo</span>
              <span class="font-mono text-[10px] text-amber-200/75">NÍVEL ${lvl}</span>
            </div>
            <div class="p-3 flex gap-3 items-center">
              <div class="bw-token-frame shrink-0" style="width:72px;height:72px">${tokenSrc ? `<img src="${esc(tokenSrc)}" alt="" />` : '<span class="text-2xl">🧙</span>'}</div>
              <div class="flex-1 min-w-0 space-y-1.5 text-[11px] font-mono">
                <div class="font-sans font-bold text-sm text-amber-100 truncate">${esc(s.info?.name || 'Sem nome')}</div>
                <div class="text-slate-400 truncate">${esc([s.info?.race, s.info?.mainClass, s.info?.subclasses].filter(Boolean).join(' • ') || 'Crie sua ficha no Wizard')}</div>
                <div class="bw-menu-bar is-hp"><i style="width:${pct(v.hpCur, v.hpMax)}%"></i><span>❤️ ${v.hpCur ?? 0}/${v.hpMax ?? 0}</span></div>
                <div class="bw-menu-bar is-mp"><i style="width:${pct(v.mpCur, v.mpMax)}%"></i><span>💧 ${v.mpCur ?? 0}/${v.mpMax ?? 0}</span></div>
                <div class="bw-menu-bar is-exp"><i style="width:${pct(exp, EXP_PER_LEVEL)}%"></i><span>✨ ${exp}/${EXP_PER_LEVEL} EXP</span></div>
              </div>
            </div>
            <div class="px-3 pb-3 flex flex-wrap gap-1.5">
              <button type="button" onclick="applyLongRest(); renderMenuView();" class="px-2.5 py-1 rounded mmo-btn text-emerald-300 text-[11px] font-bold cursor-pointer">🏕️ Descanso Longo</button>
              <button type="button" onclick="openSheetsManagerModal()" class="px-2.5 py-1 rounded mmo-btn text-slate-200 text-[11px] cursor-pointer">🗂️ Trocar ficha</button>
            </div>
          </section>

          <!-- Atalhos -->
          <section class="mmo-window overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar"><span class="font-display font-bold text-xs sm:text-sm text-cyan-300 uppercase">🧭 Navegação Rápida</span></div>
            <div class="p-3 bw-menu-nav">
              ${nav.map(([ic, label, fn, tone, diag]) => `<button type="button" onclick="${fn}" class="bw-menu-tile is-${tone}"><span aria-hidden="true">${ic}</span>${esc(label)}${diag ? `<b class="bw-diag-badge ${bwDiagUnseenErrors() ? '' : 'hidden'}" data-diag-badge aria-label="erros novos">${bwDiagUnseenErrors() || ''}</b>` : ''}</button>`).join('')}
            </div>
          </section>

          ${typeof renderBackupPanelHTML === 'function' ? renderBackupPanelHTML() : ''}

          ${last.length ? `
          <section class="mmo-window overflow-hidden">
            <div class="px-4 py-2.5 mmo-titlebar"><span class="font-display font-bold text-xs text-slate-300 uppercase">🎲 Últimas rolagens</span></div>
            <div class="p-3 space-y-1.5 text-[11px] font-mono">
              ${last.map(h => `<div class="flex justify-between gap-2"><span class="truncate text-amber-200">${esc(h.label)}</span><span class="text-cyan-300 shrink-0">${h.totalTest}${h.mode !== 'teste' ? ` • ${h.finalDamage}` : ''}</span></div>`).join('')}
            </div>
          </section>` : ''}
        </div>
      </div>

      <!-- Capítulos -->
      <section class="mmo-window overflow-hidden">
        <div class="px-4 py-2.5 mmo-titlebar"><span class="font-display font-bold text-xs sm:text-sm text-amber-300 uppercase">📚 Capítulos do Grimório</span></div>
        <div class="p-3 bw-menu-chapters">
          ${appData.sections.map(sec => {
            const locked = sec.restricted && !isGMMode;
            return `<button type="button" onclick="selectSection('${escJs(sec.id)}')" class="bw-menu-chapter ${locked ? 'is-locked' : ''}">
              <span>${renderIconHTML(sec.icon, '📜', 22)}</span><b>${esc(sec.title)}</b><small>${locked ? '🔒' : `${sec.items.length} itens`}</small>
            </button>`;
          }).join('')}
        </div>
      </section>
    </div>
  `;
}
