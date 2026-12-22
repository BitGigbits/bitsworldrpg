// Códex (UI/UX 2.3): busca única (Ctrl+K), links para os verbetes, leitura em
// painel lateral que não trava a ficha, e Compêndio em lista densa.
import fs from 'fs';
import { openApp } from './lib/app.mjs';

const app = await openApp('Códex');
const { ev, check, sleep } = app;
const odinson = fs.readFileSync(new URL('./fixtures/odinson.json', import.meta.url), 'utf8');
await ev(`playerSheet = ensureSheetStructure(JSON.parse(${JSON.stringify(odinson)})); savePlayerSheet(); BW.telas.ficha.definirModo('jogar'); BW.shell.ir('jogar'); 1`);
await sleep(300);

// Índice: habilidade leva ao verbete que a traz; nome com |F| também acha
const achar = await ev(`(() => { const a = BW.codex.achar('Adaptabilidade'), b = BW.codex.achar('Kan |F|'), c = BW.codex.achar('Nome que não existe');
  return { a: a && a.sec.id + '/' + a.item.title, b: b && b.sec.id, c }; })()`);
check('achar: habilidade → verbete que a traz; ignora |F| e (Rank)', achar.a === 'racas/Humano' && achar.b === 'habilidades-fonte' && achar.c === null, achar);

// Ctrl+K abre a busca com foco; resultados de vários tipos; ↓ e Enter abrem
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))`); await sleep(150);
const busca = await ev(`(() => {
  const c = document.getElementById('codex-busca-campo');
  const o = { aberta: !!document.getElementById('bw-codex-busca'), foco: document.activeElement === c };
  c.value = 'humano'; c.dispatchEvent(new Event('input', { bubbles: true }));
  o.tipos = [...new Set([...document.querySelectorAll('.codex-achado')].map(b => b.dataset.tipo))];
  c.value = 'linha do'; c.dispatchEvent(new Event('input', { bubbles: true }));
  o.tela = document.querySelector('.codex-achado')?.dataset.tipo;
  c.value = 'fenda de magma'; c.dispatchEvent(new Event('input', { bubbles: true }));
  o.ficha = [...document.querySelectorAll('.codex-achado')].some(b => b.dataset.tipo === 'ficha');
  c.value = 'molhado'; c.dispatchEvent(new Event('input', { bubbles: true }));
  o.efeito = [...document.querySelectorAll('.codex-achado')].some(b => b.dataset.tipo === 'efeito');
  c.value = 'humano'; c.dispatchEvent(new Event('input', { bubbles: true }));
  return o;
})()`);
check('Ctrl+K abre a busca com o cursor no campo', busca.aberta && busca.foco, busca);
check('busca única acha verbetes, telas, efeitos e a própria ficha', busca.tipos.includes('verbete') && busca.tela === 'tela' && busca.ficha && busca.efeito, busca);
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`); await sleep(250);
const leitura = await ev(`(() => {
  const m = document.getElementById('detail-modal');
  const caixa = m.querySelector('.modal__caixa').getBoundingClientRect();
  const alvo = document.elementFromPoint(200, 300);
  return { aberta: !m.classList.contains('hidden'), buscaFechou: !document.getElementById('bw-codex-busca'), titulo: document.getElementById('modal-title').textContent,
    direita: caixa.right >= document.documentElement.clientWidth - 2 && caixa.left > document.documentElement.clientWidth / 3, fichaUsavel: !!alvo && !m.contains(alvo) && !!alvo.closest('#content-area, .trilho, .topo') };
})()`);
check('Enter abre o verbete e fecha a busca', leitura.aberta && leitura.buscaFechou && leitura.titulo === 'Humano', leitura);
check('leitura em painel lateral, com a ficha visível e clicável ao lado', leitura.direita && leitura.fichaUsavel, leitura);

// Links: nome da carta (Jogar) e 📖 na ficha (Editar) abrem o verbete; outro link troca o verbete
const links = await ev(`(async () => {
  const w = () => new Promise(r => setTimeout(r, 80));
  const l = document.querySelector('.carta .codex-link');
  l.click(); await w();
  const o = { cartas: document.querySelectorAll('.carta .codex-link').length, trocou: document.getElementById('modal-title').textContent !== 'Humano' };
  closeDetailModal();
  BW.telas.ficha.definirModo('editar'); BW.shell.ir('ficha'); await w();
  o.editar = document.querySelectorAll('#content-area [data-acao="codex.abrir"]').length;
  return o;
})()`);
check('nomes de ações viram link para o verbete (Jogar) e há 📖 no modo Editar', links.cartas > 0 && links.trocou && links.editar > 0, links);

// Clicar fora do painel de leitura fecha; dentro dele, não; link do Códex troca o verbete
const fora = await ev(`(async () => {
  const w = () => new Promise(r => setTimeout(r, 80));
  const m = document.getElementById('detail-modal');
  const toque = el => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
  const aberta = () => !m.classList.contains('hidden');
  openDetailModal('racas', appData.sections.find(s => s.id === 'racas').items[0].id); await w();
  const o = { abriu: aberta() };
  toque(document.getElementById('modal-title')); o.dentro = aberta();
  const link = document.querySelector('#content-area [data-acao="codex.abrir"]');
  if (link) { toque(link); o.link = aberta(); }
  toque(document.getElementById('content-area')); o.fora = aberta();
  return o;
})()`);
check('clicar fora do painel de leitura fecha; dentro (e num link do Códex) não', fora.abriu && fora.dentro && fora.link !== false && !fora.fora, fora);

// Compêndio em lista densa; Livro de Regras em cartões
const lista = await ev(`(async () => {
  const w = () => new Promise(r => setTimeout(r, 120));
  BW.shell.ir('cap-racas'); await w();
  const o = { racas: !!document.querySelector('.verbetes--lista'), itens: document.querySelectorAll('.verbetes--lista .verbete').length, total: appData.sections.find(s => s.id === 'racas').items.length };
  BW.shell.ir('cap-subclasses'); await w();
  const caixas = [...document.querySelectorAll('.verbetes--lista .verbete__imagem')].map(e => e.getBoundingClientRect());
  o.imgs = caixas.length; o.linhas = document.querySelectorAll('.verbetes--lista .verbete').length;
  o.tamanhos = [...new Set(caixas.map(c => Math.round(c.width) + 'x' + Math.round(c.height)))];
  o.proporcao = caixas.length ? Math.round(caixas[0].width / caixas[0].height * 10) / 10 : 0;
  BW.shell.ir('cap-introducao'); await w();
  o.livro = !document.querySelector('.verbetes--lista') && document.querySelectorAll('.verbete').length > 0;
  return o;
})()`);
check('Compêndio em lista densa (um por registro); Livro de Regras continua em cartões', lista.racas && lista.itens === lista.total && lista.livro, lista);
check('lista de subclasses: toda linha tem a imagem (ou a vaga) no mesmo tamanho, na proporção 5:2 do enquadramento', lista.imgs === lista.linhas && lista.tamanhos.length === 1 && lista.proporcao === 2.5, lista);

await app.finish();
