// =========================================================================
// ATUALIZAÇÃO DO LIVRO
// O livro salvo no navegador substitui o livro padrão que vem dentro do .html.
// Para que as correções do padrão cheguem a quem já tem um livro salvo, cada
// livro salvo guarda a "impressão digital" (appData.bookBase) do padrão de
// onde veio, item a item. Ao abrir um .html novo, comparamos:
//   • padrão mudou e você NÃO mexeu no item  → "Atualizado" (marcado)
//   • padrão mudou e você TAMBÉM mexeu      → "Conflito" (desmarcado; você decide)
//   • item novo no padrão                    → "Novo" (marcado)
//   • item tirado do padrão, sem edição sua  → "Removido" (marcado)
//   • livro antigo, sem impressão digital    → "Diferente" (desmarcado)
// Itens que você editou e o padrão não mudou nunca aparecem.
// =========================================================================

// Texto estável (chaves em ordem; vazios ignorados) para comparar itens editados em lugares diferentes
function bwStableString(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Array.isArray(v)) {
    const parts = v.map(bwStableString);
    return parts.every(p => p === '') ? '' : `[${parts.join(',')}]`;
  }
  if (typeof v === 'object') {
    const keys = Object.keys(v).sort();
    const parts = keys.map(k => [k, bwStableString(v[k])]).filter(([, s]) => s !== '');
    return parts.length ? `{${parts.map(([k, s]) => `${JSON.stringify(k)}:${s}`).join(',')}}` : '';
  }
  if (typeof v === 'string') return JSON.stringify(v.trim());
  return JSON.stringify(v);
}

