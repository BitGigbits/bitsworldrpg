// Celular primeiro (UI/UX 2.6): no Jogar, faixa fixa (retrato, HP/MP/PA, efeitos),
// abas deslizantes (Ações, Perícias, Itens, Status, Histórico) e o botão "Rolar".
import fs from 'fs';
import { openApp } from './lib/app.mjs';

const app = await openApp('Celular primeiro', { width: 390, height: 844 });
const { ev, check, sleep, send } = app;
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
const odinson = fs.readFileSync(new URL('./fixtures/odinson.json', import.meta.url), 'utf8');
await ev(`playerSheet = ensureSheetStructure(JSON.parse(${JSON.stringify(odinson)})); savePlayerSheet(); BW.telas.ficha.definirModo('jogar'); BW.shell.ir('jogar'); 1`);
await sleep(500);

const tela = await ev(`(() => {
  const vis = el => !!el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
  const barra = document.querySelector('.ficha-barra');
  return {
    fixo: vis(document.querySelector('.jogo-fixo')) && getComputedStyle(document.querySelector('.jogo-fixo')).position === 'sticky',
    minis: [...document.querySelectorAll('.jogo-mini')].map(b => b.dataset.tipo + ' ' + b.querySelector('.jogo-mini__valor').textContent).join(),
    retrato: !!document.querySelector('.jogo-faixa__retrato img'),
    arte: vis(document.querySelector('.jogo-arte')),
    abas: [...document.querySelectorAll('.jogo-abas__aba')].map(b => b.textContent.trim()).join(),
    aberta: document.querySelector('.jogo-abas__aba[aria-selected="true"]')?.dataset.arg,
    rolar: vis(document.querySelector('.jogo-rolar')), rolarTrilho: vis(document.querySelector('.medalhao--rolar')),
    barraUmaLinha: barra.scrollWidth <= barra.clientWidth + 1 && [...barra.querySelectorAll('select, .btn, summary, .modo-ficha')].every(e => e.getBoundingClientRect().right <= innerWidth),
    abasCabem: (() => { const a = document.querySelector('.jogo-abas'); return a.scrollWidth <= a.clientWidth + 1; })()
  };
})()`);
check('faixa fixa no topo com retrato pequeno e HP/MP/PA', tela.fixo && tela.retrato && tela.minis === 'hp 97/97,mp 50.5/50.5,pa 8/14', tela);
check('abas Ações, Perícias, Itens, Status, Histórico (abre em Ações); arte grande fica só no computador', tela.abas === 'Ações,Perícias,Itens,Status,Histórico' && tela.aberta === 'acoes' && !tela.arte && tela.abasCabem, tela);
check('botão flutuante "Rolar" (o do trilho sai no Jogar) e barra da ficha numa linha', tela.rolar && !tela.rolarTrilho && tela.barraUmaLinha, tela);

// Rolar → Perícias; deslizar troca a aba; a altura acompanha a aba aberta
const abas = await ev(`(async () => {
  const w = ms => new Promise(r => setTimeout(r, ms));
  const t = document.querySelector('.jogo-colunas'), p = id => document.querySelector('[data-jogo-aba="' + id + '"]');
  document.querySelector('.jogo-rolar').click(); await w(700);
  const o = { rolar: document.querySelector('.jogo-abas__aba[aria-selected="true"]').dataset.arg, noLugar: Math.abs(t.scrollLeft - p('testes').offsetLeft) < 2, altura: t.offsetHeight === p('testes').offsetHeight };
  t.scrollTo({ left: p('itens').offsetLeft, behavior: 'auto' }); t.dispatchEvent(new Event('scroll')); await w(150);
  o.deslizou = document.querySelector('.jogo-abas__aba[aria-selected="true"]').dataset.arg;
  o.alturaItens = t.offsetHeight === p('itens').offsetHeight;
  return o;
})()`);
check('"Rolar" abre Perícias; deslizar para o lado troca a aba e a altura acompanha', abas.rolar === 'testes' && abas.noLugar && abas.altura && abas.deslizou === 'itens' && abas.alturaItens, abas);

// A aba fica aberta depois de rolar (a ficha redesenha) e a faixa acompanha os vitais
await ev(`BW.telas.fichaJogar.irAba('testes', false)`); await sleep(100);
await ev(`document.querySelector('.jogo-testes [data-acao="ficha.rolarAtributo"][data-arg="FOR"]').click()`); await sleep(1700);
const depois = await ev(`(() => { const t = document.querySelector('.jogo-colunas'); return { aba: document.querySelector('.jogo-abas__aba[aria-selected="true"]').dataset.arg, noLugar: Math.abs(t.scrollLeft - document.querySelector('[data-jogo-aba="testes"]').offsetLeft) < 2, historico: document.querySelectorAll('.jogo-historico .historico__item').length }; })()`);
check('depois de rolar a aba Perícias continua aberta (e o resultado foi ao histórico)', depois.aba === 'testes' && depois.noLugar && depois.historico === 1, depois);
const vital = await ev(`(() => { adjustSheetVital('hp', -10); refreshVitalBarsDOM(); const b = document.querySelector('.jogo-mini[data-tipo="hp"]'); return { txt: b.querySelector('.jogo-mini__valor').textContent, w: b.querySelector('i').style.width }; })()`);
check('mudar o HP atualiza a faixa na hora', vital.txt === '87/97' && parseFloat(vital.w) < 100, vital);

// Computador: sem faixa, sem abas, sem botão; Itens aparece abaixo dos testes
await send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 900, deviceScaleFactor: 1, mobile: false });
await ev(`BW.shell.ir('jogar')`); await sleep(400);
const pc = await ev(`({ fixo: getComputedStyle(document.querySelector('.jogo-fixo')).display, rolar: getComputedStyle(document.querySelector('.jogo-rolar')).display, altura: document.querySelector('.jogo-colunas').style.height, itens: document.querySelectorAll('.jogo-principal > .jogo-itens .jogo-item').length })`);
check('no computador nada disso aparece e o Jogar ganha a lista de Itens', pc.fixo === 'none' && pc.rolar === 'none' && pc.altura === '' && pc.itens > 0, pc);

await app.finish();
