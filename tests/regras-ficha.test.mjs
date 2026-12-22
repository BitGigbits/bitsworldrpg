// Regras da ficha sem tela (src/js/legacy/sheetrules.js, applyLevelUpPlan em levelup.js):
// mudam só os dados da ficha recebida, sem gravar nem desenhar.
import { openApp } from './lib/app.mjs';

const app = await openApp('Regras da ficha sem tela');
const { ev, check } = app;

const r = await ev(`(() => {
  const mk = () => ensureSheetStructure(createDefaultPlayerSheet());
  const catalog = getGrimoireCatalog();
  const out = {};
  const antes = JSON.stringify(playerSheet);

  // Raça e classe numa ficha solta
  const race = catalog.races.find(x => !isUndeadRace(x) && (x.skills || []).some(sk => (sk.type || '').toLowerCase().includes('inata')));
  let s = mk();
  sheetApplyRace(s, race);
  out.raca = s.info.race === race.title && s.raceSkills.length > 0;
  const n = s.raceSkills.length;
  sheetApplyRace(s, race);
  out.racaSemRepetir = s.raceSkills.length === n;
  const comSub = catalog.races.find(x => (x.subraces || []).length);
  sheetApplySubrace(s, comSub.subraces[0]);
  out.subraca = s.info.subrace && !/^Sub-Raça \\d+:/i.test(s.info.subrace);
  const cls = catalog.classes[0];
  sheetApplyClass(s, cls);
  out.classe = s.info.mainClass === cls.title && typeof s.vitals.def === 'number';

  // Controle elemental vira competência
  s = mk(); s.elements.fogo.control = 2; sheetSyncElementCompetency(s, 'fogo');
  out.controle = (s.competencies.find(c => /Controle Elemental \\(/.test(c.name)) || {}).level;

  // Vitais
  s = mk(); s.vitals.hpMax = 20; s.vitals.hpCur = 15; s.vitals.mpMax = 10; s.vitals.mpCur = 2; s.vitals.paMax = 8; s.vitals.paCur = 3;
  sheetAdjustVital(s, 'hp', 50); sheetAdjustVital(s, 'mp', -9); sheetAdjustVital(s, 'pa', 2);
  out.vitais = [s.vitals.hpCur, s.vitals.mpCur, s.vitals.paCur];
  out.morte = sheetAdjustVital(s, 'hp', -20);
  s.vitals.extraBars = [{ name: 'ATP', cur: 2, max: 5 }];
  out.barra = sheetAdjustExtraBar(s, 0, 10).cur;
  out.barraFalta = sheetAdjustExtraBar(s, 3, 1);

  // Descansos
  s = mk(); s.vitals.hpMax = 40; s.vitals.hpCur = 10; s.vitals.mpMax = 3; s.vitals.mpCur = 0;
  out.curto = sheetShortRest(s, 0.25); out.curtoHp = s.vitals.hpCur;
  s.vitals.energy = -2; s.vitals.mood = 0; s.vitals.trainingInjured = true; s.vitals.paInit = 5;
  sheetLongRest(s);
  out.longo = [s.vitals.hpCur, s.vitals.mpCur, s.vitals.paCur, s.vitals.energy, s.vitals.mood, s.vitals.trainingInjured];

  // Plano do Level Up sem subclasse
  s = mk(); s.info.level = 1; s.info.exp = 150; s.vitals.hpMax = 20; s.vitals.hpCur = 20; s.vitals.mpMax = 10; s.vitals.mpCur = 5;
  const plan = { exp: 50, gains: [{ kind: 'attr', amount: 1, source: 'teste' }], paChanges: [], subclassValue: 2, subclassNeed: 9,
    newAttrs: { ...s.attributes, FOR: (Number(s.attributes.FOR) || 0) + 1 }, hpMax: 26, hpGain: 6, mpMax: 13, mpGain: 3, hpRoll: 6, mpRoll: 3,
    retro: { hp: 0, mp: 0 }, divine: 0, mpBonus: 0 };
  const face = { label: '1d8', faces: [{ value: 6 }], mod: 0 };
  applyLevelUpPlan(s, plan, { from: 1, to: 2, rolls: { hp: face, mp: { ...face, faces: [{ value: 3 }] } }, pend: null, subChoices: null, diceSwitch: false, baseDice: () => 'Teste' });
  out.lu = [s.info.level, s.info.exp, s.vitals.hpMax, s.vitals.hpCur, s.vitals.mpCur, s.progression.subclassValue, s.progression.diceSource, s.progression.log.length, !!s.progression.undo];

  out.fichaAbertaIntacta = JSON.stringify(playerSheet) === antes;
  return out;
})()`);

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check('puxar raça: nome e habilidades inatas', r.raca, r);
check('puxar raça de novo não repete habilidades', r.racaSemRepetir);
check('sub-raça: nome sem o prefixo "Sub-Raça N:"', r.subraca, r.subraca);
check('classe: nome e DEF calculada', r.classe);
check('controle de Fogo 2 vira competência nível 2', r.controle === 2, r.controle);
check('vitais presos entre 0 e o máximo (HP 20, MP 0, PA 5)', eq(r.vitais, [20, 0, 5]), r.vitais);
check('HP a 0 devolve o aviso da Porta da Morte', typeof r.morte === 'string' && r.morte.length > 0, r.morte);
check('barra extra presa no máximo; índice inexistente dá null', r.barra === 5 && r.barraFalta === null, r);
check('Descanso Curto 25%: +10 HP e mínimo de +1 MP', eq(r.curto, { hpGain: 10, mpGain: 1 }) && r.curtoHp === 20, r.curto);
check('Descanso Longo restaura HP, MP, PA inicial, Energia, Humor e lesão', eq(r.longo, [40, 3, 5, 3, 3, false]), r.longo);
check('Level Up: nível, EXP, HP/MP, Valor de Subclasse, dado, registro e desfazer', eq(r.lu, [2, 50, 26, 26, 8, 2, 'Teste', 1, true]), r.lu);
check('nada disso mexe na ficha aberta', r.fichaAbertaIntacta);

await app.finish();
