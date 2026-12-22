// =========================================================================
// EXTRATOR DINÂMICO DO GRIMÓRIO (CAMPOS ESTRUTURADOS + FALLBACK REGEX)
// =========================================================================
function getGrimoireCatalog() {
  const catalog = {
    races: [],
    classes: [],
    subclasses: [],
    competencies: [],
    advantages: [],
    masteries: [],
    sourceSkills: [],
    allSkills: []
  };
  if (!appData || !Array.isArray(appData.sections)) return catalog;

  appData.sections.forEach(sec => {
    if (sec.restricted && !isGMMode) return;
    (sec.items || []).forEach(item => {
      if (sec.id === 'racas') {
        catalog.races.push(item);
      } else if (sec.id === 'classes') {
        catalog.classes.push(item);
      } else if (sec.id === 'subclasses' && item.id !== 'regras-subclasses') {
        catalog.subclasses.push(item);
      }

      // Competências: prioriza structuredEntries, com fallback para regex
      if (sec.id === 'competencias' && item.id !== 'comp-regras') {
        if (Array.isArray(item.structuredEntries) && item.structuredEntries.length > 0) {
          item.structuredEntries.forEach(entry => {
            catalog.competencies.push({
              name: entry.name,
              attr: (entry.attr || 'INT').toUpperCase(),
              category: entry.category || item.category || 'Geral',
              desc: entry.desc || ''
            });
          });
        } else {
          const attrMatch = (item.badge || '').match(/\b(FOR|VIT|AGI|DES|INT|MEN|CON|SOR)\b/);
          const defaultAttr = attrMatch ? attrMatch[1] : 'INT';
          const lines = (item.stats || '').split('\n');
          let extractedFromBullets = false;
          lines.forEach(line => {
            const m = line.match(/^•\s*([^:(]+)(?:\((FOR|VIT|AGI|DES|INT|MEN|CON|SOR)\))?\s*:\s*(.+)$/i);
            if (m) {
              extractedFromBullets = true;
              const rawName = m[1].trim();
              const detectedAttr = (m[2] || defaultAttr).toUpperCase();
              const isOficioItem = item.id === 'comp-oficios' || (item.category || '').toLowerCase().includes('ofício');
              if (rawName === 'Controle Elemental') {
                BASE_ELEMENTS_LIST.forEach(el => {
                  catalog.competencies.push({
                    name: `Controle Elemental (${el.name.split(' ')[0]})`,
                    attr: 'INT',
                    category: 'Inteligência (INT)',
                    desc: m[3].trim()
                  });
                });
              } else if (isOficioItem) {
                if (rawName.toLowerCase().includes('outra profissão')) {
                  ['Cozinheiro', 'Herborista', 'Alfaiate', 'Escritor'].forEach(prof => {
                    catalog.competencies.push({
                      name: `Ofício: ${prof}`,
                      attr: 'CON',
                      category: 'Ofícios',
                      desc: m[3].trim()
                    });
                  });
                } else {
                  const oficioLabel = rawName.toLowerCase().startsWith('ofício:') ? rawName : `Ofício: ${rawName}`;
                  catalog.competencies.push({
                    name: oficioLabel,
                    attr: 'INT',
                    category: 'Ofícios',
                    desc: m[3].trim()
                  });
                }
              } else {
                catalog.competencies.push({
                  name: rawName,
                  attr: detectedAttr,
                  category: item.category || detectedAttr,
                  desc: m[3].trim()
                });
              }
            }
          });
          if (!extractedFromBullets) {
            catalog.competencies.push({
              name: item.title,
              attr: defaultAttr,
              desc: item.summary || item.stats || ''
            });
          }
        }
      }

      // Vantagens: prioriza structuredEntries, com fallback para regex
      if (sec.id === 'vantagens') {
        const catClean = (item.category || 'Luta').replace(/^Vantagens de\s*/i, '').trim() || 'Luta';
        if (Array.isArray(item.structuredEntries) && item.structuredEntries.length > 0) {
          item.structuredEntries.forEach(entry => {
            catalog.advantages.push({
              name: entry.name,
              category: entry.category || catClean,
              desc: entry.desc || ''
            });
          });
        } else {
          const lines = (item.stats || '').split('\n');
          let extractedFromBullets = false;
          lines.forEach(line => {
            const m = line.match(/^•\s*([^:]+):\s*(.+)$/);
            if (m) {
              extractedFromBullets = true;
              catalog.advantages.push({
                name: m[1].trim(),
                category: catClean,
                desc: m[2].trim()
              });
            }
          });
          if (!extractedFromBullets) {
            catalog.advantages.push({
              name: item.title,
              category: catClean,
              desc: item.summary || item.stats || ''
            });
          }
        }
      }

      // Maestrias: prioriza structuredEntries, com fallback para regex
      if (sec.id === 'maestrias') {
        if (Array.isArray(item.structuredEntries) && item.structuredEntries.length > 0) {
          item.structuredEntries.forEach(entry => {
            catalog.masteries.push({
              name: entry.name,
              category: entry.category || 'Arma',
              desc: entry.desc || ''
            });
          });
        } else {
          const lines = (item.stats || '').split('\n');
          lines.forEach(line => {
            const m = line.match(/^•\s*\d+\.\s*([^:]+):\s*(.+)$/);
            if (m) {
              catalog.masteries.push({
                name: m[1].trim(),
                category: 'Arma',
                desc: m[2].trim()
              });
            }
          });
          if (item.id !== 'maestrias-armas' && item.id !== 'maestrias-gerais-auto' && item.id !== 'maestrias-treinamento') {
            catalog.masteries.push({
              name: item.title,
              category: item.category || 'Geral',
              desc: item.summary || ''
            });
          }
        }
      }

      // Habilidades Fonte e Habilidades Gerais
      (item.skills || []).forEach(sk => {
        const entry = {
          name: sk.name,
          rank: sk.rank || 'E',
          type: sk.type || item.title,
          category: item.category || sec.title,
          icon: sk.icon || '',
          desc: sk.desc || '',
          sourceItemTitle: item.title,
          sectionId: sec.id
        };
        if (sec.id === 'habilidades-fonte' || (sk.rank || '').toUpperCase() === 'F') {
          catalog.sourceSkills.push(entry);
        }
        catalog.allSkills.push(entry);
      });

      (item.subraces || []).forEach(sr => {
        getNormalizedSubraceSkills(sr).forEach(sk => {
          catalog.allSkills.push({
            name: `${sk.name} (${sr.name.replace(/^Sub-Raça \d+:\s*/i, '')})`,
            rawName: sk.name,
            rank: sk.rank || 'E',
            type: sk.type || sr.name,
            category: item.title,
            icon: sk.icon || '',
            desc: sk.desc || '',
            sourceItemTitle: sr.name,
            sectionId: sec.id
          });
        });
      });
    });
  });

  return catalog;
}

function getNormalizedSubraceSkills(sr) {
  if (sr.skills && Array.isArray(sr.skills) && sr.skills.length > 0) return sr.skills;
  if (sr.features && Array.isArray(sr.features) && sr.features.length > 0) {
    return sr.features.map(f => {
      const match = f.match(/^(.+?)(?:\s*\[Rank\s*([FEDCBA S])\])?(?:\s*\(([^)]+)\))?\s*:\s*([\s\S]+)$/i);
      if (match) {
        return {
          name: match[1].trim(),
          rank: (match[2] || 'E').toUpperCase(),
          type: (match[3] || 'Habilidade de Sub-Raça').trim(),
          icon: '',
          desc: match[4].trim()
        };
      }
      return { name: 'Traço de Sub-Raça', rank: 'E', type: 'Sub-Raça', icon: '', desc: f.trim() };
    });
  }
  return [];
}

