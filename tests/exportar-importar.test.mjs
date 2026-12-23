// Exportar / Importar: o arquivo do livro leva só o livro; o da ficha, só a ficha.
//   Livro: medalhão "Exportar" → Exportar livro / Importar livro (exportJSON / importJSON, legacy/grimoire.js)
//   Ficha: Ficha → Exportar ficha / Importar ficha (exportPlayerSheetJSON / importPlayerSheetJSON, legacy/sheet.js)
import fs from 'fs';
import path from 'path';
import { openApp, ROOT } from './lib/app.mjs';

const odinson = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'odinson.json'), 'utf8');
const app = await openApp('Exportar / Importar (livro e ficha)');
const { ev, check } = app;

// Ajudas na página: pega o arquivo que o botão baixaria e entrega um arquivo a uma caixa de arquivo
await ev(`(() => {
  window.__baixados = [];
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = blob => { const id = orig(blob); window.__baixados.push(blob); return id; };
  HTMLAnchorElement.prototype.click = function () { window.__nomeBaixado = this.download; };
  window.__ultimoBaixado = async () => JSON.parse(await window.__baixados[window.__baixados.length - 1].text());
  window.__entregar = async (inp, obj, nome) => {
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(obj)], nome, { type: 'application/json' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(r => setTimeout(r, 600));
  };
  window.__avisos = () => [...document.querySelectorAll('.aviso-rapido')].map(a => a.textContent).join(' | ');
  window.__limparAvisos = () => document.querySelectorAll('.aviso-rapido').forEach(a => a.remove());
  playerSheet = ensureSheetStructure(JSON.parse(${JSON.stringify(odinson)}));
  savePlayerSheet();
})()`);

const LIVRO_OK = ['version', 'systemName', 'author', 'bookRevision', 'bookBase', 'layoutV53', 'effectsV54', 'sections', 'elementIcons', 'timeline', 'shop', 'trainingGuide'];

// ---- Nomes dos botões ----
const nomes = await ev(`(async () => {
  document.querySelector('.medalhao[data-rota="gaveta-dados"]').click(); // abre como o clique do usuário
  await new Promise(r => setTimeout(r, 150));
  const bloco = document.querySelector('[data-gaveta="dados"]');
  const visivel = !bloco.hidden && bloco.offsetHeight > 0;
  const txt = bloco.textContent.replace(/\\s+/g, ' ');
  const medalhao = document.querySelector('.medalhao[data-rota="gaveta-dados"]').textContent.trim();
  const titulo = document.getElementById('gaveta-titulo').textContent;
  BW.shell.fecharGaveta && BW.shell.fecharGaveta();
  openCharacterSheetView();
  await new Promise(r => setTimeout(r, 200));
  const ficha = document.querySelector('[data-acao="ficha.exportar"]')?.textContent.trim();
  const fichaImp = document.querySelector('[data-acao-mudar="ficha.importar"]')?.closest('label')?.textContent.trim();
  const mestre = document.getElementById('export-players-json-btn').textContent.trim();
  return { txt, visivel, medalhao, titulo, ficha, fichaImp, mestre,
    velhos: /Backup JSON|Carregar JSON|Dados & Backup|JSON jogadores/.test(document.body.innerHTML) };
})()`);
check('medalhão "Exportar" abre a gaveta "Exportar / Importar" com o bloco do livro', nomes.medalhao === 'Exportar' && nomes.titulo === 'Exportar / Importar' && nomes.visivel, nomes);
check('gaveta: "Exportar livro" e "Importar livro", com a explicação do que vai', nomes.txt.includes('Exportar livro') && nomes.txt.includes('Importar livro') && nomes.txt.includes('Só o livro'), nomes.txt);
check('Ficha: "Exportar ficha" e "Importar ficha"; Mestre: "Livro jogadores"', nomes.ficha === 'Exportar ficha' && nomes.fichaImp === 'Importar ficha' && nomes.mestre === 'Livro jogadores', nomes);
check('nenhum nome antigo (Backup JSON, Carregar JSON, Dados & Backup, JSON jogadores)', !nomes.velhos);

