// Gerador de personagens, duas partes:
//  1) Criação em massa (BW_FUZZ_N, padrão 1200): escolhas aleatórias de todas as raças/classes/arquétipos,
//     conferidas pelas regras de criação e pelo verificador; 1 em cada 4 sobe até o nível 5, 10 ou 20.
//  2) Subclasses (BW_GEN_N por modo, padrão 120): o mesmo caminho do botão Gerar (buildGeneratedCharacter),
//     no Automático e com cada subclasse escolhida, em vários níveis, conferido contra as regras do Level Up:
//     Valor de Subclasse refeito nível a nível, pré-requisitos, slots, pontos, Fontes, skills e verificador.
// Qualquer problema conta como falha.
import { openApp } from './lib/app.mjs';

const N = Number(process.env.BW_GEN_N) || 120;
const NF = Number(process.env.BW_FUZZ_N) || 1200;
const app = await openApp(`Gerador (${NF} em massa + ${N} por modo de subclasse)`);
const { ev, check } = app;

// ---- 1) criação em massa ----
const massa = await ev(`(() => {
  const cat = getGrimoireCatalog();
  const saved = JSON.parse(JSON.stringify(generatorConfig));
  const tally = {}; const ex = {};
  const hit = (k, s) => { tally[k] = (tally[k] || 0) + 1; (ex[k] = ex[k] || []).length < 3 && ex[k].push(s); };
  generatorConfig.raceId = 'RANDOM'; generatorConfig.classId = 'RANDOM'; generatorConfig.subraceIdx = 'RANDOM'; generatorConfig.baseRaceId = 'RANDOM';
  for (let k = 0; k < ${NF}; k++) {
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
const chavesMassa = Object.keys(massa.tally);
app.check(`${NF} personagens sem nenhum problema na criação, na ficha ou ao subir de nível`, chavesMassa.length === 0,
  chavesMassa.slice(0, 8).map(k => `${massa.tally[k]}× ${k} (ex.: ${massa.ex[k].join(', ')})`).join('\n      → '));

// ---- 2) subclasses pelo botão Gerar ----

const r = await ev(`(() => {
  const cat = getGrimoireCatalog();
  const saved = JSON.parse(JSON.stringify(generatorConfig));
  const SN = BW.core.skillNivel;
  const subs = cat.subclasses.filter(sc => isPlayableSubclass(sc));
  const modos = ['auto', ...subs.map(sc => sc.id)];
  const tally = {}; const ex = {};
  const hit = (k, tag) => { tally[k] = (tally[k] || 0) + 1; (ex[k] = ex[k] || []).length < 3 && ex[k].push(tag); };
  const stats = { fichas: 0, adquiridas: {}, forcadaPegou: {}, forcadaTentou: {} };
  const norm = t => normClassTitle(t);

  for (const modo of modos) {
    for (let k = 0; k < ${N}; k++) {
      Object.assign(generatorConfig, {
        name: '', gender: 'RANDOM', raceId: 'RANDOM', subraceIdx: 'RANDOM', baseRaceId: 'RANDOM', classId: 'RANDOM',
        archetypeId: GENERATOR_ARCHETYPES[k % GENERATOR_ARCHETYPES.length].id,
        level: [2, 4, 5, 7, 10, 13, 16, 20][k % 8], levelDice: k % 2 ? 'rolar' : 'media',
        subclassMode: modo, includeStarterGear: k % 3 === 0
      });
      let g;
      try { g = buildGeneratedCharacter(); } catch (e) { hit('exceção: ' + String(e && e.message || e).slice(0, 120), modo); continue; }
      const s = g.sheet; const p = s.progression; const L = Number(s.info.level);
      const tag = modo.replace(/^item-|^sub-/, '') + '@' + generatorConfig.level + ' ' + s.info.mainClass;
      stats.fichas++;
      if (L !== generatorConfig.level) hit('nível final diferente do pedido', tag);

      // 1) Classes: principal primeiro, subclasses com nível crescente, sem repetir as não repetíveis
      const subsFicha = p.classes.filter(c => c.kind === 'sub');
      if (p.classes[0]?.kind !== 'main') hit('classe principal não é a primeira', tag);
      subsFicha.forEach((c, i) => {
        const obj = findProgressionClass(c.title)?.obj;
        if (!obj) { hit('subclasse fora do grimório: ' + c.title, tag); return; }
        stats.adquiridas[obj.title] = (stats.adquiridas[obj.title] || 0) + 1;
        if (!(c.level >= 2 && c.level <= L)) hit('subclasse com nível inválido', tag);
        if (i && !(c.level > subsFicha[i - 1].level)) hit('duas subclasses no mesmo nível (ou fora de ordem)', tag);
        if (!getSubclassRules(obj).repeatable && subsFicha.filter(x => norm(x.title) === norm(c.title)).length > 1) hit('subclasse não repetível pega 2x: ' + obj.title, tag);
        if (isDraftClass(obj)) hit('subclasse em rascunho adquirida', tag);
      });
      const textoSubs = String(s.info.subclasses || '').split(',').map(x => x.trim()).filter(Boolean);
      if (textoSubs.length !== subsFicha.length) hit('campo Subclasses da ficha não bate com as adquiridas', tag + ' [' + s.info.subclasses + ']');

      // 2) Valor de Subclasse refeito nível a nível (cada subclasse custa o próprio Valor)
      const principal = findProgressionClass(s.info.mainClass)?.obj;
      let v = isMythicClassObj(principal) ? -1 : 0;
      for (let lv = 2; lv <= L; lv++) {
        const aq = subsFicha.find(c => c.level === lv);
        if (aq) {
          const obj = findProgressionClass(aq.title).obj;
          const custo = getClassScore(obj);
          if (v + 1 < custo) hit('subclasse adquirida sem Valor suficiente (' + obj.title + ' custa ' + custo + ', tinha ' + (v + 1) + ')', tag);
          const piso = isMythicClassObj(obj) ? -1 : 0;
          v = Math.max(piso, v + 1 - custo + piso);
        } else v += 1;
      }
      if (v !== p.subclassValue) hit('Valor de Subclasse final errado (esperado ' + v + ', ficou ' + p.subclassValue + ')', tag);

      // 3) Automático: se o Valor pagava alguma subclasse disponível e nenhuma foi pega, só pode ser por pré-requisito
      // (conferido indiretamente: ao fim, Valor alto demais com subclasses elegíveis = suspeito)
      if (modo === 'auto' && p.subclassValue >= 6) {
        const elegiveis = subclassesInReach(s, p.subclassValue).filter(sc => !genPreEligible(s, sc).length);
        if (elegiveis.length) hit('Automático guardou Valor alto com subclasse elegível ao alcance', tag + ' (' + elegiveis.map(x => x.title).join('/') + ' v=' + p.subclassValue + ')');
      }

      // 4) Escolhida: pegou quando dava? E nunca antes de ter Valor
      if (modo !== 'auto') {
        const obj = cat.subclasses.find(sc => sc.id === modo);
        const custo = getClassScore(obj);
        const minNivel = 1 + custo - (isMythicClassObj(principal) ? -1 : 0); // Valor (nível−1, −1 se Mítica) alcança o custo
        if (L >= minNivel) {
          stats.forcadaTentou[obj.title] = (stats.forcadaTentou[obj.title] || 0) + 1;
          const pegou = subsFicha.find(c => norm(c.title) === norm(obj.title));
          if (pegou) {
            stats.forcadaPegou[obj.title] = (stats.forcadaPegou[obj.title] || 0) + 1;
            if (subsFicha[0] && norm(subsFicha[0].title) !== norm(obj.title)) hit('subclasse escolhida não foi a primeira adquirida', tag);
          } else if (!/não foi adquirida|pré-requisito|HP ficaria/i.test(s.notes || '')) hit('subclasse escolhida não adquirida e sem explicação nas notas', tag);
          // Raça e classe aleatórias: o Gerador monta um personagem que cumpre os pré-requisitos (nada "liberado")
          if (/pré-requisito não cumprido/.test(s.notes || '')) hit('subclasse escolhida liberada sem cumprir pré-requisito', tag + ' ' + (s.notes.match(/pré-requisito não cumprido \([^)]*\)/) || [''])[0]);
        }
      }

      // 5) Slots bônus das subclasses e Fontes
      subsFicha.forEach(c => {
        const obj = findProgressionClass(c.title).obj;
        const regras = getSubclassRules(obj);
        const vezes = subsFicha.filter(x => norm(x.title) === norm(c.title)).length;
        const bonus = p.bonusSlots.filter(b => norm(b.from) === norm(obj.title)).length;
        if (bonus !== regras.slots.length * vezes) hit('slots bônus da subclasse não batem: ' + obj.title + ' (' + bonus + ' de ' + regras.slots.length * vezes + ')', tag);
      });
      const fontesEsperadas = subsFicha.reduce((t, c) => t + getSubclassRules(findProgressionClass(c.title).obj).sources, 0);
      if (fontesEsperadas && (s.sourceSkills || []).length < fontesEsperadas) hit('faltam Habilidades Fonte da subclasse', tag);

      // 6) Habilidades da subclasse: as escolhidas entraram
      subsFicha.forEach(c => {
        const obj = findProgressionClass(c.title).obj;
        const regras = getSubclassRules(obj);
        if (regras.skillsFromClass) return;
        const modoSk = getSubclassSkillMode(obj);
        const nomes = (obj.skills || []).map(x => norm(x.name));
        const tem = (s.classSkills || []).filter(x => nomes.includes(norm(x.name))).length;
        const precisa = modoSk.mode === 'all' ? nomes.length : modoSk.mode === 'none' ? 0 : Math.min(modoSk.count, nomes.length);
        if (tem < precisa) hit('habilidades da subclasse faltando: ' + obj.title + ' (' + tem + '/' + precisa + ')', tag);
      });

      // 7) Slots e skills criadas: cabem nos slots, rank ≤ slot, Complexidade/Poder completos, pontos gastos
      const previstos = computeExpectedSlots(s);
      ['tech', 'spell'].forEach(kind => {
        const lista = kind === 'tech' ? s.techniques : s.spells;
        const cheias = lista.filter(x => String(x.name || '').trim());
        const slots = previstos[kind].length + previstos.any.length;
        if (cheias.length > slots) hit('mais skills (' + kind + ') do que slots', tag);
        cheias.forEach(sk => {
          const n = SN.ler(sk);
          if (n.falta !== 0 || n.c > SN.max('c') || n.p > SN.max('p')) hit('Complexidade/Poder não batem com o Rank (' + kind + ' ' + sk.rank + ' C' + n.c + ' P' + n.p + ')', tag);
        });
      });
      const sobra = (p.points.tech || 0) + (p.points.spell || 0) + (p.points.free || 0);
      const livres = ['tech', 'spell'].reduce((t, kind) => t + Math.max(0, previstos[kind].length - (kind === 'tech' ? s.techniques : s.spells).filter(x => String(x.name || '').trim()).length), 0);
      if (sobra > 0 && livres > 0) hit('pontos guardados com slot vazio', tag + ' (' + JSON.stringify(p.points) + ', ' + livres + ' livres)');

      // 8) Números da ficha e verificador
      ['hpMax', 'mpMax'].forEach(k => { const x = Number(s.vitals[k]); if (!Number.isFinite(x) || x < 1 || Math.round(x * 2) !== x * 2) hit(k + ' inválido: ' + s.vitals[k], tag); });
      Object.entries(s.attributes).forEach(([k, x]) => { if (!Number.isFinite(Number(x))) hit('atributo inválido ' + k, tag); });
      if ((p.log || []).filter(e => e.generated).length !== L - 1) hit('histórico de níveis incompleto', tag);
      if ((p.log || []).filter(e => e.subclass).length !== subsFicha.length) hit('histórico de subclasses não bate', tag);
      validateSheet(s).filter(x => x.sev !== 'info').forEach(x => hit('verificador ' + x.sev + ': ' + x.msg.replace(/[\\d.]+/g, '#'), tag));
      if (/undefined|NaN/.test(s.notes || '')) hit('notas com undefined/NaN', tag);
    }
  }
  Object.assign(generatorConfig, saved);
  return { tally, ex, stats };
})()`);

const keys = Object.keys(r.tally).sort((a, b) => r.tally[b] - r.tally[a]);
console.log('  fichas geradas:', r.stats.fichas);
console.log('  subclasses adquiridas:', JSON.stringify(r.stats.adquiridas));
console.log('  escolhida pegou / podia:', Object.keys(r.stats.forcadaTentou).map(t => `${t} ${r.stats.forcadaPegou[t] || 0}/${r.stats.forcadaTentou[t]}`).join(', '));
check(`${r.stats.fichas} fichas geradas sem nenhum problema de subclasse, slots, pontos ou verificador`, keys.length === 0,
  keys.slice(0, 14).map(k => `${r.tally[k]}× ${k} (ex.: ${r.ex[k].join(' | ')})`).join('\n      → '));
await app.finish();
