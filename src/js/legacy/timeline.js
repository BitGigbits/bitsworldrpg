// =========================================================================
// LINHA DO TEMPO DAS CAMPANHAS (de cima para baixo, conexões entre campanhas)
// =========================================================================
let timelineLinkMode = null; // { from: id, type: 'sequencia' | 'relacionada' }

const TIMELINE_LINK_TYPES = {
  sequencia: { label: 'Sequência', icon: '➡️', color: '#d4af37', dash: '' },
  relacionada: { label: 'Relacionada', icon: '🔗', color: '#22d3ee', dash: '6 5' }
};

function getTimelineData() {
  ensureTimelineData(appData);
  return appData.timeline;
}

function getVisibleTimelineEntries() {
  return getTimelineData().entries.filter(e => isGMMode || !e.hidden);
}

function safeTimelineColor(c) {
  return /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#d4af37';
}

function timelineSortKey(e) {
  return (Number(e.year) || 0) * 10000 + (Number(e.month) || 0) * 100 + (Number(e.day) || 0);
}

function formatTimelineDate(e) {
  if (e.dateLabel && e.dateLabel.trim()) return e.dateLabel.trim();
  const pad = n => String(n).padStart(2, '0');
  let txt = '';
  if (e.day && e.month) txt = `${pad(e.day)}/${pad(e.month)}/${e.year}`;
  else if (e.month) txt = `${pad(e.month)}/${e.year}`;
  else txt = `Ano ${e.year}`;
  if (e.endYear !== null && e.endYear !== undefined && e.endYear !== '' && Number(e.endYear) !== Number(e.year)) {
    txt += ` → ${e.endYear}`;
  }
  return txt;
}

// Todas as conexões (sem duplicar A↔B), considerando só campanhas visíveis
function getTimelineConnections(entries) {
  const ids = new Set(entries.map(e => e.id));
  const seen = new Set();
  const out = [];
  entries.forEach(a => {
    (a.links || []).forEach(l => {
      if (!ids.has(l.to) || l.to === a.id) return;
      const key = [a.id, l.to].sort().join('|');
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ from: a.id, to: l.to, type: TIMELINE_LINK_TYPES[l.type] ? l.type : 'relacionada' });
    });
  });
  return out;
}

function countTimelineConnections(id, connections) {
  return connections.filter(c => c.from === id || c.to === id).length;
}

