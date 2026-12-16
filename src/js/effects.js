// =========================================================================
// EFEITOS & CONDIÇÕES (v5.4)
// Catálogo dos efeitos padrão do livro + os que aparecem em outras regras
// (Euforia, Corrosão, Nuclear...). O texto oficial mora no grimório
// (capítulo Elementos, categorias "Efeitos • ..."): se o Mestre editar lá,
// a ficha usa o texto novo. Itens novos nessas categorias viram efeitos também.
// Na ficha: s.effects = [{ uid, id, rounds|null, intensity|null, note, source, name?, icon? }]
// =========================================================================
const EFFECT_GROUPS = {
  fisico: { label: 'Físicos', cat: 'Efeitos • Físicos', color: '#f59e0b', icon: '🩸' },
  mental: { label: 'Mentais', cat: 'Efeitos • Mentais', color: '#c084fc', icon: '🧠' },
  elemental: { label: 'Elementais & Mágicos', cat: 'Efeitos • Elementais & Mágicos', color: '#38bdf8', icon: '🔮' },
  beneficio: { label: 'Benefícios', cat: 'Efeitos • Benefícios', color: '#34d399', icon: '✨' }
};

// mech: dot (dano por rodada) • hot (cura por rodada) • testMod (usa a intensidade em todo teste 3d6)
//       hitDice (dado extra no acerto) • dmgTakenPct (dano recebido +%) • autoHit • wakeOnHit
//       disadvAttrs (desvantagem automática em testes desses atributos) • noAction • blocksActive
//       confusion (tabela 1d4) • removesOnAdd (ids que somem quando este entra) • hint (lembrete curto)
const BUILTIN_EFFECTS = [
  // ---------- Físicos ----------
  { id: 'sangramento', name: 'Sangramento', icon: '🩸', group: 'fisico',
    text: 'Sangramento é um efeito simples de entender: o personagem está com ferimentos abertos e está tomando dano com o tempo. Magias de cura podem estancar sangramentos e acelerar a cicatrização. Sangramentos internos normalmente ocorrem quando um alvo é incapacitado; algumas vezes os ataques não fizeram muitas feridas exteriores, mas para ter chegado a 0 de HP deve ter acontecido muito dano.',
    mech: { dot: true, hint: 'Toma dano com o tempo • cura estanca' } },
  { id: 'atordoado', name: 'Atordoado', icon: '💫', group: 'fisico',
    text: 'Atordoado é o efeito que deixa um alvo incapaz de raciocinar por causa de uma forte tontura ou perda de equilíbrio devido a algum forte golpe. Apesar de parecido com a Paralisia, o efeito Atordoado afeta muito mais a cabeça do alvo; entretanto ainda é considerado um efeito físico.',
    mech: { hint: 'Tontura forte: afeta o raciocínio' } },
  { id: 'paralisado', name: 'Paralisado', icon: '⚡', group: 'fisico',
    text: 'Paralisado é o efeito que deixa o alvo incapaz de mexer seu corpo; entretanto ele ainda consegue pensar durante a paralisia. Um alvo Molhado possui mais chance de ser paralisado, normalmente 25% mais fácil — por exemplo, se a dificuldade de resistir for 12, aumenta para 16. Possui propriedades do elemento Trovão, então aqueles resistentes a Trovão possuem também mais chance de não serem paralisados.',
    mech: { noAction: true, hint: 'Não mexe o corpo (ainda pensa)' } },
  { id: 'lentidao', name: 'Lentidão', icon: '🐌', group: 'fisico',
    text: 'Lentidão é um efeito físico que faz com que o alvo perca pelo menos metade de seu deslocamento e possua desvantagem em jogadas de esquiva. Normalmente possui uma duração.',
    mech: { hint: 'Deslocamento pela metade • desvantagem em Esquiva' } },
  { id: 'exausto', name: 'Exausto', icon: '🥵', group: 'fisico',
    text: 'Exausto é o efeito relacionado à fadiga: um alvo exausto terá penalização de −1 a −8 em suas jogadas, dependendo da gravidade da exaustão.',
    mech: { testMod: true, intensity: { min: -8, max: -1, def: -1, label: 'Gravidade' }, hint: 'Penalidade em todas as jogadas' } },
  { id: 'nauseado', name: 'Nauseado', icon: '🤢', group: 'fisico',
    text: 'Nauseado é o efeito em que um alvo está passando mal, com tontura e mal-estar. Esse efeito possui diversas penalidades variadas e pode trazer um conjunto de outros efeitos juntos, como Doença, Envenenamento, Fraqueza, Lentidão e até mesmo Angústia. Alvos nauseados possuem desvantagem em testes de Inteligência durante o efeito.',
    mech: { disadvAttrs: ['INT'], hint: 'Desvantagem em testes de INT' } },
  { id: 'aprisionado', name: 'Aprisionado', icon: '⛓️', group: 'fisico',
    text: 'Aprisionado é um efeito bem genérico, já que um alvo pode ser aprisionado de diversas maneiras. Ele pode ser preso apenas nas pernas ou apenas nos braços, pode ser preso por teias, por cordas ou estar sendo imobilizado por alguém. Basicamente é uma imobilização, seja ela parcial ou não.',
    mech: { hint: 'Imobilização parcial ou total' } },
  { id: 'fraqueza', name: 'Fraqueza', icon: '🥀', group: 'fisico',
    text: 'Fraqueza é o efeito que deixa as capacidades físicas de um alvo muito danificadas. Esse efeito causa remoção temporária de atributos ou dá desvantagem em ações físicas, dependendo da skill.',
    mech: { hint: '−atributos ou desvantagem em ações físicas' } },
  { id: 'doente', name: 'Doente', icon: '🤒', group: 'fisico',
    text: 'Doente possui diversos efeitos diferentes e gravidades diferentes dependendo da doença. Em alguns casos mais simples, seus efeitos são equivalentes aos da Fraqueza, e também a doença pode se alastrar para alvos mais próximos. Doenças apenas podem ser removidas por magias de tratamento e remédios.',
    mech: { hint: 'Varia com a doença • pode se alastrar' } },
  { id: 'cego', name: 'Cego', icon: '🙈', group: 'fisico',
    text: 'Cego é o efeito de cegueira, de retirar a visão de um alvo. Existem dois tipos: a Cegueira Comum, que é basicamente fazer com que um alvo não enxergue nada, como todos conhecem; e a Cegueira Mágica, em que, independentemente de o alvo ter habilidades de percepção extra como Visão Mágica ou Visão no Escuro, ele não conseguirá enxergar. Alvos cegos terão que se basear em seus outros sentidos para fazer suas ações, possuindo desvantagem na maioria dos casos.',
    mech: { hint: 'Desvantagem na maioria das ações' } },
  { id: 'surdo', name: 'Surdo', icon: '🙉', group: 'fisico',
    text: 'Surdo é o efeito que remove a capacidade de audição de um alvo. Ele ficará, na verdade, escutando o barulho infinito do silêncio, um barulho inclusive terrível que poderá deixá-lo desnorteado. Enquanto surdo, ele fica impossibilitado de fazer testes de percepção que não sejam com seus olhos e possuirá desvantagens em situações que venham a calhar.',
    mech: { hint: 'Sem Percepção auditiva' } },
  { id: 'incapacitado', name: 'Incapacitado', icon: '💀', group: 'fisico',
    text: 'Incapacitado é o nome que se dá quando um personagem chegou a 0 de HP. Isso significa que ele está em um estado pré-morte e pode ser simbolizado por esse efeito.',
    mech: { hint: '0 HP • Porta da Morte' } },

  // ---------- Mentais ----------
  { id: 'confuso', name: 'Confuso', icon: '😵‍💫', group: 'mental',
    text: 'Confuso é um efeito mental que deixa o alvo desnorteado e confuso: ele fica sem saber o que fazer, não sabe direito o que estava fazendo e irá agir aleatoriamente. Caso a habilidade não especifique nada, use 1d4: 1 — Atacar o alvo mais próximo; 2 — Deslocar-se para trás e finalizar o turno; 3 — Não fazer nada e ficar parado; 4 — Agir normalmente.',
    mech: { confusion: true, hint: 'Role 1d4 no começo do turno' } },
  { id: 'amedrontado', name: 'Amedrontado', icon: '😱', group: 'mental',
    text: 'Amedrontado é um efeito mental causado por uma intimidação ou uma habilidade que dá esse efeito. O alvo receberá desvantagem em suas ações se o alvo que causou o medo estiver por perto, e nunca poderá atacar aquele que causou isto a ele até resistir ao medo.',
    mech: { hint: 'Desvantagem perto da fonte do medo • não pode atacá-la' } },
  { id: 'desesperado', name: 'Desesperado', icon: '😰', group: 'mental',
    text: 'Desesperado é um efeito mental que é superior ao medo; normalmente o medo pode acabar se tornando o desespero. Aqueles desesperados irão querer fugir e não irão fazer nada além disso, apesar de que ainda podem se defender e esquivar. Alvos desesperados são facilmente coagidos, ainda mais que os amedrontados. Esse efeito pode deixar sequelas mentais nos alvos.',
    mech: { hint: 'Só foge (ainda defende e esquiva)' } },
  { id: 'encantado', name: 'Encantado', icon: '💞', group: 'mental',
    text: 'Encantado, também chamado de Enfeitiçado, é um efeito cuja finalidade é ter o controle da mente de alguém ou fazê-lo se voltar contra aliados. É um efeito muito complicado de lidar e difícil de aprender. Normalmente dura até o alvo encantado se livrar ou alguém livrá-lo disso.',
    mech: { hint: 'Mente controlada' } },
  { id: 'enfurecido', name: 'Enfurecido', icon: '😡', group: 'mental',
    text: 'Enfurecido é o efeito quando um alvo se descontrola e entra em um estado de fúria. Existem algumas variações desse efeito, mas normalmente é um destes dois casos: 1 — o alvo ataca apenas inimigos, mas perde acerto em troca de poder; ou 2 — ataca o primeiro alvo que vê pela sua frente. Esse efeito é livrado quando o alvo é controlado por meio de resistência, ou quando ele é incapacitado.',
    mech: { hint: 'Fúria: perde acerto por poder, ou ataca o 1º que vê' } },
  { id: 'adormecido', name: 'Adormecido', icon: '💤', group: 'mental',
    text: 'Adormecido é o efeito que faz o alvo cair em sono profundo. Durante esse efeito todo ataque é garantido no inimigo e causará 50% de dano extra, mas qualquer ataque contra ele irá acordá-lo. Alvos adormecidos podem acordar automaticamente com testes de resistência mentais.',
    mech: { noAction: true, autoHit: true, dmgTakenPct: 50, wakeOnHit: true, hint: 'Ataques garantidos e +50% de dano • acorda ao ser atacado' } },
  { id: 'angustiado', name: 'Angustiado', icon: '😖', group: 'mental',
    text: 'Angustiado é um efeito um pouco inútil por si só: alvos angustiados ficam sujeitos a outros efeitos mais facilmente. Ou seja, a angústia é utilizada para ficar mais fácil causar outros efeitos; se a habilidade não especificar nada, pode considerar 50% de bonificação — por exemplo, se a dificuldade para resistir a um efeito é 14, então se torna 21.',
    mech: { hint: 'Dificuldade para resistir a efeitos ×1,5' } },
  { id: 'estressado', name: 'Estressado', icon: '🤯', group: 'mental',
    text: 'Estressado é um efeito que afeta a interação do personagem com outros. Personagens estressados possuem baixa tolerância, desvantagem em testes sociais que eles propuseram (ou seja, ele está ativamente utilizando a ação social, e não forçaram em cima dele) e acumulam fadiga duas vezes mais rápido. Para remover o estresse, deve-se retirar um tempo para relaxar, descansar e se divertir. É possível que o estresse deixe Sequelas Mentais.',
    mech: { hint: 'Desvantagem em testes sociais que propôs • fadiga 2×' } },

  // ---------- Elementais & Mágicos ----------
  { id: 'molhado', name: 'Molhado', icon: '💧', group: 'elemental',
    text: 'Molhado é o efeito causado por águas. Sozinho ele não faz nada, mas faz reações com outros efeitos, como por exemplo: aumentar a chance de Paralisia e Congelamento, aumentar o dano de magias de Trovão e remover Queimaduras (ou até colocar, se a água estiver quente).',
    mech: { removesOnAdd: ['queimado'], hint: '+chance de Paralisia/Congelamento • +dano de Trovão' } },
  { id: 'queimado', name: 'Queimado', icon: '🔥', group: 'elemental',
    text: 'Queimado é o efeito quando você está literalmente pegando fogo: você toma dano de fogo com o tempo. Ele pode ser removido com o efeito Molhado. Se um alvo tiver Aquecido, fica mais fácil incendiá-lo.',
    mech: { dot: true, hint: 'Dano de Fogo com o tempo • Molhado remove' } },
  { id: 'aquecido', name: 'Aquecido', icon: '🌡️', group: 'elemental',
    text: 'Aquecido é o efeito de que alguém está quente, literalmente. Esse efeito remove Esfriamento, torna mais fácil retirar Congelamento e também Molhado, e deixa mais fácil de dar Queimaduras. Dá resistência a frio.',
    mech: { removesOnAdd: ['esfriado'], hint: 'Resistência a frio • facilita Queimaduras' } },
  { id: 'esfriado', name: 'Esfriado', icon: '🥶', group: 'elemental',
    text: 'Esfriado é o efeito de que alguém está com o corpo mais frio, fazendo com que ataques de água possam congelá-lo. Também o deixa resistente a calor, removendo Aquecido e deixando mais fácil de sair de Queimaduras. Alvos aquecidos podem reagir com magias de Ácido, ocorrendo uma explosão leve.',
    mech: { removesOnAdd: ['aquecido'], hint: 'Água pode congelar • resistência a calor' } },
  { id: 'congelado', name: 'Congelado', icon: '🧊', group: 'elemental',
    text: 'Congelado é simples: é o efeito que imobiliza completamente o corpo, pois ele foi congelado. Um alvo congelado recebe 50% de dano adicional de golpes. Aquecido e Queimadura podem remover o efeito.',
    mech: { noAction: true, dmgTakenPct: 50, hint: 'Imobilizado • +50% de dano recebido' } },
  { id: 'envenenado', name: 'Envenenado', icon: '☠️', group: 'elemental',
    text: 'Envenenado é o efeito causado por magias de veneno ou pelo próprio veneno em alimentos e armamentos. Seu efeito principal é causar dano com o tempo ou diminuir um atributo; ele também pode causar efeitos subsequentes como Fraqueza, Cegueira e Surdez. Venenos costumam sair com o tempo, com o corpo resistindo, mas alguns ficam ali te matando aos poucos até que um antídoto seja consumido.',
    mech: { dot: true, hint: 'Dano com o tempo ou −atributo • antídoto' } },
  { id: 'petrificado', name: 'Petrificado', icon: '🗿', group: 'elemental',
    text: 'Petrificado é simples: um alvo foi afetado por um efeito mágico que o transformou em pedra. É impossível se livrar da petrificação sem ajuda externa. Alvos petrificados podem continuar tomando dano de ataques; se o HP chegar a 0 enquanto petrificado, a estátua de pedra pode começar a ser quebrada e a perda de membros ocorrer.',
    mech: { noAction: true, hint: 'Virou pedra • só sai com ajuda externa' } },
  { id: 'silenciado', name: 'Silenciado', icon: '🔇', group: 'elemental',
    text: 'Silenciado é um efeito mágico que não é mental nem físico. Ele bloqueia a utilização dos efeitos ativos das habilidades, apesar de efeitos passivos ainda estarem em vigor. Normalmente possui uma duração de tempo, mas em alguns casos pode-se tentar se livrar, apenas usando a Sorte, que é o atributo nem mental, nem físico.',
    mech: { blocksActive: true, hint: 'Sem efeitos ativos de habilidades • livra-se com SOR' } },
  { id: 'corroido', name: 'Corroído', icon: '🧪', group: 'elemental',
    text: 'Corrosão do elemento Ácido: dano dobrado contra estruturas, armas e armaduras (desgasta a durabilidade do equipamento).',
    mech: { hint: 'Ácido: dano ×2 em armas, armaduras e estruturas' } },
  { id: 'irradiado', name: 'Irradiado', icon: '☢️', group: 'elemental',
    text: 'Elemento Nuclear: letal, causa mutações e envenenamentos permanentes.',
    mech: { dot: true, hint: 'Mutações e envenenamento permanentes' } },

  // ---------- Benefícios ----------
  { id: 'motivado', name: 'Motivado', icon: '😄', group: 'beneficio',
    text: 'Motivado é um efeito que possui diversas bonificações variáveis dependendo da habilidade utilizada. Ela também pode ser dada por lábia, utilizando os Atributos Sociais, e normalmente possui duração de tempo. Ela também pode remover efeitos mentais.',
    mech: { testMod: true, intensity: { min: 0, max: 8, def: 0, label: 'Bônus nos testes' }, hint: 'Bônus variável • pode remover efeitos mentais' } },
  { id: 'regeneracao', name: 'Regeneração', icon: '💚', group: 'beneficio',
    text: 'Regeneração é um efeito de cura, que pode significar proteção contra efeitos de status e debuffs, curar HP como também MP com o tempo e também fadiga. Tudo dependerá da habilidade.',
    mech: { hot: true, hint: 'Cura HP/MP/fadiga com o tempo' } },
  { id: 'euforico', name: 'Eufórico', icon: '🤩', group: 'beneficio',
    text: 'Euforia: +1d4 no acerto. Concedida, por exemplo, pelo Escudo de Mente (1 rodada).',
    mech: { hitDice: '1d4', hint: '+1d4 no acerto' } },
  { id: 'mente-blindada', name: 'Mente Blindada', icon: '🧠', group: 'beneficio',
    text: 'Imune a magia mental. Concedida, por exemplo, pelo Escudo de Mente (3 rodadas).',
    mech: { hint: 'Imune a magia mental' } },
  { id: 'dor-anulada', name: 'Dor Anulada', icon: '💊', group: 'beneficio',
    text: 'Remover Dor: anula debuffs ou penalidades de lesão por 3 rodadas.',
    mech: { hint: 'Ignora penalidades de lesão' } }
];

