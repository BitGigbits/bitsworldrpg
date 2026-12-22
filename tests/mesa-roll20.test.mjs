// Ícone BW, Teste Social isolado (3d6 + social), macros do Roll20 com @{ATRIBUTO},
// Rank sem repetir no Roll20 e os modos de impressão para a mesa presencial.
import fs from 'fs';
import { openApp } from './lib/app.mjs';

const app = await openApp('Ícone, Social, Roll20 e impressão de mesa');
const { ev, check, sleep } = app;
const odinson = fs.readFileSync(new URL('./fixtures/odinson.json', import.meta.url), 'utf8');
await ev(`playerSheet = ensureSheetStructure(JSON.parse(${JSON.stringify(odinson)})); savePlayerSheet(); 1`);

// ---- 1) Ícone
const icone = await ev(`(async () => { const l = document.querySelector('link[rel="icon"]'); const i = new Image(); i.src = l.href; await i.decode(); return { tipo: l.type, svg: decodeURIComponent(l.href).includes('<svg'), larg: i.naturalWidth, trilho: document.querySelector('.trilho__emblema')?.getAttribute('src') === l.getAttribute('href') }; })()`);
check('favicon BW em SVG embutido, abre, e o trilho usa o mesmo', icone.tipo === 'image/svg+xml' && icone.svg && icone.larg > 0 && icone.trilho, icone);

// ---- 2) Teste Social isolado
await ev(`ensureSheetEffects(playerSheet).splice(0); playerSheet.social.Labia = 3; Object.assign(simState, { attrKey: 'FOR', compIndex: 0, masteryIndex: 0, bonusMisc: 5, advantageMode: 'normal', useHeroPoint: false }); saveSimState(); BW.shell.ir('ficha'); 1`); await sleep(300);
await ev(`document.querySelector('[data-acao="ficha.rolarSocial"][data-arg="Labia"]').click()`); await sleep(200);
const social = await ev(`(() => { const e = simState.history[0]; return { label: e.label, raw: e.rawDiceSum, total: e.totalTest, conta: e.testBreakdown, modo: e.mode, estado: [simState.attrKey, simState.compIndex, simState.masteryIndex, simState.bonusMisc].join(), hud: !!document.getElementById('rolagem-hud') }; })()`);
check('Social = 3d6 + Lábia, sem FOR, competência, maestria nem bônus extra', social.total === social.raw + 3 && social.conta === `${social.raw} (3d6) +3 (Lábia)` && social.modo === 'teste' && social.hud, social);
check('rolar Social não mexe no estado do Simulador', social.estado === 'FOR,0,0,5', social.estado);
await ev(`addEffectToSheet(playerSheet, 'motivado', { rounds: 2 }); ensureSheetEffects(playerSheet)[0].intensity = 2; simState.advantageMode = 'advantage'; savePlayerSheet(); quickRollSocial('Lábia', 3)`); await sleep(150);
const motivado = await ev(`(() => { const e = simState.history[0]; return { ok: e.totalTest === e.rawDiceSum + 5, conta: e.testBreakdown, vant: /^Vantagem/.test(e.altInfo) }; })()`);
check('efeito que vale em todo teste 3d6 (Motivado) e Vantagem entram', motivado.ok && /\+2 \(Motivado\)/.test(motivado.conta) && motivado.vant, motivado);
await ev(`ensureSheetEffects(playerSheet).splice(0); Object.assign(simState, { advantageMode: 'normal', bonusMisc: 0 }); savePlayerSheet(); saveSimState()`);
check('livro: regra do Teste Social isolado', await ev(`getEmbeddedBookData().sections.flatMap(s => s.items).some(i => /Teste Social: 3d6 \\+ \\[Atributo Social\\]\\. O Atributo Social é um modificador isolado/.test(i.stats || ''))`));

