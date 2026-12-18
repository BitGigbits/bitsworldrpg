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
  abas: document.querySelectorAll('.ficha-abas [role=tab]').length,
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

// Ajuste da barra (popover): Dano / Cura / Definir, atalho, Porta da Morte e fechar fora
const pop = await ev(`(async () => {
  const w = () => new Promise(r => setTimeout(r, 60));
  const v = playerSheet.vitals; v.hpMax = 40; v.hpCur = 40; bwDeathReset(v); savePlayerSheet(); renderCharacterSheetView(); await w();
  const o = {};
  document.querySelector('.vital--hp .vital__abrir').click(); await w();
  o.aberto = !document.getElementById('vital-pop-hp').hidden;
  const q = document.querySelector('#vital-pop-hp [data-vital-qtd]');
  q.value = '12'; document.querySelector('[data-arg="hp|dano"]').click(); o.dano = v.hpCur;
  q.value = '5'; document.querySelector('[data-arg="hp|cura"]').click(); o.cura = v.hpCur;
  q.value = '7'; document.querySelector('[data-arg="hp|definir"]').click(); o.def = v.hpCur;
  q.value = '99'; document.querySelector('[data-arg="hp|dano"]').click(); o.morte = v.deathState; o.zero = v.hpCur;
  o.rotulo = document.getElementById('vital-label-hp').textContent;
  document.querySelector('.vital--mp .vital__barra').click(); await w();
  o.trocou = document.getElementById('vital-pop-hp').hidden && !document.getElementById('vital-pop-mp').hidden;
  document.body.click(); await w(); o.fora = document.getElementById('vital-pop-mp').hidden;
  return o;
})()`);
check('ajuste da barra: Dano/Cura/Definir, Porta da Morte e um aberto por vez',
  pop.aberto && pop.dano === 28 && pop.cura === 33 && pop.def === 7 && pop.zero === 0 && pop.morte === 'down' && pop.rotulo === '0/40' && pop.trocou && pop.fora, pop);

// Abas logo abaixo da cabeça (antes dos Vitais); tocar rola até o painel; Status volta
const ab = await ev(`(async () => {
  renderCharacterSheetView(); window.scrollTo(0, 0); await new Promise(r => setTimeout(r, 60));
  const nav = document.querySelector('.ficha-abas'), cab = document.querySelector('.ficha-cabeca'), st = document.getElementById('ficha-status');
  const o = { ordem: !!(cab.compareDocumentPosition(nav) & 4) && !!(nav.compareDocumentPosition(st) & 4), preso: getComputedStyle(nav).position === 'sticky' };
  document.querySelector('[data-acao="ficha.aba"][data-arg="habilidades"]').click(); await new Promise(r => setTimeout(r, 900));
  const p = document.getElementById('ficha-painel-habilidades').getBoundingClientRect();
  o.rolou = window.scrollY > 300 && p.top >= 0 && p.top < window.innerHeight / 2 && !document.getElementById('ficha-painel-habilidades').hidden;
  document.querySelector('[data-acao="ficha.status"]').click(); await new Promise(r => setTimeout(r, 900));
  o.voltou = Math.abs(document.getElementById('ficha-status').getBoundingClientRect().top - nav.getBoundingClientRect().bottom) < 60;
  document.querySelector('[data-acao="ficha.aba"][data-arg="combate"]').click(); window.scrollTo(0, 0);
  return o;
})()`);
check('abas logo abaixo da cabeça, presas; tocar rola até o painel e Status volta', ab.ordem && ab.preso && ab.rolou && ab.voltou, ab);