const CONFUSION_TABLE = ['Atacar o alvo mais próximo', 'Deslocar-se para trás e finalizar o turno', 'Não fazer nada e ficar parado', 'Agir normalmente'];

function fxUid() {
  return 'fx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function effectGroupFromCategory(cat) {
  const c = normalizeSearchText(cat);
  if (/mental/.test(c)) return 'mental';
  if (/benef/.test(c)) return 'beneficio';
  if (/element|magic/.test(c)) return 'elemental';
  return 'fisico';
}

// Catálogo final = embutido + o que está escrito no grimório (o grimório manda no texto/ícone)
function getEffectsCatalog() {
  const list = BUILTIN_EFFECTS.map(e => ({ ...e, mech: { ...(e.mech || {}) }, builtin: true }));
  const byId = Object.fromEntries(list.map(e => [e.id, e]));
  (appData?.sections || []).forEach(sec => (sec.items || []).forEach(it => {
    if (!/^efeitos?\b/i.test(String(it.category || '').trim()) || it.id === 'efeitos-intro') return;
    const id = String(it.id || '').replace(/^efeito-/, '');
    const text = String(it.stats || '').split('\n').map(l => l.replace(/^•\s*/, '').trim()).filter(l => l && !/^Na ficha:/i.test(l)).join('\n') || it.summary || '';
    if (byId[id]) {
      Object.assign(byId[id], { name: it.title || byId[id].name, icon: it.icon || byId[id].icon, text: text || byId[id].text, itemId: it.id, sectionId: sec.id });
    } else {
      const e = { id: it.id, name: it.title || 'Efeito', icon: it.icon || '✨', group: effectGroupFromCategory(it.category), text, mech: {}, itemId: it.id, sectionId: sec.id };
      list.push(e);
      byId[e.id] = e;
    }
  }));
  return list;
}

