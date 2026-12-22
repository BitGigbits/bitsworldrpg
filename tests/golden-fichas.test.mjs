// "Foto" ampliada das regras: várias fichas fixas (uma por classe-base, níveis 1 a 20, com subclasses
// e efeitos) e tudo o que as regras calculam sobre elas, mais as funções de texto (normalização)
// sobre todos os títulos do livro. Serve de rede para limpezas de código: mover código não pode mudar número.
//   node tests/golden-fichas.test.mjs           → compara
//   node tests/golden-fichas.test.mjs --gravar  → grava a foto de novo (só quando uma regra mudar DE PROPÓSITO)
// As fichas (tests/fixtures/golden-fichas.json) são geradas uma vez só, com sorteio fixo; a foto
// (golden-fichas-foto.json) é o resultado das regras sobre elas.
import fs from 'fs';
import path from 'path';
import { openApp, ROOT } from './lib/app.mjs';

const FICHAS = path.join(ROOT, 'tests', 'fixtures', 'golden-fichas.json');
const FOTO = path.join(ROOT, 'tests', 'fixtures', 'golden-fichas-foto.json');
const app = await openApp('Foto ampliada das regras');

const SEMENTE = `let seed = 777; Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);`;

if (!fs.existsSync(FICHAS)) {
  const fichas = await app.ev(`(() => {
    ${SEMENTE}
    const cat = getGrimoireCatalog();
    const bases = cat.classes.filter(c => !isDraftClass(c));
    const subs = cat.subclasses.filter(sc => !/regra/i.test(sc.category || '') && !isDraftClass(sc) && String(sc.stats || '').trim().length > 20);
    const niveis = [1, 5, 10, 20, 7, 13, 16, 3];
    const efeitos = getEffectsCatalog().map(e => e.id);
    const out = [];
    bases.forEach((c, i) => {
      Object.assign(generatorConfig, {
        name: 'Foto ' + (i + 1), gender: 'RANDOM', raceId: 'RANDOM', subraceIdx: 'RANDOM', baseRaceId: 'RANDOM', classId: c.id,
        archetypeId: GENERATOR_ARCHETYPES[i % GENERATOR_ARCHETYPES.length].id,
        level: niveis[i % niveis.length], levelDice: i % 2 ? 'rolar' : 'media',
        subclassMode: niveis[i % niveis.length] >= 5 && subs[i % subs.length] ? subs[i % subs.length].id : 'auto', includeStarterGear: i % 2 === 0
      });
      const s = buildGeneratedCharacter().sheet;
      delete s.__genSummary;
      // efeitos ativos em metade das fichas
      if (i % 2 === 0) efeitos.slice(i % efeitos.length, i % efeitos.length + 2).forEach(id => addEffectToSheet(s, id));
      out.push(s);
    });
    return out;
  })()`);
  fs.writeFileSync(FICHAS, JSON.stringify(fichas, null, 1) + '\n', 'utf8');
  console.log(`  ✎ Fichas gravadas em tests/fixtures/golden-fichas.json (${fichas.length}).`);
}
const fichas = fs.readFileSync(FICHAS, 'utf8');

