// Ficha v1.0: tela de status, afinidades sempre abertas, abas, e que cada
// controle continua chamando a regra de sempre (gravação e atualizações sem redesenho).
import fs from 'fs';
import path from 'path';
import { openApp, ROOT } from './lib/app.mjs';

const app = await openApp('Ficha v1.0');
const { ev, check, sleep } = app;
const odinson = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'odinson.json'), 'utf8');

// Carrega uma ficha real (formato antigo) na ficha ativa
await ev(`(() => {
  playerSheet = ensureSheetStructure(JSON.parse(${JSON.stringify(odinson)}));
  savePlayerSheet();
  BW.shell.ir('ficha');
})()`);
await sleep(400);

const base = await ev(`({
  view: currentView,
  nome: document.getElementById('ficha-nome')?.textContent,
  nivel: document.getElementById('sheet-header-level-label')?.textContent,
  afinidades: document.querySelectorAll('#sheet-sec-elements .afinidades')[0]?.querySelectorAll('.afinidade').length,
  abas: document.querySelectorAll('.ficha-abas .aba').length,
  secoes: ['identity','progress','vitals','attrs','elements','comp','skills','slots','basic-attacks','inventory','story'].filter(k => !document.getElementById('sheet-sec-' + k))
})`);
check('ficha antiga abre na tela nova com nome e nível', base.view === 'SHEET' && base.nome === await ev(`playerSheet.info.name || 'Sem Nome'`) && base.nivel === String(await ev(`playerSheet.info.level`)), base);
check('tabela de afinidades sempre aberta: 10 elementos (Físico só quando existe)', base.afinidades === 10, base);
check('8 abas e todas as seções sheet-sec-* presentes', base.abas === 8 && base.secoes.length === 0, base);

// HP −5 pelo botão: grava e atualiza rótulo e barra sem redesenhar
const hp = await ev(`(() => {
  playerSheet.vitals.hpCur = playerSheet.vitals.hpMax; savePlayerSheet(); renderCharacterSheetView();
  const marca = document.getElementById('ficha-nome'); marca.dataset.t = '1';
  document.querySelector('[data-acao="ficha.vital"][data-arg="hp|-5"]').click();
  return { cur: playerSheet.vitals.hpCur, max: playerSheet.vitals.hpMax, rotulo: document.getElementById('vital-label-hp').textContent,
    largura: document.getElementById('vital-bar-hp').style.width, mesmaTela: document.getElementById('ficha-nome').dataset.t === '1' };
})()`);
check('HP −5 grava, atualiza rótulo e barra sem redesenhar', hp.cur === hp.max - 5 && hp.rotulo === `${hp.cur}/${hp.max}` && hp.largura !== '100%' && hp.mesmaTela, hp);

// Atributo digitado: MOD do livro e cor pelo sinal
const atr = await ev(`(() => {
  const inp = document.querySelector('[data-acao-digitar="ficha.atributo"][data-arg="FOR"]');
  inp.value = '15'; inp.dispatchEvent(new Event('input', { bubbles: true }));
  const mod = document.getElementById('attr-mod-FOR');
  return { valor: playerSheet.attributes.FOR, mod: mod.textContent, sinal: mod.dataset.sinal, esperado: formatMod(calcBitsWorldModifier(15)) };
})()`);
check('atributo digitado grava e mostra o MOD do livro', atr.valor === 15 && atr.mod === atr.esperado && atr.sinal === 'pos', atr);

// Cristal de Controle Elemental: grava e sincroniza a competência
const ctrl = await ev(`(() => {
  document.querySelector('[data-acao="ficha.controle"][data-arg="trovao|3"]').click();
  const c = playerSheet.competencies.find(x => /controle elemental \\(trov/i.test(x.name || ''));
  return { controle: playerSheet.elements.trovao.control, comp: c ? c.level : null,
    acesos: document.querySelectorAll('.afinidade [data-arg^="trovao|"].is-aceso').length };
})()`);
check('cristal +3 grava o Controle e acende 4 cristais (0 a +3)', ctrl.controle === 3 && ctrl.acesos === 4, ctrl);

// Clicar no cristal da ponta recolhe um passo (igual à ficha antiga)
const recolhe = await ev(`(() => { document.querySelector('[data-acao="ficha.controle"][data-arg="fogo|2"][title="+3"]').click(); return playerSheet.elements.fogo.control; })()`);
check('cristal da ponta (+3) recolhe para +2', recolhe === 2, recolhe);

// Afinidade escolhida no select
const aff = await ev(`(() => {
  const sel = document.querySelector('[data-acao-mudar="ficha.afinidade"][data-arg="gelo"], [data-acao-mudar="ficha.afinidade"][data-arg="agua"]') || document.querySelectorAll('[data-acao-mudar="ficha.afinidade"]')[1];
  const chave = sel.dataset.arg;
  sel.value = 'Absorção (Ab)'; sel.dispatchEvent(new Event('change', { bubbles: true }));
  const card = document.querySelector('[data-acao-mudar="ficha.afinidade"][data-arg="' + chave + '"]').closest('.afinidade');
  return { gravado: playerSheet.elements[chave].affinity, cor: card.dataset.aff };
})()`);
check('afinidade escolhida grava e pinta o cartão', aff.gravado === 'Absorção (Ab)' && aff.cor === 'abs', aff);

