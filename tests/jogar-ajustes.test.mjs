// Jogar: o que era o Simulador (screens/jogar-ajustes.js) — Modificadores da rolagem,
// editar o perfil de uma ação, rolagem livre — e Efeitos & Condições (ui/efeitos.js).
import { openApp } from './lib/app.mjs';

const app = await openApp('Jogar: modificadores, perfil, rolagem livre e efeitos');
const { ev, check, sleep } = app;
const mudar = (sel, valor) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (el.type === 'checkbox') el.checked = ${JSON.stringify(valor)}; else el.value = ${JSON.stringify(String(valor))}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`;

await ev(`(() => {
  playerSheet = buildGeneratedCharacter().sheet; delete playerSheet.__genSummary; savePlayerSheet();
  simState.history = []; simState.action = { main: '', links: [], aff: {} }; saveSimState();
  localStorage.removeItem('bw_jogar_mods_aberto_v1');
  BW.shell.ir('jogar');
})()`); await sleep(400);

const tela = await ev(`({ simulador: typeof BW.telas.simulador, painel: !!document.getElementById('jogo-mods'), fechado: !document.getElementById('jogo-mods').open, inline: document.querySelectorAll('#content-area [onclick], #content-area [onchange], #content-area [oninput]').length, cartas: document.querySelectorAll('.carta').length, lapis: document.querySelectorAll('.carta [data-acao="jogo.editarPerfil"]').length })`);
check('Simulador saiu; o Jogar tem o painel (fechado) e cada carta um ✏️', tela.simulador === 'undefined' && tela.painel && tela.fechado && tela.inline === 0 && tela.cartas > 0 && tela.lapis === tela.cartas, tela);

// abrir e lembrar
await ev(`document.querySelector('.jogo-mods__resumo').click()`); await sleep(100);
check('abrir o painel fica guardado', await ev(`document.getElementById('jogo-mods').open && BW.core.guardar.ler('bw_jogar_mods_aberto_v1', false) === true`));

// Condição e modificadores
await ev(`document.querySelector('[data-acao="jogo.condicao"][data-arg="advantage"]').click()`); await sleep(200);
check('Vantagem grava, redesenha e aparece no resumo', await ev(`simState.advantageMode === 'advantage' && document.querySelector('[data-acao="jogo.condicao"][data-arg="advantage"]').getAttribute('aria-pressed') === 'true' && document.getElementById('jogo-mods').open && /Vantagem/.test(document.querySelector('.jogo-mods__ativos').textContent)`));
await ev(`(() => { const el = document.querySelector('#jogo-mods input[data-arg="bonusMisc|num|1"]'); el.value = '3'; el.dispatchEvent(new Event('input', { bubbles: true })); window.__el = el; })()`);
check('bônus extra grava ao digitar sem redesenhar', await ev(`simState.bonusMisc === 3 && document.contains(window.__el)`));
await ev(mudar('#jogo-mods input[data-arg="useHeroPoint|check|1"]', true)); await sleep(200);
await ev(`quickRollAttribute('FOR')`); await sleep(300);
const heroi = await ev(`({ d: simState.history[0].dice.join(), total: simState.history[0].totalTest, mod: calcBitsWorldModifier(playerSheet.attributes.FOR ?? 5) })`);
check('Ponto Heroico do painel vale nos testes do Jogar (6, 6, 5 + bônus extra)', heroi.d === '6,6,5' && heroi.total === 17 + heroi.mod + 3, heroi);
await ev(mudar('#jogo-mods input[data-arg="isReaction|check|1"]', true)); await sleep(200);
check('"É uma reação" mostra o nº da reação', await ev(`simState.isReaction && !!document.querySelector('#jogo-mods input[data-arg="reactionCount|num|1"]')`));

// Afinidade do alvo (por elemento das ações) vale no "Usar"
const el = await ev(`document.querySelector('#jogo-mods [data-acao-mudar="jogo.afinidade"]')?.dataset.arg || ''`);
if (el) {
  await ev(mudar(`#jogo-mods select[data-arg="${el}"]`, 'Nulificação (Nl)')); await sleep(200);
  check('afinidade do alvo grava na ação', await ev(`getSimAction().aff[${JSON.stringify(el)}] === 'Nulificação (Nl)'`));
}

// Desligar todos
await ev(`document.querySelector('[data-acao="jogo.limparMods"]').click()`); await sleep(200);
check('"Desligar todos" volta tudo ao normal', await ev(`simState.advantageMode === 'normal' && !simState.useHeroPoint && !simState.isReaction && simState.bonusMisc === 0 && !Object.keys(getSimAction().aff).length && !document.querySelector('.jogo-mods__ativos')`));

