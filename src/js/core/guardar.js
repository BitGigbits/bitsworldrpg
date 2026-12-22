// =========================================================================
// GUARDAR (BW.core.guardar): preferências pequenas no localStorage, em JSON.
//   guardar.ler(chave, padrão, { area, msg })    valor guardado, ou o padrão se faltar/ilegível
//   guardar.gravar(chave, valor, { area, msg, nivel })   true se gravou
//   guardar.apagar(chave, { area, msg, nivel })
// Com "area", uma falha vai para o Diagnóstico (bwDiagLog); sem ela, fica quieta.
// O livro e as fichas (storage.js) têm tratamento próprio (espaço cheio, avisos) e não passam aqui.
// =========================================================================
(() => {
  const G = BW.core.guardar = {};
  const avisa = (o, padrao, e) => { if (o.area) bwDiagLog(o.area, o.msg || padrao, e, o.nivel || 'aviso'); };
  G.ler = (chave, padrao = null, o = {}) => {
    try { return JSON.parse(localStorage.getItem(chave) || 'null') ?? padrao; }
    catch (e) { avisa(o, 'Dado guardado ilegível; usando o padrão', e); return padrao; }
  };
  G.gravar = (chave, valor, o = {}) => {
    try { localStorage.setItem(chave, JSON.stringify(valor)); return true; }
    catch (e) { avisa(o, 'Não consegui guardar', e); return false; }
  };
  G.apagar = (chave, o = {}) => {
    try { localStorage.removeItem(chave); }
    catch (e) { avisa(o, 'Não consegui apagar', e); }
  };
})();