// Faixa de afinidades: 10 botões, Neutro sem controle apagado; tocar abre e fecha o cartão
const fx = await ev(`(async () => {
  renderCharacterSheetView(); await new Promise(r => setTimeout(r, 60));
  const bs = [...document.querySelectorAll('#sheet-sec-elements .aff-faixa')[0].querySelectorAll('.aff-botao')];
  const o = { botoes: bs.length, visiveis: [...document.querySelectorAll('#sheet-sec-elements .afinidade')].filter(c => !c.hidden).length };
  o.apagadosOk = bs.every(b => b.classList.contains('is-apagado') === (b.dataset.aff === 'neutro' && !b.querySelector('.aff-botao__ctrl')));
  bs[2].click(); const card = document.getElementById(bs[2].getAttribute('aria-controls'));
  o.abriu = !card.hidden && bs[2].getAttribute('aria-expanded') === 'true';
  bs[3].click(); o.troca = card.hidden && !document.getElementById(bs[3].getAttribute('aria-controls')).hidden;
  bs[3].click(); o.fechou = document.getElementById(bs[3].getAttribute('aria-controls')).hidden;
  return o;
})()`);
check('faixa de afinidades: 10 botões, Neutro apagado, toque abre/troca/fecha o cartão', fx.botoes === 10 && fx.visiveis === 0 && fx.apagadosOk && fx.abriu && fx.troca && fx.fechou, fx);

// Barra da Ficha: seletor, Desfazer/Refazer e Mesa à vista; Fichas, Imprimir e Roll20 no Mais
const barra = await ev(`(() => {
  const b = document.querySelector('.ficha-barra'); const fora = sel => !!b.querySelector(sel) && !b.querySelector('.ficha-mais__menu ' + sel) || false;
  const menu = b.querySelector('.ficha-mais__menu');
  return { seletor: !!b.querySelector('#sheet-slot-selector'), mesa: fora('[data-acao="ficha.modo"][data-arg="jogar"]') && fora('[data-acao="ficha.modo"][data-arg="editar"]'),
    noMais: ['ficha.fichas', 'ficha.roll20', 'ficha.imprimir'].every(a => menu.querySelector('[data-acao="' + a + '"]')),
    validarFora: !!b.querySelector('.ficha-barra__grupo > [data-acao="val.abrir"]'), problemas: BW.telas.paineis.problemas(playerSheet),
    validarTotal: b.querySelectorAll('[data-acao="val.abrir"]').length };
})()`);
check('barra da Ficha enxuta; Validar fora do menu só com problema', barra.seletor && barra.mesa && barra.noMais && barra.validarTotal === 1 && barra.validarFora === barra.problemas > 0, barra);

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

