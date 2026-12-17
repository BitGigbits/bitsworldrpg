// Teste da ficha no molde do Roll20 (roll20bio.js).
// Uso: node build.mjs && node tests/roll20-bio.test.mjs
// Abre o HTML compilado num Edge/Chrome sem janela, monta fichas de teste e confere o resultado.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const HTML = path.resolve('Bits_World_RPG_Atualizado.html');
const BROWSERS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
const browser = BROWSERS.find(p => fs.existsSync(p));
if (!browser) { console.error('Nenhum Edge/Chrome encontrado.'); process.exit(2); }

const port = 9400 + Math.floor(Math.random() * 400);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'bw-r20-test-'));
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

let tabs;
for (let i = 0; i < 60 && !tabs; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); } }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => { ws.onopen = r; });
let seq = 0;
const pend = new Map();
const pageErrors = [];
ws.onmessage = e => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') pageErrors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 400));
};
const send = (method, params = {}) => new Promise(r => { const id = ++seq; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || JSON.stringify(r.result.exceptionDetails));
  return r.result.result.value;
};

await send('Runtime.enable');
await send('Page.navigate', { url: 'file:///' + HTML.replace(/\\/g, '/') });
// Espera o app e o livro carregarem (sem o catálogo, raça/classe não são encontradas)
let ready = false;
for (let i = 0; i < 80 && !ready; i++) {
  await sleep(250);
  try { ready = await ev(`typeof r20BuildBio === 'function' && typeof playerSheet === 'object' && getGrimoireCatalog().races.length > 0 && getGrimoireCatalog().classes.length > 0`); } catch { ready = false; }
}
if (!ready) { console.error('O app não carregou a tempo.'); proc.kill(); process.exit(2); }
await sleep(500);

let fails = 0;
let passes = 0;
const check = (name, ok, got) => { if (ok) passes++; else { fails++; console.log(`✗ ${name}\n    got: ${JSON.stringify(got).slice(0, 300)}`); } };

// ---------- funções puras ----------
const br = await ev(`['1.500 B$','2,5','1.500,75','10.5','19520','abc','1,500,000','-3','2.000.000'].map(r20ParseBR)`);
check('r20ParseBR (formato brasileiro)', JSON.stringify(br) === JSON.stringify([1500, 2.5, 1500.75, 10.5, 19520, null, 1500000, -3, 2000000]), br);

const links = await ev(`[
  'http://i.imgur.com/abc12.png', 'https://imgur.com/abc12', 'https://imgur.com/a/dczPcov', 'data:image/png;base64,xx',
  'idb://icon1', 'https://exemplo.com/pagina', 'fogo', 'https://files.d20.io/images/1/x/max'
].map(r20ImgLink)`);
check('link http vira https', links[0].url === 'https://i.imgur.com/abc12.png' && !links[0].problem, links[0]);
check('página do imgur vira link direto', links[1].url === 'https://i.imgur.com/abc12.png', links[1]);
check('álbum do imgur é recusado', links[2].problem === 'album' && !links[2].url, links[2]);
check('imagem embutida é recusada', links[3].problem === 'embedded' && links[4].problem === 'embedded', [links[3], links[4]]);
check('link sem extensão gera aviso', links[5].problem === 'maybe' && links[5].url, links[5]);
check('texto não é link', links[6].problem === 'notlink', links[6]);
check('CDN do Roll20 é aceito sem aviso', !links[7].problem, links[7]);

const comp = await ev(`[0, 1, 2, 3, 4, 2.5, '?', 9, -1].map(r20CompLevel)`);
check('nível de competência', JSON.stringify(comp) === JSON.stringify(['Leigo', 'Iniciante', 'Amador', 'Intermediário', 'Avançado', 'Amador', '?', 'Avançado', 'Leigo']), comp);
const bonus = await ev(`[0, 1, 2, 3, 4].map(r20MasteryBonus)`);
check('bônus de maestria (acerto/dano)', JSON.stringify(bonus) === JSON.stringify(['-3/-3', 'Efeitos.', '+1/+1', '+2/+2', '+3/+3']), bonus);

// ---------- ficha vazia não quebra ----------
const empty = await ev(`(() => { const s = createDefaultPlayerSheet(); const iss = r20NewIssues(); return { bio: r20BuildBio(s, iss).length, ex: r20BuildExtras(s, iss).length, at: r20AttrRows(s).rows.length }; })()`);
check('ficha vazia gera tudo', empty.bio > 1000 && empty.ex > 500 && empty.at > 20, empty);

