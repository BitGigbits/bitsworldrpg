// =========================================================================
// UTILITÁRIOS DE UI: ÍCONES COM IMAGEM, DROPDOWN PESQUISÁVEL & ENQUADRAMENTO
// =========================================================================

// -------------------------------------------------------------------------
// CAMPOS NUMÉRICOS
// 1) Rodinha do mouse: no Chrome/Edge, rolar a página com um campo numérico selecionado e
//    o mouse em cima dele muda o número (rolar para baixo = diminui). Agora a rodinha só rola
//    a página: o campo perde o foco antes, e o valor fica como estava.
// 2) Setinhas do campo: redesenhar a tela no meio do clique fazia o contador "disparar".
//    bwRenderWhenIdle adia o redesenho até soltar o botão do mouse.
// -------------------------------------------------------------------------
document.addEventListener('wheel', (e) => {
  const el = document.activeElement;
  if (el && el.tagName === 'INPUT' && el.type === 'number' && (e.target === el || el.contains(e.target))) el.blur();
}, { capture: true, passive: true });

let bwPointerIsDown = false;
let bwPendingRender = null;
document.addEventListener('pointerdown', () => { bwPointerIsDown = true; }, true);
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, () => {
  bwPointerIsDown = false;
  if (bwPendingRender) { const fn = bwPendingRender; bwPendingRender = null; setTimeout(fn, 0); }
}, true));
function bwRenderWhenIdle(fn) {
  if (bwPointerIsDown) { bwPendingRender = fn; return; }
  fn();
}

// Imagem do canvas no formato mais leve: WebP (com transparência) quando o navegador gera e fica menor;
// senão PNG (alpha) ou JPEG. Usado no que é salvo no app (retrato, token, história, livro, miniaturas do multiplayer).
function bwCompactDataUrl(canvas, { alpha = true, quality = 0.86 } = {}) {
  let webp = '';
  try { webp = canvas.toDataURL('image/webp', quality); } catch (e) { webp = ''; }
  const fallback = alpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.88);
  return webp.startsWith('data:image/webp') && webp.length < fallback.length ? webp : fallback;
}

// Caixas numéricas com botões − / + próprios (as setinhas nativas ficam escondidas).
// Cada clique dispara os mesmos eventos de digitar (input + change).
function bwNumStep(inp, dir) {
  if (!inp || inp.disabled || inp.readOnly) return;
  const before = inp.value;
  try { if (dir > 0) inp.stepUp(); else inp.stepDown(); } catch (e) { inp.value = String((Number(inp.value) || 0) + dir); }
  if (inp.value === before) return;
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}
function bwAddNumberSteppers(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('input[type=number]:not([data-bw-step])').forEach(inp => {
    inp.dataset.bwStep = '1';
    inp.classList.add('bw-no-spin');
    const wrap = document.createElement('span');
    wrap.className = 'bw-num-step' + (inp.classList.contains('w-full') ? ' is-full' : '');
    inp.parentNode.insertBefore(wrap, inp);
    const mk = (dir) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bw-num-step-btn';
      b.textContent = dir > 0 ? '+' : '−';
      b.tabIndex = -1; // pelo teclado, as setas ↑/↓ dentro da caixa continuam valendo
      b.setAttribute('aria-label', dir > 0 ? 'Aumentar' : 'Diminuir');
      b.addEventListener('click', () => bwNumStep(inp, dir));
      return b;
    };
    wrap.append(mk(-1), inp, mk(1));
  });
}

// No app todo: caixas numéricas cujo valor redesenha a tela (onchange, ou que chamam render…) ganham − / +
// sozinhas ao aparecer. As que só atualizam no lugar mantêm as setinhas nativas. Para excluir: classe "bw-no-step";
// para incluir uma que não redesenha: classe "bw-step".
function bwNumberRedraws(inp) {
  const h = `${inp.getAttribute('onchange') || ''} ${inp.getAttribute('oninput') || ''}`;
  // Código novo: data-acao-mudar faz o papel do onchange
  return !!inp.getAttribute('onchange') || inp.hasAttribute('data-acao-mudar') || inp.classList.contains('bw-step') || /render|RenderWhenIdle/.test(h);
}
function bwAutoSteppers() {
  const list = [...document.querySelectorAll('input[type=number]:not([data-bw-step]):not(.bw-no-step)')].filter(bwNumberRedraws);
  list.forEach(inp => { if (inp.parentNode) bwAddNumberSteppers({ querySelectorAll: () => [inp] }); });
}
new MutationObserver(() => bwAutoSteppers()).observe(document.documentElement, { childList: true, subtree: true });

