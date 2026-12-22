// Caixas numéricas com o mouse de verdade (cliques e rodinha): Treinamento, ficha e simulador.
// Bug antigo: clicar nas setinhas nativas das horas aumentava uma vez e depois só diminuía.
import { openApp } from './lib/app.mjs';

const app = await openApp('Caixas numéricas');
const { ev, check, mouse, sleep } = app;
await ev('openTrainingView()');
await sleep(400);
const SEL = `document.querySelector('input[type=number][data-arg="totalHours|horas"]')`;
const hours = () => ev(`(${SEL}).value + '|' + trainingSession.totalHours`);
const btn = (which) => ev(`(() => { const i = ${SEL}; i.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = i.parentNode.querySelectorAll('.passo-num__botao')[${which}]; if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);

await ev(`(() => { trainingSession.totalHours = 4; renderTrainingView(); })()`);
await sleep(200);
const plus = await btn(1);
check('a caixa de horas tem botões − e +', !!plus && !!(await btn(0)));
const seq = [];
// a posição é medida antes de cada clique: sob carga, o layout ainda pode mudar (fontes)
for (let n = 0; n < 5; n++) { const p = await btn(1); await mouse.click(p.x, p.y); await sleep(200); seq.push(await hours()); }
check('5 cliques no + com o mouse parado: 5, 6, 7, 8, 9', JSON.stringify(seq) === JSON.stringify(['5|5', '6|6', '7|7', '8|8', '9|9']), seq);
for (let n = 0; n < 3; n++) { const m = await btn(0); await mouse.click(m.x, m.y); await sleep(200); }
check('3 cliques no −: volta para 6', (await hours()) === '6|6', await hours());
for (let n = 0; n < 25; n++) { const p = await btn(1); await mouse.click(p.x, p.y); await sleep(60); }
await sleep(200);
check('não passa do máximo (24 h)', (await hours()) === '24|24', await hours());

// rodinha do mouse sobre a caixa em foco não muda o número
await ev(`(${SEL}).focus()`);
const box = await ev(`(() => { const r = (${SEL}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
await mouse.wheel(box.x, box.y, 120);
await sleep(300);
check('rodinha do mouse em cima da caixa em foco não muda as horas', (await hours()) === '24|24', await hours());

// as outras caixas do Treinamento também ganharam − / +
const all = await ev(`[...document.querySelectorAll('#content-area input[type=number]')].map(i => !!i.closest('.passo-num'))`);
check('todas as caixas numéricas do Treinamento têm − / +', all.length > 0 && all.every(Boolean), all);

// No app todo: caixas que redesenham a tela ganham − / +; as que já têm botões próprios, não
const g = await ev(`(async () => {
  const wait = () => new Promise(r => setTimeout(r, 150));
  renderCharacterSheetView(); await wait();
  // O que a caixa faz: onchange/oninput (código antigo) ou data-acao-mudar:data-arg (código novo)
  const faz = i => (i.getAttribute('onchange') || '') + (i.getAttribute('oninput') || '') + ' ' + (i.dataset.acaoMudar || '') + ':' + (i.dataset.arg || '');
  const wrapped = (re) => [...document.querySelectorAll('input[type=number]')].filter(i => re.test(faz(i))).map(i => !!i.closest('.passo-num'));
  const r = {
    nivel: wrapped(/info\\.level/), maestria: wrapped(/ficha\\.maestria:\\d+\\|level/),
    energia: wrapped(/vitals\\.energy/), humor: wrapped(/vitals\\.mood/), pool: wrapped(/ficha\\.poolMaestriaValor/),
    duplos: [...document.querySelectorAll('.passo-num')].filter(w => w.parentNode.querySelectorAll(':scope > button').length > 0 && /[−+]1|^[-+]$/.test([...w.parentNode.querySelectorAll(':scope > button')].map(b => b.textContent.trim()).join(' '))).length
  };
  BW.telas.ficha.definirModo('jogar'); document.getElementById('jogo-mods') || renderCharacterSheetView(); document.getElementById('jogo-mods').open = true; await wait();
  r.simulador = [...document.querySelectorAll('#jogo-mods input[type=number]')].filter(i => i.getAttribute('onchange') || i.hasAttribute('data-acao-mudar')).map(i => !!i.closest('.passo-num'));
  // clique no + do nível da maestria funciona e redesenha sem duplicar
  BW.telas.ficha.definirModo('editar'); renderCharacterSheetView(); await wait();
  const inp = [...document.querySelectorAll('input[type=number]')].find(i => /ficha\\.maestria:0\\|level/.test(faz(i)));
  const before = playerSheet.masteries[0].level;
  inp.parentNode.querySelectorAll('.passo-num__botao')[1].click(); await wait();
  r.maestriaSubiu = playerSheet.masteries[0].level - before;
  r.semDuplicar = [...document.querySelectorAll('.passo-num .passo-num')].length;
  return r;
})()`);
check('ficha: nível e nível da maestria ganharam − / +', g.nivel.every(Boolean) && g.maestria.length > 0 && g.maestria.every(Boolean), g);
check('ficha: Energia, Humor e Pontos de Maestria (já têm botões) ficaram sem − / +', ![...g.energia, ...g.humor, ...g.pool].some(Boolean), g);
check('Jogar: caixas dos Modificadores da rolagem ganharam − / +', g.simulador.length > 0 && g.simulador.every(Boolean), g.simulador);
check('ficha: + no nível da maestria sobe 1 e não duplica os botões', g.maestriaSubiu === 1 && g.semDuplicar === 0, g);

await app.finish();