function findEffectDef(id, catalog) {
  return (catalog || getEffectsCatalog()).find(e => e.id === id) || null;
}

function ensureSheetEffects(sheet) {
  if (!sheet) return [];
  if (!Array.isArray(sheet.effects)) sheet.effects = [];
  return sheet.effects;
}

// Efeito ativo + definição (efeitos personalizados guardam nome/ícone na própria ficha)
function resolveActiveEffects(sheet) {
  const cat = getEffectsCatalog();
  return ensureSheetEffects(sheet).map(a => {
    const def = findEffectDef(a.id, cat) || { id: a.id, name: a.name || 'Efeito', icon: a.icon || '✨', group: a.group || 'fisico', text: a.note || '', mech: {} };
    return { a, def };
  });
}

function effectLabel(a, def) {
  const parts = [def.name];
  if (a.intensity !== null && a.intensity !== undefined && def.mech?.intensity) parts.push(formatMod(Number(a.intensity) || 0));
  return parts.join(' ');
}

function effectRoundsText(a) {
  return a.rounds === null || a.rounds === undefined || a.rounds === '' ? '∞' : `${a.rounds}r`;
}

// ---------- alterações ----------
function addEffectToSheet(sheet, id, opts = {}) {
  const list = ensureSheetEffects(sheet);
  const cat = getEffectsCatalog();
  const def = findEffectDef(id, cat);
  const msgs = [];
  if (def?.mech?.removesOnAdd) {
    def.mech.removesOnAdd.forEach(rid => {
      const i = list.findIndex(x => x.id === rid);
      if (i >= 0) { msgs.push(`${def.name} removeu ${findEffectDef(rid, cat)?.name || rid}`); list.splice(i, 1); }
    });
  }
  const rounds = opts.rounds === '' || opts.rounds === undefined || opts.rounds === null ? null : Math.max(0, Math.round(Number(opts.rounds) || 0)) || null;
  const existing = list.find(x => x.id === id && id !== 'custom');
  if (existing) {
    // Reaplicar: renova a duração (fica com a maior) e mantém a intensidade mais forte
    if (rounds === null || existing.rounds === null) existing.rounds = null;
    else existing.rounds = Math.max(Number(existing.rounds) || 0, rounds);
    if (opts.intensity !== undefined && opts.intensity !== null) {
      existing.intensity = Math.abs(Number(opts.intensity)) > Math.abs(Number(existing.intensity) || 0) ? Number(opts.intensity) : existing.intensity;
    }
    msgs.push(`${def?.name || id} renovado`);
    return { entry: existing, msgs, renewed: true };
  }
  const entry = {
    uid: fxUid(), id, rounds,
    intensity: opts.intensity !== undefined && opts.intensity !== null ? Number(opts.intensity) : (def?.mech?.intensity ? def.mech.intensity.def : null),
    note: opts.note || '', source: opts.source || ''
  };
  if (!def) { entry.name = opts.name || 'Efeito'; entry.icon = opts.icon || '✨'; entry.group = opts.group || 'fisico'; }
  list.push(entry);
  return { entry, msgs, renewed: false };
}