function getClassExtraMasteryCount(classObj) {
  if (!classObj) return 0;
  if (classObj.mechanicalData && typeof classObj.mechanicalData.extraMasteries === 'number') {
    return classObj.mechanicalData.extraMasteries;
  }
  // Sem o dado mecânico (classe nova escrita só em texto): lê "Maestrias: ... +N maestria"
  const stats = (classObj.stats || '').toLowerCase();
  const m = stats.match(/maestrias?:[^\n]*?(?:escolha|\+)\s*(\d+)\s*maestria/i);
  if (m) return Number(m[1]) || 0;
  if (stats.includes('+ 1 maestria') || stats.includes('+1 maestria')) return 1;
  return 0;
}

// Classe/subclasse marcada "🚧 Em escrita" no editor: aparece para referência, mas não pode ser escolhida
function isDraftClass(obj) {
  return Boolean(obj && obj.mechanicalData && obj.mechanicalData.draft);
}

// Subclasse que dá para pegar: não é verbete de regra, não está em rascunho e tem regras escritas.
// minTexto: o Gerador e a tela do Gerador pedem mais de 20 letras de regras; a lista "ao alcance" do Level Up, mais de 4.
function isPlayableSubclass(sc, minTexto = 20) {
  return !/regra/i.test(sc.category || '') && !isDraftClass(sc) && String(sc.stats || '').trim().length > minTexto;
}

