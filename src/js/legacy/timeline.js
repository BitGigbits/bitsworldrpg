// =========================================================================
// LINHA DO TEMPO DAS CAMPANHAS (de cima para baixo, conexões entre campanhas)
// Dados, conexões e editor. O desenho da tela, da leitura e da lista de
// conexões do editor é de screens/linha-do-tempo.js.
// =========================================================================
let timelineLinkMode = null; // { from: id, type: 'sequencia' | 'relacionada' }

const TIMELINE_LINK_TYPES = {
  sequencia: { label: 'Sequência', icon: '➡️', color: '#ffd23f', dash: '' },
  relacionada: { label: 'Relacionada', icon: '🔗', color: '#2fd0d6', dash: '6 5' }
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

// A tela é desenhada por screens/linha-do-tempo.js; este nome continua valendo.
function renderTimelineView() {
  BW.telas.linhaTempo.render();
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
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#ffd23f" />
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

  document.getElementById('modal-body').innerHTML = String(BW.telas.linhaTempo.leitura(id));

  document.getElementById('detail-modal').classList.remove('hidden');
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
  BW.ui.icone.texto(document.getElementById('timeline-modal-title'), e ? `✏️ Editar: ${e.name}` : '⏳ Nova Campanha');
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

  document.getElementById('tl-links-editor').innerHTML = String(BW.telas.linhaTempo.conexoesEditor(id));

  document.getElementById('timeline-modal').classList.remove('hidden');
  document.getElementById('tl-name').focus();
}

function closeTimelineModal() {
  const modal = document.getElementById('timeline-modal');
  if (modal) modal.classList.add('hidden');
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
