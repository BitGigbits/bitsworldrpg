// =========================================================================
// EXPORTAR PARA O ROLL20 (v5.4.2) — macros. A ficha (Bio & Info) fica em roll20bio.js
// Gera macros prontas (Abilities) no template padrão do Roll20, que funciona
// em qualquer mesa e em conta grátis: caixa com título, linhas e rolagens.
// Cada ação usa as mesmas regras do Simulador (acerto, dano por elemento,
// Controle Elemental, custos e ações combinadas). Os modificadores de atributo
// (FOR…SOR) e os sociais vão como referência @{FOR}, @{Lábia}…: seguem o valor da
// aba Attributes do Roll20. O resto (dados, competências, bônus) fica fixo na macro.
// =========================================================================
const R20_KEY = 'bits_world_roll20_opts_v1';
const r20State = Object.assign({ charName: '', refMode: 'auto', askAdv: true, askBonus: true, whisper: false, desc: true, filter: 'all', view: 'bio', skillIcons: false, portrait: true, npc: false }, (() => {
  try { return JSON.parse(localStorage.getItem(R20_KEY) || '{}'); } catch (e) { return {}; }
})());
let r20Cache = [];

function r20SaveOpts() {
  const { refMode, askAdv, askBonus, whisper, desc, view, skillIcons, portrait, npc } = r20State;
  try { localStorage.setItem(R20_KEY, JSON.stringify({ refMode, askAdv, askBonus, whisper, desc, view, skillIcons, portrait, npc })); } catch (e) { bwDiagLog('roll20', 'Não consegui salvar as opções do Roll20', e, 'aviso'); }
}

