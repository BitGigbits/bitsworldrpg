// F6 3/4: Level Up (screens/levelup.js) e janelas da ficha (screens/janelas-ficha.js)
// no padrão .modal. Regras em legacy/levelup.js e legacy/sheet.js.
// Só os casos de borda: sem handlers inline, passo bloqueado sem descanso,
// rolagem animada trava os botões, Esc não fecha no meio da rolagem,
// confirmar sobe o nível; Fichas salvas, enquadrar imagem e Esc em pilha;
// Loja (filtro sem perder o foco, comprar), Validador, painéis do Menu,
// Ctrl+Z parado com janela aberta, avisos e capítulos sem onclick.
import { openApp } from './lib/app.mjs';

const app = await openApp('Level Up e janelas v1.0');
const { ev, check, sleep } = app;
const clicar = sel => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);
const marcar = (sel, v) => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.checked = ${v}; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
const esc = () => ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
const passo = () => ev(`document.querySelector('#levelup-modal .lu-passos .is-atual')?.textContent.trim()`);

// ---- Level Up
await ev(`(() => { const s = playerSheet; s.info.level = 1; s.info.exp = 130; ensureSheetProgression(s); s.progression.subclassValue = 1; s.progression.subclassNeed = 2; savePlayerSheet(); openCharacterSheetView(); openLevelUpModal(); })()`); await sleep(300);
check('Level Up abre como .modal, com passos e sem handlers inline', await ev(`(() => { const m = document.getElementById('levelup-modal'); return !!m && m.classList.contains('modal') && !!m.querySelector('.modal__caixa.lu .lu-passos') && m.querySelectorAll('[onclick],[onchange],[oninput]').length === 0; })()`));
check('passo 1 mostra 1 ➜ 2 e EXP suficiente', await ev(`document.querySelector('.lu-nivel.is-proximo').textContent === '2' && document.querySelector('.lu-requisito').dataset.tom === 'bom'`));

await clicar('[data-acao="lu.avancar"]'); await sleep(150);
check('sem Descanso Longo não avança', (await passo()) === '1. Preparação');
await marcar('input[data-acao-mudar="lu.marcar"][data-arg="rest|1"]', true); await sleep(150);
check('marcar o descanso grava e redesenha o requisito', await ev(`luState.rest === true && document.querySelectorAll('.lu-requisito')[1].dataset.tom === 'bom'`));
await clicar('[data-acao="lu.avancar"]'); await sleep(200);
check('Valor de Subclasse completo abre o passo Subclasse', (await passo()) === '2. Subclasse');
const temCartoes = await ev(`document.querySelectorAll('.lu-cartao[data-acao="lu.sub"]').length`);
check('subclasses do grimório aparecem como cartões', temCartoes > 0, temCartoes);
await clicar('[data-acao="lu.semSub"]'); await sleep(150);
check('"Seguir sem subclasse" fica marcado (aria-pressed)', await ev(`document.querySelector('[data-acao="lu.semSub"]').getAttribute('aria-pressed') === 'true'`));
await clicar('[data-acao="lu.avancar"]'); await sleep(200);
check('sem subclasse pula Benefícios e vai às Rolagens', (await passo()) === '3. Rolagens');

const hpAntes = await ev(`playerSheet.vitals.hpMax`);
await clicar('[data-acao="lu.rolar"][data-arg="hp"]'); await sleep(60);
const rolando = await ev(`({ rolando: luState.rolling, travados: [...document.querySelectorAll('#levelup-modal [data-lu-trava]')].every(b => b.disabled), girando: document.querySelectorAll('#lu-tray-hp .dado.is-rolando').length })`);
check('rolar HP anima os dados e trava os botões', rolando.rolando && rolando.travados && rolando.girando > 0, rolando);
await esc(); await sleep(50);
check('Esc no meio da rolagem não fecha', await ev(`!!document.getElementById('levelup-modal') && !!luState`));
await sleep(1400);
const hp = await ev(`({ r: !!luState.rolls.hp, final: document.querySelectorAll('#lu-tray-hp .dado[data-final]').length, res: document.querySelector('#lu-result-hp strong')?.dataset.tom })`);
check('HP rolado: dados parados e resultado em tom HP', hp.r && hp.final > 0 && hp.res === 'hp', hp);
await clicar('[data-acao="lu.rolar"][data-arg="mp"]'); await sleep(1500);
check('MP rolado mostra a linha final HP/MP Máx', await ev(`!!luState.rolls.mp && /HP Máx .* MP Máx/.test(document.querySelector('.lu-final')?.textContent || '')`));
check('depois de rolar, Voltar fica desabilitado', await ev(`document.querySelector('[data-acao="lu.voltar"]').disabled`));
await clicar('[data-acao="lu.avancar"]'); await sleep(200);
check('passo Pontos & Slots', (await passo()) === '4. Pontos & Slots');
await clicar('[data-acao="lu.avancar"]'); await sleep(200);
check('passo Confirmar mostra a tabela de resumo', (await passo()) === '5. Confirmar' && await ev(`document.querySelectorAll('.lu-tabela tr').length >= 6`));
await clicar('[data-acao="lu.confirmar"]'); await sleep(400);
const subiu = await ev(`({ nv: playerSheet.info.level, exp: playerSheet.info.exp, hp: playerSheet.vitals.hpMax, aberta: !!document.getElementById('levelup-modal') })`);
check('confirmar sobe para o nível 2, gasta 100 EXP, soma HP e fecha', subiu.nv === 2 && subiu.exp === 30 && subiu.hp > hpAntes && !subiu.aberta, subiu);

