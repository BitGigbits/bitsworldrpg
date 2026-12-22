// =========================================================================
// MENU: painel inicial com Primeiros Passos, busca, atalhos e o personagem ativo.
// O desenho da tela é de screens/menu.js; aqui fica a busca.
// (O Quadro de Avisos saiu em dez/2026. Livros salvos antes podem ter appData.notices: nada lê, não faz mal.)
// =========================================================================
let menuSearchQuery = '';

function openMenuView() {
  currentView = 'MENU';
  searchQuery = '';
  BW.shell.fecharGaveta();
  renderSidebar();
  renderMenuView();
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
