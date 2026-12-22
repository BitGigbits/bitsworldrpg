// Complexidade e Poder das habilidades criadas (BW.core.skillNivel, Livro → Habilidades & Fontes → Ranqueamento)
// e a caixinha Complexidade/Poder no slot da ficha.
import { openApp } from './lib/app.mjs';

const app = await openApp('Complexidade e Poder das skills');
const { ev, check } = app;

// --- Complexidade e Poder (BW.core.skillNivel) ---
const n = await ev(`(() => {
  const SN = BW.core.skillNivel;
  const r = {};
  const sk = { name: 'Bola de Fogo', rank: 'E' };
  r.inicio = SN.ler(sk);
  SN.evoluir(sk, 'c'); r.d = { rank: sk.rank, ...SN.ler(sk) };
  SN.evoluir(sk, 'p'); r.c = { rank: sk.rank, ...SN.ler(sk) };
  const velha = { name: 'Velha', rank: 'C' };
  SN.completar(velha); r.completa = SN.ler(velha);
  const cheia = { name: 'Cheia', rank: 'B', complexity: 3, power: 2 };
  SN.evoluir(cheia, 'c'); r.cheia = { rank: cheia.rank, ...SN.ler(cheia) };
  return r;
})()`);
check('skill Rank E começa com Complexidade 1 e Poder 1', n.inicio.c === 1 && n.inicio.p === 1 && n.inicio.falta === 0, n.inicio);
check('ponto no slot: Rank E → D leva a skill e dá +1 Complexidade', n.d.rank === 'D' && n.d.c === 2 && n.d.p === 1, n.d);
check('Rank D → C com +1 Poder', n.c.rank === 'C' && n.c.c === 2 && n.c.p === 2, n.c);
check('skill antiga sem níveis: completar preenche a soma do Rank', n.completa.soma === n.completa.esperado && n.completa.falta === 0, n.completa);
check('Complexidade no máximo (3): o +1 vai para o Poder', n.cheia.rank === 'A' && n.cheia.c === 3 && n.cheia.p === 3, n.cheia);

// --- Ficha: caixinha Complexidade/Poder no slot ---
const f = await ev(`(() => {
  playerSheet = ensureSheetStructure(createDefaultPlayerSheet());
  playerSheet.techniques = [{ name: 'Golpe Duplo', rank: 'E', complexity: 1, power: 1, desc: '' }];
  savePlayerSheet(); openCharacterSheetView();
  const caixa = document.querySelector('.nivel-skill');
  return { tem: !!caixa, estado: caixa && caixa.dataset.estado, selects: document.querySelectorAll('[data-acao-mudar="ficha.skillNivel"]').length };
})()`);
check('ficha: slot de técnica mostra a caixinha Complexidade/Poder', f.tem && f.estado === 'ok' && f.selects >= 2, f);

await app.finish();