function isUndeadRace(raceObj) {
  if (!raceObj) return false;
  return Boolean(raceObj.mechanicalData && raceObj.mechanicalData.isUndead); // "Undead (Base)" no editor da raça
}

function getParsedRaceBonuses(raceObj) {
  const map = { HP: 0, MP: 0, FOR: 0, VIT: 0, AGI: 0, DES: 0, INT: 0, MEN: 0, CON: 0, SOR: 0 };
  if (!raceObj || !Array.isArray(raceObj.attributesTable)) return map;
  raceObj.attributesTable.forEach(row => {
    const val = parseInt(String(row.bonus).replace(/\s+/g, ''), 10) || 0;
    const label = (row.attr || '').toUpperCase();
    if (label.includes('HP') || label.includes('VIDA')) map.HP = val;
    else if (label.includes('MP') || label.includes('MANA')) map.MP = val;
    else if (label.includes('FOR')) map.FOR = val;
    else if (label.includes('VIT')) map.VIT = val;
    else if (label.includes('AGI')) map.AGI = val;
    else if (label.includes('DES')) map.DES = val;
    else if (label.includes('INT')) map.INT = val;
    else if (label.includes('MEN')) map.MEN = val;
    else if (label.includes('CON')) map.CON = val;
    else if (label.includes('SOR')) map.SOR = val;
  });
  return map;
}

function getCombinedRaceBonuses(raceObj, subraceIdx, baseRaceObj) {
  const total = { HP: 0, MP: 0, FOR: 0, VIT: 0, AGI: 0, DES: 0, INT: 0, MEN: 0, CON: 0, SOR: 0 };
  const addFrom = (obj) => {
    if (!obj) return;
    const parsed = getParsedRaceBonuses(obj);
    Object.keys(total).forEach(k => { total[k] += (parsed[k] || 0); });
  };

  if (isUndeadRace(raceObj)) {
    addFrom(baseRaceObj);
    if (subraceIdx !== '' && raceObj.subraces && raceObj.subraces[Number(subraceIdx)]) {
      const sr = raceObj.subraces[Number(subraceIdx)];
      Object.entries(sr.mechanicalData?.attrsDelta || {}).forEach(([k, v]) => {
        if (total[k] !== undefined) total[k] += Number(v) || 0;
      });
      addFrom(sr);
    }
  } else {
    addFrom(raceObj);
    if (subraceIdx !== '' && raceObj && raceObj.subraces && raceObj.subraces[Number(subraceIdx)]) {
      addFrom(raceObj.subraces[Number(subraceIdx)]);
    }
  }
  return total;
}

function getRaceAutomaticAffinities(raceObj, subraceIdx, baseRaceObj) {
  const map = {};
  BASE_ELEMENTS_LIST.forEach(el => { map[el.id] = { step: 0, control: 0 }; });

  const applyAffinityObj = (affObj) => {
    if (!affObj) return;
    Object.entries(affObj).forEach(([elId, delta]) => {
      // Físico só entra no mapa quando a raça dá (é raro): só afinidade, sem Controle
      if (elId === 'fisico' && delta && !map.fisico) map.fisico = { step: 0, control: 0 };
      if (map[elId] && delta) {
        map[elId].step += Number(delta.step) || 0;
        map[elId].control += Number(delta.control) || 0;
      }
    });
  };

  // Afinidades fixas vêm só dos dados do livro (editor da raça → "Afinidades Elementais Fixas").
  // A sub-raça com afinidades próprias SUBSTITUI as da raça (ex.: Anjo Caído troca Luz por Escuridão).
  const applyRaceRules = (rObj, srIdx) => {
    if (!rObj) return;
    const srObj = (srIdx !== '' && rObj.subraces && rObj.subraces[Number(srIdx)]) ? rObj.subraces[Number(srIdx)] : null;
    if (srObj?.mechanicalData?.affinities) applyAffinityObj(srObj.mechanicalData.affinities);
    else applyAffinityObj(rObj.mechanicalData?.affinities);
  };

  if (isUndeadRace(raceObj)) {
    // Morto-Vivo: afinidades da raça original + as do próprio Morto-Vivo (e da sub-raça dele)
    applyRaceRules(baseRaceObj, '');
    applyRaceRules(raceObj, subraceIdx);
  } else {
    applyRaceRules(raceObj, subraceIdx);
  }

  return map;
}

function stepToAffinityLabel(step) {
  if (step >= 4) return 'Absorção (Ab)';
  if (step >= 3) return 'Nulificação (Nl)';
  if (step >= 2) return 'Resistência Superior (Rs)';
  if (step >= 1) return 'Resistência (Re)';
  if (step >= 0.5) return 'Meia-Resistência';
  if (step <= -1) return 'Fraqueza';
  return 'Neutro';
}

