// Backup por partes (screens/backups.js) e auto-organizador da Linha do Tempo
// (core/linha-tempo.js). Casos de borda: arquivo errado, substituir x adicionar,
// id repetido em outro capítulo, imagem do navegador embutida, regras do ano.
import { openApp } from './lib/app.mjs';

const app = await openApp('Backup por partes e Linha do Tempo');
const { ev, check, sleep } = app;

// Baixar = guardar o objeto (sem abrir o diálogo de download)
await ev(`window.__baixados = []; downloadJSONFile = (obj, nome) => window.__baixados.push({ obj: JSON.parse(JSON.stringify(obj)), nome })`);
// "Escolher arquivo": evento falso com um File de verdade
await ev(`window.__arquivo = obj => ({ target: { value: 'x', files: [new File([typeof obj === 'string' ? obj : JSON.stringify(obj)], 'b.json')] } })`);
const confirmar = async () => { await ev(`document.getElementById('confirm-modal-ok-btn').click()`); await sleep(250); };
const confirmacao = () => ev(`document.getElementById('confirm-modal').classList.contains('hidden') ? '' : document.getElementById('confirm-modal').textContent.replace(/\\s+/g, ' ')`);

// ---- Avisos
await ev(`isGMMode = true; updateGMUI(); appData.notices = [{ id: 'a1', title: 'Sessão', text: 'sábado', date: '01/12/2026', pinned: true, color: 'ruby' }]; BW.shell.ir('menu')`); await sleep(300);
check('Quadro de Avisos tem 💾 Backup e 📥 Importar no Modo Mestre', await ev(`!!document.querySelector('.menu-quadro [data-acao="backup.avisos"]') && !!document.querySelector('.menu-quadro [data-acao-mudar="backup.importarAvisos"]')`));
await ev(`document.querySelector('[data-acao="backup.avisos"]').click()`); await sleep(100);
const bAv = await ev(`window.__baixados[0]`);
check('backup dos avisos baixa só os avisos', bAv && bAv.obj.type === 'bitsworld-avisos' && bAv.obj.notices.length === 1 && !bAv.obj.sections && /^BitsWorld_Avisos_/.test(bAv.nome), bAv?.nome);

await ev(`BW.telas.backups.importarAvisos(__arquivo({ type: 'bitsworld-avisos', notices: [{ id: 'a1', title: 'Sessão (nova data)', pinned: false }, { id: 'a2', title: 'Regra nova' }] }))`); await sleep(250);
check('importar avisos mostra 1 novo e 1 substituído', /1 novo e 1 substituído/.test(await confirmacao()), await confirmacao());
await confirmar();
const av = await ev(`appData.notices.map(n => n.id + ':' + n.title).join(',')`);
check('importar avisos substitui o mesmo id e junta o novo', av === 'a1:Sessão (nova data),a2:Regra nova', av);
await ev(`BW.telas.backups.importarAvisos(__arquivo({ type: 'bitsworld-registro', item: {} }))`); await sleep(200);
check('arquivo de outro tipo é recusado sem perguntar', (await confirmacao()) === '' && await ev(`appData.notices.length`) === 2);
await ev(`BW.telas.backups.importarAvisos(__arquivo('{ quebrado'))`); await sleep(200);
check('JSON quebrado é recusado', (await confirmacao()) === '');
await ev(`isGMMode = false; updateGMUI(); renderMenuView()`); await sleep(150);
check('jogador não vê os botões de backup dos avisos', await ev(`!document.querySelector('[data-acao="backup.avisos"]')`));

