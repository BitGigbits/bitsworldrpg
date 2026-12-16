// =========================================================================
// MECÂNICA EDITÁVEL NO LIVRO
// A regra mecânica de cada coisa fica no próprio livro, não no código:
//   • Habilidade (de classe ou de raça): skill.mechanics = { ...efeitos }
//   • Raça / Sub-raça: item.mechanicalData.effects = { ...efeitos }
// O Mestre edita pelo formulário guiado do editor do livro.
//
// Efeitos (todos opcionais):
//   attrs {FOR:1,...}            atributos
//   superior [{name, control, affinity}]   Elemento Superior (ex.: Energia Negativa, Nulificação)
//   advantage "Nome"             vantagem ganha
//   socialPoints n               pontos sociais que o jogador distribui (máx. +6)
//   socialFixed {Aparencia:-5}   social travado num valor
//   attrSwing true               +2 em 1 atributo aleatório e −2 em outro (rolado na criação)
//   hpPerLevel n                 HP extra a cada nível (inclusive o 1º, que já vem da tabela)
//   slots [{kind, rank}]         slots extras de Magia/Técnica
//   — só em habilidade de CLASSE (precisam de escolha na criação):
//   ctrl {n, maxEls}             +1 Controle por ponto, em até maxEls elementos
//   resist {n}                   +1 resistência (só afinidade) em n elementos diferentes
//   extraWeaponMasteries n       maestrias de arma a mais
//   masteryUp true               1 maestria de arma escolhida começa no Nível 2
// =========================================================================

const BW_FX_TYPES = [
  { key: 'attrs', label: '💪 Atributos', scope: 'all', make: () => ({}) },
  { key: 'superior', label: '💠 Elemento Superior', scope: 'all', make: () => [{ name: '', control: 0, affinity: 'Neutro' }] },
  { key: 'advantage', label: '🌟 Vantagem', scope: 'all', make: () => '' },
  { key: 'socialPoints', label: '🗣️ Pontos Sociais', scope: 'all', make: () => 1 },
  { key: 'socialFixed', label: '🔒 Social Fixo', scope: 'all', make: () => ({ Aparencia: -5 }) },
  { key: 'attrSwing', label: '🎲 +2/−2 Aleatório', scope: 'all', make: () => true },
  { key: 'hpPerLevel', label: '❤️ HP por Nível', scope: 'all', make: () => 1 },
  { key: 'slots', label: '📦 Slots Extras', scope: 'all', make: () => [{ kind: 'spell', rank: 'E' }] },
  { key: 'ctrl', label: '🔮 Controle à Escolha', scope: 'class', make: () => ({ n: 1, maxEls: 1 }) },
  { key: 'resist', label: '🛡️ Resistência à Escolha', scope: 'class', make: () => ({ n: 1 }) },
  { key: 'extraWeaponMasteries', label: '⚔️ Maestrias de Arma Extras', scope: 'class', make: () => 2 },
  { key: 'masteryUp', label: '⬆️ Maestria de Arma no Nv 2', scope: 'class', make: () => true }
];
const BW_FX_ATTRS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
const BW_FX_SOCIAL = { Labia: 'Lábia', Enganacao: 'Enganação', Intimidacao: 'Intimidação', Aparencia: 'Aparência', Psique: 'Psique' };
const BW_FX_AFFINITIES = ['Fraqueza', 'Neutro', 'Meia-Resistência', 'Resistência (Re)', 'Resistência Superior (Rs)', 'Nulificação (Nl)', 'Absorção (Ab)'];

// ---------- leitura ----------
function bwFxOfSkill(sk) {
  return sk && sk.mechanics && typeof sk.mechanics === 'object' ? sk.mechanics : {};
}
function bwFxOfRace(obj) {
  const fx = obj?.mechanicalData?.effects;
  return fx && typeof fx === 'object' ? fx : {};
}