// Físico: opcional, entra no fim, só afinidade (sem cristais); some ao remover
const fis = await ev(`(() => {
  document.querySelector('[data-acao="ficha.fisicoNovo"]').click();
  const cards = document.querySelectorAll('#sheet-sec-elements .afinidades')[0].querySelectorAll('.afinidade');
  const r = { total: cards.length, ultimo: cards[cards.length - 1].querySelector('.afinidade__nome').textContent,
    semCristais: !document.querySelector('[data-acao="ficha.controle"][data-arg^="fisico|"]') };
  document.querySelector('[data-acao="ficha.fisicoRemover"]').click();
  r.depois = document.querySelectorAll('#sheet-sec-elements .afinidades')[0].querySelectorAll('.afinidade').length;
  r.gravado = playerSheet.elements.fisico.affinity;
  return r;
})()`);
check('Físico opcional: adiciona no fim, sem Controle, e remove', fis.total === 11 && fis.ultimo === 'Físico' && fis.semCristais && fis.depois === 10 && fis.gravado === 'Neutro', fis);
const fisRaca = await ev(`(() => { playerSheet.elements.fisico = { control: 0, affinity: 'Resistência (Re)' }; return BW.core.temAfinidadeFisica(playerSheet) && !BW.core.temAfinidadeFisica({ elements: { fisico: { affinity: 'Neutro' } } }); })()`);
check('Físico aparece sozinho quando a afinidade não é Neutro (raça)', fisRaca);
await ev(`playerSheet.elements.fisico = { control: 0, affinity: 'Neutro', visible: false }; renderCharacterSheetView();`);

// Elemento superior: adicionar, cristais e afinidade próprios
const sup = await ev(`(() => {
  const antes = playerSheet.superiorElements.length;
  document.querySelector('[data-acao="ficha.supNovo"]').click();
  const i = playerSheet.superiorElements.length - 1;
  document.querySelector('[data-acao="ficha.controle"][data-arg="sup:' + i + '|2"]').click();
  return { antes, depois: playerSheet.superiorElements.length, controle: playerSheet.superiorElements[i].control };
})()`);
check('elemento superior: adiciona e grava o Controle', sup.depois === sup.antes + 1 && sup.controle === 2, sup);

// Abas: clique, Q/E e revelar (validador)
await ev(`document.querySelector('[data-acao="ficha.aba"][data-arg="inventario"]').click()`);
check('clique na aba mostra só o painel dela', await ev(`!document.getElementById('ficha-painel-inventario').hidden && document.getElementById('ficha-painel-combate').hidden`));
await ev(`document.activeElement.blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }))`);
check('E vai para a próxima aba', await ev(`!document.getElementById('ficha-painel-progressao').hidden`));
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'q' })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'q' }))`);
check('Q volta duas abas', await ev(`!document.getElementById('ficha-painel-slots').hidden`));
await ev(`scrollSheetSection('sheet-sec-identity')`);
check('validador (scrollSheetSection) abre a aba da seção', await ev(`!document.getElementById('ficha-painel-identidade').hidden`));

// Campo de nome atualiza a cabeça e o seletor de fichas
const nome = await ev(`(() => {
  const inp = document.querySelector('[data-acao-digitar="ficha.texto"][data-arg="info.name"]');
  inp.value = 'Teste Ficha'; inp.dispatchEvent(new Event('input', { bubbles: true }));
  return { gravado: playerSheet.info.name, cabeca: document.getElementById('ficha-nome').textContent,
    seletor: document.querySelector('#sheet-slot-selector option:checked').textContent.trim() };
})()`);
check('nome digitado atualiza cabeça e seletor', nome.gravado === 'Teste Ficha' && nome.cabeca === 'Teste Ficha' && nome.seletor.startsWith('Teste Ficha'), nome);

// Energia: botão chama a regra e redesenha com o estado novo
const en = await ev(`(() => {
  document.querySelector('[data-acao="ficha.aba"][data-arg="combate"]').click();
  playerSheet.vitals.energy = 1; savePlayerSheet(); renderCharacterSheetView();
  document.querySelector('[data-acao="ficha.estado"][data-arg="energy|-1"]').click();
  return { valor: playerSheet.vitals.energy, rotulo: document.querySelector('.estado strong').textContent };
})()`);
check('Energia −1 vira "Cansado"', en.valor === 0 && en.rotulo === 'Cansado', en);

// A aba escolhida sobrevive ao redesenho
await ev(`document.querySelector('[data-acao="ficha.aba"][data-arg="historia"]').click(); renderCharacterSheetView();`);
check('aba ativa continua depois de redesenhar', await ev(`!document.getElementById('ficha-painel-historia').hidden`));

// Ficha impressa (A4): cheia e em branco
const a4 = await ev(`(() => {
  const cheia = BW.telas.fichaImpressa.html(playerSheet);
  const branca = BW.telas.fichaImpressa.html(playerSheet, { branca: true });
  const conta = (h, c) => (h.match(new RegExp('class="' + c + '"', 'g')) || []).length;
  return { nome: cheia.includes('Teste Ficha'), fontes: cheia.includes('@font-face') && cheia.includes('Chakra Petch'),
    lixo: /undefined|NaN|\\[object /.test(cheia.replace(/<style>[\\s\\S]*?<\\/style>/, '')),
    afinidades: conta(cheia, 'af'), legado: buildPrintableSheetHTML(playerSheet) === cheia,
    brancaSemNome: !branca.includes('Teste Ficha'), brancaAfinidades: conta(branca, 'af') };
})()`);
check('ficha A4: nome, fontes embutidas, sem undefined/NaN', a4.nome && a4.fontes && !a4.lixo, a4);
check('ficha A4: 10 elementos + superiores na tabela de afinidades', a4.afinidades >= 11, a4);
check('ficha A4 em branco: sem os dados do personagem', a4.brancaSemNome && a4.brancaAfinidades === 13, a4);
check('buildPrintableSheetHTML (Sala do Mestre) usa a ficha nova', a4.legado, a4);

await app.finish();
