// =========================================================================
// BW.core — REGRAS DA FICHA (puras: recebem dados, devolvem números/objetos)
// Código movido do legado sem mudar fórmula (tests/golden.test.mjs confere).
// Os nomes antigos continuam valendo e só repassam para cá:
//   calcBitsWorldModifier → modificador        formatMod → formatarMod
//   calcRecommendedSlots → slotsPorAtributo    getMasteryBonusFromLevel → bonusMaestria
//   calcExtraBagWeightKg → pesoMochila         calcCarryCapacityKg → carga
//   paFormulas → formulasPA                    bwDeathFallExtra → quedaPortaDaMorte
//   parseDurability → lerDurabilidade          formatDurability → escreverDurabilidade
//   countFilledSlots → slotsPreenchidos        slotSummaryText → resumoSlots
//   getEnergyStateInfo / getMoodStateInfo → estadoEnergia / estadoHumor
//     (o legado acrescenta as classes de cor usadas pelas telas antigas)
//   temAfinidadeFisica(ficha)                  Físico aparece na tabela de afinidades?
// =========================================================================
(() => {
  const R = BW.core;

  // ---- Atributos ----
  // Modificador de atributo: 9 = 0; a partir de 10, +0,5 por ponto; abaixo de 9, degraus de −1
  R.modificador = val => {
    const v = Number(val) || 0;
    if (v <= 2) return -4;
    if (v <= 4) return -3;
    if (v <= 6) return -2;
    if (v <= 8) return -1;
    if (v === 9) return 0;
    return (v - 9) * 0.5;
  };

  R.formatarMod = mod => (mod > 0 ? `+${mod}` : `${mod}`);

  // Slots extras por DES (técnicas) ou CON (magias)
  R.slotsPorAtributo = attrVal => {
    const v = Number(attrVal) || 0;
    const extras = [];
    if (v >= 10) extras.push('D');
    if (v >= 14) extras.push('D');
    if (v >= 18) extras.push('C');
    if (v >= 22) extras.push('C');
    if (v >= 26) extras.push('B');
    return extras;
  };

  // Bônus de maestria por nível: Nv 0 = −3, Nv 1 = 0, Nv 2 = +1, Nv 3 = +2, Nv 4 = +3
  R.bonusMaestria = lvl => {
    const map = { 0: -3, 1: 0, 2: 1, 3: 2, 4: 3 };
    return map[Number(lvl)] ?? 0;
  };

  // ---- PA ----
  R.formulasPA = a => {
    const n = k => Number(a[k]) || 0;
    const paMax = Math.min(20, Math.max(8, 8 + Math.floor(n('VIT') / 3) + Math.floor(n('MEN') / 5)));
    return {
      paMax,
      paInit: Math.min(paMax, Math.max(6, Math.floor((n('DES') + n('CON')) / 2))), // nunca passa do Máximo
      paRegen: Math.max(4, Math.floor((n('AGI') + n('INT')) / 3))
    };
  };

  // ---- Inventário ----
  R.pesoMochila = bag => {
    let usedKg = 0;
    ((bag && bag.items) || []).forEach(it => {
      const qty = Math.max(0, Number(it.qty) || 0);
      const w = parseFloat(String(it.weight || '0').replace(',', '.')) || 0;
      usedKg += qty * Math.max(0, w);
    });
    return Math.round(usedKg * 100) / 100;
  };

  // Carga: máximo = atributo de carga × 3 (mínimo 10 kg); soma equipamentos e mochilas carregadas no corpo
  R.carga = sheet => {
    const inv = sheet.inventoryData || { carryAttr: 'FOR' };
    const attrKey = inv.carryAttr || 'FOR';
    const attrVal = Number(sheet.attributes[attrKey]) || 5;
    const maxKg = Math.max(10, attrVal * 3);
    let usedKg = 0;
    (inv.weightedItems || []).forEach(it => {
      const qty = Math.max(0, Number(it.qty) || 0);
      const w = parseFloat(String(it.weight || '0').replace(',', '.')) || 0;
      usedKg += qty * Math.max(0, w);
    });
    (inv.extraBags || []).forEach(bag => {
      if (bag && bag.countsCarry) {
        usedKg += R.pesoMochila(bag);
      }
    });
    usedKg = Math.round(usedKg * 100) / 100;
    const pct = maxKg > 0 ? Math.min(100, Math.round((usedKg / maxKg) * 100)) : 0;
    return { attrKey, attrVal, usedKg, maxKg, pct, overloaded: usedKg > maxKg };
  };

  // Durabilidade em texto livre: "8/10", "8 / 10" ou "8"
  R.lerDurabilidade = str => {
    const t = String(str ?? '').trim();
    let m = t.match(/^(-?\d+)\s*\/\s*(\d+)/);
    if (m) return { cur: Number(m[1]), max: Number(m[2]) };
    m = t.match(/^(-?\d+)$/);
    if (m) return { cur: Number(m[1]), max: null };
    return null;
  };

  R.escreverDurabilidade = d => (d.max !== null && d.max !== undefined ? `${d.cur}/${d.max}` : `${d.cur}`);

  // ---- Slots ----
  R.slotsPreenchidos = list => (list || []).filter(x => String(x?.name || '').trim()).length;

  R.resumoSlots = (expected, list, extraAny) => {
    const total = expected.length + (extraAny || 0);
    const filled = R.slotsPreenchidos(list);
    const free = total - filled;
    return { total, filled, free };
  };

  // ---- Porta da Morte ----
  // Golpe que leva a 0 HP: > 50% do HP máximo = +3 falhas; > 25% = +2
  R.quedaPortaDaMorte = (dmg, hpMax) => {
    const max = Number(hpMax) || 0;
    if (max <= 0 || !(dmg > 0)) return 0;
    if (dmg > max * 0.5) return 3;
    if (dmg > max * 0.25) return 2;
    return 0;
  };

  // ---- Energia e Humor ----
  R.estadoEnergia = val => {
    const v = Number(val) ?? 3;
    if (v >= 3) return { label: 'Energizado', effect: '+50% EXP', expMult: 1.5, difDelta: 0, failInjuryWeight: 1 };
    if (v >= 1) return { label: 'Normal', effect: 'Sem bônus', expMult: 1.0, difDelta: 0, failInjuryWeight: 1 };
    if (v === 0) return { label: 'Cansado', effect: 'Dificuldade +2', expMult: 1.0, difDelta: 2, failInjuryWeight: 1 };
    return { label: 'Exausto', effect: 'Dif +2 • -50% EXP • Falha=2 Lesão', expMult: 0.5, difDelta: 2, failInjuryWeight: 2 };
  };

  R.estadoHumor = val => {
    const v = Number(val) ?? 3;
    if (v >= 2) return { label: 'Bom Humor', effect: '+3 nos testes', testMod: 3 };
    if (v >= 0) return { label: 'Normal', effect: 'Sem bônus (0)', testMod: 0 };
    return { label: 'Mal Humor', effect: '-3 nos testes', testMod: -3 };
  };

  // ---- Afinidades ----
  // Afinidade física é rara: só aparece se não for Neutro (ex.: veio da raça) ou se o jogador a adicionou
  R.temAfinidadeFisica = s => {
    const f = s.elements?.fisico;
    return !!f && (f.visible === true || (f.affinity || 'Neutro') !== 'Neutro');
  };
})();

