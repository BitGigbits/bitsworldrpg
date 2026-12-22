// Vitais e dano (dez/2026):
//  • DEF, ESQ, PP, Deslocamento e PA gravados = calculado (computeSheetAutoStats) depois de criar e
//    subir de nível pelo Gerador (pega bônus esquecido, como o Defensivo vindo da Warrior+)
//  • "🧮 Calcular": parcelas com origem, item equipado com bônus, habilidades com bônus fixo,
//    frases com condição ignoradas, Aplicar só no campo pedido e edição manual intacta
//  • Botão Dano do HP: Adormecido dobra (e acorda), Congelado corta pela metade e, a 0 HP,
//    o Mestre escolhe entre perder um membro e morte instantânea
import { openApp } from './lib/app.mjs';

const N = Number(process.env.BW_GEN_N) || 150;
const app = await openApp('Vitais e dano');
const { ev, sleep, check } = app;

// ---- gravado × calculado em fichas do Gerador ----
const gen = await ev(`(() => {
  const salvo = JSON.parse(JSON.stringify(generatorConfig));
  const CAMPOS = ['def', 'esq', 'pp', 'speed', 'paMax', 'paInit', 'paRegen'];
  const difs = {}; const ex = []; let n = 0;
  for (let k = 0; k < ${N}; k++) {
    Object.assign(generatorConfig, { name: '', gender: 'RANDOM', raceId: 'RANDOM', subraceIdx: 'RANDOM', baseRaceId: 'RANDOM', classId: 'RANDOM',
      archetypeId: GENERATOR_ARCHETYPES[k % GENERATOR_ARCHETYPES.length].id, level: [1, 3, 5, 8, 12, 16, 20][k % 7], levelDice: k % 2 ? 'rolar' : 'media',
      subclassMode: 'auto', includeStarterGear: k % 3 === 0 });
    const s = buildGeneratedCharacter().sheet; n++;
    const c = computeSheetAutoStats(s);
    CAMPOS.forEach(f => {
      if (!c[f]) return;
      const calc = f === 'speed' ? c[f].texto : c[f].total;
      if (String(s.vitals[f]) !== String(calc)) { difs[f] = (difs[f] || 0) + 1; if (ex.length < 4) ex.push([s.info.race, s.info.mainClass, s.info.level, f, s.vitals[f], calc, c[f].partes]); }
    });
  }
  Object.assign(generatorConfig, salvo);
  return { n, difs, ex };
})()`);
check(`Gerador: DEF/ESQ/PP/Desl./PA gravados = calculado (${gen.n} fichas)`, !Object.keys(gen.difs).length, gen);

// ---- leitor de bônus fixos ----
const leitor = await ev(`[
  parseFixedStatBonuses('Recebe +2 DEF. Ganha +1 em Esquiva (ESQ).'),
  parseFixedStatBonuses('+1 DEF/ESQ e +2 PA Máximo; +0,5 PP; +1m de Deslocamento'),
  parseFixedStatBonuses('+2 DEF e ESQ contra ataques de oportunidade'),
  parseFixedStatBonuses('Ao ativar, +3 DEF por 2 rodadas. Enquanto estiver em Fúria, +1 ESQ.'),
  parseFixedStatBonuses('+2m deslocamento em voo; a DEF base em 1'),
  parseFixedStatBonuses('Armadura pesada: −1 ESQ')
]`);
const z = { def: 0, esq: 0, pp: 0, paMax: 0, speed: 0 };
check('leitor: "+2 DEF" e "+1 em Esquiva (ESQ)"', JSON.stringify(leitor[0]) === JSON.stringify({ ...z, def: 2, esq: 1 }), leitor[0]);
check('leitor: DEF/ESQ, PA Máximo, PP com vírgula e deslocamento', JSON.stringify(leitor[1]) === JSON.stringify({ def: 1, esq: 1, pp: 0.5, paMax: 2, speed: 1 }), leitor[1]);
check('leitor: "contra…", "ao ativar", "por 2 rodadas" e "enquanto" não contam', [leitor[2], leitor[3]].every(x => JSON.stringify(x) === JSON.stringify(z)), [leitor[2], leitor[3]]);
check('leitor: voo e "DEF base em N" não contam (a base já tem)', JSON.stringify(leitor[4]) === JSON.stringify(z), leitor[4]);
check('leitor: sinal de menos tipográfico', leitor[5].esq === -1, leitor[5]);