// -------------------------------------------------------------------------
// ÍCONES: aceitam emoji OU imagem (idb://, data:image, URL)
// -------------------------------------------------------------------------
function isImageIcon(icon) {
  return typeof icon === 'string' && /^(idb:\/\/|data:image\/|https?:\/\/|blob:|\.{0,2}\/)/i.test(icon.trim());
}

// Versão somente-texto (para <option>, toasts e títulos de aba)
function iconText(icon, fallback = '📜') {
  if (!icon || isImageIcon(icon)) return fallback;
  return icon;
}

// Ícones customizados dos Elementos Mágicos (definidos pelo Mestre, salvos no livro)
function getElementIcon(el) {
  const custom = (typeof appData !== 'undefined' && appData && appData.elementIcons && appData.elementIcons[el.id]) ? appData.elementIcons[el.id].icon : '';
  return custom || el.icon;
}

function renderElementIconHTML(el, size = 18) {
  return renderIconHTML(getElementIcon(el), el.icon, size);
}

function pickElementIcon(elId) {
  if (typeof isGMMode === 'undefined' || !isGMMode) return;
  pickAndFrameIcon((icon) => {
    if (!appData.elementIcons) appData.elementIcons = {};
    appData.elementIcons[elId] = { icon };
    saveDataToLocal();
    if (typeof refreshCurrentView === 'function') refreshCurrentView();
    else if (currentView === 'SHEET') renderCharacterSheetView();
    showToast('🖼️ Ícone do elemento atualizado!', 'success');
  });
}

function clearElementIcon(elId) {
  if (typeof isGMMode === 'undefined' || !isGMMode || !appData.elementIcons) return;
  delete appData.elementIcons[elId];
  saveDataToLocal();
  if (typeof refreshCurrentView === 'function') refreshCurrentView();
  else if (currentView === 'SHEET') renderCharacterSheetView();
}

function renderIconHTML(icon, fallback = '📜', size = 20, extraCls = '') {
  if (isImageIcon(icon)) {
    const src = sanitizeImageSrc(icon);
    if (src) {
      return `<img src="${esc(src)}" alt="" class="bw-icon-img ${extraCls}" style="width:${size}px;height:${size}px" />`;
    }
    return `<span class="${extraCls}">${esc(fallback)}</span>`;
  }
  return `<span class="${extraCls}">${esc(icon || fallback)}</span>`;
}

function setHeaderIcon(icon, fallback = '📖') {
  const el = document.getElementById('current-section-icon');
  if (el) el.innerHTML = renderIconHTML(icon, fallback, 30);
}

// Atualiza a prévia de um campo de ícone (input de texto + caixa de prévia)
function refreshIconFieldPreview(inputId, previewId, fallback = '📜') {
  const input = document.getElementById(inputId);
  const prev = document.getElementById(previewId);
  if (!input || !prev) return;
  prev.innerHTML = renderIconHTML(input.value.trim(), fallback, 34);
}

// -------------------------------------------------------------------------
// ENQUADRAMENTO DE IMAGEM (escolher a área exibida)
// focus = { x: 0–100, y: 0–100, zoom: 1–4 }
// -------------------------------------------------------------------------
function normalizeImageFocus(focus) {
  const f = focus || {};
  const clamp = (v, min, max, def) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  };
  return {
    x: clamp(f.x, 0, 100, 50),
    y: clamp(f.y, 0, 100, 50),
    zoom: clamp(f.zoom, 1, 4, 1)
  };
}

