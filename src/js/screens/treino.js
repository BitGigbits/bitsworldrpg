// =========================================================================
// TELA: CENTRO DE TREINAMENTO
//   BW.telas.treino.render()   desenha a tela (renderTrainingView repassa)
//
// Regras e estado: legacy/training.js (categorias, getTrainingRules, previsão
// computeTrainingForecast, execução executeSingleTrainingHour/runTrainingSequence,
// trainingSession e o Guia do Treinamento em appData.trainingGuide).
// Campos da sessão gravam por nome: data-arg="campo|tipo" (tipo: num | horas | dif | texto);
// redesenham ao confirmar (change).
// =========================================================================
(() => {
  const { html } = BW.ui;
  const C = BW.ui.c;
  const $ = id => document.getElementById(id);
  const T = BW.telas.treino = {};
  const ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const TREINAVEIS = ATRIBUTOS.filter(k => k !== 'SOR'); // Sorte não se treina
  const modDe = k => calcBitsWorldModifier(playerSheet.attributes[k] ?? 5);
  const opcao = (valor, rotulo, sel) => html`<option value="${valor}" ${sel ? 'selected' : ''}>${rotulo}</option>`;
  const tomEnergia = v => (v >= 3 ? 'bom' : v >= 1 ? 'normal' : v === 0 ? 'alerta' : 'ruim');
  const tomHumor = v => (v >= 2 ? 'bom' : v >= 0 ? 'normal' : 'ruim');
  const tomChance = p => (p === null ? '' : p >= 70 ? 'bom' : p >= 40 ? 'alerta' : 'ruim');

  const janela = (titulo, corpo, { acoes = '', tom = '', classe = '', id = '' } = {}) => html`<section class="janela treino-janela ${classe}" ${tom ? html`data-tom="${tom}"` : ''} ${id ? html`id="${id}"` : ''}>
    <h3 class="janela__titulo"><span>${BW.ui.rotulo(titulo)}</span>${acoes ? html`<span class="janela__acoes">${acoes}</span>` : ''}</h3>
    <div class="janela__corpo">${corpo}</div>
  </section>`;
  const campo = (rotulo, controle, classe = '') => html`<label class="campo ${classe}"><span class="campo__rotulo">${rotulo}</span>${controle}</label>`;

  // ------------------------------------------------------------------ status do personagem
  function status(s) {
    const en = Number(s.vitals.energy ?? 3);
    const hu = Number(s.vitals.mood ?? 3);
    const ie = getEnergyStateInfo(en);
    const ih = getMoodStateInfo(hu);
    const falhas = Number(s.vitals.trainingInjuryFails) || 0;
    const lesionado = !!s.vitals.trainingInjured;
    const medidor = (rotulo, prop, valor, info, tom) => html`<div class="treino-estado" data-tom="${tom}">
      <span class="treino-estado__textos"><small>${rotulo} · ${info.label}</small><b>${valor} · ${info.effect}</b></span>
      <span class="treino-estado__botoes">
        <button type="button" class="btn btn--pequeno" data-acao="treino.estado" data-arg="${prop}|-1" aria-label="${rotulo} −1">−1</button>
        <button type="button" class="btn btn--pequeno" data-acao="treino.estado" data-arg="${prop}|1" aria-label="${rotulo} +1">+1</button>
      </span>
    </div>`;
    return html`<section class="treino-status">
      <div class="treino-status__nome"><small>Personagem</small><strong>${s.info.name || 'Sem nome'} (Nv ${s.info.level})</strong></div>
      ${medidor('Energia', 'energy', en, ie, tomEnergia(en))}
      ${medidor('Humor', 'mood', hu, ih, tomHumor(hu))}
      <div class="treino-estado" data-tom="${lesionado ? 'ruim' : falhas ? 'alerta' : 'normal'}">
        <span class="treino-estado__textos"><small>Risco de lesão</small><b>${lesionado ? BW.ui.rotulo('🏥 Lesionado!') : `${falhas} / 3 falhas`}</b></span>
        ${falhas > 0 || lesionado ? html`<button type="button" class="btn btn--pequeno" data-acao="treino.curar">${BW.ui.icone('curativo')} Limpar</button>` : ''}
      </div>
      <div class="treino-estado" title="Zera ao dormir (Descanso Longo)">
        <span class="treino-estado__textos"><small>Hoje</small><b>${BW.ui.icone('descanso')} Pausas ${Math.min(TRAIN_PAUSE_RECOVERIES_PER_DAY, Number(s.vitals.pauseRecoveriesToday) || 0)}/${TRAIN_PAUSE_RECOVERIES_PER_DAY} · ❌ Falhas ${Number(s.vitals.trainingFailsToday) || 0}</b></span>
      </div>
      <div class="treino-status__acoes">
        <button type="button" class="btn btn--pequeno" data-acao="treino.dormir" title="Dormir (Descanso Longo) volta Energia e Humor para 3 e limpa a lesão">${BW.ui.icone('descanso')} Dormir (Energia/Humor = 3)</button>
        <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="treino.ficha">${BW.ui.icone('pergaminho')} Ficha</button>
      </div>
    </section>`;
  }

  // ------------------------------------------------------------------ lista de treinos
  function puxar(s) {
    const skills = [
      ...(s.techniques || []).map((t, i) => [`techniques:${i}`, `Técnica: ${t.name || '#' + (i + 1)}`]),
      ...(s.spells || []).map((sp, i) => [`spells:${i}`, `Magia: ${sp.name || '#' + (i + 1)}`]),
      ...(s.classSkills || []).map((c, i) => [`classSkills:${i}`, `Classe: ${c.name}`]),
      ...(s.raceSkills || []).map((r, i) => [`raceSkills:${i}`, `Raça: ${r.name}`])
    ];
    const vantagens = getGrimoireCatalog().advantages.map((a, idx) => ({ a, idx }))
      .filter(({ a }) => !(s.advantages || []).some(x => (x.name || '').toLowerCase() === (a.name || '').toLowerCase()));
    const sel = (kind, rotulo, opcoes, cat) => html`<select class="entrada entrada--mini" data-cat="${cat}" aria-label="${rotulo}" data-acao-mudar="treino.puxar" data-arg="${kind}">
      <option value="">${rotulo}</option>${opcoes}</select>`;
    return html`<div class="treino-puxar">
      <span class="treino-puxar__titulo">${BW.ui.icone('raio')} Puxar da ficha para treinar</span>
      <div class="treino-puxar__grade">
        ${sel('attribute', '+ Atributo (3d6)', TREINAVEIS.map(k => opcao(k, `${k} (atual: ${s.attributes[k] ?? 5})`)), 'atributo')}
        ${sel('competency', '+ Competência (1d4+MOD)', (s.competencies || []).map((c, i) => opcao(i, `${c.name} (+${c.level})`)), 'competencia')}
        ${sel('skill', '+ Skill / Magia (1d4+MOD)', skills.map(([v, l]) => opcao(v, l)), 'skill')}
        ${sel('advantage', '+ Aprender Vantagem (1d8+MOD)', vantagens.map(({ a, idx }) => opcao(idx, `${a.name} (${a.category || ''})`)), 'vantagem')}
      </div>
    </div>`;
  }

  // Campos próprios de cada tipo de treino + a linha da regra aplicada
  function camposDoTipo(it) {
    const arg = (prop, tipo = '') => `${it.source}|${it.index}|${prop}|${tipo}`;
    const escolha = (rotulo, prop, opcoes, tipo = '') => campo(rotulo, html`<select class="entrada entrada--mini" data-acao-mudar="treino.item" data-arg="${arg(prop, tipo)}">${opcoes}</select>`);
    const atribs = (sel, lista = ATRIBUTOS) => lista.map(k => opcao(k, k, sel === k));
    const ranks = sel => TRAIN_RANKS.map(r => opcao(r, `Rank ${r}`, sel === r));
    const f = [];
    if (it.category === 'competencia') {
      f.push(campo('Nível atual', html`<input type="number" min="0" max="4" class="entrada entrada--mini treino-num" value="${it.level}" data-acao-mudar="treino.item" data-arg="${arg('level', 'num')}">`));
      f.push(escolha('Atributo', 'attrRef', atribs(it.attrRef || 'INT')));
      f.push(html`<label class="marca treino-marca"><input type="checkbox" ${it.isLanguage ? 'checked' : ''} data-acao-mudar="treino.item" data-arg="${arg('isLanguage', 'check')}"> <span>Idioma</span></label>`);
    } else if (it.category === 'livro') {
      f.push(escolha('Livro', 'bookKind', [opcao('comum', 'Comum', it.bookKind === 'comum'), opcao('tecnico', 'Técnico', it.bookKind === 'tecnico'), opcao('tecnico-luta', 'Técnico (Técnica de Luta, MEN)', it.bookKind === 'tecnico-luta')]));
      f.push(it.bookKind === 'comum'
        ? escolha('Tamanho', 'bookSize', BOOK_SIZES.map(b => opcao(b.id, b.label, it.bookSize === b.id)))
        : escolha('Rank', 'rank', ranks(it.rank)));
    } else if (it.category === 'skill') {
      f.push(escolha('Rank', 'rank', ranks(it.rank)));
      f.push(escolha('Atributo', 'attrRef', atribs(it.attrRef || 'FOR')));
    } else if (it.category === 'atributo') {
      f.push(escolha('Atributo', 'attrRef', atribs(it.attrRef || 'FOR', TREINAVEIS)));
      f.push(html`<div class="campo"><span class="campo__rotulo">Valor atual</span><strong class="treino-valor">${Number(playerSheet.attributes?.[it.attrRef]) || 0}</strong></div>`);
    } else if (it.category === 'vantagem') {
      f.push(escolha('Categoria', 'advCategory', ['Luta', 'Aventura', 'Arcano', 'Devoção'].map(c => opcao(c, c, it.advCategory === c))));
      const ideal = typeof it.idealOverride === 'boolean' ? (it.idealOverride ? 'yes' : 'no') : 'auto';
      f.push(escolha('Classe ideal', 'idealOverride', [
        opcao('auto', `Auto (${isIdealClassForAdvantage(it.advCategory, playerSheet) ? 'sim' : 'não'})`, ideal === 'auto'),
        opcao('yes', 'Sim', ideal === 'yes'), opcao('no', 'Não', ideal === 'no')
      ], 'ideal'));
    }
    f.push(html`<label class="campo" title="Intelectual: perde 1 Humor a cada falha e a cada 2h. Físico: perde Humor só a partir da 2ª falha do dia."><span class="campo__rotulo">Tipo</span>
      <select class="entrada entrada--mini" data-acao-mudar="treino.item" data-arg="${arg('intelMode')}">
        ${opcao('auto', `Auto (${it.rules.autoIntellectual ? 'Intelectual' : 'Físico'})`, it.intelMode === 'auto')}
        ${opcao('no', 'Físico', it.intelMode === 'no')}
        ${opcao('yes', 'Intelectual', it.intelMode === 'yes')}
      </select></label>`);
    const r = it.rules;
    return html`<div class="treino-campos">${f}</div>
      <p class="treino-regra ${r.maxed ? 'is-maximo' : ''}">${BW.ui.icone('regua')} ${r.blocked ? r.why : r.maxed ? 'Nível máximo atingido' : r.why} · Teste <strong>${r.test.name} (${r.test.dif})</strong> · Subir: <strong>${it.maxExp} EXP</strong>${it.maxExpManual ? ' (manual)' : ''} · ${it.intellectual ? BW.ui.rotulo('🧠 Intelectual') : '💪 Físico'}</p>`;
  }

  function item(it, alvo) {
    const cat = TRAINING_CATEGORIES[it.category] || TRAINING_CATEGORIES.arma;
    const sel = alvo && alvo.key === it.key;
    const base = `${it.source}|${it.index}`;
    return html`<article class="treino-item ${sel ? 'is-selecionado' : ''}" data-cat="${cat.id}">
      <div class="treino-item__topo">
        <span class="treino-tag" data-cat="${cat.id}">${cat.icon} ${cat.label}</span>
        <span class="treino-tag">${BW.ui.icone('dados')} ${cat.diceLabel}</span>
        <span class="treino-item__botoes">
          <button type="button" class="btn btn--pequeno ${sel ? 'btn--primario' : ''}" aria-pressed="${sel ? 'true' : 'false'}" data-acao="treino.selecionar" data-arg="${it.key}">${sel ? '✓ Treinando' : 'Selecionar'}</button>
          ${it.source === 'training' ? html`<button type="button" class="btn btn--pequeno btn--icone btn--perigo" data-acao="treino.remover" data-arg="${it.index}" aria-label="Remover ${it.name}">✕</button>` : ''}
        </span>
      </div>
      <div class="treino-item__nome">
        <input type="text" class="entrada" value="${it.name}" placeholder="Nome do treino / livro…" aria-label="Nome do treino" data-acao-digitar="treino.nome" data-acao-mudar="treino.redesenhar" data-arg="${base}">
        ${it.source === 'training'
          ? html`<select class="entrada" aria-label="Tipo de treino" data-acao-mudar="treino.item" data-arg="${base}|category|">${Object.values(TRAINING_CATEGORIES).map(c => opcao(c.id, `${c.icon} ${c.label} (${c.diceLabel})`, it.category === c.id))}</select>`
          : html`<span class="treino-item__maestria">Maestria da ficha <b>Nv ${it.level}</b></span>`}
      </div>
      <div class="treino-item__exp">
        <span class="campo__rotulo">EXP</span>
        <input type="number" min="0" class="entrada entrada--mini treino-num" value="${it.exp}" aria-label="EXP atual" data-acao-digitar="treino.item" data-acao-mudar="treino.redesenhar" data-arg="${base}|exp|num|0">
        <span aria-hidden="true">/</span>
        <input type="number" min="1" class="entrada entrada--mini treino-num" value="${it.maxExp}" aria-label="EXP para subir" title="EXP para subir (automática pela regra; editar torna manual)" data-acao-mudar="treino.item" data-arg="${base}|maxExp|num">
        ${it.source === 'training' && it.maxExpManual ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="treino.autoExp" data-arg="${it.index}" title="Voltar à EXP automática da regra">↺ auto</button>` : ''}
      </div>
      ${camposDoTipo(it)}
      ${C.Barra({ atual: it.exp, max: Math.max(1, it.maxExp), tipo: 'exp' })}
    </article>`;
  }

  function lista(s, itens, alvo) {
    return janela(`📚 Maestrias & treinamentos (${itens.length})`, html`
      ${puxar(s)}
      ${itens.length
        ? html`<div class="treino-lista bw-keep-scroll">${itens.map(it => item(it, alvo))}</div>`
        : html`<p class="treino-vazio">Nenhuma maestria ou treinamento cadastrado.</p>`}`, {
      acoes: html`<button type="button" class="btn btn--pequeno" data-acao="treino.novo">＋ Novo treino / livro</button>`
    });
  }

  // ------------------------------------------------------------------ sessão
  function sessao(s, alvo, plano) {
    const st = trainingSession;
    const atrib = (campoNome, rotulo) => campo(rotulo, html`<select class="entrada" data-acao-mudar="treino.sessao" data-arg="${campoNome}|texto">
      ${ATRIBUTOS.map(k => opcao(k, `${k} (${formatMod(modDe(k))})`, st[campoNome] === k))}</select>`);
    const ment = TRAINING_MENTOR_KINDS;
    const falhas = Number(s.vitals.trainingInjuryFails) || 0;
    const en = Number(s.vitals.energy ?? 3);
    const hu = Number(s.vitals.mood ?? 3);
    const controles = st.status === 'PAUSED_FAIL'
      ? html`<div class="treino-alerta" data-tom="alerta" role="alert">
          <strong>${BW.ui.icone('alerta')} Treino interrompido por falha (lesão ${falhas}/3 · Energia ${en} · Humor ${hu})</strong>
          <p>Continuar na próxima hora com os novos modificadores?</p>
          <div class="treino-linha">
            <button type="button" class="btn btn--primario" data-acao="treino.continuar">▶️ Sim, continuar treinando</button>
            <button type="button" class="btn btn--perigo" data-acao="treino.reiniciar">${BW.ui.icone('proibido')} Parar treino</button>
          </div>
        </div>`
      : st.status === 'STOPPED_INJURY'
        ? html`<div class="treino-alerta" data-tom="ruim" role="alert">
            <strong>${BW.ui.icone('curativo')} Lesão! O treino foi encerrado (3 falhas acumuladas).</strong>
            <div class="treino-linha"><button type="button" class="btn" data-acao="treino.curar">${BW.ui.icone('curativo')} Limpar lesão (após descanso ou cura)</button></div>
          </div>`
        : html`<div class="treino-linha treino-executar">
            <button type="button" class="btn btn--primario treino-executar__principal" data-acao="treino.executar">${BW.ui.icone('treino')} Executar treinamento (${plano.length}h)</button>
            <button type="button" class="btn" data-acao="treino.hora">${BW.ui.icone('proximo')} +1 hora</button>
            <button type="button" class="btn btn--fantasma" data-acao="treino.reiniciar">↺ Reiniciar plano</button>
          </div>`;
    return janela('⚙️ Configurar sessão de treino', html`
      <div class="treino-grade treino-grade--4">
        ${campo('Dificuldade do teste', html`<select class="entrada" title="Automática: segue a regra do tipo de treino. Escolha outra só se o Mestre mandar." data-acao-mudar="treino.sessao" data-arg="difOverride|dif">
          ${opcao('', alvo ? `${alvo.rules.test.name} ${alvo.rules.test.dif} · auto` : 'Automática', st.difOverride === '')}
          ${TRAINING_DIFFICULTIES.map(d => opcao(d.dif, `Mestre: ${d.name} (${d.dif})`, st.difOverride !== '' && Number(st.difOverride) === d.dif))}
        </select>`)}
        ${atrib('attrKey', 'Atributo do teste (3d6)')}
        ${atrib('expModAttrKey', 'Atributo no EXP')}
        ${campo('Bônus extra (teste)', html`<input type="number" class="entrada treino-num" value="${st.bonusExtra}" data-acao-digitar="treino.sessao" data-acao-mudar="treino.sessao" data-arg="bonusExtra|num">`)}
      </div>
      <fieldset class="treino-apoio">
        <legend class="campo__rotulo">Apoio ao treino</legend>
        <div class="treino-apoio__item ${st.mentorKind ? 'is-ativo' : ''}">
          <span class="treino-apoio__nome">${BW.ui.icone('personagem')} Mentor</span>
          <span class="treino-linha">
            <select class="entrada entrada--mini" aria-label="Mentor" data-acao-mudar="treino.sessao" data-arg="mentorKind|texto">
              ${Object.entries(ment).map(([k, m]) => opcao(k, m.label, (st.mentorKind || '') === k))}
            </select>
            ${st.mentorKind ? html`<label class="treino-linha" title="Nível de competência/atributo do mentor naquilo que ensina"><span class="campo__rotulo">Nível</span>
              <input type="number" class="entrada entrada--mini treino-num" value="${Number(st.mentorLevel) || 0}" data-acao-mudar="treino.sessao" data-arg="mentorLevel|num"></label>` : ''}
          </span>
          <small>${st.mentorKind === 'pro' ? '+50% de EXP e +nível nos testes' : st.mentorKind === 'amador' ? '+nível nos testes' : 'Profissional: +50% EXP e nível · Amador: só o nível'}</small>
        </div>
        ${TRAINING_AIDS.map(a => html`<label class="treino-apoio__item ${st.aids?.[a.id] ? 'is-ativo' : ''}">
          <span class="treino-apoio__nome"><input type="checkbox" ${st.aids?.[a.id] ? 'checked' : ''} data-acao-mudar="treino.apoio" data-arg="${a.id}"> ${BW.ui.rotulo(`${a.icon} ${a.label}`)}</span>
          <small>${a.hint}</small>
        </label>`)}
      </fieldset>
      <div class="treino-grade treino-grade--3">
        ${campo('Total de horas do plano', html`<input type="number" min="1" max="24" class="entrada treino-num" value="${st.totalHours}" data-acao-digitar="treino.sessao" data-acao-mudar="treino.sessao" data-arg="totalHours|horas">`)}
        ${campo('Pausa automática', html`<select class="entrada" data-acao-mudar="treino.sessao" data-arg="pauseEvery|pausa">
          ${opcao(0, 'Sem pausa automática', st.pauseEvery === 0)}
          ${[1, 2, 3, 4].map(n => opcao(n, `1h de pausa a cada ${n}h de treino`, st.pauseEvery === n))}
        </select>`)}
        <p class="treino-dica">Clique numa hora da previsão para alternar <strong>Treinar ↔ Pausa</strong>.</p>
      </div>
      ${controles}`, { tom: 'ouro', acoes: alvo ? html`<span class="treino-alvo">${TRAINING_CATEGORIES[alvo.category]?.icon || ''} ${alvo.name}</span>` : '' });
  }

  // ------------------------------------------------------------------ previsão
  function previsao(alvo) {
    const f = computeTrainingForecast();
    const st = trainingSession;
    const selo = !alvo ? '' : f.willLevelMin ? ['✨ Sobe de nível garantido', 'bom']
      : f.willLevelAvg ? ['✨ Provável subir de nível', 'bom']
        : f.willLevelMax ? ['🎲 Possível subir (rolagens altas)', 'alerta']
          : [`⏳ Não sobe ainda (faltará ~${Math.max(0, alvo.maxExp - (alvo.exp + f.totalAvgExp))} EXP)`, ''];
    const ie = getEnergyStateInfo(f.finalEnergy);
    const ih = getMoodStateInfo(f.finalMood);
    const resumo = (rotulo, valor, tom = '') => html`<div class="treino-resumo__caixa" ${tom ? html`data-tom="${tom}"` : ''}><small>${rotulo}</small><strong>${valor}</strong></div>`;
    return janela('🔮 Previsão do treinamento', html`
      <div class="treino-resumo">
        ${resumo('EXP previsto (mín–máx)', `${f.totalMinExp} – ${f.totalMaxExp}`, 'bom')}
        ${resumo('EXP médio esperado', `~${f.totalAvgExp} EXP`)}
        ${resumo('Energia final prev.', `${f.finalEnergy} (${ie.label})`, tomEnergia(f.finalEnergy))}
        ${resumo('Humor final prev.', `${f.finalMood} (${ih.label})`, tomHumor(f.finalMood))}
      </div>
      <div class="treino-tabela-moldura">
        <table class="treino-tabela">
          <thead><tr><th scope="col">Etapa</th><th scope="col">Energia</th><th scope="col">Humor</th><th scope="col">Dif.</th><th scope="col">MOD</th><th scope="col">Chance</th><th scope="col">EXP previsto</th></tr></thead>
          <tbody>${f.stages.map(e => {
            const feito = e.idx < st.currentStepIndex;
            const atual = e.idx === st.currentStepIndex;
            return html`<tr class="${atual ? 'is-atual' : feito ? 'is-feito' : ''}">
              <td><button type="button" class="treino-hora" data-tipo="${e.type}" data-acao="treino.pausa" data-arg="${e.idx}" title="Alternar Treinar / Pausa">${feito ? '✓ ' : ''}H${e.hourNum}: ${e.type === 'pause' ? BW.ui.rotulo('☕ Pausa') : BW.ui.rotulo('🏋️ Treino')}</button></td>
              <td data-tom="${tomEnergia(e.enAfter)}">${e.enBefore}→${e.enAfter}</td>
              <td data-tom="${tomHumor(e.mdAfter)}">${e.mdBefore}→${e.mdAfter}</td>
              <td>${e.difEff !== null ? e.difEff : '—'}</td>
              <td>${e.totalMod !== null ? formatMod(e.totalMod) : '—'}</td>
              <td data-tom="${tomChance(e.chancePct)}"><b>${e.chancePct !== null ? `${e.chancePct}%` : '—'}</b></td>
              <td class="treino-tabela__exp">${e.type === 'pause' ? '0 EXP' : `${e.minExp}–${e.maxExp} (~${e.avgExp})`}</td>
            </tr>`;
          })}</tbody>
        </table>
      </div>`, { acoes: selo ? html`<span class="treino-selo" ${selo[1] ? html`data-tom="${selo[1]}"` : ''}>${BW.ui.rotulo(selo[0])}</span>` : '' });
  }

  function registro() {
    const logs = trainingSession.logs;
    const TOM = { SUCCESS: 'bom', PAUSE: 'pausa', INJURY: 'ruim' };
    return janela(`📜 Registro da sessão (${logs.length})`, logs.length
      ? html`<ol class="treino-registro bw-keep-scroll">${logs.map(l => html`<li data-tom="${TOM[l.outcome] || 'alerta'}">
          <span>${l.summary}</span>${(l.levelMsgs || []).map(m => html`<strong>${m}</strong>`)}
        </li>`)}</ol>`
      : html`<p class="treino-vazio">Nenhuma hora de treinamento executada ainda.</p>`, {
      acoes: logs.length ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="treino.limparRegistro">Limpar</button>` : ''
    });
  }

  // ------------------------------------------------------------------ guia
  // Formatação simples: "# título", "## subtítulo", "• item", **negrito**
  function textoGuia(texto) {
    const linha = s => {
      const partes = String(s).split(/\*\*(.+?)\*\*/g);
      return partes.map((p, i) => (i % 2 ? html`<strong>${p}</strong>` : html`${p}`));
    };
    const blocos = [];
    let itens = [];
    const fecha = () => { if (itens.length) { blocos.push(html`<ul>${itens}</ul>`); itens = []; } };
    String(texto).split('\n').forEach(cru => {
      const l = cru.trim();
      if (!l) { fecha(); return; }
      if (l.startsWith('## ')) { fecha(); blocos.push(html`<h4>${linha(l.slice(3))}</h4>`); return; }
      if (l.startsWith('# ')) { fecha(); blocos.push(html`<h3>${linha(l.slice(2))}</h3>`); return; }
      if (/^[•\-*]\s/.test(l)) { itens.push(html`<li>${linha(l.replace(/^[•\-*]\s+/, ''))}</li>`); return; }
      fecha();
      blocos.push(html`<p>${linha(l)}</p>`);
    });
    fecha();
    return blocos;
  }

  function guia() {
    const proprio = !!(appData && typeof appData.trainingGuide === 'string' && appData.trainingGuide.trim());
    const editando = isGMMode && trainingGuideEditing;
    return janela('📘 Guia do Treinamento — leia antes de treinar', editando
      ? html`<p class="treino-dica">Formatação: "# Título", "## Subtítulo", "• item" e **negrito**. Fica salvo no livro (vai junto no HTML/JSON exportado).</p>
        <textarea id="training-guide-editor" class="entrada treino-guia__editor" rows="22" aria-label="Texto do Guia do Treinamento">${getTrainingGuideText()}</textarea>
        <div class="treino-linha treino-linha--fim">
          ${proprio ? html`<button type="button" class="btn btn--perigo" data-acao="treino.guiaPadrao">↺ Voltar ao texto padrão</button>` : ''}
          <button type="button" class="btn" data-acao="treino.guiaCancelar">Cancelar</button>
          <button type="button" class="btn btn--primario" data-acao="treino.guiaSalvar">${BW.ui.icone('salvar')} Salvar guia</button>
        </div>`
      : html`<div class="treino-guia">${textoGuia(getTrainingGuideText())}</div>`, {
      id: 'training-guide', tom: 'ouro',
      acoes: isGMMode && !trainingGuideEditing ? html`<button type="button" class="btn btn--pequeno" data-acao="treino.guiaEditar">${BW.ui.icone('lapis')} Editar (Mestre)</button>` : ''
    });
  }

  // ------------------------------------------------------------------ tela
  T.render = () => {
    setHeaderIcon('🏋️', '', { tela: true });
    $('current-section-title').textContent = "Centro de Treinamento — Bit's World RPG";
    $('current-section-subtitle').textContent = 'Maestrias, livros, atributos, skills, previsão completa, Energia, Humor e risco de lesão';
    $('subcategory-tabs').classList.add('hidden');
    $('header-actions-bar').classList.add('hidden');
    const s = playerSheet;
    const itens = getUnifiedTrainingItems();
    const alvo = getSelectedTrainingTarget();
    const plano = buildTrainingSchedulePlan();
    $('content-area').innerHTML = String(html`<div class="treino">
      ${status(s)}
      <div class="treino-colunas">
        <div class="treino-coluna">${lista(s, itens, alvo)}</div>
        <div class="treino-coluna">
          ${sessao(s, alvo, plano)}
          ${previsao(alvo)}
          ${registro()}
        </div>
      </div>
      ${guia()}
    </div>`);
    // − / + já no desenho (não esperar o observador): a tela redesenha a cada clique
    bwAddNumberSteppers($('content-area'));
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const redesenhar = () => bwRenderWhenIdle(renderTrainingView);
  A('treino.estado', a => {
    const [prop, d] = String(a).split('|');
    playerSheet.vitals[prop] = Number(playerSheet.vitals[prop] ?? 3) + Number(d);
    savePlayerSheet();
    T.render();
  });
  A('treino.curar', () => healTrainingInjury());
  A('treino.dormir', () => { applyLongRest(); T.render(); });
  A('treino.ficha', () => openCharacterSheetView());
  A('treino.novo', () => addCustomTrainingItem({ category: 'livro' }));
  A('treino.puxar', (kind, el) => { const v = el.value; el.value = ''; if (v !== '') pullFromSheetToTraining(kind, v); });
  A('treino.selecionar', key => selectTrainingTarget(key));
  A('treino.remover', i => removeCustomTrainingItem(Number(i)));
  A('treino.autoExp', i => resetTrainingMaxExp(Number(i)));
  A('treino.redesenhar', () => redesenhar());
  A('treino.nome', (a, el) => { const [src, i] = String(a).split('|'); updateTrainingItemField(src, Number(i), 'name', el.value, false); });
  // "fonte|índice|campo|tipo|redesenha": tipo num | check | ideal | (texto); redesenha "0" = só grava
  A('treino.item', (a, el) => {
    const [src, i, prop, tipo, redesenha] = String(a).split('|');
    const v = tipo === 'num' ? Number(el.value) || 0
      : tipo === 'check' ? el.checked
        : tipo === 'ideal' ? (el.value === 'auto' ? undefined : el.value === 'yes')
          : el.value;
    updateTrainingItemField(src, Number(i), prop, v, redesenha !== '0');
  });
  A('treino.sessao', (a, el, ev) => {
    const [nome, tipo] = String(a).split('|');
    const st = trainingSession;
    if (tipo === 'num') st[nome] = Number(el.value) || 0;
    else if (tipo === 'dif') st[nome] = el.value === '' ? '' : Number(el.value);
    else if (tipo === 'horas') { st.totalHours = Math.max(1, Math.min(24, Number(el.value) || 1)); st.manualPauses = {}; }
    else if (tipo === 'pausa') { st.pauseEvery = Number(el.value) || 0; st.manualPauses = {}; }
    else st[nome] = el.value;
    if (ev?.type === 'change') redesenhar();
  });
  A('treino.apoio', (id, el) => toggleTrainingAid(id, el.checked));
  A('treino.executar', () => runTrainingSequence(false));
  A('treino.continuar', () => runTrainingSequence(true));
  A('treino.hora', () => executeSingleTrainingHour());
  A('treino.reiniciar', () => resetTrainingSessionProgress());
  A('treino.pausa', i => toggleTrainingHourPause(Number(i)));
  A('treino.limparRegistro', () => { trainingSession.logs = []; T.render(); });
  A('treino.guiaEditar', () => startTrainingGuideEdit());
  A('treino.guiaSalvar', () => saveTrainingGuide());
  A('treino.guiaPadrao', () => resetTrainingGuide());
  A('treino.guiaCancelar', () => { trainingGuideEditing = false; T.render(); });
})();
