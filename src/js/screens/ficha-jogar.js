// =========================================================================
// FICHA — MODO JOGAR (UI/UX 2.1; substitui o antigo Modo Mesa, #mesa)
// Tela de sessão: nada é campo de texto. Barras de tocar (Dano / Cura /
// Definir), efeitos, Porta da Morte, ações como cartas com "Usar" e
// "Usar com…", testes num toque, itens e o histórico da sessão numa coluna.
// Celular (2.6): faixa fixa (retrato, HP/MP/PA, efeitos), abas deslizantes
// (Ações, Perícias, Itens, Status, Histórico) e o botão flutuante "Rolar".
//
//   BW.telas.fichaJogar.html(s)   desenhado por BW.telas.ficha.render
//   BW.telas.fichaJogar.depois()  liga as abas do celular depois de desenhar
//   BW.telas.fichaJogar.irAba(id) abre uma aba (no computador, rola até a parte)
//   BW.telas.fichaJogar.atualizarFaixa()  HP/MP/PA da faixa sem redesenhar
//
// As regras continuam onde estavam: rollSimSourceInPlace / executeSimAction
// (simskills.js), quickRollAttribute / quickRollSocial / quickRollCompetency,
// advanceSimulatorRound, applyCalculatedCostsToSheet, tableRollInitiative.
// Modificadores da rolagem, afinidade do alvo, editar o perfil de uma ação e a
// rolagem livre (o antigo Simulador): screens/jogar-ajustes.js.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const C = BW.ui.c;
  const J = BW.telas.fichaJogar = {};
  const num = v => Number(v) || 0;

  const ATRIBUTOS = ['FOR', 'VIT', 'AGI', 'DES', 'INT', 'MEN', 'CON', 'SOR'];
  const SOCIAIS = [['Labia', 'Lábia'], ['Enganacao', 'Enganação'], ['Intimidacao', 'Intimidação'], ['Aparencia', 'Aparência'], ['Psique', 'Psique']];
  const GRUPOS = [
    ['weapons', 'Ataques & Armas', 'espadas'], ['techniques', 'Técnicas', 'espada'], ['spells', 'Magias', 'orbe'],
    ['classSkills', 'Classe', 'emblema'], ['raceSkills', 'Raça', 'raca'], ['sourceSkills', 'Fontes', 'brilho']
  ];
  const ID_COM = 'bw-usar-com-modal';

  // ---- Cabeça compacta ----
  function cabeca(s) {
    const v = s.vitals;
    const chip = (rotulo, valor, tom = '') => html`<span class="jogo-chip" ${tom ? html`data-tom="${tom}"` : ''}><small>${rotulo}</small><b>${valor}</b></span>`;
    return html`<section class="janela jogo-cabeca">
      <div class="jogo-cabeca__texto">
        <h2 class="jogo-cabeca__nome">${s.info.name || 'Sem nome'}</h2>
        <p class="jogo-cabeca__linha">Nv ${s.info.level || 1} · ${[s.info.race, s.info.subrace, s.info.mainClass].filter(Boolean).join(' · ') || 'Raça e classe não definidas'}</p>
      </div>
      <div class="jogo-cabeca__chips">
        ${chip('DEF', v.def)} ${chip('ESQ', v.esq)} ${chip('PP', v.pp)} ${chip('Desl.', v.speed || '—')} ${chip('Herói', num(v.heroPoints), 'heroi')}
      </div>
    </section>`;
  }

  // ---- Arte do personagem: grande, no centro da tela (2.4) ----
  function arte(s) {
    const img = sanitizeImageSrc(s.portrait) || sanitizeImageSrc(s.token);
    const nome = s.info.name || 'Sem nome';
    return html`<figure class="jogo-arte">
      ${img
        ? html`<img class="jogo-arte__img" src="${img}" alt="Arte de ${nome}">`
        : html`<div class="jogo-arte__vazio">
            ${BW.ui.icone('personagem')}
            <figcaption>Sem arte do personagem</figcaption>
            <button type="button" class="btn btn--pequeno btn--fantasma no-print" data-acao="ficha.modo" data-arg="editar">${BW.ui.icone('imagem')} Pôr arte no modo Editar</button>
          </div>`}
    </figure>`;
  }

  // ---- Vitais, rodada, Porta da Morte e efeitos ----
  function vitais(s) {
    const v = s.vitals;
    const P = BW.telas.ficha.partes;
    const custos = computeDynamicCosts();
    const temCusto = custos.finalPA || custos.finalMP || custos.finalATP;
    return html`<section id="sheet-sec-vitals" class="janela jogo-vitais" data-jogo-aba="status" aria-label="Status">
      <h3 class="janela__titulo">Vitais</h3>
      <div class="janela__corpo jogo-vitais__corpo">
        ${P.vital({ tipo: 'hp', rotulo: 'HP', cur: v.hpCur, max: v.hpMax, chips: [-10, -5, -1, 1, 5, 10], chaveMax: 'vitals.hpMax' })}
        ${P.vital({ tipo: 'mp', rotulo: 'MP', cur: v.mpCur, max: v.mpMax, chips: [-10, -5, -1, 1, 5, 10], chaveMax: 'vitals.mpMax' })}
        ${P.vital({ tipo: 'pa', rotulo: 'PA', cur: v.paCur, max: v.paMax, chips: [-2, -1, 1, 2], chaveMax: 'vitals.paMax' })}
        ${(v.extraBars || []).map((b, i) => P.barraExtra(b, i))}
        <div class="jogo-rapidos no-print">
          <button type="button" class="btn" data-acao="jogo.rodada" title="Próxima rodada: soma o PA Regen e passa os efeitos">${BW.ui.icone('proximo')} Rodada (+${num(v.paRegen) || 4} PA)</button>
          <button type="button" class="btn" data-acao="jogo.iniciativa" title="3d6 + AGI (+ Reflexos, classe e efeitos)">${BW.ui.icone('bandeira')} Iniciativa</button>
          <button type="button" class="btn" data-acao="jogo.paInicial" title="Voltar o PA atual ao PA inicial (começo do combate)">${BW.ui.icone('restaurar')} PA inicial (${num(v.paInit)})</button>
          <button type="button" class="btn" data-acao="jogo.custo" ${temCusto ? '' : 'disabled'} title="Desconta da ficha o custo da última ação">${BW.ui.icone('raio')} <span class="jogo-custo"><span>Custo:</span> <span>−${custos.finalPA} PA · −${custos.finalMP} MP${custos.finalATP ? ` · −${custos.finalATP} ATP` : ''}</span></span></button>
        </div>
        <div id="sheet-death-door" class="ficha-morte">${cru(bwDeathBoxInner(s))}</div>
        ${BW.ui.efeitos.bloco(s)}
      </div>
    </section>`;
  }

  // ---- Ações como cartas ----
  function detalhes(src) {
    const pr = getRollProfile(src);
    return [src.obj.rank ? `Rank ${src.obj.rank}` : '', pr.costPA ? `${pr.costPA} PA` : '', pr.costMP ? `${pr.costMP} MP` : '', pr.dmgDice || '', pr.links.length ? `+${pr.links.length} junto` : ''].filter(Boolean).join(' · ');
  }
  function carta(src) {
    const pr = getRollProfile(src);
    const modo = SIM_MODES[pr.mode] || {};
    const det = detalhes(src);
    return html`<article class="carta" data-modo="${pr.mode || ''}">
      <div class="carta__topo">
        <span class="carta__icone">${src.obj.icon ? cru(renderIconHTML(src.obj.icon, '⚔️', 24)) : BW.ui.rotulo(modo.icon || '🎲')}</span>
        <div class="carta__texto">
          <b class="carta__nome">${BW.codex.link(src.obj.name)}</b>
          ${det ? html`<small class="carta__info">${det}</small>` : ''}
        </div>
      </div>
      ${src.obj.desc || src.obj.notes ? html`<p class="carta__desc">${src.obj.desc || src.obj.notes}</p>` : ''}
      <div class="carta__acoes no-print">
        <button type="button" class="btn btn--primario btn--pequeno" data-acao="jogo.usar" data-arg="${src.uid}" title="Rola, calcula o dano e registra no histórico">${BW.ui.icone('dados')} Usar</button>
        <button type="button" class="btn btn--pequeno" data-acao="jogo.usarCom" data-arg="${src.uid}" title="Juntar com outras ações (ex.: técnica + arma + encantamento)">${BW.ui.icone('link')} Usar com…</button>
        <button type="button" class="btn btn--pequeno btn--icone btn--fantasma" data-acao="jogo.editarPerfil" data-arg="${src.uid}" title="Editar a rolagem (atributos, dados, elemento, custo)" aria-label="Editar a rolagem de ${src.obj.name}">${BW.ui.icone('lapis')}</button>
      </div>
    </article>`;
  }
  function acoes() {
    const fontes = getSimSources();
    const grupos = GRUPOS.map(([g, rotulo, icone]) => {
      const lista = fontes.filter(x => x.group === g);
      return lista.length ? html`<div class="jogo-grupo">
        <h4 class="ficha-subtitulo">${BW.ui.icone(icone)} ${rotulo}</h4>
        <div class="cartas">${lista.map(carta)}</div>
      </div>` : '';
    }).filter(Boolean);
    return html`<section class="janela jogo-acoes" data-jogo-aba="acoes" aria-label="Ações">
      <h3 class="janela__titulo">Ações</h3>
      <div class="janela__corpo">${BW.telas.jogarAjustes.painel(playerSheet)}${grupos.length ? grupos : html`<p class="ficha-vazio">Nenhuma ação: equipe armas ou dê nome às técnicas e magias (modo Editar).</p>`}</div>
    </section>`;
  }

  // ---- Testes num toque ----
  function testes(s) {
    const comps = s.competencies || [];
    return html`<section class="janela jogo-testes" data-jogo-aba="testes" aria-label="Perícias e testes">
      <h3 class="janela__titulo">Testes <small class="janela__dica">3d6 + MOD</small>
        <span class="janela__acoes no-print"><button type="button" class="btn btn--pequeno btn--fantasma" data-acao="jogo.rolagemLivre" title="Teste com atributo, perícia e maestria escolhidos, e dano por dados">${BW.ui.icone('dados')} Rolagem livre</button></span>
      </h3>
      <div class="janela__corpo jogo-testes__corpo">
        <div class="jogo-teclas jogo-teclas--atr">
          ${ATRIBUTOS.map(k => html`<button type="button" class="jogo-tecla" data-acao="ficha.rolarAtributo" data-arg="${k}" aria-label="Teste de ${k}"><b>${k}</b><small>${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))}</small></button>`)}
        </div>
        <h4 class="ficha-subtitulo">Sociais</h4>
        <div class="jogo-teclas">
          ${SOCIAIS.map(([k, nome]) => html`<button type="button" class="jogo-tecla" data-acao="ficha.rolarSocial" data-arg="${k}" aria-label="Teste de ${nome}"><b>${nome}</b><small>${formatMod(num(s.social?.[k]))}</small></button>`)}
        </div>
        ${comps.length ? html`<h4 class="ficha-subtitulo">Competências</h4>
        <div class="jogo-teclas jogo-teclas--comp">
          ${comps.map((c, i) => html`<button type="button" class="jogo-tecla jogo-tecla--comp" data-acao="ficha.rolarComp" data-arg="${i}" aria-label="Teste de ${c.name}"><b>${c.name || 'Sem nome'}</b><small>${c.attr} ${formatMod(num(c.level))}</small></button>`)}
        </div>` : ''}
      </div>
    </section>`;
  }

  // ---- Itens: o inventário à mão (Usar), sem campos de texto ----
  const ICONE_TIPO = k => (ITEM_KINDS[k || ''] || ITEM_KINDS['']).icon;
  function itens(s) {
    const inv = s.inventoryData || {};
    const grupos = [
      ['free', 'Itens leves', inv.freeItems || []],
      ['weighted', 'Equipamentos', inv.weightedItems || []],
      ...(inv.extraBags || []).map((b, i) => [`bag:${i}`, `${b.icon || '🎒'} ${b.name || 'Mochila ' + (i + 1)}`, b.items || []])
    ].filter(([, , lista]) => lista.some(it => it.name));
    const item = (ref, it, i) => it.name ? html`<li class="jogo-item">
        <span class="jogo-item__icone" aria-hidden="true">${ICONE_TIPO(it.kind)}</span>
        <span class="jogo-item__textos"><b>${it.name}${it.qty && Number(it.qty) !== 1 ? html` <small class="jogo-item__qtd">×${it.qty}</small>` : ''}${it.equipped ? html` <small class="jogo-item__equip">equipado</small>` : ''}</b>
          ${it.notes ? html`<small class="jogo-item__nota">${it.notes}</small>` : ''}</span>
        ${itemHasUse(it) ? html`<button type="button" class="btn btn--pequeno btn--primario no-print" data-acao="ficha.mecUsar" data-arg="${ref}|${i}" title="Usar: rola e aplica na ficha">${BW.ui.icone('frasco')} Usar</button>` : ''}
      </li>` : '';
    return html`<section class="janela jogo-itens" data-jogo-aba="itens" aria-label="Itens">
      <h3 class="janela__titulo">Itens ${inv.coins ? html`<small class="janela__dica">${BW.ui.icone('moedas')} ${inv.coins}</small>` : ''}</h3>
      <div class="janela__corpo jogo-itens__corpo">
        ${grupos.length ? grupos.map(([ref, rotulo, lista]) => html`<h4 class="ficha-subtitulo">${rotulo}</h4>
          <ul class="jogo-itens__lista">${lista.map((it, i) => item(ref, it, i))}</ul>`) : html`<p class="ficha-vazio">Nenhum item no inventário.</p>`}
        <button type="button" class="btn btn--pequeno btn--fantasma no-print" data-acao="jogo.inventario">${BW.ui.icone('lapis')} Editar inventário</button>
      </div>
    </section>`;
  }

  // ---- Celular (2.6): faixa fixa (retrato, HP/MP/PA, efeitos) e abas deslizantes ----
  const ABAS = [['acoes', 'Ações', 'espadas'], ['testes', 'Perícias', 'dados'], ['itens', 'Itens', 'mochila'], ['status', 'Status', 'coracao'], ['historico', 'Histórico', 'lista']];
  let abaCel = 'acoes';
  const pct = (a, b) => Math.max(0, Math.min(100, num(b) ? num(a) / num(b) * 100 : 0));
  const mini = (tipo, rotulo, cur, max) => html`<button type="button" class="jogo-mini" data-tipo="${tipo}" data-acao="jogo.aba" data-arg="status" aria-label="${rotulo} ${num(cur)} de ${num(max)}: abrir Status">
      <b class="jogo-mini__rotulo">${rotulo}</b><span class="jogo-mini__barra"><i style="width:${pct(cur, max)}%"></i></span><span class="jogo-mini__valor">${num(cur)}/${num(max)}</span>
    </button>`;
  function efeitosMini(s) {
    const ativos = resolveActiveEffects(s);
    if (!ativos.length) return '';
    return html`<button type="button" class="jogo-faixa__efeitos" data-acao="jogo.aba" data-arg="status" aria-label="${ativos.length} efeito(s) ativo(s): abrir Status" title="${ativos.map(({ def }) => def.name).join(', ')}">
      ${ativos.slice(0, 3).map(({ def }) => cru(renderIconHTML(def.icon, '✨', 18)))}${ativos.length > 3 ? html`<small>+${ativos.length - 3}</small>` : ''}
    </button>`;
  }
  function fixoCelular(s) {
    const v = s.vitals;
    const img = sanitizeImageSrc(s.token) || sanitizeImageSrc(s.portrait);
    return html`<div class="jogo-fixo no-print">
      <div class="jogo-faixa" aria-label="Resumo do personagem">
        <span class="jogo-faixa__retrato">${img ? html`<img src="${img}" alt="">` : BW.ui.icone('personagem')}</span>
        <div class="jogo-faixa__barras">
          ${mini('hp', 'HP', v.hpCur, v.hpMax)}${mini('mp', 'MP', v.mpCur, v.mpMax)}${mini('pa', 'PA', v.paCur, v.paMax)}
        </div>
        ${efeitosMini(s)}
      </div>
      <div class="jogo-abas" role="tablist" aria-label="Partes do Jogar">
        ${ABAS.map(([id, rotulo, icone]) => html`<button type="button" class="jogo-abas__aba" role="tab" data-acao="jogo.aba" data-arg="${id}" aria-selected="${String(id === abaCel)}">${BW.ui.icone(icone)} ${rotulo}</button>`)}
      </div>
    </div>`;
  }

  // Barras da faixa sem redesenhar (refreshVitalBarsDOM chama)
  J.atualizarFaixa = () => {
    const v = playerSheet.vitals;
    const vals = { hp: [v.hpCur, v.hpMax], mp: [v.mpCur, v.mpMax], pa: [v.paCur, v.paMax] };
    document.querySelectorAll('.jogo-mini[data-tipo]').forEach(b => {
      const [c, m] = vals[b.dataset.tipo] || [0, 0];
      b.querySelector('i').style.width = pct(c, m) + '%';
      b.querySelector('.jogo-mini__valor').textContent = `${num(c)}/${num(m)}`;
    });
  };

  const celular = () => window.matchMedia('(max-width: 760px)').matches;
  const trilho = () => document.querySelector('.jogo .jogo-colunas');
  const painelDa = id => document.querySelector(`.jogo [data-jogo-aba="${id}"]`);
  function marcarAba(id) {
    abaCel = id;
    document.querySelectorAll('.jogo-abas__aba').forEach(b => b.setAttribute('aria-selected', String(b.dataset.arg === id)));
    const t = trilho(), p = painelDa(id);
    if (t && p && celular()) t.style.height = p.offsetHeight + 'px';
  }
  // Abre a aba (deslizando, ou na hora depois de redesenhar)
  J.irAba = (id, suave = true) => {
    const t = trilho(), p = painelDa(id);
    if (!t || !p) return;
    marcarAba(id);
    if (!celular()) { p.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' }); return; }
    t.scrollTo({ left: p.offsetLeft, behavior: suave ? 'smooth' : 'auto' });
    const fixo = document.querySelector('.jogo-fixo');
    if (fixo && fixo.getBoundingClientRect().top < 1) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - fixo.offsetHeight, behavior: 'auto' });
  };
  // Chamado por BW.telas.ficha.render depois de desenhar o Jogar
  let observador = null;
  J.depois = () => {
    const t = trilho();
    if (!t) return;
    if (observador) observador.disconnect();
    if (!celular()) { t.style.height = ''; return; }
    t.scrollLeft = painelDa(abaCel)?.offsetLeft || 0;
    marcarAba(abaCel);
    // deslizar com o dedo troca a aba (liga uma vez por trilho: girar a tela chama J.depois de novo)
    if (t.dataset.rolagemLigada) return ligarAltura(t);
    t.dataset.rolagemLigada = '1';
    let quadro = 0;
    t.addEventListener('scroll', () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const perto = [...t.querySelectorAll('[data-jogo-aba]')].reduce((a, p) => Math.abs(p.offsetLeft - t.scrollLeft) < Math.abs(a.offsetLeft - t.scrollLeft) ? p : a);
        if (perto.dataset.jogoAba !== abaCel) marcarAba(perto.dataset.jogoAba);
      });
    }, { passive: true });
    ligarAltura(t);
  };
  // a altura acompanha a aba aberta (recolher, abrir detalhes…)
  function ligarAltura(t) {
    if (!window.ResizeObserver) return;
    observador = new ResizeObserver(() => { const p = painelDa(abaCel); if (p && celular()) t.style.height = p.offsetHeight + 'px'; });
    t.querySelectorAll('[data-jogo-aba]').forEach(p => observador.observe(p));
  }
  window.matchMedia('(max-width: 760px)').addEventListener?.('change', () => { if (document.querySelector('.jogo')) J.depois(); });

  // ---- Histórico da sessão ----
  function historico() {
    const h = simState.history || [];
    return html`<aside class="janela jogo-historico" data-jogo-aba="historico" aria-label="Histórico de rolagens">
      <h3 class="janela__titulo">Histórico
        ${h.length ? html`<span class="janela__acoes no-print"><button type="button" class="btn btn--pequeno btn--fantasma" data-acao="jogo.limparHistorico">Limpar</button></span>` : ''}
      </h3>
      <div class="janela__corpo">
        ${h.length ? html`<ol class="historico">${h.map((e, i) => {
          const crit = e.isCritSuccess ? 'critico' : e.isCritFail ? 'critico-falha' : '';
          const dano = e.mode === 'teste' || e.finalDamage === undefined ? '' : e.mode === 'cura' || e.finalDamage < 0 ? `+${Math.abs(e.finalDamage)} cura` : e.mode === 'escudo' ? `${e.finalDamage} escudo` : `${e.finalDamage} dano`;
          return html`<li><button type="button" class="historico__item" data-acao="jogo.verRolagem" data-arg="${i}" ${crit ? html`data-tom="${crit}"` : ''} title="${e.testBreakdown || ''}">
            <span class="historico__total">${e.totalTest}</span>
            <span class="historico__texto"><b>${e.label}</b><small>${e.time}${crit ? (e.isCritSuccess ? ' · Sucesso crítico' : ' · Falha crítica') : ''}${dano ? ` · ${dano}` : ''}</small></span>
          </button></li>`;
        })}</ol>` : html`<p class="ficha-vazio">Nenhuma rolagem ainda nesta sessão.</p>`}
      </div>
    </aside>`;
  }

  J.html = s => html`<div class="jogo">
      ${fixoCelular(s)}
      ${cabeca(s)}
      <button type="button" class="jogo-rolar no-print" data-acao="jogo.aba" data-arg="testes" aria-label="Rolar: abrir Perícias e testes">${BW.ui.icone('dados')}<span>Rolar</span></button>
      <div class="jogo-colunas">
        <div class="jogo-principal">
          <div class="jogo-palco">${vitais(s)}${arte(s)}</div>
          ${acoes()}
          ${testes(s)}
          ${itens(s)}
        </div>
        ${historico()}
      </div>
    </div>`;

  // ---- Usar com… (junta outras ações à principal) ----
  function janelaCom() {
    const a = getSimAction();
    const principal = findSimSource(a.main);
    if (!principal) { BW.ui.janela.fechar(ID_COM); return; }
    const outras = getSimSources().filter(x => x.uid !== principal.uid);
    BW.ui.janela.abrir(ID_COM, {
      titulo: `Usar ${principal.obj.name} com…`, icone: '🔗', tamanho: 'estreita',
      corpo: html`<p class="sim-ajuda">Marque o que entra junto (ex.: técnica + arma + encantamento). Custos e dano somam numa rolagem só.</p>
        ${outras.length ? html`<div class="usar-com">${outras.map(src => {
          const junto = a.links.includes(src.uid);
          const det = detalhes(src);
          return html`<button type="button" class="usar-com__item" data-acao="jogo.juntar" data-arg="${src.uid}" aria-pressed="${String(junto)}">
            <span class="usar-com__marca" aria-hidden="true">${junto ? BW.ui.icone('ok') : ''}</span>
            <span><b>${src.obj.name}</b>${det ? html`<small>${det}</small>` : ''}</span>
          </button>`;
        })}</div>` : html`<p class="ficha-vazio">Não há outras ações na ficha.</p>`}`,
      rodape: html`<button type="button" class="btn" data-acao="janela.fechar" data-arg="${ID_COM}">Cancelar</button>
        <button type="button" class="btn btn--primario" data-acao="jogo.rolarCom">${BW.ui.icone('dados')} Rolar${a.links.length ? ` (+${a.links.length})` : ''}</button>`
    });
  }

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('jogo.usar', uid => rollSimSourceInPlace(uid));
  A('jogo.usarCom', uid => { simUseAsMain(uid, true); janelaCom(); });
  A('jogo.juntar', uid => {
    const a = getSimAction();
    if (!a.main || uid === a.main) return;
    a.links = a.links.includes(uid) ? a.links.filter(x => x !== uid) : [...a.links, uid];
    saveSimState();
    janelaCom();
  });
  A('jogo.rolarCom', () => { BW.ui.janela.fechar(ID_COM); executeSimAction(); });
  A('jogo.rodada', () => advanceSimulatorRound());
  A('jogo.iniciativa', () => tableRollInitiative());
  A('jogo.custo', () => applyCalculatedCostsToSheet());
  A('jogo.simulador', () => BW.telas.jogarAjustes.abrirPainel());
  A('jogo.paInicial', () => resetSheetPAInit());
  A('jogo.aba', id => J.irAba(id));
  A('jogo.inventario', () => { BW.telas.ficha.definirModo('editar'); BW.shell.ir('ficha'); BW.telas.ficha.aba('inventario', true); });
  A('jogo.verRolagem', i => { const e = simState.history[Number(i)]; if (e) BW.ui.rolagem.mostrar(e, { momento: false }); });
  A('jogo.limparHistorico', () => { simState.history = []; saveSimState(); renderCharacterSheetView(); });
})();