function getImageFocusStyle(focus) {
  const f = normalizeImageFocus(focus);
  return `object-fit:cover;object-position:${f.x}% ${f.y}%;transform:scale(${f.zoom});transform-origin:${f.x}% ${f.y}%;`;
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Recorta fisicamente a área enquadrada (usado para ícones)
async function bakeFramedImage(src, aspect, focus, outW = 128) {
  const img = await loadImageElement(src);
  const f = normalizeImageFocus(focus);
  const w = img.naturalWidth, h = img.naturalHeight;
  const Fw = outW, Fh = Math.round(outW / aspect);
  const s0 = Math.max(Fw / w, Fh / h);
  const cw = Fw / s0, ch = Fh / s0;
  const px = (w - cw) * f.x / 100 + cw * f.x / 100;
  const py = (h - ch) * f.y / 100 + ch * f.y / 100;
  const vw = cw / f.zoom, vh = ch / f.zoom;
  const sx = px - vw * f.x / 100;
  const sy = py - vh * f.y / 100;
  const canvas = document.createElement('canvas');
  canvas.width = Fw;
  canvas.height = Fh;
  canvas.getContext('2d').drawImage(img, sx, sy, vw, vh, 0, 0, Fw, Fh);
  return canvas.toDataURL('image/png');
}

let framerState = null;

function openImageFramer({ src, aspect = 2.5, focus = null, title = 'Ajustar Área Exibida', onConfirm }) {
  const resolved = sanitizeImageSrc(src);
  if (!resolved) {
    showToast('⚠️ Escolha uma imagem primeiro.', 'warning');
    return;
  }
  framerState = { src: resolved, aspect, focus: normalizeImageFocus(focus), onConfirm, natW: 0, natH: 0, drag: null };

  let modal = document.getElementById('image-framer-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'image-framer-modal';
    modal.setAttribute('data-runtime-ui', '1');
    modal.className = 'fixed inset-0 z-50 hidden items-center justify-center p-3 bg-black/85 no-print';
    document.body.appendChild(modal);
  }

  const frameMaxW = aspect >= 1.4 ? '100%' : '340px';
  modal.innerHTML = `
    <div class="mmo-window-gold w-full max-w-2xl overflow-hidden">
      <div class="px-4 py-3 mmo-titlebar-gold flex items-center justify-between">
        <span class="font-display font-bold text-sm text-amber-300">🎯 ${esc(title)}</span>
        <button type="button" onclick="closeImageFramer()" class="w-7 h-7 rounded mmo-btn text-slate-200 text-xs cursor-pointer">✕</button>
      </div>
      <div class="p-4 space-y-3 bg-grimoire-900 text-xs">
        <p class="text-slate-300">Arraste a imagem para escolher exatamente a área que aparece. Use o zoom para aproximar.</p>
        <div class="bw-framer-wrap" style="max-width:${frameMaxW}">
          <div id="framer-frame" class="bw-framer-frame" style="aspect-ratio:${aspect}">
            <img id="framer-img" src="${esc(resolved)}" alt="" draggable="false" />
            <div class="bw-framer-grid"></div>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-[11px] text-slate-300">
          <label class="space-y-1">
            <span class="block text-amber-300">🔍 Zoom <strong id="framer-zoom-val"></strong></span>
            <input id="framer-zoom" type="range" min="1" max="4" step="0.05" class="w-full" oninput="updateImageFramer({ zoom: Number(this.value) })" />
          </label>
          <label class="space-y-1">
            <span class="block text-cyan-300">↔ Horizontal <strong id="framer-x-val"></strong></span>
            <input id="framer-x" type="range" min="0" max="100" step="0.5" class="w-full" oninput="updateImageFramer({ x: Number(this.value) })" />
          </label>
          <label class="space-y-1">
            <span class="block text-cyan-300">↕ Vertical <strong id="framer-y-val"></strong></span>
            <input id="framer-y" type="range" min="0" max="100" step="0.5" class="w-full" oninput="updateImageFramer({ y: Number(this.value) })" />
          </label>
        </div>
        <div class="flex flex-wrap justify-between gap-2 pt-2 border-t border-grimoire-border">
          <button type="button" onclick="updateImageFramer({ x: 50, y: 50, zoom: 1 })" class="px-3 py-1.5 rounded mmo-btn text-slate-200 cursor-pointer">↺ Centralizar</button>
          <div class="flex gap-2">
            <button type="button" onclick="closeImageFramer()" class="px-3.5 py-1.5 rounded mmo-btn text-slate-300 cursor-pointer">Cancelar</button>
            <button type="button" onclick="confirmImageFramer()" class="px-4 py-1.5 rounded mmo-btn-gold font-bold cursor-pointer">✔ Aplicar Enquadramento</button>
          </div>
        </div>
      </div>
    </div>
  `;
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  const img = document.getElementById('framer-img');
  const frame = document.getElementById('framer-frame');
  img.onload = () => {
    framerState.natW = img.naturalWidth;
    framerState.natH = img.naturalHeight;
  };
  if (img.complete && img.naturalWidth) {
    framerState.natW = img.naturalWidth;
    framerState.natH = img.naturalHeight;
  }

  frame.onpointerdown = (e) => {
    e.preventDefault();
    frame.setPointerCapture(e.pointerId);
    framerState.drag = { x: e.clientX, y: e.clientY, focus: { ...framerState.focus } };
  };
  frame.onpointermove = (e) => {
    const d = framerState?.drag;
    if (!d || !framerState.natW) return;
    const Fw = frame.clientWidth, Fh = frame.clientHeight;
    const s0 = Math.max(Fw / framerState.natW, Fh / framerState.natH);
    const z = d.focus.zoom;
    const denomX = s0 * z * framerState.natW - Fw;
    const denomY = s0 * z * framerState.natH - Fh;
    const patch = {};
    if (denomX > 0.5) patch.x = d.focus.x - ((e.clientX - d.x) * 100) / denomX;
    if (denomY > 0.5) patch.y = d.focus.y - ((e.clientY - d.y) * 100) / denomY;
    updateImageFramer(patch);
  };
  const endDrag = () => { if (framerState) framerState.drag = null; };
  frame.onpointerup = endDrag;
  frame.onpointercancel = endDrag;
  frame.onwheel = (e) => {
    e.preventDefault();
    updateImageFramer({ zoom: framerState.focus.zoom + (e.deltaY < 0 ? 0.1 : -0.1) });
  };

  updateImageFramer({});
}

function updateImageFramer(patch) {
  if (!framerState) return;
  framerState.focus = normalizeImageFocus({ ...framerState.focus, ...patch });
  const f = framerState.focus;
  const img = document.getElementById('framer-img');
  if (img) img.setAttribute('style', getImageFocusStyle(f));
  const setVal = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v; };
  setVal('framer-zoom', f.zoom);
  setVal('framer-x', f.x);
  setVal('framer-y', f.y);
  const zv = document.getElementById('framer-zoom-val');
  const xv = document.getElementById('framer-x-val');
  const yv = document.getElementById('framer-y-val');
  if (zv) zv.textContent = `${f.zoom.toFixed(2)}x`;
  if (xv) xv.textContent = `${Math.round(f.x)}%`;
  if (yv) yv.textContent = `${Math.round(f.y)}%`;
}