// Abas de listas no visual novo (Perícias, Habilidades, Slots)
const listas = await ev(`(() => {
  renderCharacterSheetView();
  const r = {};
  r.legado = !document.querySelector('#sheet-sec-comp .mmo-window, #sheet-sec-skills .mmo-window, #sheet-sec-slots .mmo-window');
  const nComp = playerSheet.competencies.length;
  document.querySelector('[data-acao="ficha.novo"][data-arg="competencies"]').click();
  r.compNova = playerSheet.competencies.length === nComp + 1 && playerSheet.competencies[nComp].attr === 'INT';
  const inp = document.getElementById('comp-lvl-' + nComp);
  inp.value = '-1'; inp.dispatchEvent(new Event('input', { bubbles: true }));
  r.compNivel = playerSheet.competencies[nComp].level === -1 && inp.dataset.sinal === 'neg';
  document.querySelector('[data-acao="ficha.mover"][data-arg="competencies|' + nComp + '|-1"]').click();
  r.mover = playerSheet.competencies[nComp - 1].level === -1;
  document.querySelector('[data-acao="ficha.remover"][data-arg="competencies|' + (nComp - 1) + '"]').click();
  r.remover = playerSheet.competencies.length === nComp;
  const m = playerSheet.masteries[0];
  const exp = document.querySelector('[data-acao-digitar="ficha.maestria"][data-arg="0|exp"]');
  exp.value = String((m.maxExp || 350) + 1); exp.dispatchEvent(new Event('input', { bubbles: true }));
  r.maestriaPronta = document.getElementById('mastery-card-0').classList.contains('is-pronta') && !document.getElementById('mastery-ready-0').classList.contains('hidden');
  const desc = document.querySelector('[data-acao-digitar="ficha.item"][data-arg="advantages|0|desc"]');
  desc.value = 'efeito novo'; desc.dispatchEvent(new Event('input', { bubbles: true }));
  r.vantagem = playerSheet.advantages[0].desc === 'efeito novo';
  const nMag = playerSheet.spells.length;
  document.querySelector('[data-acao="ficha.novo"][data-arg="spells"]').click();
  r.magiaNova = playerSheet.spells.length === nMag + 1 && playerSheet.spells[nMag].element === 'Neutro';
  const res = document.querySelector('[data-acao-mudar="ficha.reservaNome"][data-arg="spells|' + nMag + '|name"]');
  res.value = 'Reserva X'; res.dispatchEvent(new Event('change', { bubbles: true }));
  r.reserva = playerSheet.spells[nMag].reserve?.name === 'Reserva X';
  const antes = playerSheet.progression.manualSlots?.tech || 0;
  document.querySelector('[data-acao="ficha.slotManual"][data-arg="tech|1"]').click();
  r.slotManual = (playerSheet.progression.manualSlots?.tech || 0) === antes + 1;
  document.querySelector('[data-acao="ficha.slotManual"][data-arg="tech|-1"]').click();
  const des = document.querySelector('[data-acao-digitar="ficha.atributo"][data-arg="DES"]');
  des.value = '14'; des.dispatchEvent(new Event('input', { bubbles: true }));
  r.bonusDES = document.getElementById('slots-des-summary').textContent.includes('(14)');
  return r;
})()`);
check('abas de listas no visual novo, sem janelas antigas', listas.legado, listas);
check('competência: nova, nível com sinal, mover e remover', listas.compNova && listas.compNivel && listas.mover && listas.remover, listas);

// Ordem das competências: Atributo por padrão; Valor, Nome e Manual à escolha; ▲▼ passa para Manual
const ordem = await ev(`(() => {
  const ATR = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const r = {};
  delete playerSheet.compOrder;
  playerSheet.competencies.push({ name: 'Zzz', attr: 'FOR', level: 0 }, { name: '', attr: 'FOR', level: 4 });
  savePlayerSheet(); renderCharacterSheetView(); BW.telas.ficha.aba('pericias');
  const pos = c => ATR.indexOf(c.attr);
  const nomeadas = playerSheet.competencies.filter(c => c.name.trim());
  r.atributo = nomeadas.every((c, i) => i === 0 || pos(nomeadas[i - 1]) <= pos(c)) && playerSheet.competencies.at(-1).name === '';
  r.seletor = document.querySelector('[data-acao-mudar="ficha.ordemComp"]').value === 'atributo';
  const sel = document.querySelector('[data-acao-mudar="ficha.ordemComp"]');
  sel.value = 'valor'; sel.dispatchEvent(new Event('change', { bubbles: true }));
  const vals = playerSheet.competencies.filter(c => c.name.trim()).map(c => Number(c.level));
  r.valor = playerSheet.compOrder === 'valor' && vals.every((v, i) => i === 0 || vals[i - 1] >= v);
  const s2 = document.querySelector('[data-acao-mudar="ficha.ordemComp"]');
  s2.value = 'nome'; s2.dispatchEvent(new Event('change', { bubbles: true }));
  const nomes = playerSheet.competencies.filter(c => c.name.trim()).map(c => c.name);
  r.nome = nomes.every((n, i) => i === 0 || nomes[i - 1].localeCompare(n, 'pt-BR', { sensitivity: 'base' }) <= 0);
  const segundo = playerSheet.competencies[1];
  document.querySelector('[data-acao="ficha.mover"][data-arg="competencies|1|-1"]').click();
  r.manual = playerSheet.compOrder === 'manual' && playerSheet.competencies[0] === segundo;
  renderCharacterSheetView();
  r.manualFica = playerSheet.competencies[0] === segundo;
  playerSheet.competencies = playerSheet.competencies.filter(c => c.name !== 'Zzz' && c.name.trim());
  delete playerSheet.compOrder; savePlayerSheet(); renderCharacterSheetView();
  return r;
})()`);
await sleep(200); // o − / + entra por um observador, logo depois do desenho
// Controle Elemental com − / + e o número visível (caixa com largura de verdade)
ordem.passo = await ev(`(() => {
  const iCtrl = playerSheet.competencies.findIndex(c => /^controle elemental/i.test(c.name));
  const caixa = document.getElementById('comp-lvl-' + iCtrl);
  return !!caixa.closest('.passo-num') && caixa.getBoundingClientRect().width >= 30;
})()`);
check('competências em ordem de atributo por padrão (sem nome vai para o fim)', ordem.atributo && ordem.seletor, ordem);
check('ordem por valor e por nome', ordem.valor && ordem.nome, ordem);
check('▲▼ passa para a ordem Manual e ela fica', ordem.manual && ordem.manualFica, ordem);
check('nível com − / + e número visível (Controle Elemental)', ordem.passo, ordem);
check('maestria pronta acende o cartão sem redesenhar', listas.maestriaPronta, listas);
check('vantagem: descrição grava ao digitar', listas.vantagem, listas);
check('slot de magia novo com reserva', listas.magiaNova && listas.reserva, listas);
check('slot manual e bônus de DES atualizam', listas.slotManual && listas.bonusDES, listas);

