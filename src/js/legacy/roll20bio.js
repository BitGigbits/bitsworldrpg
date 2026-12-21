// =========================================================================
// FICHA NO MOLDE DO ROLL20 (v5.4.3): Bio & Info + Inventário/Skills + Atributos
// O Bio do Roll20 ignora <style>: tudo vai em estilo inline, e as imagens
// precisam ser links https diretos. Os ícones dos elementos vêm do álbum do imgur.
// Carregado depois de roll20.js (usa r20State, r20Copy, r20SaveOpts e a janela).
// =========================================================================
const R20_ELEMENT_IMG = {
  agua: 'https://i.imgur.com/iUjQINs.png', fogo: 'https://i.imgur.com/9MYSPLS.png', terra: 'https://i.imgur.com/UwAuRkp.png',
  trovao: 'https://i.imgur.com/9QaCE8E.png', vento: 'https://i.imgur.com/pVoV6MP.png', veneno: 'https://i.imgur.com/C1GjJGi.png',
  acido: 'https://i.imgur.com/a2ApsGB.png', psiquico: 'https://i.imgur.com/sILAw3b.png', escuridao: 'https://i.imgur.com/tEvtEf0.png',
  luz: 'https://i.imgur.com/m05hh2c.png'
};
// Ordem e nomes do molde
const R20_ELEMENT_ORDER = [['agua', 'Água'], ['fogo', 'Fogo'], ['terra', 'Terra'], ['trovao', 'Trovão'], ['vento', 'Vento'], ['veneno', 'Veneno'], ['acido', 'Ácido'], ['psiquico', 'Mental'], ['escuridao', 'Escuridão'], ['luz', 'Luz']];
const R20_COMP_LEVEL = ['Leigo', 'Iniciante', 'Amador', 'Intermediário', 'Avançado'];
const R20_AFF = { N: 'Neutro', Fr: 'Fraqueza', MR: 'Meia Resistência', Rs: 'Resistência', RS: 'Resistência Superior', Nu: 'Nulo', Ab: 'Absorção' };

// Gótica primeiro; quem não tem o Office cai numa serifada clássica parecida
const R20_GOTHIC = "'Old English Text MT','UnifrakturCook','UnifrakturMaguntia','Goudy Old Style','Palatino Linotype','Book Antiqua',Georgia,serif";
const R20S = {
  page: "font-family:'Source Sans Pro','Segoe UI',Arial,sans-serif;color:#333;",
  head: "background:#f4f4f4;border:1px solid #cfcfcf;border-radius:4px;padding:9px 8px;margin:16px 0 8px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-weight:bold;font-size:11px;letter-spacing:2px;color:#555;",
  headMono: "background:#f4f4f4;border:1px solid #cfcfcf;border-radius:4px;padding:9px 8px;margin:16px 0 8px;text-align:center;font-family:'Courier New',Courier,monospace;font-style:italic;font-size:12px;letter-spacing:.5px;color:#333;",
  table: 'width:100%;border-collapse:collapse;border:1px solid #ddd;',
  infoTd: "border:1px solid #ddd;padding:7px 8px;font-size:15px;font-family:'Source Sans Pro','Segoe UI',Arial,sans-serif;",
  th: 'border:1px solid #ddd;padding:8px;text-align:left;font-size:12px;font-family:Arial,Helvetica,sans-serif;',
  td: 'border:1px solid #ddd;padding:8px;font-size:12px;font-family:Arial,Helvetica,sans-serif;vertical-align:top;line-height:1.45;',
  elTd: 'border:1px solid #ddd;padding:7px 8px;font-size:12px;font-family:Arial,Helvetica,sans-serif;',
  elName: `border:1px solid #ddd;padding:7px 8px;font-family:${R20_GOTHIC};font-weight:bold;font-size:13px;`,
  note: 'font-family:Arial,Helvetica,sans-serif;font-style:italic;font-size:12px;color:#333;margin:8px 0;',
  text: 'font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#333;line-height:1.5;'
};

// ---------------------------------------------------------------- utilidades puras
function r20Mod(n) { const v = Number(n) || 0; return (v >= 0 ? '+' : '') + v; }
function r20Html(s) { return esc(String(s ?? '').trim()).replace(/\r?\n/g, '<br>'); }
function r20Head(title, mono) { return `<div style="${mono ? R20S.headMono : R20S.head}">${esc(title)}</div>`; }
function r20Named(list) { return (list || []).filter(x => String(x?.name || '').trim() || String(x?.desc || '').trim()); }
function r20Norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
function r20Rank(x) { return String(x?.rank || '').trim().toUpperCase(); }
// "Nome |E|", ou só o rank quando a habilidade não tem nome
function r20NameRank(x) {
  const name = String(x?.name || '').trim();
  const rk = r20Rank(x);
  if (!name) return esc(rk);
  return `${esc(name)}${rk && !r20HasRankTag(name) ? ` |${esc(rk)}|` : ''}`;
}
// O nome já traz o rank ("Golpeador |F|", "Kan (Rank F)")? Então não repete.
function r20HasRankTag(name) { return /\|\s*[A-Z+\-]{1,3}\s*\|\s*$|\(\s*rank\s+[A-Z+\-]{1,3}\s*\)\s*$/i.test(String(name || '')); }

