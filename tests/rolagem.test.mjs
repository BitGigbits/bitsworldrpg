// Dados com formato próprio, rolagem na Ficha sem abrir o Simulador,
// janelas de habilidades que recolhem e Linha do Tempo arrastável.
import { openApp } from './lib/app.mjs';

const app = await openApp('Dados, rolagem na ficha, recolher e Linha do Tempo');
const { ev, check, sleep, send } = app;

// ---------------------------------------------------------------- dados
const dados = await ev(`(() => {
  const caixa = document.createElement('div');
  caixa.className = 'bandeja';
  caixa.style.cssText = 'position:fixed;left:200px;top:120px;z-index:999;background:#140a26;padding:12px';
  const lados = [2, 4, 6, 8, 10, 12, 20, 100];
  caixa.innerHTML = lados.map(n => BW.ui.dados.html(n, n)).join('') + lados.map(n => BW.ui.dados.html(n, 1, { tamanho: 'pp', tom: 'dano' })).join('');
  document.body.appendChild(caixa);
  const out = [...caixa.querySelectorAll('.dado')].map(el => {
    const caixaDado = el.querySelector('.dado__dentro').getBoundingClientRect();
    const num = el.querySelector('.dado__num').getBoundingClientRect();
    const corpo = el.querySelector('.dado__corpo');
    return {
      lados: Number(el.dataset.lados),
      forma: corpo.tagName + ':' + (corpo.getAttribute('points') || corpo.getAttribute('r') || corpo.getAttribute('rx')),
      texto: el.querySelector('.dado__num').textContent,
      dentro: num.left >= caixaDado.left && num.right <= caixaDado.right && num.top >= caixaDado.top && num.bottom <= caixaDado.bottom,
      dx: Math.abs((num.left + num.right) / 2 - (caixaDado.left + caixaDado.right) / 2),
      fonte: parseFloat(getComputedStyle(el.querySelector('.dado__num')).fontSize),
      extremo: el.classList.contains('is-maximo') ? 'max' : el.classList.contains('is-minimo') ? 'min' : ''
    };
  });
  caixa.remove();
  return out;
})()`);
const grandes = dados.slice(0, 8);
check('os 8 dados (d2…d100) têm formatos diferentes', new Set(grandes.map(d => d.forma)).size === 8, grandes.map(d => d.forma));
check('número sorteado dentro da silhueta e centralizado (inclusive "100")', dados.every(d => d.dentro && d.dx <= 1.5), dados.filter(d => !d.dentro || d.dx > 1.5));
check('número legível (≥ 15px no tamanho normal, ≥ 8px no menor)', grandes.every(d => d.fonte >= 15) && dados.slice(8).every(d => d.fonte >= 8), dados.map(d => `${d.lados}:${d.fonte}`));
check('máximo e mínimo ganham destaque', grandes.every(d => d.extremo === 'max') && dados.slice(8).every(d => d.extremo === 'min'));

// ---------------------------------------------------------------- rolagem na ficha
await ev(`BW.shell.ir('ficha')`); await sleep(300);
const antes = await ev(`simState.history.length`);
const rolando = await ev(`(() => { document.querySelector('[data-acao="ficha.rolarAtributo"][data-arg="FOR"]').click(); const f = document.getElementById('rolagem-faixa'); return { view: currentView, faixa: !!f && !f.classList.contains('hidden'), dados: [...f.querySelectorAll('.dado')].map(d => d.dataset.lados), girando: f.querySelectorAll('.dado.is-rolando').length, hudFechado: !document.getElementById('rolagem-hud') || document.getElementById('rolagem-hud').classList.contains('hidden') }; })()`);
check('2.5: o teste rola na Ficha numa faixa no meio da tela (os dados giram ali)', rolando.view === 'SHEET' && rolando.faixa && rolando.dados.join() === '6,6,6' && rolando.girando === 3 && rolando.hudFechado, rolando);
await sleep(1600);
const fim = await ev(`({ n: simState.history.length, total: document.querySelector('#rolagem-hud .rolagem__total strong').textContent, esperado: String(simState.history[0].totalTest), faces: [...document.querySelectorAll('#rolagem-hud .dado__num')].map(b => b.textContent).join(), dice: simState.history[0].dice.join(), aberto: !document.getElementById('rolagem-hud').classList.contains('hidden'), faixaSaiu: document.getElementById('rolagem-faixa').classList.contains('hidden'), label: simState.history[0].label })`);
check('em ~1,5 s a faixa sai e o painel mostra dados parados e o total', fim.n === antes + 1 && fim.aberto && fim.faixaSaiu && fim.total === fim.esperado && fim.faces === fim.dice && fim.label === 'Teste de FOR', fim);

