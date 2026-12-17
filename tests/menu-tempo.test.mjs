// F6: Menu (screens/menu.js) e Linha do Tempo (screens/linha-do-tempo.js) em v1.0.
// Só os casos de borda: busca sem redesenhar, avisos do Mestre, ligar campanhas,
// editor no padrão .modal (salvar, Esc) e Linha do Tempo trancada.
import { openApp } from './lib/app.mjs';

const app = await openApp('Menu e Linha do Tempo v1.0');
const { ev, check, sleep } = app;
const semInline = sel => ev(`document.querySelectorAll('${sel} [onclick], ${sel} [onchange], ${sel} [oninput], ${sel} [onkeydown]').length`);

// ---- Menu
await ev(`appData.notices = []; isGMMode = false; updateGMUI(); BW.shell.ir('menu')`); await sleep(300);
check('Menu sem handlers inline', await semInline('#content-area') === 0);
await ev(`(() => { const i = document.getElementById('menu-search'); window.__i = i; i.value = 'Kan'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(100);
const busca = await ev(`({ mesmo: document.getElementById('menu-search') === window.__i, achados: document.querySelectorAll('#menu-search-results .menu-achado').length, ficha: [...document.querySelectorAll('#menu-search-results small')].some(s => /Na ficha/.test(s.textContent) || /Fonte/.test(s.textContent)) })`);
check('busca mostra achados sem redesenhar o campo', busca.mesmo && busca.achados > 0, busca);
await ev(`(() => { const i = document.getElementById('menu-search'); i.value = 'K'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
check('busca com 1 letra pede mais letras', await ev(`/2 letras/.test(document.getElementById('menu-search-results').textContent)`));
check('jogador não vê "Novo aviso"', await ev(`!document.querySelector('[data-acao="menu.avisoNovo"]')`));
await ev(`menuSearchQuery = ''; isGMMode = true; updateGMUI(); renderMenuView()`); await sleep(100);
await ev(`document.querySelector('[data-acao="menu.avisoNovo"]').click()`); await sleep(100);
await ev(`(() => { const i = document.querySelector('[data-acao-digitar="menu.aviso"][data-arg$="|title"]'); i.value = 'Sessão sábado'; i.dispatchEvent(new Event('input', { bubbles: true })); const s = document.querySelector('[data-acao-mudar="menu.avisoCor"]'); s.value = 'ruby'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await sleep(100);
await ev(`document.querySelector('[data-acao="menu.avisoEditar"]').click()`); await sleep(100);
await ev(`document.querySelector('[data-acao="menu.avisoFixar"]').click()`); await sleep(100);
const aviso = await ev(`({ salvo: JSON.stringify(JSON.parse(localStorage.getItem(STORAGE_KEY)).notices.map(n => [n.title, n.color, n.pinned])), tela: document.querySelector('.aviso.is-fixado[data-cor="ruby"] .aviso__topo strong')?.textContent.trim(), alfinete: !!document.querySelector('.aviso.is-fixado .aviso__topo strong .ico') })`);
check('aviso: título, cor e fixar gravam no livro', aviso.salvo === '[["Sessão sábado","ruby",true]]' && aviso.tela === 'Sessão sábado' && aviso.alfinete, aviso);
await ev(`document.querySelector('[data-acao="menu.avisoApagar"]').click()`); await sleep(100);
await ev(`document.getElementById('confirm-modal-ok-btn').click()`); await sleep(150);
check('apagar aviso pede confirmação e apaga', await ev(`appData.notices.length === 0 && !!document.querySelector('.menu-quadro .menu-vazio')`));
await ev(`document.querySelector('[data-acao="menu.atalho"][data-arg="tempo"]').click()`); await sleep(300);
check('atalho abre a Linha do Tempo', await ev(`currentView`) === 'TIMELINE' || await ev(`!!document.getElementById('timeline-board') || !!document.querySelector('.tl')`));

// ---- Linha do Tempo
await ev(`(() => { const tl = getTimelineData(); tl.entries = [1, 2].map(y => ({ id: 'tl-e' + y, name: 'Camp ' + y, year: y, links: [] })); delete tl.order; tl.restricted = false; saveDataToLocal(); renderTimelineView(); })()`); await sleep(300);
check('Linha do Tempo sem handlers inline', await semInline('#content-area') === 0);
await ev(`document.querySelector('[data-acao="tempo.ligar"][data-arg="tl-e1"]').click()`); await sleep(150);
check('modo ligar: faixa e cartão de origem marcado', await ev(`!!document.querySelector('.tl-faixa') && document.querySelector('.tl-cartao.is-origem')?.dataset.tlId === 'tl-e1'`));
await ev(`document.querySelector('[data-acao="tempo.tipoLigacao"][data-arg="relacionada"]').click()`); await sleep(100);
await ev(`document.querySelector('.tl-cartao[data-tl-id="tl-e2"]').click()`); await sleep(500);
const lig = await ev(`({ links: JSON.stringify(getTimelineData().entries[0].links), faixa: !!document.querySelector('.tl-faixa'), linha: document.querySelectorAll('#timeline-links > path').length, detalhe: !document.getElementById('detail-modal').classList.contains('hidden') })`);
check('clicar no outro cartão liga (Relacionada), desenha a linha e não abre a leitura', lig.links === '[{"to":"tl-e2","type":"relacionada"}]' && !lig.faixa && lig.linha === 1 && !lig.detalhe, lig);
await ev(`(() => { const c = document.querySelector('.tl-cartao[data-tl-id="tl-e2"]'); c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`); await sleep(200);
check('Enter no cartão abre a leitura com a conexão', await ev(`!document.getElementById('detail-modal').classList.contains('hidden') && document.querySelectorAll('#modal-body .tl-conexao').length === 1 && !document.getElementById('detail-modal').classList.contains('flex')`));
await ev(`closeDetailModal(); document.querySelector('[data-acao="tempo.nova"]').click()`); await sleep(200);
check('editor abre no padrão .modal com a lista de conexões', await ev(`(() => { const m = document.getElementById('timeline-modal'); return !m.classList.contains('hidden') && !m.classList.contains('flex') && document.querySelectorAll('#tl-links-editor select').length === 2 && document.activeElement?.id === 'tl-name'; })()`));
await ev(`(() => { document.getElementById('tl-name').value = 'Camp Nova'; document.getElementById('tl-year').value = '3'; document.querySelector('#tl-links-editor select[data-tl-link-to="tl-e2"]').value = 'sequencia'; document.getElementById('timeline-form').requestSubmit(); })()`); await sleep(400);
const nova = await ev(`(() => { const e = getTimelineData().entries.find(x => x.name === 'Camp Nova'); return { ok: !!e && e.year === 3 && JSON.stringify(e.links) === '[{"to":"tl-e2","type":"sequencia"}]', fechado: document.getElementById('timeline-modal').classList.contains('hidden'), cartoes: document.querySelectorAll('.tl-cartao').length }; })()`);
check('salvar cria a campanha com a conexão e fecha a janela', nova.ok && nova.fechado && nova.cartoes === 3, nova);
await ev(`document.querySelector('[data-acao="tempo.editar"]').click()`); await sleep(150);
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(150);
check('Esc fecha o editor', await ev(`document.getElementById('timeline-modal').classList.contains('hidden')`));
await ev(`document.querySelector('[data-acao="tempo.trancar"]').click(); isGMMode = false; updateGMUI(); renderTimelineView()`); await sleep(200);
check('trancada: jogador vê só o aviso', await ev(`!!document.querySelector('.tl-aviso') && !document.getElementById('timeline-board')`));
await ev(`getTimelineData().restricted = false; saveDataToLocal()`);

await app.finish();