// ---- Fichas salvas
await ev(`openSheetsManagerModal()`); await sleep(200);
const n0 = await ev(`sheetsStore.sheets.length`);
check('Fichas salvas abre como .modal com a ficha ativa marcada', await ev(`(() => { const m = document.getElementById('sheets-manager-modal'); return m.classList.contains('modal') && !!m.querySelector('.jf-ficha.is-ativa .jf-selo') && m.querySelectorAll('[onclick]').length === 0; })()`));
await clicar('#sheets-manager-modal [data-acao="jf.duplicar"]'); await sleep(250);
check('Duplicar cria outra ficha e a lista é redesenhada na mesma janela', await ev(`sheetsStore.sheets.length === ${n0 + 1} && document.querySelectorAll('#sheets-manager-modal .jf-ficha').length === ${n0 + 1}`));
await clicar('#sheets-manager-modal .jf-ficha:not(.is-ativa) [data-acao="jf.excluir"]'); await sleep(200);
check('Excluir pede confirmação por cima da janela', await ev(`!document.getElementById('confirm-modal').classList.contains('hidden') && !!document.getElementById('sheets-manager-modal')`));
await esc(); await sleep(100);
check('1º Esc fecha só a confirmação', await ev(`document.getElementById('confirm-modal').classList.contains('hidden') && !!document.getElementById('sheets-manager-modal') && sheetsStore.sheets.length === ${n0 + 1}`));
await esc(); await sleep(100);
check('2º Esc fecha Fichas salvas', await ev(`!document.getElementById('sheets-manager-modal')`));
await ev(`(() => { const id = sheetsStore.sheets.find(s => s.id !== sheetsStore.activeId).id; sheetsStore.sheets = sheetsStore.sheets.filter(s => s.id !== id); persistSheetsStore(); })()`);