// Faixa: crítico com destaque próprio; clique e Esc pulam; rever do histórico não toca a faixa
const momento = await ev(`(async () => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  const base = { label: 'Teste X', time: '12:00', mode: 'teste', dice: [6, 6, 6], totalTest: 22, testBreakdown: '18 + 4', isCritSuccess: true };
  const f = () => document.getElementById('rolagem-faixa');
  BW.ui.rolagem.mostrar(base); await w(1100);
  const o = { tomCrit: f().dataset.tom, texto: f().querySelector('.faixa-rolagem__veredito').textContent.trim(), total: f().querySelector('.faixa-rolagem__total').textContent };
  BW.ui.rolagem.mostrar({ ...base, isCritSuccess: false, isCritFail: true, dice: [1, 1, 1], totalTest: 7 }); await w(50);
  o.tomFalha = f().dataset.tom;
  f().click(); await w(30);
  o.cliquePula = f().classList.contains('hidden') && !document.getElementById('rolagem-hud').classList.contains('hidden');
  BW.ui.rolagem.mostrar(base); await w(50);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await w(30);
  o.escPula = f().classList.contains('hidden');
  BW.ui.rolagem.fechar();
  BW.ui.rolagem.mostrar(base, { momento: false }); await w(30);
  o.rever = f().classList.contains('hidden') && !document.getElementById('rolagem-hud').classList.contains('hidden');
  BW.ui.rolagem.mostrar(simState.history[0], { momento: false }); // o painel volta para a rolagem de verdade
  return o;
})()`);
check('crítico e falha crítica têm destaque próprio na faixa', momento.tomCrit === 'critico' && /cr[ií]tico/i.test(momento.texto) && momento.total === '22' && momento.tomFalha === 'critico-falha', momento);
check('clique na faixa e Esc pulam para o painel; rever do histórico abre direto', momento.cliquePula && momento.escPula && momento.rever, momento);

// Veredito: total ≥ Dificuldade = Sucesso; o crítico manda (18 passa e 3 falha, com qualquer Dificuldade)
const ver = await ev(`(() => {
  const V = BW.ui.rolagem.veredito, t = (o, dt) => (V(o, dt) || { texto: '' }).texto;
  const o = {
    semDt: V({ totalTest: 14 }, ''), igual: t({ totalTest: 12 }, 12), abaixo: t({ totalTest: 11 }, 12),
    crit: t({ totalTest: 20, isCritSuccess: true }, 99), critFalha: t({ totalTest: 30, isCritFail: true }, 5), critSemDt: t({ isCritSuccess: true }, '')
  };
  const total = simState.history[0].totalTest;
  const i = document.querySelector('#rolagem-hud [data-acao-digitar="rolagem.dificuldade"]');
  i.value = String(total); i.dispatchEvent(new Event('input', { bubbles: true }));
  const box = () => document.querySelector('#rolagem-hud [data-rolagem-veredito] .rolagem__veredito');
  o.tela = simState.history[0].isCritSuccess || simState.history[0].isCritFail ? 'crit' : box()?.dataset.tom;
  i.value = String(total + 1); i.dispatchEvent(new Event('input', { bubbles: true }));
  o.tela2 = simState.history[0].isCritSuccess || simState.history[0].isCritFail ? 'crit' : box()?.dataset.tom;
  i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }));
  return o;
})()`);
check('veredito: Sucesso/Falha pela Dificuldade e o crítico manda', ver.semDt === null && ver.igual === 'Sucesso' && ver.abaixo === 'Falha' && ver.crit === 'Sucesso crítico' && ver.critFalha === 'Falha crítica' && ver.critSemDt === 'Sucesso crítico'
  && ['sucesso', 'crit'].includes(ver.tela) && ['falha', 'crit'].includes(ver.tela2), ver);