// Inventário, Ataques Básicos, Progressão e História no visual novo
const equipo = await ev(`(() => {
  const q = s => document.querySelector(s);
  const digitar = (el, v, tipo = 'input') => { el.value = v; el.dispatchEvent(new Event(tipo, { bubbles: true })); };
  const inv = playerSheet.inventoryData;
  inv.weightedItems = [{ name: 'Lança', qty: 1, weight: 3, durability: '5/10', notes: '' }];
  inv.freeItems = [{ name: 'Poção', qty: 2, durability: '', notes: '', kind: 'consumivel', use: { hp: '5', consume: true } }];
  inv.extraBags = [];
  savePlayerSheet(); renderCharacterSheetView();
  const r = {};
  r.legado = !q('#sheet-sec-inventory .mmo-window-gold, #sheet-sec-basic-attacks.mmo-window, #sheet-sec-progress.bw-prog-panel, .bw-story-gallery, .auto-expand-textarea');
  // carga atualiza o selo sem redesenhar
  const peso = q('[data-acao-digitar="ficha.invItem"][data-arg="weighted|0|weight"]');
  peso.dataset.t = '1';
  digitar(peso, '9999');
  const selo = document.getElementById('inventory-carry-badge');
  r.carga = inv.weightedItems[0].weight === '9999' && selo.dataset.estado === 'sobrecarga' && selo.textContent.includes('Carga itens') && peso.dataset.t === '1';
  digitar(q('[data-acao-digitar="ficha.invItem"][data-arg="weighted|0|weight"]'), '3');
  r.cargaOk = document.getElementById('inventory-carry-badge').dataset.estado === 'ok';
  // quantidade grava como número
  digitar(q('[data-acao-digitar="ficha.invItem"][data-arg="free|0|qty"]'), '3');
  r.qtd = inv.freeItems[0].qty === 3;
  // durabilidade −1 e usar item
  q('[data-acao="ficha.mecDur"][data-arg="weighted|0|-1"]').click();
  r.dur = inv.weightedItems[0].durability === '4/10';
  playerSheet.vitals.hpCur = 1; savePlayerSheet(); renderCharacterSheetView();
  q('[data-acao="ficha.mecUsar"][data-arg="free|0"]').click();
  r.usar = playerSheet.vitals.hpCur > 1 && playerSheet.inventoryData.freeItems[0].qty === 2;
  // editor de mecânica abre e grava
  q('[data-acao="ficha.mec"][data-arg="free|0"]').click();
  const nota = q('[data-acao-digitar="ficha.mecCampo"][data-arg="free|0|use.note"]');
  digitar(nota, 'brilha');
  r.mec = !!nota && playerSheet.inventoryData.freeItems[0].use.note === 'brilha';
  q('[data-acao="ficha.mec"][data-arg="free|0"]').click();
  // mochila extra: nova, item, peso
  q('[data-acao="ficha.mochilaNova"]').click();
  q('[data-acao="ficha.invNovo"][data-arg="bag:0"]').click();
  digitar(q('[data-acao-digitar="ficha.invItem"][data-arg="bag:0|0|weight"]'), '7');
  r.mochila = playerSheet.inventoryData.extraBags[0].items[0].weight === '7' && document.getElementById('extra-bag-weight-0').textContent.includes('7');
  // equipar vira Ataque Básico
  q('[data-acao="ficha.invEquipar"][data-arg="weightedItems|0"]').click();
  const nomesAtq = [...document.querySelectorAll('#sheet-sec-basic-attacks .ataque')].map(a => a.textContent);
  r.equipar = playerSheet.inventoryData.weightedItems[0].equipped === true && nomesAtq.some(t => t.includes('Lança'));
  // ataque corporal: novo, dado sobe, nome, remover
  const nAtq = (playerSheet.basicAttacks || []).length;
  q('[data-acao="ficha.atqNovo"]').click();
  const novo = playerSheet.basicAttacks[nAtq];
  const uid = getSimSources(playerSheet).find(x => x.obj === novo).uid;
  q('[data-acao="ficha.atqDado"][data-arg="' + uid + '|1"]').click();
  r.dado = playerSheet.basicAttacks[nAtq].roll.dmgDice === '1d4';
  digitar(q('[data-acao-mudar="ficha.atqNome"][data-arg="' + uid + '"]'), 'Cabeçada', 'change');
  r.nomeAtq = playerSheet.basicAttacks[nAtq].name === 'Cabeçada';
  digitar(q('[data-acao-mudar="ficha.atqAtr"][data-arg="' + uid + '|hitAttrs"]'), 'AGI', 'change');
  r.atrAtq = JSON.stringify(playerSheet.basicAttacks[nAtq].roll.hitAttrs) === '["AGI"]';
  q('[data-acao="ficha.atqRemover"][data-arg="' + nAtq + '"]').click();
  r.removerAtq = playerSheet.basicAttacks.length === nAtq;
  // progressão: +10 EXP soma EXP e Pontos de Maestria; pontos de habilidade
  const exp0 = Number(playerSheet.info.exp) || 0, mp0 = Number(playerSheet.progression.masteryPoints) || 0;
  q('[data-acao="ficha.expSomar"][data-arg="10"]').click();
  r.exp = playerSheet.info.exp === exp0 + 10 && playerSheet.progression.masteryPoints === mp0 + 10 && document.getElementById('prog-exp-num').textContent.startsWith(String(exp0 + 10));
  const pt0 = playerSheet.progression.points.tech;
  q('[data-acao="ficha.progPontos"][data-arg="tech|1"]').click();
  r.pontos = playerSheet.progression.points.tech === pt0 + 1;
  q('[data-acao="ficha.progPontos"][data-arg="tech|-1"]').click();
  // história: caixa nova grava
  const hist = q('[data-arg="background"]');
  digitar(hist, 'Era uma vez');
  r.historia = playerSheet.background === 'Era uma vez' && hist.classList.contains('entrada--historia');
  const pers = q('[data-arg="info.personality"]');
  digitar(pers, 'Calmo');
  r.personalidade = playerSheet.info.personality === 'Calmo';
  return r;
})()`);
check('inventário, ataques, progressão e história sem visual antigo', equipo.legado, equipo);
check('inventário: peso atualiza a carga sem redesenhar; quantidade é número', equipo.carga && equipo.cargaOk && equipo.qtd, equipo);
check('inventário: durabilidade −1, usar item e editor de mecânica', equipo.dur && equipo.usar && equipo.mec, equipo);
check('inventário: mochila extra com item e peso', equipo.mochila, equipo);
check('equipar arma vira Ataque Básico', equipo.equipar, equipo);
check('ataque corporal: novo, dado ▲, nome, atributo e remover', equipo.dado && equipo.nomeAtq && equipo.atrAtq && equipo.removerAtq, equipo);
check('progressão: +EXP soma Pontos de Maestria; pontos de habilidade', equipo.exp && equipo.pontos, equipo);
check('história e personalidade gravam pela caixa nova', equipo.historia && equipo.personalidade, equipo);