// ---------- texto seguro para o Roll20 ----------
// { } | quebram templates e consultas; [ ] e ( ) quebram rótulos e botões
function r20Clean(s, max = 200) {
  return String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/[{}|[\]]/g, '').replace(/\s{2,}/g, ' ').trim().slice(0, max);
}
function r20Label(s) { return r20Clean(s, 40).replace(/[(),?@%#&~]/g, '').trim() || 'x'; }
function r20OptText(s) { return r20Clean(s, 60).replace(/[,]/g, ' '); }
function r20Dice(d) { return String(d || '').toLowerCase().replace(/[^0-9d+\-]/g, ''); }
function r20N(n) { const v = Math.round((Number(n) || 0) * 100) / 100; return v; }
function r20Term(v, label) {
  const n = r20N(v);
  if (!n) return '';
  return ` ${n < 0 ? '-' : '+'} ${Math.abs(n)}[${r20Label(label)}]`;
}
function r20Slug(name, used) {
  const base = 'BW-' + (String(name || 'acao').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'acao');
  let slug = base;
  let i = 2;
  while (used.has(slug)) slug = `${base}-${i++}`;
  used.add(slug);
  return slug;
}
// Referência a um atributo da aba Attributes (o Current é o modificador, número puro)
function r20AttrRef(k) { return ` + @{${k}}[${r20Label(k)}]`; }
// Valor vivo de um atributo num texto, com o número atual só para a prévia
function r20Live(ref, now) { return { t: 'raw', s: ref, preview: [{ t: 'text', s: String(now) }] }; }
const R20_SOCIAL = [['Lábia', 'Labia'], ['Enganação', 'Enganacao'], ['Intimidação', 'Intimidacao'], ['Aparência', 'Aparencia'], ['Psique', 'Psique']];
function r20CharName() { return r20Clean(r20State.charName || playerSheet.info.name || 'Personagem', 60); }
function r20Ref() {
  const mode = r20State.refMode === 'auto' ? (/\s/.test(r20CharName()) ? 'selected' : 'name') : r20State.refMode;
  return mode === 'selected' ? 'selected' : r20CharName();
}
function r20ElementLabel(el) {
  if (!el || el === SIM_PHYSICAL) return '🗡️ Físico';
  return `${simElementIcon(el)} ${String(el).split(' ')[0]}`;
}

// ---------- modelo de macro: { title, rows: [{ k, v: [segmentos] }] } ----------
// segmentos: { t:'text', s } | { t:'roll', expr, hint } | { t:'btn', label, ability } | { t:'raw', s, preview }
function r20Prefix() { return r20State.whisper ? '/w gm ' : ''; }

// O 3d6 do acerto: com consulta de vantagem (o grupo {3d6,3d6} guarda o maior ou o menor)
// (dentro da consulta, vírgula e chave viram &#44; e &#125; para não fecharem a caixa antes da hora)
function r20CritSuffix() {
  const s = playerSheet;
  const arauto = (s.advantages || []).some(x => (x.name || '').toLowerCase().includes('arauto do crítico'));
  return arauto ? 'cs>17cf3' : 'cs18cf3';
}
function r20Base3d6() {
  const d = '3d6' + r20CritSuffix();
  return r20State.askAdv ? `?{Rolagem do 3d6|Normal,${d}|Vantagem,{${d}&#44;${d}&#125;kh1|Desvantagem,{${d}&#44;${d}&#125;kl1}` : d;
}

// Monta uma ação da ficha sem mexer na ação escolhida no Simulador
function r20ComputeAction(src) {
  const saved = JSON.parse(JSON.stringify(getSimAction()));
  try {
    const all = new Set(getSimSources().map(x => x.uid));
    const a = getSimAction();
    a.main = src.uid;
    a.links = getRollProfile(src).links.filter(u => u !== src.uid && all.has(u));
    return computeSimAction();
  } finally { simState.action = saved; }
}

function r20ActionModel(src, ability) {
  const act = r20ComputeAction(src);
  if (!act) return null;
  const pr = getRollProfile(src);
  const s = playerSheet;
  const groupLabel = { weapons: 'Ataque / Arma', techniques: 'Técnica', spells: 'Magia', classSkills: 'Habilidade de Classe', raceSkills: 'Habilidade de Raça', sourceSkills: 'Fonte' }[src.group] || 'Ação';
  const icon = SIM_MODES[act.mode]?.icon || '🎲';
  const rows = [];
  rows.push({ k: `🧙 ${r20CharName()}`, v: [{ t: 'text', s: `${groupLabel}${src.obj.rank ? ` · Rank ${String(src.obj.rank).toUpperCase()}` : ''}${act.parts.length > 1 ? ` · com ${act.parts.slice(1).map(p => p.obj.name).join(' + ')}` : ''}` }] });

  // Acerto
  const hitExpr = `${r20Base3d6()}${act.hitTerms.map(t => t.attr ? r20AttrRef(t.attr) : r20Term(t.v, t.label)).join('')}${r20State.askBonus ? ' + ?{Bônus no acerto|0}[Bônus]' : ''}`;
  rows.push({ k: act.mode === 'teste' ? '🎯 Teste' : '🎯 Acerto', v: [{ t: 'roll', expr: hitExpr, hint: `3d6${act.hitTerms.map(t => ` ${formatMod(t.v)} ${t.label}`).join('')}` }] });

  // Dano / cura / escudo por elemento (dados + atributos + bônus + Controle), multiplicadores no fim
  if (act.mode !== 'teste') {
    const groups = {};
    act.dmgComps.forEach(d => {
      const g = groups[d.element] || (groups[d.element] = { parts: [], ctrl: false, hint: [] });
      if (d.pr.ctrlDmg) g.ctrl = true;
      const dice = r20Dice(d.dice);
      if (dice) { g.parts.push(` + ${dice}`); g.hint.push(dice); }
      d.attrs.forEach(k => { const v = calcBitsWorldModifier(s.attributes[k] ?? 5); g.parts.push(r20AttrRef(k)); if (v) g.hint.push(`${formatMod(v)} ${k}`); });
      if (d.pr.dmgBonus) { g.parts.push(r20Term(d.pr.dmgBonus, 'Bônus')); g.hint.push(`${formatMod(d.pr.dmgBonus)} bônus`); }
    });
    const mult = act.buffMults.reduce((t, m) => t * m.mult, 1);
    const kind = act.mode === 'cura' ? '💚 Cura' : act.mode === 'escudo' ? '🛡️ Escudo' : '💥 Dano';
    Object.entries(groups).forEach(([el, g]) => {
      if (g.ctrl) { const c = getElementControlBonus(el); if (c) { g.parts.push(r20Term(c, `Controle ${String(el).split(' ')[0]}`)); g.hint.push(`${formatMod(c)} Controle`); } }
      let expr = g.parts.join('').trim().replace(/^\+\s*/, '') || '0';
      if (mult !== 1) expr = `round((${expr}) * ${+mult.toFixed(3)})`;
      rows.push({ k: `${kind} ${act.mode === 'ataque' ? r20ElementLabel(el) : ''}`.trim(), v: [{ t: 'roll', expr, hint: g.hint.join(' ') + (mult !== 1 ? ` ×${+mult.toFixed(3)}` : '') }] });
    });
    if (act.buffMults.length) rows.push({ k: '📈 Multiplicador', v: [{ t: 'text', s: act.buffMults.map(m => `×${+m.mult.toFixed(3)} ${m.label}`).join(' · ') }] });
    if (act.mode === 'ataque') rows.push({ k: '✨ Crítico', v: [{ t: 'text', s: `${r20CritSuffix() === 'cs18cf3' ? '18' : '17 ou 18'} no 3d6 = dano ×1,5 · 3 = falha crítica` }] });
  }

  // Custo
  const cost = [act.pa ? `⚡ ${act.pa} PA` : '', act.mpc ? `💧 ${act.mpc} MP` : ''].filter(Boolean).join(' · ');
  rows.push({ k: '⚡ Custo', v: [{ t: 'text', s: `${cost || 'sem custo'}${act.pa ? ' (repetir no turno: +1 PA)' : ''}` }] });

  const text = src.group === 'weapons' ? (src.obj.notes || '') : (src.obj.desc || '');
  if (r20State.desc && String(text).trim()) {
    const t = r20Clean(text, 240);
    rows.push({ k: '📖 Efeito', v: [{ t: 'text', s: t + (String(text).length > 240 ? '…' : '') }] });
  }
  return { kind: 'action', group: src.group, ability, title: `${icon} ${src.obj.name}`, rows, icon };
}

// ---------- macros especiais ----------
function r20CardModel(ability) {
  const s = playerSheet;
  const v = s.vitals;
  const at = k => s.attributes[k] ?? 5;
  const mod = k => calcBitsWorldModifier(at(k));
  const attrs = ks => ks.flatMap((k, i) => [{ t: 'text', s: `${i ? '· ' : ''}${k}` }, r20Live(`@{${k}|max}`, at(k)), r20Live(`(@{${k}})`, `(${formatMod(mod(k))})`)]);
  const resist = [{ id: 'fisico', name: 'Físico', icon: '🗡️' }, ...BASE_ELEMENTS_LIST]
    .map(el => ({ el, aff: s.elements?.[el.id]?.affinity || 'Neutro' })).filter(x => x.aff !== 'Neutro')
    .map(x => `${x.el.icon} ${x.el.name.split(' ')[0]}: ${x.aff.replace(/ \(.*\)/, '')}`).join(' · ');
  return {
    kind: 'card', ability, title: `🧙 ${r20CharName()} · Nv ${s.info.level}`,
    rows: [
      { k: '🧬 Origem', v: [{ t: 'text', s: [s.info.race, s.info.mainClass, s.info.subclasses].filter(Boolean).join(' · ') || '—' }] },
      { k: '❤️ HP', v: [r20Live('@{HP}', v.hpCur), { t: 'text', s: '/' }, r20Live('@{HP|max}', v.hpMax)] },
      { k: '💧 MP', v: [r20Live('@{MP}', v.mpCur), { t: 'text', s: '/' }, r20Live('@{MP|max}', v.mpMax)] },
      { k: '⚡ PA', v: [r20Live('@{PA}', v.paCur), { t: 'text', s: '/' }, r20Live('@{PA|max}', v.paMax), { t: 'text', s: `· Inicial ${v.paInit} · Regen +${v.paRegen}` }] },
      { k: '🛡️ Defesas', v: [{ t: 'text', s: 'DEF' }, r20Live('@{DEF|max}', v.def), { t: 'text', s: '· ESQ' }, r20Live('@{ESQ|max}', v.esq), { t: 'text', s: '· PP' }, r20Live('@{PP|max}', v.pp)] },
      { k: '💪 Físicos', v: attrs(['FOR', 'VIT', 'AGI', 'DES']) },
      { k: '🧠 Mentais', v: attrs(['INT', 'MEN', 'CON', 'SOR']) },
      { k: '💬 Sociais', v: R20_SOCIAL.flatMap(([l, key], i) => [{ t: 'text', s: `${i ? '· ' : ''}${l}` }, r20Live(`@{${l}}`, formatMod(Number(s.social?.[key]) || 0))]) },
      { k: '🌀 Afinidades', v: resist ? [{ t: 'text', s: resist }] : [] },
      { k: '👑 Heroico', v: Number(v.heroPoints) ? [{ t: 'text', s: `${v.heroPoints} ponto(s)` }] : [] }
    ]
  };
}

function r20AttrTestModel(ability) {
  const s = playerSheet;
  const opts = SIM_ATTRS.map(k => {
    const m = calcBitsWorldModifier(s.attributes[k] ?? 5);
    return `${k} (${formatMod(m)}),${k}: [[3d6cs18cf3${r20AttrRef(k)}]]`;
  }).join('|');
  return {
    kind: 'test', ability, title: `🎯 Teste de Atributo · ${r20CharName()}`,
    rows: [{ k: '🎲 Resultado', v: [{ t: 'raw', s: `?{Atributo|${opts}}`, preview: [{ t: 'text', s: 'FOR:' }, { t: 'roll', expr: '3d6cs18cf3', hint: '3d6 + FOR' }] }] },
      { k: '✨ Lembrete', v: [{ t: 'text', s: '18 = crítico · 3 = falha crítica' }] }]
  };
}

function r20CompTestModel(ability) {
  const s = playerSheet;
  const comps = (s.competencies || []).filter(c => String(c.name || '').trim());
  if (!comps.length) return null;
  const opts = comps.map(c => {
    const m = calcBitsWorldModifier(s.attributes[c.attr] ?? 5);
    const lv = Number(c.level) || 0;
    return `${r20OptText(c.name)} (${formatMod(m + lv)}),${r20OptText(c.name)}: [[3d6cs18cf3${SIM_ATTRS.includes(c.attr) ? r20AttrRef(c.attr) : r20Term(m, c.attr)}${r20Term(lv, r20OptText(c.name))}]]`;
  }).join('|');
  return {
    kind: 'test', ability, title: `📚 Competência · ${r20CharName()}`,
    rows: [{ k: '🎲 Resultado', v: [{ t: 'raw', s: `?{Competência|${opts}}`, preview: [{ t: 'text', s: `${comps[0].name}:` }, { t: 'roll', expr: '3d6cs18cf3', hint: '3d6 + atributo + nível' }] }] }]
  };
}

// Teste Social: 3d6 + o Atributo Social e mais nada (regra do livro)
function r20SocialTestModel(ability) {
  const s = playerSheet;
  const opts = R20_SOCIAL.map(([l, key]) => `${l} (${formatMod(Number(s.social?.[key]) || 0)}),${l}: [[3d6cs18cf3${r20AttrRef(l)}]]`).join('|');
  return {
    kind: 'test', ability, title: `💬 Teste Social · ${r20CharName()}`,
    rows: [{ k: '🎲 Resultado', v: [{ t: 'raw', s: `?{Atributo Social|${opts}}`, preview: [{ t: 'text', s: 'Lábia:' }, { t: 'roll', expr: '3d6cs18cf3', hint: '3d6 + social' }] }] },
      { k: '✨ Lembrete', v: [{ t: 'text', s: '3d6 + social, sem atributo nem competência' }] }]
  };
}

function r20InitModel(ability) {
  const s = playerSheet;
  const agi = calcBitsWorldModifier(s.attributes.AGI ?? 5);
  const refl = (s.competencies || []).find(c => /reflexo/i.test(c.name || ''));
  const rb = refl ? (Number(refl.level) || 0) * 0.5 : 0;
  const cb = getSheetFirstClassBonus(s).init; // Bônus de 1ª Classe (ex.: Olhos Místicos +1)
  return {
    kind: 'test', ability, title: `🏁 Iniciativa · ${r20CharName()}`,
    rows: [
      { k: '🏁 Iniciativa', v: [{ t: 'roll', expr: `3d6${r20AttrRef('AGI')}${r20Term(rb, 'Reflexos')}${r20Term(cb, 'Classe')} &{tracker}`, hint: `3d6 ${formatMod(agi)} AGI${rb ? ` +${rb} Reflexos` : ''}${cb ? ` ${formatMod(cb)} classe` : ''}` }] },
      { k: '📌 Dica', v: [{ t: 'text', s: 'Selecione o token antes: o resultado entra na ordem de turnos.' }] },
      { k: '⚡ PA Inicial', v: [{ t: 'text', s: `${playerSheet.vitals.paInit} PA (Regen +${playerSheet.vitals.paRegen} a partir da 2ª rodada)` }] }
    ]
  };
}

function r20MenuModel(ability, actions, extras) {
  const byGroup = {};
  actions.forEach(a => { (byGroup[a.group] = byGroup[a.group] || []).push(a); });
  const groups = [['weapons', '⚔️ Ataques'], ['techniques', '🗡️ Técnicas'], ['spells', '🔮 Magias'], ['classSkills', '🛡️ Classe'], ['raceSkills', '🧬 Raça'], ['sourceSkills', '✨ Fontes']];
  const rows = groups.filter(([g]) => byGroup[g]).map(([g, label]) => ({ k: label, v: byGroup[g].map(a => ({ t: 'btn', label: a.title.replace(/^\S+\s/, ''), ability: a.ability })) }));
  rows.push({ k: '🎯 Testes', v: extras.map(x => ({ t: 'btn', label: x.label, ability: x.ability })) });
  return { kind: 'menu', ability, title: `📜 Ações de ${r20CharName()}`, rows };
}

// Monta todas as macros da ficha ativa
function r20BuildAll() {
  const used = new Set();
  const out = [];
  const menuAb = r20Slug('Menu', used);
  const cardAb = r20Slug('Ficha', used);
  const initAb = r20Slug('Iniciativa', used);
  const attrAb = r20Slug('Teste', used);
  const compAb = r20Slug('Competencia', used);
  const socialAb = r20Slug('Social', used);
  const actions = getSimSources().map(src => r20ActionModel(src, r20Slug(src.obj.name, used))).filter(Boolean);
  const comp = r20CompTestModel(compAb);
  const extras = [{ label: '🎯 Atributo', ability: attrAb }, ...(comp ? [{ label: '📚 Competência', ability: compAb }] : []), { label: '💬 Social', ability: socialAb }, { label: '🏁 Iniciativa', ability: initAb }, { label: '🧙 Ficha', ability: cardAb }];
  out.push(r20MenuModel(menuAb, actions, extras));
  out.push(r20CardModel(cardAb));
  out.push(...actions);
  out.push(r20AttrTestModel(attrAb));
  if (comp) out.push(comp);
  out.push(r20SocialTestModel(socialAb));
  out.push(r20InitModel(initAb));
  out.forEach(m => {
    const prefix = m.kind === 'menu' ? `/w "${r20CharName()}" ` : r20Prefix();
    m.code = r20BuildWithRaw(m, prefix);
  });
  return out;
}

// Igual ao r20Build, mas aceita segmentos "raw" (consultas montadas à mão)
function r20BuildWithRaw(m, prefix) {
  const seg = x => x.t === 'raw' ? x.s : x.t === 'roll' ? `[[${x.expr}]]` : x.t === 'btn' ? `[${r20Label(x.label)}](~${r20Ref()}|${x.ability})` : r20Clean(x.s, 400);
  const rows = m.rows.filter(r => r.v.length).map(r => `{{${r20Clean(r.k, 40).replace(/=/g, '-')}=${r.v.map(seg).join(' ')} }}`).join(' ');
  return `${prefix}&{template:default} {{name=${r20Clean(m.title, 80)}}} ${rows}`;
}

// ---------- prévia no estilo do chat do Roll20 ----------
// Um número de exemplo para a prévia (só visual)
function r20FakeRoll(x) {
  const hint = String(x.hint || '');
  const nums = (hint.match(/[+-]\s?\d+(\.\d+)?/g) || []).reduce((t, n) => t + Number(n.replace(/\s/g, '')), 0);
  const dice = (hint.match(/(\d*)d(\d+)/g) || []).reduce((t, d) => { const [c, f] = d.split('d'); return t + (Number(c) || 1) * (Number(f) + 1) / 2; }, 0);
  const mult = Number((hint.match(/×([\d.]+)/) || [])[1]) || 1;
  return String(Math.max(0, Math.round((dice + nums) * mult)));
}

// ---------- janela ----------
function openRoll20Export() {
  if (!r20State.charName) r20State.charName = playerSheet.info.name || '';
  let m = document.getElementById('bw-r20-modal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'bw-r20-modal';
    m.setAttribute('data-runtime-ui', '1');
    m.className = 'modal no-print';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-labelledby', 'r20-titulo');
    m.addEventListener('mousedown', e => { if (e.target === m) closeRoll20Export(); });
    document.body.appendChild(m);
  }
  renderRoll20Export();
}

function closeRoll20Export() {
  const m = document.getElementById('bw-r20-modal');
  if (m) m.remove();
}

function r20SetOpt(key, value) {
  r20State[key] = value;
  r20SaveOpts();
  renderRoll20Export();
}

function r20Copy(text, okMsg = '📋 Copiado! Cole no Roll20.') {
  const done = () => showToast(okMsg, 'success');
  if (navigator.clipboard && window.isSecureContext !== false) {
    navigator.clipboard.writeText(text).then(done, () => r20CopyFallback(text, done));
  } else r20CopyFallback(text, done);
}

function r20CopyFallback(text, done) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { showToast('❌ Não deu para copiar: selecione o texto e use Ctrl+C.', 'error'); }
  ta.remove();
}

function r20CopyOne(i) {
  const m = r20Cache[i];
  if (m) r20Copy(m.code, `📋 "${m.ability}" copiada! Cole como Ability no Roll20.`);
}

function r20AllText() {
  const head = `BIT'S WORLD → ROLL20 • ${r20CharName()} (Nv ${playerSheet.info.level}) • exportado em ${new Date().toLocaleString('pt-BR')}
No Roll20: abra a ficha do personagem → aba "Attributes & Abilities" → "+ Add" em Abilities.
Para cada bloco abaixo: o NOME da Ability é a linha "Ability:", e o texto vai no campo da macro.
Marque "Show as Token Action" nas que quiser como botão no token (sugestão: BW-Menu).
`;
  return head + r20Cache.map(m => `\n==================================================\nAbility: ${m.ability}\n--------------------------------------------------\n${m.code}\n`).join('');
}

function r20DownloadAll() {
  const blob = new Blob([r20AllText()], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `roll20_${String(r20CharName()).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_') || 'personagem'}.txt`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  showToast('💾 Arquivo com todas as macros baixado.', 'success');
}

// A janela é desenhada por screens/roll20.js; este nome continua valendo.
function renderRoll20Export() {
  BW.telas.roll20.render();
}