const atq = await ev(`(() => { const b = document.querySelector('[data-acao="ficha.atqRolar"]'); return b ? b.dataset.arg : ''; })()`);
if (atq) {
  await ev(`document.querySelector('[data-acao="ficha.atqRolar"]').click()`); await sleep(1500);
  const a = await ev(`({ view: currentView, h: simState.history[0], danoNaTela: document.querySelectorAll('#rolagem-hud .rolagem__dados--dano .dado').length })`);
  check('ataque básico rola na Ficha com os dados de dano', a.view === 'SHEET' && a.danoNaTela === (a.h.dmgFaces || []).length && a.danoNaTela > 0, { view: a.view, dano: a.danoNaTela });
}
await ev(`document.querySelector('#rolagem-hud [data-acao="rolagem.historico"]').click()`); await sleep(400);
check('"Ver no histórico" abre o Jogar com a rolagem no Histórico', await ev(`currentView === 'SHEET' && BW.telas.ficha.modo() === 'jogar' && document.getElementById('rolagem-hud').classList.contains('hidden') && document.querySelectorAll('.jogo-historico .historico__item').length === simState.history.length`));
await ev(`(BW.telas.ficha.definirModo('editar'), BW.shell.ir('ficha'), 1)`); await sleep(200);

// ---------------------------------------------------------------- recolher
await ev(`localStorage.removeItem('bw_ficha_recolhidas_v1'); BW.shell.ir('ficha')`); await sleep(300);
await ev(`document.querySelector('[data-acao="ficha.aba"][data-arg="habilidades"]').click()`); await sleep(200);
const sel = `[data-recolhe="fontes"]`;
await ev(`document.querySelector('${sel} .janela__recolher').click()`); await sleep(100);
const fechada = await ev(`({ classe: document.querySelector('${sel}').classList.contains('is-recolhida'), corpo: getComputedStyle(document.querySelector('${sel} .janela__corpo')).display, aria: document.querySelector('${sel} .janela__recolher').getAttribute('aria-expanded'), salvo: JSON.parse(localStorage.getItem('bw_ficha_recolhidas_v1') || '[]'), outras: document.querySelector('[data-recolhe="raca"]').classList.contains('is-recolhida') })`);
check('recolher esconde só aquela janela e lembra', fechada.classe && fechada.corpo === 'none' && fechada.aria === 'false' && fechada.salvo.includes('fontes') && !fechada.outras, fechada);
await ev(`renderCharacterSheetView()`); await sleep(200);
check('continua recolhida depois de redesenhar a ficha', await ev(`document.querySelector('${sel}').classList.contains('is-recolhida') && document.querySelector('${sel} .janela__corpo').hidden`));
await ev(`document.querySelector('${sel} .janela__recolher').click()`); await sleep(100);
check('clicar de novo abre e esquece', await ev(`!document.querySelector('${sel}').classList.contains('is-recolhida') && getComputedStyle(document.querySelector('${sel} .janela__corpo')).display !== 'none' && !JSON.parse(localStorage.getItem('bw_ficha_recolhidas_v1') || '[]').includes('fontes')`));
await ev(`document.querySelector('[data-acao="ficha.aba"][data-arg="slots"]').click()`); await sleep(200);
check('Slots de Técnicas e Magias também recolhem', await ev(`!!document.querySelector('[data-recolhe="tecnicas"] .janela__recolher') && !!document.querySelector('[data-recolhe="magias"] .janela__recolher')`));