function removeEffectFromSheet(sheet, uid) {
  const list = ensureSheetEffects(sheet);
  const i = list.findIndex(x => x.uid === uid);
  if (i >= 0) list.splice(i, 1);
}

// Fim do turno / rodada: −1 rodada em cada efeito com duração; os que zeram somem
function tickSheetEffects(sheet) {
  const out = { expired: [], dot: [], hot: [], confused: false };
  const cat = getEffectsCatalog();
  ensureSheetEffects(sheet);
  sheet.effects = sheet.effects.filter(a => {
    const def = findEffectDef(a.id, cat);
    const name = def?.name || a.name || 'Efeito';
    if (def?.mech?.dot) out.dot.push(name);
    if (def?.mech?.hot) out.hot.push(name);
    if (def?.mech?.confusion) out.confused = true;
    if (a.rounds === null || a.rounds === undefined || a.rounds === '') return true;
    a.rounds = (Number(a.rounds) || 0) - 1;
    if (a.rounds <= 0) { out.expired.push(name); return false; }
    return true;
  });
  return out;
}

function tickSummaryText(t) {
  const parts = [];
  if (t.expired.length) parts.push(`acabou: ${t.expired.join(', ')}`);
  if (t.dot.length) parts.push(`role o dano de ${t.dot.join(', ')}`);
  if (t.hot.length) parts.push(`cura de ${t.hot.join(', ')}`);
  return parts.join(' • ');
}

