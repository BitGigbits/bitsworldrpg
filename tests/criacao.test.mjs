// Criação v1.0: Wizard (screens/wizard.js) e Gerador (screens/gerador.js).
// O Wizard é usado pela janela: campos gravam no estado, Próximo segura passo
// fora das regras, os 6 passos andam e Finalizar cria a ficha. O Gerador:
// arquétipo, raça base do Morto-Vivo, nível e gerar.
import { openApp } from './lib/app.mjs';

const app = await openApp('Criação v1.0 (Wizard e Gerador)');
const { ev, check, sleep } = app;
const visivel = id => `!document.getElementById('${id}').classList.contains('hidden') && getComputedStyle(document.getElementById('${id}')).display !== 'none'`;
const mudar = (sel, valor) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(String(valor))}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`;
const digitar = (sel, valor) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(valor)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
const clicar = sel => `document.querySelector(${JSON.stringify(sel)}).click()`;

// ---------------------------------------------------------------- Wizard
await ev(`clearWizardDraft(); openWizardModal()`); await sleep(200);
const aberto = await ev(`({ vis: ${visivel('wizard-modal')}, passos: document.querySelectorAll('#wizard-passos .passo').length, atual: document.querySelector('#wizard-passos .is-atual')?.dataset.arg, prevOff: document.getElementById('wiz-prev-btn').disabled, legado: document.querySelectorAll('#wizard-modal [onclick], #wizard-modal [onchange], #wizard-modal [oninput]').length })`);
check('Wizard abre no passo 1, com 6 passos e sem handlers inline', aberto.vis && aberto.passos === 6 && aberto.atual === '1' && aberto.prevOff && aberto.legado === 0, aberto);

await ev(digitar('#wizard-body input[data-arg="name"]', ''));
await ev(clicar('#wiz-next-btn')); await sleep(150);
check('Próximo segura o passo com campo obrigatório vazio', await ev(`wizardStep === 1 && !!document.querySelector('#wizard-body .criacao__avisos') && document.getElementById('wiz-next-btn').classList.contains('is-bloqueado')`));

await ev(digitar('#wizard-body input[data-arg="name"]', 'Lyra Testa'));
check('digitar o nome grava no estado e no rascunho', await ev(`wizardData.name === 'Lyra Testa' && loadWizardDraft()?.data?.name === 'Lyra Testa'`));

const morto = await ev(`getGrimoireCatalog().races.find(r => isUndeadRace(r))?.id || ''`);
const comSub = await ev(`getGrimoireCatalog().races.find(r => !isUndeadRace(r) && (r.subraces || []).length)?.id || ''`);
if (morto) {
  await ev(mudar('#wizard-body select[data-arg^="raceId|"]', morto)); await sleep(100);
  check('Morto-Vivo pede a raça original', await ev(`wizardData.raceId === ${JSON.stringify(morto)} && !!document.querySelector('#wizard-body select[data-arg^="baseRaceId|"]')`));
}
if (comSub) {
  await ev(`wizardData.subraceIdx = 0; wizardData.selectedRaceChoiceSkillIdx = 0`);
  await ev(mudar('#wizard-body select[data-arg^="raceId|"]', comSub)); await sleep(100);
  check('trocar de raça zera sub-raça e habilidade racial escolhida', await ev(`wizardData.raceId === ${JSON.stringify(comSub)} && wizardData.subraceIdx === '' && wizardData.selectedRaceChoiceSkillIdx === '' && !!document.querySelector('#wizard-body select[data-arg^="subraceIdx|"]')`));
}

// escolhas válidas (as mesmas do Gerador), com nome; o resto é pela janela
await ev(`(() => { const ch = generateCreationChoices(getGrimoireCatalog(), GENERATOR_ARCHETYPES[1]); Object.assign(wizardData, JSON.parse(JSON.stringify(ch)), { name: 'Lyra Testa', gmOverride: false, createInNewSlot: false }); renderWizardStep(); })()`);
check('escolhas geradas não têm pendência', await ev(`getWizardAllIssues(5).length === 0`), await ev(`getWizardAllIssues(5)`));

await ev(clicar('#wiz-next-btn')); await sleep(150);
check('Próximo vai ao passo 2', await ev(`wizardStep === 2 && document.querySelector('#wizard-passos .is-atual').dataset.arg === '2' && !document.getElementById('wiz-prev-btn').disabled`));
const aloc = await ev(`({ ...wizardData.allocations })`);
const k1 = Object.keys(aloc)[0];
const k2 = Object.keys(aloc).find(k => aloc[k] !== aloc[k1]);
await ev(mudar(`#wizard-body select[data-arg^="allocations.${k1}|"]`, aloc[k2]));
await ev(mudar(`#wizard-body select[data-arg^="allocations.${k2}|"]`, aloc[k1])); await sleep(100);
check('trocar alocações grava número e o passo segue válido', await ev(`wizardData.allocations[${JSON.stringify(k1)}] === ${aloc[k2]} && wizardData.allocations[${JSON.stringify(k2)}] === ${aloc[k1]} && getWizardStepIssues(2).length === 0`));