// ---- 3) Roll20
const r20 = await ev(`(() => {
  const ms = r20BuildAll();
  const nomes = new Set(r20AttrRows().rows.map(r => r[0]));
  const refs = [...new Set(ms.flatMap(m => [...m.code.matchAll(/@\\{([^}|]+)(\\|max)?\\}/g)].map(x => x[1])))];
  const teste = ms.find(m => m.ability === 'BW-Teste').code;
  const acao = ms.find(m => m.kind === 'action' && getRollProfile(getSimSources().find(s => s.obj.name === m.title.replace(/^\\S+\\s/, ''))).hitAttrs.length);
  const atr = r20AttrRows().rows.find(r => r[0] === 'FOR');
  const ruim = ms.filter(m => (m.code.match(/\\[\\[/g) || []).length !== (m.code.match(/\\]\\]/g) || []).length || (m.code.match(/\\{\\{/g) || []).length !== (m.code.match(/\\}\\}/g) || []).length).map(m => m.ability);
  return { refs, faltam: refs.filter(r => !nomes.has(r)), teste, acao: acao?.code, atr, ruim, social: ms.find(m => m.ability === 'BW-Social')?.code || '', menu: ms[0].code };
})()`);
check('toda @{…} das macros existe na aba Atributos', r20.refs.includes('FOR') && r20.refs.includes('Lábia') && r20.refs.includes('HP') && !r20.faltam.length, r20);
check('Teste de Atributo: 3d6 + @{FOR}[FOR], sem número fixo', /\[\[3d6cs18cf3 \+ @\{FOR\}\[FOR\]\]\]/.test(r20.teste) && !/\+ -?\d+\[FOR\]/.test(r20.teste), r20.teste.slice(0, 160));
check('ação: atributo do acerto vai como @{…}', !!r20.acao && /\?\{Rolagem do 3d6[^}]*\}( \+ @\{(FOR|VIT|AGI|DES|INT|MEN|CON|SOR)\}\[\w+\])+/.test(r20.acao), r20.acao?.slice(0, 260));
check('macro Social: 3d6 + @{Lábia} e mais nada; está no menu', /Lábia: \[\[3d6cs18cf3 \+ @\{Lábia\}\[Lábia\]\]\]/.test(r20.social) && /~[^|]+\|BW-Social\)/.test(r20.menu), r20.social.slice(0, 200));
check('Atributos: Current dos modificadores é número puro', typeof r20.atr[1] === 'number' && r20.atr[1] === 6, r20.atr);
check('macros com [[ ]] e {{ }} fechados', !r20.ruim.length, r20.ruim);
const rank = await ev(`(() => {
  const s = JSON.parse(JSON.stringify(playerSheet));
  s.sourceSkills = [{ name: 'Kan |F|', desc: 'x' }, { name: 'Golpeador', desc: 'y' }];
  const ex = r20HtmlToPlain(r20BuildExtras(s));
  return { tecnica: /Mordida do Tubarão-Martelo \\|D\\|/.test(ex), tecnicaOk: ex.includes('Mordida do Tubarão-Martelo'), kan: (ex.match(/Kan \\|F\\|/g) || []).length, kanDup: /\\|F\\| \\|F\\|/.test(ex), golpe: ex.includes('Golpeador |F| - y') };
})()`);
check('Rank não se repete (coluna Rank + nome; Fonte que já traz |F|)', !rank.tecnica && rank.tecnicaOk && rank.kan === 1 && !rank.kanDup && rank.golpe, rank);