// Editar o perfil de uma ação
const uid = await ev(`document.querySelector('.carta [data-acao="jogo.editarPerfil"]').dataset.arg`);
await ev(`document.querySelector('.carta [data-acao="jogo.editarPerfil"][data-arg="${uid}"]').click()`); await sleep(200);
check('✏️ abre a janela com o editor do perfil', await ev(`!!document.querySelector('#bw-perfil-modal .sim-editor')`));
const antesAtr = await ev(`getRollProfile(findSimSource('${uid}')).hitAttrs.includes('SOR')`);
await ev(`document.querySelector('#bw-perfil-modal [data-acao="sim.atrib"][data-arg="${uid}|hitAttrs|SOR"]').click()`); await sleep(200);
await ev(mudar(`#bw-perfil-modal input[data-arg="${uid}|dmgDice|"]`, '2D6 + 1')); await sleep(200);
const perfil = await ev(`(() => { const p = getRollProfile(findSimSource('${uid}')); return { sor: p.hitAttrs.includes('SOR'), dados: p.dmgDice, aberto: !!document.querySelector('#bw-perfil-modal .sim-editor'), chip: document.querySelector('#bw-perfil-modal [data-arg="${uid}|hitAttrs|SOR"]').getAttribute('aria-pressed'), previa: document.querySelector('#bw-perfil-modal .sim-ajuda').textContent }; })()`);
check('editor: atributo do acerto e dados gravam, a janela redesenha aberta', perfil.sor === !antesAtr && perfil.dados === '2d6+1' && perfil.aberto && perfil.chip === String(!antesAtr) && /2d6\+1/.test(perfil.previa), perfil);
await ev(`document.querySelector('#bw-perfil-modal [data-acao="sim.perfilPadrao"]').click()`); await sleep(200);
await ev(`document.querySelector('#bw-perfil-modal [data-acao="janela.fechar"]').click()`); await sleep(200);
check('"Pronto" fecha a janela', await ev(`!document.getElementById('bw-perfil-modal')`));

// Rolagem livre
await ev(`document.querySelector('.jogo-testes [data-acao="jogo.rolagemLivre"]').click()`); await sleep(200);
await ev(mudar('#bw-livre-modal select[data-arg="attrKey||"]', 'AGI'));
await ev(`(() => { const d = document.querySelector('#bw-livre-modal input[data-arg="damageDice||"]'); d.value = '1d4'; d.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const n0 = await ev(`simState.history.length`);
await ev(`document.querySelector('#bw-livre-modal [data-acao="jogo.rolarLivre"]').click()`); await sleep(400);
const livre = await ev(`({ n: simState.history.length, attr: simState.attrKey, label: simState.history[0].label, dano: (simState.history[0].dmgFaces || []).map(f => f.s).join(), fechou: !document.getElementById('bw-livre-modal'), view: currentView })`);
check('rolagem livre: AGI + 1d4, registra e fecha a janela', livre.n === n0 + 1 && livre.attr === 'AGI' && /AGI/.test(livre.label) && livre.dano === '4' && livre.fechou && livre.view === 'SHEET', livre);

// PA inicial
await ev(`playerSheet.vitals.paCur = 0; savePlayerSheet(); renderCharacterSheetView()`); await sleep(150);
await ev(`document.querySelector('[data-acao="jogo.paInicial"]').click()`); await sleep(150);
check('"PA inicial" volta o PA atual ao inicial', await ev(`playerSheet.vitals.paCur === (Number(playerSheet.vitals.paInit) || 6)`));

// Efeitos & Condições: o mesmo bloco no Jogar e no Editar
await ev(`ensureSheetEffects(playerSheet).splice(0); savePlayerSheet(); renderCharacterSheetView()`); await sleep(200);
const efeito = await ev(`getEffectsCatalog().find(e => !e.mech?.intensity).id`);
await ev(`(() => { const d = document.querySelector('#sheet-effects-box input[data-acao-digitar="efeitos.duracao"]'); d.value = '2'; d.dispatchEvent(new Event('input', { bubbles: true })); addEffectFromPicker(${JSON.stringify(efeito)}); })()`); await sleep(200);
check('aplicar efeito no Jogar: selo com a duração', await ev(`BW.telas.ficha.modo() === 'jogar' && document.querySelectorAll('#sheet-effects-box .efeito-chip').length === 1 && document.querySelector('#sheet-effects-box .efeito-chip__rodadas').textContent === '2r'`));
await ev(`BW.shell.ir('ficha')`); await sleep(300);
check('o mesmo efeito aparece no bloco da Ficha (Editar)', await ev(`document.querySelectorAll('#content-area .efeitos .efeito-chip').length === 1`));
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