// Junta os efeitos "fixos" (sem escolha) de várias fontes
function bwMergeStaticFx(list) {
  const out = { attrs: {}, superior: [], advantages: [], socialPoints: 0, socialFixed: {}, attrSwing: false, hpPerLevel: 0, slots: [] };
  list.forEach(fx => {
    if (!fx) return;
    Object.entries(fx.attrs || {}).forEach(([k, v]) => { if (BW_FX_ATTRS.includes(k)) out.attrs[k] = (out.attrs[k] || 0) + (Number(v) || 0); });
    (Array.isArray(fx.superior) ? fx.superior : []).forEach(s => { if (s && String(s.name || '').trim()) out.superior.push({ name: String(s.name).trim(), control: Number(s.control) || 0, affinity: s.affinity || 'Neutro' }); });
    if (String(fx.advantage || '').trim()) out.advantages.push(String(fx.advantage).trim());
    out.socialPoints += Number(fx.socialPoints) || 0;
    Object.entries(fx.socialFixed || {}).forEach(([k, v]) => { if (BW_FX_SOCIAL[k] !== undefined) out.socialFixed[k] = Number(v) || 0; });
    if (fx.attrSwing) out.attrSwing = true;
    out.hpPerLevel += Number(fx.hpPerLevel) || 0;
    (Array.isArray(fx.slots) ? fx.slots : []).forEach(sl => { if (sl && /^(spell|tech)$/.test(sl.kind) && /^[FEDCBAS]$/.test(sl.rank)) out.slots.push({ kind: sl.kind, rank: sl.rank }); });
  });
  return out;
}

// Efeitos de raça na criação: raça original (Morto-Vivo) + raça + sub-raça + habilidade racial escolhida
function getRaceFxSources(races, raceChoiceSkill) {
  const list = [];
  if (races?.undead && races.baseRaceObj) list.push(bwFxOfRace(races.baseRaceObj));
  if (races?.raceObj) list.push(bwFxOfRace(races.raceObj));
  if (races?.subraceObj) list.push(bwFxOfRace(races.subraceObj));
  if (raceChoiceSkill) list.push(bwFxOfSkill(raceChoiceSkill));
  return list;
}

// ---------- formulário guiado (editor do livro) ----------
function bwFxEnsure(owner, key) {
  if (!owner) return {};
  if (!owner[key] || typeof owner[key] !== 'object') owner[key] = {};
  return owner[key];
}

function bwFxAdd(fx, key) {
  const t = BW_FX_TYPES.find(x => x.key === key);
  if (!t || !fx) return;
  if (key === 'superior' || key === 'slots') {
    fx[key] = [...(Array.isArray(fx[key]) ? fx[key] : []), ...t.make()];
  } else if (fx[key] === undefined) fx[key] = t.make();
}

function bwFxRemove(fx, key) { if (fx) delete fx[key]; }

function bwFxSet(obj, key, value) { if (obj) obj[key] = value; }

function bwFxRow(label, inner, removeCall) {
  return `
    <div class="bw-fx-row">
      <span class="bw-fx-label">${label}</span>
      <div class="bw-fx-body">${inner}</div>
      <button type="button" onclick="${removeCall}" class="bw-fx-del" aria-label="Remover efeito ${esc(label.replace(/^\S+\s/, ''))}" title="Remover efeito">✕</button>
    </div>`;
}

