// =========================================================================
// AÇÕES — cliques e mudanças por data-acao, sem onclick no HTML.
//   HTML:      <button data-acao="casca.ir" data-arg="ficha">Ficha</button>
//   Registro:  BW.ui.acao('casca.ir', (arg, el, ev) => { … })
// Um único ouvinte no documento atende todas as telas. O argumento vai em
// data-arg como texto, então nunca precisa ser montado dentro de código JS.
// Para campos: data-acao-mudar="nome" dispara no evento "change".
// =========================================================================
(() => {
  const acoes = new Map();

  BW.ui.acao = (nome, fn) => {
    if (acoes.has(nome)) throw new Error(`Ação repetida: ${nome}`);
    acoes.set(nome, fn);
  };
  // Só leitura (testes): a ação tem registro?
  BW.ui.acao.existe = nome => acoes.has(nome);

  function disparar(el, atributo, ev) {
    const nome = el.getAttribute(atributo);
    const fn = acoes.get(nome);
    if (!fn) {
      bwDiagLog('ações', `Ação sem registro: ${nome}`, null, 'aviso');
      return;
    }
    fn(el.dataset.arg, el, ev);
  }

  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-acao]');
    if (!el || el.disabled) return;
    disparar(el, 'data-acao', ev);
  });

  // Digitação: salva a cada tecla sem redesenhar (o foco continua no campo)
  document.addEventListener('input', ev => {
    const el = ev.target.closest('[data-acao-digitar]');
    if (el) disparar(el, 'data-acao-digitar', ev);
  });

  document.addEventListener('change', ev => {
    const el = ev.target.closest('[data-acao-mudar]');
    if (el) disparar(el, 'data-acao-mudar', ev);
  });
})();
