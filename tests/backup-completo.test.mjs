// Backup Completo, ida e volta: baixa o backup, bagunça tudo, restaura pelo arquivo e confere que
// fichas (com retrato guardado no navegador), livro (com Linha do Tempo) e simulador voltam iguais,
// gravados nas mesmas chaves do localStorage, e que as preferências (fora do backup) não mudam.
import { openApp } from './lib/app.mjs';

const app = await openApp('Backup Completo: ida e volta');
const { ev, sleep, check } = app;

// Estado conhecido: 2 fichas (uma com retrato em imagem), entrada na Linha do Tempo, histórico no simulador
const antes = await ev(`(async () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  playerSheet.info.name = 'Ficha Um'; playerSheet.info.level = 3; playerSheet.notes = 'Sequela: nenhuma ainda.';
  playerSheet.portrait = await saveMediaDataUrl(PNG);
  savePlayerSheet();
  const outra = ensureSheetStructure(JSON.parse(JSON.stringify(playerSheet))); outra.info.name = 'Ficha Dois'; outra.portrait = '';
  sheetsStore.sheets.push({ id: 'sheet_teste_2', updatedAt: Date.now(), data: outra }); persistSheetsStore(true);
  appData.timeline.entries.push({ id: 'tl-teste', title: 'Batalha de teste', year: 12, links: [] }); saveDataToLocal();
  simState.history = [{ label: 'Teste', total: 12 }]; saveSimState();
  BW.core.guardar.gravar(BW_A11Y_KEY, { zoom: 110, contrast: true, motion: false, underline: false });
  window.__baixados = [];
  const orig = URL.createObjectURL; window.__origURL = orig;
  URL.createObjectURL = b => { window.__baixados.push(b); return 'blob:teste'; };
  HTMLAnchorElement.prototype.__click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { };
  downloadFullBackup(true);
  window.__backup = await window.__baixados[0].text();
  return {
    fichas: sheetsStore.sheets.map(s => s.data.info.name), ativa: sheetsStore.activeId,
    livro: JSON.stringify(appData.sections), tempo: JSON.stringify(appData.timeline), sim: JSON.stringify(simState.history),
    retrato: resolveMediaSrc(playerSheet.portrait), chaves: { livro: !!localStorage.getItem(STORAGE_KEY), fichas: !!localStorage.getItem(SHEETS_STORE_KEY), sim: !!localStorage.getItem(SIM_STORAGE_KEY) }
  };
})()`);
const bk = await ev(`JSON.parse(window.__backup)`);
check('backup: tipo, fichas, livro e simulador no arquivo', bk.type === 'bitsworld-full-backup' && bk.sheetsStore.sheets.length === antes.fichas.length && Array.isArray(bk.book.sections) && Array.isArray(bk.simState.history));
check('backup: retrato vai embutido (não depende do navegador)', JSON.stringify(bk.sheetsStore).includes('data:image/png;base64'));

// Bagunça: apaga a 2ª ficha, muda nome e livro, limpa histórico e a imagem guardada
await ev(`(() => {
  sheetsStore.sheets = sheetsStore.sheets.filter(s => s.id !== 'sheet_teste_2'); playerSheet.info.name = 'Trocado'; persistSheetsStore(true);
  appData.sections[0].title = 'Capítulo trocado'; appData.timeline.entries = appData.timeline.entries.filter(e => e.id !== 'tl-teste'); saveDataToLocal();
  simState.history = []; saveSimState();
})()`);

// Restaura pelo arquivo (mesmo caminho do botão)
await ev(`(() => {
  const f = new File([window.__backup], 'backup.json', { type: 'application/json' });
  importFullBackup({ target: { files: [f], value: 'x' } });
})()`);
await sleep(500);
await ev(`document.getElementById('confirm-modal-ok-btn').click()`);
await sleep(1200);
const depois = await ev(`(() => {
  const lido = k => JSON.parse(localStorage.getItem(k) || 'null');
  const r = {
    fichas: sheetsStore.sheets.map(s => s.data.info.name), ativa: sheetsStore.activeId,
    livro: JSON.stringify(appData.sections), tempo: JSON.stringify(appData.timeline), sim: JSON.stringify(simState.history),
    retratoRef: playerSheet.portrait, retrato: resolveMediaSrc(playerSheet.portrait),
    gravadoFichas: (lido(SHEETS_STORE_KEY)?.sheets || []).map(s => s.data.info.name), gravadoLivro: lido(STORAGE_KEY)?.sections?.[0]?.title, gravadoSim: (lido(SIM_STORAGE_KEY)?.history || []).length,
    a11y: lido(BW_A11Y_KEY), segundoBackup: window.__baixados.length
  };
  URL.createObjectURL = window.__origURL; HTMLAnchorElement.prototype.click = HTMLAnchorElement.prototype.__click;
  return r;
})()`);
check('restaurar: as fichas voltam (as duas, mesma ativa)', JSON.stringify(depois.fichas) === JSON.stringify(antes.fichas) && depois.ativa === antes.ativa, { antes: antes.fichas, depois: depois.fichas });
const semIdb = t => t.replace(/idb:\/\/m_\d+_\w+/g, 'idb://*');
check('restaurar: livro e Linha do Tempo iguais', semIdb(depois.livro) === semIdb(antes.livro) && depois.tempo === antes.tempo);
check('restaurar: histórico do simulador igual', depois.sim === antes.sim, depois.sim);
check('restaurar: retrato volta para o navegador (idb://) com a mesma imagem', /^idb:\/\//.test(depois.retratoRef) && depois.retrato === antes.retrato, depois.retratoRef);
check('restaurar: gravado nas mesmas chaves do localStorage', JSON.stringify(depois.gravadoFichas) === JSON.stringify(antes.fichas) && depois.gravadoLivro === JSON.parse(antes.livro)[0].title && depois.gravadoSim === 1, depois);
check('restaurar: preferências (fora do backup) não mudam', depois.a11y?.zoom === 110 && depois.a11y?.contrast === true, depois.a11y);
check('restaurar: antes de substituir, baixa um backup do estado atual', depois.segundoBackup === 2, depois.segundoBackup);
await app.finish();
