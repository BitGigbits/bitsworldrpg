// =========================================================================
// MENU: painel inicial com Quadro de Avisos, busca, atalhos e o personagem ativo.
// Os avisos ficam no próprio livro (appData.notices): o Mestre escreve,
// todos leem — e vão junto no "Salvar App Atualizado" / Backup JSON.
// O desenho da tela é de screens/menu.js; aqui ficam os avisos e a busca.
// =========================================================================
let menuSearchQuery = '';
let menuEditingNoticeId = '';

function getNotices() {
  if (!Array.isArray(appData.notices)) appData.notices = [];
  return appData.notices;
}

function openMenuView() {
  currentView = 'MENU';
  searchQuery = '';
  BW.shell.fecharGaveta();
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

function menuSearchInGrimoire() {
  const input = document.getElementById('global-search');
  if (!input || !menuSearchQuery.trim()) return;
  input.value = menuSearchQuery;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}


// A tela é desenhada por screens/menu.js; este nome continua valendo.
function renderMenuView() {
  BW.telas.menu.render();
}
