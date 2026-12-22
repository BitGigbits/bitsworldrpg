// =========================================================================
// INVENTÁRIO MECÂNICO (v5.4): itens usáveis, durabilidade e Loja
// Cada item da mochila pode ter:
//   kind (tipo) • price (preço) • use { hp, mp, pa, addEffect, addRounds, removeEffects, consume, note }
// "Usar" rola os dados, aplica na ficha e desconta a quantidade.
// A Loja (appData.shop) é do livro: o Mestre edita, todos compram com as moedas da ficha.
// =========================================================================
const ITEM_KINDS = {
  '': { label: 'Item', icon: '📦' },
  consumivel: { label: 'Consumível', icon: '🧪' },
  arma: { label: 'Arma', icon: '⚔️' },
  armadura: { label: 'Armadura', icon: '🛡️' },
  escudo: { label: 'Escudo', icon: '🔰' },
  catalisador: { label: 'Catalisador', icon: '🔮' },
  municao: { label: 'Munição', icon: '🏹' },
  ferramenta: { label: 'Ferramenta / Kit', icon: '🧰' },
  material: { label: 'Material', icon: '🪵' },
  tesouro: { label: 'Tesouro', icon: '💎' }
};

let invMechOpen = ''; // "ref:idx" do item com o editor mecânico aberto

// ref: 'free' | 'weighted' | 'bag:N'
function invListByRef(ref, sheet = playerSheet) {
  const inv = sheet.inventoryData || {};
  if (ref === 'free') return inv.freeItems || [];
  if (ref === 'weighted') return inv.weightedItems || [];
  const m = String(ref).match(/^bag:(\d+)$/);
  if (m) return inv.extraBags?.[Number(m[1])]?.items || [];
  return [];
}

function invItem(ref, idx, sheet = playerSheet) {
  return invListByRef(ref, sheet)[idx] || null;
}

function itemHasUse(it) {
  const u = it && it.use;
  return !!(u && (u.hp || u.mp || u.pa || u.addEffect || (u.removeEffects && String(u.removeEffects).trim()) || u.note));
}

// Durabilidade em texto livre: "8/10", "8 / 10" ou "8"
function parseDurability(str) { return BW.core.lerDurabilidade(str); }

function formatDurability(d) { return BW.core.escreverDurabilidade(d); }

// ---------- moedas ----------
const BW_DEFAULT_CURRENCY = 'B$';
function getShopData() {
  if (!appData.shop || typeof appData.shop !== 'object') {
    appData.shop = { currency: BW_DEFAULT_CURRENCY, items: defaultShopItems() };
  }
  if (!Array.isArray(appData.shop.items)) appData.shop.items = [];
  // Moeda oficial: B$ (BitCoins). O antigo padrão "PO" passa para B$ uma vez; outro nome escolhido pelo Mestre fica.
  if (!appData.shop.currency || (appData.shop.currency === 'PO' && !appData.shop.currencyMigrated)) appData.shop.currency = BW_DEFAULT_CURRENCY;
  appData.shop.currencyMigrated = true;
  return appData.shop;
}

function defaultShopItems() {
  const uid = () => 'shop' + Math.random().toString(36).slice(2, 9);
  return [
    { id: uid(), name: 'Kit de Primeiros Socorros', icon: '🩹', kind: 'ferramenta', price: '', weight: 1, durability: '', desc: 'Necessário para testes de Medicina. No nível Intermediário de Medicina permite cuidados prolongados (recupera HP conforme a qualidade do kit).', use: {} },
    { id: uid(), name: 'Catalisador Mágico Padrão', icon: '🔮', kind: 'catalisador', price: '', weight: 1, durability: '10/10', desc: "Exige a Maestria 'Catalisador Mágico'. Cada magia lançada consome durabilidade.", use: {} },
    { id: uid(), name: 'Poção de Cura (exemplo)', icon: '🧪', kind: 'consumivel', price: '', weight: 0, durability: '', desc: 'Exemplo — o Mestre define o dado de cura e o preço.', use: { hp: '2d4', consume: true } },
    { id: uid(), name: 'Antídoto (exemplo)', icon: '💉', kind: 'consumivel', price: '', weight: 0, durability: '', desc: 'Exemplo — remove Envenenado.', use: { removeEffects: 'envenenado', consume: true } }
  ];
}

function parseCoins(str) {
  const t = String(str ?? '');
  const m = t.match(/-?\d+(?:[.,]\d+)?/);
  if (!m) return { value: 0, before: '', after: ` ${getShopData().currency}`, empty: !t.trim() };
  return { value: Number(m[0].replace(',', '.')) || 0, before: t.slice(0, m.index), after: t.slice(m.index + m[0].length), empty: false };
}

