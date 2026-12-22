// Atualização de dez/2026: Complexidade e Poder das skills, Pitcher (regras e Fonte de subclasse),
// Valor de Subclasse = custo da própria subclasse, Berserker (rascunho) e tipos de ação no livro.
import { openApp } from './lib/app.mjs';

const app = await openApp('Sistema dez/2026');
const { ev, check } = app;

// --- Complexidade e Poder (BW.core.skillNivel) ---
const n = await ev(`(() => {
  const SN = BW.core.skillNivel;
  const r = {};
  const sk = { name: 'Bola de Fogo', rank: 'E' };
  r.inicio = SN.ler(sk);
  SN.evoluir(sk, 'c'); r.d = { rank: sk.rank, ...SN.ler(sk) };
  SN.evoluir(sk, 'p'); r.c = { rank: sk.rank, ...SN.ler(sk) };
  const velha = { name: 'Velha', rank: 'C' };
  SN.completar(velha); r.completa = SN.ler(velha);
  const cheia = { name: 'Cheia', rank: 'B', complexity: 3, power: 2 };
  SN.evoluir(cheia, 'c'); r.cheia = { rank: cheia.rank, ...SN.ler(cheia) };
  return r;
})()`);
check('skill Rank E começa com Complexidade 1 e Poder 1', n.inicio.c === 1 && n.inicio.p === 1 && n.inicio.falta === 0, n.inicio);
check('ponto no slot: Rank E → D leva a skill e dá +1 Complexidade', n.d.rank === 'D' && n.d.c === 2 && n.d.p === 1, n.d);
check('Rank D → C com +1 Poder', n.c.rank === 'C' && n.c.c === 2 && n.c.p === 2, n.c);
check('skill antiga sem níveis: completar preenche a soma do Rank', n.completa.soma === n.completa.esperado && n.completa.falta === 0, n.completa);
check('Complexidade no máximo (3): o +1 vai para o Poder', n.cheia.rank === 'A' && n.cheia.c === 3 && n.cheia.p === 3, n.cheia);

// --- Ficha: caixinha Complexidade/Poder no slot ---
const f = await ev(`(() => {
  playerSheet = ensureSheetStructure(createDefaultPlayerSheet());
  playerSheet.techniques = [{ name: 'Golpe Duplo', rank: 'E', complexity: 1, power: 1, desc: '' }];
  savePlayerSheet(); openCharacterSheetView();
  const caixa = document.querySelector('.nivel-skill');
  return { tem: !!caixa, estado: caixa && caixa.dataset.estado, selects: document.querySelectorAll('[data-acao-mudar="ficha.skillNivel"]').length };
})()`);
check('ficha: slot de técnica mostra a caixinha Complexidade/Poder', f.tem && f.estado === 'ok' && f.selects >= 2, f);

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

// --- Roll20: Gerar para NPC (folha única) ---
const npc = await ev(`(() => {
  playerSheet = ensureSheetStructure(createDefaultPlayerSheet());
  const s = playerSheet;
  Object.assign(s.info, { name: 'Guarda Bruto', race: 'Humano', mainClass: 'Warrior', sex: 'M', work: 'Guarda da muralha', personality: 'Desconfiado' });
  s.classSkills = [{ name: 'Postura', rank: 'E', desc: 'Defende.' }];
  s.techniques = [{ name: 'Golpe Duplo', rank: 'D', complexity: 2, power: 1, desc: 'Dois golpes.' }];
  s.inventoryData.weightedItems = [{ name: 'Lança', qty: 1, weight: '3', notes: 'Longa' }];
  s.competencies = [{ name: 'Fortitude', attr: 'VIT', level: 2 }];
  r20State.npc = true;
  const html = r20BuildNpc(s);
  openRoll20Export();
  const quadros = [...document.querySelectorAll('#bw-r20-modal .r20-quadro')].map(f => f.id);
  r20SetBioOpt('npc', false);
  const depois = [...document.querySelectorAll('#bw-r20-modal .r20-quadro')].map(f => f.id);
  closeRoll20Export();
  const ordem = ['Bio &amp; Info', 'Informações Básicas', 'Ancestralidade', 'Afinidades Elementais', 'Habilidades', 'Competências', 'Inventário'].map(t => html.indexOf(t));
  return {
    ordem, quadros: quadros.join(','), depois: depois.join(','),
    tem: ['Guarda da muralha', 'Golpe Duplo', 'Complexidade 2 · Poder 1', 'Postura', 'Lança', 'PESO/PREÇO', 'Fortitude - Nível Amador', 'N = Neutro; Fr = Fraqueza; Rs = Resistência; Nu = Nulo; Ab = Absorção.'].filter(t => !html.includes(t)),
    semVinculos: !html.includes('Vínculos')
  };
})()`);
check('Roll20 NPC: seções na ordem do molde (Bio & Info → … → Inventário)', npc.ordem.every((x, k) => x >= 0 && (k === 0 || x > npc.ordem[k - 1])), npc.ordem);
check('Roll20 NPC: skills criadas, inventário e competências no próprio Bio', !npc.tem.length && npc.semVinculos, npc.tem);
check('Roll20 NPC: uma folha só na prévia; desmarcar volta às 2 partes', npc.quadros === 'bw-r20-npc-frame' && npc.depois === 'bw-r20-bio-frame,bw-r20-extras-frame', npc);

await app.finish();
