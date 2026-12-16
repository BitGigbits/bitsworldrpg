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
function parseDurability(str) {
  const t = String(str ?? '').trim();
  let m = t.match(/^(-?\d+)\s*\/\s*(\d+)/);
  if (m) return { cur: Number(m[1]), max: Number(m[2]) };
  m = t.match(/^(-?\d+)$/);
  if (m) return { cur: Number(m[1]), max: null };
  return null;
}

function formatDurability(d) {
  return d.max !== null && d.max !== undefined ? `${d.cur}/${d.max}` : `${d.cur}`;
}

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
  if (!t || typeof getEffectsCatalog !== 'function') return null;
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
  if (u.removeEffects && typeof ensureSheetEffects === 'function') {
    String(u.removeEffects).split(/[,;]+/).map(x => x.trim()).filter(Boolean).forEach(name => {
      const def = resolveEffectRef(name);
      if (!def) return;
      const before = ensureSheetEffects(sheet).length;
      sheet.effects = sheet.effects.filter(a => a.id !== def.id);
      if (sheet.effects.length < before) out.push(`removeu ${def.name}`);
    });
  }
  if (u.addEffect && typeof addEffectToSheet === 'function') {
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
  if (typeof mpAnnounce === 'function') mpAnnounce(msg);
  if (currentView === 'SHEET') renderCharacterSheetView();
  else if (typeof simAfterChange === 'function') simAfterChange();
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
  } else it[prop] = value;
  savePlayerSheet();
}

// Barra extra de cada item (sem atrapalhar os campos que já existiam)
function renderItemMechBar(ref, idx, it) {
  const key = `${ref}:${idx}`;
  const open = invMechOpen === key;
  const kind = ITEM_KINDS[it.kind || ''] || ITEM_KINDS[''];
  const dur = parseDurability(it.durability);
  const u = it.use || {};
  const refJs = escJs(ref);
  const useBits = [u.hp && `❤️ ${u.hp}`, u.mp && `💧 ${u.mp}`, u.pa && `⚡ ${u.pa}`, u.addEffect && `✨ ${u.addEffect}`, u.removeEffects && `🚫 ${u.removeEffects}`].filter(Boolean);
  return `
    <div class="bw-item-mech no-print">
      <span class="bw-item-kind" title="Tipo do item">${kind.icon} ${esc(kind.label)}</span>
      ${it.price !== undefined && it.price !== '' ? `<span class="bw-item-price">💰 ${esc(it.price)}</span>` : ''}
      ${useBits.length ? `<span class="bw-item-usebits">${esc(useBits.join(' • '))}</span>` : ''}
      <span class="flex-1"></span>
      ${dur ? `
        <span class="bw-item-dur ${dur.cur === 0 ? 'is-broken' : ''}" title="Durabilidade">
          <button type="button" onclick="adjustItemDurability('${refJs}', ${idx}, -1)" title="−1 durabilidade">−</button>
          🔨 ${esc(formatDurability(dur))}
          <button type="button" onclick="adjustItemDurability('${refJs}', ${idx}, 1)" title="+1 durabilidade (reparo)">＋</button>
        </span>` : ''}
      ${itemHasUse(it) ? `<button type="button" class="bw-item-use" onclick="useInventoryItem('${refJs}', ${idx})" title="Usar: rola e aplica na ficha${u.consume === false ? '' : ' (gasta 1)'}">🧪 Usar</button>` : ''}
      <button type="button" class="bw-item-gear ${open ? 'is-on' : ''}" onclick="toggleItemMech('${refJs}', ${idx})" title="Mecânica do item: tipo, preço e efeito ao usar">⚙️</button>
    </div>
    ${open ? `
      <div class="bw-item-mech-editor no-print">
        <label>Tipo
          <select onchange="updateItemMech('${refJs}', ${idx}, 'kind', this.value); renderCharacterSheetView();" class="sheet-input">
            ${Object.entries(ITEM_KINDS).map(([k, v]) => `<option value="${k}" ${(it.kind || '') === k ? 'selected' : ''}>${v.icon} ${v.label}</option>`).join('')}
          </select>
        </label>
        <label>Preço <input type="text" value="${esc(it.price ?? '')}" oninput="updateItemMech('${refJs}', ${idx}, 'price', this.value)" placeholder="Ex: 50" class="sheet-input" /></label>
        <label title="Dado de cura ao usar. Ex: 2d4+2">❤️ Cura HP <input type="text" value="${esc(u.hp || '')}" oninput="updateItemMech('${refJs}', ${idx}, 'use.hp', this.value)" placeholder="2d4+2" class="sheet-input" /></label>
        <label title="Ex: 1d6">💧 Recupera MP <input type="text" value="${esc(u.mp || '')}" oninput="updateItemMech('${refJs}', ${idx}, 'use.mp', this.value)" placeholder="1d6" class="sheet-input" /></label>
        <label title="Ex: 2">⚡ PA <input type="text" value="${esc(u.pa || '')}" oninput="updateItemMech('${refJs}', ${idx}, 'use.pa', this.value)" placeholder="2" class="sheet-input" /></label>
        <label title="Nome do efeito que o item aplica em quem usa">✨ Aplica efeito <input type="text" list="bw-effects-datalist" value="${esc(u.addEffect || '')}" oninput="updateItemMech('${refJs}', ${idx}, 'use.addEffect', this.value)" placeholder="Ex: Regeneração" class="sheet-input" /></label>
        <label>⏳ Rodadas <input type="number" min="0" value="${esc(u.addRounds || '')}" oninput="updateItemMech('${refJs}', ${idx}, 'use.addRounds', this.value)" placeholder="∞" class="sheet-input" /></label>
        <label title="Efeitos que o item remove (separe por vírgula)">🚫 Remove efeitos <input type="text" value="${esc(u.removeEffects || '')}" oninput="updateItemMech('${refJs}', ${idx}, 'use.removeEffects', this.value)" placeholder="Ex: Envenenado, Queimado" class="sheet-input" /></label>
        <label class="is-wide" title="Texto curto que aparece ao usar">📝 Nota ao usar <input type="text" value="${esc(u.note || '')}" oninput="updateItemMech('${refJs}', ${idx}, 'use.note', this.value)" placeholder="Ex: ilumina 6m por 1h" class="sheet-input" /></label>
        <label class="is-check"><input type="checkbox" ${u.consume === false ? '' : 'checked'} onchange="updateItemMech('${refJs}', ${idx}, 'use.consume', this.checked)" /> Gasta 1 ao usar</label>
        <small>Durabilidade: escreva "8/10" no campo Durab. para ganhar os botões − / ＋.</small>
      </div>` : ''}
  `;
}