// ---- janela Calcular na ficha ----
await ev(`(() => {
  Object.assign(generatorConfig, { name: 'Teste Calcular', gender: 'RANDOM', raceId: 'RANDOM', subraceIdx: 'RANDOM', baseRaceId: 'RANDOM', classId: getGrimoireCatalog().classes.find(c => !isDraftClass(c)).id,
    archetypeId: GENERATOR_ARCHETYPES[0].id, level: 5, levelDice: 'media', subclassMode: 'auto', includeStarterGear: false });
  playerSheet = buildGeneratedCharacter().sheet; delete playerSheet.__genSummary;
  const s = playerSheet;
  s.inventoryData.weightedItems = s.inventoryData.weightedItems || [];
  s.inventoryData.weightedItems.push({ name: 'Escudo de teste', qty: 1, weight: 3, equipped: true, kind: 'escudo', bonus: { def: 2, esq: -0.5 } });
  s.inventoryData.weightedItems.push({ name: 'Elmo guardado', qty: 1, weight: 1, equipped: false, bonus: { def: 5 } });
  s.advantages = (s.advantages || []).concat([{ name: 'Vantagem de teste', desc: '+1 PP. +2 DEF contra magias.' }]);
  s.vitals.def = 1; s.vitals.esq = 2; s.vitals.pp = 3;
  savePlayerSheet();
  BW.shell.ir('ficha');
})()`);
await sleep(300);
await ev(`document.querySelector('.ficha-defesas__calcular').click()`);
await sleep(250);
const jan = await ev(`(() => {
  const m = document.getElementById('janela-calcular');
  const linha = k => m?.querySelector('tr[data-campo="' + k + '"]');
  const c = computeSheetAutoStats(playerSheet);
  return { aberta: !!m, def: linha('def')?.textContent.replace(/\\s+/g, ' '), esq: linha('esq')?.textContent.replace(/\\s+/g, ' '), pp: linha('pp')?.textContent.replace(/\\s+/g, ' '),
    calcDef: c.def?.total, partesDef: c.def?.partes.map(p => p.de), calcPP: c.pp?.total, partesPP: c.pp?.partes.map(p => p.de), aplicarTudo: !!m?.querySelector('[data-arg="todos"]') };
})()`);
check('Calcular: abre a janela com Aplicar tudo', jan.aberta && jan.aplicarTudo, jan);
check('Calcular: item equipado entra, guardado não', jan.partesDef?.includes('Item: Escudo de teste') && !jan.partesDef?.some(x => /Elmo/.test(x)), jan.partesDef);
check('Calcular: vantagem com bônus fixo entra (e a frase "contra magias" não)', jan.partesPP?.includes('Vantagem: Vantagem de teste') && !jan.partesDef?.some(x => /Vantagem/.test(x)), { pp: jan.partesPP, def: jan.partesDef });
check('Calcular: linha mostra atual e calculado', /DEF 1 /.test(jan.def || '') && (jan.def || '').includes(String(jan.calcDef).replace('.', ',')), jan.def);
// aplicar só a DEF
await ev(`document.querySelector('#janela-calcular tr[data-campo="def"] [data-acao="ficha.calcAplicar"]').click()`);
await sleep(250);
const ap = await ev(`({ def: playerSheet.vitals.def, esq: playerSheet.vitals.esq, pp: playerSheet.vitals.pp, campo: document.querySelector('.ficha-defesa--def input')?.value, aindaAberta: !!document.getElementById('janela-calcular') })`);
check('Aplicar DEF: só a DEF muda (ESQ e PP manuais ficam)', ap.def === jan.calcDef && ap.esq === 2 && ap.pp === 3 && String(ap.campo) === String(jan.calcDef), { ap, esperado: jan.calcDef });
await ev(`document.querySelector('#janela-calcular [data-arg="todos"]').click()`);
await sleep(250);
const tudo = await ev(`(() => { const c = computeSheetAutoStats(playerSheet); return ['def','esq','pp','speed','paMax','paInit','paRegen'].every(k => !c[k] || String(playerSheet.vitals[k]) === String(k === 'speed' ? c[k].texto : c[k].total)); })()`);
check('Aplicar tudo: todos os campos iguais ao calculado', tudo);
// edição manual continua valendo
await ev(`(() => { BW.ui.janela.fechar('janela-calcular'); const i = document.querySelector('.ficha-defesa--def input'); i.value = '42'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
check('edição manual da DEF continua gravando', await ev(`playerSheet.vitals.def`) === 42);

// ---- bônus do item pelo editor mecânico ----
const mec = await ev(`(() => {
  const lista = playerSheet.inventoryData.weightedItems; const i = lista.length - 2;
  updateItemMech('weighted', i, 'bonus.esq', '1,5'); const a = JSON.stringify(lista[i].bonus);
  updateItemMech('weighted', i, 'bonus.def', ''); updateItemMech('weighted', i, 'bonus.esq', ''); const b = lista[i].bonus;
  return { a, b: b === undefined };
})()`);
check('editor do item: bônus com vírgula grava número; vazio apaga', mec.a === '{"def":2,"esq":1.5}' && mec.b, mec);

// ---- dano no HP com efeitos ----
const dano = async (prep, qtd) => ev(`(async () => {
  const s = playerSheet;
  s.effects = []; bwDeathReset(s.vitals); s.vitals.hpMax = 40; s.vitals.hpCur = 40;
  ${prep}
  savePlayerSheet(); BW.shell.ir('jogar'); await new Promise(r => setTimeout(r, 200));
  document.querySelector('[data-acao="ficha.vitalPop"][data-arg="hp"]').click();
  const caixa = document.querySelector('#vital-pop-hp [data-vital-qtd]'); caixa.value = '${qtd}';
  document.querySelector('#vital-pop-hp [data-arg="hp|dano"]').click();
  await new Promise(r => setTimeout(r, 200));
  return { hp: s.vitals.hpCur, efeitos: s.effects.map(e => e.id), janela: !!document.getElementById('janela-congelado'), estado: s.vitals.deathState };
})()`);
const r0 = await dano('', 7);
check('dano sem efeito: entra igual (40 − 7 = 33)', r0.hp === 33, r0);
const r1 = await dano(`addEffectToSheet(s, 'adormecido');`, 7);
check('Adormecido: dano dobrado (40 − 14 = 26) e acorda', r1.hp === 26 && !r1.efeitos.includes('adormecido'), r1);
const r2 = await dano(`addEffectToSheet(s, 'congelado');`, 7);
check('Congelado: metade, em meio ponto (40 − 3,5 = 36,5) e continua congelado', r2.hp === 36.5 && r2.efeitos.includes('congelado') && !r2.janela, r2);
const r3 = await dano(`addEffectToSheet(s, 'congelado'); addEffectToSheet(s, 'adormecido');`, 10);
check('Adormecido + Congelado: +100% −50% = +50% (40 − 15 = 25)', r3.hp === 25, r3);
const r4 = await dano(`addEffectToSheet(s, 'congelado');`, 100);
check('Congelado a 0 HP: abre a escolha do Mestre', r4.hp === 0 && r4.janela && r4.estado === 'down', r4);
const membro = await ev(`(async () => {
  const antes = String(playerSheet.notes || '');
  document.querySelector('#janela-congelado [data-arg^="membro|"]').click();
  await new Promise(r => setTimeout(r, 200));
  return { nota: String(playerSheet.notes || '').slice(antes.length), estado: playerSheet.vitals.deathState, fechou: !document.getElementById('janela-congelado') };
})()`);
check('Perde um membro: anota a Sequela e segue na Porta da Morte', /Sequela: perdeu um membro \(Congelado a 0 HP/.test(membro.nota) && membro.estado === 'down' && membro.fechou, membro);
await dano(`addEffectToSheet(s, 'congelado');`, 100);
const morte = await ev(`(async () => {
  document.querySelector('#janela-congelado [data-arg^="morte|"]').click();
  await new Promise(r => setTimeout(r, 200));
  return { estado: playerSheet.vitals.deathState, falhas: playerSheet.vitals.deathFail };
})()`);
check('Morte instantânea: morto (5 falhas)', morte.estado === 'dead' && morte.falhas === 5, morte);
const r5 = await dano(`addEffectToSheet(s, 'congelado'); s.vitals.hpCur = 0; s.vitals.deathState = 'down';`, 5);
check('Congelado já caído: não pergunta de novo', !r5.janela, r5);
const livro = await ev(`(() => { const t = i => (appData.sections.flatMap(s => s.items || []).find(x => x.title === i) || {}).stats || ''; return [t('Adormecido'), t('Congelado')]; })()`);
check('livro: Adormecido +100% e Congelado −50% com a escolha do Mestre', /100% de dano extra/.test(livro[0]) && /50% a menos/.test(livro[1]) && /Mestre escolhe/.test(livro[1]), livro.map(x => x.slice(-160)));

await app.finish();