// expr: expressão JS que devolve o objeto de efeitos (já garantido) • rerender: chamada para redesenhar
function renderFxEditor(fx, expr, scope, rerender) {
  fx = fx || {};
  const types = BW_FX_TYPES.filter(t => t.scope === 'all' || scope === 'class');
  const num = (sub, key, v, extra = '') => `<input type="number" value="${Number(v) || 0}" ${extra} onchange="bwFxSet(${sub}, '${key}', Number(this.value) || 0)" class="sheet-input w-14 text-center" aria-label="${key}" />`;
  const rows = [];
  const rm = (key) => `bwFxRemove(${expr}, '${key}'); ${rerender}`;
  if (fx.attrs) rows.push(bwFxRow('💪 Atributos', BW_FX_ATTRS.map(k => `<label class="bw-fx-mini">${k}${num(`bwFxEnsure(${expr}, 'attrs')`, k, fx.attrs[k])}</label>`).join(''), rm('attrs')));
  if (Array.isArray(fx.superior)) {
    rows.push(bwFxRow('💠 Elemento Superior', `${fx.superior.map((s, i) => `
      <span class="bw-fx-item">
        <input type="text" value="${esc(s.name || '')}" placeholder="Ex.: Energia Negativa" onchange="bwFxSet(${expr}.superior[${i}], 'name', this.value)" class="sheet-input w-36" aria-label="Nome do elemento superior" />
        <label class="bw-fx-mini">Ctrl${num(`${expr}.superior[${i}]`, 'control', s.control)}</label>
        <select onchange="bwFxSet(${expr}.superior[${i}], 'affinity', this.value)" class="sheet-input text-[11px]" aria-label="Afinidade">${BW_FX_AFFINITIES.map(a => `<option ${a === (s.affinity || 'Neutro') ? 'selected' : ''}>${a}</option>`).join('')}</select>
        <button type="button" onclick="${expr}.superior.splice(${i}, 1); ${rerender}" class="bw-fx-del" aria-label="Remover este elemento">−</button>
      </span>`).join('')}
      <button type="button" onclick="bwFxAdd(${expr}, 'superior'); ${rerender}" class="bw-fx-add">＋ elemento</button>`, rm('superior')));
  }
  if (fx.advantage !== undefined) rows.push(bwFxRow('🌟 Vantagem', `<input type="text" list="bw-fx-adv-list" value="${esc(fx.advantage || '')}" placeholder="Nome da vantagem" onchange="bwFxSet(${expr}, 'advantage', this.value)" class="sheet-input w-48" aria-label="Vantagem" />`, rm('advantage')));
  if (fx.socialPoints !== undefined) rows.push(bwFxRow('🗣️ Pontos Sociais', `${num(expr, 'socialPoints', fx.socialPoints, 'min="0"')}<small>o jogador distribui (máx. +6)</small>`, rm('socialPoints')));
  if (fx.socialFixed) rows.push(bwFxRow('🔒 Social Fixo', Object.keys(BW_FX_SOCIAL).map(k => `<label class="bw-fx-mini">${BW_FX_SOCIAL[k]}<input type="text" value="${fx.socialFixed[k] ?? ''}" placeholder="—" onchange="const o = bwFxEnsure(${expr}, 'socialFixed'); if (this.value.trim() === '') delete o['${k}']; else o['${k}'] = Number(this.value) || 0;" class="sheet-input w-12 text-center" aria-label="${BW_FX_SOCIAL[k]} fixo" /></label>`).join('') + '<small>vazio = livre</small>', rm('socialFixed')));
  if (fx.attrSwing) rows.push(bwFxRow('🎲 +2/−2 Aleatório', '<small>+2 em 1 atributo aleatório e −2 em outro, rolado na criação</small>', rm('attrSwing')));
  if (fx.hpPerLevel !== undefined) rows.push(bwFxRow('❤️ HP por Nível', `${num(expr, 'hpPerLevel', fx.hpPerLevel)}<small>a cada nível subido (o do Nv 1 fica na tabela de atributos)</small>`, rm('hpPerLevel')));
  if (Array.isArray(fx.slots)) {
    rows.push(bwFxRow('📦 Slots Extras', `${fx.slots.map((sl, i) => `
      <span class="bw-fx-item">
        <select onchange="bwFxSet(${expr}.slots[${i}], 'kind', this.value)" class="sheet-input text-[11px]" aria-label="Tipo de slot"><option value="spell" ${sl.kind === 'spell' ? 'selected' : ''}>Magia</option><option value="tech" ${sl.kind === 'tech' ? 'selected' : ''}>Técnica</option></select>
        <select onchange="bwFxSet(${expr}.slots[${i}], 'rank', this.value)" class="sheet-input text-[11px]" aria-label="Rank do slot">${['F', 'E', 'D', 'C', 'B', 'A', 'S'].map(r => `<option ${r === sl.rank ? 'selected' : ''}>${r}</option>`).join('')}</select>
        <button type="button" onclick="${expr}.slots.splice(${i}, 1); ${rerender}" class="bw-fx-del" aria-label="Remover este slot">−</button>
      </span>`).join('')}
      <button type="button" onclick="bwFxAdd(${expr}, 'slots'); ${rerender}" class="bw-fx-add">＋ slot</button>`, rm('slots')));
  }
  if (scope === 'class') {
    if (fx.ctrl) rows.push(bwFxRow('🔮 Controle à Escolha', `<label class="bw-fx-mini">pontos${num(`bwFxEnsure(${expr}, 'ctrl')`, 'n', fx.ctrl.n, 'min="1"')}</label><label class="bw-fx-mini">até N elementos${num(`bwFxEnsure(${expr}, 'ctrl')`, 'maxEls', fx.ctrl.maxEls, 'min="1"')}</label>`, rm('ctrl')));
    if (fx.resist) rows.push(bwFxRow('🛡️ Resistência à Escolha', `<label class="bw-fx-mini">elementos${num(`bwFxEnsure(${expr}, 'resist')`, 'n', fx.resist.n, 'min="1"')}</label><small>só afinidade, sem controle</small>`, rm('resist')));
    if (fx.extraWeaponMasteries !== undefined) rows.push(bwFxRow('⚔️ Maestrias de Arma Extras', num(expr, 'extraWeaponMasteries', fx.extraWeaponMasteries, 'min="0"'), rm('extraWeaponMasteries')));
    if (fx.masteryUp) rows.push(bwFxRow('⬆️ Maestria de Arma no Nv 2', '<small>o jogador escolhe 1 maestria de arma que começa no Nível 2</small>', rm('masteryUp')));
  }
  const free = types.filter(t => t.key === 'superior' || t.key === 'slots' || fx[t.key] === undefined || fx[t.key] === false);
  return `
    <div class="bw-fx-editor">
      ${rows.join('') || '<p class="text-[10px] text-slate-500 italic">Sem efeito automático: o app só mostra o texto.</p>'}
      <select onchange="if (this.value) { bwFxAdd(${expr}, this.value); ${rerender} }" class="sheet-input text-[11px] text-emerald-300" aria-label="Adicionar efeito mecânico">
        <option value="">＋ efeito…</option>
        ${free.map(t => `<option value="${t.key}">${t.label}</option>`).join('')}
      </select>
    </div>`;
}