function getRaceBirthRollCounts(raceObj, subraceIdx, baseRaceObj) {
  const extractCounts = (rObj, srIdx) => {
    if (!rObj) return { resist: 1, weakness: 1 };
    const srObj = (srIdx !== '' && rObj.subraces && rObj.subraces[Number(srIdx)]) ? rObj.subraces[Number(srIdx)] : null;
    const srMd = srObj && srObj.mechanicalData ? srObj.mechanicalData : null;
    const rMd = rObj.mechanicalData || null;

    let resist = null;
    let weakness = null;

    if (srMd && typeof srMd.birthResistCount === 'number' && !Number.isNaN(srMd.birthResistCount)) {
      resist = Math.max(0, Math.floor(srMd.birthResistCount));
    } else if (rMd && typeof rMd.birthResistCount === 'number' && !Number.isNaN(rMd.birthResistCount)) {
      resist = Math.max(0, Math.floor(rMd.birthResistCount));
    }

    if (srMd && typeof srMd.birthWeaknessCount === 'number' && !Number.isNaN(srMd.birthWeaknessCount)) {
      weakness = Math.max(0, Math.floor(srMd.birthWeaknessCount));
    } else if (rMd && typeof rMd.birthWeaknessCount === 'number' && !Number.isNaN(rMd.birthWeaknessCount)) {
      weakness = Math.max(0, Math.floor(rMd.birthWeaknessCount));
    }

    if (resist === null || weakness === null) {
      const text = `${rObj.stats || ''} ${srObj?.desc || ''}`;
      if (/herança dupla|rola duas vezes as resist[êe]ncias e fraquezas/i.test(text)) {
        if (resist === null) resist = 2;
        if (weakness === null) weakness = 2;
      }
      const resM = text.match(/rola(?:r)?\b[^.\n]*?\b(\d+)\s*resist[êe]ncia/i);
      if (resist === null && resM) resist = Math.max(0, parseInt(resM[1], 10));
      const weakM = text.match(/rola(?:r)?\b[^.\n]*?\b(\d+)\s*fraqueza/i);
      if (weakness === null && weakM) weakness = Math.max(0, parseInt(weakM[1], 10));
    }

    return { resist: resist ?? 1, weakness: weakness ?? 1 };
  };

  if (isUndeadRace(raceObj)) {
    const baseCounts = extractCounts(baseRaceObj, '');
    const undeadCounts = extractCounts(raceObj, subraceIdx);
    return {
      resist: Math.max(baseCounts.resist, undeadCounts.resist),
      weakness: Math.max(baseCounts.weakness, undeadCounts.weakness)
    };
  }
  return extractCounts(raceObj, subraceIdx);
}

// ---------------- Atributos secundários (regra do livro, "Atributos Secundários") ----------------
// ESQ = Base da Classe + Bônus da Raça + mod AGI      DEF = Base da Classe + Bônus da Raça + mod VIT
// PP  = Base da Raça + mod MEN + 0,5 por nível de Percepção
// Deslocamento = Base da Raça + 1m a cada 6 de FOR + 1m a cada 5 de AGI
// Valores com ,5 NÃO são arredondados; modificador negativo conta (tira).
// Morto-Vivo: passe a raça original (deslocamento e PP são herdados).
function bwRaceText(...objs) {
  return objs.filter(Boolean).map(o => `${o.stats || ''}\n${o.desc || ''}\n${o.subtitle || ''}`).join('\n');
}

function getRaceBaseSpeedM(raceObj, subraceObj) {
  const read = (o) => {
    if (!o) return null;
    const md = o.mechanicalData?.speed;
    const src = md !== undefined && md !== null && md !== '' ? String(md) : ((bwRaceText(o).match(/Deslocamento(?: Base)?:\s*(\d+(?:[.,]\d+)?)/i) || [])[1] || '');
    const n = Number(String(src).replace(',', '.').replace(/[^\d.]/g, ''));
    return src && Number.isFinite(n) ? n : null;
  };
  const v = read(subraceObj);
  return v !== null ? v : read(raceObj);
}

function getRaceBasePP(raceObj) {
  if (!raceObj) return null;
  if (typeof raceObj.mechanicalData?.basePP === 'number') return raceObj.mechanicalData.basePP;
  const m = bwRaceText(raceObj).match(/Percep[çc][ãa]o Passiva Base:\s*(\d+)/i);
  return m ? Number(m[1]) : null;
}

