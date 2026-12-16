// =========================================================================
// ACESSIBILIDADE (camada única para o app inteiro)
// As telas são redesenhadas por innerHTML; em vez de mexer em centenas de
// botões, esta camada observa o que entra na página e completa:
//   • Botões só com emoji/ícone → nome acessível (aria-label) pelo title
//   • Campos sem rótulo → aria-label pelo rótulo ao lado, placeholder ou title
//   • Elementos clicáveis que não são botão → role="button", Tab e Enter/Espaço
//   • Imagens sem alt → alt (título) ou alt="" se forem decorativas
//   • Janelas (modais) → role="dialog", aria-modal, foco entra e volta, Tab preso, Esc fecha
//   • Avisos (toasts) → lidos pelo leitor de tela (aria-live)
// E preferências: tamanho do texto, alto contraste e menos animação (Menu → ♿).
// =========================================================================
const BW_A11Y_KEY = 'bits_world_a11y_v1';
const BW_A11Y_DEFAULTS = { zoom: 100, contrast: false, motion: false, underline: false };
let bwA11yPrefs = { ...BW_A11Y_DEFAULTS };
const BW_A11Y_NATIVE = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY|DETAILS|OPTION)$/;

function loadA11yPrefs() {
  try { bwA11yPrefs = { ...BW_A11Y_DEFAULTS, ...(JSON.parse(localStorage.getItem(BW_A11Y_KEY) || '{}') || {}) }; } catch (e) { bwDiagLog('acessibilidade', 'Preferências ilegíveis; usando o padrão', e, 'aviso'); }
  applyA11yPrefs();
}

function saveA11yPrefs() {
  try { localStorage.setItem(BW_A11Y_KEY, JSON.stringify(bwA11yPrefs)); } catch (e) { bwDiagLog('acessibilidade', 'Não consegui salvar as preferências', e, 'aviso'); }
}

function applyA11yPrefs() {
  const html = document.documentElement;
  const z = Math.min(160, Math.max(90, Number(bwA11yPrefs.zoom) || 100));
  html.style.zoom = z === 100 ? '' : String(z / 100);
  html.classList.toggle('bw-high-contrast', !!bwA11yPrefs.contrast);
  html.classList.toggle('bw-reduce-motion', !!bwA11yPrefs.motion);
  html.classList.toggle('bw-underline-links', !!bwA11yPrefs.underline);
}

function setA11yPref(key, value) {
  bwA11yPrefs[key] = value;
  applyA11yPrefs();
  saveA11yPrefs();
  const body = document.getElementById('bw-info-body');
  if (body && document.getElementById('bw-a11y-panel')) body.innerHTML = renderA11yPanel();
}

function openA11yPanel() {
  openBwInfoModal('♿ Acessibilidade', renderA11yPanel());
}

function renderA11yPanel() {
  const p = bwA11yPrefs;
  const chk = (key, label, hint) => `
    <label class="flex items-start gap-2 cursor-pointer py-1.5">
      <input type="checkbox" ${p[key] ? 'checked' : ''} onchange="setA11yPref('${key}', this.checked)" />
      <span><strong>${label}</strong><br><small class="text-slate-300">${hint}</small></span>
    </label>`;
  return `
    <div id="bw-a11y-panel" class="space-y-2 text-sm">
      <fieldset class="bw-bu-group">
        <legend>🔠 Tamanho do texto e da tela</legend>
        <div class="flex flex-wrap gap-1.5" role="group" aria-label="Tamanho">
          ${[90, 100, 115, 130, 150].map(z => `<button type="button" onclick="setA11yPref('zoom', ${z})" aria-pressed="${Number(p.zoom) === z}" class="px-2.5 py-1 rounded mmo-btn text-xs font-bold cursor-pointer ${Number(p.zoom) === z ? 'text-amber-300' : 'text-slate-200'}">${z}%</button>`).join('')}
        </div>
      </fieldset>
      ${chk('contrast', '🌓 Alto contraste', 'Textos claros mais fortes, bordas visíveis e textos pequenos maiores.')}
      ${chk('motion', '🐢 Menos animação', 'Desliga transições e animações (também segue a preferência do sistema).')}
      ${chk('underline', '🔗 Sublinhar links e botões de texto', 'Facilita achar o que é clicável sem depender da cor.')}
      <p class="text-[11px] text-slate-300 pt-2 border-t border-grimoire-border">Teclado: <kbd>Tab</kbd> anda pelos controles, <kbd>Enter</kbd> ou <kbd>Espaço</kbd> ativa, <kbd>Esc</kbd> fecha janelas. O primeiro <kbd>Tab</kbd> da página oferece "Pular para o conteúdo".</p>
    </div>`;
}

// ---------- nomes acessíveis ----------
const bwVisibleText = (el) => String(el.textContent || '').replace(/\s+/g, ' ').trim();
const bwHasWords = (s) => /[A-Za-zÀ-ÿ0-9]{2,}/.test(s);

