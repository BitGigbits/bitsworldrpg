// =========================================================================
// RESULTADO DE ROLAGEM SOBRE A TELA (BW.ui.rolagem)
// Rolagens feitas na Ficha não abrem o Simulador: os dados giram neste painel,
// no canto da tela, sem cobrir a ficha nem travar cliques fora dele.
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

  const MODOS = { cura: ['Cura', 'cura'], escudo: ['Escudo', 'escudo'] };

  function resultado(e) {
    const teste = e.mode === 'teste';
    const [rotDano, tomDano] = MODOS[e.mode] || [e.finalDamage < 0 ? 'Cura (absorção)' : `Dano (${e.targetAffinity || 'Neutro'})`, e.finalDamage < 0 ? 'cura' : 'dano'];
    const valorDano = e.mode === 'cura' ? `+${e.finalDamage}` : e.mode === 'escudo' ? `🛡️ ${e.finalDamage}` : e.finalDamage < 0 ? `+${Math.abs(e.finalDamage)}` : e.finalDamage;
    const c = e.costs || {};
    const temCusto = !teste && (c.finalPA || c.finalMP || c.finalATP);
    return html`
      ${e.isCritSuccess ? html`<p class="rolagem__selo" data-tom="ouro">${BW.ui.icone('brilho')} Acerto crítico!</p>` : ''}
      ${e.isCritFail ? html`<p class="rolagem__selo" data-tom="perigo">${BW.ui.icone('caveira')} Falha crítica!</p>` : ''}
      ${e.altInfo ? html`<p class="rolagem__nota">${e.altInfo}</p>` : ''}
      <div class="rolagem__totais">
        <div class="rolagem__total"><span>Teste</span><strong>${e.totalTest}</strong></div>
        ${teste ? '' : html`<div class="rolagem__total" data-tom="${tomDano}"><span>${rotDano}</span><strong>${valorDano}</strong></div>`}
      </div>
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
  A('rolagem.custo', () => { applyCalculatedCostsToSheet(); R.fechar(); });
  A('rolagem.simulador', () => { R.fechar(); openDiceSimulatorView(); });
  window.addEventListener('keydown', ev => {
    const el = document.getElementById('rolagem-hud');
    if (ev.key === 'Escape' && el && !el.classList.contains('hidden') && el.contains(document.activeElement)) { ev.stopPropagation(); R.fechar(); }
  }, true);
})();