// "+1 em Esquiva (ESQ)", "+1 DEF" etc. no texto da raça/sub-raça (ou mechanicalData.defBonus/esqBonus)
function getRaceDefEsqBonus(raceObj, subraceObj) {
  const out = { def: 0, esq: 0 };
  [raceObj, subraceObj].filter(Boolean).forEach(o => {
    const md = o.mechanicalData || {};
    if (typeof md.defBonus === 'number' || typeof md.esqBonus === 'number') {
      out.def += Number(md.defBonus) || 0;
      out.esq += Number(md.esqBonus) || 0;
      return;
    }
    const t = bwRaceText(o);
    const esq = t.match(/([+-]\d+)\s*(?:em\s+)?(?:Esquiva|ESQ)\b(?!\s+contra)/i);
    const def = t.match(/([+-]\d+)\s*(?:em\s+)?(?:Defesa|DEF)\b(?!\s+contra)/i);
    if (esq) out.esq += Number(esq[1]);
    if (def) out.def += Number(def[1]);
  });
  return out;
}

// Raça da ficha pelo texto (sem acento/caixa). "Morto-Vivo (Humano)" → raça Morto-Vivo, original Humano.
// effectiveRace = a que vale para deslocamento/PP (a original, no Morto-Vivo).
function findSheetRaces(sheet) {
  const cat = getGrimoireCatalog();
  const norm = BW.core.texto.chave;
  const txt = norm(sheet?.info?.race);
  const empty = { raceObj: null, baseRaceObj: null, subraceObj: null, undead: false, effectiveRace: null };
  if (!txt) return empty;
  const byTitle = (t) => cat.races.find(r => norm(r.title) === t) || null;
  let raceObj = byTitle(txt);
  let baseRaceObj = null;
  const m = txt.match(/^(.+?)\s*\((.+)\)$/);
  if (!raceObj && m) { raceObj = byTitle(m[1]); baseRaceObj = byTitle(m[2]); }
  if (!raceObj) raceObj = cat.races.find(r => norm(r.title) && txt.includes(norm(r.title))) || null;
  if (!raceObj) return empty;
  const undead = isUndeadRace(raceObj);
  const sub = norm(sheet?.info?.subrace);
  const subraceObj = sub ? ((raceObj.subraces || []).find(x => norm(x.name).includes(sub)) || null) : null;
  return { raceObj, baseRaceObj, subraceObj, undead, effectiveRace: undead ? (baseRaceObj || null) : raceObj };
}

// HP extra por nível dado pela raça/sub-raça ("+1 HP por nível" do Esqueleto), lido do livro
// (efeito "❤️ HP por Nível" da raça/sub-raça; Morto-Vivo soma o da raça original)
function getRaceHpPerLevel(raceObj, subraceObj, baseRaceObj) {
  return bwMergeStaticFx([baseRaceObj, raceObj, subraceObj].filter(Boolean).map(bwFxOfRace)).hpPerLevel;
}
function getSheetRaceHpPerLevel(sheet) {
  const r = findSheetRaces(sheet);
  return getRaceHpPerLevel(r.raceObj, r.subraceObj, r.undead ? r.baseRaceObj : null);
}

// Secundários "de base" de uma ficha já pronta (sem equipamento/habilidades), lendo raça e classe do livro
function computeSheetBaseSecondary(sheet, classObj) {
  const r = findSheetRaces(sheet);
  return computeSecondaryStats(sheet, { classObj, raceObj: r.effectiveRace, subraceObj: r.undead ? null : r.subraceObj });
}

function getSheetCompLevel(sheet, name) {
  const n = BW.core.texto.norm(String(name));
  const c = (sheet?.competencies || []).find(x => BW.core.texto.chave(x.name) === n);
  return Number(c?.level) || 0;
}