// ---- 4) Impressão de mesa
const imp = await ev(`(() => {
  const s = JSON.parse(JSON.stringify(playerSheet));
  Object.assign(s.vitals, { hpCur: 61, hpMax: 97, mpCur: 7, heroPoints: 2 });
  s.notes = 'ANOTACAO-DA-SESSAO'; s.info.exp = 77;
  const cheia = BW.telas.fichaImpressa.html(s, {});
  const max = BW.telas.fichaImpressa.html(s, { maximos: true });
  const branca = BW.telas.fichaImpressa.html(s, { branca: true });
  const txt = h => new DOMParser().parseFromString(h, 'text/html').body.textContent.replace(/\\s+/g, ' ');
  return {
    cheia: txt(cheia).includes('61 / 97') && cheia.includes('ANOTACAO-DA-SESSAO'),
    maxFixos: txt(max).includes('/ 97') && txt(max).includes('Odinson') && txt(max).includes('Força21'),
    maxAtuais: !txt(max).includes('61') && !max.includes('ANOTACAO-DA-SESSAO') && !txt(max).includes('EXP 77') && (max.match(/class="lapis"/g) || []).length >= 3,
    economico: /h2 \\{ background: none/.test(max) && /h2 \\{ background: none/.test(branca) && !/h2 \\{ background: none/.test(cheia),
    branca: !txt(branca).includes('Odinson') && !txt(branca).includes('97')
  };
})()`);
check('Mesa (só máximos): máximos e atributos preenchidos', imp.maxFixos, imp);
check('Mesa (só máximos): HP atual, EXP e anotações em branco (linha para lápis)', imp.maxAtuais, imp);
check('Ficha em branco sem nenhum valor; os dois modos de mesa no estilo econômico', imp.branca && imp.economico && imp.cheia, imp);
await ev(`document.querySelector('.ficha-barra .ficha-mais > summary').click()`); await sleep(100);
const menu = await ev(`[...document.querySelectorAll('[data-acao="ficha.imprimir"]')].map(b => b.dataset.arg).join()`);
check('menu Mais com os 3 modos de Imprimir', menu === 'cheia,maximos,branca', menu);
await ev(`document.querySelector('[data-acao="ficha.imprimir"][data-arg="maximos"]').click()`); await sleep(400);
const frame = await ev(`(() => { const f = document.getElementById('bw-print-frame'); return f ? f.contentDocument.body.textContent.includes('FICHA PARA A MESA') : false; })()`);
check('"Mesa: só valores máximos" manda o modo certo para a impressão', frame);
check('@media print do app esconde trilho, topo e o aviso de rolagem', await ev(`[...document.styleSheets].some(f => { try { return [...f.cssRules].some(r => r.media && r.media.mediaText === 'print' && /\\.rolagem/.test(r.cssText) && /\\.trilho/.test(r.cssText)); } catch (e) { return false; } })`));

// --- Roll20: Gerar para NPC (folha única) ---
const npc = await ev(`(() => {
  playerSheet = ensureSheetStructure(createDefaultPlayerSheet());
  const s = playerSheet;
  Object.assign(s.info, { name: 'Guarda Bruto', race: 'Humano', mainClass: 'Warrior', sex: 'M', work: 'Guarda da muralha', personality: 'Desconfiado' });
  s.classSkills = [{ name: 'Postura', rank: 'E', desc: 'Defende.' }];
  s.techniques = [{ name: 'Golpe Duplo', rank: 'D', complexity: 2, power: 1, desc: 'Dois golpes.' }];
  s.inventoryData.weightedItems = [{ name: 'Lança', qty: 1, weight: '3', notes: 'Longa' }];
  s.competencies = [{ name: 'Fortitude', attr: 'VIT', level: 2 }];
  r20State.npc = true;
  const html = r20BuildNpc(s);
  openRoll20Export();
  const quadros = [...document.querySelectorAll('#bw-r20-modal .r20-quadro')].map(f => f.id);
  r20SetBioOpt('npc', false);
  const depois = [...document.querySelectorAll('#bw-r20-modal .r20-quadro')].map(f => f.id);
  closeRoll20Export();
  const ordem = ['Bio &amp; Info', 'Informações Básicas', 'Ancestralidade', 'Afinidades Elementais', 'Habilidades', 'Competências', 'Inventário'].map(t => html.indexOf(t));
  return {
    ordem, quadros: quadros.join(','), depois: depois.join(','),
    tem: ['Guarda da muralha', 'Golpe Duplo', 'Complexidade 2 · Poder 1', 'Postura', 'Lança', 'PESO/PREÇO', 'Fortitude - Nível Amador', 'N = Neutro; Fr = Fraqueza; Rs = Resistência; Nu = Nulo; Ab = Absorção.'].filter(t => !html.includes(t)),
    semVinculos: !html.includes('Vínculos')
  };
})()`);
check('Roll20 NPC: seções na ordem do molde (Bio & Info → … → Inventário)', npc.ordem.every((x, k) => x >= 0 && (k === 0 || x > npc.ordem[k - 1])), npc.ordem);
check('Roll20 NPC: skills criadas, inventário e competências no próprio Bio', !npc.tem.length && npc.semVinculos, npc.tem);
check('Roll20 NPC: uma folha só na prévia; desmarcar volta às 2 partes', npc.quadros === 'bw-r20-npc-frame' && npc.depois === 'bw-r20-bio-frame,bw-r20-extras-frame', npc);


await app.finish();
