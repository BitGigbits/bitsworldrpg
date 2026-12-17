// F5: Simulador (screens/simulador.js) e Efeitos & Condições (ui/efeitos.js),
// o mesmo bloco na Ficha e no Simulador. O Roll20 tem o seu (roll20-bio).
import { openApp } from './lib/app.mjs';

const app = await openApp('Simulador e Efeitos & Condições v1.0');
const { ev, check, sleep } = app;
const mudar = (sel, valor) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (el.type === 'checkbox') el.checked = ${JSON.stringify(valor)}; else el.value = ${JSON.stringify(String(valor))}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`;

await ev(`simState.history = []; saveSimState(); BW.shell.ir('simulador')`); await sleep(300);
const tela = await ev(`({ inline: document.querySelectorAll('#content-area [onclick], #content-area [onchange], #content-area [oninput]').length, efeitos: !!document.querySelector('#content-area .efeitos'), arsenal: document.querySelectorAll('#content-area .sim-fonte').length, fontes: getSimSources().length })`);
check('Simulador sem handlers inline, com Efeitos e o Arsenal da ficha', tela.inline === 0 && tela.efeitos && tela.arsenal === tela.fontes && tela.fontes > 0, tela);

await ev(mudar('select[data-arg="attrKey||1"]', 'AGI')); await sleep(150);
check('atributo base grava e redesenha', await ev(`simState.attrKey === 'AGI' && document.querySelector('select[data-arg="attrKey||1"]').value === 'AGI'`));
await ev(`(() => { const el = document.querySelector('input[data-arg="bonusMisc|num|"]'); el.value = '3'; el.dispatchEvent(new Event('input', { bubbles: true })); window.__el = el; })()`);
check('bônus extra grava ao digitar sem redesenhar', await ev(`simState.bonusMisc === 3 && document.contains(window.__el)`));
await ev(mudar('input[data-arg="useHeroPoint|check|1"]', true)); await sleep(150);
await ev(`document.querySelector('[data-acao="sim.rolarLivre"]').click()`); await sleep(1400);
const heroico = await ev(`({ dados: simState.history[0].dice.join(), tela: [...document.querySelectorAll('#sim-dice-test .dado')].map(d => d.dataset.lados + ':' + d.querySelector('.dado__num').textContent).join(), visivel: !document.getElementById('sim-result-details').classList.contains('is-escondido'), total: simState.history[0].totalTest, mostra: document.querySelector('#sim-result-details .rolagem__total strong').textContent })`);
check('Ponto Heroico rola 6, 6, 5 e os dados param no valor', heroico.dados === '6,6,5' && heroico.tela === '6:6,6:6,6:5' && heroico.visivel && String(heroico.total) === heroico.mostra, heroico);
await ev(mudar('input[data-arg="useHeroPoint|check|1"]', false)); await ev(`simState.bonusMisc = 0; saveSimState()`);

// Ação Montada pelo Arsenal
const uid = await ev(`getSimSources()[0].uid`);
await ev(`document.querySelector('[data-acao="sim.usar"][data-arg="${uid}"]').click()`); await sleep(200);
check('"Usar" monta a ação e marca a fonte como principal', await ev(`getSimAction().main === '${uid}' && document.querySelector('.sim-fonte.is-principal') !== null && !!document.querySelector('.sim-combo__parte.is-principal')`));
const n0 = await ev(`simState.history.length`);
await ev(`document.querySelector('.sim-janela [data-acao="sim.rolarAcao"]').click()`); await sleep(1400);
check('"Rolar ação" registra no histórico e mostra o resultado', await ev(`simState.history.length === ${n0 + 1} && document.querySelectorAll('.sim-historico li').length === simState.history.length && !document.getElementById('sim-result-details').classList.contains('is-escondido')`));

// Editor por dentro
await ev(`document.querySelector('[data-acao="sim.editar"][data-arg="${uid}"]').click()`); await sleep(200);
const antesAtr = await ev(`getRollProfile(findSimSource('${uid}')).hitAttrs.includes('SOR')`);
await ev(`document.querySelector('.sim-editor [data-acao="sim.atrib"][data-arg="${uid}|hitAttrs|SOR"]').click()`); await sleep(200);
await ev(mudar(`.sim-editor input[data-arg="${uid}|dmgDice|"]`, '2D6 + 1')); await sleep(200);
const perfil = await ev(`(() => { const p = getRollProfile(findSimSource('${uid}')); return { sor: p.hitAttrs.includes('SOR'), dados: p.dmgDice, aberto: !!document.querySelector('.sim-editor'), chip: document.querySelector('.sim-editor [data-arg="${uid}|hitAttrs|SOR"]').getAttribute('aria-pressed') }; })()`);
check('editor: atributo do acerto e dados de dano gravam no perfil', perfil.sor === !antesAtr && perfil.dados === '2d6+1' && perfil.aberto && perfil.chip === String(!antesAtr), perfil);
check('Multiplayer recebe o mesmo editor pelo nome antigo', await ev(`renderSimSourceEditor(findSimSource('${uid}'), getRollProfile(findSimSource('${uid}')), getSimSources()).includes('sim-editor')`));
await ev(`document.querySelector('.sim-editor [data-acao="sim.perfilPadrao"]').click()`); await sleep(200);
await ev(`document.querySelector('.sim-editor [data-acao="sim.editar"]').click()`); await sleep(200);
check('"Pronto" fecha o editor', await ev(`!document.querySelector('.sim-editor')`));

// Efeitos & Condições: o mesmo bloco no Simulador e na Ficha
await ev(`ensureSheetEffects(playerSheet).splice(0); savePlayerSheet(); renderDiceSimulatorView()`); await sleep(200);
const efeito = await ev(`getEffectsCatalog().find(e => !e.mech?.intensity).id`);
await ev(`(() => { const d = document.querySelector('#sheet-effects-box input[data-acao-digitar="efeitos.duracao"]'); d.value = '2'; d.dispatchEvent(new Event('input', { bubbles: true })); addEffectFromPicker(${JSON.stringify(efeito)}); })()`); await sleep(200);
check('aplicar efeito no Simulador: selo com a duração', await ev(`currentView === 'SIMULATOR' && document.querySelectorAll('#sheet-effects-box .efeito-chip').length === 1 && document.querySelector('#sheet-effects-box .efeito-chip__rodadas').textContent === '2r'`));
await ev(`BW.shell.ir('ficha')`); await sleep(300);
check('o mesmo efeito aparece no bloco da Ficha', await ev(`document.querySelectorAll('#content-area .efeitos .efeito-chip').length === 1`));
await ev(`document.querySelector('#content-area .efeito-chip').click()`); await sleep(200);
const janela = await ev(`({ aberta: !!document.querySelector('#bw-fx-modal.modal .efeito-janela'), inline: document.querySelectorAll('#bw-fx-modal [onclick], #bw-fx-modal [oninput]').length })`);
check('clicar no selo abre a janela do efeito (padrão .modal, sem inline)', janela.aberta && janela.inline === 0, janela);
await ev(`document.querySelector('#bw-fx-modal [data-acao="efeitos.rodadas"][data-arg="1"]').click()`); await sleep(150);
await ev(`(() => { const n = document.querySelector('#bw-fx-modal input[data-arg="note"]'); n.value = 'dif. 14'; n.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const ed = await ev(`({ r: ensureSheetEffects(playerSheet)[0].rounds, nota: ensureSheetEffects(playerSheet)[0].note, tela: document.querySelector('#bw-fx-modal .efeito-janela__valor').textContent })`);
check('janela: +1 rodada e nota gravam', ed.r === 3 && ed.nota === 'dif. 14' && /3 rodada/.test(ed.tela), ed);
await ev(`document.querySelector('#bw-fx-modal [data-acao="efeitos.rodadas"][data-arg="sem"]').click()`); await sleep(150);
check('∞ deixa sem duração', await ev(`ensureSheetEffects(playerSheet)[0].rounds === null && document.querySelector('#content-area .efeito-chip__rodadas').textContent === '∞'`));
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(150);
check('Esc fecha a janela do efeito', await ev(`!document.getElementById('bw-fx-modal')`));
await ev(`document.querySelector('#content-area .efeito-chip').click()`); await sleep(150);
await ev(`document.querySelector('#bw-fx-modal [data-acao="efeitos.remover"]').click()`); await sleep(200);
check('"Remover efeito" tira da ficha e fecha', await ev(`ensureSheetEffects(playerSheet).length === 0 && !document.getElementById('bw-fx-modal') && !!document.querySelector('#content-area .efeitos__vazio')`));
await ev(`addEffectFromPicker(${JSON.stringify(efeito)}); ensureSheetEffects(playerSheet)[0].rounds = 1; savePlayerSheet(); refreshEffectsUI()`); await sleep(150);
await ev(`document.querySelector('#content-area [data-acao="efeitos.passar"]').click()`); await sleep(200);
check('"−1 rodada" tira o efeito que acabou', await ev(`ensureSheetEffects(playerSheet).length === 0`));

await app.finish();