// Parcelas de DEF, ESQ, PP e Deslocamento "de base" (classe, raça, atributos, Percepção, "DEF base em N"),
// cada uma com a origem: { def: [{ de, v }] | null, esq, pp, speed }. null = falta a classe ou a raça no livro.
function secondaryStatsParts(sheet, { classObj, raceObj, subraceObj } = {}) {
  const a = sheet?.attributes || {};
  const out = { def: null, esq: null, pp: null, speed: null };
  const raceB = getRaceDefEsqBonus(raceObj, subraceObj);
  // Habilidades da ficha que mudam a DEF base (ex.: Identidade de Guerrilha: Defensivo "a DEF base em 1")
  const skillDef = sheetSkillDefBaseParts(sheet);
  const raca = [raceObj?.title, subraceObj?.name || subraceObj?.title].filter(Boolean).join(' / ') || 'Raça';
  if (classObj) {
    const p = getParsedClassBonuses(classObj);
    out.def = [{ de: `Base da classe (${classObj.title})`, v: p.defBase }, { de: raca, v: raceB.def }, ...skillDef, { de: 'VIT', v: calcBitsWorldModifier(a.VIT) }];
    out.esq = [{ de: `Base da classe (${classObj.title})`, v: p.esqBase }, { de: raca, v: raceB.esq }, { de: 'AGI', v: calcBitsWorldModifier(a.AGI) }];
  }
  const bpp = getRaceBasePP(raceObj);
  if (bpp !== null) out.pp = [{ de: `Base da raça (${raca})`, v: bpp }, { de: 'MEN', v: calcBitsWorldModifier(a.MEN) }, { de: 'Percepção (0,5 por nível)', v: 0.5 * getSheetCompLevel(sheet, 'Percepção') }];
  const bsp = getRaceBaseSpeedM(raceObj, subraceObj);
  if (bsp !== null) out.speed = [{ de: `Base da raça (${raca})`, v: bsp }, { de: 'FOR (1m a cada 6)', v: Math.floor((Number(a.FOR) || 0) / 6) }, { de: 'AGI (1m a cada 5)', v: Math.floor((Number(a.AGI) || 0) / 5) }];
  return out;
}

// Habilidades da ficha que mudam a DEF base ("a DEF base em 1"): [{ de, v }]
function sheetSkillDefBaseParts(sheet) {
  return [...(sheet?.classSkills || []), ...(sheet?.raceSkills || [])]
    .map(sk => ({ de: sk.name || 'Habilidade', v: Number((String(sk.desc || '').match(/DEF base em\s*([+-]?\d+)/i) || [])[1]) || 0 }))
    .filter(x => x.v);
}
const sheetSkillDefBase = sheet => sheetSkillDefBaseParts(sheet).reduce((t, x) => t + x.v, 0);

const sumStatParts = parts => (parts ? parts.reduce((t, x) => t + x.v, 0) : null);

function computeSecondaryStats(sheet, opts = {}) {
  const p = secondaryStatsParts(sheet, opts);
  const out = { def: sumStatParts(p.def), esq: sumStatParts(p.esq), pp: sumStatParts(p.pp), speedM: sumStatParts(p.speed), speed: '' };
  if (out.speedM !== null) out.speed = `${String(out.speedM).replace('.', ',')}m`;
  return out;
}

// Bônus fixos escritos num texto: "+2 DEF", "+1 em Esquiva (ESQ)", "+1 DEF/ESQ", "+2 PA Máximo",
// "+0,5 PP", "+1m de Deslocamento". Frases com condição (contra, rodada, ao ativar, enquanto…) e
// deslocamentos especiais (voo, nado, escalada) não contam.
// "DEF base em N" fica de fora: já entra na base (secondaryStatsParts).
const STAT_BONUS_CONDICAO = /contra|em voo|voando|nadando|nado|escalad|rodada|turno|ao ativar|ativa[çc][ãa]o|enquanto|durante|quando|ao usar|alvo|inimig|aliad|por \d+|at[ée] o fim|base em/i;
function parseFixedStatBonuses(text) {
  const out = { def: 0, esq: 0, pp: 0, paMax: 0, speed: 0 };
  String(text || '').split(/[.\n;•]+/).forEach(frase => {
    if (STAT_BONUS_CONDICAO.test(frase)) return;
    const re = /([+\-−])\s*(\d+(?:[.,]5)?)\s*(m\s+(?:de\s+|em\s+)?Deslocamento|(?:em\s+|de\s+)?(?:DEF\s*(?:\/|e)\s*ESQ|Defesa|DEF|Esquiva|ESQ|Percep[çc][ãa]o Passiva|PP|PA M[áa]x(?:imo)?))\b/gi;
    let m;
    while ((m = re.exec(frase))) {
      const v = (m[1] === '+' ? 1 : -1) * Number(m[2].replace(',', '.'));
      const alvo = m[3].toLowerCase();
      if (/desloc/.test(alvo)) out.speed += v;
      else if (/def\s*(\/|e)\s*esq/.test(alvo)) { out.def += v; out.esq += v; }
      else if (/def/.test(alvo)) out.def += v;
      else if (/esq/.test(alvo)) out.esq += v;
      else if (/pa m/.test(alvo)) out.paMax += v;
      else out.pp += v;
    }
  });
  return out;
}