// ---------- efeitos nas rolagens ----------
// kind: 'test' (rolagem livre/atributo/competência) • 'action' (ação montada) • 'init'
function effectRollContext(sheet, kind, info = {}) {
  const ctx = { flat: 0, terms: [], dice: [], forceDisadv: false, warnings: [], autoHit: false };
  resolveActiveEffects(sheet).forEach(({ a, def }) => {
    const m = def.mech || {};
    if (m.testMod && a.intensity) {
      const v = Number(a.intensity) || 0;
      if (v) { ctx.flat += v; ctx.terms.push({ label: def.name, v }); }
    }
    if (m.hitDice && kind === 'action') ctx.dice.push({ label: def.name, formula: m.hitDice });
    if (m.disadvAttrs && info.attrs && info.attrs.some(k => m.disadvAttrs.includes(k))) {
      ctx.forceDisadv = true;
      ctx.warnings.push(`${def.icon} ${def.name}: desvantagem neste teste`);
    }
    if (m.noAction && kind !== 'init') ctx.warnings.push(`${def.icon} ${def.name}: o personagem normalmente não pode agir`);
    if (m.blocksActive && kind === 'action' && info.isSkill) ctx.warnings.push(`${def.icon} ${def.name}: efeitos ativos de habilidades estão bloqueados`);
  });
  return ctx;
}

function rollEffectDice(ctx) {
  let total = 0;
  const parts = [];
  ctx.dice.forEach(d => {
    const r = rollDiceFormula(d.formula);
    total += r.total;
    parts.push({ label: `${d.label} ${d.formula}=${r.total}`, v: r.total });
  });
  return { total, parts };
}

// Dano que o personagem RECEBE (+% de Congelado, Adormecido...)
function effectDamageTakenMult(sheet) {
  let pct = 0;
  const labels = [];
  resolveActiveEffects(sheet).forEach(({ def }) => {
    if (def.mech?.dmgTakenPct) { pct += def.mech.dmgTakenPct; labels.push(`${def.name} +${def.mech.dmgTakenPct}%`); }
  });
  return { mult: 1 + pct / 100, labels };
}