function renderEffectsDatalist() {
  if (typeof getEffectsCatalog !== 'function') return '';
  return `<datalist id="bw-effects-datalist">${getEffectsCatalog().map(e => `<option value="${esc(e.name)}"></option>`).join('')}</datalist>`;
}

// =========================================================================
// LOJA
// =========================================================================
let shopQty = {};
let shopEditId = '';
let shopFilter = '';

function openShopModal() {
  getShopData();
  let m = document.getElementById('bw-shop-modal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'bw-shop-modal';
    m.setAttribute('data-runtime-ui', '1');
    m.className = 'bw-shop-modal no-print';
    m.addEventListener('mousedown', e => { if (e.target === m) closeShopModal(); });
    document.body.appendChild(m);
  }
  renderShopModal();
}

function closeShopModal() {
  const m = document.getElementById('bw-shop-modal');
  if (m) m.remove();
  shopEditId = '';
  if (currentView === 'SHEET') renderCharacterSheetView();
}

function renderShopModal() {
  const m = document.getElementById('bw-shop-modal');
  if (!m) return;
  const shop = getShopData();
  const coins = parseCoins(playerSheet.inventoryData.coins);
  const q = normalizeSearchText(shopFilter);
  const items = shop.items.filter(it => !q || normalizeSearchText(`${it.name} ${it.desc} ${ITEM_KINDS[it.kind || '']?.label}`).includes(q));
  m.innerHTML = `
    <div class="bw-shop-card mmo-window-gold">
      <header class="mmo-titlebar-gold">
        <span class="font-display font-bold text-amber-300 uppercase text-sm">🏪 Loja ${isGMMode ? '<em>(Mestre: editando)</em>' : ''}</span>
        <span class="bw-shop-wallet" title="Moedas da ficha ativa">💰 ${esc(playerSheet.inventoryData.coins || `0 ${shop.currency}`)} — ${esc(playerSheet.info.name || 'Sem nome')}</span>
        <button type="button" onclick="closeShopModal()" class="bw-fx-x">✕</button>
      </header>
      <div class="bw-shop-tools">
        <input type="text" value="${esc(shopFilter)}" oninput="shopFilter = this.value; renderShopModal(); document.getElementById('shop-filter').focus();" id="shop-filter" placeholder="🔍 Filtrar itens..." class="sheet-input flex-1" />
        ${isGMMode ? `
          <label class="text-[11px] font-mono text-slate-300">Moeda <input type="text" value="${esc(shop.currency)}" onchange="getShopData().currency = this.value || BW_DEFAULT_CURRENCY; saveDataToLocal(); renderShopModal();" class="sheet-input w-14 text-center" /></label>
          <button type="button" onclick="addShopItem()" class="px-2.5 py-1 rounded mmo-btn-gold text-xs font-bold">＋ Item na loja</button>` : ''}
      </div>
      <div class="bw-shop-list">
        ${items.length ? items.map(it => renderShopRow(it, coins)).join('') : '<p class="text-[11px] text-slate-400 italic p-4 text-center">Nenhum item na loja.</p>'}
      </div>
      <footer>Comprar desconta o preço das moedas da ficha ativa (o primeiro número do campo "Moedas / Ouro") e coloca o item no inventário${isGMMode ? '. Itens sem preço só o Mestre pode dar.' : '.'}</footer>
    </div>`;
}

