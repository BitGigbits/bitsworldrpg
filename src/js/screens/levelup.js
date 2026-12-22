// =========================================================================
// LEVEL UP (janela #levelup-modal, padrão .modal por BW.ui.janela)
//   BW.telas.levelup.render()   desenha o passo atual de luState
// Passos: Preparação → Subclasse → Benefícios → Rolagens → Pontos & Slots → Confirmar
// As regras (elegibilidade, dados, plano, confirmar, desfazer) ficam em legacy/levelup.js.
// Ações lu.*: marcar, sub, semSub, skill, slot, attr, comp, vantagem, trocarDados,
//   rolar, rolarDois, rolarDivino, largarSub, voltar, avancar, confirmar.
// [data-lu-trava] = botões travados enquanto os dados rolam.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const T = BW.telas.levelup = {};

  const NOMES = { intro: 'Preparação', subclass: 'Subclasse', benefits: 'Benefícios', dice: 'Rolagens', points: 'Pontos & Slots', summary: 'Confirmar' };
  const icone = (ic, fb, tam) => cru(renderIconHTML(ic, fb, tam));
  const dado = (lados, valor, op) => cru(BW.ui.dados.html(lados, valor, op));
  const ap = v => (v ? 'true' : 'false');
  const sinal = n => (n > 0 ? `+${n}` : `${n}`);
  const tomDe = (a, b) => (b > a ? 'bom' : b < a ? 'ruim' : '');
  const marca = (prop, rotulo, redesenha = false) => html`<label class="lu-marca">
    <input type="checkbox" ${luState[prop] ? 'checked' : ''} data-acao-mudar="lu.marcar" data-arg="${prop}|${redesenha ? 1 : 0}">
    <span>${BW.ui.rotulo(rotulo)}</span>
  </label>`;
  const secao = (titulo, conteudo, extra = '') => html`<section class="lu-secao">
    <h4 class="lu-secao__titulo">${titulo}${extra ? html` <small>${extra}</small>` : ''}</h4>
    ${conteudo}
  </section>`;

  // ------------------------------------------------------------------ 1. Preparação
  function passoIntro(s) {
    const exp = Number(s.info.exp) || 0;
    const chega = exp >= EXP_PER_LEVEL;
    const teto = luState.from >= MAX_CHAR_LEVEL;
    const ganhos = computeLevelGains(s, luState.to, null);
    return html`
      <div class="lu-heroi">
        <span class="lu-nivel">${luState.from}</span><span class="lu-seta" aria-hidden="true">➜</span><span class="lu-nivel is-proximo">${teto ? '★' : luState.to}</span>
      </div>
      <p class="lu-quem">${s.info.name || 'Sem nome'} · ${s.info.mainClass || 'sem classe'}</p>
      ${teto ? html`<p class="lu-nota" data-tom="aviso">${BW.ui.icone('grimorio')} Nível ${MAX_CHAR_LEVEL} atingido. A partir daqui o personagem precisa de uma <strong>Ascensão</strong> (combine com o Mestre).</p>` : html`
        <div class="lu-requisito" data-tom="${chega ? 'bom' : 'ruim'}">
          <span>${chega ? '✅' : '❌'} EXP: <strong>${exp} / ${EXP_PER_LEVEL}</strong></span>
          ${chega ? html`<small>Sobra para o próximo nível: ${exp - EXP_PER_LEVEL}</small>` : marca('force', 'Liberado pelo Mestre')}
        </div>
        <div class="lu-requisito" data-tom="${luState.rest ? 'bom' : ''}">
          ${marca('rest', cru(`${BW.ui.icone.svg('descanso')} O personagem fez um <strong>Descanso Longo (7h+)</strong>`), true)}
          <small>exigido para subir de nível</small>
        </div>
        <div class="lu-nota">
          <strong>O que vem neste nível:</strong>
          <ul>
            <li>${BW.ui.icone('dados')} Dado de HP + mod. VIT e Dado de MP + mod. MEN (você vai rolar)</li>
            ${ganhos.length ? ganhos.map(g => html`<li>${BW.ui.icone('alvo')} +${g.amount} ${pointKindLabel(g.kind)} — ${g.source}${g.note ? ` (${g.note})` : ''}</li>`) : html`<li class="lu-apagado">Nenhum ponto de habilidade da classe neste nível</li>`}
            <li>${BW.ui.icone('emblema')} ${luSubAvailable() ? html`<strong class="lu-roxo">Você poderá escolher uma nova subclasse!</strong>` : `Valor de Subclasse ${s.progression.subclassValue} → ${s.progression.subclassValue + 1} (nenhuma subclasse ao alcance ainda)`}</li>
          </ul>
        </div>`}`;
  }

  // ------------------------------------------------------------------ 2. Subclasse
  // Ordem pedida: Especializações, Evolução de Classe, Ensinamentos, Títulos, Bênçãos (o resto depois)
  const ORDEM_CAT = [
    { re: /especializa/i, rotulo: '🌟 Especializações' },
    { re: /evolu/i, rotulo: '⬆️ Evolução de Classe' },
    { re: /ensinamento/i, rotulo: '📖 Ensinamentos' },
    { re: /t[ií]tulo/i, rotulo: '👑 Títulos' },
    { re: /b[êe]n[çc][ãa]o|bencao/i, rotulo: '✨ Bênçãos' }
  ];

  function cartaoSub(s, sc) {
    const eleg = luEligibility(sc);
    const mitica = isMythicClassObj(sc);
    const vazia = String(sc.stats || '').trim().length < 4;
    const tem = (s.progression.classes || []).some(c => normClassTitle(c.title) === normClassTitle(sc.title));
    const escolhida = luState.subId === sc.id && !luState.skipSub;
    return html`<button type="button" class="lu-cartao ${escolhida ? 'is-escolhido' : ''} ${eleg.ok ? '' : 'is-travado'}" data-acao="lu.sub" data-arg="${sc.id}" aria-pressed="${ap(escolhida)}">
      <span class="lu-cartao__nome">${icone(sc.icon, '⚜️', 22)}<strong>${sc.title}</strong>${tem && eleg.ok ? html`<em>(de novo)</em>` : ''}</span>
      <small>${getClassTypeLabel(sc)} · Custa ${getClassScore(sc)} de Valor${mitica ? html` · <b class="lu-roxo">Mítica (−1 no Valor)</b>` : ''}</small>
      ${vazia ? html`<small data-tom="aviso">${BW.ui.icone('alerta')} Regras ainda não escritas no grimório</small>` : html`<small>${(sc.summary || '').slice(0, 110)}</small>`}
      ${eleg.ok ? '' : html`<small data-tom="ruim">${BW.ui.icone('cadeado')} ${eleg.reasons.join(' · ')}</small>`}
      ${eleg.pending.length ? html`<small data-tom="info">${BW.ui.icone('tempo')} ${eleg.pending.join(' · ')}: conferido depois da rolagem</small>` : ''}
    </button>`;
  }

  function passoSub(s, pend) {
    const subs = getGrimoireCatalog().subclasses.filter(sc => !/regra/i.test(sc.category || ''));
    const grupos = ORDEM_CAT.map(g => ({ rotulo: g.rotulo, itens: subs.filter(sc => g.re.test(sc.category || '')) }));
    const outras = subs.filter(sc => !ORDEM_CAT.some(g => g.re.test(sc.category || '')));
    if (outras.length) grupos.push({ rotulo: '📚 Outras', itens: outras });
    let detalhe = '';
    if (pend) {
      const regras = getSubclassRules(pend.obj);
      const eleg = luEligibility(pend.obj);
      const linhaPre = statLines(pend.obj).find(l => /pr[ée]-?requisitos?/i.test(l));
      detalhe = html`<div class="lu-nota">
        ${linhaPre ? html`<p>${BW.ui.icone('lista')} ${linhaPre.replace(/^•\s*/, '')}</p>` : ''}
        ${regras.prereqChecks.length ? html`<ul>${regras.prereqChecks.map(c => c.after
          ? html`<li>${BW.ui.icone('tempo')} ${c.label} — conferido no fim das rolagens (HP agora: ${s.vitals.hpMax})</li>`
          : html`<li>${c.test(s) ? '✅' : '❌'} ${c.label}</li>`)}${regras.manualPrereq ? html`<li>${BW.ui.icone('ok')} ${regras.manualPrereq}</li>` : ''}</ul>` : ''}
        ${eleg.ok ? '' : marca('ignorePrereq', 'Mestre libera mesmo assim')}
      </div>`;
    }
    return html`
      <p class="lu-texto">Seu Valor de Subclasse chega a <strong class="lu-roxo">${s.progression.subclassValue + 1}</strong>: dá para pegar qualquer subclasse que custe até isso (o custo de cada uma está no cartão). Escolher é opcional: se não pegar agora, o Valor continua subindo.</p>
      <div class="lu-cartoes">
        <button type="button" class="lu-cartao ${luState.skipSub ? 'is-escolhido' : ''}" data-acao="lu.semSub" aria-pressed="${ap(!!luState.skipSub)}">
          <span class="lu-cartao__nome">${BW.ui.icone('proximo')} <strong>Seguir sem subclasse agora</strong></span><small>Guarda o Valor para depois</small>
        </button>
      </div>
      ${grupos.filter(g => g.itens.length).map(g => html`<h4 class="lu-grupo">${g.rotulo}</h4><div class="lu-cartoes">${g.itens.map(sc => cartaoSub(s, sc))}</div>`)}
      ${detalhe}`;
  }

  // ------------------------------------------------------------------ 3. Benefícios da subclasse
  function passoBeneficios(s, pend) {
    const modo = getSubclassSkillMode(pend.obj);
    const opcoes = luSkillOptionsFor(playerSheet, pend.obj);
    const attrs = parseSubclassAttrs(pend.obj);
    const gastos = Object.values(luState.freeAttr).reduce((a, b) => a + b, 0);
    const regras = getSubclassRules(pend.obj);
    const slotsBonus = luPendingBonusSlots(pend);
    const comp = getSubclassCompOptions(pend.obj);
    const vantagens = luAdvantageOptions(regras.advantage);
    const proj = luProjectedAttrs();
    const retro = computeRetroVitals(s.attributes, proj, luState.to);
    const paA = paFormulas(s.attributes);
    const paD = paFormulas(proj);
    const tratadas = /crescimento|valor de subclasse|classe m[ií]tica|pr[ée]-?requisito|atributos?\s*(extras|adicionais)|compet[eê]ncias?\s*\(|^•?\s*maestria|^•?\s*vantage|^•?\s*habilidades?\s+fontes?\s*:/i;
    const slotsPontosAuto = regras.slots.length > 0 || regras.points.length > 0;
    const lembretes = statLines(pend.obj).filter(l => {
      if (tratadas.test(l) && !(/maestria/i.test(l) && !regras.masteryExp) && !(/vantage/i.test(l) && !regras.advantage?.category)) return false;
      if (slotsPontosAuto && /^•?\s*(slots|pontos)\b/i.test(l)) return false;
      return !!l.replace(/^•\s*/, '').split(':')[1]?.trim();
    });
    const notaExtra = regras.extraNote ? regras.extraNote(s) : '';
    const delta = (rotulo, a, b, dica = '') => html`<div class="lu-delta" title="${dica}"><span>${rotulo}</span><span>${a} → <strong data-tom="${tomDe(a, b)}">${b}</strong></span></div>`;
    const retroCel = (rotulo, v, dica) => html`<div class="lu-delta" title="${dica}"><span>${rotulo}</span><strong data-tom="${tomDe(0, v)}">${sinal(v)}</strong></div>`;
    const escolhaSlot = luNeedsSlotChoice(pend.obj);
    const rankSlot = regras.slots[0]?.rank || 'D';
    const vantagemEscolhida = vantagens.find(x => x.name === luState.advPicks[0]);

    const habilidades = secao(`✦ Habilidades${modo.mode === 'all' ? ' (recebe todas)' : modo.mode === 'none' ? '' : ` (escolha ${modo.count})`}`, html`
      ${pend.obj.skillChoiceNote ? html`<p class="lu-texto lu-apagado">${pend.obj.skillChoiceNote}</p>` : ''}
      ${opcoes.length ? html`<div class="lu-habilidades">${opcoes.map(o => {
        const marcada = o.auto || luState.skillPicks.includes(o.i);
        const desc = o.sk.desc || '';
        return html`<button type="button" class="lu-habilidade ${marcada ? 'is-escolhido' : ''}" ${o.auto ? 'disabled' : ''} data-acao="lu.skill" data-arg="${o.i}" aria-pressed="${ap(!!marcada)}">
          <span class="lu-habilidade__caixa" aria-hidden="true">${marcada ? '☑' : '☐'}</span>
          <span class="lu-habilidade__textos">
            <span><strong>${o.sk.name}</strong> <em>[${o.sk.rank || 'E'}] ${o.sk.type || ''}</em>
              ${o.upgrade ? html`<em data-tom="aviso"> — já possui: sobe ${regras.upgradeRanks} Rank${regras.upgradeRanks > 1 ? 's' : ''}</em>` : ''}
              ${o.innate ? html`<em data-tom="bom"> — inata${o.owned && regras.innateUpgrade ? ` (já possui: +${regras.innateUpgrade} Rank, máx. ${regras.innateMaxRank})` : ''}</em>` : (o.auto ? html`<em data-tom="bom"> — automática</em>` : '')}</span>
            <small>${desc.slice(0, 220)}${desc.length > 220 ? '…' : ''}</small>
          </span>
        </button>`;
      })}</div>` : html`<p class="lu-texto lu-apagado">Esta subclasse não tem habilidades cadastradas.</p>`}`);

    const slots = escolhaSlot || slotsBonus.length ? secao('📦 Slot bônus', escolhaSlot
      ? html`<div class="lu-pilulas">
          <button type="button" class="lu-pilula ${luState.slotChoice === 'tech' ? 'is-escolhido' : ''}" data-acao="lu.slot" data-arg="tech" aria-pressed="${ap(luState.slotChoice === 'tech')}">${BW.ui.icone('espada')} Técnica Rank ${rankSlot}</button>
          <button type="button" class="lu-pilula ${luState.slotChoice === 'spell' ? 'is-escolhido' : ''}" data-acao="lu.slot" data-arg="spell" aria-pressed="${ap(luState.slotChoice === 'spell')}">${BW.ui.icone('orbe')} Magia Rank ${rankSlot}</button>
        </div>`
      : html`<p class="lu-texto">${slotsBonus.map(b => `+1 slot de ${b.kind === 'tech' ? 'Técnica' : 'Magia'} Rank ${b.rank}`).join(', ')} ${regras.slots.some(sl => sl.kind === 'lineage') ? `(sua linhagem é ${getClassTypeLabel(getLastAcquiredClassObj(s))})` : ''}</p>`) : '';

    const atributos = Object.keys(attrs.fixed).length || attrs.free ? secao('💪 Atributos', html`
      ${Object.keys(attrs.fixed).length ? html`<p class="lu-texto" data-tom="bom">Automático: ${Object.entries(attrs.fixed).map(([k, v]) => `${sinal(v)} ${k}`).join(', ')}</p>` : ''}
      ${attrs.free ? html`
        <p class="lu-texto" data-tom="aviso">Distribua ${attrs.free} ponto(s) livre(s): ${gastos}/${attrs.free}</p>
        <div class="lu-atributos">${BW_ATTR_KEYS.map(k => html`<div class="lu-atributo">
          <span>${k}</span><b>${(Number(s.attributes[k]) || 0) + (attrs.fixed[k] || 0) + luState.freeAttr[k]}</b>
          <span class="lu-atributo__botoes">
            <button type="button" class="btn btn--pequeno btn--icone" data-acao="lu.attr" data-arg="${k}|-1" aria-label="Tirar 1 de ${k}">−</button>
            <button type="button" class="btn btn--pequeno btn--icone" data-acao="lu.attr" data-arg="${k}|1" aria-label="Pôr 1 em ${k}">+</button>
          </span>
        </div>`)}</div>` : ''}
      <div class="lu-deltas">
        ${delta('⚡ PA Máx', paA.paMax, paD.paMax)}
        ${delta('⚡ PA Inicial', paA.paInit, paD.paInit)}
        ${delta('⚡ PA Regen', paA.paRegen, paD.paRegen)}
        ${retroCel('❤️ HP retroativo', retro.hp, `Diferença do mod. de VIT × ${retro.levels} níveis já passados`)}
        ${retroCel('💧 MP retroativo', retro.mp, `Diferença do mod. de MEN × ${retro.levels} níveis já passados`)}
        ${regras.mpBonus ? html`<div class="lu-delta" title="Somado depois das rolagens"><span>${BW.ui.icone('gota')} ${regras.mpBonus.label}</span><strong data-tom="mp">+${roundHalf(regras.mpBonus.calc(proj))}</strong></div>` : ''}
      </div>
      <p class="lu-texto lu-apagado">Mudou o modificador de VIT/MEN? A diferença vale para os ${retro.levels} nível(is) já passados (HP/MP podem ficar com .5).</p>`) : '';

    const competencias = comp.count ? secao(`🎯 Competências (escolha ${comp.count})`, html`
      ${comp.options.some(o => o.bundle) ? html`<p class="lu-texto">Controle Elemental: +1 em ${comp.options.find(o => o.bundle).bundle} elementos diferentes (conta como 1 escolha).</p>` : ''}
      <div class="lu-pilulas">${comp.options.map(o => {
        const atual = o.elementId ? (Number(s.elements[o.elementId]?.control) || 0) : (Number((s.competencies.find(c => wizNorm(c.name) === wizNorm(o.name)) || {}).level) || 0);
        const marcada = luState.compPicks.includes(o.key);
        const cheia = !marcada && atual >= 4 && !o.elementId;
        return html`<button type="button" class="lu-pilula ${marcada ? 'is-escolhido' : ''}" data-acao="lu.comp" data-arg="${o.key}" aria-pressed="${ap(marcada)}" ${cheia ? cru('disabled title="Já está no máximo (4)"') : ''}>${o.name} <small>${marcada ? `${atual} → ${atual + 1}` : `atual ${atual}`}</small></button>`;
      })}</div>`, `${luCompPickStatus(luState.compPicks, comp.options).used}/${comp.count}`) : '';

    const vantagem = regras.advantage && regras.advantage.category ? secao(`🌟 Vantagem extra de ${regras.advantage.category}`, vantagens.length ? html`
      <select class="entrada entrada--mini" data-acao-mudar="lu.vantagem" aria-label="Vantagem extra">
        <option value="">— escolha —</option>
        ${vantagens.map(a => html`<option value="${a.name}" ${luState.advPicks[0] === a.name ? 'selected' : ''}>${a.name}</option>`)}
      </select>
      ${vantagemEscolhida ? html`<p class="lu-texto lu-apagado">${(vantagemEscolhida.desc || '').slice(0, 260)}</p>` : ''}`
      : html`<p class="lu-texto lu-apagado">Nenhuma vantagem de ${regras.advantage.category} disponível no grimório (ou você já tem todas).</p>`) : '';

    const fontesOp = regras.sources ? subclassSourceOptions(s) : [];
    const fontes = regras.sources ? secao(`🔹 Habilidade Fonte (escolha ${regras.sources})`, fontesOp.length ? html`
      ${Array.from({ length: regras.sources }, (_, n) => html`<select class="entrada entrada--mini" data-acao-mudar="lu.fonte" data-arg="${n}" aria-label="Habilidade Fonte ${n + 1}">
        <option value="">— escolha —</option>
        ${fontesOp.map(f => html`<option value="${f.name}" ${luState.srcPicks[n] === f.name ? 'selected' : ''}>${f.name}${f.category ? ` (${f.category})` : ''}</option>`)}
      </select>`)}
      ${luState.srcPicks.filter(Boolean).map(nome => { const f = fontesOp.find(x => x.name === nome); return f && f.desc ? html`<p class="lu-texto lu-apagado"><strong>${f.name}:</strong> ${f.desc.slice(0, 220)}${f.desc.length > 220 ? '…' : ''}</p>` : ''; })}`
      : html`<p class="lu-texto lu-apagado">Você já tem todas as Habilidades Fonte do grimório.</p>`) : '';

    const maestria = regras.masteryExp || notaExtra ? secao('⚒️ Maestria', html`
      ${regras.masteryExp ? html`<p class="lu-texto" data-tom="bom">+${regras.masteryExp} EXP de Maestria vão para os Pontos de Maestria livres (distribua na seção Maestrias).</p>` : ''}
      ${notaExtra ? html`<p class="lu-texto" data-tom="aviso">${notaExtra}</p>` : ''}`) : '';

    const depois = lembretes.length ? secao('📜 Aplicar na ficha depois (com o Mestre)', html`<ul class="lu-lista">${lembretes.map(l => html`<li>${l.replace(/^•\s*/, '')}</li>`)}</ul>`) : '';

    return html`${habilidades}${slots}${atributos}${competencias}${vantagem}${fontes}${maestria}${depois}`;
  }

  // ------------------------------------------------------------------ 4. Rolagens
  function resultado(r, tipo) {
    if (!r) return '';
    return html`<div class="lu-resultado">
      <span>${BW.ui.icone('dados')} ${r.faces.map(f => f.value).join(' + ')} = ${r.sum}</span>
      <span>${r.mod >= 0 ? '+' : '−'} ${Math.abs(r.mod)} (mod. ${r.attrKey})</span>
      <strong data-tom="${tipo}">= +${r.total} ${tipo.toUpperCase()} Máx</strong>
    </div>`;
  }
  const bandejaRolada = (r, tam = 'm') => r.faces.map(f => dado(f.sides, f.value, { tamanho: tam }));
  const bandejaVazia = (partes, d4extra) => [
    ...partes.flatMap(p => Array.from({ length: p.n }, () => dado(p.sides, null, { estado: 'vazio' }))),
    d4extra ? dado(4, null, { estado: 'vazio' }) : ''
  ];

  function passoDados(s, pend) {
    const oferta = luDiceSwitchOffer();
    const base = luBaseDice();
    const atual = luCurrentDice();
    const travado = !!(luState.rolls.hp || luState.rolls.mp);
    const esperando = oferta && luState.diceSwitch === null;
    const attrs = luProjectedAttrs();
    const divinoTem = sheetHasDivineResistance(s);
    const divinoPede = luNeedsDivineRoll();
    const retro = pend ? computeRetroVitals(s.attributes, attrs, luState.to) : { hp: 0, mp: 0 };
    const regras = pend ? getSubclassRules(pend.obj) : null;
    const bonusMp = regras?.mpBonus ? roundHalf(regras.mpBonus.calc(attrs)) : 0;
    const falhas = pend ? luAfterChecksFailing(pend.obj) : [];
    const { hp, mp, divine } = luState.rolls;

    const caixa = (tipo, titulo, rolado, partes, d4extra) => html`<div class="lu-dados" data-tom="${tipo}">
      <h5 class="lu-dados__titulo">${titulo}</h5>
      <div id="lu-tray-${tipo}" class="lu-bandeja">${rolado ? bandejaRolada(rolado) : bandejaVazia(partes, d4extra)}</div>
      <div id="lu-result-${tipo}">${resultado(rolado, tipo)}</div>
      ${rolado ? '' : html`<button type="button" class="btn btn--primario" data-acao="lu.rolar" data-arg="${tipo}" data-lu-trava ${esperando ? 'disabled' : ''}>${BW.ui.icone('dados')} Rolar ${tipo.toUpperCase()}</button>`}
    </div>`;

    let final = '';
    if (hp && mp) {
      const hpDepois = luHpMaxAfter();
      const mpDepois = roundHalf((Number(s.vitals.mpMax) || 0) + mp.total + retro.mp + bonusMp);
      const notaMp = [retro.mp ? `${sinal(retro.mp)} retroativo` : '', bonusMp ? `+${bonusMp} ${regras.mpBonus.label}` : ''].filter(Boolean).join(', ');
      final = html`<p class="lu-final">HP Máx ${s.vitals.hpMax} → ${hpDepois}${retro.hp ? html` <small>(inclui ${sinal(retro.hp)} retroativo)</small>` : ''} · MP Máx ${s.vitals.mpMax} → ${mpDepois}${notaMp ? html` <small>(${notaMp})</small>` : ''}</p>`;
    }

    return html`
      ${secao('🎲 Dados de crescimento', oferta ? html`
        <p class="lu-texto">A subclasse <strong class="lu-roxo">${oferta.title}</strong> tem dados próprios. A escolha fica <strong>permanente</strong> no personagem até a próxima subclasse.</p>
        <div class="lu-pilulas">
          <button type="button" class="lu-pilula ${luState.diceSwitch === false ? 'is-escolhido' : ''}" data-acao="lu.trocarDados" data-arg="0" ${travado ? 'disabled' : ''}>Manter: ${base.title} <small>${diceLabel(base.hp)} HP · ${diceLabel(base.mp)} MP</small></button>
          <button type="button" class="lu-pilula ${luState.diceSwitch === true ? 'is-escolhido' : ''}" data-acao="lu.trocarDados" data-arg="1" ${travado ? 'disabled' : ''}>Trocar: ${oferta.title} <small>${diceLabel(oferta.hp)} HP · ${diceLabel(oferta.mp)} MP</small></button>
        </div>
        ${esperando ? html`<p class="lu-texto" data-tom="aviso">👆 Escolha antes de rolar.</p>` : ''}`
        : html`<p class="lu-texto">${atual.title}: <strong>${diceLabel(atual.hp)} HP · ${diceLabel(atual.mp)} MP</strong> <small class="lu-apagado">(ficam assim até você pegar outra subclasse e escolher trocar)</small></p>`)}
      <div class="lu-dados-grade ${esperando ? 'is-esperando' : ''}">
        ${caixa('hp', `❤️ Vida — ${diceLabel(atual.hp)}${divinoTem ? ' + 1d4 (Divine Resistance)' : ''} + mod. VIT (${formatMod(calcBitsWorldModifier(attrs.VIT))})`, hp, atual.hp, divinoTem)}
        ${caixa('mp', `💧 Mana — ${diceLabel(atual.mp)} + mod. MEN (${formatMod(calcBitsWorldModifier(attrs.MEN))})`, mp, atual.mp, false)}
      </div>
      ${divinoPede ? html`<div class="lu-dados" data-tom="hp">
        <h5 class="lu-dados__titulo">${BW.ui.icone('brilho')} Divine Resistance — +1d4 de HP por nível já passado (${luState.to}d4)</h5>
        <div class="lu-bandeja is-pequena">${divine ? bandejaRolada(divine, 'p') : Array.from({ length: luState.to }, () => dado(4, null, { estado: 'vazio', tamanho: 'p' }))}</div>
        ${divine ? html`<div class="lu-resultado"><strong data-tom="hp">= +${divine.total} HP Máx</strong></div>` : html`<button type="button" class="btn btn--primario" data-acao="lu.rolarDivino" data-lu-trava>${BW.ui.icone('dados')} Rolar ${luState.to}d4</button>`}
      </div>` : ''}
      ${!hp && !mp && !esperando ? html`<p class="lu-centro"><button type="button" class="btn" data-acao="lu.rolarDois" data-lu-trava>${BW.ui.icone('dados')} Rolar os dois</button></p>` : ''}
      ${final}
      ${falhas.length ? html`<div class="lu-nota" data-tom="aviso">
        ${BW.ui.icone('alerta')} <strong>${pend.obj.title}</strong> pede, no momento da aquisição: ${falhas.join('; ')}.
        <div class="lu-pilulas">
          <button type="button" class="btn btn--pequeno" data-acao="lu.largarSub">${BW.ui.icone('proximo')} Seguir sem a subclasse</button>
          ${marca('ignorePrereq', 'Mestre libera mesmo assim', true)}
        </div>
      </div>` : ''}`;
  }

  // ------------------------------------------------------------------ 5. Pontos & Slots
  function passoPontos(s, pend) {
    const ganhos = computeLevelGains(s, luState.to, pend);
    const bonus = luPendingBonusSlots(pend);
    const previstos = computeExpectedSlots({ ...s, attributes: luProjectedAttrs() }, bonus);
    const somas = { tech: 0, spell: 0, free: 0 };
    ganhos.forEach(g => { somas[g.kind] = (somas[g.kind] || 0) + g.amount; });
    const p = s.progression;
    const novoValor = pend ? subclassValueAfter(s, pend.obj) : p.subclassValue + 1;
    const linhaSlot = (rotulo, lista, cheios) => html`<div class="lu-slot"><span>${rotulo}</span><span><strong>${lista.length}</strong> previstos · ${cheios} preenchidos · <strong data-tom="bom">${lista.length - cheios} livres</strong></span></div>`;
    return html`
      ${secao(`🎯 Pontos de Habilidade ganhos no Nível ${luState.to}`, html`
        <div class="lu-ganhos">${ganhos.length ? ganhos.map((g, i) => html`<div class="lu-ganho" style="animation-delay:${i * 0.18}s"><b>+${g.amount}</b><span>${pointKindLabel(g.kind, true)}</span><small>${g.source}${g.note ? ` · ${g.note}` : ''}</small></div>`)
          : html`<p class="lu-texto lu-apagado">Nenhum ponto de habilidade neste nível.</p>`}</div>
        <p class="lu-texto">Total para gastar depois: 🗡️ ${p.points.tech + somas.tech} · 🔮 ${p.points.spell + somas.spell} · ✨ ${p.points.free + somas.free}</p>`)}
      ${secao('📦 Slots depois do Level Up', html`
        <div class="lu-slots">
          ${linhaSlot('🗡️ Técnicas', previstos.tech, countFilledSlots(s.techniques))}
          ${linhaSlot('🔮 Magias', previstos.spell, countFilledSlots(s.spells))}
        </div>
        ${previstos.any.length ? html`<p class="lu-texto lu-apagado">+${previstos.any.length} slot livre (Técnica ou Magia) da classe.</p>` : ''}
        ${bonus.length ? html`<p class="lu-texto lu-roxo">Novo: ${bonus.map(b => `+1 ${b.kind === 'tech' ? 'Técnica' : 'Magia'} Rank ${b.rank}`).join(', ')}</p>` : ''}`)}
      ${secao('⚜️ Valor de Subclasse', html`<p class="lu-texto">${p.subclassValue} → <strong class="lu-roxo">${novoValor}</strong> ${pend ? ` — ${pend.obj.title} custa ${getClassScore(pend.obj)}${isMythicClassObj(pend.obj) ? ' (Mítica: −1 a mais)' : ''}` : ''}</p>`)}`;
  }

  // ------------------------------------------------------------------ 6. Confirmar
  function passoResumo(s, pend) {
    const pl = luBuildPlan();
    const linha = (rotulo, de, para) => html`<tr><th scope="row">${rotulo}</th><td>${de}</td><td>➜ ${para}</td></tr>`;
    const larga = (rotulo, valor) => html`<tr><th scope="row">${rotulo}</th><td colspan="2">${valor}</td></tr>`;
    const detHp = pl.retro.hp || pl.divine || pl.raceHp ? `: dado ${pl.hpRoll}${pl.retro.hp ? `, retroativo ${formatMod(pl.retro.hp)}` : ''}${pl.divine ? `, Divine Resistance +${pl.divine}` : ''}${pl.raceHp ? `, raça +${pl.raceHp}` : ''}` : '';
    const detMp = pl.retro.mp || pl.mpBonus ? `: dado ${pl.mpRoll}${pl.retro.mp ? `, retroativo ${formatMod(pl.retro.mp)}` : ''}${pl.mpBonus ? `, ${pl.mpBonusLabel} +${pl.mpBonus}` : ''}` : '';
    return secao('📋 Resumo do Level Up', html`
      <table class="lu-tabela">
        ${linha('Nível', luState.from, html`<strong>${luState.to}</strong>`)}
        ${linha('EXP', s.info.exp, pl.exp)}
        ${linha('❤️ HP Máx', s.vitals.hpMax, html`<strong data-tom="hp">${pl.hpMax}</strong> (+${pl.hpGain}${detHp})`)}
        ${linha('💧 MP Máx', s.vitals.mpMax, html`<strong data-tom="mp">${pl.mpMax}</strong> (+${pl.mpGain}${detMp})`)}
        ${larga('🎲 Dados', html`${pl.diceAfter}${pend && luState.diceSwitch === true ? html` <em class="lu-roxo">(trocados: ficam até a próxima subclasse)</em>` : ''}`)}
        ${pl.attrChanges.map(c => linha(`💪 ${c.k}`, c.from, c.to))}
        ${pl.paChanges.map(c => linha(`⚡ ${c.label}`, c.from, c.to))}
        ${larga('🎯 Pontos', pl.gains.length ? pl.gains.map(g => `+${g.amount} ${pointKindLabel(g.kind)}`).join(', ') : '—')}
        ${linha('⚜️ Valor Subclasse', s.progression.subclassValue, `${pl.subclassValue}`)}
        ${pend ? larga('⚜️ Subclasse', html`<strong class="lu-roxo">${pend.obj.title}</strong>`) : ''}
        ${pl.skillsAdd.length ? larga('✦ Habilidades', pl.skillsAdd.map(x => x.label).join(', ')) : ''}
        ${pl.bonusSlots.length ? larga('📦 Slots', pl.bonusSlots.map(b => `+1 ${b.kind === 'tech' ? 'Técnica' : 'Magia'} ${b.rank}`).join(', ')) : ''}
        ${pl.comps.length ? larga('🎯 Competências', pl.comps.map(n => `+1 ${n}`).join(', ')) : ''}
        ${pl.advs.length ? larga('🌟 Vantagem', pl.advs.join(', ')) : ''}
        ${pl.srcs.length ? larga('🔹 Fonte', pl.srcs.join(', ')) : ''}
        ${pl.masteryExp ? larga('⚒️ Maestria', `+${pl.masteryExp} EXP (Pontos de Maestria livres)`) : ''}
      </table>
      <p class="lu-texto lu-apagado">Dá para desfazer pelo botão "↩ Desfazer último Level Up" na ficha.</p>`);
  }

  // ------------------------------------------------------------------ janela
  T.render = () => {
    if (!luState) return;
    const s = playerSheet;
    const passos = luSteps();
    if (luState.stepIdx >= passos.length) luState.stepIdx = passos.length - 1;
    const passo = passos[luState.stepIdx];
    const pend = luPendingSub();
    const corpo = passo === 'intro' ? passoIntro(s)
      : passo === 'subclass' ? passoSub(s, pend)
      : passo === 'benefits' ? (pend ? passoBeneficios(s, pend) : '')
      : passo === 'dice' ? passoDados(s, pend)
      : passo === 'points' ? passoPontos(s, pend)
      : passoResumo(s, pend);
    const ultimo = luState.stepIdx === passos.length - 1;
    const rolou = passo === 'dice' && (luState.rolls.hp || luState.rolls.mp);
    BW.ui.janela.abrir('levelup-modal', {
      icone: '⬆️',
      titulo: `Level Up — ${s.info.name || 'Sem nome'}`,
      classe: 'lu',
      aoFechar: () => { if (!luState || !luState.rolling) closeLevelUpModal(); },
      faixa: html`<ol class="lu-passos">${passos.map((p, i) => html`<li class="${i === luState.stepIdx ? 'is-atual' : i < luState.stepIdx ? 'is-feito' : ''}" ${i === luState.stepIdx ? cru('aria-current="step"') : ''}>${i + 1}. ${NOMES[p]}</li>`)}</ol>`,
      corpo,
      rodape: html`
        <button type="button" class="btn" data-acao="lu.voltar" data-lu-trava ${rolou ? cru('disabled title="Os dados já foram rolados"') : ''}>${luState.stepIdx === 0 ? 'Cancelar' : '← Voltar'}</button>
        ${luState.from >= MAX_CHAR_LEVEL ? '' : ultimo
          ? html`<button type="button" class="btn btn--primario" data-acao="lu.confirmar" data-lu-trava>${BW.ui.icone('ok')} Confirmar Level Up</button>`
          : html`<button type="button" class="btn btn--primario" data-acao="lu.avancar" data-lu-trava>Avançar →</button>`}`
    });
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const vivo = fn => (...a) => { if (luState) fn(...a); };
  A('lu.marcar', vivo((arg, el) => {
    const [prop, redesenha] = arg.split('|');
    luState[prop] = el.checked;
    if (redesenha === '1') renderLevelUpModal();
  }));
  A('lu.sub', vivo(id => luPickSub(id)));
  A('lu.semSub', vivo(() => luSkipSub()));
  A('lu.skill', vivo(i => luToggleSkill(Number(i))));
  A('lu.slot', vivo(tipo => { luState.slotChoice = tipo; renderLevelUpModal(); }));
  A('lu.attr', vivo(arg => { const [k, d] = arg.split('|'); luAdjustFreeAttr(k, Number(d)); }));
  A('lu.comp', vivo(chave => luToggleComp(chave)));
  A('lu.vantagem', vivo((_, el) => { luState.advPicks = [el.value]; renderLevelUpModal(); }));
  A('lu.fonte', vivo((n, el) => { luState.srcPicks[Number(n) || 0] = el.value; renderLevelUpModal(); }));
  A('lu.trocarDados', vivo(v => luSetDiceSwitch(v === '1')));
  A('lu.rolar', vivo(tipo => luRoll(tipo)));
  A('lu.rolarDois', vivo(() => luRollBoth()));
  A('lu.rolarDivino', vivo(() => luRollDivine()));
  A('lu.largarSub', vivo(() => luDropSubAfterRoll()));
  A('lu.voltar', vivo(() => { if (luState.stepIdx === 0) closeLevelUpModal(); else luGo(-1); }));
  A('lu.avancar', vivo(() => luGo(1)));
  A('lu.confirmar', vivo(() => confirmLevelUp()));
})();
