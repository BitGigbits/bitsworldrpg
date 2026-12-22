// =========================================================================
// RESULTADO DE ROLAGEM SOBRE A TELA (BW.ui.rolagem)
// Rolagem como momento (2.5): primeiro uma faixa no meio da tela (cerca de 1 s):
// os dados caem, o total sobe e aparece SUCESSO / FALHA / CRÍTICO, com destaque
// próprio para crítico e falha crítica. Depois a faixa sai, o painel de detalhes
// fica no canto superior direito (longe dos Vitais e dos dados dos Atributos, sem
// travar cliques fora dele) e o item novo do histórico da sessão pisca.
// Clique na faixa ou Esc pula para o fim. Sem animação (acessibilidade ou
// prefers-reduced-motion): a faixa aparece parada, já com o resultado.
//
// Veredito: com uma Dificuldade digitada no painel, total ≥ Dificuldade = SUCESSO,
// senão FALHA. O crítico manda: acerto crítico é SUCESSO CRÍTICO e falha crítica é
// FALHA CRÍTICA, com ou sem Dificuldade. A Dificuldade fica valendo para as
// próximas rolagens até ser apagada.
//
//   BW.ui.rolagem.mostrar(entrada, { momento })   entrada = item de simState.history
//                                    (simState.history); momento: false
//                                    abre direto o painel (rever do histórico)
//   BW.ui.rolagem.fechar()
//
// O painel some sozinho alguns segundos depois do resultado (fica aberto
// enquanto o mouse ou o foco estiver nele). "Ver no histórico" abre o Jogar no
// Histórico da sessão; "Aplicar custo" desconta PA/MP/ATP.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const R = BW.ui.rolagem = {};
  const TEMPO_ABERTO = 9000;
  // Tempos da faixa (ms): dados → total subindo → veredito parado → saída
  const FAIXA = { dados: 520, intervalo: 70, contar: 220, segurar: 350, sair: 150, parada: 1000 };
  let timer = null;
  let faixaFim = null;   // termina a faixa atual (pular)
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
        <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="rolagem.historico">${BW.ui.icone('lista')} Ver no histórico</button>
      </div>`;
  }

  const semMovimento = () => document.documentElement.hasAttribute('data-sem-animacao') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function faixa() {
    let el = document.getElementById('rolagem-faixa');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'rolagem-faixa';
    el.className = 'faixa-rolagem hidden no-print';
    el.setAttribute('aria-hidden', 'true'); // o painel (role=status) é quem anuncia
    el.title = 'Clique para pular';
    el.addEventListener('click', () => faixaFim && faixaFim());
    document.body.appendChild(el);
    return el;
  }

  // Painel de detalhes: dados já parados e resultado à vista
  function abrirPainel(e) {
    const el = painel();
    const teste = e.mode === 'teste';
    const dano = teste ? [] : (e.dmgFaces || []);
    el.innerHTML = String(html`
      <div class="rolagem__topo">
        <div class="rolagem__textos"><strong class="rolagem__titulo">${e.label}</strong><span class="rolagem__hora">${e.time}</span></div>
        <button type="button" class="btn btn--icone btn--fantasma btn--pequeno" data-acao="rolagem.fechar" aria-label="Fechar resultado">✕</button>
      </div>
      <div class="bandeja rolagem__dados">${cru((e.dice || []).map(d => BW.ui.dados.html(6, d)).join(''))}</div>
      ${dano.length ? html`<div class="bandeja rolagem__dados rolagem__dados--dano">${cru(dano.map(f => BW.ui.dados.html(f.s, f.v, { tom: 'dano', tamanho: 'p', negativo: f.neg })).join(''))}</div>` : ''}
      <div class="rolagem__resultado">${resultado(e)}</div>`);
    el.classList.remove('hidden', 'is-entrando');
    void el.offsetWidth; // reinicia a entrada quando rola de novo com o painel aberto
    el.classList.add('is-entrando');
    el.dataset.pronto = '1';
    if (!el.matches(':hover') && !el.contains(document.activeElement)) agendar();
  }

  // O item novo do histórico da sessão (Jogar) pisca ao receber o resultado
  function marcarHistorico() {
    const item = document.querySelector('.jogo-historico .historico__item');
    if (!item) return;
    item.classList.remove('is-novo');
    void item.offsetWidth;
    item.classList.add('is-novo');
  }

  function tocarFaixa(e, aoFim) {
    const f = faixa();
    const v = R.veredito(e);
    const teste = e.mode === 'teste';
    const [rotDano] = MODOS[e.mode] || [e.finalDamage < 0 ? 'Cura' : 'Dano'];
    const parada = semMovimento();
    f.dataset.tom = v ? v.tom : '';
    f.innerHTML = String(html`<div class="faixa-rolagem__miolo">
      <p class="faixa-rolagem__titulo">${e.label}</p>
      <div class="faixa-rolagem__dados">${cru((e.dice || []).map(d => BW.ui.dados.html(6, d, { estado: parada ? 'parado' : 'rolando', tamanho: 'g' })).join(''))}</div>
      <strong class="faixa-rolagem__total">${parada ? e.totalTest : 0}</strong>
      <p class="faixa-rolagem__veredito ${parada ? 'is-visivel' : ''}">${v ? v.texto : ''}</p>
      ${teste ? '' : html`<p class="faixa-rolagem__dano ${parada ? 'is-visivel' : ''}">${rotDano}: <b>${Math.abs(Number(e.finalDamage) || 0)}</b></p>`}
    </div>`);
    f.classList.remove('hidden', 'is-saindo', 'is-revelada');
    void f.offsetWidth;
    f.classList.add('is-entrando');

    const timers = [];
    let acabou = false;
    const fim = () => {
      if (acabou) return;
      acabou = true;
      timers.forEach(clearTimeout);
      faixaFim = null;
      f.classList.add('hidden');
      f.classList.remove('is-entrando', 'is-saindo', 'is-revelada');
      aoFim();
    };
    faixaFim = fim;
    const revelar = () => {
      const total = f.querySelector('.faixa-rolagem__total');
      f.querySelectorAll('.faixa-rolagem__veredito, .faixa-rolagem__dano').forEach(x => x.classList.add('is-visivel'));
      f.classList.add('is-revelada');
      if (total) total.textContent = e.totalTest;
      timers.push(setTimeout(() => { f.classList.add('is-saindo'); timers.push(setTimeout(fim, FAIXA.sair)); }, FAIXA.segurar));
    };
    if (parada) { f.classList.add('is-revelada'); timers.push(setTimeout(fim, FAIXA.parada)); return; }
    BW.ui.dados.animar(f.querySelectorAll('.dado'), {
      duracao: FAIXA.dados, intervalo: FAIXA.intervalo,
      aoFim: () => {
        if (acabou) return;
        // o total sobe de 0 até o valor rolado
        const total = f.querySelector('.faixa-rolagem__total');
        const alvo = Number(e.totalTest) || 0, t0 = performance.now();
        const subir = () => {
          if (acabou) return;
          const k = Math.min(1, (performance.now() - t0) / FAIXA.contar);
          total.textContent = Math.round(alvo * k);
          if (k < 1) requestAnimationFrame(subir); else revelar();
        };
        requestAnimationFrame(subir);
      }
    });
  }

  R.mostrar = (e, { momento = true } = {}) => {
    if (!e) return;
    atual = e;
    clearTimeout(timer);
    if (faixaFim) faixaFim(); // rolou de novo no meio da faixa: a anterior termina já
    if (!momento) { abrirPainel(e); return; }
    painel().classList.add('hidden');
    tocarFaixa(e, () => { abrirPainel(e); marcarHistorico(); });
  };

  // Pula a faixa (testes e teclado)
  R.pular = () => { if (faixaFim) faixaFim(); };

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
  A('rolagem.historico', () => { R.fechar(); openTableModeView(); BW.telas.fichaJogar.irAba('historico'); });
  window.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && faixaFim) { ev.stopPropagation(); faixaFim(); return; }
    const el = document.getElementById('rolagem-hud');
    if (ev.key === 'Escape' && el && !el.classList.contains('hidden') && el.contains(document.activeElement)) { ev.stopPropagation(); R.fechar(); }
  }, true);
})();