function sheetHasAutoHit(sheet) {
  return resolveActiveEffects(sheet).some(({ def }) => def.mech?.autoHit);
}

// Depois de sofrer um ataque: Adormecido acorda
function wakeEffectsOnHit(sheet) {
  const woke = [];
  const cat = getEffectsCatalog();
  ensureSheetEffects(sheet);
  sheet.effects = sheet.effects.filter(a => {
    const def = findEffectDef(a.id, cat);
    if (def?.mech?.wakeOnHit) { woke.push(def.name); return false; }
    return true;
  });
  return woke;
}

// Resumo público (multiplayer): só ícone, nome e duração
function publicEffectsOf(sheet) {
  return resolveActiveEffects(sheet).map(({ a, def }) => ({
    icon: isImageIcon(def.icon) ? (resolveMediaSrc(def.icon) || '✨') : def.icon,
    name: effectLabel(a, def), rounds: a.rounds ?? null, group: def.group || 'fisico'
  }));
}

// =========================================================================
// UI NA FICHA (compacta: só chips; o texto completo abre ao clicar)
// =========================================================================
let fxAddRounds = '';

function renderEffectChipsHTML(sheet, { editable = true, onClickFn = 'openEffectEditor' } = {}) {
  const act = resolveActiveEffects(sheet);
  if (!act.length) return '<span class="bw-fx-empty">Nenhum efeito ativo</span>';
  return act.map(({ a, def }) => {
    const g = EFFECT_GROUPS[def.group] || EFFECT_GROUPS.fisico;
    const tip = `${def.name}${def.mech?.hint ? ' — ' + def.mech.hint : ''}${a.note ? ' • ' + a.note : ''}${a.source ? ' • fonte: ' + a.source : ''}`;
    return `<button type="button" class="bw-fx-chip" style="--fx:${g.color}" ${editable ? `onclick="${onClickFn}('${escJs(a.uid)}')"` : ''} title="${esc(tip)}">
      <span class="bw-fx-ic">${renderIconHTML(def.icon, '✨', 16)}</span><span>${esc(effectLabel(a, def))}</span><b>${effectRoundsText(a)}</b>
    </button>`;
  }).join('');
}

function effectPickerOptions(sheet) {
  const owned = new Set(ensureSheetEffects(sheet).map(x => x.id));
  return getEffectsCatalog().map(e => ({
    value: e.id, label: e.name, icon: e.icon, group: (EFFECT_GROUPS[e.group] || EFFECT_GROUPS.fisico).label,
    hint: e.mech?.hint || '', owned: owned.has(e.id)
  }));
}

function renderSheetEffectsHTML(s) {
  const n = ensureSheetEffects(s).length;
  return `
    <div class="bw-fx-box" id="sheet-effects-box">
      <div class="bw-fx-head">
        <span>✨ Efeitos &amp; Condições ${n ? `<em>${n}</em>` : ''}</span>
        <span class="flex items-center gap-1 no-print">
          <button type="button" onclick="tickActiveSheetEffects()" title="Passar 1 rodada: diminui a duração de todos os efeitos">⏭️ −1 rodada</button>
          <button type="button" onclick="openEffectsChapter()" title="Ver todos os efeitos no grimório">📖</button>
        </span>
      </div>
      <div class="bw-fx-chips">${renderEffectChipsHTML(s)}</div>
      <div class="bw-fx-add no-print">
        <div class="flex-1 min-w-0">${renderSearchPicker('sheet-effect', effectPickerOptions(s), (id) => addEffectFromPicker(id), { placeholder: '＋ Aplicar efeito', inputCls: 'text-emerald-200' })}</div>
        <input type="number" min="0" value="${esc(fxAddRounds)}" oninput="fxAddRounds = this.value" placeholder="∞" title="Duração em rodadas (vazio = até remover)" class="sheet-input w-14 text-center font-mono text-[11px]" />
        <span class="text-[9px] font-mono text-slate-500">rod.</span>
      </div>
    </div>`;
}

function refreshEffectsUI() {
  const box = document.getElementById('sheet-effects-box');
  if (box && currentView === 'SHEET') box.outerHTML = renderSheetEffectsHTML(playerSheet);
  else if (typeof simAfterChange === 'function') simAfterChange();
}

function addEffectFromPicker(id) {
  const r = addEffectToSheet(playerSheet, id, { rounds: fxAddRounds });
  savePlayerSheet();
  refreshEffectsUI();
  const def = findEffectDef(id);
  showToast(`${def?.icon && !isImageIcon(def.icon) ? def.icon : '✨'} ${def?.name || 'Efeito'} ${r.renewed ? 'renovado' : 'aplicado'}${r.entry.rounds ? ` (${r.entry.rounds} rodadas)` : ''}${r.msgs.filter(m => !/renovado/.test(m)).length ? ' — ' + r.msgs.filter(m => !/renovado/.test(m)).join(', ') : ''}`, 'success');
}

function tickActiveSheetEffects() {
  const t = tickSheetEffects(playerSheet);
  savePlayerSheet();
  refreshEffectsUI();
  showToast(`⏭️ Efeitos: −1 rodada${tickSummaryText(t) ? ' • ' + tickSummaryText(t) : ''}`, 'info');
}