function renderShopRow(it, coins) {
  const kind = ITEM_KINDS[it.kind || ''] || ITEM_KINDS[''];
  const price = it.price === '' || it.price === undefined || it.price === null ? null : Number(String(it.price).replace(',', '.'));
  const qty = Math.max(1, Number(shopQty[it.id]) || 1);
  const cost = price === null ? null : price * qty;
  const canBuy = price !== null && !Number.isNaN(price) && coins.value >= cost;
  const u = it.use || {};
  const useBits = [u.hp && `❤️ ${u.hp}`, u.mp && `💧 ${u.mp}`, u.pa && `⚡ ${u.pa}`, u.addEffect && `✨ ${u.addEffect}`, u.removeEffects && `🚫 ${u.removeEffects}`].filter(Boolean);
  const editing = isGMMode && shopEditId === it.id;
  const idJs = escJs(it.id);
  return `
    <div class="bw-shop-row ${editing ? 'is-editing' : ''}">
      <span class="bw-shop-ic">${renderIconHTML(it.icon || kind.icon, kind.icon, 26)}</span>
      <div class="min-w-0 flex-1">
        <b>${esc(it.name || 'Item')}</b>
        <small>${kind.icon} ${esc(kind.label)}${it.weight ? ` • ${esc(it.weight)} kg` : ''}${it.durability ? ` • 🔨 ${esc(it.durability)}` : ''}${useBits.length ? ` • ${esc(useBits.join(' • '))}` : ''}</small>
        ${it.desc ? `<p>${esc(it.desc)}</p>` : ''}
      </div>
      <div class="bw-shop-buy">
        <span class="bw-shop-price">${price === null || Number.isNaN(price) ? '<em>sem preço</em>' : `💰 ${esc(String(price))}`}</span>
        <input type="number" min="1" value="${qty}" oninput="shopQty['${idJs}'] = this.value" onchange="renderShopModal()" class="sheet-input w-12 text-center" title="Quantidade" />
        <button type="button" ${canBuy || isGMMode ? '' : 'disabled'} onclick="buyShopItem('${idJs}')" class="${canBuy ? 'mmo-btn-gold' : 'mmo-btn'}" title="${canBuy ? `Comprar por ${cost}` : price === null ? 'Sem preço: o Mestre pode dar' : 'Moedas insuficientes'}">${canBuy ? '🛒 Comprar' : isGMMode ? '🎁 Dar' : '🛒'}</button>
        ${isGMMode ? `<button type="button" onclick="shopEditId = shopEditId === '${idJs}' ? '' : '${idJs}'; renderShopModal();" class="mmo-btn">✏️</button>` : ''}
      </div>
      ${editing ? renderShopItemEditor(it) : ''}
    </div>`;
}

function renderShopItemEditor(it) {
  const idJs = escJs(it.id);
  const u = it.use || {};
  const f = (prop, label, ph = '', cls = '') => `<label class="${cls}">${label}<input type="text" value="${esc(prop.startsWith('use.') ? (u[prop.slice(4)] ?? '') : (it[prop] ?? ''))}" oninput="updateShopItem('${idJs}', '${prop}', this.value)" placeholder="${esc(ph)}" class="sheet-input" /></label>`;
  return `
    <div class="bw-shop-editor">
      ${f('name', 'Nome')}
      <label>Ícone (emoji)<input type="text" value="${esc(isImageIcon(it.icon) ? '' : (it.icon || ''))}" oninput="updateShopItem('${idJs}', 'icon', this.value)" class="sheet-input" placeholder="🧪" /></label>
      <label>Tipo
        <select onchange="updateShopItem('${idJs}', 'kind', this.value); renderShopModal();" class="sheet-input">
          ${Object.entries(ITEM_KINDS).map(([k, v]) => `<option value="${k}" ${(it.kind || '') === k ? 'selected' : ''}>${v.icon} ${v.label}</option>`).join('')}
        </select>
      </label>
      ${f('price', 'Preço', 'vazio = sem preço')}
      ${f('weight', 'Peso (kg)', '0 = item livre')}
      ${f('durability', 'Durabilidade', '10/10')}
      ${f('use.hp', '❤️ Cura HP', '2d4')}
      ${f('use.mp', '💧 MP', '1d6')}
      ${f('use.pa', '⚡ PA', '2')}
      ${f('use.addEffect', '✨ Aplica efeito', 'Regeneração')}
      ${f('use.addRounds', '⏳ Rodadas', '3')}
      ${f('use.removeEffects', '🚫 Remove efeitos', 'Envenenado')}
      ${f('desc', 'Descrição', '', 'is-wide')}
      <div class="is-wide flex justify-end gap-2">
        <button type="button" onclick="deleteShopItem('${idJs}')" class="px-2 py-1 rounded bg-red-950 border border-red-700 text-red-300 text-xs">🗑️ Tirar da loja</button>
        <button type="button" onclick="shopEditId = ''; renderShopModal();" class="px-2 py-1 rounded mmo-btn-gold text-xs font-bold">✓ Pronto</button>
      </div>
    </div>`;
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
  if (typeof mpAnnounce === 'function') mpAnnounce(msg);
}
