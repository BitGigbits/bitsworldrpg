// F6: Centro de Treinamento (screens/treino.js) em v1.0. Regras em legacy/training.js.
// Só os casos de borda: sem handlers inline, puxar da ficha, campos do treino,
// sessão (horas, pausa manual), executar 1 hora e o Guia do Mestre.
import { openApp } from './lib/app.mjs';

const app = await openApp('Treinamento v1.0');
const { ev, check, sleep } = app;
const mudar = (sel, valor) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (el.type === 'checkbox') el.checked = ${JSON.stringify(valor)}; else el.value = ${JSON.stringify(String(valor))}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);

await ev(`playerSheet.trainings = []; playerSheet.vitals.energy = 3; playerSheet.vitals.mood = 3; playerSheet.vitals.trainingInjuryFails = 0; playerSheet.vitals.trainingInjured = false; savePlayerSheet(); trainingSession.logs = []; trainingSession.status = 'IDLE'; trainingSession.currentStepIndex = 0; openTrainingView()`); await sleep(400);
check('Treino sem handlers inline', await ev(`document.querySelectorAll('#content-area [onclick], #content-area [onchange], #content-area [oninput]').length`) === 0);

await mudar('select[data-acao-mudar="treino.puxar"][data-arg="attribute"]', 'AGI'); await sleep(200);
const puxado = await ev(`(() => { const t = playerSheet.trainings[0]; return { cat: t?.category, attr: t?.attrRef, alvo: trainingSession.targetKey, sel: document.querySelector('.treino-item.is-selecionado')?.dataset.cat, volta: document.querySelector('select[data-arg="attribute"]').value }; })()`);
check('puxar atributo cria o treino, seleciona e volta o seletor para o rótulo', puxado.cat === 'atributo' && puxado.attr === 'AGI' && puxado.alvo === 'training:0' && puxado.sel === 'atributo' && puxado.volta === '', puxado);
check('Sorte não aparece para treinar', await ev(`![...document.querySelectorAll('select[data-arg="attribute"] option')].some(o => o.value === 'SOR')`));

await mudar('select[data-acao-mudar="treino.item"][data-arg="training|0|category|"]', 'livro'); await sleep(200);
await mudar('select[data-acao-mudar="treino.item"][data-arg="training|0|bookKind|"]', 'tecnico'); await sleep(200);
await mudar('select[data-acao-mudar="treino.item"][data-arg="training|0|rank|"]', 'C'); await sleep(200);
const livro = await ev(`(() => { const t = playerSheet.trainings[0]; return { cat: t.category, kind: t.bookKind, rank: t.rank, regra: document.querySelector('.treino-item.is-selecionado .treino-regra').textContent, attr: trainingSession.attrKey }; })()`);
check('trocar para Livro técnico Rank C: campos certos, regra Médio e atributo INT', livro.cat === 'livro' && livro.kind === 'tecnico' && livro.rank === 'C' && /Médio/.test(livro.regra) && livro.attr === 'INT', livro);
await ev(`(() => { const i = document.querySelector('input[data-acao-digitar="treino.item"][data-arg="training|0|exp|num|0"]'); window.__exp = i; i.value = '40'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(100);
check('digitar EXP grava sem redesenhar', await ev(`playerSheet.trainings[0].exp === 40 && document.contains(window.__exp)`));
await mudar('input[data-acao-mudar="treino.item"][data-arg="training|0|maxExp|num"]', 500); await sleep(200);
check('mudar a EXP para subir vira manual, com "↺ auto"', await ev(`playerSheet.trainings[0].maxExpManual === true && !!document.querySelector('[data-acao="treino.autoExp"]')`));
await ev(`document.querySelector('[data-acao="treino.autoExp"]').click()`); await sleep(200);
check('"↺ auto" volta à EXP da regra', await ev(`playerSheet.trainings[0].maxExpManual === false && !document.querySelector('[data-acao="treino.autoExp"]')`));

await mudar('input[data-arg="totalHours|horas"]', 40); await sleep(200);
check('horas do plano param em 24', await ev(`trainingSession.totalHours === 24 && document.querySelector('input[data-arg="totalHours|horas"]').value === '24'`));
await mudar('input[data-arg="totalHours|horas"]', 3); await sleep(200);
await ev(`document.querySelector('[data-acao="treino.pausa"][data-arg="1"]').click()`); await sleep(200);
check('clicar numa hora da previsão vira Pausa', await ev(`document.querySelector('[data-acao="treino.pausa"][data-arg="1"]').dataset.tipo === 'pause' && /Executar treinamento \\(3h\\)/.test(document.querySelector('[data-acao="treino.executar"]').textContent)`));
await mudar('input[data-acao-mudar="treino.apoio"][data-arg="equip"]', true); await sleep(200);
check('marcar apoio liga o cartão', await ev(`trainingSession.aids.equip === true && document.querySelector('input[data-arg="equip"]').closest('.treino-apoio__item').classList.contains('is-ativo')`));

await ev(`document.querySelector('[data-acao="treino.hora"]').click()`); await sleep(300);
const hora = await ev(`({ logs: trainingSession.logs.length, tela: document.querySelectorAll('.treino-registro li').length, passo: trainingSession.currentStepIndex, en: playerSheet.vitals.energy })`);
check('"+1 hora" treina uma hora, gasta Energia e registra', hora.logs === 1 && hora.tela === 1 && hora.passo === 1 && hora.en === 2, hora);
await ev(`document.querySelector('[data-acao="treino.estado"][data-arg="energy|1"]').click()`); await sleep(150);
check('Energia +1 na barra do Treino grava na ficha e fica no Treino', await ev(`playerSheet.vitals.energy === 3 && !!document.querySelector('.treino')`));

await ev(`isGMMode = true; updateGMUI(); renderTrainingView(); document.querySelector('[data-acao="treino.guiaEditar"]').click()`); await sleep(200);
await ev(`(() => { document.getElementById('training-guide-editor').value = '# Guia da mesa\\n• **Regra** nova'; document.querySelector('[data-acao="treino.guiaSalvar"]').click(); })()`); await sleep(200);
const guia = await ev(`({ salvo: appData.trainingGuide, h3: document.querySelector('.treino-guia h3')?.textContent, forte: document.querySelector('.treino-guia li strong')?.textContent })`);
check('Mestre edita e salva o Guia; negrito vira <strong>', guia.salvo.startsWith('# Guia da mesa') && guia.h3 === 'Guia da mesa' && guia.forte === 'Regra', guia);
await ev(`document.querySelector('[data-acao="treino.guiaEditar"]').click()`); await sleep(100);
await ev(`document.querySelector('[data-acao="treino.guiaPadrao"]').click()`); await sleep(100);
await ev(`document.getElementById('confirm-modal-ok-btn').click()`); await sleep(200);
check('"Voltar ao texto padrão" apaga o guia próprio', await ev(`appData.trainingGuide === '' && /Como funciona o Treinamento/.test(document.querySelector('.treino-guia h3').textContent)`));

await app.finish();
