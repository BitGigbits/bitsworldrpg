// Livro, Compêndio e Grimório v1.0: verbetes, abas de subcategoria, busca,
// janela de leitura e janelas do Mestre (senha, mover).
import { openApp } from './lib/app.mjs';

const app = await openApp('Livro v1.0');
const { ev, check, sleep } = app;

await ev(`selectSection('racas')`); await sleep(300);
const lista = await ev(`(() => { const sec = appData.sections.find(s => s.id === 'racas'); return { itens: sec.items.length, cartoes: document.querySelectorAll('#content-area .verbete').length, abas: document.querySelectorAll('#subcategory-tabs .aba').length, cats: new Set(sec.items.map(i => (i.category || '').trim() || 'Geral')).size, grupos: document.querySelectorAll('.livro-grupo').length, mestre: document.querySelectorAll('.verbete__mestre').length }; })()`);
check('capítulo lista um verbete por registro, agrupado por subcategoria', lista.cartoes === lista.itens && lista.grupos === lista.cats, lista);
check('abas: "Todos" + uma por subcategoria', lista.abas === lista.cats + 1, lista);
check('sem Modo Mestre não há ✏️ 📦 🗑️', lista.mestre === 0, lista);

await ev(`document.querySelectorAll('#subcategory-tabs .aba')[1].click()`); await sleep(200);
const filtro = await ev(`({ cat: currentSubcategory, ativa: document.querySelector('#subcategory-tabs .aba.is-ativa')?.dataset.arg, cartoes: document.querySelectorAll('#content-area .verbete').length, certos: appData.sections.find(s => s.id === 'racas').items.filter(i => ((i.category || '').trim() || 'Geral') === currentSubcategory).length })`);
check('aba de subcategoria filtra e acende', filtro.cat === filtro.ativa && filtro.cartoes === filtro.certos && filtro.cartoes > 0, filtro);
await ev(`selectSubcategory('ALL')`); await sleep(200);

const alvo = await ev(`(() => { const it = appData.sections.find(s => s.id === 'racas').items.find(i => (i.subraces || []).length && (i.skills || []).length); return { id: it.id, titulo: it.title, base: it.skills.length, sub: it.subraces.reduce((n, sr) => n + getNormalizedSubraceSkills(sr).length, 0) }; })()`);
await ev(`document.querySelector('[data-acao="livro.abrir"][data-arg="racas|${alvo.id}"]').click()`); await sleep(300);
const leitura = await ev(`(() => { const b = document.getElementById('modal-body'); const base = b.querySelector('.poderes'); return { aberto: !document.getElementById('detail-modal').classList.contains('hidden'), titulo: document.getElementById('modal-title').textContent, poderes: b.querySelectorAll('.poder').length, subracas: b.querySelectorAll('.subraca').length, alturaBase: base ? base.offsetHeight : 0, ranks: [...b.querySelectorAll('.poder__rank')].every(r => /^[A-Z+]+$/.test(r.dataset.rank)), editar: document.getElementById('modal-edit-btn').classList.contains('hidden') }; })()`);
check('verbete abre a leitura com título, habilidades base e de sub-raça', leitura.aberto && leitura.titulo === alvo.titulo && leitura.poderes === alvo.base + alvo.sub && leitura.subracas > 0, { leitura, alvo });
check('lista de habilidades não fica espremida na janela', leitura.alturaBase > 100, leitura);
check('selos de Rank com data-rank e sem ✏️ para jogador', leitura.ranks && leitura.editar, leitura);

await ev(`document.querySelector('#detail-modal [data-acao="modal.leituraFechar"]').click()`); await sleep(150);
check('✕ fecha a leitura', await ev(`document.getElementById('detail-modal').classList.contains('hidden')`));