function confirmImageFramer() {
  if (!framerState) return;
  const { focus, onConfirm, src, aspect } = framerState;
  closeImageFramer();
  if (typeof onConfirm === 'function') onConfirm(focus, src, aspect);
}

function closeImageFramer() {
  const modal = document.getElementById('image-framer-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
  framerState = null;
}

// Lê um arquivo de imagem já reduzido (máx. maxSide px) como dataURL
function readImageFileAsDataUrl(file, maxSide = 1024) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const img = await loadImageElement(e.target.result);
        let w = img.naturalWidth, h = img.naturalHeight;
        const scale = Math.min(1, maxSide / Math.max(w, h));
        w = Math.round(w * scale);
        h = Math.round(h * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Fluxo completo de ícone: escolher arquivo → enquadrar (1:1) → recortar 128px → IndexedDB
function pickAndFrameIcon(onDone) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 1024);
      openImageFramer({
        src: dataUrl,
        aspect: 1,
        title: 'Enquadrar Ícone (1:1)',
        onConfirm: async (focus) => {
          const baked = await bakeFramedImage(dataUrl, 1, focus, 128);
          const ref = await saveMediaDataUrl(baked);
          onDone(ref);
        }
      });
    } catch (err) {
      showToast('❌ Não foi possível ler esta imagem.', 'error');
    }
  };
  input.click();
}