// Botão "Calcular" da ficha: DEF, ESQ, PP, Deslocamento e PA a partir de tudo o que a ficha tem.
//   base (classe principal, raça, atributos, Percepção) • Bônus de 1ª Classe (PA Máx)
//   • itens EQUIPADOS (campos de bônus do item) • bônus fixos escritos nas habilidades e vantagens
// → { def: { total, partes } | null, esq, pp, speed, paMax, paInit, paRegen }
function computeSheetAutoStats(sheet) {
  const norm = BW.core.texto.chave;
  const cls = getGrimoireCatalog().classes.find(c => norm(c.title) === norm(sheet?.info?.mainClass)) || null;
  const r = findSheetRaces(sheet);
  const base = secondaryStatsParts(sheet, { classObj: cls, raceObj: r.effectiveRace, subraceObj: r.undead ? null : r.subraceObj });
  const extra = { def: [], esq: [], pp: [], speed: [], paMax: [] };
  const soma = (de, b) => Object.keys(extra).forEach(k => { if (Number(b?.[k])) extra[k].push({ de, v: Number(b[k]) }); });
  const inv = sheet?.inventoryData || {};
  [...(inv.weightedItems || []), ...(inv.freeItems || []), ...(inv.extraBags || []).flatMap(b => b.items || [])]
    .filter(it => it && it.equipped && it.bonus).forEach(it => soma(`Item: ${it.name || 'sem nome'}`, it.bonus));
  [['raceSkills', 'Habilidade de raça'], ['classSkills', 'Habilidade de classe'], ['sourceSkills', 'Habilidade Fonte'], ['advantages', 'Vantagem']].forEach(([lista, tipo]) =>
    (sheet?.[lista] || []).forEach(sk => soma(`${tipo}: ${sk.name || 'sem nome'}`, parseFixedStatBonuses(sk.desc))));
  const pa = paFormulas(sheet?.attributes || {});
  const fc = getSheetFirstClassBonus(sheet).paMax;
  const linha = partes => (partes ? { total: sumStatParts(partes), partes } : null);
  const out = {
    def: linha(base.def && [...base.def, ...extra.def]),
    esq: linha(base.esq && [...base.esq, ...extra.esq]),
    pp: linha(base.pp && [...base.pp, ...extra.pp]),
    speed: linha(base.speed && [...base.speed, ...extra.speed]),
    paMax: linha([{ de: 'Fórmula (8 + VIT/3 + MEN/5, de 8 a 20)', v: pa.paMax }, ...(fc ? [{ de: 'Bônus de 1ª Classe', v: fc }] : []), ...extra.paMax]),
    paInit: linha([{ de: 'Fórmula ((DES + CON) / 2, mínimo 6)', v: pa.paInit }]),
    paRegen: linha([{ de: 'Fórmula ((AGI + INT) / 3, mínimo 4)', v: pa.paRegen }])
  };
  // Deslocamento é texto na ficha ("7m")
  if (out.speed) out.speed.texto = `${String(out.speed.total).replace('.', ',')}m`;
  return out;
}

// Aplica o calculado nos campos pedidos (os outros ficam como estão). Devolve o que mudou.
const AUTO_STATS_CAMPOS = ['def', 'esq', 'pp', 'speed', 'paMax', 'paInit', 'paRegen'];
function applySheetAutoStats(sheet, campos = AUTO_STATS_CAMPOS) {
  const calc = computeSheetAutoStats(sheet);
  const v = sheet.vitals;
  const mudou = [];
  campos.forEach(k => {
    const c = calc[k];
    if (!c) return;
    const novo = k === 'speed' ? c.texto : c.total;
    if (String(v[k] ?? '') !== String(novo)) { mudou.push({ k, de: v[k], para: novo }); v[k] = novo; }
  });
  return mudou;
}

// "Bônus de 1ª Classe" (só vale para a classe principal), lido do livro:
//   +N permanente em Iniciativa • +N permanente em PA Máximo • +N Ponto de Magia/Técnica adicional
//   N pontos de Controle Elemental distribuíveis em elementos distintos
function getFirstClassBonus(classObj) {
  const out = { init: 0, paMax: 0, spell: 0, tech: 0, ctrlDistinct: 0, text: '' };
  const line = String(classObj?.stats || '').split('\n').find(l => /b[ôo]nus de 1[ªa] classe/i.test(l));
  if (!line) return out;
  out.text = line.replace(/^[•\s]+/, '').trim();
  const num = (re) => { const m = line.match(re); return m ? Number(m[1]) : 0; };
  out.init = num(/\+\s*(\d+)\s+permanente em Iniciativa/i);
  out.paMax = num(/\+\s*(\d+)\s+permanente em PA M[áa]ximo/i);
  out.spell = num(/\+\s*(\d+)\s+Pontos? de Magia adicion/i);
  out.tech = num(/\+\s*(\d+)\s+Pontos? de T[ée]cnica adicion/i);
  out.ctrlDistinct = num(/(\d+)\s+pontos? de Controle Elemental distribu[íi]veis em elementos distintos/i);
  return out;
}