// ---- Exportar livro ----
const exp = await ev(`(async () => {
  appData.bookUpdateSnooze = 'lembrar-depois';
  appData.notices = [{ titulo: 'aviso antigo' }];
  appData.lixoDoAparelho = 1;
  appData.trainingGuide = 'Guia do Mestre';
  getShopData(); // a Loja nasce na 1ª vez que é aberta
  exportJSON();
  const d = await __ultimoBaixado();
  return { chaves: Object.keys(d), nome: __nomeBaixado, secoes: d.sections.length === appData.sections.length,
    tempo: !!d.timeline, loja: !!d.shop, guia: d.trainingGuide, icones: d.elementIcons !== undefined || appData.elementIcons === undefined };
})()`);
check('Exportar livro: só chaves do livro', exp.chaves.every(k => LIVRO_OK.includes(k)), exp.chaves);
check('Exportar livro: capítulos, Linha do Tempo, Loja, Guia de Treino e ícones de elemento', exp.secoes && exp.tempo && exp.loja && exp.guia === 'Guia do Mestre' && exp.icones, exp);
check('Exportar livro: sem preferência do aparelho nem restos (lembrar depois, avisos antigos)', !exp.chaves.includes('bookUpdateSnooze') && !exp.chaves.includes('notices') && !exp.chaves.includes('lixoDoAparelho'), exp.chaves);
check('Exportar livro: arquivo bits_world_livro.json', exp.nome === 'bits_world_livro.json', exp.nome);

const jog = await ev(`(async () => {
  isGMMode = true;
  appData.sections[1].restricted = true;
  exportJSON(true);
  const d = await __ultimoBaixado();
  delete appData.sections[1].restricted;
  isGMMode = false;
  return { chaves: Object.keys(d), sem: !d.sections.some(s => s.id === appData.sections[1].id), nome: __nomeBaixado };
})()`);
check('Livro jogadores: só chaves do livro, sem o capítulo trancado', jog.chaves.every(k => LIVRO_OK.includes(k)) && jog.sem && jog.nome === 'bits_world_livro_jogadores.json', jog);

// ---- Importar livro ----
const imp = await ev(`(async () => {
  __limparAvisos();
  const livro = JSON.parse(JSON.stringify(bookFileData(appData)));
  livro.sections[0].title = 'Capítulo Homebrew';
  livro.sections.push({ id: 'homebrew-x', title: 'Classe Homebrew', items: [] });
  // coisas que não são do livro, coladas no arquivo
  livro.sheets = [{ info: { name: 'Intrusa' }, attributes: {} }];
  livro.info = { name: 'Intrusa' };
  livro.bookUpdateSnooze = 'do-arquivo';
  livro.lixo = 123;
  const slots0 = sheetsStore.sheets.length, ficha0 = JSON.stringify(playerSheet);
  await __entregar(document.getElementById('import-json-input'), livro, 'homebrew.json');
  return { titulo: appData.sections[0].title, novo: appData.sections.some(s => s.id === 'homebrew-x'),
    chaves: Object.keys(appData), snooze: appData.bookUpdateSnooze,
    fichas: sheetsStore.sheets.length === slots0 && JSON.stringify(playerSheet) === ficha0, aviso: __avisos() };
})()`);
check('Importar livro: traz os capítulos novos e editados (homebrew)', imp.titulo === 'Capítulo Homebrew' && imp.novo, imp);
check('Importar livro: o que não é livro no arquivo fica de fora (fichas, lixo)', !imp.chaves.includes('sheets') && !imp.chaves.includes('info') && !imp.chaves.includes('lixo'), imp.chaves);
check('Importar livro: "lembrar depois" continua o deste aparelho', imp.snooze === 'lembrar-depois', imp.snooze);
check('Importar livro: fichas intactas e aviso "Livro importado"', imp.fichas && imp.aviso.includes('Livro importado'), imp);

const impFicha = await ev(`(async () => {
  __limparAvisos();
  const velha = JSON.parse(${JSON.stringify(odinson)});
  velha.info.name = 'Ficha pelo botão do livro';
  velha.sections = [{ id: 'colado', title: 'Capítulo colado na ficha', items: [] }];
  const slots0 = sheetsStore.sheets.length, livro0 = JSON.stringify(appData.sections);
  await __entregar(document.getElementById('import-json-input'), velha, 'ficha.json');
  return { slots: sheetsStore.sheets.length - slots0, livro: JSON.stringify(appData.sections) === livro0, aviso: __avisos() };
})()`);
check('Importar livro recusa uma ficha (mesmo com capítulos colados): nenhum slot novo, livro igual, aviso para usar Importar ficha', impFicha.slots === 0 && impFicha.livro && impFicha.aviso.includes('Importar ficha'), impFicha);

const impBackup = await ev(`(async () => {
  __limparAvisos();
  const backup = JSON.parse(JSON.stringify(buildFullBackupObject()));
  backup.book.sections[0].title = 'Capítulo do Backup';
  backup.book.lixo = 1;
  const slots0 = sheetsStore.sheets.length, ficha0 = JSON.stringify(playerSheet);
  await __entregar(document.getElementById('import-json-input'), backup, 'BitsWorld_Backup_Completo.json');
  return { titulo: appData.sections[0].title, lixo: 'lixo' in appData,
    fichas: sheetsStore.sheets.length === slots0 && JSON.stringify(playerSheet) === ficha0, aviso: __avisos() };
})()`);
check('Importar livro com um Backup Completo: só o livro de dentro dele; fichas intactas', impBackup.titulo === 'Capítulo do Backup' && !impBackup.lixo && impBackup.fichas && !impBackup.aviso.includes('incompatível'), impBackup);

