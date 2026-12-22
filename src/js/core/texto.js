// =========================================================================
// TEXTO (BW.core.texto), sem DOM: comparar e buscar sem acento.
//   texto.semAcento(s)  "Água" → "Agua"
//   texto.norm(s)       sem acento e minúsculo: "Água" → "agua" (busca)
//   texto.chave(s)      norm + sem espaços nas pontas (comparar nomes)
// Os nomes antigos (wizNorm, r20Norm, bwElNorm, normClassTitle,
// BW.ui.seletor.normalizar…) continuam valendo e usam estes.
// =========================================================================
(() => {
  const T = BW.core.texto = {};
  T.semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  T.norm = s => T.semAcento(s).toLowerCase();
  T.chave = s => T.norm(s).trim();
})();