await ev(`(() => { const g = document.getElementById('global-search'); g.value = 'fogo'; g.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(500);
const busca = await ev(`({ cartoes: document.querySelectorAll('#content-area .verbete').length, esperado: BW.telas.livro.buscar('fogo').length, capitulo: !!document.querySelector('.verbete__capitulo'), conta: document.querySelector('.livro-conta')?.textContent || '' })`);
check('busca mostra os achados de todos os capítulos com o capítulo de origem', busca.cartoes === busca.esperado && busca.cartoes > 0 && busca.capitulo && busca.conta.startsWith(String(busca.esperado)), busca);
await ev(`(() => { const g = document.getElementById('global-search'); g.value = 'zzzz-nada-zzzz'; g.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(500);
check('busca vazia mostra aviso', await ev(`!!document.querySelector('#content-area .livro-aviso') && document.querySelectorAll('#content-area .verbete').length === 0`));
await ev(`(() => { const g = document.getElementById('global-search'); g.value = ''; g.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(500);

check('texto do registro é escapado no verbete', await ev(`(() => { const sec = appData.sections.find(s => s.id === 'racas'); sec.items.push({ id: 'x-teste', title: '<img src=x onerror=alert(1)>', category: 'Teste', summary: '<b>oi</b>', skills: [], subraces: [] }); renderMainContent(); const ok = !document.querySelector('#content-area img[src="x"]') && document.body.innerHTML.includes('&lt;b&gt;oi&lt;/b&gt;'); sec.items.pop(); renderMainContent(); return ok; })()`));

// Ficha técnica: "Base de DEF: 10 | Base de ESQ: 11" vira duas linhas com rótulo próprio
await ev(`selectSection('classes')`); await sleep(300);
await ev(`document.querySelector('[data-acao="livro.abrir"][data-arg="classes|class-warrior"]').click()`); await sleep(300);
const defEsq = await ev(`[...document.querySelectorAll('#modal-body .ficha-tecnica__linha')].map(l => [l.querySelector('dt').textContent.trim(), l.querySelector('dd').textContent.trim()]).filter(([r]) => /^Base de/.test(r))`);
check('ficha técnica mostra Base de DEF e Base de ESQ em linhas separadas', JSON.stringify(defEsq) === JSON.stringify([['Base de DEF', '10'], ['Base de ESQ', '11']]), defEsq);
await ev(`document.querySelector('#detail-modal [data-acao="modal.leituraFechar"]').click()`); await sleep(150);

// Janela da senha do Mestre: o formulário envia pelo listener novo (senha errada não libera)
await ev(`openGMPasswordModal()`); await sleep(200);
check('janela da senha abre', await ev(`!document.getElementById('gm-password-modal').classList.contains('hidden')`));
await ev(`(() => { document.getElementById('gm-password-input').value = 'senha-errada'; document.getElementById('gm-password-form').requestSubmit(); })()`); await sleep(400);
check('senha errada não libera o Mestre e a página não recarrega', await ev(`isGMMode === false && !!document.getElementById('gm-password-form')`));
await ev(`document.querySelector('#gm-password-modal [data-acao="modal.senhaFechar"]').click()`); await sleep(150);
check('✕ fecha a janela da senha', await ev(`document.getElementById('gm-password-modal').classList.contains('hidden')`));

// Com o Mestre (liberado direto no teste): botões do verbete e janela de mover
await ev(`isGMMode = true; updateGMUI(); renderSidebar(); selectSection('racas')`); await sleep(300);
const gm = await ev(`({ botoes: document.querySelectorAll('.verbete__mestre button').length, cartoes: document.querySelectorAll('.verbete').length, novo: !document.getElementById('add-item-btn').classList.contains('hidden') })`);
check('Mestre vê ✏️ 💾 📦 🗑️ em cada verbete e o "Novo registro"', gm.botoes === gm.cartoes * 4 && gm.novo, gm);
await ev(`document.querySelector('.verbete [data-acao="livro.mover"]').click()`); await sleep(200);
const mover = await ev(`({ aberta: !document.getElementById('move-item-modal').classList.contains('hidden'), opcoes: document.querySelectorAll('#move-item-target option').length, desc: document.getElementById('move-item-desc').textContent })`);
check('📦 abre a janela de mover com os capítulos', mover.aberta && mover.opcoes > 1 && mover.desc.startsWith('Mover'), mover);
await ev(`document.querySelector('#move-item-modal [data-acao="modal.moverFechar"]').click()`); await sleep(150);
check('Cancelar fecha a janela de mover', await ev(`document.getElementById('move-item-modal').classList.contains('hidden')`));

await ev(`document.querySelector('[data-acao="livro.abrir"]').click()`); await sleep(200);
check('Mestre vê ✏️ e 🗑️ na leitura', await ev(`!document.getElementById('modal-edit-btn').classList.contains('hidden') && !document.getElementById('modal-delete-btn').classList.contains('hidden')`));
await ev(`closeDetailModal()`);

await app.finish();
