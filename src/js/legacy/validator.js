// =========================================================================
// VALIDADOR DE FICHAS (v5.4)
// Confere a ficha e aponta o que está fora da regra (erro), o que merece
// atenção (aviso) e o que está pendente (info). Alguns itens têm "Corrigir".
// Funciona em qualquer ficha salva; o Mestre também pede a validação das
// fichas dos jogadores no Modo Multiplayer.
// =========================================================================
const VALIDATOR_SEV = {
  error: { label: 'Erro', icon: '⛔', cls: 'is-error' },
  warn: { label: 'Atenção', icon: '⚠️', cls: 'is-warn' },
  info: { label: 'Pendente', icon: '💡', cls: 'is-info' }
};
let validatorSlotId = '';
let validatorFixes = [];

function validateSheet(s) {
  const out = [];
  const add = (sev, area, msg, goto = '', fix = null) => out.push({ sev, area, msg, goto, fix });
  const v = s.vitals || {};
  const n = x => Number(x) || 0;
  const lvl = Math.max(1, n(s.info?.level) || 1);

  // ---------- Identidade ----------
  if (!String(s.info?.name || '').trim()) add('warn', 'Identidade', 'Personagem sem nome.', 'sheet-sec-identity');
  if (!String(s.info?.race || '').trim()) add('warn', 'Identidade', 'Raça não definida.', 'sheet-sec-identity');
  if (!String(s.info?.mainClass || '').trim()) add('warn', 'Identidade', 'Classe principal não definida.', 'sheet-sec-identity');

  // ---------- Progressão ----------
  const p = s.progression || {};
  if (n(s.info?.exp) >= (typeof EXP_PER_LEVEL !== 'undefined' ? EXP_PER_LEVEL : 100) && lvl < (typeof MAX_CHAR_LEVEL !== 'undefined' ? MAX_CHAR_LEVEL : 20)) {
    add('info', 'Progressão', `EXP ${n(s.info.exp)}: dá para subir para o Nível ${lvl + 1} (botão ⬆️ Subir de Nível).`, 'sheet-sec-progress');
  }
  if (typeof p.subclassValue === 'number' && typeof p.subclassNeed === 'number' && p.subclassNeed > 0 && p.subclassValue >= p.subclassNeed) {
    add('info', 'Progressão', `Valor de Subclasse ${p.subclassValue}/${p.subclassNeed}: uma subclasse está disponível no próximo Level Up.`, 'sheet-sec-progress');
  }
  const pts = p.points || {};
  const ptsLeft = ['tech', 'spell', 'free'].filter(k => n(pts[k]) > 0).map(k => `${n(pts[k])} de ${k === 'tech' ? 'Técnica' : k === 'spell' ? 'Magia' : 'escolha livre'}`);
  if (ptsLeft.length) add('info', 'Progressão', `Pontos de habilidade sem gastar: ${ptsLeft.join(', ')}.`, 'sheet-sec-slots');
  if (n(p.masteryPoints) > 0) add('info', 'Maestrias', `${n(p.masteryPoints)} Pontos de Maestria livres para alocar.`, 'sheet-sec-skills');

  // ---------- Vitais ----------
  const clampFix = (label, path, maxPath) => ({ label, run: sh => { const [a, b] = path.split('.'); const [c, d] = maxPath.split('.'); sh[a][b] = Math.min(n(sh[c][d]), Math.max(0, n(sh[a][b]))); } });
  if (n(v.hpMax) <= 0) add('error', 'Vitais', 'HP máximo é 0 ou negativo.', 'sheet-sec-vitals');
  if (n(v.hpCur) > n(v.hpMax)) add('error', 'Vitais', `HP atual (${v.hpCur}) acima do máximo (${v.hpMax}).`, 'sheet-sec-vitals', clampFix('Limitar ao máximo', 'vitals.hpCur', 'vitals.hpMax'));
  if (n(v.hpCur) < 0) add('error', 'Vitais', 'HP atual negativo.', 'sheet-sec-vitals', { label: 'Zerar', run: sh => { sh.vitals.hpCur = 0; } });
  if (n(v.mpCur) > n(v.mpMax)) add('error', 'Vitais', `MP atual (${v.mpCur}) acima do máximo (${v.mpMax}).`, 'sheet-sec-vitals', clampFix('Limitar ao máximo', 'vitals.mpCur', 'vitals.mpMax'));
  if (n(v.mpCur) < 0) add('error', 'Vitais', 'MP atual negativo.', 'sheet-sec-vitals', { label: 'Zerar', run: sh => { sh.vitals.mpCur = 0; } });
  if (n(v.paCur) > n(v.paMax)) add('error', 'Vitais', `PA atual (${v.paCur}) acima do máximo (${v.paMax}).`, 'sheet-sec-vitals', clampFix('Limitar ao máximo', 'vitals.paCur', 'vitals.paMax'));
  if (typeof paFormulas === 'function') {
    const f = paFormulas(s.attributes || {});
    const fcPA = typeof getSheetFirstClassBonus === 'function' ? getSheetFirstClassBonus(s).paMax : 0; // ex.: Antimago +1 PA Máx
    if (fcPA) f.paMax += fcPA;
    const diffs = [['paMax', 'PA Máx'], ['paInit', 'PA Inicial'], ['paRegen', 'PA Regen']].filter(([k]) => n(v[k]) !== f[k]);
    if (diffs.length) {
      add('info', 'Vitais', `${diffs.map(([k, l]) => `${l} ${v[k]} (fórmula: ${f[k]})`).join(' • ')} — confira se é bônus de raça/classe.`, 'sheet-sec-vitals',
        { label: 'Usar a fórmula', run: sh => { const g = paFormulas(sh.attributes || {}); Object.assign(sh.vitals, { paMax: g.paMax + fcPA, paInit: g.paInit, paRegen: g.paRegen }); } });
    }
  }
  const hasIncap = (s.effects || []).some(e => e.id === 'incapacitado');
  if (n(v.hpCur) === 0 && n(v.hpMax) > 0 && !hasIncap && typeof addEffectToSheet === 'function') {
    add('info', 'Efeitos', 'HP em 0 sem o efeito Incapacitado.', 'sheet-sec-vitals', { label: 'Aplicar Incapacitado', run: sh => addEffectToSheet(sh, 'incapacitado', {}) });
  }
  if (n(v.hpCur) > 0 && hasIncap) {
    add('info', 'Efeitos', 'Incapacitado ativo mas o HP está acima de 0.', 'sheet-sec-vitals', { label: 'Remover Incapacitado', run: sh => { sh.effects = (sh.effects || []).filter(e => e.id !== 'incapacitado'); } });
  }
  if (n(v.deathFail) >= 5) add('warn', 'Vitais', 'Porta da Morte com 5 falhas: o personagem morreu pela regra.', 'sheet-sec-vitals');
  if (n(v.deathSuccess) > 5 || n(v.deathFail) > 5) add('error', 'Vitais', 'Porta da Morte acima de 5.', 'sheet-sec-vitals', { label: 'Limitar a 5', run: sh => { sh.vitals.deathSuccess = Math.min(5, n(sh.vitals.deathSuccess)); sh.vitals.deathFail = Math.min(5, n(sh.vitals.deathFail)); } });
  (s.effects || []).forEach(e => {
    if (e.rounds !== null && e.rounds !== undefined && e.rounds !== '' && n(e.rounds) <= 0) {
      add('warn', 'Efeitos', `Efeito "${e.name || e.id}" com duração 0 ainda ativo.`, 'sheet-sec-vitals', { label: 'Remover', run: sh => { sh.effects = (sh.effects || []).filter(x => x.uid !== e.uid); } });
    }
  });

  // ---------- Atributos ----------
  Object.entries(s.attributes || {}).forEach(([k, val]) => {
    if (!Number.isFinite(Number(val))) add('error', 'Atributos', `${k} não é um número.`, 'sheet-sec-attrs');
    else if (Number(val) < 1) add('error', 'Atributos', `${k} abaixo de 1 (${val}).`, 'sheet-sec-attrs');
    else if (!Number.isInteger(Number(val))) add('warn', 'Atributos', `${k} com valor quebrado (${val}).`, 'sheet-sec-attrs');
  });

  // ---------- Elementos ----------
  // Controle Elemental pode ser negativo (fraquezas de raça/nascença): só confere o teto dos cristais (+4)
  Object.entries(s.elements || {}).forEach(([id, el]) => {
    const c = n(el?.control);
    if (c > 4) {
      const name = (BASE_ELEMENTS_LIST.find(x => x.id === id) || {}).name || id;
      add('info', 'Elementos', `Controle de ${name} = ${formatMod(c)} (acima do +4 dos cristais): confira se é bônus de raça/classe.`, 'sheet-sec-elements');
    }
  });

  // ---------- Competências (0 a +4) ----------
  const compNames = {};
  (s.competencies || []).forEach((c, i) => {
    const nm = String(c.name || '').trim();
    if (!nm) { add('info', 'Competências', `Competência #${i + 1} sem nome.`, 'sheet-sec-comp'); return; }
    const lv = n(c.level);
    // Controle Elemental é espelho da tabela de Elementos: o teto dele é conferido lá (seção Elementos)
    if (lv > 4 && !/controle elemental/i.test(nm)) add('error', 'Competências', `${nm} com +${lv}: o máximo é Avançado (+4).`, 'sheet-sec-comp', { label: 'Limitar a +4', run: sh => { const x = sh.competencies[i]; if (x) x.level = 4; } });
    if (lv < 0 && !/controle elemental/i.test(nm)) add('error', 'Competências', `${nm} com nível negativo.`, 'sheet-sec-comp', { label: 'Zerar', run: sh => { const x = sh.competencies[i]; if (x) x.level = 0; } });
    const key = nm.toLowerCase();
    compNames[key] = (compNames[key] || 0) + 1;
  });
  Object.entries(compNames).filter(([, c]) => c > 1).forEach(([k, c]) => add('warn', 'Competências', `"${k}" aparece ${c} vezes.`, 'sheet-sec-comp'));

  // ---------- Slots de Técnica / Magia ----------
  if (typeof computeExpectedSlots === 'function') {
    try {
      const exp = computeExpectedSlots(s);
      const anyN = exp.any.length;
      [['tech', 'techniques', 'Técnicas'], ['spell', 'spells', 'Magias']].forEach(([k, list, label]) => {
        const filled = countFilledSlots(s[list]);
        const total = exp[k].length;
        if (filled > total + anyN) {
          add('error', 'Slots', `${label}: ${filled} preenchidas para ${total}${anyN ? ` (+${anyN} livre)` : ''} slot(s). Confira os slots manuais ou as subclasses.`, 'sheet-sec-slots');
        }
      });
    } catch (e) { /* catálogo incompleto: ignora */ }
  }
  (s.spells || []).forEach((sp, i) => {
    if (String(sp.name || '').trim() && !String(sp.element || '').trim()) add('info', 'Slots', `Magia "${sp.name}" sem elemento.`, 'sheet-sec-slots');
  });
  const advNames = {};
  (s.advantages || []).forEach(a => { const k = String(a.name || '').trim().toLowerCase(); if (k) advNames[k] = (advNames[k] || 0) + 1; });
  Object.entries(advNames).filter(([, c]) => c > 1).forEach(([k, c]) => add('warn', 'Vantagens', `Vantagem "${k}" repetida ${c} vezes.`, 'sheet-sec-skills'));

  // ---------- Maestrias ----------
  (s.masteries || []).forEach((m, i) => {
    const lv = n(m.level);
    if (lv < 0 || lv > 4) add('error', 'Maestrias', `${m.name || 'Maestria'} no nível ${lv} (vai de 0 a 4).`, 'sheet-sec-skills', { label: 'Ajustar', run: sh => { const x = sh.masteries[i]; if (x) x.level = Math.max(0, Math.min(4, n(x.level))); } });
    const max = n(m.maxExp) || (typeof MASTERY_DEFAULT_MAX_EXP !== 'undefined' ? MASTERY_DEFAULT_MAX_EXP[lv] : 0) || 0;
    if (lv < 4 && max > 0 && n(m.exp) >= max) add('info', 'Maestrias', `${m.name || 'Maestria'} pronta para subir (${n(m.exp)}/${max} EXP).`, 'sheet-sec-skills');
  });

  // ---------- Inventário ----------
  if (typeof calcCarryCapacityKg === 'function') {
    const c = calcCarryCapacityKg(s);
    if (c.overloaded) add('warn', 'Inventário', `Carga ${c.usedKg} / ${c.maxKg} kg: sobrecarregado.`, 'sheet-sec-inventory');
  }
  const inv = s.inventoryData || {};
  const lists = [['freeItems', 'Inventário livre'], ['weightedItems', 'Equipamentos']];
  (inv.extraBags || []).forEach((b, bi) => lists.push([`bag:${bi}`, b.name || `Mochila ${bi + 1}`]));
  lists.forEach(([key, label]) => {
    const arr = key.startsWith('bag:') ? (inv.extraBags[Number(key.slice(4))]?.items || []) : (inv[key] || []);
    arr.forEach((it, i) => {
      if (!String(it.name || '').trim()) return;
      if (n(it.qty) <= 0) add('warn', 'Inventário', `${label}: "${it.name}" com quantidade ${it.qty}.`, 'sheet-sec-inventory', {
        label: 'Tirar do inventário', run: sh => {
          const L = key.startsWith('bag:') ? sh.inventoryData.extraBags[Number(key.slice(4))]?.items : sh.inventoryData[key];
          if (L && L[i] === it) L.splice(i, 1);
        }
      });
      const d = typeof parseDurability === 'function' ? parseDurability(it.durability) : null;
      if (d && d.cur <= 0) add(it.equipped ? 'warn' : 'info', 'Inventário', `"${it.name}" está quebrado (durabilidade 0)${it.equipped ? ' e equipado' : ''}.`, 'sheet-sec-inventory');
    });
  });
  if (String(inv.coins || '').trim() && typeof parseCoins === 'function' && parseCoins(inv.coins).value < 0) add('error', 'Inventário', 'Moedas negativas.', 'sheet-sec-inventory');

  return out;
}