function getSheetFirstClassBonus(sheet) {
  const norm = BW.core.texto.chave;
  const t = norm(sheet?.info?.mainClass);
  if (!t) return getFirstClassBonus(null);
  const cls = getGrimoireCatalog().classes.find(c => norm(c.title) === t) || null;
  return getFirstClassBonus(cls);
}

// Level Up / subclasse: soma só a DIFERENÇA que os atributos novos (e a Percepção) fazem em
// DEF, ESQ, PP e Deslocamento — assim bônus de equipamento digitados na ficha não se perdem.
// defBaseBefore: "DEF base em N" das habilidades antes da mudança (subclasse que dá Defensivo soma +1 na DEF)
function applySecondaryStatsDelta(sheet, attrsBefore, percBefore, defBaseBefore = null) {
  const a0 = attrsBefore || {};
  const a1 = sheet.attributes || {};
  const md = (a, k) => calcBitsWorldModifier(Number(a[k]) || 0);
  const spd = (a) => Math.floor((Number(a.FOR) || 0) / 6) + Math.floor((Number(a.AGI) || 0) / 5);
  const v = sheet.vitals;
  const dDef = md(a1, 'VIT') - md(a0, 'VIT') + (defBaseBefore === null ? 0 : sheetSkillDefBase(sheet) - defBaseBefore);
  const dEsq = md(a1, 'AGI') - md(a0, 'AGI');
  const dPP = md(a1, 'MEN') - md(a0, 'MEN') + 0.5 * (getSheetCompLevel(sheet, 'Percepção') - (Number(percBefore) || 0));
  const dSpd = spd(a1) - spd(a0);
  if (dDef) v.def = (Number(v.def) || 0) + dDef;
  if (dEsq) v.esq = (Number(v.esq) || 0) + dEsq;
  if (dPP) v.pp = (Number(v.pp) || 0) + dPP;
  if (dSpd) {
    const cur = Number(String(v.speed || '').replace(',', '.').replace(/[^\d.]/g, ''));
    if (Number.isFinite(cur) && String(v.speed || '').trim()) v.speed = `${String(cur + dSpd).replace('.', ',')}m`;
  }
  return { def: dDef, esq: dEsq, pp: dPP, speed: dSpd };
}

function getParsedClassBonuses(clsObj) {
  const res = {
    hpBase: 10, mpBase: 10, defBase: 10, esqBase: 10,
    attrs: { FOR: 0, VIT: 0, AGI: 0, DES: 0, INT: 0, MEN: 0, CON: 0, SOR: 0 }
  };
  if (!clsObj) return res;

  if (clsObj.mechanicalData) {
    const md = clsObj.mechanicalData;
    res.hpBase = Number(md.hpBase ?? 10);
    res.mpBase = Number(md.mpBase ?? 10);
    res.defBase = Number(md.defBase ?? 10);
    res.esqBase = Number(md.esqBase ?? 10);
    if (md.attrs) {
      Object.keys(res.attrs).forEach(k => {
        res.attrs[k] = Number(md.attrs[k]) || 0;
      });
    }
    return res;
  }

  const st = clsObj.stats || '';
  const sub = clsObj.subtitle || '';
  const hpM = sub.match(/HP:[^(]*\((\d+)\+VIT\)/i) || st.match(/Inicial:\s*(\d+)\s*\+\s*VIT/i);
  const mpM = sub.match(/MP:[^(]*\((\d+)\+MEN\)/i) || st.match(/(\d+)\s*\+\s*MEN\s*MP/i);
  const defM = sub.match(/DEF:\s*(\d+)/i) || st.match(/Base de DEF:\s*(\d+)/i);
  const esqM = sub.match(/ESQ:\s*(\d+)/i) || st.match(/Base de ESQ:\s*(\d+)/i);
  if (hpM) res.hpBase = Number(hpM[1]);
  if (mpM) res.mpBase = Number(mpM[1]);
  if (defM) res.defBase = Number(defM[1]);
  if (esqM) res.esqBase = Number(esqM[1]);

  const attrLineM = st.match(/Atributos Adicionais:\s*([^\n.]+)/i);
  if (attrLineM) {
    attrLineM[1].split(',').forEach(p => {
      const m = p.match(/([+-]?\d+)\s*(FOR|VIT|AGI|DES|INT|MEN|CON|SOR)/i);
      if (m) res.attrs[m[2].toUpperCase()] = Number(m[1]);
    });
  }
  return res;
}