// Modo Jogar (2.1; antigo Modo Mesa): sem campos de texto, barras, cartas com Usar / Usar com…, testes e histórico
const jogo = await ev(`(async () => {
  const w = (ms = 80) => new Promise(r => setTimeout(r, ms));
  const q = s => document.querySelector(s);
  q('[data-acao="ficha.modo"][data-arg="jogar"]').click(); await w();
  const extras0 = playerSheet.vitals.extraBars; playerSheet.vitals.extraBars = [...(extras0 || []), { name: 'Fúria', cur: 2, max: 5, color: 'rose' }]; renderCharacterSheetView(); await w();
  const extraOk = !!q('.jogo .vital--extra .vital__nome-fixo') && !q('.jogo .vital__cor') && !q('.jogo [data-acao="ficha.extraRemover"]');
  const r = { view: currentView, modo: BW.telas.ficha.modo(), cartas: document.querySelectorAll('.carta').length, fontes: getSimSources().length,
    textos: document.querySelectorAll('#content-area .jogo input[type=text]:not(.seletor__campo), #content-area .jogo textarea').length, extraOk, morte: !!q('.jogo #sheet-death-door'), efeitos: !!q('.jogo .efeitos') };
  playerSheet.vitals.extraBars = extras0; playerSheet.vitals.hpCur = playerSheet.vitals.hpMax; savePlayerSheet(); renderCharacterSheetView(); await w();
  q('#vital-pop-hp [data-arg="hp|-5"]').click();
  r.hp = playerSheet.vitals.hpCur === playerSheet.vitals.hpMax - 5 && q('#vital-label-hp').textContent === playerSheet.vitals.hpCur + '/' + playerSheet.vitals.hpMax;
  const n = simState.history.length;
  q('.jogo [data-acao="ficha.rolarAtributo"][data-arg="FOR"]').click(); await w();
  q('.jogo [data-acao="ficha.rolarComp"][data-arg="0"]').click(); await w();
  r.testes = simState.history.length === n + 2 && simState.history[0].label.includes(playerSheet.competencies[0].name);
  r.historico = document.querySelectorAll('.historico__item').length === simState.history.length && q('.historico__item .historico__total').textContent === String(simState.history[0].totalTest);
  const pa0 = playerSheet.vitals.paCur;
  q('.carta [data-acao="jogo.usar"]').click(); await w();
  r.usar = simState.history.length === n + 3;
  q('.carta [data-acao="jogo.usarCom"]').click(); await w();
  const itens = document.querySelectorAll('#bw-usar-com-modal .usar-com__item');
  itens[0].click(); await w();
  r.marcou = document.querySelector('#bw-usar-com-modal .usar-com__item').getAttribute('aria-pressed') === 'true' && getSimAction().links.length >= 1;
  q('[data-acao="jogo.rolarCom"]').click(); await w(150);
  r.combinado = simState.history.length === n + 4 && !document.getElementById('bw-usar-com-modal');
  r.custoBotao = !!q('[data-acao="jogo.custo"]');
  q('[data-acao="jogo.rodada"]').click(); await w();
  r.rodada = playerSheet.vitals.paCur >= Math.min(pa0, playerSheet.vitals.paMax);
  BW.shell.ir('mesa'); await w(200);
  r.rotaMesa = currentView === 'SHEET' && BW.telas.ficha.modo() === 'jogar' && !!q('.jogo');
  q('[data-acao="ficha.modo"][data-arg="editar"]').click(); await w();
  r.volta = BW.telas.ficha.modo() === 'editar' && !q('.jogo') && !!q('#ficha-status');
  return r;
})()`);
check('modo Jogar: sem campo de texto, com as ações da ficha, Porta da Morte e efeitos', jogo.view === 'SHEET' && jogo.modo === 'jogar' && jogo.cartas === jogo.fontes && jogo.cartas > 0 && jogo.textos === 0 && jogo.extraOk && jogo.morte && jogo.efeitos, jogo);
check('modo Jogar: HP pelo ajuste, testes de atributo e competência entram no histórico', jogo.hp && jogo.testes && jogo.historico, jogo);
check('modo Jogar: Usar e Usar com… (junta ações) rolam; Rodada', jogo.usar && jogo.marcou && jogo.combinado && jogo.custoBotao && jogo.rodada, jogo);
check('#mesa abre a Ficha em Jogar; Editar volta para a ficha completa', jogo.rotaMesa && jogo.volta, jogo);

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