// =========================================================================
// ORDEM DAS COMPETÊNCIAS (só a ordem da lista; não mexe em valor nenhum)
//   'atributo' (padrão)  FOR, VIT, AGI, DES, INT, MEN, CON, SOR; no mesmo
//                        atributo, maior valor primeiro, depois A–Z
//   'valor'              maior valor primeiro, depois A–Z
//   'nome'               A–Z
//   'manual'             a ordem que o jogador montou com ▲▼
// Linhas ainda sem nome ficam no fim (a recém-criada não "pula" de lugar).
// =========================================================================
(() => {
  const R = BW.core;
  const ORDEM_ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  R.ORDENS_COMPETENCIA = [['atributo', 'Atributo'], ['valor', 'Valor'], ['nome', 'Nome (A–Z)'], ['manual', 'Manual (▲▼)']];
  R.ordemCompetencias = s => (R.ORDENS_COMPETENCIA.some(([k]) => k === s?.compOrder) ? s.compOrder : 'atributo');

  const nome = c => String(c?.name || '').trim();
  const porNome = (a, b) => nome(a).localeCompare(nome(b), 'pt-BR', { sensitivity: 'base' });
  const porValor = (a, b) => (Number(b.level) || 0) - (Number(a.level) || 0);
  const posAtributo = c => { const i = ORDEM_ATRIBUTOS.indexOf(c.attr); return i < 0 ? ORDEM_ATRIBUTOS.length : i; };
  const COMPARA = {
    atributo: (a, b) => posAtributo(a) - posAtributo(b) || porValor(a, b) || porNome(a, b),
    valor: (a, b) => porValor(a, b) || porNome(a, b),
    nome: porNome
  };

  // Ordena a lista no lugar (mantém os mesmos objetos) e a devolve
  R.ordenarCompetencias = (lista, modo) => {
    if (!Array.isArray(lista) || !COMPARA[modo]) return lista;
    const cmp = COMPARA[modo];
    return lista.sort((a, b) => (!nome(a) - !nome(b)) || cmp(a, b));
  };
})();
