// Livro 100% por dados: raça, sub-raça, classe e subclasse novas (sem nenhuma linha de código para elas)
// aparecem no Wizard, saem no Gerador e montam a Ficha. A subclasse nova copia o texto do Pitcher com outro
// nome (o Pitcher também não tem regra no código): pontos, slots e pré-requisitos saem só do texto do livro.
import { openApp } from './lib/app.mjs';

const app = await openApp('Entidade nova do livro (Wizard, Gerador e Ficha)');
const { ev, check, sleep } = app;

await ev(`(() => {
  const sec = id => appData.sections.find(s => s.id === id);
  const copia = (o, extra) => Object.assign(JSON.parse(JSON.stringify(o)), extra);
  const raca = sec('racas').items.find(r => !isUndeadRace(r) && (r.subraces || []).length);
  const nova = copia(raca, { id: 'raca-teste', title: 'Raça Teste' });
  nova.subraces[0].title = 'Sub-raça Teste'; nova.subraces[0].name = 'Sub-raça Teste';
  sec('racas').items.push(nova);
  const fisica = getGrimoireCatalog().classes.find(c => getClassKinds(c).has('fisica'));
  sec('classes').items.push(copia(fisica, { id: 'class-teste', title: 'Classe Teste' }));
  const pitcher = sec('subclasses').items.find(s => normClassTitle(s.title) === 'pitcher');
  sec('subclasses').items.push(copia(pitcher, { id: 'sub-teste', title: 'Arremessador Teste' }));
  return true;
})()`);

// Wizard: a raça e a classe novas estão nas listas da criação
await ev(`clearWizardDraft(); openWizardModal()`); await sleep(200);
const wiz = await ev(`(() => {
  const opts = sel => [...document.querySelectorAll('#wizard-body select[data-arg^="' + sel + '"] option')].map(o => o.value);
  const racas = opts('raceId|');
  wizardData.raceId = 'raca-teste'; wizardData.subraceIdx = '0'; renderWizardStep();
  const subs = [...document.querySelectorAll('#wizard-body select[data-arg^="subraceIdx|"] option')].map(o => o.textContent);
  return { raca: racas.includes('raca-teste'), sub: subs.some(t => /Sub-raça Teste/.test(t)), classe: getGrimoireCatalog().classes.some(c => c.id === 'class-teste') };
})()`);
check('Wizard lista a Raça Teste e a Sub-raça Teste', wiz.raca && wiz.sub, JSON.stringify(wiz));
check('catálogo da criação tem a Classe Teste', wiz.classe);
await ev(`closeWizardModal && closeWizardModal()`);

// Gerador: com raça e classe fixas, monta a ficha sem problema; no sorteio, a classe nova entra pelo tipo (física)
const ger = await ev(`(() => {
  const saved = JSON.parse(JSON.stringify(generatorConfig));
  const cat = getGrimoireCatalog();
  Object.assign(generatorConfig, { raceId: 'raca-teste', subraceIdx: '0', classId: 'class-teste' });
  const ch = generateCreationChoices(cat, GENERATOR_ARCHETYPES[0]);
  const issues = getCreationAllIssues(JSON.parse(JSON.stringify(ch))).map(i => i.msg);
  const s = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify(ch)));
  generatorConfig.classId = 'RANDOM';
  const melee = GENERATOR_ARCHETYPES.find(a => a.id === 'melee') || GENERATOR_ARCHETYPES[0];
  let sorteada = false;
  for (let i = 0; i < 300 && !sorteada; i++) sorteada = pickGeneratorClass(cat, melee, null)?.id === 'class-teste';
  Object.assign(generatorConfig, saved);
  return { issues, raca: s.info.race, classe: s.info.mainClass, sorteada, sheet: s };
})()`);
check('Gerador cria Raça Teste + Classe Teste sem erro de criação', !ger.issues.length && /Raça Teste/.test(ger.raca) && ger.classe === 'Classe Teste', JSON.stringify(ger.issues));
check('Gerador sorteia a Classe Teste no arquétipo pelo tipo (sem id fixo)', ger.sorteada);

// Ficha: a classe e a raça novas resolvem e os números saem do livro
const ficha = await ev(`(() => {
  const s = ${JSON.stringify(ger.sheet)};
  const auto = computeSheetAutoStats(s);
  return { cls: findBookMainClass(s.info.mainClass)?.id, soma: ['def', 'esq'].every(k => Math.abs(auto[k].total - auto[k].partes.reduce((t, p) => t + p.v, 0)) < 0.01), baseDef: auto?.def?.partes?.[0]?.v, baseEsq: auto?.esq?.partes?.[0]?.v, raca: findSheetRaces(s).raceObj?.id, issues: validateSheet(s).filter(x => x.sev !== 'info').map(x => x.msg) };
})()`);
check('Ficha acha a Classe Teste e a Raça Teste no livro', ficha.cls === 'class-teste' && ficha.raca === 'raca-teste', JSON.stringify(ficha));
check('Ficha usa a Base de DEF e ESQ da classe nova (10 e 11) e soma raça e atributos', ficha.baseDef === 10 && ficha.baseEsq === 11 && ficha.soma, JSON.stringify(ficha));
check('ficha gerada sem erro no verificador', !ficha.issues.length, ficha.issues.join(' | '));

// Subclasse nova: regras lidas do texto ("+1 ponto de Técnica no momento de aquisição… +1 ponto livre no segundo
// nível e quarto nível" | "+1 Slot de técnica Rank D" | "Maestria em Armas de Arremesso nível 1 ou mais e 10 de FOR e DES")
const sub = await ev(`(() => {
  const cat = getGrimoireCatalog();
  const r = getSubclassRules(cat.subclasses.find(s => s.id === 'sub-teste'));
  return {
    naLista: cat.subclasses.some(s => s.id === 'sub-teste'),
    p: r.points.map(x => x.rel + ':' + x.kind + ':' + x.amount).join(' '),
    s: r.slots.map(x => x.kind + x.rank).join(' '),
    c: r.prereqChecks.map(c => c.label).sort().join(' / '),
    manual: r.manualPrereq
  };
})()`);
check('subclasse nova aparece no catálogo do Level Up', sub.naLista);
check('pontos saem do texto: +1 Técnica ao adquirir, +1 livre no 2º e no 4º nível', sub.p === '1:tech:1 2:free:1 4:free:1', sub.p);
check('slot sai do texto: +1 Técnica Rank D', sub.s === 'techD', sub.s);
check('pré-requisitos saem do texto: DES 10, FOR 10 e Maestria em Armas de Arremesso 1', sub.c === 'DES 10 ou mais / FOR 10 ou mais / Maestria em Armas de Arremesso nível 1 ou mais', sub.c);
check('sem lembrete repetido quando tudo vira conferência automática', sub.manual === '', sub.manual);

await app.finish();
