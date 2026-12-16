// Seletor com busca v1.0 (BW.ui.seletor): abrir, filtrar sem acento, teclado,
// clique, Esc e o nome antigo renderSearchPicker. Usa "Aplicar efeito" da ficha.
import { openApp } from './lib/app.mjs';

const app = await openApp('Seletor com busca v1.0');
const { ev, check, sleep } = app;

check('nome antigo devolve o campo novo', await ev(`(() => { const h = renderSearchPicker('t-x', [{ value: 1, label: 'A' }], () => {}, { placeholder: 'Teste' }); return typeof h === 'string' && h.includes('data-seletor="t-x"') && h.includes('placeholder="Teste (1)"') && normalizeSearchText('Ação É') === 'acao e'; })()`));
check('opção com texto de fora é escapada', await ev(`(() => { document.body.insertAdjacentHTML('beforeend', '<div id="t-caixa">' + renderSearchPicker('t-esc', [{ value: 1, label: '<img src=x onerror=alert(1)>' }], () => {}) + '</div>'); document.querySelector('[data-seletor="t-esc"]').click(); const ok = !document.querySelector('#seletor-painel img[src="x"]') && document.getElementById('seletor-painel').textContent.includes('<img'); BW.ui.seletor.fechar(); document.getElementById('t-caixa').remove(); return ok; })()`));

await ev(`BW.shell.ir('ficha')`); await sleep(300);
await ev(`(() => { const b = [...document.querySelectorAll('#content-area [data-acao="ficha.aba"]')].find(x => /combate/i.test(x.textContent)); if (b) b.click(); })()`); await sleep(300);
const campo = `document.querySelector('[data-seletor="sheet-effect"]')`;
check('campo "Aplicar efeito" existe na ficha', await ev(`!!${campo}`));

await ev(`${campo}.focus(); ${campo}.click()`); await sleep(100);
const aberto = await ev(`({ visivel: !document.getElementById('seletor-painel').classList.contains('hidden'), n: document.querySelectorAll('#seletor-painel .seletor__opcao').length, total: getEffectsCatalog().length, exp: ${campo}.getAttribute('aria-expanded') })`);
check('foco abre a lista com todos os efeitos', aberto.visivel && aberto.n === Math.min(250, aberto.total) && aberto.n > 0 && aberto.exp === 'true', aberto);

const alvo = await ev(`(() => { const e = getEffectsCatalog().find(x => /[áéíóúãõç]/i.test(x.name)) || getEffectsCatalog()[0]; return { id: e.id, nome: e.name, busca: normalizeSearchText(e.name).split(' ')[0] }; })()`);
await ev(`(() => { const c = ${campo}; c.value = ${JSON.stringify(alvo.busca.toUpperCase())}; c.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(100);
const filtrado = await ev(`[...document.querySelectorAll('#seletor-painel .seletor__opcao')].map(o => o.textContent.trim())`);
check('busca sem acento e sem maiúscula filtra', filtrado.length > 0 && filtrado.length < aberto.n && filtrado.some(t => t.includes(alvo.nome)), { alvo, filtrado: filtrado.slice(0, 5) });

await ev(`${campo}.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))`); await sleep(50);
const destaque = await ev(`[...document.querySelectorAll('#seletor-painel .seletor__opcao')].findIndex(o => o.classList.contains('is-ativa'))`);
check('↓ move o destaque', destaque === (filtrado.length > 1 ? 1 : 0), destaque);
await ev(`${campo}.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))`); await sleep(50);
const antes = await ev(`(playerSheet.effects || []).length`);
await ev(`${campo}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`); await sleep(300);
const depois = await ev(`({ n: (playerSheet.effects || []).length, fechado: document.getElementById('seletor-painel').classList.contains('hidden') })`);
check('Enter aplica o efeito destacado e fecha a lista', depois.n === antes + 1 && depois.fechado, { antes, depois });

// clique (mousedown) numa opção
await ev(`${campo}.focus(); ${campo}.click()`); await sleep(100);
const n2 = await ev(`(playerSheet.effects || []).length`);
await ev(`(() => { const ops = document.querySelectorAll('#seletor-painel .seletor__opcao'); const livre = [...ops].find(o => !o.querySelector('.seletor__tem')) || ops[0]; livre.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); })()`); await sleep(300);
check('clique numa opção aplica o efeito', await ev(`(playerSheet.effects || []).length`) === n2 + 1);

// ✓ na ficha nas opções já aplicadas
await ev(`${campo}.focus(); ${campo}.click()`); await sleep(100);
check('efeitos já aplicados aparecem com "✓ na ficha"', await ev(`document.querySelectorAll('#seletor-painel .seletor__tem').length >= 2`));

// Esc fecha só a lista (não sai da ficha nem abre/fecha outra coisa)
await ev(`${campo}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(150);
check('Esc fecha a lista e fica na ficha', await ev(`document.getElementById('seletor-painel').classList.contains('hidden') && currentView === 'SHEET' && document.activeElement !== ${campo}`));

await app.finish();