// Reenquadrar um ícone que já existe (recorta de novo a partir dele)
function reframeExistingIcon(currentIcon, onDone) {
  if (!isImageIcon(currentIcon)) {
    showToast('⚠️ Este ícone é um emoji. Envie uma imagem primeiro.', 'warning');
    return;
  }
  const src = sanitizeImageSrc(currentIcon);
  openImageFramer({
    src,
    aspect: 1,
    title: 'Reenquadrar Ícone (1:1)',
    onConfirm: async (focus) => {
      try {
        const baked = await bakeFramedImage(src, 1, focus, 128);
        onDone(await saveMediaDataUrl(baked));
      } catch (err) {
        showToast('❌ Imagens de links externos não podem ser recortadas. Envie o arquivo.', 'error');
      }
    }
  });
}

// Liga os botões padrão (Enviar / Reenquadrar / Limpar) de um campo de ícone
function iconFieldUpload(inputId, previewId, fallback = '📜') {
  pickAndFrameIcon(ref => {
    const input = document.getElementById(inputId);
    if (input) input.value = ref;
    refreshIconFieldPreview(inputId, previewId, fallback);
    showToast('🖼️ Ícone salvo!', 'success');
  });
}

function iconFieldReframe(inputId, previewId, fallback = '📜') {
  const input = document.getElementById(inputId);
  if (!input) return;
  reframeExistingIcon(input.value.trim(), ref => {
    input.value = ref;
    refreshIconFieldPreview(inputId, previewId, fallback);
  });
}

function iconFieldClear(inputId, previewId, fallback = '📜') {
  const input = document.getElementById(inputId);
  if (input) input.value = fallback;
  refreshIconFieldPreview(inputId, previewId, fallback);
}

// -------------------------------------------------------------------------
// DROPDOWN PESQUISÁVEL (substitui <datalist>, funciona em qualquer navegador)
// options: [{ value, label, group?, icon?, hint?, owned? }]
// -------------------------------------------------------------------------
const bwPickers = {};
let bwPickerActive = null; // { id, input, filtered, highlight }

function normalizeSearchText(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function renderSearchPicker(id, options, onPick, { placeholder = '🔍 Clique ou digite para buscar...', inputCls = '' } = {}) {
  bwPickers[id] = { options: options || [], onPick };
  return `
    <div class="bw-picker">
      <input type="text" id="picker-${esc(id)}" autocomplete="off" spellcheck="false"
        placeholder="${esc(placeholder)} (${(options || []).length})"
        class="sheet-input w-full text-[11px] ${inputCls}"
        onfocus="bwPickerOpen('${escJs(id)}', this)"
        onclick="bwPickerOpen('${escJs(id)}', this)"
        oninput="bwPickerFilter('${escJs(id)}', this.value)"
        onkeydown="bwPickerKey(event, '${escJs(id)}')"
        onblur="bwPickerBlur('${escJs(id)}')" />
      <span class="bw-picker-caret">▾</span>
    </div>
  `;
}

function getBwPickerPanel() {
  let panel = document.getElementById('bw-picker-panel');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'bw-picker-panel';
    panel.setAttribute('data-runtime-ui', '1');
    panel.className = 'bw-picker-panel hidden no-print';
    document.body.appendChild(panel);
  }
  return panel;
}

function bwPickerOpen(id, input) {
  if (!bwPickers[id]) return;
  if (bwPickerActive && bwPickerActive.id === id && bwPickerActive.input === input) {
    positionBwPicker();
    return;
  }
  bwPickerActive = { id, input, filtered: [], highlight: 0 };
  bwPickerFilter(id, input.value);
}

function bwPickerFilter(id, query) {
  const picker = bwPickers[id];
  if (!picker || !bwPickerActive || bwPickerActive.id !== id) return;
  const tokens = normalizeSearchText(query).split(/\s+/).filter(Boolean);
  bwPickerActive.filtered = picker.options.filter(opt => {
    if (tokens.length === 0) return true;
    const blob = normalizeSearchText(`${opt.label} ${opt.group || ''} ${opt.hint || ''}`);
    return tokens.every(t => blob.includes(t));
  });
  bwPickerActive.highlight = 0;
  renderBwPickerPanel();
}