function openEffectsChapter() {
  closeEffectEditor();
  const sec = appData.sections.find(s => (s.items || []).some(it => /^efeitos?\b/i.test(String(it.category || ''))));
  if (!sec) { showToast('Capítulo de efeitos não encontrado.', 'warning'); return; }
  selectSection(sec.id);
  const first = sec.items.find(it => /^efeitos?\b/i.test(String(it.category || '')));
  if (first) selectSubcategory(first.category);
}

// ---------- editor de um efeito ativo (popup pequeno) ----------
let fxEditorUid = '';
let fxEditorSheetGetter = null; // multiplayer: edita efeito de um NPC
let fxEditorSave = null;

function openEffectEditor(uid, getSheet, onSave) {
  fxEditorUid = uid;
  fxEditorSheetGetter = typeof getSheet === 'function' ? getSheet : null;
  fxEditorSave = typeof onSave === 'function' ? onSave : null;
  renderEffectEditor();
}

function fxEditorSheet() {
  return fxEditorSheetGetter ? fxEditorSheetGetter() : playerSheet;
}

function fxEditorCommit(rerenderView = true) {
  if (fxEditorSave) fxEditorSave();
  else savePlayerSheet();
  if (rerenderView) {
    if (fxEditorSave) { /* quem chamou redesenha */ }
    else refreshEffectsUI();
  }
}

function closeEffectEditor() {
  const m = document.getElementById('bw-fx-modal');
  if (m) m.remove();
  fxEditorUid = '';
}

function renderEffectEditor() {
  const sheet = fxEditorSheet();
  const found = resolveActiveEffects(sheet).find(x => x.a.uid === fxEditorUid);
  if (!found) { closeEffectEditor(); return; }
  const { a, def } = found;
  const g = EFFECT_GROUPS[def.group] || EFFECT_GROUPS.fisico;
  let m = document.getElementById('bw-fx-modal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'bw-fx-modal';
    m.setAttribute('data-runtime-ui', '1');
    m.className = 'bw-fx-modal no-print';
    m.addEventListener('mousedown', e => { if (e.target === m) closeEffectEditor(); });
    document.body.appendChild(m);
  }
  const it = def.mech?.intensity;
  m.innerHTML = `
    <div class="bw-fx-card" style="--fx:${g.color}">
      <header>
        <span class="bw-fx-big">${renderIconHTML(def.icon, '✨', 30)}</span>
        <div class="min-w-0 flex-1"><b>${esc(def.name)}</b><small>${esc(g.label)}${def.mech?.hint ? ' • ' + esc(def.mech.hint) : ''}</small></div>
        <button type="button" onclick="closeEffectEditor()" class="bw-fx-x">✕</button>
      </header>
      <p class="bw-fx-text">${esc(def.text || 'Sem descrição.').replace(/\n/g, '<br>')}</p>
      <div class="bw-fx-row">
        <span>⏳ Duração</span>
        <button type="button" onclick="fxEditorRounds(-1)">−</button>
        <b>${a.rounds === null || a.rounds === undefined ? '∞ até remover' : `${a.rounds} rodada(s)`}</b>
        <button type="button" onclick="fxEditorRounds(1)">＋</button>
        <button type="button" onclick="fxEditorRounds(null)" title="Sem duração (até remover)">∞</button>
      </div>
      ${it ? `
        <div class="bw-fx-row">
          <span>📶 ${esc(it.label)}</span>
          <input type="range" min="${it.min}" max="${it.max}" step="1" value="${Number(a.intensity ?? it.def)}" oninput="fxEditorIntensity(this.value)" />
          <b id="fx-int-val">${formatMod(Number(a.intensity ?? it.def))}</b>
        </div>` : ''}
      <div class="bw-fx-row">
        <span>📝</span>
        <input type="text" value="${esc(a.note || '')}" oninput="fxEditorField('note', this.value)" placeholder="Nota (ex.: dif. 14, −2 FOR, 1d4 por rodada...)" class="sheet-input flex-1 text-[11px]" />
      </div>
      <div class="bw-fx-row">
        <span>🎯</span>
        <input type="text" value="${esc(a.source || '')}" oninput="fxEditorField('source', this.value)" placeholder="Fonte (quem/qual habilidade causou)" class="sheet-input flex-1 text-[11px]" />
      </div>
      ${def.mech?.confusion ? `
        <div class="bw-fx-row">
          <button type="button" class="bw-fx-roll" onclick="rollConfusionTable()">🎲 Rolar 1d4 da Confusão</button>
          <span id="fx-confusion-out" class="text-[11px] text-amber-200"></span>
        </div>` : ''}
      <footer>
        ${def.itemId ? `<button type="button" onclick="closeEffectEditor(); openDetailModal('${escJs(def.sectionId)}', '${escJs(def.itemId)}')">📖 Grimório</button>` : '<span></span>'}
        <button type="button" class="is-danger" onclick="fxEditorRemove()">🗑️ Remover efeito</button>
      </footer>
    </div>`;
}

function fxEditorEntry() {
  return ensureSheetEffects(fxEditorSheet()).find(x => x.uid === fxEditorUid);
}

function fxEditorRounds(delta) {
  const a = fxEditorEntry();
  if (!a) return;
  if (delta === null) a.rounds = null;
  else {
    const cur = a.rounds === null || a.rounds === undefined ? 0 : Number(a.rounds) || 0;
    a.rounds = Math.max(1, cur + delta);
  }
  fxEditorCommit();
  renderEffectEditor();
}