// ---- enquadrar imagem
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwnwEIGBgAHvsD/Uo3u6kAAAAASUVORK5CYII=';
await ev(`window.__enq = null; openImageFramer({ src: '${png}', aspect: 2, title: 'Teste', onConfirm: f => { window.__enq = f; } })`); await sleep(200);
check('enquadrar abre como .modal com quadro e 3 faixas', await ev(`!!document.querySelector('#image-framer-modal.modal #framer-frame') && document.querySelectorAll('#image-framer-modal input[type=range]').length === 3`));
await ev(`(() => { const r = document.getElementById('framer-zoom'); r.value = '2'; r.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(100);
check('mexer no zoom atualiza o valor mostrado', await ev(`document.getElementById('framer-zoom-val').textContent === '2.00x'`));
await clicar('[data-acao="jf.aplicar"]'); await sleep(150);
check('Aplicar devolve o foco escolhido e fecha', await ev(`window.__enq && window.__enq.zoom === 2 && !document.getElementById('image-framer-modal') && framerState === null`));
await ev(`openImageFramer({ src: '${png}', aspect: 1, onConfirm: () => {} })`); await sleep(150);
await esc(); await sleep(100);
check('Esc cancela o enquadramento', await ev(`!document.getElementById('image-framer-modal') && framerState === null`));

// ---- Loja
await ev(`(() => { playerSheet.inventoryData.coins = '50 PO'; playerSheet.inventoryData.freeItems = []; playerSheet.inventoryData.weightedItems = []; const loja = getShopData(); loja.items = [{ id: 'tA', name: 'Poção Azul', price: 20, weight: 0, kind: 'consumivel', use: {} }, { id: 'tB', name: 'Corda', price: 5, weight: 1, use: {} }]; shopFilter = ''; shopQty = {}; savePlayerSheet(); openShopModal(); })()`); await sleep(200);
check('Loja abre como .modal, sem handlers inline', await ev(`(() => { const m = document.getElementById('bw-shop-modal'); return m.classList.contains('modal') && m.querySelectorAll('[onclick],[oninput],[onchange]').length === 0 && m.querySelectorAll('.loja-item').length === 2; })()`));
await ev(`(() => { const i = document.getElementById('shop-filter'); i.focus(); i.value = 'poç'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(100);
check('filtrar a Loja redesenha só a lista e mantém o foco no filtro', await ev(`document.activeElement?.id === 'shop-filter' && document.querySelectorAll('.loja-item').length === 1`));
await ev(`(() => { const q = document.querySelector('.loja-item__qtd[data-arg="tA"]'); q.value = '2'; q.dispatchEvent(new Event('input', { bubbles: true })); q.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(100);
await clicar('[data-acao="loja.comprar"][data-arg="tA"]'); await sleep(200);
const compra = await ev(`({ moedas: playerSheet.inventoryData.coins, qtd: (playerSheet.inventoryData.freeItems.find(i => i.name === 'Poção Azul') || {}).qty, sub: document.querySelector('#bw-shop-modal .modal__sub').textContent, aviso: document.querySelector('#toast-container .aviso-rapido:last-child')?.dataset.tom })`);
check('comprar 2× desconta 40, põe no inventário, atualiza a carteira e avisa em tom "bom"', /^10\b/.test(compra.moedas) && compra.qtd === 2 && /10/.test(compra.sub) && compra.aviso === 'bom', compra);
check('sem moedas o botão Comprar fica desabilitado (jogador)', await ev(`document.querySelector('[data-acao="loja.comprar"][data-arg="tA"]').disabled`));
await esc(); await sleep(100);
check('Esc fecha a Loja', await ev(`!document.getElementById('bw-shop-modal')`));

// ---- Validador e painéis do Menu
await ev(`openCharacterSheetView()`); await sleep(200);
check('botão 🩺 Validar da ficha usa data-acao e selo com tom', await ev(`(() => { const b = document.querySelector('#content-area [data-acao="val.abrir"]'); return !!b && !!b.dataset.tom; })()`));
await clicar('#content-area [data-acao="val.abrir"]'); await sleep(200);
check('Validador abre com seletor de ficha e contagens', await ev(`!!document.querySelector('#bw-val-modal.modal select[data-acao-mudar="val.ficha"]') && document.querySelectorAll('#bw-val-modal .val-conta').length === 3`));
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }))`); await sleep(100);
check('Ctrl+Z não desfaz a ficha com uma janela aberta', await ev(`/^10\\b/.test(playerSheet.inventoryData.coins)`));
await esc(); await sleep(100);
await ev(`openA11yPanel()`); await sleep(200);
await marcar('input[data-acao-mudar="a11y.marca"][data-arg="contrast"]', true); await sleep(150);
check('Acessibilidade: alto contraste liga o atributo do <html> e o painel continua aberto', await ev(`document.documentElement.hasAttribute('data-contraste') && !!document.querySelector('#bw-info-modal #bw-a11y-panel')`));
await marcar('input[data-acao-mudar="a11y.marca"][data-arg="contrast"]', false); await sleep(100);
await esc(); await sleep(100);
await ev(`openDiagnosticsPanel()`); await sleep(200);
check('Diagnóstico abre na janela genérica sem onclick', await ev(`!!document.querySelector('#bw-info-modal.modal [data-acao="diag.copiar"]') && document.querySelectorAll('#bw-info-modal [onclick]').length === 0`));
await esc(); await sleep(100);
check('Esc fecha a janela genérica', await ev(`!document.getElementById('bw-info-modal')`));

// ---- gaveta: capítulos e botões sem onclick
const gav = await ev(`(() => { const n = document.querySelectorAll('#sidebar [onclick], #sidebar [onchange], [data-acao="livro.novoRegistro"][onclick]').length; const cap = document.querySelector('#sections-nav .capitulo[data-acao="capitulo.abrir"]'); cap.click(); return { n, cap: cap.dataset.arg, atual: currentSectionId, vista: currentView }; })()`); await sleep(200);
check('capítulos e botões da gaveta usam data-acao; clicar abre o capítulo', gav.n === 0 && gav.atual === gav.cap && gav.vista === 'GRIMOIRE', gav);

await app.finish();
