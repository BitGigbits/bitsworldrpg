// =========================================================================
// RESULTADO DE ROLAGEM SOBRE A TELA (BW.ui.rolagem)
// Rolagens feitas na Ficha não abrem o Simulador: os dados giram neste painel,
// no canto superior direito (longe dos Vitais e dos dados dos Atributos), sem travar cliques fora dele.
//
// Veredito: com uma Dificuldade digitada no painel, total ≥ Dificuldade = SUCESSO,
// senão FALHA. O crítico manda: acerto crítico é SUCESSO CRÍTICO e falha crítica é
// FALHA CRÍTICA, com ou sem Dificuldade. A Dificuldade fica valendo para as
// próximas rolagens até ser apagada.
//
//   BW.ui.rolagem.mostrar(entrada)   entrada = item de simState.history
//                                    (mesmo formato do Simulador)
//   BW.ui.rolagem.fechar()
//
// O painel some sozinho alguns segundos depois do resultado (fica aberto
// enquanto o mouse ou o foco estiver nele). "Abrir no Simulador" mostra a
// mesma rolagem lá, com todos os ajustes; "Aplicar custo" desconta PA/MP/ATP.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const R = BW.ui.rolagem = {};
  const TEMPO_ABERTO = 9000;
  let timer = null;
  let atual = null;      // entrada mostrada agora (para refazer o veredito ao digitar a Dificuldade)
  let dificuldade = ''; // vale para as próximas rolagens até ser apagada

  function painel() {
    let el = document.getElementById('rolagem-hud');
    if (el) return el;
    el = document.createElement('aside');
    el.id = 'rolagem-hud';
    el.className = 'rolagem hidden no-print';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-label', 'Resultado da rolagem');
    // mouse ou foco dentro: não fecha sozinho
    const segura = () => { clearTimeout(timer); timer = null; };
    const solta = () => { if (el.dataset.pronto === '1' && !el.matches(':hover') && !el.contains(document.activeElement)) agendar(); };
    el.addEventListener('mouseenter', segura);
    el.addEventListener('focusin', segura);
    el.addEventListener('mouseleave', solta);
    el.addEventListener('focusout', () => setTimeout(solta, 0));
    document.body.appendChild(el);
    return el;
  }

  function agendar() {
    clearTimeout(timer);
    timer = setTimeout(R.fechar, TEMPO_ABERTO);
  }

  // { texto, tom } ou null (sem crítico e sem Dificuldade)
  R.veredito = (e, dt = dificuldade) => {
    if (e.isCritSuccess) return { texto: 'Sucesso crítico', tom: 'critico' };
    if (e.isCritFail) return { texto: 'Falha crítica', tom: 'critico-falha' };
    if (dt === '' || dt === null || dt === undefined || !Number.isFinite(Number(dt))) return null;
    return Number(e.totalTest) >= Number(dt) ? { texto: 'Sucesso', tom: 'sucesso' } : { texto: 'Falha', tom: 'falha' };
  };
  const vereditoHTML = e => {
    const v = R.veredito(e);
    return v ? html`<p class="rolagem__veredito" data-tom="${v.tom}">${v.texto}</p>` : '';
  };

  const MODOS = { cura: ['Cura', 'cura'], escudo: ['Escudo', 'escudo'] };

  function resultado(e) {
    const teste = e.mode === 'teste';
    const [rotDano, tomDano] = MODOS[e.mode] || [e.finalDamage < 0 ? 'Cura (absorção)' : `Dano (${e.targetAffinity || 'Neutro'})`, e.finalDamage < 0 ? 'cura' : 'dano'];
    const valorDano = e.mode === 'cura' ? `+${e.finalDamage}` : e.mode === 'escudo' ? `🛡️ ${e.finalDamage}` : e.finalDamage < 0 ? `+${Math.abs(e.finalDamage)}` : e.finalDamage;
    const c = e.costs || {};
    const temCusto = !teste && (c.finalPA || c.finalMP || c.finalATP);
    return html`
      <div class="rolagem__totais">
        <div class="rolagem__total rolagem__total--teste"><span>Teste</span><strong>${e.totalTest}</strong></div>
        ${teste ? '' : html`<div class="rolagem__total" data-tom="${tomDano}"><span>${rotDano}</span><strong>${valorDano}</strong></div>`}
      </div>
      <div class="rolagem__julgar">
        <div data-rolagem-veredito>${vereditoHTML(e)}</div>
        <label class="rolagem__dt" title="Dificuldade do teste: total igual ou maior = sucesso. Vale para as próximas rolagens até apagar.">Dificuldade
          <input class="entrada entrada--num bw-no-step" type="number" min="0" inputmode="numeric" value="${dificuldade}" placeholder="—" aria-label="Dificuldade do teste" data-acao-digitar="rolagem.dificuldade">
        </label>
      </div>
      ${e.altInfo ? html`<p class="rolagem__nota">${e.altInfo}</p>` : ''}
      <details class="rolagem__conta">
        <summary>Ver a conta</summary>
        <p>${e.testBreakdown}</p>
        ${teste || !e.dmgBreakdown ? '' : html`<p>${e.dmgBreakdown}</p>`}
      </details>
      <div class="rolagem__acoes">
        ${temCusto ? html`<button type="button" class="btn btn--pequeno" data-acao="rolagem.custo" title="Desconta da ficha o custo desta ação">${BW.ui.icone('raio')} Aplicar custo (${[c.finalPA ? `−${c.finalPA} PA` : '', c.finalMP ? `−${c.finalMP} MP` : '', c.finalATP ? `−${c.finalATP} ATP` : ''].filter(Boolean).join(' ')})</button>` : ''}
        <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="rolagem.simulador">${BW.ui.icone('dados')} Abrir no Simulador</button>
      </div>`;
  }

  R.mostrar = e => {
    if (!e) return;
    atual = e;
    const el = painel();
    clearTimeout(timer);
    el.dataset.pronto = '0';
    const teste = e.mode === 'teste';
    const dano = teste ? [] : (e.dmgFaces || []);
    el.innerHTML = String(html`
      <div class="rolagem__topo">
        <div class="rolagem__textos"><strong class="rolagem__titulo">${e.label}</strong><span class="rolagem__hora">${e.time}</span></div>
        <button type="button" class="btn btn--icone btn--fantasma btn--pequeno" data-acao="rolagem.fechar" aria-label="Fechar resultado">✕</button>
      </div>
      <div class="bandeja rolagem__dados">${cru((e.dice || []).map(d => BW.ui.dados.html(6, d, { estado: 'rolando' })).join(''))}</div>
      ${dano.length ? html`<div class="bandeja rolagem__dados rolagem__dados--dano">${cru(dano.map(f => BW.ui.dados.html(f.s, f.v, { estado: 'rolando', tom: 'dano', tamanho: 'p', negativo: f.neg })).join(''))}</div>` : ''}
      <div class="rolagem__resultado is-escondido">${resultado(e)}</div>`);
    el.classList.remove('hidden');
    el.classList.remove('is-entrando');
    void el.offsetWidth; // reinicia a entrada quando rola de novo com o painel aberto
    el.classList.add('is-entrando');
    BW.ui.dados.animar(el.querySelectorAll('.dado'), {
      aoFim: () => {
        el.querySelector('.rolagem__resultado')?.classList.remove('is-escondido');
        el.dataset.pronto = '1';
        if (!el.matches(':hover') && !el.contains(document.activeElement)) agendar();
      }
    });
  };

  R.fechar = () => {
    clearTimeout(timer);
    timer = null;
    const el = document.getElementById('rolagem-hud');
    if (el) el.classList.add('hidden');
  };

  const A = BW.ui.acao;
  A('rolagem.fechar', () => R.fechar());
  A('rolagem.dificuldade', (_, el) => {
    dificuldade = el.value.trim();
    const alvo = document.querySelector('#rolagem-hud [data-rolagem-veredito]');
    if (alvo && atual) alvo.innerHTML = String(vereditoHTML(atual));
  });
  A('rolagem.custo', () => { applyCalculatedCostsToSheet(); R.fechar(); });
  A('rolagem.simulador', () => { R.fechar(); openDiceSimulatorView(); });
  window.addEventListener('keydown', ev => {
    const el = document.getElementById('rolagem-hud');
    if (ev.key === 'Escape' && el && !el.classList.contains('hidden') && el.contains(document.activeElement)) { ev.stopPropagation(); R.fechar(); }
  }, true);
})();