// ---- Exportar ficha ----
const expF = await ev(`(async () => {
  playerSheet.sections = [{ id: 'nao-devia' }];
  playerSheet.timeline = { entries: [] };
  exportPlayerSheetJSON();
  const d = await __ultimoBaixado();
  delete playerSheet.sections; delete playerSheet.timeline;
  return { chaves: Object.keys(d), nome: __nomeBaixado, ficha: d.info?.name === playerSheet.info.name && !!d.attributes };
})()`);
check('Exportar ficha: a ficha, sem partes do livro', expF.ficha && !expF.chaves.includes('sections') && !expF.chaves.includes('timeline'), expF.chaves);
check('Exportar ficha: arquivo Ficha_BitsWorld_<nome>.json', /^Ficha_BitsWorld_.+\.json$/.test(expF.nome), expF.nome);

// ---- Importar ficha ----
const inpFicha = `document.querySelector('[data-acao-mudar="ficha.importar"]')`;
const impF = await ev(`(async () => {
  openCharacterSheetView();
  await new Promise(r => setTimeout(r, 200));
  __limparAvisos();
  const f = JSON.parse(${JSON.stringify(odinson)});
  f.info.name = 'Ficha Importada';
  f.sections = [{ id: 'intrusa', title: 'Capítulo intruso', items: [] }];
  f.shop = { items: [] };
  f.book = { sections: [] };
  const slots0 = sheetsStore.sheets.length, livro0 = JSON.stringify(appData);
  await __entregar(${inpFicha}, f, 'ficha.json');
  return { slots: sheetsStore.sheets.length - slots0, nome: playerSheet.info.name,
    chaves: Object.keys(playerSheet), livro: JSON.stringify(appData) === livro0, aviso: __avisos() };
})()`);
check('Importar ficha: entra num slot novo', impF.slots === 1 && impF.nome === 'Ficha Importada' && impF.aviso.includes('importada'), impF);
check('Importar ficha: partes do livro coladas no arquivo ficam de fora', !impF.chaves.includes('sections') && !impF.chaves.includes('shop') && !impF.chaves.includes('book'), impF.chaves);
check('Importar ficha: o livro não muda', impF.livro);

const impVelha = await ev(`(async () => {
  const velha = JSON.parse(${JSON.stringify(odinson)});
  velha.sheetVersion = '2.1';
  velha.info.name = 'Ficha Antiga';
  ['basicAttacks', 'trainings', 'effects', 'storyImages', 'progression', 'token'].forEach(k => delete velha[k]);
  const slots0 = sheetsStore.sheets.length;
  await __entregar(${inpFicha}, velha, 'velha.json');
  return { slots: sheetsStore.sheets.length - slots0, nome: playerSheet.info.name, versao: playerSheet.sheetVersion,
    campos: Array.isArray(playerSheet.effects) && Array.isArray(playerSheet.trainings) && Array.isArray(playerSheet.storyImages) };
})()`);
check('Importar ficha antiga (2.1): slot novo, versão atual, campos novos completos', impVelha.slots === 1 && impVelha.nome === 'Ficha Antiga' && impVelha.versao === '2.2' && impVelha.campos, impVelha);

const recusa = await ev(`(async () => {
  const slots0 = sheetsStore.sheets.length, livro0 = JSON.stringify(appData);
  openCharacterSheetView(); await new Promise(r => setTimeout(r, 150));
  __limparAvisos();
  await __entregar(${inpFicha}, bookFileData(appData), 'livro.json');
  const livro = __avisos();
  openCharacterSheetView(); await new Promise(r => setTimeout(r, 150));
  __limparAvisos();
  await __entregar(${inpFicha}, buildFullBackupObject(), 'backup.json');
  const backup = __avisos();
  return { slots: sheetsStore.sheets.length - slots0, livroIgual: JSON.stringify(appData) === livro0, livro, backup };
})()`);
check('Importar ficha recusa o livro (aviso para usar Importar livro)', recusa.livro.includes('Importar livro'), recusa.livro);
check('Importar ficha recusa um Backup Completo (aviso para usar o Menu)', recusa.backup.includes('Restaurar backup'), recusa.backup);
check('nas recusas, nenhum slot novo e o livro igual', recusa.slots === 0 && recusa.livroIgual, recusa);

await app.finish();