function renderTimelineView() {
  setHeaderIcon('⏳');
  document.getElementById('current-section-title').textContent = 'Linha do Tempo das Campanhas';
  document.getElementById('current-section-subtitle').textContent = Array.isArray(getTimelineData().order) && getTimelineData().order.length
    ? 'Na ordem escolhida pelo Mestre. Campanhas vizinhas do mesmo ano ficam lado a lado.'
    : 'Da campanha mais antiga (topo) à mais recente (base). Campanhas do mesmo ano ficam lado a lado.';
  document.getElementById('subcategory-tabs').classList.add('hidden');
  document.getElementById('header-actions-bar').classList.add('hidden');

  const tl = getTimelineData();
  const contentArea = document.getElementById('content-area');

  if (tl.restricted && !isGMMode) {
    contentArea.innerHTML = `
      <div class="mmo-window p-8 text-center space-y-2">
        <div class="text-3xl">🔒</div>
        <p class="font-display font-bold text-amber-300">Linha do Tempo trancada pelo Mestre</p>
        <p class="text-xs text-slate-400">Desbloqueie o Modo Mestre para visualizar.</p>
      </div>
    `;
    return;
  }

  // Por data, ou na ordem que o Mestre arrastou (screens/linha-do-tempo.js)
  const entries = BW.telas.linhaTempo.ordenar(getVisibleTimelineEntries());
  const manual = Array.isArray(tl.order) && tl.order.length > 0;
  const connections = getTimelineConnections(entries);

  // Agrupa por ano de início: mesmo ano = lado a lado
  const rows = [];
  entries.forEach(e => {
    const y = Number(e.year) || 0;
    const last = rows[rows.length - 1];
    if (last && last.year === y) last.items.push(e);
    else rows.push({ year: y, items: [e] });
  });

  const linkBanner = timelineLinkMode ? (() => {
    const from = entries.find(e => e.id === timelineLinkMode.from);
    return `
      <div class="p-3 rounded bg-cyan-950 border-2 border-cyan-400 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="text-cyan-100">
          🔗 Ligando <strong class="text-amber-300">${esc(from?.name || '?')}</strong>: clique em outra campanha para criar (ou remover) a conexão.
        </div>
        <div class="flex items-center gap-1.5">
          ${Object.entries(TIMELINE_LINK_TYPES).map(([k, t]) => `
            <button type="button" onclick="setTimelineLinkType('${k}')" class="px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${timelineLinkMode.type === k ? 'mmo-btn-gold' : 'mmo-btn text-slate-200'}">${t.icon} ${t.label}</button>
          `).join('')}
          <button type="button" onclick="cancelTimelineLink()" class="px-2.5 py-1 rounded bg-red-950 border border-red-600 text-red-200 text-[11px] font-bold cursor-pointer">Cancelar</button>
        </div>
      </div>
    `;
  })() : '';

  contentArea.innerHTML = `
    <div class="space-y-4 pb-10">
      <div class="mmo-window-purple p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div class="flex flex-wrap items-center gap-3 font-mono">
          <span class="text-purple-200 font-bold">⏳ ${entries.length} campanha(s)</span>
          <span class="flex items-center gap-1 text-amber-300"><svg width="34" height="10"><line x1="0" y1="5" x2="26" y2="5" stroke="#d4af37" stroke-width="3"/><path d="M26,1 L34,5 L26,9 z" fill="#d4af37"/></svg> Sequência</span>
          <span class="flex items-center gap-1 text-cyan-300"><svg width="34" height="10"><line x1="0" y1="5" x2="34" y2="5" stroke="#22d3ee" stroke-width="3" stroke-dasharray="6 5"/></svg> Relacionada</span>
          ${tl.restricted ? '<span class="text-amber-300">🔒 Trancada para jogadores</span>' : ''}
          ${isGMMode && entries.length > 1 && !timelineLinkMode ? '<span class="text-slate-300">✋ Arraste as campanhas para mudar a ordem</span>' : ''}
        </div>
        ${isGMMode ? `
          <div class="flex flex-wrap items-center gap-1.5">
            ${manual ? '<button type="button" onclick="BW.telas.linhaTempo.porData()" class="px-3 py-1.5 rounded mmo-btn text-slate-200 font-bold cursor-pointer" title="Desfaz a ordem arrastada e volta a ordenar por data">↺ Ordem por data</button>' : ''}
            <button type="button" onclick="toggleTimelineLock()" class="px-3 py-1.5 rounded mmo-btn text-amber-300 font-bold cursor-pointer" title="Trancar/destrancar a Linha do Tempo para jogadores">${tl.restricted ? '🔓 Destrancar' : '🔒 Trancar'}</button>
            <button type="button" onclick="openTimelineModal()" class="px-3.5 py-1.5 rounded mmo-btn-gold font-bold cursor-pointer">＋ Nova Campanha</button>
          </div>
        ` : `<span class="text-[11px] font-mono text-slate-400">Desbloqueie o Modo Mestre para editar.</span>`}
      </div>

      ${linkBanner}

      <div class="mmo-window p-3 sm:p-4 overflow-x-auto">
        ${entries.length === 0 ? `
          <div class="p-8 text-center space-y-2">
            <div class="text-3xl">⏳</div>
            <p class="font-display font-bold text-amber-300">Nenhuma campanha na Linha do Tempo</p>
            <p class="text-xs text-slate-400">${isGMMode ? 'Clique em "+ Nova Campanha" para começar.' : 'O Mestre ainda não registrou campanhas.'}</p>
          </div>
        ` : `
          <div id="timeline-board" class="bw-tl-board">
            <div class="bw-tl-axis"></div>
            <svg id="timeline-links" class="bw-tl-svg"></svg>
            ${rows.map(row => `
              <div class="bw-tl-row">
                <div class="bw-tl-year">
                  <span class="bw-tl-dot"></span>
                  <span class="bw-tl-year-label">Ano ${esc(row.year)}</span>
                </div>
                <div class="bw-tl-cards">
                  ${row.items.map(e => renderTimelineCard(e, connections)).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;

  BW.telas.linhaTempo.ligar(document.getElementById('timeline-board'));
  requestAnimationFrame(drawTimelineLinks);
  setTimeout(drawTimelineLinks, 350);
}

function renderTimelineCard(e, connections) {
  const color = safeTimelineColor(e.color);
  const isSource = timelineLinkMode && timelineLinkMode.from === e.id;
  const isTarget = timelineLinkMode && !isSource;
  const nConn = countTimelineConnections(e.id, connections);
  return `
    <div class="bw-tl-card ${isSource ? 'is-link-source' : ''} ${isTarget ? 'is-link-target' : ''}" data-tl-id="${esc(e.id)}" style="--tl-color:${color}" onclick="handleTimelineCardClick('${escJs(e.id)}')">
      <div class="bw-tl-card-head">
        <span class="flex items-center text-xl">${renderIconHTML(e.icon, '📜', 30)}</span>
        <div class="min-w-0 flex-1">
          <div class="font-display font-bold text-sm text-amber-200 truncate">${esc(e.name)}</div>
          <div class="text-[10px] font-mono font-bold" style="color:${color}">${esc(formatTimelineDate(e))}</div>
        </div>
        ${e.hidden ? '<span class="text-xs" title="Secreta: só o Mestre vê">🔒</span>' : ''}
      </div>
      ${e.summary ? `<div class="bw-tl-card-summary">${esc(e.summary)}</div>` : ''}
      <div class="bw-tl-card-foot">
        <span>${nConn > 0 ? `🔗 ${nConn} conexão(ões)` : 'Sem conexões'}</span>
        ${isGMMode ? `
          <span class="flex items-center gap-1" onclick="event.stopPropagation()">
            <button type="button" onclick="startTimelineLink('${escJs(e.id)}')" class="px-1.5 py-0.5 rounded mmo-btn text-cyan-200 cursor-pointer" title="Ligar a outra campanha">🔗</button>
            <button type="button" onclick="openTimelineModal('${escJs(e.id)}')" class="px-1.5 py-0.5 rounded mmo-btn text-amber-300 cursor-pointer" title="Editar">✏️</button>
          </span>
        ` : ''}
      </div>
    </div>
  `;
}

function drawTimelineLinks() {
  const board = document.getElementById('timeline-board');
  const svg = document.getElementById('timeline-links');
  if (!board || !svg) return;
  const entries = getVisibleTimelineEntries();
  const connections = getTimelineConnections(entries);
  const bRect = board.getBoundingClientRect();
  const byId = Object.fromEntries(entries.map(e => [e.id, e]));
  const rel = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left - bRect.left, top: r.top - bRect.top, right: r.right - bRect.left, bottom: r.bottom - bRect.top, cx: r.left - bRect.left + r.width / 2, cy: r.top - bRect.top + r.height / 2 };
  };

  const paths = connections.map(c => {
    const elA = board.querySelector(`[data-tl-id="${CSS.escape(c.from)}"]`);
    const elB = board.querySelector(`[data-tl-id="${CSS.escape(c.to)}"]`);
    if (!elA || !elB) return '';
    let a = rel(elA), b = rel(elB);
    let fromEntry = byId[c.from], toEntry = byId[c.to];
    // Sequência sempre aponta da campanha mais antiga para a mais nova
    if (c.type === 'sequencia' && timelineSortKey(toEntry) < timelineSortKey(fromEntry)) {
      [a, b] = [b, a];
      [fromEntry, toEntry] = [toEntry, fromEntry];
    }
    const t = TIMELINE_LINK_TYPES[c.type];
    let d;
    if (Math.abs(a.top - b.top) < 6) {
      // Mesma linha (mesmo ano): ligação lateral, de lado a lado
      const leftFirst = a.cx <= b.cx;
      const x1 = leftFirst ? a.right : a.left;
      const x2 = leftFirst ? b.left : b.right;
      const y = Math.min(a.top, b.top) + 30;
      const between = Math.abs(x2 - x1);
      if (between > 240) {
        // Cards distantes (com outros no meio): arco por cima para não cruzar os cards
        const lift = 48;
        const yTop = Math.min(a.top, b.top) + 4;
        d = `M ${x1} ${yTop} C ${x1} ${yTop - lift}, ${x2} ${yTop - lift}, ${x2} ${yTop}`;
      } else {
        d = `M ${x1} ${y} L ${x2} ${y}`;
      }
    } else {
      const upper = a.top < b.top ? a : b;
      const lower = a.top < b.top ? b : a;
      const startIsA = upper === a;
      const x1 = upper.cx, y1 = upper.bottom;
      const x2 = lower.cx, y2 = lower.top;
      const dy = Math.max(30, (y2 - y1) * 0.5);
      d = startIsA
        ? `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`
        : `M ${x2} ${y2} C ${x2} ${y2 - dy}, ${x1} ${y1 + dy}, ${x1} ${y1}`;
    }
    return `<path d="${d}" fill="none" stroke="${t.color}" stroke-width="2.5" ${t.dash ? `stroke-dasharray="${t.dash}"` : ''} ${c.type === 'sequencia' ? 'marker-end="url(#tl-arrow)"' : ''} opacity="0.9" />`;
  }).join('');

  svg.setAttribute('width', board.scrollWidth);
  svg.setAttribute('height', board.scrollHeight);
  svg.innerHTML = `
    <defs>
      <marker id="tl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#d4af37" />
      </marker>
    </defs>
    ${paths}
  `;
}

// ----- Ligações rápidas (modo "ligar") -----
function startTimelineLink(id) {
  if (!isGMMode) return;
  timelineLinkMode = { from: id, type: timelineLinkMode?.type || 'sequencia' };
  renderTimelineView();
}

function setTimelineLinkType(type) {
  if (!timelineLinkMode) return;
  timelineLinkMode.type = type;
  renderTimelineView();
}

function cancelTimelineLink() {
  timelineLinkMode = null;
  renderTimelineView();
}

function findTimelineLink(aId, bId) {
  const entries = getTimelineData().entries;
  const a = entries.find(e => e.id === aId);
  const b = entries.find(e => e.id === bId);
  const inA = a?.links.find(l => l.to === bId);
  if (inA) return { owner: a, link: inA };
  const inB = b?.links.find(l => l.to === aId);
  if (inB) return { owner: b, link: inB };
  return null;
}

function removeTimelineLinkBetween(aId, bId) {
  getTimelineData().entries.forEach(e => {
    if (e.id === aId) e.links = e.links.filter(l => l.to !== bId);
    if (e.id === bId) e.links = e.links.filter(l => l.to !== aId);
  });
}

function handleTimelineCardClick(id) {
  if (timelineLinkMode) {
    const fromId = timelineLinkMode.from;
    if (id === fromId) {
      cancelTimelineLink();
      return;
    }
    const existing = findTimelineLink(fromId, id);
    const type = timelineLinkMode.type;
    if (existing && existing.link.type === type) {
      removeTimelineLinkBetween(fromId, id);
      showToast('✂️ Conexão removida.', 'info');
    } else {
      removeTimelineLinkBetween(fromId, id);
      getTimelineData().entries.find(e => e.id === fromId).links.push({ to: id, type });
      showToast(`${TIMELINE_LINK_TYPES[type].icon} Campanhas conectadas (${TIMELINE_LINK_TYPES[type].label})!`, 'success');
    }
    saveDataToLocal();
    timelineLinkMode = null;
    renderTimelineView();
    return;
  }
  openTimelineEntryDetail(id);
}

function toggleTimelineLock() {
  if (!isGMMode) return;
  const tl = getTimelineData();
  tl.restricted = !tl.restricted;
  saveDataToLocal();
  renderTimelineView();
  showToast(tl.restricted ? '🔒 Linha do Tempo trancada para jogadores.' : '🔓 Linha do Tempo liberada para jogadores.', 'info');
}

// ----- Leitura (janela de detalhes) -----
function openTimelineEntryDetail(id) {
  const entries = getVisibleTimelineEntries();
  const e = entries.find(x => x.id === id);
  if (!e) return;
  const connections = getTimelineConnections(entries).filter(c => c.from === id || c.to === id);
  const byId = Object.fromEntries(entries.map(x => [x.id, x]));

  document.getElementById('modal-icon').innerHTML = renderIconHTML(e.icon, '📜', 36);
  document.getElementById('modal-title').textContent = e.name;
  document.getElementById('modal-subtitle').textContent = formatTimelineDate(e);
  const badgeEl = document.getElementById('modal-badge');
  badgeEl.textContent = e.hidden ? 'Campanha Secreta' : 'Campanha';
  badgeEl.classList.remove('hidden');

  const editBtn = document.getElementById('modal-edit-btn');
  const delBtn = document.getElementById('modal-delete-btn');
  if (isGMMode) {
    editBtn.classList.remove('hidden');
    delBtn.classList.remove('hidden');
    editBtn.onclick = () => { closeDetailModal(); openTimelineModal(id); };
    delBtn.onclick = () => { closeDetailModal(); confirmDeleteTimelineEntry(id); };
  } else {
    editBtn.classList.add('hidden');
    delBtn.classList.add('hidden');
  }

  document.getElementById('modal-body').innerHTML = `
    ${e.summary ? `
      <div class="lore-box p-4 rounded">
        <div class="text-[11px] font-display font-bold uppercase tracking-widest text-grimoire-gold mb-1.5">📜 Resumo da Campanha</div>
        <p class="font-lore text-base sm:text-[17px] text-amber-100/90 leading-relaxed">${esc(e.summary).replace(/\n/g, '<br>')}</p>
      </div>
    ` : '<p class="text-slate-400 italic">Sem resumo registrado.</p>'}
    <div class="stats-box rounded overflow-hidden">
      <div class="px-3.5 py-2 bg-grimoire-850 border-b border-grimoire-border font-display font-bold text-xs text-cyan-300 uppercase tracking-wider">🔗 Conexões (${connections.length})</div>
      <div class="p-3 space-y-1.5 text-xs">
        ${connections.length === 0 ? '<p class="text-slate-400 italic">Nenhuma conexão com outras campanhas.</p>' : connections.map(c => {
          const otherId = c.from === id ? c.to : c.from;
          const other = byId[otherId];
          const t = TIMELINE_LINK_TYPES[c.type];
          return `
            <button type="button" onclick="openTimelineEntryDetail('${escJs(otherId)}')" class="w-full text-left px-2.5 py-1.5 rounded bg-grimoire-950 border border-slate-800 hover:border-grimoire-gold flex items-center justify-between gap-2 cursor-pointer">
              <span class="flex items-center gap-2">${renderIconHTML(other.icon, '📜', 20)} <strong class="text-amber-200">${esc(other.name)}</strong> <span class="font-mono text-[10px] text-slate-400">${esc(formatTimelineDate(other))}</span></span>
              <span class="font-mono text-[10px]" style="color:${t.color}">${t.icon} ${t.label}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  const modal = document.getElementById('detail-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

// ----- Editor (Modo Mestre) -----
function openTimelineModal(id = null) {
  if (!isGMMode) {
    showToast('🔒 Desbloqueie o Modo Mestre para editar a Linha do Tempo.', 'warning');
    return;
  }
  const tl = getTimelineData();
  const e = id ? tl.entries.find(x => x.id === id) : null;
  document.getElementById('timeline-form').reset();
  document.getElementById('tl-edit-id').value = e ? e.id : '';
  document.getElementById('timeline-modal-title').textContent = e ? `✏️ Editar: ${e.name}` : '⏳ Nova Campanha';
  document.getElementById('tl-name').value = e?.name || '';
  document.getElementById('tl-year').value = e ? e.year : '';
  document.getElementById('tl-month').value = e?.month || '';
  document.getElementById('tl-day').value = e?.day || '';
  document.getElementById('tl-end-year').value = (e && e.endYear !== null && e.endYear !== undefined) ? e.endYear : '';
  document.getElementById('tl-date-label').value = e?.dateLabel || '';
  document.getElementById('tl-icon').value = e?.icon || '📜';
  document.getElementById('tl-color').value = safeTimelineColor(e?.color);
  document.getElementById('tl-summary').value = e?.summary || '';
  document.getElementById('tl-hidden').checked = !!e?.hidden;
  document.getElementById('tl-delete-btn').classList.toggle('hidden', !e);
  refreshIconFieldPreview('tl-icon', 'tl-icon-preview');

  // Editor de conexões: uma linha por campanha existente
  const others = tl.entries.filter(x => x.id !== id).sort((a, b) => timelineSortKey(a) - timelineSortKey(b));
  document.getElementById('tl-links-editor').innerHTML = others.length === 0
    ? '<p class="text-[11px] text-slate-400 italic">Crie outras campanhas para poder conectá-las.</p>'
    : others.map(o => {
        const cur = id ? findTimelineLink(id, o.id) : null;
        const curType = cur ? cur.link.type : '';
        return `
          <div class="flex items-center justify-between gap-2 px-2 py-1 rounded bg-grimoire-900 border border-slate-800">
            <span class="flex items-center gap-2 min-w-0 text-xs">${renderIconHTML(o.icon, '📜', 18)} <span class="truncate text-slate-200">${esc(o.name)}</span> <span class="font-mono text-[10px] text-slate-400">${esc(formatTimelineDate(o))}</span></span>
            <select data-tl-link-to="${esc(o.id)}" class="px-2 py-1 rounded bg-grimoire-950 border border-grimoire-border text-[11px] text-white">
              <option value="" ${curType === '' ? 'selected' : ''}>— Sem conexão —</option>
              <option value="sequencia" ${curType === 'sequencia' ? 'selected' : ''}>➡️ Sequência</option>
              <option value="relacionada" ${curType === 'relacionada' ? 'selected' : ''}>🔗 Relacionada</option>
            </select>
          </div>
        `;
      }).join('');

  const modal = document.getElementById('timeline-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeTimelineModal() {
  const modal = document.getElementById('timeline-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function submitTimelineEntry(ev) {
  ev.preventDefault();
  const tl = getTimelineData();
  const id = document.getElementById('tl-edit-id').value;
  const numOrNull = (v) => (v === '' || v === null || Number.isNaN(Number(v))) ? null : Number(v);
  const year = numOrNull(document.getElementById('tl-year').value);
  if (year === null) {
    showToast('⚠️ Informe o ano de início da campanha.', 'warning');
    return;
  }
  const data = {
    name: document.getElementById('tl-name').value.trim() || 'Campanha sem nome',
    year,
    month: numOrNull(document.getElementById('tl-month').value),
    day: numOrNull(document.getElementById('tl-day').value),
    endYear: numOrNull(document.getElementById('tl-end-year').value),
    dateLabel: document.getElementById('tl-date-label').value.trim(),
    icon: document.getElementById('tl-icon').value.trim() || '📜',
    color: safeTimelineColor(document.getElementById('tl-color').value),
    summary: document.getElementById('tl-summary').value.trim(),
    hidden: document.getElementById('tl-hidden').checked
  };

  let entry = id ? tl.entries.find(x => x.id === id) : null;
  if (entry) {
    Object.assign(entry, data);
  } else {
    entry = { id: `tl-${Date.now()}`, ...data, links: [] };
    tl.entries.push(entry);
  }

  // Aplica as conexões escolhidas (remove as antigas dos dois lados e recria)
  document.querySelectorAll('#tl-links-editor select[data-tl-link-to]').forEach(sel => {
    const otherId = sel.getAttribute('data-tl-link-to');
    removeTimelineLinkBetween(entry.id, otherId);
    if (sel.value) entry.links.push({ to: otherId, type: sel.value });
  });

  saveDataToLocal();
  closeTimelineModal();
  renderTimelineView();
  showToast(`⏳ Campanha "${entry.name}" salva na Linha do Tempo!`, 'success');
}

function confirmDeleteTimelineEntry(id) {
  const tl = getTimelineData();
  const e = tl.entries.find(x => x.id === id);
  if (!e) return;
  showConfirmModal({
    title: '🗑️ Excluir Campanha',
    message: `Excluir "${e.name}" da Linha do Tempo? As conexões com ela também serão removidas.`,
    confirmText: 'Excluir Campanha',
    onConfirm: () => {
      tl.entries = tl.entries.filter(x => x.id !== id);
      tl.entries.forEach(x => { x.links = (x.links || []).filter(l => l.to !== id); });
      saveDataToLocal();
      closeTimelineModal();
      renderTimelineView();
      showToast('🗑️ Campanha removida.', 'info');
    }
  });
}

function deleteTimelineEntryFromModal() {
  const id = document.getElementById('tl-edit-id').value;
  if (!id) return;
  closeTimelineModal(); // o modal de confirmação fica atrás deste
  confirmDeleteTimelineEntry(id);
}
