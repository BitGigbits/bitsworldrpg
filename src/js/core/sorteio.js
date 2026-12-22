// =========================================================================
// SORTEIO DE DADOS (BW.core.sorteio), sem DOM: um lugar só para rolar dados.
//   sorteio.d(lados)     um dado: 1..lados (Math.random, como sempre foi)
//   sorteio.r3d6()       [a, b, c] — o 3d6 dos testes
//   sorteio.soma(dados)  soma de uma lista
// Ordem e quantidade de sorteios iguais às de antes: com Math.random fixo
// (testes), os resultados não mudam. Dados de Level Up e criação continuam
// em rollDie (levelup.js), que usa crypto quando existe.
// =========================================================================
(() => {
  const S = BW.core.sorteio = {};
  S.d = lados => Math.floor(Math.random() * lados) + 1;
  S.r3d6 = () => [S.d(6), S.d(6), S.d(6)];
  S.soma = dados => dados.reduce((a, b) => a + b, 0);
})();
