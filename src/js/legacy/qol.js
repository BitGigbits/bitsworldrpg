// =========================================================================
// QUALIDADE DE VIDA (v5.4)
//  1) Desfazer / Refazer na ficha (Ctrl+Z / Ctrl+Y) — guarda até 40 passos
//  2) Backup completo (todas as fichas + livro + simulador) com lembrete
//  3) Impressão bonita da ficha (layout próprio em A4, com token e cristais)
//  4) Modo Mesa: ficha enxuta para celular durante o jogo
// =========================================================================

// ------------------------------------------------------------------ 1) UNDO
const UNDO_MAX = 40;
const undoState = { sheetId: '', last: null, stack: [], redo: [], timer: null, applying: false };

function undoInit() {
  undoState.sheetId = sheetsStore.activeId;
  undoState.last = JSON.stringify(playerSheet);
  undoState.stack = [];
  undoState.redo = [];
}

// Chamado a cada salvamento da ficha: junta edições seguidas (700 ms) em um passo só
function undoTrackSheet() {
  if (undoState.applying) return;
  if (undoState.sheetId !== sheetsStore.activeId || undoState.last === null) { undoInit(); return; }
  clearTimeout(undoState.timer);
  undoState.timer = setTimeout(undoCommit, 700);
}

function undoCommit() {
  clearTimeout(undoState.timer);
  undoState.timer = null;
  if (undoState.sheetId !== sheetsStore.activeId) { undoInit(); return; }
  const json = JSON.stringify(playerSheet);
  if (json === undoState.last) return;
  undoState.stack.push(undoState.last);
  if (undoState.stack.length > UNDO_MAX) undoState.stack.shift();
  undoState.redo = [];
  undoState.last = json;
  refreshUndoButtons();
}

function undoApply(json, label) {
  undoState.applying = true;
  try {
    playerSheet = ensureSheetStructure(JSON.parse(json));
    persistSheetsStore();
  } finally {
    undoState.applying = false;
  }
  undoState.last = json;
  if (typeof refreshCurrentView === 'function') refreshCurrentView();
  refreshUndoButtons();
  showToast(label, 'info');
}

function undoSheet() {
  if (undoState.timer) undoCommit();
  if (!undoState.stack.length) { showToast('↶ Nada para desfazer nesta ficha.', 'info'); return; }
  undoState.redo.push(undoState.last);
  undoApply(undoState.stack.pop(), `↶ Desfeito (${undoState.stack.length} passo(s) restantes)`);
}

function redoSheet() {
  if (undoState.timer) undoCommit();
  if (!undoState.redo.length) { showToast('↷ Nada para refazer.', 'info'); return; }
  undoState.stack.push(undoState.last);
  undoApply(undoState.redo.pop(), '↷ Refeito');
}

function refreshUndoButtons() {
  document.querySelectorAll('[data-undo-btn]').forEach(b => {
    const isRedo = b.dataset.undoBtn === 'redo';
    const n = isRedo ? undoState.redo.length : undoState.stack.length;
    b.disabled = n === 0;
    const c = b.querySelector('em');
    if (c) c.textContent = n ? String(n) : '';
  });
}

function renderUndoButtonsHTML() {
  return `
    <button type="button" data-undo-btn="undo" onclick="undoSheet()" ${undoState.stack.length ? '' : 'disabled'} class="bw-undo-btn" title="Desfazer a última alteração da ficha (Ctrl+Z)">↶ Desfazer <em>${undoState.stack.length || ''}</em></button>
    <button type="button" data-undo-btn="redo" onclick="redoSheet()" ${undoState.redo.length ? '' : 'disabled'} class="bw-undo-btn" title="Refazer (Ctrl+Y)">↷ <em>${undoState.redo.length || ''}</em></button>`;
}

document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k !== 'z' && k !== 'y') return;
  const el = document.activeElement;
  // Caixas de texto têm o próprio desfazer do navegador
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
  if (!['SHEET', 'SIMULATOR', 'TABLE', 'TRAINING', 'MENU', 'MULTIPLAYER'].includes(currentView)) return;
  if (typeof mpSheetOverride !== 'undefined' && mpSheetOverride) return; // Mestre controlando NPC: sem desfazer
  if (document.querySelector('.fixed.inset-0.flex:not(.hidden)')) return; // algum modal aberto
  e.preventDefault();
  if (k === 'y' || (k === 'z' && e.shiftKey)) redoSheet();
  else undoSheet();
});

