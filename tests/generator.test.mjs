// Gerador: cria 1200 personagens aleatórios (todas as raças/classes/arquétipos), confere a criação
// e a ficha pelo verificador, e sobe 1 em cada 4 até o nível 5, 10 ou 20.
// Qualquer problema apontado pelo verificador conta como falha.
import { openApp } from './lib/app.mjs';

const N = Number(process.env.BW_FUZZ_N) || 1200;
const app = await openApp(`Gerador (${N} personagens)`);
const r = await app.ev(`(() => {
  const cat = getGrimoireCatalog();
  const saved = JSON.parse(JSON.stringify(generatorConfig));
  const tally = {}; const ex = {};
  const hit = (k, s) => { tally[k] = (tally[k] || 0) + 1; (ex[k] = ex[k] || []).length < 3 && ex[k].push(s); };
  generatorConfig.raceId = 'RANDOM'; generatorConfig.classId = 'RANDOM'; generatorConfig.subraceIdx = 'RANDOM'; generatorConfig.baseRaceId = 'RANDOM';
  for (let k = 0; k < ${N}; k++) {
    const a = GENERATOR_ARCHETYPES[k % GENERATOR_ARCHETYPES.length];
    const ch = generateCreationChoices(cat, a);
    const tag = ch.raceId + '/' + ch.subraceIdx + '+' + ch.classId;
    getCreationAllIssues(JSON.parse(JSON.stringify(ch))).forEach(i => hit('criação passo ' + i.step + ': ' + i.msg, tag));
    const s = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify(ch)));
    validateSheet(s).filter(x => x.sev !== 'info').forEach(x => hit('ficha ' + x.sev + ': ' + x.msg.replace(/[\\d.]+/g, '#'), tag));
    if (k % 4 === 0) {
      advanceSheetLevels(s, [5, 10, 20][k % 3], 'media', { subclassMode: 'auto', arch: a, preferKind: 'tech' }); delete s.__genReport;
      validateSheet(s).filter(x => x.sev !== 'info').forEach(x => hit('após subir ' + x.sev + ': ' + x.msg.replace(/[\\d.]+/g, '#'), tag));
    }
  }
  Object.assign(generatorConfig, saved);
  return { tally, ex };
})()`);
const keys = Object.keys(r.tally);
app.check(`${N} personagens sem nenhum problema na criação, na ficha ou ao subir de nível`, keys.length === 0,
  keys.slice(0, 8).map(k => `${r.tally[k]}× ${k} (ex.: ${r.ex[k].join(', ')})`).join('\n      → '));
await app.finish();