function renderBwPickerPanel() {
  const panel = getBwPickerPanel();
  const act = bwPickerActive;
  if (!act) {
    panel.classList.add('hidden');
    return;
  }
  const list = act.filtered.slice(0, 250);
  panel.innerHTML = list.length === 0
    ? `<div class="bw-picker-empty">Nenhum resultado encontrado.</div>`
    : list.map((opt, i) => `
        <div class="bw-picker-opt ${i === act.highlight ? 'is-active' : ''}" data-idx="${i}"
          onmousedown="event.preventDefault(); bwPickerChoose(${i})"
          onmouseenter="bwPickerHighlight(${i})">
          ${opt.icon ? `<span class="bw-picker-icon">${renderIconHTML(opt.icon, '', 18)}</span>` : ''}
          <span class="bw-picker-label">${esc(opt.label)}${opt.owned ? ' <em class="bw-picker-owned">✓ na ficha</em>' : ''}</span>
          ${opt.group ? `<span class="bw-picker-group">${esc(opt.group)}</span>` : ''}
        </div>
      `).join('');
  panel.classList.remove('hidden');
  positionBwPicker();
}

function positionBwPicker() {
  const act = bwPickerActive;
  const panel = document.getElementById('bw-picker-panel');
  if (!act || !panel || !document.body.contains(act.input)) {
    closeBwPicker();
    return;
  }
  const rect = act.input.getBoundingClientRect();
  const width = Math.max(rect.width, 280);
  const left = Math.min(rect.left, window.innerWidth - width - 8);
  panel.style.left = `${Math.max(8, left)}px`;
  panel.style.width = `${width}px`;
  const spaceBelow = window.innerHeight - rect.bottom;
  if (spaceBelow < 240 && rect.top > spaceBelow) {
    panel.style.top = '';
    panel.style.bottom = `${window.innerHeight - rect.top + 2}px`;
    panel.style.maxHeight = `${Math.min(320, rect.top - 12)}px`;
  } else {
    panel.style.bottom = '';
    panel.style.top = `${rect.bottom + 2}px`;
    panel.style.maxHeight = `${Math.min(320, spaceBelow - 12)}px`;
  }
}

function bwPickerHighlight(i) {
  if (!bwPickerActive) return;
  bwPickerActive.highlight = i;
  document.querySelectorAll('#bw-picker-panel .bw-picker-opt').forEach(el => {
    el.classList.toggle('is-active', Number(el.dataset.idx) === i);
  });
}

function bwPickerChoose(i) {
  const act = bwPickerActive;
  if (!act) return;
  const opt = act.filtered[i];
  const picker = bwPickers[act.id];
  act.input.value = '';
  closeBwPicker();
  act.input.blur();
  if (opt && picker && typeof picker.onPick === 'function') picker.onPick(opt.value, opt);
}

function bwPickerKey(e, id) {
  const act = bwPickerActive;
  if (!act || act.id !== id) {
    if (e.key === 'ArrowDown') bwPickerOpen(id, e.target);
    return;
  }
  const max = Math.min(act.filtered.length, 250) - 1;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    bwPickerHighlight(Math.min(max, act.highlight + 1));
    scrollBwPickerToActive();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    bwPickerHighlight(Math.max(0, act.highlight - 1));
    scrollBwPickerToActive();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (act.filtered.length > 0) bwPickerChoose(act.highlight);
  } else if (e.key === 'Escape') {
    e.stopPropagation();
    closeBwPicker();
    e.target.blur();
  }
}

function scrollBwPickerToActive() {
  const el = document.querySelector('#bw-picker-panel .bw-picker-opt.is-active');
  if (el) el.scrollIntoView({ block: 'nearest' });
}

function bwPickerBlur(id) {
  setTimeout(() => {
    if (bwPickerActive && bwPickerActive.id === id && document.activeElement !== bwPickerActive.input) {
      closeBwPicker();
    }
  }, 120);
}

function closeBwPicker() {
  bwPickerActive = null;
  const panel = document.getElementById('bw-picker-panel');
  if (panel) panel.classList.add('hidden');
}

window.addEventListener('scroll', () => { if (bwPickerActive) positionBwPicker(); }, true);
window.addEventListener('resize', () => { if (bwPickerActive) positionBwPicker(); });