function setSheetCoins(value, sheet = playerSheet) {
  const p = parseCoins(sheet.inventoryData.coins);
  const v = Math.round(value * 100) / 100;
  sheet.inventoryData.coins = `${p.before}${v}${p.after}`.trim();
}

// ---------- usar / durabilidade ----------
function resolveEffectRef(txt) {
  const t = normalizeSearchText(txt).trim();
  if (!t) return null;
  const cat = getEffectsCatalog();
  return cat.find(e => normalizeSearchText(e.id) === t || normalizeSearchText(e.name) === t)
    || cat.find(e => normalizeSearchText(e.name).startsWith(t)) || null;
}

function applyItemUse(sheet, it) {
  const u = it.use || {};
  const v = sheet.vitals;
  const out = [];
  const roll = (f) => { const r = rollDiceFormula(f); return { total: r.total, txt: `${f}${r.rolls.length ? `=[${r.rolls.map(x => x.replace(/\(d\d+\)/, '')).join('+')}]` : ''}` }; };
  if (u.hp) {
    const r = roll(u.hp);
    const before = Number(v.hpCur) || 0;
    v.hpCur = Math.max(0, Math.min(Number(v.hpMax) || 0, before + r.total));
    out.push(`${r.total >= 0 ? '+' : ''}${v.hpCur - before} HP (${r.txt})`);
  }
  if (u.mp) {
    const r = roll(u.mp);
    const before = Number(v.mpCur) || 0;
    v.mpCur = Math.max(0, Math.min(Number(v.mpMax) || 0, before + r.total));
    out.push(`${v.mpCur - before >= 0 ? '+' : ''}${v.mpCur - before} MP (${r.txt})`);
  }
  if (u.pa) {
    const r = roll(u.pa);
    const before = Number(v.paCur) || 0;
    v.paCur = Math.max(0, Math.min(Number(v.paMax) || 20, before + r.total));
    out.push(`${v.paCur - before >= 0 ? '+' : ''}${v.paCur - before} PA`);
  }
  if (u.removeEffects) {
    String(u.removeEffects).split(/[,;]+/).map(x => x.trim()).filter(Boolean).forEach(name => {
      const def = resolveEffectRef(name);
      if (!def) return;
      const before = ensureSheetEffects(sheet).length;
      sheet.effects = sheet.effects.filter(a => a.id !== def.id);
      if (sheet.effects.length < before) out.push(`removeu ${def.name}`);
    });
  }
  if (u.addEffect) {
    const def = resolveEffectRef(u.addEffect);
    if (def) {
      addEffectToSheet(sheet, def.id, { rounds: u.addRounds, source: it.name });
      out.push(`${def.name}${u.addRounds ? ` (${u.addRounds} rod.)` : ''}`);
    }
  }
  if (u.note) out.push(u.note);
  return out;
}

function useInventoryItem(ref, idx) {
  const list = invListByRef(ref);
  const it = list[idx];
  if (!it) return;
  if ((Number(it.qty) || 0) <= 0) { showToast('⚠️ Quantidade zerada.', 'warning'); return; }
  const res = applyItemUse(playerSheet, it);
  let gone = false;
  if (it.use?.consume !== false && it.kind !== 'arma' && it.kind !== 'armadura' && it.kind !== 'escudo') {
    it.qty = (Number(it.qty) || 1) - 1;
    if (it.qty <= 0) { list.splice(idx, 1); gone = true; }
  }
  savePlayerSheet();
  const msg = `🧪 ${it.name || 'Item'}: ${res.join(' • ') || 'usado'}${gone ? ' (acabou)' : ''}`;
  showToast(msg, 'success');
  if (currentView === 'SHEET') renderCharacterSheetView();
  else simAfterChange();
}

function adjustItemDurability(ref, idx, delta) {
  const it = invItem(ref, idx);
  if (!it) return;
  const d = parseDurability(it.durability) || { cur: 0, max: null };
  d.cur = Math.max(0, d.cur + delta);
  if (d.max !== null) d.cur = Math.min(d.max, d.cur);
  it.durability = formatDurability(d);
  savePlayerSheet();
  if (d.cur === 0 && delta < 0) showToast(`💥 ${it.name || 'Item'} quebrou (durabilidade 0)!`, 'warning');
  renderCharacterSheetView();
}

function toggleItemMech(ref, idx) {
  const key = `${ref}:${idx}`;
  invMechOpen = invMechOpen === key ? '' : key;
  renderCharacterSheetView();
}