// ---- Registro
await ev(`isGMMode = true; updateGMUI(); selectSection('racas')`); await sleep(300);
check('capítulo tem 📥 Importar registro no Modo Mestre', await ev(`!document.getElementById('import-item-btn').classList.contains('hidden')`));
const orig = await ev(`(() => { const s = appData.sections.find(x => x.id === 'racas'); const i = s.items[0]; i.image = 'idb://teste-img'; return { id: i.id, titulo: i.title, n: s.items.length }; })()`);
await ev(`window.__resolve = resolveMediaSrc; resolveMediaSrc = v => v === 'idb://teste-img' ? 'data:image/png;base64,AAAA' : window.__resolve(v)`);
await ev(`window.__baixados = []; document.querySelector('[data-acao="backup.registro"][data-arg="racas|${orig.id}"]').click()`); await sleep(100);
const bReg = await ev(`window.__baixados[0]`);
check('💾 do cartão baixa só aquele registro, com a imagem embutida', bReg && bReg.obj.type === 'bitsworld-registro' && bReg.obj.item.id === orig.id && bReg.obj.section.id === 'racas' && bReg.obj.item.image === 'data:image/png;base64,AAAA' && /^BitsWorld_Registro_/.test(bReg.nome), bReg?.nome);
await ev(`resolveMediaSrc = window.__resolve; appData.sections.find(x => x.id === 'racas').items[0].image = ''`);

// mesmo capítulo, mesmo id → substitui
await ev(`window.__reg = (() => { const r = ${JSON.stringify(bReg?.obj || {})}; r.item.title = 'Raça editada'; return r; })(); BW.telas.backups.importarRegistro(__arquivo(__reg))`); await sleep(250);
check('registro que já está no capítulo: pergunta se substitui', /Substituir/.test(await confirmacao()), await confirmacao());
await confirmar();
const subst = await ev(`(() => { const s = appData.sections.find(x => x.id === 'racas'); return { n: s.items.length, t: s.items.find(i => i.id === '${orig.id}').title, salvo: JSON.parse(localStorage.getItem(STORAGE_KEY)).sections.find(x => x.id === 'racas').items.some(i => i.title === 'Raça editada') }; })()`);
check('substituir troca o registro sem duplicar e grava', subst.n === orig.n && subst.t === 'Raça editada' && subst.salvo, subst);