// Lista de vantagens do livro para o campo "Vantagem" (datalist único no documento)
function ensureFxAdvantageDatalist() {
  let dl = document.getElementById('bw-fx-adv-list');
  if (!dl) { dl = document.createElement('datalist'); dl.id = 'bw-fx-adv-list'; document.body.appendChild(dl); }
  dl.innerHTML = getGrimoireCatalog().advantages.map(a => `<option value="${esc(a.name)}"></option>`).join('');
}

// ---------- livro salvo antigo: completa a mecânica que falta (sem apagar nada) ----------
// Copia do livro padrão embutido, por id do item (e nome da habilidade/sub-raça), só o que NÃO existe:
//   • mechanicalData inteiro, ou as chaves que faltam nele
//   • skill.mechanics que não existe (um "{}" já salvo = o Mestre tirou tudo de propósito; fica)
function getEmbeddedBookData() {
  try { return JSON.parse(document.getElementById('bits-world-database').textContent.trim()); } catch (e) { bwDiagLog('livro', 'Não consegui ler o livro embutido', e); return null; }
}

function fillMissingBookMechanics(data, def) {
  if (!data || !Array.isArray(data.sections) || !def || !Array.isArray(def.sections)) return false;
  let changed = false;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const fillMd = (target, source) => {
    if (!source?.mechanicalData) return;
    if (!target.mechanicalData || typeof target.mechanicalData !== 'object') { target.mechanicalData = clone(source.mechanicalData); changed = true; return; }
    Object.keys(source.mechanicalData).forEach(k => {
      if (!(k in target.mechanicalData)) { target.mechanicalData[k] = clone(source.mechanicalData[k]); changed = true; }
    });
  };
  const fillSkills = (tList, sList) => {
    (tList || []).forEach(sk => {
      const src = (sList || []).find(x => wizNorm(x.name) === wizNorm(sk.name));
      if (src && src.mechanics && !('mechanics' in sk)) { sk.mechanics = clone(src.mechanics); changed = true; }
    });
  };
  def.sections.forEach(dsec => {
    const sec = data.sections.find(s => s.id === dsec.id);
    if (!sec) return;
    (dsec.items || []).forEach(dit => {
      const it = (sec.items || []).find(i => i.id === dit.id);
      if (!it) return;
      fillMd(it, dit);
      fillSkills(it.skills, dit.skills);
      (it.subraces || []).forEach(sr => {
        const dsr = (dit.subraces || []).find(x => wizNorm(x.name) === wizNorm(sr.name));
        if (!dsr) return;
        fillMd(sr, dsr);
        fillSkills(sr.skills, dsr.skills);
      });
    });
  });
  return changed;
}

