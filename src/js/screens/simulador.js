// =========================================================================
// TELA: SIMULADOR DE ROLAGENS, DANO & CUSTOS (3d6)
//   BW.telas.simulador.render()                 desenha a tela (renderDiceSimulatorView repassa)
//   BW.telas.simulador.editorFonte(src, pr, lista)  editor "por dentro" de uma arma/habilidade
//
// Regras e estado: legacy/simulator.js (simState, execute3d6Simulation,
// computeDynamicCosts…) e legacy/simskills.js (Arsenal, perfis de rolagem,
// Ação Montada, executeSimAction). Efeitos & Condições: o mesmo bloco da Ficha.
// Campos do simState gravam por nome: data-arg="campo|tipo|redesenha"
//   tipo: num | check | (texto)   redesenha: 1 = redesenha ao confirmar (change)
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const $ = id => document.getElementById(id);
  const T = BW.telas.simulador = {};
  const ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const AFINIDADES = [
    ['Fraqueza', 'Fraqueza (1.5x)'], ['Neutro', 'Neutro (1.0x)'], ['Meia-Resistência', 'Meia-Resist. (0.75x)'],
    ['Resistência (Re)', 'Resistência (0.5x)'], ['Resistência Superior (Rs)', 'Resist. Sup. (0.25x)'],
    ['Nulificação (Nl)', 'Nulificação (0x)'], ['Absorção (Ab)', 'Absorção (Cura)']
  ];
  const modDe = (s, k) => calcBitsWorldModifier(s.attributes[k] ?? 5);

  // ------------------------------------------------------------------ peças
  const janela = (titulo, corpo, { dica = '', acoes = '', tom = '', classe = '' } = {}) => html`<section class="janela sim-janela ${classe}" ${tom ? html`data-tom="${tom}"` : ''}>
    <h3 class="janela__titulo"><span>${BW.ui.rotulo(titulo)}${dica ? html` <span class="janela__dica">${dica}</span>` : ''}</span>${acoes ? html`<span class="janela__acoes">${acoes}</span>` : ''}</h3>
    <div class="janela__corpo sim-janela__corpo">${corpo}</div>
  </section>`;
  const campo = (rotulo, controle, classe = '') => html`<label class="campo ${classe}"><span class="campo__rotulo">${rotulo}</span>${controle}</label>`;
  const opcao = (valor, rotulo, sel) => html`<option value="${valor}" ${sel ? 'selected' : ''}>${rotulo}</option>`;
  const arg = (nome, tipo = '', redesenha = false) => `${nome}|${tipo}|${redesenha ? 1 : ''}`;
  const escolha = (nome, opcoes, { tipo = '', redesenha = false } = {}) => html`<select class="entrada" data-acao-mudar="sim.campo" data-arg="${arg(nome, tipo, redesenha)}">${opcoes}</select>`;
  const numero = (nome, valor, { redesenha = false, min = '', max = '' } = {}) => html`<input type="number" class="entrada sim-num" value="${valor}" ${min !== '' ? html`min="${min}"` : ''} ${max !== '' ? html`max="${max}"` : ''}
    data-acao-digitar="sim.campo" ${redesenha ? html`data-acao-mudar="sim.campo"` : ''} data-arg="${arg(nome, 'num', redesenha)}">`;
  const marca = (nome, rotulo, { redesenha = false, dica = '' } = {}) => html`<label class="marca" ${dica ? html`title="${dica}"` : ''}>
    <input type="checkbox" ${simState[nome] ? 'checked' : ''} data-acao-mudar="sim.campo" data-arg="${arg(nome, 'check', redesenha)}"> <span>${rotulo}</span></label>`;

  // ------------------------------------------------------------------ status do personagem
  function status(s) {
    const atp = (s.vitals.extraBars || []).find(b => (b.name || '').toUpperCase() === 'ATP');
    const v = s.vitals;
    return html`<section class="sim-status">
      <div class="sim-status__linha">
        <div class="sim-status__nome"><span class="campo__rotulo">Personagem</span><strong>${s.info.name || 'Sem Nome'} <em>Nv ${s.info.level}</em></strong></div>
        <div class="sim-status__vitais">
          <span class="chip chip--perigo">${BW.ui.icone('coracao')} HP ${v.hpCur}/${v.hpMax}</span>
          <span class="chip chip--mp">${BW.ui.icone('gota')} MP ${v.mpCur}/${v.mpMax}</span>
          <span class="chip chip--pa">${BW.ui.icone('raio')} PA ${v.paCur}/${v.paMax}</span>
          ${atp ? html`<span class="chip chip--bonus">${BW.ui.icone('raca')} ATP ${atp.cur}/${atp.max}</span>` : ''}
          <span class="chip chip--ouro">${BW.ui.icone('mestre')} Heroico ${v.heroPoints}</span>
          <span class="chip">${BW.ui.icone('restaurar')} Rodada #${simState.roundNumber}</span>
        </div>
        <div class="sim-status__acoes">
          <button type="button" class="btn btn--pequeno" data-acao="sim.rodada">${BW.ui.icone('proximo')} Próxima rodada (+${v.paRegen} PA)</button>
          <button type="button" class="btn btn--pequeno" data-acao="sim.paInicial" title="Voltar o PA atual ao PA inicial">↺ PA inicial (${v.paInit})</button>
          <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="sim.ficha">${BW.ui.icone('pergaminho')} Voltar à Ficha</button>
        </div>
      </div>
      ${BW.ui.efeitos.bloco(s)}
    </section>`;
  }

  // ------------------------------------------------------------------ Ação Montada
  function acaoMontada() {
    const act = computeSimAction();
    const a = getSimAction();
    if (!act) {
      return janela('⚔️ Ação Montada', html`<p class="sim-ajuda">Clique em <strong>${BW.ui.icone('alvo')} Usar</strong> numa arma ou habilidade do Arsenal. Use <strong>＋🔗</strong> para juntar outras (ex.: técnica + espada + encantamento da espada).</p>`, { tom: 'ouro' });
    }
    const modo = SIM_MODES[act.mode];
    const opcoesAf = sel => Object.keys(SIM_AFFINITY_MULT).map(k => opcao(k, `${k} (${SIM_AFFINITY_MULT[k] === -1 ? 'cura' : SIM_AFFINITY_MULT[k] + 'x'})`, sel === k));
    const rotuloDano = act.mode === 'cura' ? '💚 Cura' : act.mode === 'escudo' ? '🛡️ Escudo' : act.mode === 'teste' ? '🎯 Só teste' : '💥 Dano';
    return janela(`⚔️ Ação Montada • ${modo.icon} ${modo.label}`, html`
      <div class="sim-combo">${act.parts.map((p, i) => html`<span class="sim-combo__parte ${i === 0 ? 'is-principal' : ''}">
          ${i === 0 ? '🎯' : '🔗'} ${p.obj.name}
          ${i > 0 ? html`<button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="sim.juntar" data-arg="${p.uid}" title="Tirar da ação" aria-label="Tirar ${p.obj.name} da ação">✕</button>` : ''}
        </span>${i < act.parts.length - 1 ? html`<span class="sim-combo__mais" aria-hidden="true">+</span>` : ''}`)}</div>
      <div class="sim-grade sim-grade--2">
        <div class="sim-caixa" data-tom="azul">
          <strong>${BW.ui.icone('alvo')} Acerto: 3d6 ${formatMod(act.hitMod)}</strong>
          <span>${act.hitTerms.length ? act.hitTerms.map(t => `${formatMod(t.v)} ${t.label}`).join(' • ') : 'sem modificadores'}</span>
        </div>
        <div class="sim-caixa" data-tom="dano">
          <strong>${rotuloDano}</strong>
          ${act.mode === 'teste' ? html`<span>—</span>` : act.dmgComps.length
            ? act.dmgComps.map(d => html`<span>${simElementIcon(d.element)} ${d.src.obj.name}: ${d.dice || '0'}${d.flat ? ` ${formatMod(d.flat)}` : ''}</span>`)
            : html`<span>sem dados de dano</span>`}
          ${act.mode !== 'teste' && act.buffMults.length ? html`<span class="sim-caixa__mult">${act.buffMults.map(b => `×${+b.mult.toFixed(3)} ${b.label}`).join(' • ')} (no total)</span>` : ''}
        </div>
      </div>
      ${act.mode === 'ataque' && act.elements.length ? html`<div class="sim-linha">
        <span class="campo__rotulo">Afinidade do alvo</span>
        ${act.elements.map(el => html`<label class="sim-afinidade">${simElementIcon(el)} ${el.split(' ')[0]}
          <select class="entrada entrada--mini" data-acao-mudar="sim.afinidade" data-arg="${el}" aria-label="Afinidade do alvo em ${el}">${opcoesAf(a.aff[el] || 'Neutro')}</select></label>`)}
      </div>` : ''}
      <div class="sim-linha sim-linha--fim">
        <span class="sim-custo">${BW.ui.icone('raio')} Custo base: ${act.pa} PA • ${act.mpc} MP <small>(repetição, reação e vantagens na calculadora abaixo)</small></span>
        <button type="button" class="btn btn--primario" data-acao="sim.rolarAcao">${BW.ui.icone('dados')} Rolar ação</button>
      </div>`, { tom: 'ouro', acoes: html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="sim.limpar">Limpar</button>` });
  }

  // ------------------------------------------------------------------ Arsenal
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
        ${campo('Tipo de uso', sel('mode', Object.entries(SIM_MODES).map(([k, m]) => html`<option value="${k}" ${pr.mode === k ? 'selected' : ''} title="${m.hint}">${m.icon} ${m.label}</option>`), 'Tipo de uso'))}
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
      <div class="sim-linha sim-linha--fim">
        <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="sim.perfilPadrao" data-arg="${u}">↺ Voltar ao perfil automático</button>
        <button type="button" class="btn btn--pequeno btn--primario" data-acao="sim.editar" data-arg="${u}">✓ Pronto</button>
      </div>
    </div>`;
  };

  function arsenal() {
    const fontes = getSimSources();
    const a = getSimAction();
    if (!fontes.length) return janela('📚 Arsenal do Personagem', html`<p class="sim-ajuda">Nenhuma arma, técnica, magia ou habilidade na ficha ainda. Cadastre na Ficha e elas aparecem aqui automaticamente.</p>`);
    return janela(`📚 Arsenal do Personagem`, html`<div class="sim-arsenal bw-keep-scroll">
      ${SIM_GROUPS.map(g => {
        const lista = fontes.filter(x => x.group === g.key);
        if (!lista.length) return '';
        return html`<div class="sim-grupo">
          <h4 class="sim-grupo__titulo">${g.icon} ${g.label} <span class="janela__conta">${lista.length}</span></h4>
          ${lista.map(src => {
            const pr = getRollProfile(src);
            const principal = a.main === src.uid;
            const junto = a.links.includes(src.uid);
            const aberto = simEditingUid === src.uid;
            const descAberta = simOpenDescUid === src.uid;
            const texto = src.group === 'weapons' ? (src.obj.notes || '') : (src.obj.desc || '');
            return html`<div class="sim-fonte ${principal ? 'is-principal' : junto ? 'is-junto' : ''}" data-sim-src="${String(src.obj.name).toLowerCase()}">
              <div class="sim-fonte__topo">
                <span class="sim-fonte__icone">${cru(renderIconHTML(src.obj.icon, g.icon, 22))}</span>
                <div class="sim-fonte__textos">
                  <div class="sim-fonte__nome">${src.obj.name}${src.obj.rank ? html` <em>${src.obj.rank}</em>` : ''}${principal ? html` <b class="sim-tag">Principal</b>` : junto ? html` <b class="sim-tag sim-tag--junto">Junto</b>` : ''}</div>
                  <div class="sim-fonte__resumo">${SIM_MODES[pr.mode].icon} ${cru(simProfileSummary(src, pr))}</div>
                </div>
                <div class="sim-fonte__botoes">
                  <button type="button" class="btn btn--pequeno btn--primario" data-acao="sim.usar" data-arg="${src.uid}" title="Usar como ação principal">${BW.ui.icone('alvo')} Usar</button>
                  <button type="button" class="btn btn--pequeno btn--icone ${junto ? 'is-ativo' : ''}" data-acao="sim.juntar" data-arg="${src.uid}" title="Juntar à ação atual" aria-label="Juntar ${src.obj.name} à ação" aria-pressed="${junto ? 'true' : 'false'}">＋🔗</button>
                  <button type="button" class="btn btn--pequeno btn--icone ${aberto ? 'is-ativo' : ''}" data-acao="sim.editar" data-arg="${src.uid}" title="Editar por dentro" aria-label="Editar ${src.obj.name}" aria-expanded="${aberto ? 'true' : 'false'}">${BW.ui.icone('lapis')}</button>
                  ${texto ? html`<button type="button" class="btn btn--pequeno btn--icone ${descAberta ? 'is-ativo' : ''}" data-acao="sim.descricao" data-arg="${src.uid}" title="Ver descrição" aria-label="Ver descrição de ${src.obj.name}" aria-expanded="${descAberta ? 'true' : 'false'}">${BW.ui.icone('livro')}</button>` : ''}
                </div>
              </div>
              ${descAberta && !aberto ? html`<p class="sim-fonte__desc">${texto}</p>` : ''}
              ${aberto ? T.editorFonte(src, pr, fontes) : ''}
            </div>`;
          })}
        </div>`;
      })}
    </div>`, { acoes: html`<input type="search" class="entrada entrada--mini sim-filtro" placeholder="🔍 filtrar…" aria-label="Filtrar o arsenal" data-acao-digitar="sim.filtrar">`, classe: 'sim-janela--arsenal' });
  }

  // ------------------------------------------------------------------ rolagem livre, dano, custos
  function rolagemLivre(s) {
    return janela('🎲 Teste oficial 3d6 (puxando da Ficha)', html`
      <div class="sim-grade sim-grade--3">
        ${campo('Atributo base', escolha('attrKey', ATRIBUTOS.map(k => opcao(k, `${k} (${s.attributes[k] ?? 5} → ${formatMod(modDe(s, k))})`, simState.attrKey === k)), { redesenha: true }))}
        ${campo('Competência (perícia)', escolha('compIndex', html`${opcao(-1, 'Nenhuma (+0)', simState.compIndex < 0)}${s.competencies.map((c, i) => opcao(i, `${c.name} (+${c.level})`, simState.compIndex === i))}`, { tipo: 'num', redesenha: true }))}
        ${campo('Maestria de arma/item', escolha('masteryIndex', html`${opcao(-1, 'Nenhuma (+0)', simState.masteryIndex < 0)}${s.masteries.map((m, i) => opcao(i, `${m.name} (Nv ${m.level} → ${formatMod(getMasteryBonusFromLevel(m.level))})`, simState.masteryIndex === i))}`, { tipo: 'num', redesenha: true }))}
      </div>
      <div class="sim-grade sim-grade--3">
        ${campo('Condição de rolagem', escolha('advantageMode', html`${opcao('normal', 'Normal (3d6)', simState.advantageMode === 'normal')}${opcao('advantage', 'Vantagem (2x 3d6, maior)', simState.advantageMode === 'advantage')}${opcao('disadvantage', 'Desvantagem (2x 3d6, menor)', simState.advantageMode === 'disadvantage')}`))}
        ${campo('Bônus / penalidade extra', numero('bonusMisc', simState.bonusMisc))}
        <div class="sim-pilha">
          ${marca('useHeroPoint', '👑 Ponto Heroico (3d6 = 6, 6, 5)', { redesenha: true })}
          ${marca('arautoCritico', '⚔️ Arauto do Crítico (17–18)')}
        </div>
      </div>`, { dica: 'Crítico: 18 (ou 17+ com Arauto)' });
  }

  function calculadoraDano(s) {
    const sups = (s.superiorElements || []).filter(x => x.name && x.name.trim());
    const nv5 = (Number(s.info.level) || 1) >= 5;
    return janela('💥 Calculadora de dano, surpresa & resistência elemental', html`
      <div class="sim-grade sim-grade--4">
        ${campo('Dados de dano', html`<input type="text" class="entrada sim-dados" value="${simState.damageDice}" placeholder="Ex: 2d8+2" data-acao-digitar="sim.campo" data-arg="${arg('damageDice')}">`)}
        ${campo('Atributo no dano', escolha('damageAttrKey', ['FOR', 'DES', 'INT', 'MEN', 'VIT', 'AGI', 'CON', 'SOR'].map(k => opcao(k, `${k} (${formatMod(modDe(s, k))})`, simState.damageAttrKey === k))))}
        ${campo('Elemento do golpe', escolha('damageElement', html`
          ${opcao('Físico / Neutro', 'Físico / Neutro', simState.damageElement === 'Físico / Neutro')}
          ${BASE_ELEMENTS_LIST.map(el => opcao(el.name, `${el.icon} ${el.name}`, simState.damageElement === el.name))}
          ${sups.map(x => opcao(x.name, `${iconText(x.icon, '💠')} ${x.name} (Sup. ${formatMod(Number(x.control) || 0)})`, simState.damageElement === x.name))}`, { redesenha: true }))}
        ${campo('Afinidade do alvo', escolha('targetAffinity', AFINIDADES.map(([v, r]) => opcao(v, r, simState.targetAffinity === v))))}
      </div>
      <div class="sim-marcas">
        ${marca('isSurpriseMelee', '🗡️ Surpresa corpo a corpo (1.5x)')}
        ${marca('isSurpriseRanged', '🏹 Surpresa à distância (1.25x)')}
        ${marca('isAtaquePoderoso', `💪 Ataque Poderoso (+${nv5 ? 8 : 5} dano / −2 acerto • só no 1º golpe)`, { dica: 'Vantagem de Luta. Soma no dano antes dos multiplicadores. Vale só no primeiro golpe: desmarca sozinho depois da rolagem.' })}
        ${marca('isEcalATP', '🧬 ATP E-Cal (+3 dano final • 2–3 ATP)', { redesenha: true })}
        <label class="sim-mult" title="Buff que multiplica o dano total (aplicado no valor final). Vale também para a Ação Montada.">
          <span>✖️ Multiplicador extra</span>${numero('damageMultPct', Number(simState.damageMultPct) || 0, { redesenha: true })}<span>%</span>
        </label>
      </div>`, { tom: 'dano' });
  }

  function custos(costs) {
    return janela('⚡ Calculadora automática de custos (PA / MP / ATP)', html`
      <div class="sim-grade sim-grade--4">
        ${campo('Custo base PA', numero('basePA', simState.basePA, { redesenha: true, min: 0 }))}
        ${campo('Custo base MP', numero('baseMP', simState.baseMP, { redesenha: true, min: 0 }))}
        ${campo('Repetições na rodada', numero('repeatCount', simState.repeatCount, { redesenha: true, min: 0, max: 10 }))}
        ${campo('Nº da reação', numero('reactionCount', simState.reactionCount, { redesenha: true, min: 1, max: 10 }))}
      </div>
      <div class="sim-marcas">
        ${marca('isReaction', '🛡️ É uma reação', { redesenha: true })}
        ${marca('aproveitamentoFraqueza', '🎯 Aproveitamento de Fraquezas (−1 PA)', { redesenha: true })}
        ${marca('comboLinkActive', '🔗 Combo Link (−1 PA)', { redesenha: true })}
      </div>
      ${costs.notes.length ? html`<p class="sim-regras">Regras aplicadas: ${costs.notes.join(' | ')}</p>` : ''}
      <div class="sim-linha">
        <button type="button" class="btn btn--primario sim-rolar" data-acao="sim.rolarLivre">${BW.ui.icone('dados')} Rolar 3d6 + calcular dano</button>
        <button type="button" class="btn" data-acao="sim.custo">${BW.ui.icone('raio')} Descontar ${costs.finalPA} PA, ${costs.finalMP} MP${costs.finalATP ? `, ${costs.finalATP} ATP` : ''}${simState.useHeroPoint ? ', 1 Heroico' : ''} da Ficha</button>
      </div>`, { dica: html`Total: ${costs.finalPA} PA • ${costs.finalMP} MP${costs.finalATP ? ` • ${costs.finalATP} ATP` : ''}` });
  }

  // ------------------------------------------------------------------ resultado e histórico
  function resultado(ultimo, anim) {
    if (!ultimo) {
      return html`<div class="sim-vazio"><span aria-hidden="true">${BW.ui.icone('dados')}</span><strong>Pronto para rolar</strong>
        <p>Clique em "Rolar 3d6 + calcular dano", ou no 🎲 de qualquer atributo, perícia ou magia da sua Ficha.</p></div>`;
    }
    const l = ultimo;
    const estado = anim ? 'rolando' : 'parado';
    const rotuloDano = l.mode === 'cura' ? 'Cura' : l.mode === 'escudo' ? 'Escudo' : l.mode === 'teste' ? 'Sem dano' : `Dano final (${l.targetAffinity})`;
    const valorDano = l.mode === 'teste' ? '—' : l.mode === 'cura' ? `+${l.finalDamage}` : l.mode === 'escudo' ? `🛡️ ${l.finalDamage}` : l.finalDamage < 0 ? `Cura ${Math.abs(l.finalDamage)}` : l.finalDamage;
    const tomDano = l.mode === 'cura' || l.finalDamage < 0 ? 'cura' : l.mode === 'escudo' ? 'escudo' : 'dano';
    return html`<div class="sim-resultado" data-estado="${l.isCritSuccess ? 'critico' : l.isCritFail ? 'falha' : ''}">
      <p class="sim-resultado__rotulo">${l.label} • ${l.time}</p>
      <div class="bandeja" id="sim-dice-test">${cru(l.dice.map(d => BW.ui.dados.html(6, d, { estado })).join(''))}</div>
      ${(l.dmgFaces || []).length ? html`<span class="campo__rotulo sim-resultado__dano">Dados de dano</span>
        <div class="bandeja" id="sim-dice-dmg">${cru(l.dmgFaces.map(f => BW.ui.dados.html(f.s, f.v, { estado, tom: 'dano', tamanho: 'p', negativo: f.neg })).join(''))}</div>` : ''}
      <div id="sim-result-details" class="sim-resultado__detalhes ${anim ? 'is-escondido' : ''}">
        ${l.isCritSuccess ? html`<p class="rolagem__selo" data-tom="ouro">${BW.ui.icone('brilho')} Acerto crítico! (dano 1.5x)</p>` : ''}
        ${l.isCritFail ? html`<p class="rolagem__selo" data-tom="perigo">${BW.ui.icone('caveira')} Falha crítica!</p>` : ''}
        ${l.altInfo ? html`<p class="rolagem__nota">${l.altInfo}</p>` : ''}
        <div class="rolagem__totais">
          <div class="rolagem__total"><span>Resultado do teste</span><strong>${l.totalTest}</strong></div>
          <div class="rolagem__total" data-tom="${tomDano}"><span>${rotuloDano}</span><strong>${valorDano}</strong></div>
        </div>
        ${(l.dmgParts || []).length > 1 ? html`<div class="sim-partes">${l.dmgParts.map(p => html`<div><span>${p.icon} ${p.element.split(' ')[0]}${p.affinity !== 'Neutro' ? html` <em>${p.affinity}</em>` : ''}</span><strong>${p.final}</strong></div>`)}</div>` : ''}
        ${l.testBreakdown ? html`<p class="sim-conta">Teste: ${l.testBreakdown}</p>` : ''}
        <p class="sim-conta">Detalhe do dano: ${l.dmgBreakdown} | Custo: ${l.costs.finalPA} PA, ${l.costs.finalMP} MP${l.costs.finalATP ? `, ${l.costs.finalATP} ATP` : ''}</p>
      </div>
    </div>`;
  }

  function historico() {
    const h = simState.history;
    return janela(`📜 Histórico da sessão`, h.length
      ? html`<ol class="sim-historico bw-keep-scroll">${h.map(x => html`<li>
          <div><strong>${x.label}</strong><small>[${x.dice.join('+')}] • Dano: ${x.finalDamage}</small></div>
          <span class="sim-historico__total">${x.totalTest}</span></li>`)}</ol>`
      : html`<p class="sim-ajuda">Nenhuma rolagem registrada nesta sessão.</p>`,
    { acoes: h.length ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="sim.limparHistorico">Limpar</button>` : '', dica: html`<span class="janela__conta">${h.length}</span>` });
  }

  // ------------------------------------------------------------------ desenho
  T.render = () => {
    setHeaderIcon('🎲');
    $('current-section-title').textContent = 'Simulador de Rolagens, Dano & Custos — 3d6';
    $('current-section-subtitle').textContent = 'Puxa atributos, perícias, maestrias, vantagens e calcula PA/MP/ATP e dano elemental automaticamente';
    $('subcategory-tabs').classList.add('hidden');
    $('header-actions-bar').classList.add('hidden');
    const s = playerSheet;
    const costs = computeDynamicCosts();
    const ultimo = simState.history[0] || null;
    const anim = !!(simAnimatePending && ultimo);
    simAnimatePending = false;
    const temAcao = !!computeSimAction();
    $('content-area').innerHTML = String(html`<div class="sim">
      ${status(s)}
      <div class="sim-colunas">
        <div class="sim-coluna">
          ${acaoMontada()}
          ${arsenal()}
          <p class="sim-divisor">${BW.ui.icone('dados')} Rolagem livre &amp; modificadores da rodada</p>
          ${rolagemLivre(s)}
          ${calculadoraDano(s)}
          ${custos(costs)}
        </div>
        <div class="sim-coluna sim-coluna--fixa">
          <div class="sim-atalhos" role="toolbar" aria-label="Rolar">
            ${temAcao ? html`<button type="button" class="btn btn--primario" data-acao="sim.rolarAcao">${BW.ui.icone('dados')} Rolar Ação Montada</button>` : html`<span class="sim-ajuda">${BW.ui.icone('alvo')} Escolha uma ação no Arsenal (botão "Usar")</span>`}
            <button type="button" class="btn btn--pequeno" data-acao="sim.rolarLivre">${BW.ui.icone('dados')} Rolagem livre</button>
            <button type="button" class="btn btn--pequeno" data-acao="sim.custo" title="Descontar da ficha os custos calculados">${BW.ui.icone('raio')} −${costs.finalPA} PA • −${costs.finalMP} MP</button>
            <button type="button" class="btn btn--pequeno" data-acao="sim.rodada">${BW.ui.icone('proximo')} Rodada</button>
          </div>
          ${janela('🏆 Resultado da rolagem', resultado(ultimo, anim), { tom: 'ouro', classe: 'sim-janela--resultado' })}
          ${historico()}
        </div>
      </div>
    </div>`);
    if (anim) animateSimulatorDice();
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('sim.campo', (a, el, ev) => {
    const [nome, tipo, redesenha] = String(a).split('|');
    simState[nome] = tipo === 'check' ? el.checked : tipo === 'num' ? Number(el.value) : el.value;
    if (nome === 'reactionCount') simState.isReaction = true;
    if (nome === 'damageMultPct') simState[nome] = Number(el.value) || 0;
    saveSimState();
    if (redesenha && (!ev || ev.type === 'change')) T.render();
  });
  A('sim.rodada', () => advanceSimulatorRound());
  A('sim.paInicial', () => { resetSheetPAInit(); T.render(); });
  A('sim.ficha', () => openCharacterSheetView());
  A('sim.limpar', () => simClearAction());
  A('sim.afinidade', (el, alvo) => simSetAffinity(el, alvo.value));
  A('sim.rolarAcao', () => executeSimAction());
  A('sim.rolarLivre', () => execute3d6Simulation());
  A('sim.custo', () => applyCalculatedCostsToSheet());
  A('sim.limparHistorico', () => { simState.history = []; saveSimState(); T.render(); });
  A('sim.filtrar', (_, el) => filterSimSources(el.value));
  A('sim.usar', uid => simUseAsMain(uid));
  A('sim.juntar', uid => simToggleActionLink(uid));
  A('sim.editar', uid => toggleSimEditor(uid));
  A('sim.descricao', uid => toggleSimDesc(uid));
  A('sim.atrib', a => { const [u, c, k] = String(a).split('|'); toggleRollAttr(u, c, k); });
  A('sim.ligar', a => { const [u, o] = String(a).split('|'); toggleRollLink(u, o); });
  A('sim.fonte', (a, el) => { const [u, c, tipo] = String(a).split('|'); setRollField(u, c, tipo === 'check' ? el.checked : el.value); });
  A('sim.fonteNome', (u, el) => { setSimSourceText(u, 'name', el.value); simRerender(); });
  A('sim.fonteTexto', (u, el) => setSimSourceText(u, 'desc', el.value));
  A('sim.perfilPadrao', u => resetRollProfile(u));
})();