// outro capítulo → adiciona com id novo
await ev(`selectSection('classes')`); await sleep(250);
const nCl = await ev(`appData.sections.find(x => x.id === 'classes').items.length`);
await ev(`BW.telas.backups.importarRegistro(__arquivo(__reg))`); await sleep(250);
check('em outro capítulo: pergunta se adiciona e diz de onde veio', /Adicionar "Raça editada" \(veio de/.test(await confirmacao()), await confirmacao());
await confirmar();
const add = await ev(`(() => { const s = appData.sections.find(x => x.id === 'classes'); const novo = s.items[s.items.length - 1]; return { n: s.items.length, t: novo.title, idNovo: novo.id !== '${orig.id}', tela: [...document.querySelectorAll('#content-area .verbete__titulo')].some(e => e.textContent === 'Raça editada') }; })()`);
check('adiciona com id novo (o original continua em Raças) e mostra na tela', add.n === nCl + 1 && add.t === 'Raça editada' && add.idNovo && add.tela, add);
await ev(`BW.telas.backups.importarRegistro(__arquivo({ type: 'bitsworld-avisos', notices: [] }))`); await sleep(200);
check('arquivo de avisos não entra como registro', (await confirmacao()) === '');
await ev(`BW.shell.ir('menu')`); await sleep(200);
await ev(`BW.telas.backups.importarRegistro(__arquivo(__reg))`); await sleep(200);
check('fora de um capítulo: pede para abrir o capítulo', (await confirmacao()) === '');

// ---- Auto-organizador
const tl = await ev(`(() => {
  const C = BW.core.linhaTempo;
  const e = (id, year, name, links = [], month = null) => ({ id, year, month, day: null, name, links });
  // ano 1: B (alfabética antes de Z) ligada a quem está à direita; Z ligada à esquerda → cruzam
  const base = [e('x', 1, 'X esquerda'), e('y', 1, 'Y direita'), e('b', 2, 'B', [{ to: 'y', type: 'relacionada' }]), e('z', 2, 'Z', [{ to: 'x', type: 'relacionada' }])];
  const r1 = C.organizar(base);
  const m = ids => C.medir(ids.map(id => base.find(x => x.id === id)));
  // Sequência no mesmo ano: origem fica antes mesmo que cruzar fosse menor
  const seq = [e('p', 1, 'P'), e('q', 1, 'Q'), e('s2', 2, 'Segunda', [{ to: 's1', type: 'sequencia' }]), e('s1', 2, 'Primeira', [{ to: 'p', type: 'relacionada' }])];
  const r2 = C.organizar(seq);
  // mês manda dentro do ano
  const mes = [e('m1', 5, 'A', [], 9), e('m2', 5, 'B', [], 2), e('o', 6, 'O', [{ to: 'm1', type: 'relacionada' }])];
  const r3 = C.organizar(mes);
  const sem = [e('c', 3, 'C'), e('a', 1, 'A'), e('b2', 3, 'B')];
  return { r1, antes: m(['x', 'y', 'b', 'z']), depois: m(r1), r2, r3, r4: C.organizar(sem) };
})()`);
check('auto-organizar desfaz o cruzamento entre anos', tl.antes.cruzamentos === 1 && tl.depois.cruzamentos === 0 && tl.r1.slice(0, 2).sort().join() === 'x,y' && tl.r1.slice(2).sort().join() === 'b,z', tl);
check('Sequência no mesmo ano: a origem vem antes', tl.r2.indexOf('s2') < tl.r2.indexOf('s1'), tl.r2);
check('mês dentro do ano é respeitado', tl.r3.indexOf('m2') < tl.r3.indexOf('m1'), tl.r3);
check('sem conexões = ordem por data e nome; anos nunca trocam', tl.r4.join() === 'a,b2,c', tl.r4);

await ev(`appData.timeline = { restricted: false, entries: [
  { id: 'x', year: 1, name: 'X', links: [] }, { id: 'y', year: 1, name: 'Y', links: [] },
  { id: 'b', year: 2, name: 'B', links: [{ to: 'y', type: 'relacionada' }] }, { id: 'z', year: 2, name: 'Z', links: [{ to: 'x', type: 'relacionada' }] }] };
  saveDataToLocal(); openTimelineView()`); await sleep(300);
await ev(`document.querySelector('[data-acao="tempo.organizar"]').click()`); await sleep(300);
const esperado = await ev(`BW.core.linhaTempo.organizar(getTimelineData().entries).join()`);
const tela = await ev(`({ cruz: BW.core.linhaTempo.medir(BW.telas.linhaTempo.ordenar(getTimelineData().entries)).cruzamentos, ordem: [...document.querySelectorAll('#timeline-board .tl-cartao')].map(c => c.dataset.tlId).join(), salvo: JSON.parse(localStorage.getItem(STORAGE_KEY)).timeline.order.join(), porData: !!document.querySelector('[data-acao="tempo.porData"]') })`);
check('botão ✨ Auto-organizar grava a ordem e redesenha', tela.ordem === esperado && tela.salvo === esperado && tela.cruz === 0 && tela.porData, { tela, esperado });
await ev(`document.querySelector('[data-acao="tempo.organizar"]').click()`); await sleep(200);
check('de novo: já organizada, sem perguntar', (await confirmacao()) === '');
await ev(`getTimelineData().order = ['x', 'y', 'b', 'z']; saveDataToLocal(); renderTimelineView()`); await sleep(200);
await ev(`document.querySelector('[data-acao="tempo.organizar"]').click()`); await sleep(200);
check('com ordem arrastada à mão: pede confirmação antes de trocar', /arrastada/.test(await confirmacao()));
await confirmar();
check('confirmado: aplica a ordem automática', await ev(`getTimelineData().order.join()`) === esperado);
await ev(`isGMMode = false; updateGMUI(); renderTimelineView()`); await sleep(150);
check('jogador não vê o Auto-organizar', await ev(`!document.querySelector('[data-acao="tempo.organizar"]')`));

await app.finish();
