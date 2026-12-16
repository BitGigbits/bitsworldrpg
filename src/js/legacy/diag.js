// =========================================================================
// DIAGNÓSTICO: registra falhas que antes eram engolidas em silêncio.
// Carregado PRIMEIRO no pacote, para pegar erros desde o início.
// • bwDiagLog(área, mensagem, erro?, nível?) — nível: 'erro' | 'aviso' | 'info'
// • Erros não tratados (window.onerror / promessas) entram sozinhos.
// • Painel: Menu → 🛠️ Diagnóstico (copiar relatório / limpar).
// Guarda as últimas 150 ocorrências no navegador; repetidas viram contador.
// =========================================================================
const BW_DIAG_KEY = 'bits_world_diag_v1';
const BW_DIAG_MAX = 150;
let bwDiagEntries = [];
let bwDiagSaveTimer = null;

(function loadBwDiag() {
  try { bwDiagEntries = JSON.parse(localStorage.getItem(BW_DIAG_KEY) || '[]') || []; } catch (e) { bwDiagEntries = []; }
  if (!Array.isArray(bwDiagEntries)) bwDiagEntries = [];
})();

function bwDiagSaveSoon() {
  clearTimeout(bwDiagSaveTimer);
  bwDiagSaveTimer = setTimeout(() => {
    try { localStorage.setItem(BW_DIAG_KEY, JSON.stringify(bwDiagEntries.slice(0, BW_DIAG_MAX))); } catch (e) { /* armazenamento cheio: o diagnóstico fica só na memória */ }
  }, 400);
}

function bwDiagLog(area, msg, err, level = 'erro') {
  const detail = err ? String(err && err.stack ? err.stack : (err.message || err)).slice(0, 1200) : '';
  const text = String(msg || (err && err.message) || 'Falha sem mensagem');
  const key = `${level}|${area}|${text}`;
  const now = new Date().toISOString();
  const ex = bwDiagEntries.find(e => e.key === key);
  if (ex) { ex.count = (ex.count || 1) + 1; ex.last = now; if (detail) ex.detail = detail; }
  else bwDiagEntries.unshift({ key, area: String(area || 'app'), msg: text, detail, level, first: now, last: now, count: 1, seen: false });
  bwDiagEntries.sort((a, b) => String(b.last).localeCompare(String(a.last)));
  if (bwDiagEntries.length > BW_DIAG_MAX) bwDiagEntries.length = BW_DIAG_MAX;
  bwDiagSaveSoon();
  if (typeof bwDiagUpdateBadge === 'function') bwDiagUpdateBadge();
}

function bwDiagUnseenErrors() {
  return bwDiagEntries.filter(e => !e.seen && e.level === 'erro').length;
}

window.addEventListener('error', (ev) => {
  if (ev && ev.target && ev.target !== window && (ev.target.tagName === 'IMG' || ev.target.tagName === 'LINK')) return; // imagem quebrada: não é erro do app
  bwDiagLog('erro não tratado', ev.message || 'Erro de script', ev.error || `${ev.filename || ''}:${ev.lineno || ''}:${ev.colno || ''}`);
});
window.addEventListener('unhandledrejection', (ev) => {
  bwDiagLog('promessa não tratada', ev.reason && ev.reason.message ? ev.reason.message : String(ev.reason), ev.reason);
});

// ---------- janela genérica de informação (acessível: role=dialog, foco, Esc) ----------
let bwInfoReturnFocus = null;
function openBwInfoModal(title, html) {
  let modal = document.getElementById('bw-info-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'bw-info-modal';
    modal.className = 'fixed inset-0 hidden items-center justify-center p-3 bg-black/70';
    modal.style.zIndex = '90';
    modal.innerHTML = `
      <div class="bw-info-box mmo-window w-full max-w-3xl max-h-[88vh] flex flex-col" role="dialog" aria-modal="true" aria-labelledby="bw-info-title">
        <div class="px-3.5 py-2.5 mmo-titlebar flex items-center justify-between gap-2">
          <h2 id="bw-info-title" class="font-display font-bold text-sm text-amber-300"></h2>
          <button type="button" onclick="closeBwInfoModal()" class="px-2 py-0.5 rounded mmo-btn text-slate-200 cursor-pointer" aria-label="Fechar janela">✕</button>
        </div>
        <div id="bw-info-body" class="p-3.5 overflow-y-auto text-sm"></div>
      </div>`;
    modal.addEventListener('click', (e) => { if (e.target === modal) closeBwInfoModal(); });
    document.body.appendChild(modal);
  }
  bwInfoReturnFocus = document.activeElement;
  modal.querySelector('#bw-info-title').textContent = title;
  modal.querySelector('#bw-info-body').innerHTML = html;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  const first = modal.querySelector('button, [href], input, select, textarea');
  if (first) first.focus();
}

