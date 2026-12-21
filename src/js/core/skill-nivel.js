// =========================================================================
// COMPLEXIDADE E PODER DAS HABILIDADES CRIADAS (BW.core.skillNivel), sem DOM
//
// Regra (Livro → Habilidades & Fontes → Ranqueamento):
//   • Complexidade = efeitos, funções e versatilidade da habilidade.
//   • Poder        = força/intensidade numérica dos efeitos.
//   • No Slot Rank E as duas valem 1.
//   • Cada Rank acima de E dá +1 em UMA delas (o jogador escolhe):
//       E = 2 níveis no total · D = 3 · C = 4 · B = 5 · A = 6 · S = 7
//     (Rank A = Complexidade 3 + Poder 3; Rank S = Complexidade 3 + Poder 4.)
//   • Pôr ponto num slot que já tem skill faz o slot subir de Rank e levar a
//     skill junto: um slot nunca tem Rank menor que o da skill dentro dele.
//     Custo para subir: E→D 1 · D→C 1 · C→B 2 · B→A 3 pontos.
//   • Obrigatório só nos slots de habilidades criadas (Técnicas e Magias);
//     habilidades de raça e classe podem ter os níveis, mas não precisam.
//
//   skillNivel.RANKS                ['F','E','D','C','B','A','S']
//   skillNivel.total(rank)          níveis que o Rank pede (E → 2)
//   skillNivel.ler(sk)              { c, p, soma, esperado, falta, definido }
//   skillNivel.custo(rank)          pontos para subir desse Rank (ou 0 = não sobe)
//   skillNivel.proximo(rank)        Rank seguinte (ou '')
//   skillNivel.evoluir(sk, 'c'|'p') sobe 1 Rank e +1 no nível escolhido (muda sk)
//   skillNivel.completar(sk)        acerta a soma ao Rank, pondo o que falta no menor
// =========================================================================
(() => {
  const N = BW.core.skillNivel = {};
  const RANKS = N.RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
  const MAX = { c: 3, p: 4 };
  const CUSTO = { E: 1, D: 1, C: 2, B: 3 };
  const idx = r => RANKS.indexOf(String(r || 'E').toUpperCase());

  N.total = rank => Math.max(0, idx(rank) - idx('E')) + 2;
  N.custo = rank => CUSTO[String(rank || 'E').toUpperCase()] || 0;
  N.proximo = rank => { const i = idx(rank); return i >= 0 && i < RANKS.length - 1 ? RANKS[i + 1] : ''; };
  N.max = k => MAX[k];

  const num = v => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : 0; };

  N.ler = sk => {
    const rank = String(sk?.rank || 'E').toUpperCase();
    const definido = num(sk?.complexity) > 0 || num(sk?.power) > 0;
    // sem dado no Rank E, as duas valem 1 (o começo da regra)
    const c = num(sk?.complexity) || 1;
    const p = num(sk?.power) || 1;
    const esperado = idx(rank) < idx('E') ? 0 : N.total(rank);
    return { c, p, soma: c + p, esperado, falta: esperado ? esperado - (c + p) : 0, definido };
  };

  N.evoluir = (sk, qual) => {
    const prox = N.proximo(sk.rank);
    if (!prox) return false;
    const atual = N.ler(sk);
    sk.complexity = atual.c;
    sk.power = atual.p;
    sk.rank = prox;
    const k = qual === 'c' ? 'complexity' : 'power';
    const lim = qual === 'c' ? MAX.c : MAX.p;
    if (sk[k] < lim) sk[k] += 1;
    else sk[qual === 'c' ? 'power' : 'complexity'] += 1; // a outra recebe se esta já está no máximo
    return true;
  };

  N.completar = sk => {
    const a = N.ler(sk);
    sk.complexity = a.c;
    sk.power = a.p;
    let falta = a.falta;
    while (falta > 0) {
      if (sk.complexity < MAX.c && sk.complexity <= sk.power) sk.complexity++;
      else sk.power++;
      falta--;
    }
    return sk;
  };
})();