// ---------- ficha cheia de casos difíceis ----------
const r = await ev(`(() => {
  const cat = getGrimoireCatalog();
  const cls = cat.classes.find(c => c.title) || {};
  const s = createDefaultPlayerSheet();
  Object.assign(s.info, { name: 'Teste <b>&', race: 'anjo', mainClass: cls.title || '', age: '22 anos • 1,78m', height: '', weight: '79kg', places: 'Paraíso' });
  Object.assign(s.attributes, { VIT: 13, AGI: 15, MEN: 15 });
  s.competencies = [{ name: 'Medicina', attr: 'INT', level: 4 }, { name: 'Estranha', attr: 'INT', level: '?' }, { name: 'Percepção', attr: 'MEN', level: 1 }];
  const base = r20BaseStats(s);
  Object.assign(s.vitals, { def: (base.def ?? 10) + 3, esq: (base.esq ?? 10) + 2, pp: (base.pp ?? 8) + 1, paCur: 7, paMax: 14, paInit: 10, speed: '9m' });
  s.inventoryData.coins = '1.500 B$';
  s.elements.fisico = { affinity: 'Resistência (Re)', control: 0 };
  s.superiorElements = [{ name: 'Vital', icon: '💚', affinity: 'Resistência (Re)', control: 1 }, { name: 'Magma', icon: 'https://imgur.com/a/xyz', affinity: 'Neutro', control: 0 }, { name: 'Puro', icon: '', affinity: 'Fraqueza', control: -1 }];
  s.inventoryData.freeItems = [{ name: 'Espada [1d10 + FOR]', qty: 1, durability: '140/150', notes: 'Nota com [colchetes] e {chaves} | barra ' + 'x'.repeat(300) }];
  s.inventoryData.weightedItems = [{ name: 'Poção vazia', qty: 0, weight: 2, notes: '' }, { name: 'Presas', qty: 6, weight: '0,2', notes: '' }];
  s.inventoryData.extraBags = [{ name: 'Bolsa', maxWeight: '25', countsCarry: false, items: [{ name: 'Corda', qty: 1, weight: 1 }] }];
  s.spells = [{ name: '', rank: 'E', desc: 'Magia sem nome', icon: 'fogo', costPA: '', costMP: '2' }, { name: 'Com emoji', rank: 'd', desc: 'x', icon: '🔥' }, { name: 'Embutida', rank: 'C', desc: 'y', icon: 'data:image/png;base64,AAA' }];
  s.raceSkills = [{ name: '', rank: 'E', desc: 'Sem nome' }];
  s.trainings = [{ name: 'Righteous Deed', category: 'skill', rank: 'E', level: 0, exp: 75, maxExp: 125 }, { name: 'Espada', category: 'arma', level: 2, exp: 10, maxExp: 700 }];
  playerSheet = s;
  r20State.skillIcons = true; r20State.portrait = true;
  const iss = r20NewIssues();
  const bio = r20BuildBio(s, iss);
  const ex = r20BuildExtras(s, iss);
  const at = r20AttrRows(s);
  const row = n => at.rows.find(x => x[0] === n);
  const r2 = createDefaultPlayerSheet(); r2.info.race = 'Raça Inventada';
  const plain = r20HtmlToPlain(bio);
  return { bio, ex, base, issues: iss.map, DEF: row('DEF'), ESQ: row('ESQ'), PP: row('PP'), PA: row('PA'), EXP: row('EXP'), B: row('B$'), DL: row('Base_DL'), dlUnknown: r20AttrRows(r2), plainLines: plain.split('\\n').length };
})()`);