// ---------- verificador: texto com cara de regra que o app não aplica ----------
function verifyBookMechanics(data) {
  const out = [];
  if (!data || !Array.isArray(data.sections)) return out;
  const els = BASE_ELEMENTS_LIST.map(e => ({ id: e.id, keys: e.name.split('/').map(x => wizNorm(x)) }));
  const elOf = (name) => els.find(e => e.keys.some(k => wizNorm(name).startsWith(k)));
  const push = (sec, it, where, msg) => out.push({ sectionId: sec.id, itemId: it.id, title: it.title, where, msg });
  const raceSec = data.sections.find(s => s.id === 'racas');
  (raceSec?.items || []).forEach(it => {
    const parts = [{ obj: it, where: 'Raça', txt: `${it.stats || ''}\n${it.summary || ''}` }, ...(it.subraces || []).map(sr => ({ obj: sr, where: sr.name, txt: sr.desc || '' }))];
    parts.forEach(({ obj, where, txt }) => {
      const fx = bwFxOfRace(obj);
      const md = obj.mechanicalData || {};
      if (/hp por n[ií]vel/i.test(txt) && !fx.hpPerLevel) push(raceSec, it, where, 'Texto fala de "HP por nível", mas falta o efeito "❤️ HP por Nível".');
      if (/aleat[oó]rio/i.test(txt) && /atribut|[+−-]\s*2/i.test(txt) && !fx.attrSwing) push(raceSec, it, where, 'Texto fala de atributo aleatório (+2/−2), mas falta o efeito "🎲 +2/−2 Aleatório".');
      if (/pontos? sociais?/i.test(txt) && !fx.socialPoints) push(raceSec, it, where, 'Texto fala de pontos sociais, mas falta o efeito "🗣️ Pontos Sociais".');
      [...txt.matchAll(/(Imunidade|Resist[êe]ncia(?: Superior)?|Nulifica[çc][ãa]o|Absor[çc][ãa]o) a ([A-Za-zÀ-ú ]+?)(?=[,.;\n(]| e )/g)].forEach(m => {
        const what = m[2].trim();
        if (/dano f[ií]sico|magia|clima|veneno(s)? de contato|v[ií]rus|efeitos/i.test(what)) return; // não é elemento
        const el = elOf(what);
        if (el) {
          const step = Number(md.affinities?.[el.id]?.step) || 0;
          if (step <= 0) push(raceSec, it, where, `Texto diz "${m[0].trim()}", mas a afinidade de ${what} está Neutra/Fraqueza nos dados.`);
        } else if (!(fx.superior || []).some(s => wizNorm(s.name) === wizNorm(what))) {
          push(raceSec, it, where, `Texto diz "${m[0].trim()}": "${what}" não é elemento básico; falta o efeito "💠 Elemento Superior".`);
        }
      });
    });
  });
  const clsSec = data.sections.find(s => s.id === 'classes');
  (clsSec?.items || []).forEach(it => {
    (it.skills || []).forEach(sk => {
      if (/inata/i.test(sk.type || '')) return; // só as de escolha da criação
      const fx = bwFxOfSkill(sk);
      const d = `${sk.name} ${sk.desc || ''}`;
      const has = (k) => fx[k] !== undefined && fx[k] !== false;
      if (/\+\s*\d+\s*(de\s+)?controle/i.test(d) && !has('ctrl') && !has('superior')) push(clsSec, it, sk.name, 'Texto dá Controle, mas falta "🔮 Controle à Escolha" ou "💠 Elemento Superior".');
      if (/slot/i.test(d) && !has('slots')) push(clsSec, it, sk.name, 'Texto fala de slot, mas falta "📦 Slots Extras".');
      if (/\+\s*\d+\s*(FOR|VIT|AGI|DES|INT|MEN|CON|SOR)\b/.test(d) && !has('attrs')) push(clsSec, it, sk.name, 'Texto dá atributo, mas falta "💪 Atributos".');
      if (/resist[êe]ncia/i.test(d) && /escolh|elemento/i.test(d) && !has('resist')) push(clsSec, it, sk.name, 'Texto dá resistência a elemento, mas falta "🛡️ Resistência à Escolha".');
    });
  });
  return out;
}

function openBookMechanicsCheck() {
  const list = verifyBookMechanics(appData);
  const html = `
    <p class="text-xs text-slate-300 mb-2">Procura textos com cara de regra (ex.: "+1 HP por nível", "Imunidade a…") que não têm o efeito mecânico correspondente. Abra o item e use "⚙️ Mecânica" no editor.</p>
    ${list.length ? `<ul class="bw-diag-list">${list.map(f => `
      <li><strong>${esc(f.title)}</strong> <em>${esc(f.where)}</em><br>${esc(f.msg)}
        ${isGMMode ? `<button type="button" onclick="closeBwInfoModal(); openEditorModal('${escJs(f.sectionId)}', '${escJs(f.itemId)}')" class="bw-fx-add">✏️ Abrir no editor</button>` : ''}</li>`).join('')}</ul>`
      : '<p class="bw-wiz-ok">✅ Nenhum texto de regra sem mecânica encontrado.</p>'}`;
  openBwInfoModal('🔎 Verificar Mecânicas do Livro', html);
}
