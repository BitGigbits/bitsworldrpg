// "Foto" das regras (fase F0 da reconstrução v1.0).
// Roda as fórmulas do app sobre a ficha do Odinson e o livro padrão e compara com tests/fixtures/golden.json.
// Se um número mudar, o teste acusa: a reconstrução move código, não pode mudar regra.
//   node tests/golden.test.mjs           → compara
//   node tests/golden.test.mjs --gravar  → grava a foto de novo (só quando uma regra mudar DE PROPÓSITO)
import fs from 'fs';
import path from 'path';
import { openApp, ROOT } from './lib/app.mjs';

const FOTO = path.join(ROOT, 'tests', 'fixtures', 'golden.json');
const ficha = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'odinson.json'), 'utf8');
const app = await openApp('Foto das regras');

const atual = await app.ev(`(() => {
  // Sorteio previsível: as rolagens saem sempre iguais
  let seed = 12345;
  Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out = {};
  const tenta = (nome, fn) => { try { out[nome] = JSON.parse(JSON.stringify(fn() ?? null)); } catch (e) { out[nome] = 'ERRO: ' + e.message; } };
  const cat = getGrimoireCatalog();
  tenta('catalogo', () => Object.fromEntries(Object.entries(cat).map(([k, v]) => [k, Array.isArray(v) ? v.map(x => x.title || x.name) : typeof v])));
  tenta('modificadores', () => Array.from({ length: 33 }, (_, i) => [i - 2, calcBitsWorldModifier(i - 2)]));
  tenta('slotsRecomendados', () => Array.from({ length: 31 }, (_, i) => calcRecommendedSlots(i)));
  tenta('maestriaPorNivel', () => [0, 1, 2, 3, 4, 5, 6].map(getMasteryBonusFromLevel));
  tenta('portaDaMorteQueda', () => [[5, 20], [6, 20], [11, 20], [30, 40], [97, 97]].map(([d, m]) => bwDeathFallExtra(d, m)));
  playerSheet = ensureSheetStructure(JSON.parse(${JSON.stringify(ficha)}));
  tenta('fichaMigrada', () => playerSheet);
  tenta('derivados', () => { applySheetAutoStats(playerSheet, ['paMax', 'paInit', 'paRegen']); return { vitals: playerSheet.vitals, attributes: playerSheet.attributes }; });
  tenta('carga', () => calcCarryCapacityKg(playerSheet));
  tenta('slotsEsperados', () => computeExpectedSlots(playerSheet));
  tenta('ganhosNivel10', () => computeLevelGains(playerSheet, 10));
  tenta('validador', () => validateSheet(playerSheet));
  tenta('ataquePoderoso', () => getAtaquePoderosoValues(playerSheet));
  tenta('perfisDeRolagem', () => getSimSources(playerSheet).map(src => ({ nome: src.name || src.label, perfil: getRollProfile(src) })));
  tenta('controleElemental', () => ['Fogo', 'Terra', 'Água', 'Gelo', 'Vento', 'Trovão'].map(getElementControlBonus));
  tenta('efeitos', () => getEffectsCatalog().map(e => e.id));
  // F2b: fórmulas da ficha que passaram para BW.core
  tenta('estadosEnergiaHumor', () => [-3, -1, 0, 1, 2, 3, 5].map(v => [getEnergyStateInfo(v), getMoodStateInfo(v)]));
  tenta('formulasPA', () => [playerSheet.attributes, { VIT: 0, MEN: 0, DES: 0, CON: 0, AGI: 0, INT: 0 }, { VIT: 40, MEN: 40, DES: 30, CON: 30, AGI: 20, INT: 25 }].map(paFormulas));
  tenta('durabilidade', () => ['8/10', '8 / 10', '8', '-1/5', 'x', '', null].map(t => { const d = parseDurability(t); return [d, d && formatDurability(d)]; }));
  tenta('pesoMochila', () => [{ items: [{ qty: 2, weight: '1,5' }, { qty: 0, weight: 9 }, { qty: 3, weight: 'x' }, { qty: 1, weight: -2 }] }, {}, null].map(calcExtraBagWeightKg));
  tenta('formatarMod', () => [-4, -0.5, 0, 0.5, 3].map(formatMod));
  tenta('resumoSlots', () => [slotSummaryText([1, 2, 3], [{ name: 'a' }, { name: ' ' }, {}], 1), countFilledSlots([{ name: 'x' }, null, { name: '' }])]);
  return out;
})()`);

const gravar = process.argv.includes('--gravar') || !fs.existsSync(FOTO);
if (gravar) {
  fs.writeFileSync(FOTO, JSON.stringify(atual, null, 1) + '\n', 'utf8');
  console.log(`  ✎ Foto gravada em tests/fixtures/golden.json (${Object.keys(atual).length} blocos).`);
  app.check('foto gravada sem erro nas fórmulas', !JSON.stringify(atual).includes('"ERRO: '), Object.entries(atual).filter(([, v]) => String(v).startsWith('ERRO')).map(([k, v]) => k + ': ' + v));
} else {
  const foto = JSON.parse(fs.readFileSync(FOTO, 'utf8'));
  for (const k of Object.keys(foto)) {
    const a = JSON.stringify(atual[k]), b = JSON.stringify(foto[k]);
    let onde = '';
    if (a !== b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; onde = `antes: …${b?.slice(Math.max(0, i - 60), i + 80)}…\n        agora: …${a?.slice(Math.max(0, i - 60), i + 80)}…`; }
    app.check(`regra igual: ${k}`, a === b, onde);
  }
}
await app.finish();
