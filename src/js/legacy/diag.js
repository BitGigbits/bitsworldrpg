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

// ---------- janela genérica de informação (desenho: js/screens/paineis.js) ----------
function openBwInfoModal(title, html) { BW.telas.paineis.info(title, BW.ui.cru(html)); }

function closeBwInfoModal() { BW.ui.janela.fechar('bw-info-modal'); }

// ---------- painel ----------
function openDiagnosticsPanel() {
  bwDiagEntries.forEach(e => { e.seen = true; });
  bwDiagSaveSoon();
  bwDiagUpdateBadge();
  openBwInfoModal('🛠️ Diagnóstico', renderDiagnosticsBody());
}

function renderDiagnosticsBody() { return String(BW.telas.paineis.diagnostico()); }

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