function r20AffAbbr(aff) {
  const a = String(aff || 'Neutro');
  if (/absor/i.test(a)) return 'Ab';
  if (/nul/i.test(a)) return 'Nu';
  if (/superior/i.test(a)) return 'RS';
  if (/meia/i.test(a)) return 'MR';
  if (/resist/i.test(a)) return 'Rs';
  if (/fraq/i.test(a)) return 'Fr';
  return 'N';
}

// Número no jeito brasileiro: "1.500" = 1500 · "2,5" = 2.5 · "1.500,75" = 1500.75 · "10.5" = 10.5
function r20ParseBR(raw) {
  let t = String(raw ?? '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(t)) return null;
  const neg = t.startsWith('-');
  t = t.replace(/-/g, '');
  const c = t.lastIndexOf(',');
  const d = t.lastIndexOf('.');
  if (c > -1 && d > -1) {
    const dec = c > d ? ',' : '.';
    t = t.split(dec === ',' ? '.' : ',').join('').replace(dec, '.');
  } else if (c > -1) {
    t = (t.match(/,/g).length > 1) ? t.replace(/,/g, '') : t.replace(',', '.');
  } else if (d > -1) {
    if (t.match(/\./g).length > 1 || /^\d{1,3}\.\d{3}$/.test(t)) t = t.replace(/\./g, '');
  }
  const n = parseFloat(t);
  return isNaN(n) ? null : (neg ? -n : n);
}

function r20IsEmoji(s) { return /\p{Extended_Pictographic}/u.test(s) && [...s].length <= 8; }

// Link de imagem para o Roll20: tem que ser https e apontar direto para a imagem.
// Devolve { url, problem } — problem: 'embedded' | 'album' | 'notlink' | 'maybe' | ''
const R20_IMG_HOSTS = /^(i\.imgur\.com|files\.d20\.io|s3\.amazonaws\.com|cdn\.discordapp\.com|media\.discordapp\.net|[\w-]+\.googleusercontent\.com|i\.ibb\.co|i\.postimg\.cc)$/i;
function r20ImgLink(raw) {
  let s = String(raw || '').trim();
  if (!s) return { url: '', problem: '' };
  if (/^(data:|idb:|blob:)/i.test(s) || (typeof isImageIcon === 'function' && isImageIcon(s) && !/^https?:\/\//i.test(s))) return { url: '', problem: 'embedded' };
  if (!/^https?:\/\//i.test(s)) return { url: '', problem: 'notlink' };
  s = s.replace(/^http:\/\//i, 'https://'); // o Roll20 é https: imagem http é bloqueada
  if (/^https:\/\/(www\.|m\.)?imgur\.com\/(a|gallery|t)\//i.test(s)) return { url: '', problem: 'album' };
  const page = s.match(/^https:\/\/(?:www\.|m\.)?imgur\.com\/([A-Za-z0-9]{5,8})(?:[?#].*)?$/i);
  if (page) return { url: `https://i.imgur.com/${page[1]}.png`, problem: '' };
  let host = '';
  try { host = new URL(s).hostname; } catch (e) { return { url: '', problem: 'notlink' }; }
  const direct = /\.(png|jpe?g|gif|webp|svg|avif)(\?.*)?$/i.test(s) || R20_IMG_HOSTS.test(host);
  return { url: s, problem: direct ? '' : 'maybe' };
}

// Coletor de avisos de uma geração
function r20NewIssues() {
  const map = { embedded: [], album: [], notlink: [], maybe: [] };
  return { map, add(kind, what) { if (map[kind] && !map[kind].includes(what)) map[kind].push(what); } };
}

// Ícone de habilidade: link direto vira <img>; emoji vira texto; o resto entra nos avisos
function r20SkillIcon(icon, issues, who) {
  const i = String(icon || '').trim();
  if (!i) return '';
  const link = r20ImgLink(i);
  if (link.url) {
    if (link.problem) issues.add(link.problem, who);
    return `<img src="${esc(link.url)}" alt="" width="48" height="48" style="width:48px;height:48px;object-fit:contain;">`;
  }
  if (link.problem === 'notlink') {
    if (r20IsEmoji(i)) return `<span style="font-size:30px;">${esc(i)}</span>`;
    issues.add('notlink', who);
    return '';
  }
  issues.add(link.problem, who);
  return '';
}

function r20PortraitSrc(s, issues) {
  const own = r20ImgLink(s.r20?.portraitUrl);
  if (own.url) { if (own.problem) issues.add(own.problem, 'Retrato'); return own.url; }
  if (own.problem) { issues.add(own.problem, 'Retrato (link colado)'); }
  const p = r20ImgLink(s.portrait);
  if (p.url) { if (p.problem) issues.add(p.problem, 'Retrato'); return p.url; }
  if (p.problem && p.problem !== 'notlink') issues.add(p.problem, 'Retrato');
  return '';
}

// Altura: campo próprio; fichas antigas guardavam "22 anos • 1,78m" em Idade
function r20Height(info) {
  if (String(info.height || '').trim()) return info.height;
  const m = String(info.age || '').match(/\d+(?:[.,]\d+)?\s*m\b/i);
  return m ? m[0].replace(/\s+/g, '') : '';
}

// ---------------------------------------------------------------- regras do livro
function r20FindClass(s) {
  const cat = getGrimoireCatalog();
  const n = r20Norm(s.info.mainClass);
  if (!n) return null;
  return cat.classes.find(c => r20Norm(c.title) === n) || null;
}

// Deslocamento base da raça (a sub-raça vale, se tiver o dela). { value, why }
function r20RaceBaseDL(s) {
  try {
    const r = findSheetRaces(s);
    if (!r.raceObj) return { value: '', why: s.info.race ? `Raça "${s.info.race}" não está no livro` : 'Sem raça na ficha' };
    if (r.undead && !r.effectiveRace) return { value: '', why: `Morto-Vivo sem a raça original na ficha (escreva como "Morto-Vivo (Humano)")` };
    const v = getRaceBaseSpeedM(r.effectiveRace, r.undead ? null : r.subraceObj); // Morto-Vivo herda da raça original
    return v === null ? { value: '', why: `A raça "${r.effectiveRace.title}" não tem deslocamento base no livro` } : { value: v, why: '' };
  } catch (e) { return { value: '', why: 'Não foi possível ler o livro' }; }
}

// DEF/ESQ/PP: esquerda = base (classe/raça + atributo, sem equipamento nem habilidades); direita = total da ficha
function r20BaseStats(s) {
  const out = { def: null, esq: null, pp: null, why: [] };
  try {
    // Mesma regra da criação (computeSecondaryStats): ,5 não arredonda e modificador negativo tira
    const cls = r20FindClass(s);
    const st = computeSheetBaseSecondary(s, cls);
    if (cls) { out.def = st.def; out.esq = st.esq; }
    else out.why.push(s.info.mainClass ? `classe "${s.info.mainClass}" não está no livro` : 'ficha sem classe');
    const race = findSheetRaces(s).raceObj;
    if (st.pp !== null) out.pp = st.pp;
    else out.why.push(race ? `raça "${race.title}" sem PP base no livro` : (s.info.race ? `raça "${s.info.race}" não está no livro` : 'ficha sem raça'));
  } catch (e) { out.why.push('não foi possível ler o livro'); }
  return out;
}

function r20MasteryMax(m) {
  return m.maxExp !== undefined && m.maxExp !== '' ? m.maxExp : ({ 0: 75, 1: 350, 2: 700, 3: 2100, 4: 2100 }[Number(m.level)] || 350);
}
// Bônus de maestria = acerto/dano (Nv1 = "Efeitos.")
function r20MasteryBonus(level) {
  const b = getMasteryBonusFromLevel(Number(level) || 0);
  return b ? `${r20Mod(b)}/${r20Mod(b)}` : 'Efeitos.';
}
function r20CompLevel(level) {
  const lv = Number(level);
  return Number.isFinite(lv) ? R20_COMP_LEVEL[Math.max(0, Math.min(4, Math.floor(lv)))] : '?';
}
// Quantidade igual à usada no cálculo de peso (vazio/0/negativo = 0)
function r20Qty(it) { return Math.max(0, Number(it?.qty) || 0); }

// ---------------------------------------------------------------- montagem
// Tabela "Rank | Descrição" (com ícone opcional numa coluna à esquerda)
function r20SkillTable(rows, issues, opts = {}) {
  const icons = r20State.skillIcons;
  const w = opts.narrow ? 'width:75%;' : 'width:100%;';
  const body = rows.map(r => `<tr>${icons ? `<td style="${R20S.td}width:56px;text-align:center;vertical-align:middle;">${r.blank ? '' : r20SkillIcon(r.icon, issues, r.who || 'Habilidade sem nome')}</td>` : ''}<td style="${R20S.td}width:${opts.firstW || '22%'};">${r.left}</td><td style="${R20S.td}">${r.right}</td></tr>`).join('');
  const head = `<tr>${icons ? `<th style="${R20S.th}"></th>` : ''}<th style="${R20S.th}"><u><b>${esc(opts.h1 || 'Rank')}</b></u></th><th style="${R20S.th}"><u><b>${esc(opts.h2 || 'Descrição')}</b></u></th></tr>`;
  return `<table style="border-collapse:collapse;border:1px solid #ddd;${w}">${head}${body}</table>`;
}
// Linhas vazias para completar o molde (o jogador preenche no Roll20)
function r20Blank(n) { return Array.from({ length: Math.max(0, n) }, () => ({ left: '&nbsp;', right: '&nbsp;', blank: true })); }

function r20ElementTable(cols, widthPct) {
  const icon = c => c.img ? `<img src="${esc(c.img)}" alt="" width="40" height="40" style="width:40px;height:40px;">` : `<span style="font-size:30px;">${esc(c.emoji || '💠')}</span>`;
  return `<table style="width:${widthPct}%;border-collapse:collapse;border:1px solid #ddd;table-layout:fixed;">
<tr>${cols.map(c => `<td style="${R20S.elTd}">${icon(c)}</td>`).join('')}</tr>
<tr>${cols.map(c => `<td style="${R20S.elName}">${esc(c.name)}</td>`).join('')}</tr>
<tr>${cols.map(c => `<td style="${R20S.elTd}"><i>${r20AffAbbr(c.aff)}</i></td>`).join('')}</tr>
<tr>${cols.map(c => `<td style="${R20S.elTd}">${r20Mod(c.ctrl)}</td>`).join('')}</tr>
</table>`;
}

function r20BuildBio(s = playerSheet, issues = r20NewIssues()) {
  const i = s.info;
  const out = [];
  const portrait = r20State.portrait ? r20PortraitSrc(s, issues) : '';

  // ---- Informações Básicas ----
  const info = [
    ['Raça', [i.race, i.subrace].filter(Boolean).join(' • ')], ['Classe', i.mainClass], ['Subclasses', i.subclasses], ['Sexo', i.sex],
    ['Altura', r20Height(i)], ['Peso', i.weight], ['Personalidade', i.personality]
  ];
  const infoTable = rows => `<table style="${R20S.table}">${rows.map(([k, v]) => `<tr><td style="${R20S.infoTd}"><b><u>${esc(k)}:</u></b> ${r20Html(v)}</td></tr>`).join('')}</table>`;
  if (portrait) {
    out.push(`<table style="width:100%;border-collapse:collapse;"><tr><td style="width:230px;vertical-align:top;padding:0 10px 8px 0;"><img src="${esc(portrait)}" alt="" width="220" style="width:220px;max-width:220px;"></td><td style="vertical-align:top;padding:0;">${r20Head('Informações Básicas')}</td></tr></table>`);
  } else out.push(r20Head('Informações Básicas'));
  out.push(infoTable(info));

  // ---- Ancestralidade ----
  out.push(r20Head('Ancestralidade'));
  out.push(infoTable([['Trabalho', i.work], ['Vínculos', i.bond], ['Locais', i.places], ['Objetivos', i.goals]]));

  // ---- Afinidades Elementais ----
  out.push(r20Head('Afinidades Elementais'));
  out.push(r20ElementTable(R20_ELEMENT_ORDER.map(([id, name]) => ({ img: R20_ELEMENT_IMG[id], name, aff: s.elements?.[id]?.affinity, ctrl: s.elements?.[id]?.control })), 100));
  // Elementos superiores: tabela própria logo abaixo (não aperta a principal)
  const sups = (s.superiorElements || []).filter(x => String(x.name || '').trim());
  if (sups.length) {
    const cols = sups.map(x => {
      const link = r20ImgLink(x.icon);
      if (link.url && link.problem) issues.add(link.problem, `Elemento ${x.name}`);
      if (!link.url && link.problem && link.problem !== 'notlink') issues.add(link.problem, `Elemento ${x.name}`);
      const txt = String(x.icon || '').trim();
      return { img: link.url, emoji: !link.url && r20IsEmoji(txt) ? txt : '💠', name: x.name, aff: x.affinity, ctrl: x.control };
    });
    out.push(`<div style="height:8px;"></div>${r20ElementTable(cols, Math.min(100, cols.length * 10))}`);
  }
  // Afinidade física: só aparece quando não é Neutra
  const fis = r20AffAbbr(s.elements?.fisico?.affinity);
  if (fis !== 'N') out.push(`<p style="${R20S.note}">Físico: <b>${fis}</b> (${R20_AFF[fis]})</p>`);
  out.push(`<p style="${R20S.note}">N = Neutro; Fr = Fraqueza; MR = Meia Res; Rs = Resistência; RS = Res Sup; Nu = Nulo; Ab = Absorção.</p>`);
  out.push(`<p style="${R20S.note}">Possui algum elemento superior? Adicione na tabela, você pode falar com o mestre caso não saiba</p>`);

  // ---- Habilidades de Raça e Classe ----
  out.push(r20Head('Habilidades de Raça e Classe'));
  const rc = [...r20Named(s.raceSkills), ...r20Named(s.classSkills)].map(x => ({ icon: x.icon, who: x.name, left: r20NameRank(x), right: r20Html(x.desc) || '-' }));
  out.push(r20SkillTable(rc.length ? rc : [{ left: 'E', right: '-', blank: true }, { left: 'C', right: '-', blank: true }, { left: 'D', right: '-', blank: true }], issues, { firstW: '18%' }));

  // ---- Vantagens de Personagem ----
  out.push(r20Head('Vantagens de Personagem'));
  const adv = r20Named(s.advantages).map(x => ({ icon: x.icon, who: x.name, left: esc(x.name || ''), right: r20Html(x.desc) }));
  out.push(r20SkillTable([...adv, ...r20Blank(adv.length ? 1 : 2)], issues, { h1: 'Nome', narrow: true, firstW: '22%' }));

  // ---- Competências ----
  out.push(r20Head('Competências'));
  const comps = (s.competencies || []).filter(c => String(c.name || '').trim());
  out.push(`<ol style="${R20S.text}margin:6px 0;padding-left:22px;">${(comps.length ? comps : [{ name: 'Perícia 1', level: '?' }]).map(c => `<li>${esc(c.name)} ${esc(c.level ?? '')} - Nível ${esc(r20CompLevel(c.level))}</li>`).join('')}</ol>`);

  // ---- Maestrias e Treinos ----
  out.push(r20Head('Maestrias e Treinos'));
  out.push(`<p style="${R20S.note}text-align:center;">A tabela abaixo é para contabilizar treinamentos e maestria do jogo, não apenas para as armas. Adicione mais linhas conforme for treinando novas habilidades. Anote apenas o necessário.</p>`);
  const mRows = (s.masteries || []).filter(m => String(m.name || '').trim()).map(m => [`${m.name} ${Number(m.level) || 0}`, `${Number(m.exp) || 0} / ${r20MasteryMax(m)}`, r20MasteryBonus(m.level)]);
  // Treinos: Skill mostra o rank ("Righteous Deed |E|"); os outros mostram o nível, se tiver
  const tRows = (s.trainings || []).filter(x => String(x.name || '').trim()).map(x => {
    const lv = Number(x.level) || 0;
    const name = x.category === 'skill' ? `${x.name}${r20Rank(x) ? ` |${r20Rank(x)}|` : ''}` : `${x.name}${lv ? ` ${lv}` : ''}`;
    return [name, `${Number(x.exp) || 0} / ${x.maxExp ?? '?'}`, x.category === 'arma' ? r20MasteryBonus(lv) : ''];
  });
  const allM = [...mRows, ...tRows];
  out.push(`<table style="border-collapse:collapse;border:1px solid #ddd;width:75%;"><tr><th style="${R20S.th}"><i><b>Maestria/Treino</b></i></th><th style="${R20S.th}"><u><b>EXP</b></u></th><th style="${R20S.th}"><i><b>Bônus</b></i></th></tr>${(allM.length ? allM : [['Categoria de Arma 1', '0 / ?', 'Efeitos.']]).map(r => `<tr>${r.map((c, k) => `<td style="${R20S.td}${k === 0 ? 'width:55%;' : ''}">${esc(c) || '&nbsp;'}</td>`).join('')}</tr>`).join('')}</table>`);

  return `<div style="${R20S.page}">${out.join('\n')}</div>`;
}

function r20BuildExtras(s = playerSheet, issues = r20NewIssues()) {
  const inv = s.inventoryData || {};
  const out = [];

  // ---- Inventário ----
  out.push(r20Head('Inventário', true));
  out.push(`<p style="${R20S.note}text-align:center;">As mochilas normalmente são mágicas, então pode desconsiderar tamanho dos objetos, apenas seu peso em kg. Se pegar outras mochilas, crie uma nova tabela.</p>`);
  const free = (inv.freeItems || []).filter(it => String(it.name || '').trim());
  if (free.length) {
    out.push(`<div style="${R20S.text}text-align:center;">${free.map(it => {
      const q = it.qty === '' || it.qty === undefined || it.qty === null ? 1 : r20Qty(it);
      return `<p style="margin:6px 0;">x${q} ${esc(it.name)}${String(it.notes || '').trim() ? ` - ${r20Html(it.notes)}` : ''}${it.durability ? ` - ${esc(it.durability)} DR` : ''}</p>`;
    }).join('')}</div>`);
  }
  const bagTable = items => `<table style="${R20S.table}"><tr><th style="${R20S.th}width:26%;"><i><b>Item</b></i></th><th style="${R20S.th}"><i><b>Descrição</b></i></th><th style="${R20S.th}width:22%;"><i><b>Peso</b></i></th></tr>${[
    ...items.map(it => {
      const q = r20Qty(it);
      const w = r20ParseBR(it.weight);
      return [`${q !== 1 ? `x${q} ` : ''}${it.name}`, [it.notes, it.durability ? `${it.durability} DR` : ''].filter(x => String(x || '').trim()).join(' - '), w === null ? '' : `${Math.round(Math.max(0, w) * q * 100) / 100} kg`];
    }),
    ...Array.from({ length: Math.max(0, 4 - items.length) }, () => ['', '', ''])
  ].map(r => `<tr>${r.map(c => `<td style="${R20S.td}">${r20Html(c) || '&nbsp;'}</td>`).join('')}</tr>`).join('')}</table>`;
  const cap = calcCarryCapacityKg(s);
  out.push(`<p style="${R20S.text}text-align:center;margin:14px 0 6px;"><b>Capacidade da Mochila:</b><br>${esc(cap.usedKg)} de ${esc(cap.maxKg)} kilos.${cap.overloaded ? ' <b>(sobrecarga)</b>' : ''}</p>`);
  out.push(bagTable((inv.weightedItems || []).filter(it => String(it.name || '').trim())));
  (inv.extraBags || []).forEach(b => {
    const items = (b.items || []).filter(it => String(it.name || '').trim());
    const max = r20ParseBR(b.maxWeight);
    out.push(`<p style="${R20S.text}text-align:center;margin:14px 0 6px;"><b>${esc(b.name || 'Mochila extra')}:</b><br>${esc(calcExtraBagWeightKg(b))}${max !== null ? ` de ${esc(max)}` : ''} kilos.</p>`);
    out.push(bagTable(items));
  });
  out.push('<hr style="border:0;border-top:1px solid #ddd;margin:16px 0;">');

  // ---- Skills ----
  const skillRows = (list, isSpell) => r20Named(list).map(x => {
    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    const costs = [has(x.costMP) ? `Custo de MP: ${esc(x.costMP)}` : '', has(x.costPA) ? `Custo de PA: ${esc(x.costPA)}` : ''].filter(Boolean).join(' &nbsp;');
    const elem = isSpell && x.element && x.element !== 'Neutro' ? ` <i>(${esc(x.element)})</i>` : '';
    const title = String(x.name || '').trim() ? `${esc(String(x.name).trim())}${elem}<br><br>` : (elem ? `${elem}<br><br>` : '');
    return {
      icon: x.icon, who: x.name,
      left: esc(r20Rank(x)),
      right: `${title}${r20Html(x.desc)}${costs ? `<br><br>${costs}` : ''}${String(x.sources || '').trim() ? `<br><br>(${esc(x.sources)})` : ''}`
    };
  });
  const sp = skillRows(s.spells, true);
  out.push(r20Head('Skills - Slots Mágicos', true));
  out.push(r20SkillTable([...sp, ...r20Blank(Math.max(1, 3 - sp.length))], issues, { firstW: '12%' }));
  const tc = skillRows(s.techniques, false);
  out.push(r20Head('Skills - Slots de Técnica', true));
  out.push(r20SkillTable([...tc, ...r20Blank(Math.max(1, 3 - tc.length))], issues, { firstW: '12%', narrow: !tc.length }));

  // ---- Habilidades Fonte ----
  out.push(r20Head('Habilidades Fonte', true));
  const src = r20Named(s.sourceSkills);
  out.push(src.length
    ? src.map(x => {
      const ic = r20State.skillIcons ? r20SkillIcon(x.icon, issues, x.name || 'Fonte sem nome') : '';
      const name = String(x.name || '').trim() ? `${r20NameRank({ name: x.name, rank: r20Rank(x) || 'F' })} - ` : '';
      return `<p style="${R20S.text}margin:8px 0;">${ic ? `${ic} ` : ''}${name}${r20Html(x.desc)}</p>`;
    }).join('')
    : `<p style="${R20S.text}">&nbsp;</p>`);

  return `<div style="${R20S.page}">${out.join('\n')}</div>`;
}

// ---------------------------------------------------------------- NPC (uma folha só)
// NPC tem só o Bio & Info: o que no jogador vai para as notas (inventário, skills criadas)
// entra aqui, mais enxuto e no formato da ficha. Molde: Bio & Info com retrato →
// Informações Básicas → Ancestralidade (Trabalho) → Afinidades → Habilidades → Competências → Inventário.
function r20BuildNpc(s = playerSheet, issues = r20NewIssues()) {
  const i = s.info;
  const out = [];
  const portrait = r20State.portrait ? r20PortraitSrc(s, issues) : '';
  const infoTable = rows => `<table style="${R20S.table}">${rows.map(([k, v]) => `<tr><td style="${R20S.infoTd}"><b><u>${esc(k)}:</u></b> ${r20Html(v)}</td></tr>`).join('')}</table>`;

  out.push(r20Head('Bio & Info'));
  if (portrait) out.push(`<p style="text-align:center;margin:0 0 8px;"><img src="${esc(portrait)}" alt="" width="220" style="width:220px;max-width:220px;"></p>`);

  out.push(r20Head('Informações Básicas'));
  out.push(infoTable([
    ['Raça', [i.race, i.subrace].filter(Boolean).join(' • ')], ['Classe', i.mainClass], ['Subclasses', i.subclasses], ['Sexo', i.sex],
    ['Altura', r20Height(i)], ['Peso', i.weight], ['Personalidade', i.personality]
  ]));

  out.push(r20Head('Ancestralidade'));
  out.push(infoTable([['Trabalho', i.work]]));

  out.push(r20Head('Afinidades Elementais'));
  const sups = (s.superiorElements || []).filter(x => String(x.name || '').trim()).map(x => {
    const link = r20ImgLink(x.icon);
    if (link.problem && link.problem !== 'notlink') issues.add(link.problem, `Elemento ${x.name}`);
    const txt = String(x.icon || '').trim();
    return { img: link.url, emoji: !link.url && r20IsEmoji(txt) ? txt : '💠', name: x.name, aff: x.affinity, ctrl: x.control };
  });
  out.push(r20ElementTable(R20_ELEMENT_ORDER.map(([id, name]) => ({ img: R20_ELEMENT_IMG[id], name, aff: s.elements?.[id]?.affinity, ctrl: s.elements?.[id]?.control })), 100));
  if (sups.length) out.push(`<div style="height:8px;"></div>${r20ElementTable(sups, Math.min(100, sups.length * 10))}`);
  const fis = r20AffAbbr(s.elements?.fisico?.affinity);
  if (fis !== 'N') out.push(`<p style="${R20S.note}">Físico: <b>${fis}</b> (${R20_AFF[fis]})</p>`);
  out.push(`<p style="${R20S.note}">N = Neutro; Fr = Fraqueza; Rs = Resistência; Nu = Nulo; Ab = Absorção.</p>`);
  out.push(`<p style="${R20S.note}">Possui algum elemento superior? Adicione na tabela, você pode falar com o mestre caso não saiba</p>`);

  // Habilidades: raça, classe, slots (criadas) e Fontes numa tabela só
  out.push(r20Head('Habilidades'));
  const has = v => v !== undefined && v !== null && String(v).trim() !== '';
  const linha = (x, extra) => {
    const nome = String(x.name || '').trim();
    const custos = [has(x.costMP) ? `MP ${esc(x.costMP)}` : '', has(x.costPA) ? `PA ${esc(x.costPA)}` : ''].filter(Boolean).join(' · ');
    const nivel = has(x.complexity) || has(x.power) ? `Complexidade ${esc(x.complexity ?? '?')} · Poder ${esc(x.power ?? '?')}` : '';
    const rodape = [custos, nivel].filter(Boolean).join(' &nbsp;|&nbsp; ');
    return {
      icon: x.icon, who: nome || 'Habilidade sem nome',
      left: esc(r20Rank(x) || extra.rank || ''),
      right: `${nome ? `<b>${esc(nome)}</b>${extra.tag ? ` <i>(${esc(extra.tag)})</i>` : ''}<br>` : ''}${r20Html(x.desc) || '-'}${rodape ? `<br><small>${rodape}</small>` : ''}`
    };
  };
  const habs = [
    ...r20Named(s.raceSkills).map(x => linha(x, { tag: 'Raça' })),
    ...r20Named(s.classSkills).map(x => linha(x, { tag: 'Classe' })),
    ...r20Named(s.techniques).map(x => linha(x, { tag: 'Técnica' })),
    ...r20Named(s.spells).map(x => linha(x, { tag: x.element && x.element !== 'Neutro' ? `Magia · ${x.element}` : 'Magia' })),
    ...r20Named(s.sourceSkills).map(x => linha(x, { tag: 'Fonte', rank: 'F' }))
  ];
  out.push(r20SkillTable(habs.length ? habs : r20Blank(2), issues, { firstW: '12%' }));

  out.push(r20Head('Competências'));
  const comps = (s.competencies || []).filter(c => String(c.name || '').trim());
  out.push(`<ol style="${R20S.text}margin:6px 0;padding-left:22px;">${(comps.length ? comps.map(c => `<li>${esc(c.name)} - Nível ${esc(r20CompLevel(c.level))}</li>`) : ['<li>Perícia 1 - Nível ?</li>']).join('')}</ol>`);

  // Inventário: todas as mochilas numa tabela (ITEM | DESCRIÇÃO | PESO/PREÇO)
  out.push(r20Head('Inventário'));
  const inv = s.inventoryData || {};
  const itens = [...(inv.freeItems || []), ...(inv.weightedItems || []), ...(inv.extraBags || []).flatMap(b => b.items || [])].filter(it => String(it.name || '').trim());
  const linhas = itens.map(it => {
    const q = it.qty === '' || it.qty === undefined || it.qty === null ? 1 : r20Qty(it);
    const w = r20ParseBR(it.weight);
    const preco = has(it.price) ? `${it.price} B$` : '';
    return [`${q !== 1 ? `x${q} ` : ''}${it.name}`, [it.notes, it.durability ? `${it.durability} DR` : ''].filter(x => String(x || '').trim()).join(' - '), [w === null ? '' : `${Math.round(Math.max(0, w) * Math.max(1, q) * 100) / 100} kg`, preco].filter(Boolean).join(' / ')];
  });
  const moedas = String(inv.coins ?? '').trim();
  out.push(`<table style="${R20S.table}"><tr><th style="${R20S.th}width:28%;"><b>ITEM</b></th><th style="${R20S.th}"><b>DESCRIÇÃO</b></th><th style="${R20S.th}width:20%;"><b>PESO/PREÇO</b></th></tr>${(linhas.length ? linhas : [['', '', ''], ['', '', '']]).map(r => `<tr>${r.map(c => `<td style="${R20S.td}">${r20Html(c) || '&nbsp;'}</td>`).join('')}</tr>`).join('')}</table>`);
  if (moedas) out.push(`<p style="${R20S.note}">BitCoins: ${esc(moedas)}</p>`);

  return `<div style="${R20S.page}">${out.join('\n')}</div>`;
}

// Valores para digitar em "Attributes & Abilities" (o Roll20 não aceita colar essa aba)
function r20AttrRows(s = playerSheet) {
  const v = s.vitals;
  const base = r20BaseStats(s);
  const coins = r20ParseBR(s.inventoryData?.coins);
  const speed = r20ParseBR(v.speed);
  const dl = r20RaceBaseDL(s);
  const sep = ['================', '================', '================'];
  return {
    rows: [
      ['Nome', s.info.name || '?', ''], ['HP', v.hpCur, v.hpMax], ['MP', v.mpCur, v.mpMax], ['Nv', s.info.level, 20], ['EXP', s.info.exp || 0, 100],
      ['================', '================', ''],
      ['B$', coins ?? 0, 'BitCoins'],
      ['ESQ', base.esq ?? v.esq, v.esq], ['DEF', base.def ?? v.def, v.def],
      ['Deslocamento', speed ?? (v.speed || ''), 'metros'], ['PP', base.pp ?? v.pp, v.pp],
      ['PA', v.paCur, v.paMax], ['PA MAX', v.paMax, v.paMax], ['PA Regen', v.paRegen, v.paRegen], ['PA Inicial', v.paInit, v.paInit],
      ...['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'].map(k => [k, calcBitsWorldModifier(s.attributes[k] ?? 5), s.attributes[k] ?? 5]),
      sep,
      ...R20_SOCIAL.map(([l, k]) => [l, Number(s.social?.[k]) || 0, '']),
      sep,
      ['Base_DL', dl.value, '']
    ],
    warnings: [
      base.why.length ? `Base de DEF/ESQ/PP: ${base.why.join('; ')}. Nesses casos a base ficou igual ao total; confira.` : '',
      dl.why ? `Base_DL: ${dl.why}. Preencha à mão.` : '',
      String(s.inventoryData?.coins ?? '').trim() && coins === null ? `B$: não entendi "${s.inventoryData.coins}" como número.` : ''
    ].filter(Boolean)
  };
}

// ---------------------------------------------------------------- janela (aba Ficha)
let r20BioCache = { bio: '', extras: '', npc: '', issues: null };

function r20IssuesText(issues) {
  const m = issues.map;
  const list = a => a.slice(0, 6).join(', ') + (a.length > 6 ? ` e mais ${a.length - 6}` : '');
  return [
    m.embedded.length ? `⚠️ Imagem salva dentro do app (o Roll20 só mostra links): ${list(m.embedded)}.` : '',
    m.album.length ? `⚠️ Link de álbum, não da imagem (abra a imagem e copie o link que termina em .png/.jpg): ${list(m.album)}.` : '',
    m.maybe.length ? `⚠️ Link que talvez não seja direto para a imagem: ${list(m.maybe)}.` : '',
    m.notlink.length && r20State.skillIcons ? `⚠️ Ícone que não é link nem emoji (ficou de fora): ${list(m.notlink)}.` : ''
  ].filter(Boolean);
}

function r20BuildBioCache() {
  const issues = r20NewIssues();
  r20BioCache = r20State.npc
    ? { bio: '', extras: '', npc: r20BuildNpc(playerSheet, issues), issues }
    : { bio: r20BuildBio(playerSheet, issues), extras: r20BuildExtras(playerSheet, issues), npc: '', issues };
  return r20BioCache;
}

// Texto puro com quebras de linha: só sai certo de um elemento que está na página
function r20HtmlToPlain(html) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:-99999px;top:0;width:800px;white-space:normal;';
  box.innerHTML = html;
  document.body.appendChild(box);
  const txt = box.innerText;
  box.remove();
  return txt;
}

// Copia como texto formatado (para colar direto no editor do Bio)
function r20CopyRich(html, okMsg) {
  const done = () => showToast(okMsg, 'success');
  const legacy = () => {
    const box = document.createElement('div');
    box.contentEditable = 'true';
    box.style.cssText = 'position:fixed;left:-99999px;top:0;background:#fff;color:#333;';
    box.innerHTML = html;
    document.body.appendChild(box);
    const range = document.createRange();
    range.selectNodeContents(box);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    sel.removeAllRanges();
    box.remove();
    if (ok) done(); else showToast('❌ Não deu para copiar: use "Código HTML".', 'error');
  };
  if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
    const plain = r20HtmlToPlain(html);
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]).then(done, legacy);
  } else legacy();
}

function r20CopyBio(part, asCode) {
  const html = r20BioCache[part];
  if (!html) return;
  const label = part === 'npc' ? 'Ficha de NPC' : part === 'bio' ? 'Bio & Info' : 'Inventário & Skills';
  if (asCode) r20Copy(html, `📋 Código HTML de "${label}" copiado.`);
  else r20CopyRich(html, `📋 "${label}" copiado! Cole no campo do Roll20 (Ctrl+V).`);
}

function r20FrameDoc(html) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#fff;}body{padding:14px;}</style></head><body>${html}</body></html>`;
}
// Acompanha a altura do conteúdo (imagens que chegam depois, largura da janela)
function r20FitFrame(f) {
  try {
    const doc = f.contentDocument;
    const win = f.contentWindow;
    if (!doc || !doc.body) return;
    const fit = () => { f.style.height = `${doc.documentElement.scrollHeight + 4}px`; };
    fit();
    // O observador precisa ser do próprio iframe: um ResizeObserver da página não vê o documento de dentro
    if (f._r20ro) f._r20ro.disconnect();
    const RO = win && win.ResizeObserver;
    if (RO) { f._r20ro = new RO(fit); f._r20ro.observe(doc.body); }
    Array.from(doc.images).forEach(im => { if (!im.complete) { im.addEventListener('load', fit); im.addEventListener('error', fit); } });
  } catch (e) { bwDiagLog('roll20', 'Não consegui ajustar a altura da prévia da ficha', e, 'info'); }
}

// Atualiza só as prévias e os avisos (não redesenha a janela: não perde o foco do campo)
function r20RefreshBio() {
  if (!document.getElementById('bw-r20-bio-frame')) return renderRoll20Export();
  r20BuildBioCache();
  [['bw-r20-bio-frame', 'bio'], ['bw-r20-extras-frame', 'extras'], ['bw-r20-npc-frame', 'npc']].forEach(([id, k]) => {
    const f = document.getElementById(id);
    if (f) f.srcdoc = r20FrameDoc(r20BioCache[k]);
  });
  const w = document.getElementById('bw-r20-bio-warn');
  if (w) {
    const lines = r20IssuesText(r20BioCache.issues);
    w.innerHTML = lines.map(esc).join('<br>');
    w.hidden = !lines.length;
  }
}

function r20SetBioOpt(key, value) {
  r20State[key] = value;
  r20SaveOpts();
  if (key === 'npc') renderRoll20Export(); // NPC troca os quadros da prévia (folha única)
  else r20RefreshBio();
}

function r20SetSheetField(path, value) {
  const s = playerSheet;
  if (path === 'portraitUrl') s.r20 = Object.assign({}, s.r20, { portraitUrl: String(value || '').trim() });
  else if (['weight', 'places'].includes(path)) s.info[path] = value;
  else return;
  if (typeof savePlayerSheet === 'function') savePlayerSheet();
  r20RefreshBio();
}

// Trocou a ficha ativa com a janela aberta: refaz tudo para a nova ficha
function r20OnSheetSwitch() {
  if (!document.getElementById('bw-r20-modal')) return;
  r20State.charName = playerSheet.info.name || '';
  renderRoll20Export();
}