const cru = await app.ev(`(() => {
  ${SEMENTE}
  const out = {};
  const tenta = (nome, fn) => { try { out[nome] = JSON.parse(JSON.stringify(fn() ?? null)); } catch (e) { out[nome] = 'ERRO: ' + e.message; } };
  const cat = getGrimoireCatalog();
  tenta('catalogoCompleto', () => cat);
  const subs = cat.subclasses;
  tenta('custoDasSubclasses', () => subs.map(sc => [sc.title, getClassScore(sc)]));
  tenta('regrasDasSubclasses', () => subs.map(sc => { const r = getSubclassRules(sc); return [sc.title, { ...r, prereqChecks: (r.prereqChecks || []).map(c => [c.label, !!c.after]) }]; }));

  // Funções de texto: todas as variantes sobre todos os títulos/nomes do livro
  const textos = [];
  (appData.sections || []).forEach(sec => { textos.push(sec.title); (sec.items || []).forEach(it => { textos.push(it.title, it.category); }); });
  ['Água', 'Trovão', 'Gelo', ' Warrior+ (Básica) ', 'Arcane  Warrior', 'ÉLFICO', 'Ação-Bônus', 'Maestria em Espada nível 2', null, ''].forEach(t => textos.push(t));
  const T = [...new Set(textos)];
  tenta('normClassTitle', () => T.map(normClassTitle));
  tenta('wizNorm', () => T.map(wizNorm));
  tenta('r20Norm', () => T.map(r20Norm));
  tenta('bwElNorm', () => T.map(bwElNorm));
  tenta('seletorNormalizar', () => T.map(BW.ui.seletor.normalizar));
  tenta('buscaDoCodex', () => ['agua', 'Água', 'warrior', 'élf', 'maestria espada'].map(q => (BW.codex.buscar(q) ).slice(0, 8).map(r => r.titulo || r.title || r.id || r)));

  const lista = JSON.parse(${JSON.stringify(fichas)});
  const salvo = playerSheet;
  out.fichas = lista.map(f => {
    const r = {};
    const t = (nome, fn) => { try { r[nome] = JSON.parse(JSON.stringify(fn() ?? null)); } catch (e) { r[nome] = 'ERRO: ' + e.message; } };
    playerSheet = ensureSheetStructure(JSON.parse(JSON.stringify(f)));
    const s = playerSheet;
    t('migrada', () => s);
    t('derivados', () => { applySheetAutoStats(s, ['paMax', 'paInit', 'paRegen']); return { vitals: s.vitals, attributes: s.attributes }; });
    t('secundarios', () => computeSecondaryStats(s));
    t('calculoAutomatico', () => computeSheetAutoStats(s));
    t('formulasPA', () => paFormulas(s.attributes));
    t('carga', () => calcCarryCapacityKg(s));
    t('slotsEsperados', () => computeExpectedSlots(s));
    t('ganhosProxNivel', () => computeLevelGains(s, Math.min(20, Number(s.info.level) + 1)));
    t('validador', () => validateSheet(s));
    t('ataquePoderoso', () => getAtaquePoderosoValues(s));
    t('perfisDeRolagem', () => getSimSources(s).map(src => ({ nome: src.name || src.label, perfil: getRollProfile(src) })));
    t('efeitosNaRolagem', () => ['attack', 'damage', 'test', 'defense'].map(k => effectRollContext(s, k, {})));
    t('maestria', () => sheetMasteryLevel ? sheetMasteryLevel(s) : null);
    t('subclassesAoAlcance', () => subclassesInReach(s, Number(s.progression.subclassValue) || 0).map(x => x.title));
    t('valorDepois', () => subs.map(sc => subclassValueAfter(s, sc)));
    t('elegivelLevelUp', () => subs.map(sc => { const e = luEligibility(sc); return [sc.title, e.ok, e.reasons, e.pending]; }));
    t('elegivelGerador', () => subs.map(sc => [sc.title, genPreEligible(s, sc)]));
    t('fontesDeSubclasse', () => subclassSourceOptions ? subclassSourceOptions(s) : null);
    return r;
  });
  playerSheet = salvo;
  return out;
})()`);
// imagens guardadas no navegador ganham um id novo a cada carga: não é regra
const atual = JSON.parse(JSON.stringify(cru).replace(/idb:\/\/m_\d+_\w+/g, 'idb://*'));

const gravar = process.argv.includes('--gravar') || !fs.existsSync(FOTO);
const erros = JSON.stringify(atual).match(/"ERRO: [^"]*"/g) || [];
if (gravar) {
  fs.writeFileSync(FOTO, JSON.stringify(atual) + '\n', 'utf8');
  console.log(`  ✎ Foto gravada em tests/fixtures/golden-fichas-foto.json (${atual.fichas.length} fichas).`);
  app.check('foto gravada sem erro nas fórmulas', !erros.length, [...new Set(erros)].slice(0, 6));
} else {
  const foto = JSON.parse(fs.readFileSync(FOTO, 'utf8'));
  const compara = (rotulo, a0, b0) => {
    const a = JSON.stringify(a0), b = JSON.stringify(b0);
    let onde = '';
    if (a !== b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; onde = `antes: …${b?.slice(Math.max(0, i - 80), i + 80)}…\n        agora: …${a?.slice(Math.max(0, i - 80), i + 80)}…`; }
    app.check(`regra igual: ${rotulo}`, a === b, onde);
  };
  for (const k of Object.keys(foto)) if (k !== 'fichas') compara(k, atual[k], foto[k]);
  foto.fichas.forEach((f, i) => {
    const nome = `ficha ${i + 1} (${f.migrada?.info?.mainClass} nv ${f.migrada?.info?.level})`;
    const dif = Object.keys(f).filter(k => JSON.stringify(f[k]) !== JSON.stringify(atual.fichas[i]?.[k]));
    if (!dif.length) app.check(`regra igual: ${nome}`, true);
    else dif.forEach(k => compara(`${nome} → ${k}`, atual.fichas[i]?.[k], f[k]));
  });
}
await app.finish();
