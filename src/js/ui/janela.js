// =========================================================================
// JANELAS CRIADAS EM TEMPO DE EXECUÇÃO (padrão .modal de components/modal.css)
//   BW.ui.janela.abrir(id, { titulo, icone, sub, faixa, corpo, rodape, tamanho, tom, classe, aoFechar })
//     cria (ou redesenha) a janela #id e devolve o elemento.
//     tamanho: '' | 'estreita' | 'larga'   tom: '' | 'perigo'
//     faixa: HTML fixo entre o título e o corpo (ex.: passos), não rola
//     aoFechar: chamado pelo ✕, pelo clique no fundo e pelo Esc (padrão: só fecha)
//   BW.ui.janela.corpo(id, corpo)   troca só o conteúdo (mantém rolagem do topo)
//   BW.ui.janela.fechar(id)         remove a janela
//   BW.ui.janela.aberta(id)         a janela existe?
//   BW.ui.janela.fecharTopo()       fecha a aberta por último (o Esc do app.js chama primeiro)
// =========================================================================
(() => {
  const { html } = BW.ui;
  const J = BW.ui.janela = {};
  const aoFechar = new Map();
  const pilha = [];

  const pedirFechar = id => { const fn = aoFechar.get(id); if (fn) fn(); else J.fechar(id); };

  J.abrir = (id, { titulo = '', icone = '', sub = '', faixa = '', corpo = '', rodape = '', tamanho = '', tom = '', classe = '', aoFechar: fn = null } = {}) => {
    let m = document.getElementById(id);
    if (!m) {
      m = document.createElement('div');
      m.id = id;
      m.setAttribute('data-runtime-ui', '1');
      m.className = 'modal no-print';
      m.setAttribute('role', 'dialog');
      m.setAttribute('aria-modal', 'true');
      m.setAttribute('aria-labelledby', `${id}-titulo`);
      m.addEventListener('mousedown', ev => { if (ev.target === m) pedirFechar(id); });
      document.body.appendChild(m);
      pilha.push(id);
    }
    if (fn) aoFechar.set(id, fn); else aoFechar.delete(id);
    // título que começa com emoji de interface ("📚 Atualização do Livro"): o emoji vira o ícone da janela
    if (!icone && typeof titulo === 'string') {
      const m = titulo.match(/^((?:\p{Extended_Pictographic}|[\u2600-\u27BF])\uFE0F?)\s*/u);
      if (m && BW.ui.icone.doEmoji(m[1])) { icone = m[1]; titulo = titulo.slice(m[0].length); }
    }
    // redesenho com o foco num botão da janela: devolve o foco ao mesmo botão
    const ativo = m.contains(document.activeElement) ? document.activeElement : null;
    const chave = ativo && ativo.dataset.acao ? `[data-acao="${CSS.escape(ativo.dataset.acao)}"]${ativo.dataset.arg !== undefined ? `[data-arg="${CSS.escape(ativo.dataset.arg)}"]` : ''}` : null;
    const caixa = ['modal__caixa', tamanho ? `modal__caixa--${tamanho}` : '', tom ? `modal__caixa--${tom}` : '', classe].filter(Boolean).join(' ');
    m.innerHTML = String(html`<div class="${caixa}">
      <div class="modal__topo">
        ${icone ? html`<span class="modal__icone" aria-hidden="true">${BW.ui.rotulo(icone)}</span>` : ''}
        <div class="modal__textos">
          <h3 id="${id}-titulo" class="modal__titulo">${titulo}</h3>
          ${sub ? html`<p class="modal__sub">${sub}</p>` : ''}
        </div>
        <button type="button" class="btn btn--icone btn--fantasma modal__fechar" data-acao="janela.fechar" data-arg="${id}" aria-label="Fechar">✕</button>
      </div>
      ${faixa}
      <div class="modal__corpo" data-janela-corpo>${corpo}</div>
      ${rodape ? html`<div class="modal__rodape">${rodape}</div>` : ''}
    </div>`);
    if (chave) m.querySelector(chave)?.focus({ preventScroll: true });
    return m;
  };

  J.corpo = (id, corpo) => {
    const alvo = document.querySelector(`#${CSS.escape(id)} [data-janela-corpo]`);
    if (!alvo) return;
    const topo = alvo.scrollTop;
    alvo.innerHTML = String(corpo);
    alvo.scrollTop = topo;
  };

  J.fechar = id => {
    document.getElementById(id)?.remove();
    aoFechar.delete(id);
    const i = pilha.indexOf(id);
    if (i >= 0) pilha.splice(i, 1);
  };

  J.aberta = id => !!document.getElementById(id);

  BW.ui.acao('janela.fechar', id => pedirFechar(id));

  J.fecharTopo = () => {
    for (let i = pilha.length - 1; i >= 0; i--) {
      if (!document.getElementById(pilha[i])) { pilha.splice(i, 1); continue; }
      pedirFechar(pilha[i]);
      return true;
    }
    return false;
  };
})();