function updateItemMech(ref, idx, prop, value) {
  const it = invItem(ref, idx);
  if (!it) return;
  if (prop.startsWith('use.')) {
    if (!it.use || typeof it.use !== 'object') it.use = {};
    it.use[prop.slice(4)] = value;
  } else if (prop.startsWith('bonus.')) {
    // Bônus enquanto equipado: número (vazio apaga; vírgula vale como ponto)
    if (!it.bonus || typeof it.bonus !== 'object') it.bonus = {};
    const n = Number(String(value).replace(',', '.'));
    if (String(value).trim() === '' || !Number.isFinite(n) || !n) delete it.bonus[prop.slice(6)];
    else it.bonus[prop.slice(6)] = n;
    if (!Object.keys(it.bonus).length) delete it.bonus;
  } else it[prop] = value;
  savePlayerSheet();
}

function renderEffectsDatalist() {
  return `<datalist id="bw-effects-datalist">${getEffectsCatalog().map(e => `<option value="${esc(e.name)}"></option>`).join('')}</datalist>`;
}

// =========================================================================
// LOJA
// =========================================================================
let shopQty = {};
let shopEditId = '';
let shopFilter = '';

// Desenho da janela: js/screens/loja.js
function openShopModal() {
  getShopData();
  BW.telas.loja.render();
}

function closeShopModal() {
  BW.ui.janela.fechar('bw-shop-modal');
  shopEditId = '';
  if (currentView === 'SHEET') renderCharacterSheetView();
}

function renderShopModal() {
  if (BW.ui.janela.aberta('bw-shop-modal')) BW.telas.loja.render();
}

function addShopItem() {
  if (!isGMMode) return;
  const it = { id: 'shop' + Date.now().toString(36), name: 'Novo item', icon: '📦', kind: '', price: '', weight: 0, durability: '', desc: '', use: {} };
  getShopData().items.unshift(it);
  shopEditId = it.id;
  saveDataToLocal();
  renderShopModal();
}

function updateShopItem(id, prop, value) {
  if (!isGMMode) return;
  const it = getShopData().items.find(x => x.id === id);
  if (!it) return;
  if (prop.startsWith('use.')) {
    if (!it.use || typeof it.use !== 'object') it.use = {};
    it.use[prop.slice(4)] = value;
  } else it[prop] = value;
  saveDataToLocal();
}

function deleteShopItem(id) {
  if (!isGMMode) return;
  const shop = getShopData();
  shop.items = shop.items.filter(x => x.id !== id);
  shopEditId = '';
  saveDataToLocal();
  renderShopModal();
}

// Coloca uma cópia do item no inventário (junta com o mesmo nome, se houver)
function giveItemToSheet(sheet, it, qty) {
  const weight = parseFloat(String(it.weight ?? '0').replace(',', '.')) || 0;
  const list = weight > 0 ? sheet.inventoryData.weightedItems : sheet.inventoryData.freeItems;
  const same = list.find(x => String(x.name || '').trim().toLowerCase() === String(it.name || '').trim().toLowerCase());
  if (same) { same.qty = (Number(same.qty) || 0) + qty; return same; }
  const copy = {
    name: it.name || 'Item', qty, durability: it.durability || '', notes: it.desc || '',
    kind: it.kind || '', price: it.price ?? '', use: JSON.parse(JSON.stringify(it.use || {}))
  };
  if (weight > 0) copy.weight = weight;
  list.push(copy);
  return copy;
}

function buyShopItem(id) {
  const it = getShopData().items.find(x => x.id === id);
  if (!it) return;
  const qty = Math.max(1, Number(shopQty[id]) || 1);
  const price = it.price === '' || it.price === undefined || it.price === null ? null : Number(String(it.price).replace(',', '.'));
  const coins = parseCoins(playerSheet.inventoryData.coins);
  if (price === null || Number.isNaN(price)) {
    if (!isGMMode) { showToast('⚠️ Item sem preço: peça ao Mestre.', 'warning'); return; }
  } else {
    const cost = price * qty;
    if (coins.value < cost && !isGMMode) { showToast(`⚠️ Moedas insuficientes (precisa de ${cost}).`, 'warning'); return; }
    if (coins.value >= cost) setSheetCoins(coins.value - cost);
  }
  giveItemToSheet(playerSheet, it, qty);
  savePlayerSheet();
  renderShopModal();
  const msg = `🛒 ${playerSheet.info.name || 'Personagem'} ${price === null ? 'recebeu' : 'comprou'} ${qty}× ${it.name}${price !== null && !Number.isNaN(price) ? ` por ${price * qty} ${getShopData().currency}` : ''}`;
  showToast(msg, 'success');
}
