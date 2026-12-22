// =========================================================================
// TELA: WIZARD DE CRIAÇÃO (#wizard-modal), 6 passos
//   1 Identidade, Raça e Classe · 2 Atributos e Sociais · 3 Nascença Elemental
//   4 Vantagens e Competências · 5 Maestrias, Fontes e Poderes · 6 Revisão
//
//   BW.telas.wizard.render()   desenha o passo atual (renderWizardStep repassa)
//
// Regras e validação: charbuild.js (as mesmas do Gerador). Estado, rascunho e
// navegação: legacy/wizard.js (wizardData, wizardStep, saveWizardDraft…).
// Campos gravam por caminho no estado: data-arg="allocations.FOR|num",
// "selectedComps.2.idx|num", "birthResists.0"… (ação wiz.valor / wiz.texto).
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const $ = id => document.getElementById(id);
  const W = BW.telas.wizard = {};
  const ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const PASSOS = [
    ['Raça & Classe', 'Identidade, Raça, Classe e Antecedentes'],
    ['Atributos', 'Atributos Primários (+8/+8/+5/+5/+3/+3/+1/+1) & Sociais'],
    ['Elementos', 'Nascença Elemental'],
    ['Perícias & Vant.', 'Vantagens & Competências (2 Amadoras, 3 Iniciantes + Classe)'],
    ['Maestrias & Fontes', 'Maestrias Iniciais, Habilidades Fonte & Poderes de Raça/Classe'],
    ['Revisão', 'Revisão Final & Geração Automática da Ficha']
  ];
  const mestre = () => typeof isGMMode !== 'undefined' && isGMMode;
  const sinal = v => (v > 0 ? `+${v}` : `${v}`);
  const opcao = (valor, rotulo, sel, extra = {}) => html`<option value="${valor}" ${sel ? 'selected' : ''} ${extra.desligada ? 'disabled' : ''}>${rotulo}</option>`;
  const elementoOpcoes = (sel, desligados = []) => BASE_ELEMENTS_LIST.map(el => opcao(el.id, `${el.icon} ${el.name}`, sel === el.id, { desligada: desligados.includes(el.id) && sel !== el.id }));
  // <select> que grava por caminho; resets = campos que voltam a vazio
  const escolha = (caminho, opcoes, { tipo = '', resets = '', classe = '', rotulo = '' } = {}) => html`<select class="entrada ${classe}" data-acao-mudar="wiz.valor" data-arg="${caminho}|${tipo}|${resets}" ${rotulo ? html`aria-label="${rotulo}"` : ''}>${opcoes}</select>`;
  const campo = (rotulo, corpo, classe = '') => html`<label class="campo ${classe}"><span class="campo__rotulo">${rotulo}</span>${corpo}</label>`;
  const texto = (caminho, valor, dica) => html`<input type="text" class="entrada" value="${valor || ''}" placeholder="${dica}" data-acao-digitar="wiz.texto" data-arg="${caminho}">`;
  const bloco = (titulo, corpo, { tom = '', dica = '', acoes = '' } = {}) => html`<section class="janela criacao__bloco" ${tom ? html`data-tom="${tom}"` : ''}>
    <h4 class="janela__titulo">${BW.ui.rotulo(titulo)}${dica ? html` <span class="janela__dica">${dica}</span>` : ''}${acoes ? html`<span class="criacao__acoes">${acoes}</span>` : ''}</h4>
    <div class="janela__corpo criacao__corpo">${corpo}</div>
  </section>`;
  const nota = (t, tom = '') => html`<p class="criacao__nota" ${tom ? html`data-tom="${tom}"` : ''}>${t}</p>`;

  // ------------------------------------------------------------------ avisos do passo
  function avisos(passo) {
    const lista = passo === 6 ? getWizardAllIssues(5) : getWizardStepIssues(passo).map(msg => ({ step: passo, msg }));
    if (!lista.length) return html`<div class="criacao__ok">${BW.ui.icone('ok')} Tudo de acordo com as regras${passo === 6 ? ' — pode finalizar!' : ' neste passo.'}</div>`;
    const gm = mestre();
    return html`<div class="criacao__avisos" role="alert">
      <strong>${BW.ui.icone('alerta')} Ainda fora das regras do sistema:</strong>
      <ul>${lista.map(i => html`<li>${passo === 6 ? html`<em>Passo ${i.step}:</em> ` : ''}${i.msg}</li>`)}</ul>
      <label class="marca ${gm ? '' : 'is-desligada'}" title="${gm ? '' : 'Desbloqueie o Modo Mestre para liberar'}">
        <input type="checkbox" ${wizardData.gmOverride ? 'checked' : ''} ${gm ? '' : 'disabled'} data-acao-mudar="wiz.marca" data-arg="gmOverride">
        ${BW.ui.icone('mestre')} Mestre libera seguir mesmo assim ${gm ? '' : '(requer Modo Mestre)'}
      </label>
    </div>`;
  }

  // ------------------------------------------------------------------ passo 1
  function passo1(catalog, raceObj, baseRaceObj, classObj, raceBonuses) {
    const morto = isUndeadRace(raceObj);
    const herdadas = (baseRaceObj?.skills || []).filter(sk => skillTypeOf(sk).includes('inata'));
    const perdidos = getUndeadLostTraits(wizardData);
    const nPerdidos = perdidos.length + (String(wizardData.undeadLostText || '').trim() ? 1 : 0);
    const atrRaca = ATRIBUTOS.filter(k => raceBonuses[k] !== 0).map(k => `${k} ${sinal(raceBonuses[k])}`).join(', ') || 'Nenhum atributo extra';
    return html`
      ${wizardDraftOffer ? html`<div class="criacao__rascunho">
        <span>${BW.ui.icone('nota')} Há um rascunho salvo${wizardDraftOffer.data.name ? html` de <strong>${wizardDraftOffer.data.name}</strong>` : ''} (parou no passo ${Number(wizardDraftOffer.step) || 1}).</span>
        <span class="criacao__acoes">
          <button type="button" class="btn btn--pequeno btn--primario" data-acao="wiz.rascunhoSim">Continuar rascunho</button>
          <button type="button" class="btn btn--pequeno" data-acao="wiz.rascunhoNao">Descartar</button>
        </span>
      </div>` : ''}
      <div class="criacao__grade criacao__grade--identidade">
        ${campo('Nome do personagem *', texto('name', wizardData.name, 'Ex: Arthur Pendragon'), 'criacao__largo')}
        ${campo('Jogador', texto('player', wizardData.player, 'Seu nome'), 'criacao__largo')}
        ${campo('Sexo', texto('sex', wizardData.sex, 'Ex: Masculino'))}
        ${campo('Idade', texto('age', wizardData.age, 'Ex: 21 anos'))}
        ${campo('Altura', texto('height', wizardData.height, 'Ex: 1,75m'))}
      </div>
      <div class="criacao__grade criacao__grade--2">
        ${bloco('🧬 1. Raça', html`
          ${escolha('raceId', catalog.races.map(r => opcao(r.id, `${iconText(r.icon, '🧬')} ${r.title} (${r.category || 'Raça'})`, r.id === wizardData.raceId)), { resets: 'subraceIdx,selectedRaceChoiceSkillIdx', rotulo: 'Raça' })}
          ${morto ? html`<div class="criacao__caixa" data-tom="perigo">
            ${campo('💀 Raça original (base do Morto-Vivo) *', escolha('baseRaceId', catalog.races.filter(r => !isUndeadRace(r)).map(r => opcao(r.id, `${iconText(r.icon, '🧬')} ${r.title}`, r.id === wizardData.baseRaceId)), { resets: 'selectedRaceChoiceSkillIdx,undeadLostTraits' }))}
            ${nota('Herda os atributos base, afinidades e traços da raça original, somados aos modificadores da sub-raça de Morto-Vivo.')}
            <div class="criacao__pilha">
              <span class="campo__rotulo">🦴 Traços perdidos (até 3, a critério do Mestre)</span>
              ${nota('Ao virar Morto-Vivo, perde até 3 traços da raça original: habilidades, aparência ou características simples. Não é obrigatório nem travado.')}
              ${herdadas.map((sk, i) => html`<label class="marca"><input type="checkbox" ${perdidos.includes(sk.name) ? 'checked' : ''} data-acao-mudar="wiz.mortoTraco" data-arg="${i}"> ${sk.name}</label>`)}
              <input type="text" class="entrada" value="${wizardData.undeadLostText || ''}" placeholder="Outros traços perdidos (ex.: pele, olhos, voz...)" data-acao-mudar="wiz.valor" data-arg="undeadLostText||" aria-label="Outros traços perdidos">
              ${nPerdidos > 3 ? nota(`⚠ ${nPerdidos} traços marcados — o normal é até 3 (o Mestre decide).`, 'aviso') : ''}
            </div>
          </div>` : ''}
          ${raceObj && (raceObj.subraces || []).length ? campo('Sub-raça / variante', escolha('subraceIdx', html`
            ${opcao('', isSubraceOptional(raceObj) ? `Nenhuma (${raceObj.title} comum)` : '-- Escolha uma Sub-Raça --', String(wizardData.subraceIdx) === '')}
            ${raceObj.subraces.map((sr, idx) => opcao(idx, sr.name, String(wizardData.subraceIdx) === String(idx)))}`, { resets: 'selectedRaceChoiceSkillIdx' })) : ''}
          ${raceObj ? html`<div class="criacao__resumo">
            <p class="criacao__sub">${raceObj.subtitle}</p>
            <p>${raceObj.summary}</p>
            <p class="criacao__auto">Bônus raciais ativos: HP ${sinal(raceBonuses.HP)} • MP ${sinal(raceBonuses.MP)} • ${atrRaca}</p>
          </div>` : ''}`, { tom: 'roxo' })}
        ${bloco('⚔️ 2. Classe inicial (Nível 1)', html`
          ${escolha('classId', catalog.classes.map(c => opcao(c.id, `${iconText(c.icon, '⚔️')} ${c.title} (${c.category || 'Classe'})`, c.id === wizardData.classId)), { resets: 'selectedClassChoiceSkillIdx', rotulo: 'Classe' })}
          ${classObj ? html`<div class="criacao__resumo"><p class="criacao__sub">${classObj.subtitle}</p><p>${classObj.summary}</p></div>` : ''}`)}
      </div>
      <div class="criacao__grade criacao__grade--3">
        ${campo('Trabalho / ofício anterior', texto('work', wizardData.work, 'Ex: Aprendiz de Ferreiro'))}
        ${campo('Vínculo principal', texto('bond', wizardData.bond, 'Laço com aliado, mentor ou local'))}
        ${campo('Objetivo de aventura', texto('goals', wizardData.goals, "O que busca em Bit's World?"))}
      </div>`;
  }

  // ------------------------------------------------------------------ passo 2
  function sociais(catalog) {
    const races = resolveCreationRaces(catalog, wizardData);
    const sp = getRacialSocialPoints(races, getCreationChoiceSkill(wizardData, races, 'race'));
    const dados = wizardData.socialDice;
    const altos = wizardData.socialHigh || [];
    const gm = mestre();
    const final = computeCreationSocial(wizardData, races);
    const rolar = !dados || gm
      ? html`<button type="button" class="btn btn--pequeno btn--primario" data-acao="wiz.sociaisRolar">${BW.ui.icone('dados')} ${dados ? 'Rolar de novo (Mestre)' : 'Rolar 5d4'}</button>`
      : html`<span class="janela__dica">${wizardData.socialRerolled ? 'Rerrolagem usada' : 'Pode rerrolar 1 dado (🔁)'}</span>`;
    return bloco('🎭 Atributos sociais', html`
      ${dados ? html`<div class="criacao__grade criacao__grade--5">
        ${CHAR_SOCIAL_KEYS.map(k => {
          const alto = altos.includes(k);
          return html`<div class="criacao__social ${alto ? 'is-alto' : ''}">
            <span class="criacao__social-nome">${CHAR_SOCIAL_LABELS[k]}</span>
            <span class="criacao__social-dado">d4 = <strong>${dados[k]}</strong> ${alto ? '+1' : '−2'}
              ${!wizardData.socialRerolled ? html`<button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="wiz.socialRerrolar" data-arg="${k}" title="Rerrolar este dado (1x)" aria-label="Rerrolar ${CHAR_SOCIAL_LABELS[k]}">${BW.ui.icone('restaurar')}</button>` : ''}</span>
            <label class="marca"><input type="checkbox" ${alto ? 'checked' : ''} data-acao-mudar="wiz.socialAlto" data-arg="${k}"> 1d4+1</label>
            <span class="criacao__social-final" data-sinal="${final[k] >= 0 ? 'pos' : 'neg'}">${formatMod(final[k])}</span>
          </div>`;
        })}
      </div>
      ${nota(`Marcados com +1: ${altos.length}/3`, altos.length === 3 ? 'ok' : 'aviso')}`
      : nota('Clique em "Rolar 5d4". Depois você escolhe quais 3 ficam com 1d4+1 e pode rerrolar 1 dado.')}
      ${sp.count ? html`<div class="criacao__caixa" data-tom="ouro">
        <p class="criacao__auto">${BW.ui.icone('brilho')} ${sp.count} ponto(s) social(is) da raça${sp.blocked.length ? ` (${sp.blocked.map(k => `${CHAR_SOCIAL_LABELS[k]} fica fixa em ${formatMod(sp.fixed[k])}`).join(', ')})` : ''}: escolha onde vai cada um (pode repetir)</p>
        <div class="criacao__linha">${Array.from({ length: sp.count }, (_, i) => html`<select class="entrada criacao__curto" data-acao-mudar="wiz.socialBonus" data-arg="${i}" aria-label="Ponto social ${i + 1}">
          ${opcao('', '-- +1 em --', !(wizardData.socialBonusPicks || [])[i])}
          ${CHAR_SOCIAL_KEYS.filter(k => !sp.blocked.includes(k)).map(k => opcao(k, CHAR_SOCIAL_LABELS[k], (wizardData.socialBonusPicks || [])[i] === k))}
        </select>`)}</div>
      </div>` : ''}`, { tom: 'roxo', dica: 'role 5d4 e marque os 3 que ficam com +1 (os outros 2 ficam com −2) • máx. inicial +6', acoes: rolar });
  }

  function passo2(catalog, raceBonuses, classBonuses) {
    const aloc = Object.values(wizardData.allocations).map(Number);
    const conta = n => aloc.filter(v => v === n).length;
    const valido = conta(8) === 2 && conta(5) === 2 && conta(3) === 2 && conta(1) === 2;
    const balanco = hasUndeadAttrSwing(resolveCreationRaces(catalog, wizardData));
    const sw = balanco ? getUndeadAttrSwing(wizardData) : null;
    return html`
      <div class="criacao__regra">
        <div><strong>Regra oficial de atributos (Base 5):</strong> distribua exatamente <strong>dois +8</strong>, <strong>dois +5</strong>, <strong>dois +3</strong> e <strong>dois +1</strong>. Máximo = Base + 15.</div>
        <span class="chip ${valido ? 'chip--bonus' : 'chip--ouro'}">+8: ${conta(8)}/2 • +5: ${conta(5)}/2 • +3: ${conta(3)}/2 • +1: ${conta(1)}/2</span>
      </div>
      <div class="criacao__grade criacao__grade--4">
        ${ATRIBUTOS.map(k => {
          const rB = raceBonuses[k] || 0;
          const cB = classBonuses.attrs[k] || 0;
          const a = Number(wizardData.allocations[k]) || 1;
          const swD = sw ? (k === sw.up ? 2 : k === sw.down ? -2 : 0) : 0;
          const final = Math.min(5 + rB + cB + a, 5 + rB + 15) + swD;
          const mod = calcBitsWorldModifier(final);
          return html`<div class="criacao__atributo">
            <span class="rotulo">${k}</span>
            <span class="criacao__origem">Base 5${rB ? ` | Raça ${sinal(rB)}` : ''}${cB ? ` | Classe +${cB}` : ''}${swD ? ` | 🎲 ${sinal(swD)}` : ''}</span>
            ${escolha(`allocations.${k}`, [8, 5, 3, 1].map(o => opcao(o, `Alocar +${o}`, a === o)), { tipo: 'num', rotulo: `Alocação de ${k}` })}
            <span class="criacao__total">Total <strong>${final}</strong> <span data-sinal="${mod >= 0 ? 'pos' : 'neg'}">${formatMod(mod)}</span></span>
          </div>`;
        })}
      </div>
      ${balanco ? html`<div class="criacao__regra" data-tom="perigo">
        <div><strong>${BW.ui.icone('caveira')} Morto-Vivo: +2 em 1 atributo aleatório e −2 em outro.</strong>
          ${sw ? html` Resultado: <strong>+2 ${sw.up}</strong> e <strong>−2 ${sw.down}</strong>.` : ' Role para descobrir quais atributos mudam.'}</div>
        ${!sw || mestre() ? html`<button type="button" class="btn btn--pequeno" data-acao="wiz.mortoRolar">${BW.ui.icone('dados')} ${sw ? 'Rolar de novo (Mestre)' : 'Rolar ±2'}</button>` : ''}
      </div>` : ''}
      ${sociais(catalog)}`;
  }

  // ------------------------------------------------------------------ passo 3
  function passo3(raceObj, baseRaceObj, cont) {
    const fixas = getRaceAutomaticAffinities(raceObj, wizardData.subraceIdx, baseRaceObj);
    const els = fixas.fisico ? [...BASE_ELEMENTS_LIST, { id: 'fisico', name: 'Físico', icon: '🗡️', physical: true }] : BASE_ELEMENTS_LIST;
    const ativo = m => el => m[el.id] && (m[el.id].step !== 0 || m[el.id].control !== 0);
    const textoFixas = els.filter(ativo(fixas)).map(el => `${el.icon} ${el.name}: ${stepToAffinityLabel(fixas[el.id].step)}${fixas[el.id].control ? ` (${sinal(fixas[el.id].control)} Ctrl)` : ''}`);
    const previa = getRaceAutomaticAffinities(raceObj, wizardData.subraceIdx, baseRaceObj);
    applyBirthAffinities(previa, wizardData.birthResists, wizardData.birthWeaknesses);
    const total = cont.resist + cont.weakness;
    const lista = (chave, n, tom, rotulo) => n === 0
      ? nota(`Esta raça não rola ${rotulo.toLowerCase()} de nascença.`)
      : wizardData[chave].map((id, i) => campo(n > 1 ? `${rotulo} de nascença #${i + 1}` : `${rotulo} de nascença`, escolha(`${chave}.${i}`, elementoOpcoes(id))));
    return bloco(`🔥 Resistências & fraquezas de nascença (${total}d10)`, html`
      <p>Para a raça <strong>${raceObj?.title || 'selecionada'}</strong>: role <strong class="criacao__bom">${cont.resist} Resistência(s) (+1 Controle)</strong> e <strong class="criacao__mau">${cont.weakness} Fraqueza(s) (−1 Controle)</strong> na tabela dos 10 elementos básicos.</p>
      <p class="criacao__auto">${BW.ui.icone('raca')} Afinidades fixas da raça: ${textoFixas.length ? textoFixas.join(' • ') : 'nenhuma'}</p>
      <div class="criacao__grade criacao__grade--2">
        <div class="criacao__caixa" data-tom="bom"><span class="campo__rotulo">${BW.ui.icone('ficha')} Resistências (+1 Controle cada) — ${cont.resist}x</span>${lista('birthResists', cont.resist, 'bom', 'Resistência')}</div>
        <div class="criacao__caixa" data-tom="perigo"><span class="campo__rotulo">${BW.ui.icone('alerta')} Fraquezas (−1 Controle cada) — ${cont.weakness}x</span>${lista('birthWeaknesses', cont.weakness, 'perigo', 'Fraqueza')}</div>
      </div>
      <div class="criacao__pilha">
        <span class="campo__rotulo">${BW.ui.icone('brilho')} Resultado na ficha (raça + nascença)</span>
        <div class="criacao__linha">${els.filter(ativo(previa)).map(el => {
          const info = previa[el.id];
          return html`<span class="chip ${info.step < 0 ? 'chip--perigo' : info.step >= 3 ? 'chip--mitica' : 'chip--bonus'}">${el.physical ? el.icon : cru(renderElementIconHTML(el, 13))} ${el.name}: ${stepToAffinityLabel(info.step)}${info.control ? ` (${sinal(info.control)})` : ''}</span>`;
        })}${els.some(ativo(previa)) ? '' : nota('Todos os elementos em Neutro (anularam-se entre si).')}</div>
      </div>
      ${nota('Resistência e Fraqueza no mesmo elemento se anulam; resistências repetidas acumulam até Resistência Superior (Rs) / Nulificação / Absorção.', 'ouro')}`,
    { tom: 'azul', acoes: total > 0 ? html`<button type="button" class="btn btn--pequeno btn--primario" data-acao="wiz.nascencaRolar">${BW.ui.icone('dados')} Rolar ${total}d10</button>` : '' });
  }

  // ------------------------------------------------------------------ passo 4
  function passo4(catalog, raceObj, classObj, regras) {
    const races = resolveCreationRaces(catalog, wizardData);
    fitRaceCreationArrays(wizardData, races, catalog);
    const rc = getRaceCompetencyRules(races, catalog);
    const nAmad = wizardData.selectedComps.filter(sc => sc.level === 2).length;
    const nIni = wizardData.selectedComps.length - nAmad;
    const vantagem = (caminho, atual, cats) => html`
      ${escolha(caminho, html`${opcao(-1, '-- Escolha --', atual < 0)}${catalog.advantages.map((v, i) => (advantageFitsCats(v, cats) ? opcao(i, `[${v.category}] ${v.name}`, atual === i) : ''))}`, { tipo: 'num' })}
      ${catalog.advantages[atual] ? html`<p class="criacao__resumo">${catalog.advantages[atual].desc}</p>` : ''}`;
    const fcb = getFirstClassBonus(classObj);
    if (fcb.text && !Array.isArray(wizardData.firstClassCtrl)) wizardData.firstClassCtrl = [];
    return html`
      ${bloco('🌟 Vantagem inicial', html`
        ${vantagem('selectedAdvantageIdx', wizardData.selectedAdvantageIdx, null)}
        ${regras.advantageSlots.map((slot, i) => campo(`⚔️ ${slot.label} — ${slot.cats ? `apenas ${slot.cats.join(' ou ')}` : 'livre'} (${classObj?.title || ''})`, vantagem(`classAdvantages.${i}`, wizardData.classAdvantages[i], slot.cats)))}`,
      { tom: 'roxo', dica: '1 vantagem do Grimório' })}
      ${bloco(`🎯 Competências da criação (${nAmad} Amadoras +2 e ${nIni} Iniciantes +1${rc.extraBeginner ? `, ${rc.extraBeginner} extra da raça` : ''})`, html`
        ${nota('Todas diferentes. Bônus de raça e classe somam por cima (máximo +4).')}
        <div class="criacao__grade criacao__grade--2">${wizardData.selectedComps.map((sc, i) => campo(`${i + 1}ª — ${sc.level === 2 ? 'Amadora (+2)' : 'Iniciante (+1)'}`,
          escolha(`selectedComps.${i}.idx`, html`${opcao(-1, '-- Escolha --', sc.idx < 0)}${catalog.competencies.map((c, ci) => opcao(ci, `${c.name} (${c.attr})`, sc.idx === ci))}`, { tipo: 'num' })))}</div>`, { tom: 'azul' })}
      ${rc.fixed.length || rc.choices.length ? bloco(`🧬 Competências da raça (${races.effectiveRace?.title || raceObj?.title || ''})`, html`
        ${rc.fixed.length ? html`<p class="criacao__auto">✓ Automático: ${rc.fixed.map(f => `${f.name} ${formatMod(f.level)}`).join(', ')}</p>` : ''}
        ${rc.choices.length ? html`<div class="criacao__grade criacao__grade--2">${rc.choices.map((ch, i) => campo(`${formatMod(ch.level)} ${ch.label}`,
          escolha(`raceCompPicks.${i}`, html`${opcao('', '-- Escolha --', !wizardData.raceCompPicks[i])}${ch.options.map(o => opcao(o.key, o.name, wizardData.raceCompPicks[i] === o.key))}`)))}</div>` : ''}`, { tom: 'roxo' }) : ''}
      ${regras.compCount ? bloco(`⚔️ Competências da classe ${classObj?.title || ''} (escolha ${regras.compCount} para +1 nível)`, html`
        <div class="criacao__grade criacao__grade--2">${wizardData.classCompPicks.map((pick, i) => escolha(`classCompPicks.${i}`, html`
          ${opcao('', `-- Competência da classe #${i + 1} --`, !pick)}
          ${regras.compOptions.map(op => {
            const outras = wizardData.classCompPicks.filter((_, j) => j !== i);
            const usadas = outras.filter(p => p === op.key).length;
            const doGrupo = op.group ? outras.filter(p => regras.compOptions.find(o => o.key === p)?.group === op.group).length : 0;
            const cheia = usadas >= op.max || (op.group && doGrupo >= (op.groupMax || op.max));
            return opcao(op.key, `${op.name}${op.max > 1 ? ` (até ${op.max}x)` : ''}${cheia && pick !== op.key ? ' — já escolhida' : ''}`, pick === op.key, { desligada: cheia && pick !== op.key });
          })}`, { rotulo: `Competência da classe ${i + 1}` }))}</div>
        ${nota('Controle Elemental escolhido aqui soma no controle daquele elemento (tabela de Elementos), junto com raça e nascença. Máximo +4.')}`, { tom: 'ouro' }) : ''}
      ${fcb.text ? bloco(`🏅 ${fcb.text}`, fcb.ctrlDistinct
        ? html`<div class="criacao__grade criacao__grade--3">${Array.from({ length: fcb.ctrlDistinct }, (_, i) => escolha(`firstClassCtrl.${i}`, html`
            ${opcao('', '-- +1 Controle em --', !wizardData.firstClassCtrl[i])}
            ${BASE_ELEMENTS_LIST.map(el => opcao(el.id, `${el.icon} ${el.name}`, wizardData.firstClassCtrl[i] === el.id, { desligada: wizardData.firstClassCtrl.some((x, j) => j !== i && x === el.id) }))}`, { rotulo: `Controle ${i + 1}` }))}</div>`
        : nota('Aplicado automaticamente na ficha.'), { tom: 'verde' }) : ''}`;
  }

  // ------------------------------------------------------------------ passo 5
  function extrasDaClasse(catalog, classObj) {
    const races = resolveCreationRaces(catalog, wizardData);
    const fx = getClassChoiceEffect(wizardData, races, classObj);
    if (!fx.skill) return '';
    const x = wizardData.classChoiceExtra && typeof wizardData.classChoiceExtra === 'object' ? wizardData.classChoiceExtra : {};
    const partes = [];
    if (fx.ctrl) partes.push(campo(`+${fx.ctrl.n} Controle Elemental${fx.ctrl.maxEls > 1 ? ` (até ${fx.ctrl.maxEls} elementos)` : ''}`, html`<div class="criacao__linha">${Array.from({ length: fx.ctrl.n }, (_, i) => html`<select class="entrada criacao__curto" data-acao-mudar="wiz.classeExtra" data-arg="ctrl|${i}" aria-label="Controle ${i + 1}">${opcao('', '-- +1 em --', !(x.ctrl || [])[i])}${elementoOpcoes((x.ctrl || [])[i])}</select>`)}</div>`));
    if (fx.resist) partes.push(campo(`Resistência em ${fx.resist.n} elemento(s) (só afinidade, sem Controle)`, html`<div class="criacao__linha">${Array.from({ length: fx.resist.n }, (_, i) => html`<select class="entrada criacao__curto" data-acao-mudar="wiz.classeExtra" data-arg="resist|${i}" aria-label="Resistência ${i + 1}">${opcao('', '-- Resistência --', !(x.resist || [])[i])}${elementoOpcoes((x.resist || [])[i], (x.resist || []).filter((_, j) => j !== i))}</select>`)}</div>`));
    if (fx.masteryUp) {
      const armas = (wizardData.selectedMasteries || []).map(i => catalog.masteries[i]).filter(m => m && isWeaponMastery(m));
      partes.push(campo('Maestria de arma que sobe para o Nível 2', html`<select class="entrada" data-acao-mudar="wiz.classeExtra" data-arg="masteryUp|0">
        ${opcao('', armas.length ? '-- Escolha --' : '(escolha uma maestria de arma acima)', !x.masteryUp)}
        ${armas.map(m => opcao(m.name, m.name, wizNorm(x.masteryUp) === wizNorm(m.name)))}</select>`));
    }
    const auto = [];
    if (fx.attrs) auto.push(Object.entries(fx.attrs).map(([k, v]) => `${k} ${formatMod(v)}`).join(', '));
    if (fx.slots) auto.push(fx.slots.map(sl => `+1 slot de ${sl.kind === 'tech' ? 'Técnica' : 'Magia'} Rank ${sl.rank}`).join(', '));
    if (fx.superior) auto.push(fx.superior.map(s => `+${s.control} Controle em ${s.name} (Elemento Superior)`).join(', '));
    if (fx.advantage) auto.push(`Vantagem ${fx.advantage}`);
    if (fx.extraWeaponMasteries) auto.push(`+${fx.extraWeaponMasteries} maestrias de arma (acima)`);
    if (/def base em/i.test(fx.skill.desc || '')) auto.push('DEF base +1');
    if (auto.length) partes.push(html`<p class="criacao__auto">✓ Automático: ${auto.join(' • ')}</p>`);
    return partes.length ? html`<div class="criacao__caixa" data-tom="bom">${partes}</div>` : '';
  }

  function poderes(titulo, inatas, opcoesEscolha, caminho, sel, vazio, depois = '') {
    return bloco(titulo, html`
      ${inatas.length ? html`<div class="criacao__caixa" data-tom="bom">
        <span class="campo__rotulo">✓ Inatas recebidas automaticamente</span>
        <ul class="criacao__lista">${inatas.map(sk => html`<li><strong>${sk.name}</strong> (Rank ${sk.rank})</li>`)}</ul>
      </div>` : ''}
      ${opcoesEscolha.length ? html`${campo(caminho === 'selectedRaceChoiceSkillIdx' ? '📌 Escolha 1 habilidade racial' : '📌 Escolha 1 especialização / estilo',
        escolha(caminho, html`${opcao('', '-- Escolha --', sel < 0)}${opcoesEscolha.map((sk, i) => opcao(i, `${sk.name} (Rank ${sk.rank})`, sel === i))}`))}${depois}`
        : nota(vazio)}`);
  }

  function passo5(catalog, raceObj, baseRaceObj, classObj, regras) {
    const { subraceObj } = resolveCreationRaces(catalog, wizardData);
    const rl = getRaceSkillLists(raceObj, subraceObj, baseRaceObj);
    const cl = getClassSkillLists(classObj);
    // índice que ficou de outra raça/classe volta a "não escolhido" (a validação pede a escolha)
    if (!getCreationChoiceSkill(wizardData, resolveCreationRaces(catalog, wizardData), 'race')) wizardData.selectedRaceChoiceSkillIdx = '';
    if (!getCreationChoiceSkill(wizardData, null, 'class', classObj)) wizardData.selectedClassChoiceSkillIdx = '';
    const rSel = wizardData.selectedRaceChoiceSkillIdx === '' ? -1 : Number(wizardData.selectedRaceChoiceSkillIdx);
    const cSel = wizardData.selectedClassChoiceSkillIdx === '' ? -1 : Number(wizardData.selectedClassChoiceSkillIdx);
    const rSk = rl.choice[rSel];
    const soc = Number(bwFxOfSkill(rSk).socialPoints) || 0;
    const total = regras.masteryCount;
    const extraClasse = total - WIZ_CREATION_MASTERIES;
    const armaDesde = total - (regras.weaponMasteryExtra || 0);
    let sonda = null;
    try { sonda = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify({ ...wizardData, selectedSources: [] }))); } catch (e) { sonda = null; }
    const falta = catalog.sourceSkills.map(sk => { const u = sonda ? getSourceSkillUnmet(sk, sonda, classObj) : []; return u.length ? ` ⚠ pede: ${u.join(', ')}` : ''; });
    return html`
      ${bloco(`⚒️ Maestrias iniciais (Combate Desarmado incluso + ${WIZ_CREATION_MASTERIES} da criação${extraClasse > 0 ? ` + ${extraClasse} da classe ${classObj?.title || ''}` : ''})`, html`
        ${regras.autoMasteries.length ? html`<p class="criacao__auto">✓ Automático pela classe: ${regras.autoMasteries.map(a => `${a.name} (Nv ${a.level})`).join(', ')}</p>` : ''}
        <div class="criacao__grade criacao__grade--2">${Array.from({ length: total }, (_, m) => campo(
          m < WIZ_CREATION_MASTERIES ? `Maestria da criação #${m + 1} (Nível 1 • Iniciante)`
            : m >= armaDesde ? `Mestre de Armas #${m - armaDesde + 1} — maestria de ARMA (Nível 1)`
              : `Maestria extra #${m - WIZ_CREATION_MASTERIES + 1} da classe ${classObj?.title || ''} (Nível 1 • Iniciante)`,
          escolha(`selectedMasteries.${m}`, html`${opcao(-1, '-- Escolha --', !(wizardData.selectedMasteries[m] >= 0))}${catalog.masteries.map((ms, i) => opcao(i, ms.name, wizardData.selectedMasteries[m] === i))}`, { tipo: 'num' })))}</div>`, { tom: 'ouro' })}
      ${bloco(`✨ Habilidades fonte iniciais (${regras.sourceCount} pela classe${regras.sourceRequired.length ? ` • 1 obrigatoriamente ${regras.sourceRequired.join(' ou ')}` : ''})`, html`
        ${nota('Opções marcadas com ⚠ ainda não têm o requisito cumprido (ex.: Fonte Elemental pede a Maestria Catalisador Mágico e Controle +1 no elemento).')}
        <div class="criacao__grade criacao__grade--2">${wizardData.selectedSources.map((cur, s) => campo(`Habilidade fonte #${s + 1}`,
          escolha(`selectedSources.${s}`, html`${opcao(-1, '-- Escolha --', !(cur >= 0))}${catalog.sourceSkills.map((sk, i) => opcao(i, `[${sk.category}] ${sk.name}${falta[i]}`, cur === i))}`, { tipo: 'num' })))}</div>`, { tom: 'azul' })}
      <div class="criacao__grade criacao__grade--2">
        ${poderes(`🧬 Poderes raciais (${raceObj?.title || ''})`, rl.innate, rl.choice, 'selectedRaceChoiceSkillIdx', rSel, 'Esta raça recebe todas as suas habilidades automaticamente.',
          soc ? nota(`✨ ${rSk.name}: distribua ${soc === 1 ? 'o +1 ponto social' : `os +${soc} pontos sociais`} no Passo 2.`, 'ouro') : '')}
        ${poderes(`⚔️ Poderes de classe (${classObj?.title || ''})`, cl.innate, cl.choice, 'selectedClassChoiceSkillIdx', cSel, 'Esta classe recebe todas as suas habilidades automaticamente.', extrasDaClasse(catalog, classObj))}
      </div>`;
  }

  // ------------------------------------------------------------------ passo 6
  function passo6(raceObj, classObj) {
    const p = buildCharacterSheetFromChoices(JSON.parse(JSON.stringify(wizardData))); // a mesma ficha que será salva
    const v = p.vitals;
    const nomes = (arr, f) => (arr || []).map(f).join(', ') || '—';
    const caixa = (rot, val) => html`<div class="criacao__dado"><span>${rot}</span><strong>${val}</strong></div>`;
    return bloco('✨ Resumo do personagem (Nível 1 • máx. 20)', html`
      <div class="criacao__grade criacao__grade--4">
        ${caixa('Nome', wizardData.name || 'Sem Nome')}
        ${caixa('Raça', raceObj?.title || '')}
        ${caixa('Classe', classObj?.title || '')}
        ${caixa('HP / MP inicial', `${v.hpMax} HP • ${v.mpMax} MP`)}
        ${caixa('PA (inicial / máx.)', `${v.paInit ?? '—'} / ${v.paMax ?? '—'}`)}
        ${caixa('Defesa / Esquiva', `${v.def} • ${v.esq}`)}
        ${caixa('Deslocamento', String(v.speed || '—'))}
        ${caixa('Identidade', [p.info.sex, p.info.age, p.info.height].filter(Boolean).join(' • ') || '—')}
      </div>
      <dl class="criacao__resumo-lista">
        ${[['Vantagens', nomes(p.advantages, a => a.name)], ['Competências', nomes(p.competencies, c => `${c.name} ${c.level}`)], ['Maestrias', nomes(p.masteries, m => `${m.name} Nv${m.level}`)],
          ['Fontes', nomes(p.sourceSkills, x => x.name)], ['Raciais', nomes(p.raceSkills, x => x.name)], ['De classe', nomes(p.classSkills, x => x.name)]]
          .map(([k, t]) => html`<div><dt>${k}</dt><dd>${t}</dd></div>`)}
      </dl>
      <div class="criacao__grade criacao__grade--8">${CHAR_ATTR_KEYS.map(k => html`<div class="criacao__dado criacao__dado--atr"><span>${k}</span><strong>${p.attributes[k]}</strong><em>${formatMod(calcBitsWorldModifier(p.attributes[k]))}</em></div>`)}</div>
      ${nota('📌 Depois, complete na ficha: Peso e Locais. Para o Roll20, retrato e ícones precisam ser links de imagem (ex.: imgur).', 'ouro')}
      <label class="marca"><input type="checkbox" ${wizardData.createInNewSlot ? 'checked' : ''} data-acao-mudar="wiz.marca" data-arg="createInNewSlot">
        <span>${BW.ui.icone('pasta')} Salvar em um <strong>novo slot de ficha</strong> (desmarcado = substitui a ficha ativa atual)</span></label>`, { tom: 'verde' });
  }

  // ------------------------------------------------------------------ desenho
  W.render = () => {
    const corpo = $('wizard-body');
    if (!corpo || !wizardData) return;
    const catalog = getGrimoireCatalog();
    const { raceObj, baseRaceObj } = resolveCreationRaces(catalog, wizardData);
    const classObj = catalog.classes.find(c => c.id === wizardData.classId) || catalog.classes[0];
    const raceBonuses = getCombinedRaceBonuses(raceObj, wizardData.subraceIdx, baseRaceObj);
    const classBonuses = getParsedClassBonuses(classObj);
    const cont = syncWizardBirthArrays(raceObj, wizardData.subraceIdx, baseRaceObj);
    const regras = getCreationClassRules(classObj, catalog, wizardData);
    ensureCreationArrays(wizardData, regras);

    const [, sub] = PASSOS[wizardStep - 1];
    $('wizard-step-subtitle').textContent = `Passo ${wizardStep} de 6 • ${wizardStep === 3 ? `${sub} (${cont.resist} Resist. & ${cont.weakness} Fraq. + Raça)` : sub}`;
    $('wizard-passos').innerHTML = String(html`${PASSOS.map(([nome], i) => html`<button type="button" class="passo ${i + 1 === wizardStep ? 'is-atual' : i + 1 < wizardStep ? 'is-feito' : ''}" data-acao="wiz.ir" data-arg="${i + 1}" ${i + 1 === wizardStep ? html`aria-current="step"` : ''}>
      <span class="passo__num">${i + 1}</span><span class="passo__nome">${nome}</span></button>`)}`);

    const passos = {
      1: () => passo1(catalog, raceObj, baseRaceObj, classObj, raceBonuses),
      2: () => passo2(catalog, raceBonuses, classBonuses),
      3: () => passo3(raceObj, baseRaceObj, cont),
      4: () => passo4(catalog, raceObj, classObj, regras),
      5: () => passo5(catalog, raceObj, baseRaceObj, classObj, regras),
      6: () => passo6(raceObj, classObj)
    };
    const conteudo = passos[wizardStep]();
    corpo.innerHTML = String(html`${avisos(wizardStep)}${conteudo}`);
    if (W.ultimoPasso !== wizardStep) { corpo.scrollTop = 0; W.ultimoPasso = wizardStep; } // passo novo começa do topo

    $('wiz-prev-btn').disabled = wizardStep === 1;
    const prox = $('wiz-next-btn');
    BW.ui.icone.texto(prox, wizardStep === 6 ? '✨ Finalizar e preencher ficha' : 'Próximo →');
    const pendente = (wizardStep === 6 ? getWizardAllIssues(5).length : getWizardStepIssues(wizardStep).length) > 0;
    prox.classList.toggle('is-bloqueado', pendente && !wizardData.gmOverride);
    saveWizardDraft();
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  // grava por caminho ("a.b.0.c"): índices viram número
  function gravar(caminho, valor) {
    const partes = caminho.split('.');
    let alvo = wizardData;
    for (let i = 0; i < partes.length - 1; i++) {
      const k = /^\d+$/.test(partes[i]) ? Number(partes[i]) : partes[i];
      if (alvo[k] === undefined || alvo[k] === null) alvo[k] = /^\d+$/.test(partes[i + 1]) ? [] : {};
      alvo = alvo[k];
    }
    const ult = partes[partes.length - 1];
    alvo[/^\d+$/.test(ult) ? Number(ult) : ult] = valor;
  }
  A('wiz.valor', (arg, el) => {
    const [caminho, tipo, resets] = String(arg).split('|');
    gravar(caminho, tipo === 'num' ? Number(el.value) : el.value);
    (resets || '').split(',').filter(Boolean).forEach(k => { wizardData[k] = k === 'undeadLostTraits' ? [] : ''; });
    W.render();
  });
  A('wiz.texto', (caminho, el) => { gravar(caminho, el.value); saveWizardDraft(); });
  A('wiz.marca', (caminho, el) => { gravar(caminho, el.checked); W.render(); });
  A('wiz.ir', n => goToWizardStep(Number(n)));
  A('wiz.anterior', () => prevWizardStep());
  A('wiz.proximo', () => nextWizardStep());
  A('wiz.fechar', () => closeWizardModal());
  A('wiz.rascunhoSim', () => resumeWizardDraft());
  A('wiz.rascunhoNao', () => discardWizardDraft());
  A('wiz.sociaisRolar', () => rollWizardSocialStats());
  A('wiz.socialRerrolar', k => rerollWizardSocialDie(k));
  A('wiz.socialAlto', k => toggleWizardSocialHigh(k));
  A('wiz.socialBonus', (i, el) => setWizardSocialBonus(Number(i), el.value));
  A('wiz.mortoRolar', () => rollWizardUndeadSwing());
  A('wiz.mortoTraco', (i, el) => toggleWizardUndeadLost(baseRaceInnateNames()[Number(i)], el.checked));
  A('wiz.nascencaRolar', () => rollWizardBirthElements());
  A('wiz.classeExtra', (arg, el) => { const [tipo, i] = String(arg).split('|'); setWizardClassExtra(tipo, Number(i), el.value); });
})();