function closeBwInfoModal() {
  const modal = document.getElementById('bw-info-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  if (bwInfoReturnFocus && typeof bwInfoReturnFocus.focus === 'function') bwInfoReturnFocus.focus();
}

// ---------- painel ----------
function openDiagnosticsPanel() {
  bwDiagEntries.forEach(e => { e.seen = true; });
  bwDiagSaveSoon();
  bwDiagUpdateBadge();
  openBwInfoModal('🛠️ Diagnóstico', renderDiagnosticsBody());
}

function renderDiagnosticsBody() {
  const lvl = { erro: '❌', aviso: '⚠️', info: 'ℹ️' };
  const fmt = (iso) => { try { return new Date(iso).toLocaleString('pt-BR'); } catch (e) { return iso; } };
  return `
    <p class="text-xs text-slate-300 mb-2">Falhas que o app encontrou e contornou sozinho. Se algo estranho acontecer, use <strong>📋 Copiar relatório</strong> e mande para quem cuida do app.</p>
    <div class="flex flex-wrap gap-2 mb-3">
      <button type="button" onclick="copyDiagnosticsReport()" class="px-2.5 py-1 rounded mmo-btn text-cyan-200 text-xs font-bold cursor-pointer">📋 Copiar relatório</button>
      <button type="button" onclick="clearDiagnostics()" class="px-2.5 py-1 rounded mmo-btn text-rose-200 text-xs font-bold cursor-pointer">🗑️ Limpar</button>
    </div>
    ${bwDiagEntries.length ? `<ul class="bw-diag-list">${bwDiagEntries.map(e => `
      <li class="is-${e.level}">
        <div><span aria-hidden="true">${lvl[e.level] || '•'}</span> <strong>${esc(e.area)}</strong>: ${esc(e.msg)}${e.count > 1 ? ` <em>(${e.count}×)</em>` : ''}</div>
        <small>${esc(fmt(e.last))}</small>
        ${e.detail ? `<details><summary>Detalhes técnicos</summary><pre>${esc(e.detail)}</pre></details>` : ''}
      </li>`).join('')}</ul>` : '<p class="bw-wiz-ok">✅ Nenhuma falha registrada.</p>'}`;
}

function diagnosticsReportText() {
  const head = `Bit's World RPG — diagnóstico (${new Date().toLocaleString('pt-BR')})\nNavegador: ${navigator.userAgent}\n`;
  return head + bwDiagEntries.map(e => `\n[${e.level}] ${e.area}: ${e.msg} (${e.count}×, última ${e.last})${e.detail ? `\n${e.detail}` : ''}`).join('\n');
}

function copyDiagnosticsReport() {
  const txt = diagnosticsReportText();
  const done = () => showToast('📋 Relatório copiado.', 'success');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(done).catch((e) => { bwDiagLog('diagnóstico', 'Não consegui copiar o relatório', e, 'aviso'); showToast('⚠️ Não consegui copiar; selecione o texto nos detalhes.', 'warning'); });
  } else {
    bwDiagLog('diagnóstico', 'Área de transferência indisponível', null, 'aviso');
    showToast('⚠️ Área de transferência indisponível neste navegador.', 'warning');
  }
}

function clearDiagnostics() {
  bwDiagEntries = [];
  bwDiagSaveSoon();
  bwDiagUpdateBadge();
  const body = document.getElementById('bw-info-body');
  if (body) body.innerHTML = renderDiagnosticsBody();
}

// Selo com o número de erros novos (no botão do menu, se existir na tela)
function bwDiagUpdateBadge() {
  const n = bwDiagUnseenErrors();
  document.querySelectorAll('[data-diag-badge]').forEach(el => {
    el.textContent = n ? String(n) : '';
    el.classList.toggle('hidden', !n);
  });
}