// cyrb53: hash rápido de texto (não é criptografia; só para "mudou ou não")
function bwHashString(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const bookItemKey = (secId, itemId) => `${secId}/${itemId}`;
const bookItemHash = (item) => bwHashString(bwStableString(item));

function computeBookBase(def) {
  const items = {};
  (def?.sections || []).forEach(sec => (sec.items || []).forEach(it => { items[bookItemKey(sec.id, it.id)] = bookItemHash(it); }));
  return { revision: Number(def?.bookRevision) || 0, items, fingerprint: bwHashString(Object.keys(items).sort().map(k => `${k}=${items[k]}`).join('|')) };
}

const BOOK_FIELD_LABELS = {
  title: 'Título', category: 'Categoria', icon: 'Ícone', badge: 'Selo', subtitle: 'Subtítulo', image: 'Imagem', imageFocus: 'Enquadramento',
  summary: 'Resumo', lore: 'Lore', stats: 'Regras', skillChoiceNote: 'Regra de escolha', attributesTable: 'Tabela de atributos',
  skills: 'Habilidades', subraces: 'Sub-raças', mechanicalData: 'Mecânica', structuredEntries: 'Entradas', customTable: 'Tabela'
};

function bookChangedFields(a, b) {
  const keys = [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter(k => k !== 'id');
  return keys.filter(k => bwStableString(a?.[k]) !== bwStableString(b?.[k])).map(k => BOOK_FIELD_LABELS[k] || k);
}

function diffBookWithDefault(user, def) {
  const base = user?.bookBase && user.bookBase.items ? user.bookBase : null;
  const changes = [];
  const userIdx = new Map();
  (user?.sections || []).forEach(sec => (sec.items || []).forEach(it => userIdx.set(bookItemKey(sec.id, it.id), { sec, it })));
  const defKeys = new Set();
  (def?.sections || []).forEach(dsec => (dsec.items || []).forEach(dit => {
    const key = bookItemKey(dsec.id, dit.id);
    defKeys.add(key);
    const u = userIdx.get(key);
    const hD = bookItemHash(dit);
    const hU = u ? bookItemHash(u.it) : null;
    if (hU === hD) return;
    const hB = base ? base.items[key] : undefined;
    const common = { key, secId: dsec.id, itemId: dit.id, title: dit.title || dit.id, restricted: !!dsec.restricted, defItem: dit, userItem: u?.it || null };
    if (!base) {
      changes.push({ ...common, type: u ? 'differs' : 'new', checked: !u, fields: u ? bookChangedFields(u.it, dit) : [] });
      return;
    }
    if (hD === hB) return; // o padrão não mudou: a diferença é edição sua
    if (!u) { if (hB === undefined) changes.push({ ...common, type: 'new', checked: true, fields: [] }); return; } // apagado por você: respeita
    if (hU === hB) changes.push({ ...common, type: 'update', checked: true, fields: bookChangedFields(u.it, dit) });
    else changes.push({ ...common, type: 'conflict', checked: false, fields: bookChangedFields(u.it, dit) });
  }));
  if (base) {
    Object.keys(base.items).forEach(key => {
      if (defKeys.has(key)) return;
      const u = userIdx.get(key);
      if (u && bookItemHash(u.it) === base.items[key]) {
        changes.push({ key, secId: u.sec.id, itemId: u.it.id, title: u.it.title || u.it.id, restricted: !!u.sec.restricted, defItem: null, userItem: u.it, type: 'removed', checked: true, fields: [] });
      }
    });
  }
  return changes;
}

// ---------- estado da tela ----------
let bookUpdateState = null;
let bookUpdateDefCache = null;

function getBookUpdateDefault() {
  if (!bookUpdateDefCache) bookUpdateDefCache = getEmbeddedBookData();
  return bookUpdateDefCache;
}

function bookUpdatePendingCount() {
  try {
    const def = getBookUpdateDefault();
    return def ? diffBookWithDefault(appData, def).length : 0;
  } catch (e) { bwDiagLog('livro', 'Falha ao comparar com o livro padrão', e); return 0; }
}

// Chamado ao abrir o app: abre a janela sozinho só se houver novidade ainda não adiada
function checkBookUpdateOnStartup() {
  const def = getBookUpdateDefault();
  if (!def || !appData) return;
  const changes = diffBookWithDefault(appData, def);
  if (!changes.length) return;
  const fp = computeBookBase(def).fingerprint;
  if (appData.bookUpdateSnooze === fp) return;
  openBookUpdateModal(changes);
}

function openBookUpdateModal(changes) {
  const def = getBookUpdateDefault();
  if (!def) { showToast('⚠️ Não consegui ler o livro padrão deste arquivo.', 'warning'); return; }
  bookUpdateState = { changes: changes || diffBookWithDefault(appData, def) };
  openBwInfoModal('📚 Atualização do Livro', renderBookUpdateBody());
}

function renderBookUpdateBody() {
  const st = bookUpdateState;
  const def = getBookUpdateDefault();
  const TYPE = {
    new: ['🆕 Novo no livro padrão', 'is-new'],
    update: ['🔄 Atualizado no padrão (você não tinha mexido)', 'is-update'],
    removed: ['🗑️ Tirado do livro padrão (você não tinha mexido)', 'is-removed'],
    conflict: ['⚠️ Conflito: o padrão mudou e você também editou', 'is-conflict'],
    differs: ['❔ Diferente do livro padrão', 'is-differs']
  };
  const revUser = Number(appData.bookRevision) || 0;
  const revDef = Number(def?.bookRevision) || 0;
  if (!st.changes.length) {
    return `<p class="bw-wiz-ok">✅ Seu livro está em dia com o livro padrão deste arquivo (revisão ${revDef}).</p>`;
  }
  const groups = Object.keys(TYPE).map(t => ({ t, list: st.changes.map((c, i) => ({ c, i })).filter(x => x.c.type === t) })).filter(g => g.list.length);
  const titleOf = (c) => (c.restricted && !isGMMode) ? '🔒 Item de capítulo do Mestre' : c.title;
  const secTitle = (id) => (appData.sections.find(s => s.id === id) || def.sections.find(s => s.id === id) || {}).title || id;
  return `
    <p class="text-xs text-slate-300">Este arquivo traz o livro padrão <strong>revisão ${revDef}</strong>${revUser ? ` (seu livro veio da revisão ${revUser})` : ''}. Marque o que quer trazer para o seu livro. O que você escreveu e o padrão não mudou fica como está.</p>
    ${!appData.bookBase ? '<p class="text-[11px] text-amber-300 mt-1">Primeira comparação: não dá para saber o que foi editado por você. Os itens diferentes vêm desmarcados; confira os campos antes de marcar.</p>' : ''}
    <div class="flex flex-wrap gap-2 my-2.5">
      <button type="button" onclick="bookUpdateSelectAll(true)" class="px-2.5 py-1 rounded mmo-btn text-slate-200 text-xs cursor-pointer">☑️ Marcar todos</button>
      <button type="button" onclick="bookUpdateSelectAll(false)" class="px-2.5 py-1 rounded mmo-btn text-slate-200 text-xs cursor-pointer">⬜ Desmarcar todos</button>
    </div>
    ${groups.map(g => `
      <fieldset class="bw-bu-group ${TYPE[g.t][1]}">
        <legend>${TYPE[g.t][0]} (${g.list.length})</legend>
        ${g.list.map(({ c, i }) => `
          <div class="bw-bu-item">
            <label class="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" ${c.checked ? 'checked' : ''} onchange="bookUpdateState.changes[${i}].checked = this.checked" />
              <span><strong>${esc(titleOf(c))}</strong> <small class="text-slate-400">— ${esc(secTitle(c.secId))}</small>
                ${c.fields.length ? `<br><small class="text-cyan-300">Muda: ${esc(c.fields.join(', '))}</small>` : ''}</span>
            </label>
            ${(c.type === 'conflict' || c.type === 'differs') && !(c.restricted && !isGMMode) ? `
              <details><summary>Ver as duas versões</summary>${renderBookUpdateCompare(c)}</details>` : ''}
          </div>`).join('')}
      </fieldset>`).join('')}
    <div class="flex flex-wrap gap-2 mt-3 pt-3 border-t border-grimoire-border">
      <button type="button" onclick="applyBookUpdate()" class="px-3 py-1.5 rounded mmo-btn text-emerald-300 text-xs font-bold cursor-pointer">✅ Aplicar marcados</button>
      <button type="button" onclick="snoozeBookUpdate()" class="px-3 py-1.5 rounded mmo-btn text-slate-200 text-xs cursor-pointer" title="Não abre sozinho de novo até o livro padrão mudar; continua no Menu">⏭️ Agora não</button>
      <button type="button" onclick="ignoreBookUpdate()" class="px-3 py-1.5 rounded mmo-btn text-rose-200 text-xs cursor-pointer" title="Fica com o seu livro e não pergunta mais sobre estas mudanças">🚫 Ignorar estas mudanças</button>
    </div>`;
}

// Lado a lado: só os textos que mudaram
function renderBookUpdateCompare(c) {
  const keys = ['title', 'summary', 'subtitle', 'badge', 'stats', 'lore', 'skillChoiceNote'];
  const rows = keys.filter(k => bwStableString(c.userItem?.[k]) !== bwStableString(c.defItem?.[k])).map(k => `
    <div class="bw-bu-cmp">
      <div><b>${esc(BOOK_FIELD_LABELS[k] || k)} — seu livro</b><pre>${esc(String(c.userItem?.[k] || '—'))}</pre></div>
      <div><b>${esc(BOOK_FIELD_LABELS[k] || k)} — padrão</b><pre>${esc(String(c.defItem?.[k] || '—'))}</pre></div>
    </div>`);
  const other = c.fields.filter(f => !keys.map(k => BOOK_FIELD_LABELS[k]).includes(f));
  return `${rows.join('')}${other.length ? `<p class="text-[11px] text-slate-400">Também muda: ${esc(other.join(', '))} (não mostrado aqui).</p>` : ''}`;
}

function bookUpdateSelectAll(on) {
  if (!bookUpdateState) return;
  bookUpdateState.changes.forEach(c => { c.checked = on; });
  document.getElementById('bw-info-body').innerHTML = renderBookUpdateBody();
}

function applyBookUpdate() {
  const def = getBookUpdateDefault();
  if (!bookUpdateState || !def) return;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let n = 0;
  bookUpdateState.changes.filter(c => c.checked).forEach(c => {
    let sec = appData.sections.find(s => s.id === c.secId);
    if (c.type === 'removed') {
      if (sec) { sec.items = sec.items.filter(i => i.id !== c.itemId); n++; }
      return;
    }
    if (!sec) {
      const dsec = def.sections.find(s => s.id === c.secId);
      sec = { ...clone({ ...dsec, items: [] }) };
      const pos = def.sections.indexOf(dsec);
      appData.sections.splice(Math.min(pos, appData.sections.length), 0, sec);
    }
    const idx = sec.items.findIndex(i => i.id === c.itemId);
    if (idx !== -1) sec.items[idx] = clone(c.defItem);
    else {
      // Novo: entra logo depois do item que vem antes dele no padrão
      const dsec = def.sections.find(s => s.id === c.secId);
      const dIdx = dsec.items.findIndex(i => i.id === c.itemId);
      const prevId = dIdx > 0 ? dsec.items[dIdx - 1].id : null;
      const at = prevId ? sec.items.findIndex(i => i.id === prevId) : -1;
      sec.items.splice(at + 1, 0, clone(c.defItem));
    }
    n++;
  });
  markBookAsCurrent(def);
  saveDataToLocal();
  closeBwInfoModal();
  renderSidebar();
  refreshCurrentView();
  showToast(n ? `📚 ${n} ${n === 1 ? 'item atualizado' : 'itens atualizados'} no seu livro.` : '📚 Nada aplicado; não pergunto mais sobre estas mudanças.', 'success');
}

// Registra que o livro está em dia com este padrão (as diferenças restantes são escolha sua)
function markBookAsCurrent(def) {
  const b = computeBookBase(def);
  appData.bookBase = { revision: b.revision, items: b.items };
  appData.bookRevision = b.revision;
  delete appData.bookUpdateSnooze;
}

function snoozeBookUpdate() {
  const def = getBookUpdateDefault();
  if (def) appData.bookUpdateSnooze = computeBookBase(def).fingerprint;
  saveDataToLocal();
  closeBwInfoModal();
  showToast('⏭️ Ok. A atualização continua no Menu → 📚 Atualização do Livro.', 'info');
}

function ignoreBookUpdate() {
  if (bookUpdateState) bookUpdateState.changes.forEach(c => { c.checked = false; });
  applyBookUpdate();
}