function fxEditorIntensity(v) {
  const a = fxEditorEntry();
  if (!a) return;
  a.intensity = Number(v) || 0;
  const out = document.getElementById('fx-int-val');
  if (out) out.textContent = formatMod(a.intensity);
  fxEditorCommit();
}

function fxEditorField(prop, v) {
  const a = fxEditorEntry();
  if (!a) return;
  a[prop] = v;
  fxEditorCommit(false);
}

function fxEditorRemove() {
  const sheet = fxEditorSheet();
  removeEffectFromSheet(sheet, fxEditorUid);
  fxEditorCommit();
  closeEffectEditor();
}

function rollConfusionTable() {
  const r = Math.floor(Math.random() * 4) + 1;
  const out = document.getElementById('fx-confusion-out');
  const txt = `${r} — ${CONFUSION_TABLE[r - 1]}`;
  if (out) out.textContent = txt;
  if (typeof mpAnnounce === 'function') mpAnnounce(`😵‍💫 Confusão (1d4): ${txt}`);
  return r;
}

// =========================================================================
// GRIMÓRIO: capítulo de efeitos dentro de "Elementos Mágicos" (v5.4)
// =========================================================================
function buildEffectGrimoireItems() {
  const items = [{
    id: 'efeitos-intro',
    category: 'Efeitos • Como funcionam',
    title: 'Efeitos & Condições — como usar',
    icon: '🌀',
    badge: `${BUILTIN_EFFECTS.length} efeitos`,
    subtitle: 'Duração em rodadas • reações entre efeitos • efeitos ativos na ficha',
    summary: 'Efeitos são estados que habilidades, elementos e situações colocam nos alvos. Cada um tem sua regra; alguns reagem entre si.',
    image: '',
    lore: '',
    stats: [
      '• Duração: a maioria dura algumas rodadas (a habilidade diz quantas) ou até alguém remover. Ao fim de cada turno do alvo, a duração diminui 1.',
      '• Reações: Molhado remove Queimaduras; Aquecido remove Esfriado; Esfriado remove Aquecido; Molhado facilita Paralisia e Congelamento e aumenta o dano de Trovão.',
      '• Resistir: o alvo testa contra a dificuldade da habilidade. Angustiado deixa essa dificuldade 50% maior.',
      '• Na ficha: o quadro "✨ Efeitos & Condições" (em Status Vitais) aplica, mostra e remove os efeitos. Exausto e Motivado entram sozinhos nas rolagens; Nauseado dá desvantagem em testes de INT; Eufórico soma +1d4 no acerto; Congelado e Adormecido aumentam o dano recebido no Modo Multiplayer.',
      '• O Mestre pode editar o texto e o ícone de qualquer efeito aqui no grimório; criar um item novo numa categoria "Efeitos • ..." cria um efeito novo para as fichas.'
    ].join('\n'),
    skills: []
  }];
  BUILTIN_EFFECTS.forEach(e => {
    const g = EFFECT_GROUPS[e.group] || EFFECT_GROUPS.fisico;
    const auto = [];
    const m = e.mech || {};
    if (m.testMod) auto.push(`${m.intensity?.label || 'Intensidade'} somada em todas as rolagens 3d6`);
    if (m.disadvAttrs) auto.push(`desvantagem automática em testes de ${m.disadvAttrs.join(', ')}`);
    if (m.hitDice) auto.push(`+${m.hitDice} no acerto das ações`);
    if (m.dmgTakenPct) auto.push(`+${m.dmgTakenPct}% de dano recebido`);
    if (m.wakeOnHit) auto.push('some ao receber um ataque');
    if (m.removesOnAdd) auto.push(`ao entrar, remove ${m.removesOnAdd.map(id => BUILTIN_EFFECTS.find(x => x.id === id)?.name || id).join(', ')}`);
    if (m.dot) auto.push('lembrete de dano no fim da rodada');
    if (m.confusion) auto.push('botão para rolar o 1d4 da Confusão');
    items.push({
      id: `efeito-${e.id}`,
      category: g.cat,
      title: e.name,
      icon: e.icon,
      badge: `Efeito ${g.label.replace(/s$/, '').replace('Elementais & Mágico', 'Elemental/Mágico')}`,
      subtitle: m.hint || '',
      summary: m.hint || '',
      image: '',
      lore: '',
      stats: `• ${e.text}${auto.length ? `\n• Na ficha: ${auto.join('; ')}.` : ''}`,
      skills: []
    });
  });
  return items;
}

// Chamado por applyRulesPatches: insere o capítulo de efeitos uma única vez
function patchEffectsIntoBook(data) {
  if (!data || !Array.isArray(data.sections) || data.effectsV54) return false;
  let sec = data.sections.find(s => s.id === 'elementos');
  if (!sec) {
    sec = { id: 'elementos', title: 'Elementos Mágicos', icon: '🔥', subtitle: 'Elementos e Efeitos', restricted: false, items: [] };
    data.sections.push(sec);
  }
  const have = new Set(sec.items.map(i => i.id));
  buildEffectGrimoireItems().forEach(it => { if (!have.has(it.id)) sec.items.push(it); });
  if (sec.subtitle && !/efeito/i.test(sec.subtitle)) sec.subtitle += ' • Efeitos & Condições';
  data.effectsV54 = true;
  return true;
}