await ev(clicar('#wizard-passos .passo[data-arg="3"]')); await sleep(150);
const nasc = await ev(`({ passo: wizardStep, campos: document.querySelectorAll('#wizard-body select[data-arg^="birthResists."]').length, n: wizardData.birthResists.length })`);
check('aba do passo 3 abre a nascença com um campo por resistência', nasc.passo === 3 && nasc.campos === nasc.n, nasc);
if (nasc.n) {
  const el = await ev(`BASE_ELEMENTS_LIST.find(e => e.id !== wizardData.birthResists[0]).id`);
  await ev(mudar('#wizard-body select[data-arg^="birthResists.0|"]', el)); await sleep(100);
  check('resistência de nascença grava no índice certo', await ev(`wizardData.birthResists[0] === ${JSON.stringify(el)} && Array.isArray(wizardData.birthResists)`));
}

for (const p of [4, 5, 6]) { await ev(clicar('#wiz-next-btn')); await sleep(150); }
const rev = await ev(`({ passo: wizardStep, botao: document.getElementById('wiz-next-btn').textContent, nome: document.querySelector('#wizard-body .criacao__dado strong')?.textContent })`);
check('passo 6 mostra a revisão e o botão Finalizar', rev.passo === 6 && /Finalizar/.test(rev.botao) && rev.nome === 'Lyra Testa', rev);

await ev(clicar('#wizard-body input[data-arg="createInNewSlot"]')); await sleep(100);
const antes = await ev(`sheetsStore.sheets.length`);
await ev(clicar('#wiz-next-btn')); await sleep(400);
const fim = await ev(`({ n: sheetsStore.sheets.length, nome: playerSheet.info.name, fechado: !(${visivel('wizard-modal')}), rascunho: loadWizardDraft() })`);
check('Finalizar cria a ficha em novo slot, fecha e apaga o rascunho', fim.n === antes + 1 && fim.nome === 'Lyra Testa' && fim.fechado && !fim.rascunho, fim);

// ---------------------------------------------------------------- Gerador
await ev(`openGeneratorModal()`); await sleep(200);
check('Gerador abre sem handlers inline', await ev(`${visivel('generator-modal')} && document.querySelectorAll('#generator-modal [onclick], #generator-modal [onchange], #generator-modal [oninput]').length === 0 && document.querySelectorAll('#generator-body .arquetipo').length === GENERATOR_ARCHETYPES.length`));

const arq = await ev(`GENERATOR_ARCHETYPES[2].id`);
await ev(clicar(`#generator-body .arquetipo[data-arg="${arq}"]`)); await sleep(100);
check('arquétipo escolhido fica marcado', await ev(`generatorConfig.archetypeId === ${JSON.stringify(arq)} && document.querySelector('#generator-body .arquetipo.is-ativo').dataset.arg === ${JSON.stringify(arq)}`));

if (morto) {
  await ev(`generatorConfig.subraceIdx = 0`);
  await ev(mudar('#generator-body select[data-arg^="raceId|"]', morto)); await sleep(100);
  check('Morto-Vivo no Gerador mostra a raça original e zera a sub-raça', await ev(`generatorConfig.raceId === ${JSON.stringify(morto)} && generatorConfig.subraceIdx === 'RANDOM' && !!document.querySelector('#generator-body select[data-arg^="baseRaceId|"]')`));
  await ev(mudar('#generator-body select[data-arg^="raceId|"]', 'RANDOM')); await sleep(100);
}

await ev(digitar('#generator-body input[data-acao-digitar="gen.nivel"]', '99'));
check('nível é limitado ao máximo e acende as opções de nível', await ev(`generatorConfig.level === MAX_CHAR_LEVEL && !document.getElementById('gen-nivel').classList.contains('is-apagado')`));
await ev(digitar('#generator-body input[data-acao-digitar="gen.nivel"]', '3'));
await ev(digitar('#generator-body #gen-nome', 'Orin Gerado'));
const antes2 = await ev(`sheetsStore.sheets.length`);
await ev(`generatorConfig.createInNewSlot = true`);
await ev(clicar('#generator-modal [data-acao="gen.gerar"]')); await sleep(600);
const gerado = await ev(`({ n: sheetsStore.sheets.length, nome: playerSheet.info.name, nivel: Number(playerSheet.info.level), fechado: !(${visivel('generator-modal')}) })`);
check('Gerar cria a ficha no nível pedido em novo slot', gerado.n === antes2 + 1 && gerado.nome === 'Orin Gerado' && gerado.nivel === 3 && gerado.fechado, gerado);

await app.finish();
