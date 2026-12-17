// =========================================================================
// DADOS (BW.ui.dados): um formato próprio para cada dado
//   d2 moeda · d4 triângulo · d6 quadrado · d8 losango · d10 pipa
//   d12 pentágono · d20 hexágono com a face triangular · d100 decágono
//   Outro número de lados usa o círculo, com o tipo escrito embaixo.
//
//   BW.ui.dados.html(lados, valor, { estado, tom, tamanho, negativo })  → texto HTML
//      estado: 'parado' (padrão) | 'rolando' (mostra "?" e treme) | 'vazio' (ainda não rolado)
//      tom: '' | 'dano'        tamanho: 'g' | 'm' (padrão) | 'p' | 'pp'
//   BW.ui.dados.pousar(el, valor)   para o dado no valor (máximo e mínimo ganham cor)
//   BW.ui.dados.animar(dados, { duracao, intervalo, aoFim })
//      gira os dados (data-final em cada um) e para um de cada vez
// =========================================================================
(() => {
  const D = BW.ui.dados = {};
  const FORMAS = {
    2: { tag: 'circle', attrs: 'cx="50" cy="50" r="45"' },
    4: { tag: 'polygon', attrs: 'points="50,5 96,90 4,90"', centro: [50, 62] },
    6: { tag: 'rect', attrs: 'x="7" y="7" width="86" height="86" rx="15"' },
    8: { tag: 'polygon', attrs: 'points="50,3 97,50 50,97 3,50"' },
    10: { tag: 'polygon', attrs: 'points="50,3 95,40 50,97 5,40"', centro: [50, 46] },
    12: { tag: 'polygon', attrs: 'points="50,4 96,37 78,94 22,94 4,37"', centro: [50, 55] },
    20: { tag: 'polygon', attrs: 'points="50,3 92,26 92,74 50,97 8,74 8,26"', face: 'points="50,20 80,70 20,70"', centro: [50, 55] },
    100: { tag: 'polygon', attrs: 'points="50,3 77.6,12 94.7,35.5 94.7,64.5 77.6,88 50,97 22.4,88 5.3,64.5 5.3,35.5 22.4,12"' }
  };
  const OUTRO = { tag: 'circle', attrs: 'cx="50" cy="50" r="46"' };
  const forma = lados => FORMAS[lados] || OUTRO;

  // A face de dentro é a mesma silhueta reduzida em volta do centro (dá o chanfro)
  function svg(lados) {
    const f = forma(lados);
    const [cx, cy] = f.centro || [50, 50];
    const face = f.face
      ? `<polygon class="dado__face" ${f.face}/><g class="dado__aresta"><line x1="50" y1="3" x2="50" y2="20"/><line x1="92" y1="26" x2="50" y2="20"/><line x1="8" y1="26" x2="50" y2="20"/><line x1="92" y1="26" x2="80" y2="70"/><line x1="8" y1="26" x2="20" y2="70"/><line x1="92" y1="74" x2="80" y2="70"/><line x1="8" y1="74" x2="20" y2="70"/><line x1="50" y1="97" x2="80" y2="70"/><line x1="50" y1="97" x2="20" y2="70"/></g>`
      : `<${f.tag} class="dado__face" ${f.attrs} transform="translate(${cx} ${cy}) scale(.74) translate(${-cx} ${-cy})"/>`;
    return `<svg class="dado__forma" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><${f.tag} class="dado__corpo" ${f.attrs}/>${face}</svg>`;
  }

  const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  D.html = (lados, valor, { estado = 'parado', tom = '', tamanho = 'm', negativo = false } = {}) => {
    const n = Math.max(1, Math.round(Number(lados)) || 6);
    const v = Number(valor);
    const parado = estado === 'parado' && Number.isFinite(v);
    const extremo = parado ? (v === n ? 'is-maximo' : v === 1 ? 'is-minimo' : '') : '';
    const classes = ['dado', `dado--${tamanho}`, tom ? `dado--${tom}` : '', estado === 'rolando' ? 'is-rolando' : '', estado === 'vazio' ? 'is-vazio' : '', extremo].filter(Boolean).join(' ');
    const texto = parado ? esc(v) : '?';
    const rotulo = `${negativo ? '−' : ''}d${n}${parado ? `: ${v}` : ''}`;
    return `<span class="${classes}" data-lados="${n}" ${Number.isFinite(v) ? `data-final="${esc(v)}"` : ''} role="img" aria-label="${rotulo}"><span class="dado__dentro">${svg(n)}<b class="dado__num">${texto}</b></span><small class="dado__tipo">${negativo ? '−' : ''}d${n}</small></span>`;
  };

  D.pousar = (el, valor) => {
    const n = Number(el.dataset.lados) || 6;
    const v = Number(valor);
    el.querySelector('.dado__num').textContent = v;
    el.classList.remove('is-rolando', 'is-vazio');
    el.classList.add('is-pousou');
    el.classList.toggle('is-maximo', v === n);
    el.classList.toggle('is-minimo', v === 1 && n > 1);
    el.setAttribute('aria-label', `d${n}: ${v}`);
  };

  const semMovimento = () => document.documentElement.hasAttribute('data-sem-animacao') || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  D.animar = (dados, { duracao = 750, intervalo = 140, aoFim } = {}) => {
    const lista = [...dados];
    lista.forEach(el => { el.classList.add('is-rolando'); el.classList.remove('is-pousou', 'is-maximo', 'is-minimo'); });
    const total = semMovimento() ? 0 : duracao;
    const inicio = performance.now();
    const passo = () => {
      const t = performance.now() - inicio;
      let falta = false;
      lista.forEach((el, i) => {
        if (!el.classList.contains('is-rolando')) return;
        if (t < total + i * (total ? intervalo : 0)) {
          falta = true;
          el.querySelector('.dado__num').textContent = Math.floor(Math.random() * (Number(el.dataset.lados) || 6)) + 1;
        } else D.pousar(el, el.dataset.final);
      });
      if (falta) setTimeout(passo, 55);
      else if (aoFim) aoFim();
    };
    passo();
  };
})();