// ------------------------------------------------------------------ 2) BACKUP
const BACKUP_META_KEY = 'bits_world_backup_meta_v1';

function getBackupMeta() {
  try {
    const m = JSON.parse(localStorage.getItem(BACKUP_META_KEY) || '{}');
    return { lastBackupAt: Number(m.lastBackupAt) || 0, intervalDays: m.intervalDays === 0 ? 0 : (Number(m.intervalDays) || 7), snoozeUntil: Number(m.snoozeUntil) || 0 };
  } catch (e) {
    return { lastBackupAt: 0, intervalDays: 7, snoozeUntil: 0 };
  }
}

function setBackupMeta(patch) {
  const m = { ...getBackupMeta(), ...patch };
  try { localStorage.setItem(BACKUP_META_KEY, JSON.stringify(m)); } catch (e) { bwDiagLog('backup', 'Não consegui salvar o lembrete de backup', e, 'aviso'); }
  return m;
}

function lastSheetChangeAt() {
  return Math.max(0, ...sheetsStore.sheets.map(s => Number(s.updatedAt) || 0));
}

function backupStatus() {
  const m = getBackupMeta();
  const days = m.lastBackupAt ? Math.floor((Date.now() - m.lastBackupAt) / 86400000) : null;
  const changed = lastSheetChangeAt() > m.lastBackupAt;
  const due = m.intervalDays > 0 && changed && (days === null || days >= m.intervalDays);
  return { ...m, days, changed, due };
}

function buildFullBackupObject() {
  return {
    type: 'bitsworld-full-backup',
    appVersion: '5.4',
    createdAt: new Date().toISOString(),
    sheetsStore: inlineMediaRefsForExport(sheetsStore),
    book: inlineMediaRefsForExport(appData),
    simState: JSON.parse(JSON.stringify(simState || {}))
  };
}

