// Subclasses e classes: Pitcher (regras, Fonte de subclasse, Level Up), Valor de Subclasse = custo da
// própria subclasse, Berserker (rascunho) e as regras de ações e de Complexidade/Poder no livro.
import { openApp } from './lib/app.mjs';

const app = await openApp('Subclasses e classes');
const { ev, check } = app;

// --- Pitcher e Valor de Subclasse ---
const p = await ev(`(() => {
  const r = {};
  const cat = getGrimoireCatalog();
  const pit = cat.subclasses.find(sc => sc.title === 'Pitcher');
  const regras = getSubclassRules(pit);
  r.custo = getClassScore(pit);
  r.pontos = regras.points.map(x => x.rel + ':' + x.kind).join(' ');
  r.slots = regras.slots.map(x => x.kind + x.rank).join(' ');
  r.fontes = regras.sources;
  r.exp = regras.masteryExp;
  r.dados = diceLabel(parseGrowthDice(pit).hp) + '/' + diceLabel(parseGrowthDice(pit).mp);
  const s = ensureSheetStructure(createDefaultPlayerSheet());
  s.info.mainClass = 'Warrior'; s.info.level = 2; ensureSheetProgression(s);
  s.attributes.FOR = 10; s.attributes.DES = 10;
  s.masteries = [{ name: 'Armas de Arremesso', category: 'Arma', level: 0 }];
  r.preLeigo = regras.prereqChecks.every(c => c.test(s));
  s.masteries[0].level = 1;
  r.preOk = regras.prereqChecks.every(c => c.test(s));
  s.progression.subclassValue = 0;
  r.alcance0 = subclassesInReach(s, 2).some(sc => sc.title === 'Pitcher');
  r.alcance1 = subclassesInReach(s, 3).some(sc => sc.title === 'Pitcher');
  s.progression.subclassValue = 3; // no Level Up vira 4; Pitcher custa 3 → sobra 1
  r.depois = subclassValueAfter(s, pit);
  const fonte = cat.sourceSkills[0];
  const res = applySubclassAcquisition(s, pit, { skillPicks: [0, 1], srcPicks: [fonte.name], compPicks: [] }, 3);
  r.fonteNaFicha = s.sourceSkills.some(x => x.name === fonte.name);
  r.valorFinal = s.progression.subclassValue;
  r.slotBonus = s.progression.bonusSlots.map(b => b.kind + b.rank).join(' ');
  r.notas = res.notes.join(' | ');
  return r;
})()`);
check('Pitcher: custa 3 de Valor, 1d10 de HP e MP, +250 EXP de maestria', p.custo === 3 && p.dados === '1d10/1d10' && p.exp === 250, p);
check('Pitcher: +1 Técnica ao adquirir, +1 livre no 2º e no 4º nível da subclasse', p.pontos === '1:tech 2:free 4:free', p.pontos);
check('Pitcher: +1 slot de Técnica Rank D e +1 Habilidade Fonte', p.slots === 'techD' && p.fontes === 1, p);
check('Pitcher: exige Armas de Arremesso nível 1+, FOR 10 e DES 10', !p.preLeigo && p.preOk, p);
check('Valor de Subclasse: só alcança o Pitcher quando o Valor chega a 3', !p.alcance0 && p.alcance1, p);
check('adquirir gasta o custo e guarda o resto (4 − 3 = 1)', p.depois === 1 && p.valorFinal === 1, p);
check('Fonte escolhida na subclasse entra na ficha', p.fonteNaFicha && p.slotBonus === 'techD', p);

// --- Level Up: Pitcher pede a Fonte ---
const lu = await ev(`(() => {
  playerSheet = ensureSheetStructure(createDefaultPlayerSheet());
  const s = playerSheet;
  s.info.mainClass = 'Warrior'; s.info.level = 2; s.info.exp = 100; ensureSheetProgression(s);
  s.progression.subclassValue = 2;
  s.attributes.FOR = 10; s.attributes.DES = 10;
  s.masteries = [{ name: 'Armas de Arremesso', category: 'Arma', level: 1 }];
  savePlayerSheet(); openCharacterSheetView(); openLevelUpModal();
  const pit = getGrimoireCatalog().subclasses.find(sc => sc.title === 'Pitcher');
  luState.rest = true; luPickSub(pit.id);
  luState.stepIdx = luSteps().indexOf('benefits'); renderLevelUpModal();
  const sel = document.querySelector('[data-acao-mudar="lu.fonte"]');
  const r = { passos: luSteps().join(','), select: !!sel, erroSem: luValidateStep('benefits') };
  closeLevelUpModal();
  return r;
})()`);
check('Level Up do Pitcher: passo de benefícios com a escolha da Habilidade Fonte', lu.select && lu.passos.includes('benefits'), lu);
check('Level Up do Pitcher: não segue sem escolher', /Habilidade|habilidade/.test(lu.erroSem), lu.erroSem);

// --- Berserker e livro ---
const b = await ev(`(() => {
  const cat = getGrimoireCatalog();
  const ber = cat.classes.find(c => c.title === 'Berserker');
  const sec = id => appData.sections.flatMap(s => s.items).find(i => i.id === id);
  return {
    existe: !!ber, rascunho: ber && isDraftClass(ber),
    skills: ber ? ber.skills.map(s => s.name + ' ' + s.rank).join(', ') : '',
    slots: ber ? parseMainClassSlots(ber).map(s => s.kind + s.rank).join(' ') : '',
    pontos: ber ? parseMainClassLevelPoints(ber).map(x => x.at + ':' + x.kind).join(' ') : '',
    acoes: sec('combate-pa-custos').stats,
    skillRegra: sec('regras-habilidades').stats
  };
})()`);
check('Berserker no livro como rascunho (não escolhível até ter os valores iniciais)', b.existe && b.rascunho, b);
check('Berserker: Ativar Fúria D e Recuperação de Dano D', b.skills === 'Ativar Fúria D, Recuperação de Dano D', b.skills);
check('Berserker: slots Técnica E, D, D, C e Magia E; pontos de Técnica nos níveis 2, 4 e 8', b.slots === 'techE techD techD techC spellE' && b.pontos === '2:tech 4:tech 8:tech', b);
check('livro: Ação Padrão, Ação Rápida, Ação de Habilidade e Repetição', ['Ação Padrão', 'Ação Rápida (1 PA)', 'Ação de Habilidade', 'Repetição'].every(t => b.acoes.includes(t)), b.acoes);
check('livro: regra de Complexidade e Poder', /Nível de Complexidade/.test(b.skillRegra) && /nunca pode ter Rank menor/.test(b.skillRegra), b.skillRegra);

await app.finish();