check('capacidade da bolsa extra (maxWeight)', r.ex.includes('1 de 25 kilos'), r.ex.match(/Bolsa:<\/b><br>[^<]*/)?.[0]);
check('nota do item mantém [ ] { } | e não é cortada', r.ex.includes('[colchetes]') && r.ex.includes('{chaves}') && r.ex.includes('| barra') && r.ex.includes('x'.repeat(300)), '');
check('qtd 0 aparece como x0 e 0 kg', r.ex.includes('x0 Poção vazia') && r.ex.includes('>0 kg<'), r.ex.match(/x0[^<]*/)?.[0]);
check('peso com vírgula (0,2 × 6 = 1.2 kg)', r.ex.includes('1.2 kg'), '');
check('nome escapado (sem HTML injetado)', !r.bio.includes('<b>&') , '');
check('altura lida de "Idade / Altura" antigo', r.bio.includes('<u>Altura:</u></b> 1,78m'), r.bio.match(/Altura:<\/u><\/b>[^<]*/)?.[0]);
check('afinidade física aparece abaixo da tabela', r.bio.includes('Físico: <b>Rs</b> (Resistência)'), '');
check('superiores em tabela própria', (r.bio.match(/table-layout:fixed/g) || []).length === 2 && r.bio.includes('width:30%'), '');
check('álbum no elemento superior gera aviso', r.issues.album.includes('Elemento Magma'), r.issues);
check('skill sem nome não começa com " |E|"', !r.ex.includes('> |E|') && r.ex.includes('Magia sem nome'), '');
check('raça sem nome mostra só o rank', r.bio.includes('>E</td><td') , '');
check('emoji vira ícone; texto "fogo" fica de fora com aviso', r.ex.includes('🔥') && r.issues.notlink.includes('Habilidade sem nome'), r.issues.notlink);
check('ícone embutido gera aviso', r.issues.embedded.includes('Embutida'), r.issues.embedded);
check('rank em minúscula vira maiúscula, só na coluna Rank (sem repetir no nome)', /">D<\/td>/.test(r.ex) && r.ex.includes('Com emoji') && !r.ex.includes('Com emoji |D|'), '');
check('competência com nível "?"', r.bio.includes('Estranha ? - Nível ?') && r.bio.includes('Medicina 4 - Nível Avançado'), '');
check('treino Skill mostra rank; treino de arma mostra nível e bônus', r.bio.includes('Righteous Deed |E|') && r.bio.includes('Espada 2') && r.bio.includes('+1/+1'), '');
check('DEF: base / total', r.base.def !== null && r.DEF[1] === r.base.def && r.DEF[2] === r.base.def + 3, [r.DEF, r.base]);
check('ESQ: base / total', r.base.esq !== null && r.ESQ[1] === r.base.esq && r.ESQ[2] === r.base.esq + 2, [r.ESQ, r.base]);
check('PP: base / total (raça Anjo)', r.base.pp !== null && r.PP[1] === r.base.pp && r.PP[2] === r.base.pp + 1, [r.PP, r.base]);
check('PP soma 0,5 por nível de Percepção (sem arredondar)', r.base.pp % 1 === 0.5, r.base);
check('PA = atual / máximo', r.PA[1] === 7 && r.PA[2] === 14, r.PA);
check('EXP máximo 100', r.EXP[2] === 100, r.EXP);
check('B$ "1.500 B$" = 1500', r.B[1] === 1500, r.B);
check('Base_DL da raça (nome em minúscula)', typeof r.DL[1] === 'number' && r.DL[1] > 0, r.DL);
check('Base_DL de raça inventada avisa', r.dlUnknown.rows.find(x => x[0] === 'Base_DL')[1] === '' && r.dlUnknown.warnings.some(w => w.includes('Base_DL')), r.dlUnknown.warnings);
check('texto puro tem quebras de linha', r.plainLines > 20, r.plainLines);

// ---------- janela ----------
const ui = await ev(`(async () => {
  r20State.view = 'bio'; openRoll20Export();
  await new Promise(r => setTimeout(r, 800));
  const inp = document.querySelector('#bw-r20-modal input[data-acao-mudar="r20.campoFicha"][data-arg="weight"]');
  inp.focus(); inp.value = '80kg'; inp.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 500));
  const stillFocused = document.activeElement === inp;
  const frame = document.getElementById('bw-r20-bio-frame');
  const hasNew = frame.srcdoc.includes('80kg');
  // espera o iframe recarregar e as imagens chegarem (até 3 s)
  let h = 0, scroll = -1;
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 100));
    h = frame.getBoundingClientRect().height;
    scroll = frame.contentDocument.documentElement.scrollHeight;
    if (frame.contentDocument.body.textContent.includes('80kg') && Math.abs(h - scroll) <= 6) break;
  }
  // a largura muda (janela menor): a altura tem que acompanhar
  frame.style.width = '420px';
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 100));
    if (Math.abs(frame.getBoundingClientRect().height - frame.contentDocument.documentElement.scrollHeight) <= 6) break;
  }
  const hNarrow = frame.getBoundingClientRect().height;
  const scrollNarrow = frame.contentDocument.documentElement.scrollHeight;
  frame.style.width = '';
  r20SetOpt('view', 'attrs'); await new Promise(r => setTimeout(r, 200));
  const attrsOk = !!document.querySelector('#bw-r20-modal .r20-atributos');
  r20SetOpt('view', 'macros'); await new Promise(r => setTimeout(r, 400));
  const macrosOk = document.querySelectorAll('#bw-r20-modal .r20-macro').length > 0;
  r20SetOpt('view', 'bio');
  return { stillFocused, hasNew, h, scroll, hNarrow, scrollNarrow, attrsOk, macrosOk };
})()`);
check('mudar Peso não tira o foco do campo', ui.stillFocused, ui);
check('prévia atualiza sem redesenhar a janela', ui.hasNew, ui);
check('altura da prévia acompanha o conteúdo', Math.abs(ui.h - ui.scroll) <= 6, ui);
check('altura da prévia acompanha a largura', ui.hNarrow > ui.h && Math.abs(ui.hNarrow - ui.scrollNarrow) <= 6, ui);
check('abas Atributos e Macros abrem', ui.attrsOk && ui.macrosOk, ui);

check('sem erros de JavaScript na página', pageErrors.length === 0, pageErrors);

console.log(`\n${passes} ok, ${fails} falha(s)`);
ws.close();
proc.kill();
try { fs.rmSync(prof, { recursive: true, force: true }); } catch {}
process.exit(fails ? 1 : 0);
