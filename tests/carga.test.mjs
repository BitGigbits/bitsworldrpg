// Carga sem erro: abre cada tela, cada modo da gaveta e as janelas principais e confere que
// (1) nenhum erro aparece (exceção, console.error ou diagnóstico) e (2) todo data-acao,
// data-acao-mudar e data-acao-digitar desenhado tem uma ação registrada.
// Rede de segurança para limpezas: nome trocado ou função removida quebra aqui.
import { openApp } from './lib/app.mjs';

const app = await openApp('Carga sem erro (telas, gaveta e janelas)');
const { ev, sleep, check } = app;

await ev(`(() => {
  window.__erros = [];
  const orig = console.error;
  console.error = (...a) => { window.__erros.push(a.map(String).join(' ').slice(0, 200)); orig.apply(console, a); };
  isGMMode = true;
  window.fecharJanelas = () => document.querySelectorAll('.modal:not(.hidden)').forEach(m => m.classList.add('hidden'));
})()`);

const semRegistro = () => ev(`(() => {
  const faltam = new Set();
  [['data-acao', 'acao'], ['data-acao-mudar', 'acaoMudar'], ['data-acao-digitar', 'acaoDigitar']].forEach(([attr, ds]) =>
    document.querySelectorAll('[' + attr + ']').forEach(el => { const n = el.dataset[ds]; if (n && !BW.ui.acao.existe(n)) faltam.add(n); }));
  return [...faltam];
})()`);

const passos = [
  ...['jogar', 'simulador', 'ficha', 'treino', 'menu', 'tempo', 'mesa', 'estilo'].map(r => [`tela ${r}`, `BW.shell.ir('${r}')`]),
  ...['codex', 'livro', 'compendio', 'grimorio', 'gaveta-mestre', 'gaveta-dados'].map(m => [`gaveta ${m}`, `BW.shell.abrirGaveta('${m}')`]),
  ['capítulo do livro', `BW.shell.fecharGaveta(); selectSection(appData.sections[0].id)`],
  ['verbete aberto', `const L0 = appData.sections.find(x => x.items?.length); BW.telas.livro.abrir(L0.id, L0.items[0].id)`],
  ['busca do Códex', `BW.codex.abrirBusca()`],
  ...['wizard', 'gerador', 'fichas', 'validar', 'loja', 'levelup', 'livro', 'mecanicas', 'diag', 'a11y'].map(k => [`janela ${k}`,
    `fecharJanelas(); BW.shell.ir('menu'); document.querySelector('[data-acao="menu.atalho"][data-arg="${k}"]').click()`]),
  ['Roll20', `fecharJanelas(); openRoll20Export()`],
  ['editor do Mestre', `fecharJanelas(); openEditorModal(appData.sections[0].id, appData.sections[0].items[0]?.id)`]
];

for (const [nome, js] of passos) {
  let erro = '';
  try { await ev(js); } catch (e) { erro = String(e.message).slice(0, 200); }
  await sleep(250);
  const faltam = await semRegistro();
  check(`${nome}: abre sem erro`, !erro, erro);
  check(`${nome}: todo data-acao tem registro`, !faltam.length, faltam);
}

const fim = await ev(`({ erros: window.__erros, diag: (typeof bwDiagUnseenErrors === 'function' ? bwDiagUnseenErrors() : 0) })`);
check('nenhum console.error', !fim.erros.length, fim.erros.slice(0, 5));
check('nenhum erro no Diagnóstico', !fim.diag, fim.diag);
await app.finish();