// ---------------------------------------------------------------- Linha do Tempo
await ev(`(() => {
  const tl = getTimelineData();
  delete tl.order;
  tl.entries = [10, 20, 30].map(y => ({ id: 'tl-t' + y, name: 'Campanha ' + y, year: y, month: null, day: null, endYear: null, dateLabel: '', summary: '', icon: '📜', color: '#d4af37', hidden: false, links: [] }));
  saveDataToLocal();
  BW.shell.ir('tempo');
})()`); await sleep(300);
check('jogador (sem Modo Mestre) não arrasta', await ev(`document.querySelectorAll('#timeline-board .tl-arrastavel').length === 0`));
await ev(`isGMMode = true; updateGMUI(); renderTimelineView()`); await sleep(300);
const ordem = () => ev(`[...document.querySelectorAll('#timeline-board .tl-cartao')].map(c => c.dataset.tlId).join()`);
check('Mestre: cartões arrastáveis, ordem por data', await ev(`document.querySelectorAll('#timeline-board .tl-arrastavel').length === 3`) && await ordem() === 'tl-t10,tl-t20,tl-t30');

// arrasta "10" para depois de "30" com o mouse de verdade (eventos do navegador)
const pos = await ev(`Object.fromEntries([...document.querySelectorAll('#timeline-board .tl-cartao')].map(c => { c.scrollIntoView({ block: 'nearest' }); const r = c.getBoundingClientRect(); return [c.dataset.tlId, { x: r.left + r.width / 2, y: r.top + 20, baixo: r.bottom }]; }))`);
const M = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra });
await M('mouseMoved', pos['tl-t10'].x, pos['tl-t10'].y, { buttons: 0, button: 'none' });
await M('mousePressed', pos['tl-t10'].x, pos['tl-t10'].y);
for (let i = 1; i <= 6; i++) { await M('mouseMoved', pos['tl-t10'].x, pos['tl-t10'].y + (pos['tl-t30'].baixo - 4 - pos['tl-t10'].y) * i / 6); await sleep(30); }
const durante = await ev(`({ fantasma: !!document.querySelector('.tl-fantasma'), alvo: document.querySelector('.is-alvo-depois')?.dataset.tlId })`);
await M('mouseReleased', pos['tl-t10'].x, pos['tl-t30'].baixo - 4); await sleep(400);
check('arrastar mostra o cartão seguindo o mouse e onde vai cair', durante.fantasma && durante.alvo === 'tl-t30', durante);
const depois = await ev(`({ tela: [...document.querySelectorAll('#timeline-board .tl-cartao')].map(c => c.dataset.tlId).join(), salvo: (JSON.parse(localStorage.getItem(STORAGE_KEY)).timeline.order || []).join(), detalhe: !document.getElementById('detail-modal')?.classList.contains('hidden') && document.getElementById('detail-modal')?.offsetParent !== null })`);
check('soltar reordena, grava e não abre a campanha', depois.tela === 'tl-t20,tl-t30,tl-t10' && depois.salvo === 'tl-t20,tl-t30,tl-t10' && !depois.detalhe, depois);

await send('Page.reload');
let pronto = false;
for (let i = 0; i < 80 && !pronto; i++) { await sleep(250); try { pronto = await ev(`typeof getGrimoireCatalog === 'function' && getGrimoireCatalog().races.length > 0 && typeof playerSheet !== 'undefined'`); } catch { } }
await sleep(300);
await ev(`isGMMode = true; updateGMUI(); BW.shell.ir('tempo')`); await sleep(300);
check('a ordem continua depois de recarregar a página', await ordem() === 'tl-t20,tl-t30,tl-t10');

// campanha nova entra pela data no meio da ordem manual
await ev(`getTimelineData().entries.push({ id: 'tl-t25', name: 'Campanha 25', year: 25, links: [] }); renderTimelineView()`); await sleep(200);
check('campanha nova entra pela data (antes da primeira mais nova)', await ordem() === 'tl-t20,tl-t25,tl-t30,tl-t10');

await ev(`(() => { const c = document.querySelector('#timeline-board [data-tl-id="tl-t10"]'); c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true })); })()`); await sleep(200);
check('Alt+↑ sobe o cartão em foco', await ordem() === 'tl-t20,tl-t25,tl-t10,tl-t30' && await ev(`document.activeElement?.dataset.tlId === 'tl-t10'`));

await ev(`BW.telas.linhaTempo.porData()`); await sleep(200);
check('"Ordem por data" desfaz a ordem manual', await ordem() === 'tl-t10,tl-t20,tl-t25,tl-t30' && await ev(`!('order' in JSON.parse(localStorage.getItem(STORAGE_KEY)).timeline)`));

await app.finish();