function validatorCounts(issues) {
  return issues.reduce((t, x) => { t[x.sev] = (t[x.sev] || 0) + 1; return t; }, { error: 0, warn: 0, info: 0 });
}

function validatorTargetSheet() {
  const slot = sheetsStore.sheets.find(x => x.id === validatorSlotId);
  if (!slot || slot.id === sheetsStore.activeId) return { sheet: playerSheet, active: true };
  return { sheet: slot.data, active: false, slot };
}

function openSheetValidator(slotId) {
  validatorSlotId = slotId || sheetsStore.activeId;
  BW.telas.paineis.validador();
}

function closeSheetValidator() { BW.ui.janela.fechar('bw-val-modal'); }

// Desenho: js/screens/paineis.js
function renderSheetValidator() { if (BW.ui.janela.aberta('bw-val-modal')) BW.telas.paineis.validador(); }

function runValidatorFix(i) {
  const fix = validatorFixes[i];
  if (!fix) return;
  const { sheet, active } = validatorTargetSheet();
  fix.run(sheet);
  if (active) savePlayerSheet();
  else persistSheetsStore();
  renderSheetValidator();
  if (active && currentView === 'SHEET') renderCharacterSheetView();
  showToast(`🔧 ${fix.label}: feito.`, 'success');
}

// Selo pequeno para a barra da ficha
function renderValidatorBadge(s) {
  return String(BW.telas.paineis.seloValidador(s));
}