function downloadJSONFile(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function downloadFullBackup(silentToast = false) {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  downloadJSONFile(buildFullBackupObject(), `BitsWorld_Backup_Completo_${stamp}.json`);
  setBackupMeta({ lastBackupAt: Date.now(), snoozeUntil: 0 });
  hideBackupReminder();
  if (!silentToast) showToast(`💾 Backup completo baixado: ${sheetsStore.sheets.length} ficha(s) + livro + simulador.`, 'success');
  if (currentView === 'MENU' && typeof renderMenuView === 'function') renderMenuView();
}

function importFullBackup(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    let data;
    try { data = JSON.parse(e.target.result); } catch (err) { showToast('❌ Arquivo inválido.', 'error'); return; }
    if (!data || data.type !== 'bitsworld-full-backup' || !data.sheetsStore || !Array.isArray(data.sheetsStore.sheets)) {
      showToast('❌ Este arquivo não é um Backup Completo do Bit\'s World. Para uma ficha só, use "Importar (.json)" na ficha.', 'error');
      return;
    }
    const when = data.createdAt ? new Date(data.createdAt).toLocaleString('pt-BR') : 'data desconhecida';
    showConfirmModal({
      title: '♻️ Restaurar Backup Completo',
      message: `Restaurar o backup de ${when} (${data.sheetsStore.sheets.length} ficha(s)${data.book ? ' + livro' : ''})? As fichas e o livro atuais serão substituídos. Antes disso, um backup do estado atual será baixado automaticamente.`,
      confirmText: 'Restaurar',
      onConfirm: async () => {
        downloadFullBackup(true);
        try {
          const sheets = data.sheetsStore.sheets.map(s => ({ id: s.id || `sheet_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, updatedAt: s.updatedAt || Date.now(), data: ensureSheetStructure(s.data || s) }));
          for (const s of sheets) await migrateObjectImagesToIDB(s.data);
          sheetsStore = { activeId: sheets.some(s => s.id === data.sheetsStore.activeId) ? data.sheetsStore.activeId : sheets[0].id, sheets };
          playerSheet = sheetsStore.sheets.find(s => s.id === sheetsStore.activeId).data;
          sheetsDeletedIds.clear();
          persistSheetsStore(true);
          if (data.book && Array.isArray(data.book.sections)) {
            appData = data.book;
            ensureTimelineData(appData);
            applyRulesPatches(appData);
            await migrateObjectImagesToIDB(appData);
            saveDataToLocal();
          }
          if (data.simState && typeof data.simState === 'object') {
            simState = { ...DEFAULT_SIM_STATE, ...data.simState, history: Array.isArray(data.simState.history) ? data.simState.history.slice(0, 15) : [] };
            saveSimState();
          }
          setBackupMeta({ lastBackupAt: Date.now() });
          undoInit();
          renderSidebar();
          refreshCurrentView();
          showToast('♻️ Backup restaurado!', 'success');
        } catch (err) {
          showToast('❌ Falha ao restaurar: ' + err.message, 'error');
        }
      }
    });
  };
  reader.readAsText(file);
}

function setBackupInterval(days) {
  setBackupMeta({ intervalDays: Number(days) });
  showToast(Number(days) ? `🔔 Lembrete de backup a cada ${days} dia(s).` : '🔕 Lembrete de backup desligado.', 'info');
  if (currentView === 'MENU' && typeof renderMenuView === 'function') renderMenuView();
}

function snoozeBackupReminder() {
  setBackupMeta({ snoozeUntil: Date.now() + 86400000 });
  hideBackupReminder();
}

function hideBackupReminder() {
  const el = document.getElementById('bw-backup-reminder');
  if (el) el.remove();
}

function checkBackupReminder() {
  const st = backupStatus();
  const hasRealSheet = sheetsStore.sheets.some(s => String(s.data?.info?.name || '').trim());
  if (!st.due || !hasRealSheet || st.snoozeUntil > Date.now() || document.getElementById('bw-backup-reminder')) return;
  const el = document.createElement('div');
  el.id = 'bw-backup-reminder';
  el.setAttribute('data-runtime-ui', '1');
  el.className = 'bw-backup-reminder no-print';
  el.innerHTML = `
    <b>💾 ${st.days === null ? 'Você ainda não fez um backup completo' : `Faz ${st.days} dia(s) sem backup`}</b>
    <p>Suas fichas ficam só neste navegador. Um backup protege contra limpeza de dados ou troca de computador.</p>
    <div>
      <button type="button" onclick="downloadFullBackup()" class="mmo-btn-gold">Baixar backup agora</button>
      <button type="button" onclick="snoozeBackupReminder()" class="mmo-btn">Amanhã</button>
      <button type="button" onclick="setBackupInterval(0); hideBackupReminder();" class="mmo-btn" title="Desligar o lembrete (dá para religar no Menu)">🔕</button>
    </div>`;
  document.body.appendChild(el);
}

function renderBackupPanelHTML() {
  const st = backupStatus();
  const lastTxt = st.lastBackupAt ? `${new Date(st.lastBackupAt).toLocaleDateString('pt-BR')} (${st.days === 0 ? 'hoje' : `há ${st.days} dia(s)`})` : 'nunca';
  return `
    <section class="mmo-window overflow-hidden">
      <div class="px-4 py-2.5 mmo-titlebar flex items-center justify-between">
        <span class="font-display font-bold text-xs text-emerald-300 uppercase">💾 Backup Completo</span>
        <span class="text-[10px] font-mono ${st.due ? 'text-amber-300' : 'text-slate-400'}">último: ${lastTxt}</span>
      </div>
      <div class="p-3 space-y-2 text-[11px]">
        <p class="text-slate-300">Todas as fichas, o livro (com suas edições) e o simulador em um arquivo só.</p>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" onclick="downloadFullBackup()" class="px-2.5 py-1 rounded mmo-btn-gold text-[11px] font-bold">💾 Baixar backup</button>
          <label class="px-2.5 py-1 rounded mmo-btn text-cyan-200 text-[11px] cursor-pointer">♻️ Restaurar<input type="file" accept=".json" class="hidden" onchange="importFullBackup(event)" /></label>
          <select onchange="setBackupInterval(this.value)" class="sheet-input text-[11px]" title="Lembrete de backup">
            ${[[0, '🔕 Sem lembrete'], [3, '🔔 A cada 3 dias'], [7, '🔔 A cada 7 dias'], [14, '🔔 A cada 14 dias'], [30, '🔔 A cada 30 dias']].map(([d, l]) => `<option value="${d}" ${st.intervalDays === d ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
      </div>
    </section>`;
}

// ------------------------------------------------------------------ 3) IMPRESSÃO
// A ficha A4 é montada por screens/ficha-impressa.js. Este nome continua valendo
// para o Mestre na Sala (mp.js), que mostra a ficha de um jogador num iframe.
function buildPrintableSheetHTML(s, opcoes) {
  return BW.telas.fichaImpressa.html(s, opcoes);
}

// opcoes.branca: imprime a ficha sem valores, para preencher à mão
function printCharacterSheetPretty(opcoes = {}) {
  const html = buildPrintableSheetHTML(playerSheet, opcoes);
  let frame = document.getElementById('bw-print-frame');
  if (frame) frame.remove();
  frame = document.createElement('iframe');
  frame.id = 'bw-print-frame';
  frame.setAttribute('data-runtime-ui', '1');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  const go = () => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch (e) { showToast('❌ Não foi possível abrir a impressão.', 'error'); } };
  const imgs = Array.from(doc.images || []);
  if (!imgs.length) setTimeout(go, 150);
  else Promise.all(imgs.map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; }))).then(() => setTimeout(go, 100));
}

// ------------------------------------------------------------------ 4) MODO MESA (celular)
let tableCompIdx = -1;

function openTableModeView() {
  currentView = 'TABLE';
  searchQuery = '';
  BW.shell.fecharGaveta();
  renderSidebar();
  renderTableModeView();
}

function tableRollSource(uid) {
  simUseAsMain(uid, true);
  executeSimAction();
}

function tableRollAttr(k) {
  simState.rollType = 'attribute';
  simState.attrKey = k;
  simState.compIndex = -1;
  simState.masteryIndex = -1;
  saveSimState();
  execute3d6Simulation(`Teste de ${k}`);
}

function tableRollComp() {
  const c = playerSheet.competencies[tableCompIdx];
  if (!c) { showToast('Escolha uma competência.', 'info'); return; }
  simState.rollType = 'competency';
  simState.attrKey = c.attr;
  simState.compIndex = tableCompIdx;
  simState.masteryIndex = -1;
  saveSimState();
  execute3d6Simulation(`Competência: ${c.name}`);
}

function tableRollInitiative() {
  const r = rollInitiativeFor(playerSheet);
  showToast(`🏁 Iniciativa: ${r.total} (${r.text})`, 'success');
  if (typeof mpOnInitiative === 'function') mpOnInitiative(r);
  return r;
}

// Iniciativa: 3d6 + AGI (+0,5 por nível de Reflexos)
function rollInitiativeFor(sheet) {
  const dice = [1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1);
  const sum = dice.reduce((a, b) => a + b, 0);
  const agi = calcBitsWorldModifier(sheet.attributes?.AGI ?? 5);
  const refl = (sheet.competencies || []).find(c => /reflexo/i.test(c.name || ''));
  const reflB = refl ? (Number(refl.level) || 0) * 0.5 : 0;
  const fx = typeof effectRollContext === 'function' ? effectRollContext(sheet, 'init', {}) : { flat: 0 };
  const cls = typeof getSheetFirstClassBonus === 'function' ? getSheetFirstClassBonus(sheet).init : 0; // ex.: Olhos Místicos +1
  const total = sum + agi + reflB + cls + (fx.flat || 0);
  return { total, dice, text: `3d6 [${dice.join(',')}] ${formatMod(agi)} AGI${reflB ? ` +${reflB} Reflexos` : ''}${cls ? ` ${formatMod(cls)} classe` : ''}${fx.flat ? ` ${formatMod(fx.flat)} efeitos` : ''}` };
}

function tableAdjust(kind, delta) {
  adjustSheetVital(kind, delta);
  if (currentView === 'TABLE') renderTableModeView();
  else if (currentView === 'MULTIPLAYER' && typeof renderMultiplayerView === 'function') renderMultiplayerView();
}

// Painel reutilizado pelo Modo Mesa e pelo Multiplayer (ficha própria)
function renderTablePanelHTML(s, opts = {}) {
  const v = s.vitals;
  const pct = (a, b) => Math.max(0, Math.min(100, Math.round(((Number(a) || 0) / Math.max(1, Number(b) || 1)) * 100)));
  const latest = simState.history[0];
  const sources = getSimSources();
  const groups = [
    ['weapons', '⚔️ Ataques & Armas'], ['techniques', '🗡️ Técnicas'], ['spells', '🔮 Magias'],
    ['classSkills', '🛡️ Classe'], ['raceSkills', '🧬 Raça'], ['sourceSkills', '✨ Fontes']
  ];
  const token = sanitizeImageSrc(s.token) || sanitizeImageSrc(s.portrait);
  const costs = computeDynamicCosts();
  const bar = (kind, icon, cur, max, cls) => `
    <div class="bw-tbl-bar ${cls}">
      <div class="bw-tbl-bar-top"><span>${icon}</span><b>${esc(cur)}/${esc(max)}</b></div>
      <div class="bw-tbl-track"><i style="width:${pct(cur, max)}%"></i></div>
      <div class="bw-tbl-btns">
        <button type="button" onclick="tableAdjust('${kind}', -5)">−5</button><button type="button" onclick="tableAdjust('${kind}', -1)">−1</button>
        <button type="button" onclick="tableAdjust('${kind}', 1)">+1</button><button type="button" onclick="tableAdjust('${kind}', 5)">+5</button>
      </div>
    </div>`;
  return `
    <div class="bw-tbl">
      <div class="bw-tbl-head">
        <div class="bw-tbl-token">${token ? `<img src="${esc(token)}" alt="">` : '🧙'}</div>
        <div class="min-w-0 flex-1">
          <b>${esc(s.info.name || 'Sem nome')}</b>
          <small>Nv ${esc(s.info.level)} • ${esc([s.info.race, s.info.mainClass].filter(Boolean).join(' • '))}</small>
          <small>🛡️ DEF ${esc(v.def)} • 💨 ESQ ${esc(v.esq)} • 👁️ PP ${esc(v.pp)} • 👑 ${esc(v.heroPoints)}</small>
        </div>
        ${opts.hideNav ? '' : `<button type="button" onclick="openCharacterSheetView()" class="bw-tbl-mini">📜</button>`}
      </div>
      ${bar('hp', '❤️ HP', v.hpCur, v.hpMax, 'is-hp')}
      ${bar('mp', '💧 MP', v.mpCur, v.mpMax, 'is-mp')}
      ${bar('pa', '⚡ PA', v.paCur, v.paMax, 'is-pa')}
      <div class="bw-tbl-fx">
        ${renderEffectChipsHTML(s)}
        <div class="bw-tbl-fx-add">${renderSearchPicker(`tbl-effect-${opts.pickerId || 'x'}`, effectPickerOptions(s), (id) => addEffectFromPicker(id), { placeholder: '＋ efeito', inputCls: 'text-emerald-200' })}</div>
      </div>
      <div class="bw-tbl-quick">
        ${opts.hideRound ? '' : `<button type="button" onclick="advanceSimulatorRound()">⏭️ Rodada (+${esc(v.paRegen)} PA)</button>`}
        <button type="button" onclick="applyCalculatedCostsToSheet()" title="Descontar da ficha o custo da última ação">⚡ −${costs.finalPA} PA • −${costs.finalMP} MP</button>
        ${opts.hideInit ? '' : '<button type="button" onclick="tableRollInitiative()">🏁 Iniciativa</button>'}
      </div>
      ${latest ? `
        <div class="bw-tbl-last ${latest.isCritSuccess ? 'is-crit' : latest.isCritFail ? 'is-fail' : ''}">
          <div><small>${esc(latest.label)}</small><b>${esc(latest.totalTest)}</b>${latest.isCritSuccess ? '<em>CRÍTICO!</em>' : latest.isCritFail ? '<em>Falha crítica</em>' : ''}</div>
          ${latest.mode !== 'teste' && latest.finalDamage !== undefined ? `<div><small>${latest.mode === 'cura' ? 'Cura' : latest.mode === 'escudo' ? 'Escudo' : 'Dano'}</small><b>${esc(latest.finalDamage)}</b></div>` : ''}
          <p>${esc(latest.testBreakdown || '')}</p>
        </div>` : ''}
      <div class="bw-tbl-actions">
        ${groups.map(([g, label]) => {
          const list = sources.filter(x => x.group === g);
          if (!list.length) return '';
          return `<div class="bw-tbl-group"><h4>${label}</h4>${list.map(src => {
            const pr = getRollProfile(src);
            return `<button type="button" class="bw-tbl-act" onclick="${opts.rollFn || 'tableRollSource'}('${escJs(src.uid)}')" title="${esc(src.obj.desc || src.obj.notes || '')}">
              <span class="bw-tbl-act-ic">${src.obj.icon ? renderIconHTML(src.obj.icon, '⚔️', 20) : (SIM_MODES[pr.mode]?.icon || '🎲')}</span>
              <span class="min-w-0 flex-1"><b>${esc(src.obj.name)}</b><small>${src.obj.rank ? `Rank ${esc(src.obj.rank)} • ` : ''}${pr.costPA ? `${pr.costPA} PA` : ''}${pr.costMP ? ` • ${pr.costMP} MP` : ''}${pr.dmgDice ? ` • ${esc(pr.dmgDice)}` : ''}</small></span>
              <span class="bw-tbl-act-roll">🎲</span>
            </button>`;
          }).join('')}</div>`;
        }).join('') || '<p class="text-[11px] text-slate-400 italic">Nenhuma ação: equipe armas ou dê nome às técnicas e magias na ficha.</p>'}
      </div>
      <div class="bw-tbl-tests">
        <h4>🎯 Testes rápidos</h4>
        <div class="bw-tbl-attrs">${['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'].map(k => `<button type="button" onclick="tableRollAttr('${k}')"><b>${k}</b><small>${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))}</small></button>`).join('')}</div>
        <div class="flex gap-1.5 mt-1.5">
          <select onchange="tableCompIdx = Number(this.value)" class="sheet-input flex-1 text-xs">
            <option value="-1">Competência...</option>
            ${(s.competencies || []).map((c, i) => `<option value="${i}" ${tableCompIdx === i ? 'selected' : ''}>${esc(c.name)} (+${esc(c.level)} • ${esc(c.attr)})</option>`).join('')}
          </select>
          <button type="button" onclick="tableRollComp()" class="mmo-btn-gold px-3 rounded text-xs font-bold">🎲</button>
        </div>
      </div>
    </div>`;
}

function renderTableModeView() {
  setHeaderIcon('📱');
  document.getElementById('current-section-title').textContent = 'Modo Mesa';
  document.getElementById('current-section-subtitle').textContent = 'Ficha enxuta para jogar pelo celular: vida, efeitos, ações e testes num toque';
  document.getElementById('subcategory-tabs').classList.add('hidden');
  document.getElementById('header-actions-bar').classList.add('hidden');
  const anim = typeof simAnimatePending !== 'undefined' && simAnimatePending;
  if (anim) simAnimatePending = false;
  document.getElementById('content-area').innerHTML = `
    <div class="bw-tbl-wrap">
      <div class="flex items-center justify-between gap-2 mb-2">
        <select onchange="switchSheetSlot(this.value)" class="sheet-input text-xs font-bold text-amber-200 flex-1">
          ${sheetsStore.sheets.map(slot => `<option value="${esc(slot.id)}" ${slot.id === sheetsStore.activeId ? 'selected' : ''}>${esc(slot.data?.info?.name || 'Sem Nome')} (Nv ${slot.data?.info?.level || 1})</option>`).join('')}
        </select>
        ${renderUndoButtonsHTML()}
      </div>
      ${renderTablePanelHTML(playerSheet, { pickerId: 'table' })}
    </div>`;
}
