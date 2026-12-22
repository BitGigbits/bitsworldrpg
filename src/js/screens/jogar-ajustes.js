// =========================================================================
// FICHA — MODO JOGAR: AJUSTES DA ROLAGEM (UI/UX 2.1; o antigo Simulador)
// O que só existia no Simulador agora mora no Jogar:
//   BW.telas.jogarAjustes.painel(s)      "Modificadores da rolagem" (vantagem, Ponto Heroico,
//                                        surpresa, Ataque Poderoso, multiplicador, reação,
//                                        Combo Link, afinidade do alvo), no topo das Ações
//   BW.telas.jogarAjustes.editarPerfil(uid)   janela com o perfil de rolagem de uma ação
//   BW.telas.jogarAjustes.rolagemLivre()      janela da rolagem livre (atributo, perícia,
//                                        maestria, dados de dano e custo base)
//   BW.telas.jogarAjustes.editorFonte(src, pr, fontes)   o editor do perfil (HTML)
//   BW.telas.jogarAjustes.atualizar()    redesenha as janelas abertas (simRerender chama)
//   BW.telas.jogarAjustes.abrirPainel()  abre o painel e rola até ele (#simulador, atalhos antigos)
//
// Regras e estado continuam em legacy/simulator.js e legacy/simskills.js (simState).
// Campos do simState gravam por nome: data-arg="campo|tipo|redesenha"
//   tipo: num | check | (texto)   redesenha: 1 = redesenha ao confirmar (change)
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const T = BW.telas.jogarAjustes = {};
  const ID_PERFIL = 'bw-perfil-modal';
  const ID_LIVRE = 'bw-livre-modal';
  const CHAVE_ABERTO = 'bw_jogar_mods_aberto_v1';
  const ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const AFINIDADES = [
    ['Fraqueza', 'Fraqueza (1.5x)'], ['Neutro', 'Neutro (1.0x)'], ['Meia-Resistência', 'Meia-Resist. (0.75x)'],
    ['Resistência (Re)', 'Resistência (0.5x)'], ['Resistência Superior (Rs)', 'Resist. Sup. (0.25x)'],
    ['Nulificação (Nl)', 'Nulificação (0x)'], ['Absorção (Ab)', 'Absorção (Cura)']
  ];
  const modDe = (s, k) => calcBitsWorldModifier(s.attributes[k] ?? 5);
  let perfilUid = '';

  // ------------------------------------------------------------------ peças
  const campo = (rotulo, controle, classe = '') => html`<label class="campo ${classe}"><span class="campo__rotulo">${rotulo}</span>${controle}</label>`;
  const opcao = (valor, rotulo, sel) => html`<option value="${valor}" ${sel ? 'selected' : ''}>${rotulo}</option>`;
  const arg = (nome, tipo = '', redesenha = false) => `${nome}|${tipo}|${redesenha ? 1 : ''}`;
  const escolha = (nome, opcoes, { tipo = '', redesenha = false, rotulo = '' } = {}) => html`<select class="entrada" data-acao-mudar="sim.campo" data-arg="${arg(nome, tipo, redesenha)}" ${rotulo ? html`aria-label="${rotulo}"` : ''}>${opcoes}</select>`;
  const numero = (nome, valor, { redesenha = false, min = '', max = '', rotulo = '' } = {}) => html`<input type="number" class="entrada sim-num" value="${valor}" ${min !== '' ? html`min="${min}"` : ''} ${max !== '' ? html`max="${max}"` : ''}
    ${rotulo ? html`aria-label="${rotulo}"` : ''} data-acao-digitar="sim.campo" ${redesenha ? html`data-acao-mudar="sim.campo"` : ''} data-arg="${arg(nome, 'num', redesenha)}">`;
  const marca = (nome, icone, rotulo, { dica = '' } = {}) => html`<label class="marca jogo-mods__marca" ${dica ? html`title="${dica}"` : ''}>
    <input type="checkbox" ${simState[nome] ? 'checked' : ''} data-acao-mudar="sim.campo" data-arg="${arg(nome, 'check', true)}"> <span>${BW.ui.icone(icone)} ${rotulo}</span></label>`;

  // ------------------------------------------------------------------ painel de modificadores
  // Elementos de dano das ações da ficha (para a afinidade do alvo)
  function elementosDasAcoes() {
    const els = new Set();
    getSimSources().forEach(src => {
      const pr = getRollProfile(src);
      if (pr.mode === 'teste' || pr.mode === 'cura' || pr.mode === 'escudo') return;
      if (pr.dmgDice || pr.dmgAttrs.length || pr.dmgBonus) els.add(pr.element || SIM_PHYSICAL);
    });
    return [...els];
  }
  const temATP = s => (s.vitals.extraBars || []).some(b => (b.name || '').toUpperCase() === 'ATP');

  // Resumo do que está ligado (aparece com o painel fechado)
  function ativos(s) {
    const a = getSimAction();
    const out = [];
    if (simState.advantageMode === 'advantage') out.push('Vantagem');
    if (simState.advantageMode === 'disadvantage') out.push('Desvantagem');
    if (Number(simState.bonusMisc)) out.push(`${formatMod(Number(simState.bonusMisc))} no teste`);
    if (simState.useHeroPoint) out.push('Ponto Heroico');
    if (simState.arautoCritico) out.push('Arauto');
    if (simState.isSurpriseMelee) out.push('Surpresa C-a-C');
    if (simState.isSurpriseRanged) out.push('Surpresa à distância');
    if (simState.isAtaquePoderoso) out.push('Ataque Poderoso');
    if (simState.isEcalATP) out.push('ATP E-Cal');
    if (Number(simState.damageMultPct)) out.push(`×${+(1 + Number(simState.damageMultPct) / 100).toFixed(2)} dano`);
    if (simState.isReaction) out.push(`Reação #${simState.reactionCount}`);
    if (Number(simState.repeatCount)) out.push(`${simState.repeatCount} repetição(ões)`);
    if (simState.aproveitamentoFraqueza) out.push('Aproveitamento');
    if (simState.comboLinkActive) out.push('Combo Link');
    const alvo = Object.entries(a.aff || {}).filter(([, v]) => v && v !== 'Neutro');
    if (alvo.length) out.push(`Alvo: ${alvo.map(([el, v]) => `${el.split(' ')[0]} ${v.split(' ')[0]}`).join(', ')}`);
    return out;
  }

  T.painel = s => {
    const aberto = BW.core.guardar.ler(CHAVE_ABERTO, false);
    const lista = ativos(s);
    const a = getSimAction();
    const nv5 = (Number(s.info.level) || 1) >= 5;
    const custos = computeDynamicCosts();
    const els = elementosDasAcoes();
    const condicao = [['normal', 'Normal'], ['advantage', 'Vantagem'], ['disadvantage', 'Desvantagem']];
    const opcoesAf = sel => AFINIDADES.map(([v, r]) => opcao(v, r, sel === v));
    return html`<details class="jogo-mods no-print" id="jogo-mods" ${aberto ? 'open' : ''}>
      <summary class="jogo-mods__resumo" data-acao="jogo.modsAbrir">
        ${BW.ui.icone('engrenagem')} <b>Modificadores da rolagem</b>
        ${lista.length
          ? html`<span class="jogo-mods__ativos">${lista.map(t => html`<span class="chip chip--ouro">${t}</span>`)}</span>`
          : html`<small class="jogo-mods__dica">nenhum ligado · vantagem, surpresa, reação, afinidade do alvo…</small>`}
      </summary>
      <div class="jogo-mods__corpo">
        <fieldset class="jogo-mods__grupo">
          <legend>${BW.ui.icone('dados')} Teste</legend>
          <div class="jogo-mods__condicao" role="group" aria-label="Condição da rolagem">
            ${condicao.map(([v, r]) => html`<button type="button" class="jogo-mods__opcao" data-acao="jogo.condicao" data-arg="${v}" aria-pressed="${String(simState.advantageMode === v)}">${r}</button>`)}
          </div>
          ${campo('Bônus extra', numero('bonusMisc', Number(simState.bonusMisc) || 0, { redesenha: true }), 'jogo-mods__num')}
          ${marca('useHeroPoint', 'mestre', `Ponto Heroico (6, 6, 5) · ${Number(s.vitals.heroPoints) || 0} na ficha`)}
          ${marca('arautoCritico', 'brilho', 'Arauto do Crítico (17–18)')}
        </fieldset>
        <fieldset class="jogo-mods__grupo" data-tom="dano">
          <legend>${BW.ui.icone('explosao')} Dano</legend>
          ${marca('isSurpriseMelee', 'espada', 'Surpresa corpo a corpo (1.5x)')}
          ${marca('isSurpriseRanged', 'alvo', 'Surpresa à distância (1.25x)')}
          ${marca('isAtaquePoderoso', 'martelo', `Ataque Poderoso (+${nv5 ? 8 : 5} dano / −2 acerto · só no 1º golpe)`, { dica: 'Vantagem de Luta. Soma no dano antes dos multiplicadores. Desmarca sozinho depois do golpe.' })}
          ${temATP(s) || simState.isEcalATP ? marca('isEcalATP', 'raca', 'ATP E-Cal (+3 dano final · 2–3 ATP)') : ''}
          ${campo('Multiplicador extra (%)', numero('damageMultPct', Number(simState.damageMultPct) || 0, { redesenha: true }), 'jogo-mods__num')}
        </fieldset>
        <fieldset class="jogo-mods__grupo">
          <legend>${BW.ui.icone('raio')} Custo</legend>
          ${marca('isReaction', 'ficha', 'É uma reação')}
          ${simState.isReaction ? campo('Nº da reação na rodada', numero('reactionCount', simState.reactionCount, { redesenha: true, min: 1, max: 10 }), 'jogo-mods__num') : ''}
          ${campo('Repetições na rodada', numero('repeatCount', simState.repeatCount, { redesenha: true, min: 0, max: 10 }), 'jogo-mods__num')}
          ${marca('aproveitamentoFraqueza', 'alvo', 'Aproveitamento de Fraquezas (−1 PA)')}
          ${marca('comboLinkActive', 'link', 'Combo Link (−1 PA)')}
          ${custos.notes.length ? html`<p class="sim-regras">${custos.notes.join(' · ')}</p>` : ''}
        </fieldset>
        ${els.length ? html`<fieldset class="jogo-mods__grupo">
          <legend>${BW.ui.icone('orbe')} Afinidade do alvo</legend>
          ${els.map(el => html`<label class="campo jogo-mods__num"><span class="campo__rotulo">${simElementIcon(el)} ${el}</span>
            <select class="entrada" data-acao-mudar="jogo.afinidade" data-arg="${el}">${opcoesAf(a.aff[el] || 'Neutro')}</select></label>`)}
        </fieldset>` : ''}
        <div class="jogo-mods__rodape">
          <button type="button" class="btn btn--pequeno" data-acao="jogo.rolagemLivre" title="Teste com atributo, perícia e maestria escolhidos, e dano por dados">${BW.ui.icone('dados')} Rolagem livre</button>
          <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="jogo.limparMods" ${lista.length ? '' : 'disabled'}>${BW.ui.icone('restaurar')} Desligar todos</button>
        </div>
      </div>
    </details>`;
  };

  // ------------------------------------------------------------------ editor do perfil de rolagem
  T.editorFonte = (src, pr, fontes) => {
    const s = playerSheet;
    const u = src.uid;
    const chips = campoAtr => html`<div class="sim-chips">${SIM_ATTRS.map(k => html`<button type="button" class="sim-chip ${pr[campoAtr].includes(k) ? 'is-ativo' : ''}" data-acao="sim.atrib" data-arg="${u}|${campoAtr}|${k}" aria-pressed="${pr[campoAtr].includes(k) ? 'true' : 'false'}">${k}<small>${formatMod(modDe(s, k))}</small></button>`)}</div>`;
    const sel = (campoP, opcoes, rotulo) => html`<select class="entrada" data-acao-mudar="sim.fonte" data-arg="${u}|${campoP}|" aria-label="${rotulo}">${opcoes}</select>`;
    const num = (campoP, valor, rotulo, extra = '') => html`<input type="number" class="entrada entrada--mini sim-num" value="${valor}" ${extra ? cru(extra) : ''} data-acao-mudar="sim.fonte" data-arg="${u}|${campoP}|" aria-label="${rotulo}">`;
    const ok = (campoP, rotulo, desligado = false) => html`<label class="marca"><input type="checkbox" ${pr[campoP] && !desligado ? 'checked' : ''} ${desligado ? 'disabled' : ''} data-acao-mudar="sim.fonte" data-arg="${u}|${campoP}|check"> <span>${rotulo}</span></label>`;
    const outros = fontes.filter(x => x.uid !== u);
    const texto = src.group === 'weapons' ? (src.obj.notes || '') : (src.obj.desc || '');
    const fisico = !pr.element || pr.element === SIM_PHYSICAL;
    const ctrl = fisico ? 0 : getElementControlBonus(pr.element);
    return html`<div class="sim-editor">
      <div class="sim-grade sim-grade--nome">
        ${campo('Nome', html`<input type="text" class="entrada" value="${src.obj.name}" data-acao-mudar="sim.fonteNome" data-arg="${u}">`)}
        ${campo('Tipo de uso', sel('mode', Object.entries(SIM_MODES).map(([k, m]) => html`<option value="${k}" ${pr.mode === k ? 'selected' : ''} title="${m.hint}">${m.label}</option>`), 'Tipo de uso'))}
      </div>
      <fieldset class="sim-editor__grupo">
        <legend>${BW.ui.icone('alvo')} Acerto (3d6 + …)</legend>
        ${chips('hitAttrs')}
        <div class="sim-grade sim-grade--acerto">
          ${campo('Competência', sel('hitComp', html`${opcao('', 'Nenhuma', !pr.hitComp)}${(s.competencies || []).map(c => opcao(c.name, `${c.name} (${formatMod(Number(c.level) || 0)})`, pr.hitComp === c.name))}`, 'Competência'))}
          ${campo('Maestria', sel('hitMastery', html`${opcao('', 'Nenhuma', !pr.hitMastery)}${(s.masteries || []).map(m => opcao(m.name, `${m.name} (${formatMod(getMasteryBonusFromLevel(m.level))})`, pr.hitMastery === m.name))}`, 'Maestria'))}
          ${campo('Bônus', num('hitBonus', pr.hitBonus, 'Bônus no acerto'))}
        </div>
      </fieldset>
      <fieldset class="sim-editor__grupo" data-tom="dano">
        <legend>${BW.ui.icone('explosao')} Dano / Cura</legend>
        <div class="sim-grade sim-grade--dano">
          ${campo('Dados', html`<input type="text" class="entrada sim-dados" value="${pr.dmgDice}" placeholder="2d6+1" data-acao-mudar="sim.fonte" data-arg="${u}|dmgDice|">`)}
          ${campo('Bônus', num('dmgBonus', pr.dmgBonus, 'Bônus no dano'))}
          ${campo('Elemento', html`<select class="entrada" data-acao-mudar="sim.fonte" data-arg="${u}|element|" aria-label="Elemento">${cru(simElementOptions(pr.element))}</select>`)}
        </div>
        ${chips('dmgAttrs')}
        <div class="sim-linha sim-ctrl ${fisico ? 'is-desligado' : ''}" title="${fisico ? 'Elemento físico não tem Controle Elemental' : `Controle Elemental de ${pr.element}: ${formatMod(ctrl)}`}">
          <span class="campo__rotulo">${BW.ui.icone('orbe')} Controle Elemental ${fisico ? '(físico: sem controle)' : `(${pr.element.split(' ')[0]} ${formatMod(ctrl)})`}</span>
          ${ok('ctrlHit', 'Soma no acerto', fisico)}
          ${ok('ctrlDmg', 'Soma no dano / efeito / cura / escudo', fisico)}
        </div>
        <div class="sim-linha">
          ${campo('Multiplica o dano total (+%)', num('dmgMultPct', pr.dmgMultPct, 'Multiplicador do dano total', 'placeholder="50"'))}
          <small class="sim-ajuda">Para buffs: aplicado no valor final, depois de somar dados e modificadores de toda a ação.</small>
        </div>
      </fieldset>
      <div class="sim-linha">
        ${campo('Custo PA', num('costPA', pr.costPA, 'Custo de PA', 'min="0"'))}
        ${campo('Custo MP', num('costMP', pr.costMP, 'Custo de MP', 'min="0"'))}
        ${ok('chargeWhenLinked', 'Cobrar o custo quando entrar como complemento')}
      </div>
      ${outros.length ? html`<fieldset class="sim-editor__grupo" data-tom="ligacao">
        <legend>${BW.ui.icone('link')} Sempre usar junto com</legend>
        <div class="sim-chips">${outros.map(o => html`<button type="button" class="sim-chip sim-chip--largo ${pr.links.includes(o.uid) ? 'is-ativo' : ''}" data-acao="sim.ligar" data-arg="${u}|${o.uid}" aria-pressed="${pr.links.includes(o.uid) ? 'true' : 'false'}">${o.obj.name}</button>`)}</div>
        <small class="sim-ajuda">Ao clicar em "Usar", estes entram juntos na ação (ex.: a espada e o encantamento dela).</small>
      </fieldset>` : ''}
      ${campo(src.group === 'weapons' ? 'Notas do item' : 'Descrição', html`<textarea class="entrada sim-editor__texto" rows="3" data-acao-mudar="sim.fonteTexto" data-arg="${u}">${texto}</textarea>`)}
    </div>`;
  };

  // A rolagem que a ação faria agora (acerto e dano), no topo da janela do perfil
  function previa(src) {
    const pr = getRollProfile(src);
    const s = playerSheet;
    const acerto = [...pr.hitAttrs.map(k => modDe(s, k)), pr.hitBonus].reduce((t, v) => t + (Number(v) || 0), 0);
    const dano = [pr.dmgDice, ...pr.dmgAttrs].filter(Boolean).join(' + ');
    return html`<p class="sim-ajuda">Acerto: 3d6 ${formatMod(acerto)}${pr.hitComp ? ` + ${pr.hitComp}` : ''}${pr.hitMastery ? ` + Maestria ${pr.hitMastery}` : ''}${dano ? ` · ${pr.mode === 'cura' ? 'Cura' : pr.mode === 'escudo' ? 'Escudo' : 'Dano'}: ${dano}${pr.dmgBonus ? ` ${formatMod(pr.dmgBonus)}` : ''} (${pr.element || SIM_PHYSICAL})` : ''}${pr.costPA || pr.costMP ? ` · Custo ${pr.costPA} PA${pr.costMP ? `, ${pr.costMP} MP` : ''}` : ''}</p>`;
  }

  T.editarPerfil = uid => {
    const src = findSimSource(uid);
    if (!src) { BW.ui.janela.fechar(ID_PERFIL); perfilUid = ''; return; }
    perfilUid = uid;
    const caixa = document.querySelector(`#${ID_PERFIL} .modal__corpo`);
    const rolagem = caixa ? caixa.scrollTop : 0;
    BW.ui.janela.abrir(ID_PERFIL, {
      titulo: `Rolagem de ${src.obj.name}`, icone: '✏️',
      corpo: html`${previa(src)}${T.editorFonte(src, getRollProfile(src), getSimSources())}`,
      rodape: html`<button type="button" class="btn btn--fantasma" data-acao="sim.perfilPadrao" data-arg="${uid}">${BW.ui.icone('restaurar')} Voltar ao perfil automático</button>
        <button type="button" class="btn btn--primario" data-acao="janela.fechar" data-arg="${ID_PERFIL}">${BW.ui.icone('ok')} Pronto</button>`,
      aoFechar: () => { perfilUid = ''; BW.ui.janela.fechar(ID_PERFIL); }
    });
    const nova = document.querySelector(`#${ID_PERFIL} .modal__corpo`);
    if (nova && rolagem) nova.scrollTop = rolagem;
  };

  // ------------------------------------------------------------------ rolagem livre
  T.rolagemLivre = () => {
    const s = playerSheet;
    const sups = (s.superiorElements || []).filter(x => x.name && x.name.trim());
    const costs = computeDynamicCosts();
    BW.ui.janela.abrir(ID_LIVRE, {
      titulo: 'Rolagem livre (3d6)', icone: '🎲',
      corpo: html`<p class="sim-ajuda">Para o que não é uma ação da ficha. Vantagem, Ponto Heroico, surpresa e os outros modificadores vêm do painel "Modificadores da rolagem".</p>
        <fieldset class="sim-editor__grupo">
          <legend>${BW.ui.icone('alvo')} Teste</legend>
          <div class="sim-grade sim-grade--3">
            ${campo('Atributo base', escolha('attrKey', ATRIBUTOS.map(k => opcao(k, `${k} (${s.attributes[k] ?? 5} → ${formatMod(modDe(s, k))})`, simState.attrKey === k))))}
            ${campo('Competência (perícia)', escolha('compIndex', html`${opcao(-1, 'Nenhuma (+0)', simState.compIndex < 0)}${s.competencies.map((c, i) => opcao(i, `${c.name} (+${c.level})`, simState.compIndex === i))}`, { tipo: 'num' }))}
            ${campo('Maestria de arma/item', escolha('masteryIndex', html`${opcao(-1, 'Nenhuma (+0)', simState.masteryIndex < 0)}${s.masteries.map((m, i) => opcao(i, `${m.name} (Nv ${m.level} → ${formatMod(getMasteryBonusFromLevel(m.level))})`, simState.masteryIndex === i))}`, { tipo: 'num' }))}
          </div>
        </fieldset>
        <fieldset class="sim-editor__grupo" data-tom="dano">
          <legend>${BW.ui.icone('explosao')} Dano</legend>
          <div class="sim-grade sim-grade--4">
            ${campo('Dados de dano', html`<input type="text" class="entrada sim-dados" value="${simState.damageDice}" placeholder="Ex: 2d8+2" data-acao-digitar="sim.campo" data-arg="${arg('damageDice')}">`)}
            ${campo('Atributo no dano', escolha('damageAttrKey', ATRIBUTOS.map(k => opcao(k, `${k} (${formatMod(modDe(s, k))})`, simState.damageAttrKey === k))))}
            ${campo('Elemento do golpe', escolha('damageElement', html`
              ${opcao('Físico / Neutro', 'Físico / Neutro', simState.damageElement === 'Físico / Neutro')}
              ${BASE_ELEMENTS_LIST.map(el => opcao(el.name, el.name, simState.damageElement === el.name))}
              ${sups.map(x => opcao(x.name, `${x.name} (Sup. ${formatMod(Number(x.control) || 0)})`, simState.damageElement === x.name))}`))}
            ${campo('Afinidade do alvo', escolha('targetAffinity', AFINIDADES.map(([v, r]) => opcao(v, r, simState.targetAffinity === v))))}
          </div>
        </fieldset>
        <fieldset class="sim-editor__grupo">
          <legend>${BW.ui.icone('raio')} Custo base</legend>
          <div class="sim-grade sim-grade--2">
            ${campo('PA', numero('basePA', simState.basePA, { min: 0, rotulo: 'Custo base de PA' }))}
            ${campo('MP', numero('baseMP', simState.baseMP, { min: 0, rotulo: 'Custo base de MP' }))}
          </div>
          ${costs.notes.length ? html`<p class="sim-regras">${costs.notes.join(' · ')}</p>` : ''}
        </fieldset>`,
      rodape: html`<button type="button" class="btn" data-acao="janela.fechar" data-arg="${ID_LIVRE}">Cancelar</button>
        <button type="button" class="btn btn--primario" data-acao="jogo.rolarLivre">${BW.ui.icone('dados')} Rolar 3d6 + dano</button>`
    });
  };

  // ------------------------------------------------------------------ redesenho e atalhos
  T.atualizar = () => {
    if (perfilUid && BW.ui.janela.aberta(ID_PERFIL)) T.editarPerfil(perfilUid);
  };
  T.abrirPainel = () => {
    BW.core.guardar.gravar(CHAVE_ABERTO, true);
    openTableModeView();
    const el = document.getElementById('jogo-mods');
    if (!el) return;
    BW.telas.fichaJogar.irAba('acoes', false);
    el.scrollIntoView({ block: 'start' });
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('sim.campo', (a, el, ev) => {
    const [nome, tipo, redesenha] = String(a).split('|');
    simState[nome] = tipo === 'check' ? el.checked : tipo === 'num' ? Number(el.value) : el.value;
    if (nome === 'reactionCount') simState.isReaction = true;
    if (nome === 'damageMultPct') simState[nome] = Number(el.value) || 0;
    saveSimState();
    if (redesenha && (!ev || ev.type === 'change')) simRerender();
  });
  A('jogo.modsAbrir', (_, el) => { BW.core.guardar.gravar(CHAVE_ABERTO, !el.closest('details').open); });
  A('jogo.condicao', v => { simState.advantageMode = v; saveSimState(); simRerender(); });
  A('jogo.afinidade', (el, alvo) => { simSetAffinity(el, alvo.value); simRerender(); });
  A('jogo.limparMods', () => {
    Object.assign(simState, {
      advantageMode: 'normal', bonusMisc: 0, useHeroPoint: false, arautoCritico: false, isSurpriseMelee: false, isSurpriseRanged: false,
      isAtaquePoderoso: false, isEcalATP: false, damageMultPct: 0, isReaction: false, reactionCount: 1, repeatCount: 0,
      aproveitamentoFraqueza: false, comboLinkActive: false
    });
    getSimAction().aff = {};
    saveSimState();
    simRerender();
  });
  A('jogo.rolagemLivre', () => T.rolagemLivre());
  A('jogo.rolarLivre', () => { BW.ui.janela.fechar(ID_LIVRE); execute3d6Simulation(); });
  A('jogo.editarPerfil', uid => T.editarPerfil(uid));
  A('sim.atrib', a => { const [u, c, k] = String(a).split('|'); toggleRollAttr(u, c, k); });
  A('sim.ligar', a => { const [u, o] = String(a).split('|'); toggleRollLink(u, o); });
  A('sim.fonte', (a, el) => { const [u, c, tipo] = String(a).split('|'); setRollField(u, c, tipo === 'check' ? el.checked : el.value); });
  A('sim.fonteNome', (u, el) => { setSimSourceText(u, 'name', el.value); simRerender(); });
  A('sim.fonteTexto', (u, el) => setSimSourceText(u, 'desc', el.value));
  A('sim.perfilPadrao', u => resetRollProfile(u));
})();