// Ficha antiga (2.1, sem campos novos) pelo "Carregar JSON" do livro: entra como ficha, não é recusada
const antiga = await ev(`(async () => {
  const velha = JSON.parse(${JSON.stringify(odinson)});
  velha.sheetVersion = '2.1';
  velha.info.name = 'Ficha Antiga';
  ['basicAttacks', 'trainings', 'effects', 'storyImages', 'progression', 'token'].forEach(k => delete velha[k]);
  const slots0 = sheetsStore.sheets.length, secoes0 = appData.sections.length;
  const inp = document.getElementById('import-json-input');
  const dt = new DataTransfer();
  dt.items.add(new File([JSON.stringify(velha)], 'velha.json', { type: 'application/json' }));
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  for (let i = 0; i < 40 && sheetsStore.sheets.length === slots0; i++) await new Promise(r => setTimeout(r, 100));
  return { slots: sheetsStore.sheets.length - slots0, livroIntacto: appData.sections.length === secoes0,
    nome: playerSheet.info.name, versao: playerSheet.sheetVersion, view: currentView,
    campos: Array.isArray(playerSheet.effects) && Array.isArray(playerSheet.trainings) && Array.isArray(playerSheet.storyImages) };
})()`);
check('ficha antiga (2.1) pelo Carregar JSON do livro: novo slot, versão atual, livro intacto', antiga.slots === 1 && antiga.nome === 'Ficha Antiga' && antiga.versao === '2.2' && antiga.campos && antiga.livroIntacto && antiga.view === 'SHEET', antiga);

// Backup Completo pelo "Carregar JSON" do livro: carrega o livro de dentro dele, sem mexer nas fichas
const completo = await ev(`(async () => {
  const backup = JSON.parse(JSON.stringify(buildFullBackupObject()));
  backup.book.sections[0].title = 'Capítulo do Backup';
  const slots0 = sheetsStore.sheets.length;
  const inp = document.getElementById('import-json-input');
  const dt = new DataTransfer();
  dt.items.add(new File([JSON.stringify(backup)], 'BitsWorld_Backup_Completo.json', { type: 'application/json' }));
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  for (let i = 0; i < 40 && appData.sections[0].title !== 'Capítulo do Backup'; i++) await new Promise(r => setTimeout(r, 100));
  return { titulo: appData.sections[0].title, fichasIguais: sheetsStore.sheets.length === slots0,
    recusou: [...document.querySelectorAll('.aviso-rapido')].some(a => a.textContent.includes('incompatível')) };
})()`);
check('Backup Completo pelo Carregar JSON do livro: carrega o livro dele, fichas intactas, sem "incompatível"', completo.titulo === 'Capítulo do Backup' && completo.fichasIguais && !completo.recusou, completo);

await app.finish();
