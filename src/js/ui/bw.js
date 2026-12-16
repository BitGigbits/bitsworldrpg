// =========================================================================
// BW — o único nome global do código novo (v1.0).
// Tudo o que a reconstrução cria mora aqui dentro, nunca solto no window:
//   BW.VERSAO        versão do app mostrada na interface
//   BW.core          regras puras (sem DOM) — recebem dados, devolvem números
//   BW.ui            html``, ações, montagem e componentes (dados → HTML)
//   BW.shell         casca: trilho, gaveta, topo, atalhos e rotas
//   BW.telas         telas novas (uma por arquivo em js/screens)
// O código antigo (js/legacy) continua global até cada tela ser migrada.
// =========================================================================
window.BW = {
  VERSAO: '1.0',
  core: {},
  ui: { c: {} },
  shell: {},
  telas: {}
};