// Texto visível mais próximo ANTES do elemento, subindo até 4 níveis (o "rótulo" que a pessoa vê:
// "❤️ HP (VIDA)", "Lábia", o nome do elemento na linha da tabela...). Ignora números soltos ("15/15").
function bwContextText(el, levels = 4) {
  let node = el;
  for (let i = 0; i < levels && node.parentElement && node.parentElement !== document.body; i++) {
    const anc = node.parentElement;
    const walker = document.createTreeWalker(anc, NodeFilter.SHOW_TEXT, {
      acceptNode: (t) => (t.parentElement.closest('option, button, script, style, [aria-hidden=true]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    let last = '';
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (el.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) break;
      const txt = t.textContent.replace(/\s+/g, ' ').trim();
      if (/[A-Za-zÀ-ÿ]{2,}/.test(txt) && txt.length <= 60) last = txt;
    }
    if (last) return last.replace(/[:：]\s*$/, '').replace(/^[^\wÀ-ÿ(]+/u, '').trim();
    node = anc;
  }
  return '';
}

function bwLabelForField(el) {
  if (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) return null;
  if (el.closest('label')) return null;
  if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return null;
  const own = el.getAttribute('placeholder') || el.getAttribute('title');
  if (own) return own;
  const ctx = bwContextText(el);
  if (!ctx) return el.type === 'checkbox' ? 'Marcar' : null;
  // Dois campos com o mesmo rótulo (atual / máximo): o código do campo desempata
  const code = `${el.getAttribute('oninput') || ''} ${el.getAttribute('onchange') || ''}`;
  let extra = /Max\b|Max'/.test(code) ? ' (máximo)' : /Cur\b|Cur'/.test(code) ? ' (atual)' : '';
  if (extra && ctx.toLowerCase().includes(extra.slice(2, -1))) extra = '';
  return (ctx + extra).slice(0, 80);
}

// Botões só de símbolo: nome pela ação + o contexto da linha
const BW_A11Y_SYMBOLS = [
  [/^✕|^×|^✖/, 'Fechar'], [/^☰/, 'Abrir menu'], [/^🗑/, 'Excluir'], [/^[−-]$/, 'Diminuir'], [/^\+$/, 'Aumentar'],
  [/^✏|^✎/, 'Editar'], [/^[▲⬆↑]/, 'Mover para cima'], [/^[▼⬇↓]/, 'Mover para baixo'], [/^📋/, 'Copiar'],
  [/^🎲/, 'Rolar'], [/^⚙/, 'Configurar'], [/^🔍|^🔎/, 'Buscar'], [/^💾/, 'Salvar'], [/^📌/, 'Fixar'], [/^👁/, 'Mostrar']
];
function bwNameForSymbolButton(el) {
  const sym = bwVisibleText(el);
  const code = el.getAttribute('onclick') || '';
  let verb = /remove|delete|excluir/i.test(code) ? 'Remover' : '';
  if (!verb) { const hit = BW_A11Y_SYMBOLS.find(([re]) => re.test(sym)); verb = hit ? hit[1] : ''; }
  if (/sidebar/i.test(el.id)) verb = /close/i.test(el.id) ? 'Fechar índice' : 'Abrir índice';
  if (!verb) return '';
  const ctx = /índice/.test(verb) ? '' : bwContextText(el, 3);
  return ctx ? `${verb}: ${ctx}`.slice(0, 90) : verb;
}

function bwEnhanceNode(el) {
  if (el.nodeType !== 1 || el.dataset.a11y === '1') return;
  el.dataset.a11y = '1';
  const tag = el.tagName;
  if (tag === 'BUTTON' || el.getAttribute('role') === 'button') {
    const txt = bwVisibleText(el);
    if (!el.getAttribute('aria-label') && !bwHasWords(txt)) {
      const name = el.getAttribute('title') || (el.querySelector('img[alt]') && el.querySelector('img[alt]').alt) || bwNameForSymbolButton(el);
      if (name) el.setAttribute('aria-label', name);
    }
    if (tag === 'BUTTON' && !el.getAttribute('type')) el.setAttribute('type', 'button');
  } else if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    if (el.type !== 'hidden') { const lbl = bwLabelForField(el); if (lbl) el.setAttribute('aria-label', lbl); }
  } else if (tag === 'IMG') {
    if (!el.hasAttribute('alt')) el.setAttribute('alt', el.getAttribute('title') || '');
  }
  // Clicável que não é controle nativo (div/span/li com onclick)
  if (!BW_A11Y_NATIVE.test(tag) && el.hasAttribute('onclick') && !el.closest('button')) {
    if (!el.getAttribute('role')) el.setAttribute('role', 'button');
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    const txt = bwVisibleText(el);
    if (!el.getAttribute('aria-label') && !bwHasWords(txt) && el.getAttribute('title')) el.setAttribute('aria-label', el.getAttribute('title'));
  }
}

function bwEnhanceTree(root) {
  if (!root || root.nodeType !== 1) return;
  bwEnhanceNode(root);
  root.querySelectorAll('button, [role=button], input, select, textarea, img, [onclick]').forEach(bwEnhanceNode);
  root.querySelectorAll('.fixed.inset-0').forEach(bwMarkDialog);
  if (root.matches && root.matches('.fixed.inset-0')) bwMarkDialog(root);
}

// ---------- janelas ----------
const bwIsModal = (el) => el && el.nodeType === 1 && el.classList.contains('fixed') && el.classList.contains('inset-0') && /modal|dialog/i.test(`${el.id} ${el.className}`) && !/backdrop/i.test(el.id);
const bwIsShown = (el) => el && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';

function bwMarkDialog(el) {
  if (!bwIsModal(el) || el.dataset.a11yDialog === '1') return;
  el.dataset.a11yDialog = '1';
  const box = el.querySelector('[role=dialog]') || el;
  if (!box.getAttribute('role')) box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  if (!box.getAttribute('aria-labelledby') && !box.getAttribute('aria-label')) {
    const h = el.querySelector('h1, h2, h3, h4, [id$="-title"], .mmo-titlebar span, .mmo-titlebar-gold span');
    if (h) { if (!h.id) h.id = `bw-dlg-title-${Math.random().toString(36).slice(2, 8)}`; box.setAttribute('aria-labelledby', h.id); }
  }
}

const bwModalStack = [];
function bwTopModal() {
  const shown = [...document.querySelectorAll('.fixed.inset-0')].filter(m => bwIsModal(m) && bwIsShown(m));
  return shown.length ? shown.sort((a, b) => (Number(getComputedStyle(b).zIndex) || 0) - (Number(getComputedStyle(a).zIndex) || 0))[0] : null;
}
const BW_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), summary';
const bwFocusables = (root) => [...root.querySelectorAll(BW_FOCUSABLE)].filter(e => e.offsetParent !== null || e === document.activeElement);

// Quando uma janela aparece/some: leva o foco para dentro e devolve depois
function bwWatchModalVisibility(el) {
  if (!bwIsModal(el)) return;
  const shown = bwIsShown(el);
  const idx = bwModalStack.findIndex(x => x.el === el);
  if (shown && idx === -1) {
    bwModalStack.push({ el, back: document.activeElement });
    setTimeout(() => {
      if (el.contains(document.activeElement)) return;
      const f = bwFocusables(el).find(x => !/fechar|close|✕/i.test(x.getAttribute('aria-label') || x.textContent || '')) || bwFocusables(el)[0];
      if (f) f.focus({ preventScroll: true });
    }, 30);
  } else if (!shown && idx !== -1) {
    const { back } = bwModalStack.splice(idx, 1)[0];
    if (back && document.contains(back) && typeof back.focus === 'function') back.focus({ preventScroll: true });
  }
}

document.addEventListener('keydown', (e) => {
  // Enter/Espaço em elementos clicáveis que não são botão de verdade
  const t = e.target;
  if ((e.key === 'Enter' || e.key === ' ') && t && t.getAttribute && t.getAttribute('role') === 'button' && !BW_A11Y_NATIVE.test(t.tagName)) {
    e.preventDefault();
    t.click();
    return;
  }
  // Tab preso na janela aberta do topo
  if (e.key === 'Tab') {
    const top = bwTopModal();
    if (!top) return;
    const list = bwFocusables(top);
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (!top.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  // Esc fecha a janela genérica (as outras já fecham pelo app.js)
  if (e.key === 'Escape') {
    const info = document.getElementById('bw-info-modal');
    if (info && bwIsShown(info)) closeBwInfoModal();
  }
}, true);

// ---------- observador ----------
let bwA11yQueue = new Set();
let bwA11yScheduled = false;
function bwA11yFlush() {
  bwA11yScheduled = false;
  const nodes = [...bwA11yQueue];
  bwA11yQueue = new Set();
  nodes.forEach(n => { if (document.contains(n)) bwEnhanceTree(n); });
}
new MutationObserver((muts) => {
  for (const m of muts) {
    if (m.type === 'childList') m.addedNodes.forEach(n => { if (n.nodeType === 1) bwA11yQueue.add(n); });
    else if (m.type === 'attributes' && m.attributeName === 'class') bwWatchModalVisibility(m.target);
  }
  if (bwA11yQueue.size && !bwA11yScheduled) { bwA11yScheduled = true; requestAnimationFrame(bwA11yFlush); }
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

window.addEventListener('DOMContentLoaded', () => {
  loadA11yPrefs();
  const toasts = document.getElementById('toast-container');
  if (toasts) { toasts.setAttribute('role', 'status'); toasts.setAttribute('aria-live', 'polite'); }
  bwEnhanceTree(document.body);
});
