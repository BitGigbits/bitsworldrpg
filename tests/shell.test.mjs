// Casca v1.0: rotas, gaveta, capítulos por tipo, escape do html`` e versão.
import { openApp } from './lib/app.mjs';

const app = await openApp('Casca v1.0');
const { ev, check, sleep } = app;

// Cabeçalho de uma linha: subtítulo só para leitor de tela e como dica do título; sem rodapé de atalhos
const topo = await ev(`(async () => {
  BW.shell.ir('ficha'); await new Promise(r => setTimeout(r, 120));
  const sub = document.getElementById('current-section-subtitle');
  return { subOculto: sub.classList.contains('sr-only'), dica: document.getElementById('current-section-title').title === sub.textContent.trim() && sub.textContent.trim() !== '',
    semRodape: !document.querySelector('footer.atalhos') };
})()`);
check('cabeçalho de uma linha: subtítulo vira dica do título; rodapé de atalhos saiu', topo.subOculto && topo.dica && topo.semRodape, topo);
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }))`); await sleep(100);
const jan = await ev(`(() => { const m = document.getElementById('bw-atalhos-modal'); return m ? { teclas: m.querySelectorAll('.atalhos-lista dt').length, versao: document.getElementById('atalhos-versao').textContent, mestre: !!document.getElementById('atalhos-mestre') } : null; })()`);
check('tecla ? abre a janela de atalhos com Modo Mestre e versão', !!jan && jan.teclas >= 8 && jan.versao === 'v1.0' && jan.mestre, jan);
await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(100);
check('Esc fecha a janela de atalhos; o "?" do topo abre de novo', await ev(`(() => { const fechou = !document.getElementById('bw-atalhos-modal'); document.getElementById('atalhos-btn').click(); const abriu = !!document.getElementById('bw-atalhos-modal'); BW.ui.janela.fechar('bw-atalhos-modal'); return fechou && abriu; })()`));
check('versão 1.0 na interface', await ev(`BW.VERSAO === '1.0' && document.title.includes('v1.0')`));
check('html`` escapa texto de fora', await ev(`BW.ui.html\`<b>\${'<img src=x onerror=alert(1)>'}</b>\`.toString() === '<b>&lt;img src=x onerror=alert(1)&gt;</b>'`));
check('trilho com 9 medalhões (sem Mesa nem Sala; Compêndio + Grimório juntos)', await ev(`document.querySelectorAll('.medalhao').length`) === 9 && await ev(`!document.querySelector('.medalhao[data-rota="mesa"], .medalhao[data-rota="sala"]') && document.querySelector('.medalhao[data-rota="tempo"]').textContent.includes('Linha do Tempo')`));

await ev(`BW.shell.ir('ficha')`); await sleep(300);
check('#ficha abre a ficha e acende o medalhão', await ev(`currentView === 'SHEET' && location.hash === '#ficha' && document.querySelector('.medalhao.is-ativo')?.dataset.rota === 'ficha'`));

await ev(`document.querySelector('.medalhao[data-rota="compendio"]').click()`); await sleep(300);
const comp = await ev(`({ aberta: BW.shell.gavetaAberta(), view: currentView, itens: [...document.querySelectorAll('#sections-nav .capitulo')].map(e => e.textContent.trim().split(/\\s+/)[0]) })`);
check('Compêndio só abre a gaveta (a Ficha continua no fundo) e lista Compêndio + Grimório', comp.aberta && comp.view === 'SHEET' && comp.itens.length === 7, comp);
await ev(`document.querySelector('#sections-nav .capitulo[data-arg="classes"]').click()`); await sleep(300);
check('escolher o tópico na gaveta abre o capítulo e fecha a gaveta', await ev(`currentView === 'GRIMOIRE' && currentSectionId === 'classes' && !BW.shell.gavetaAberta()`));
await ev(`document.querySelector('.medalhao[data-rota="compendio"]').click()`); await sleep(300);

await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(200);
check('Esc fecha a gaveta', !(await ev(`BW.shell.gavetaAberta()`)));

await ev(`location.hash = '#cap-combate'`); await sleep(400);
check('#cap-combate abre o capítulo pelo endereço', await ev(`currentView === 'GRIMOIRE' && currentSectionId === 'combate'`));

check('capítulo novo sem escolha vai para o Livro; com escolha, respeita', await ev(`BW.shell.layoutDoCapitulo({ id: 'sec-1' }) === 'livro' && BW.shell.layoutDoCapitulo({ id: 'racas', layout: 'grimorio' }) === 'grimorio'`));

await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '2' }))`); await sleep(300);
check('tecla 2 abre a Ficha', await ev(`currentView === 'SHEET'`));

await ev(`BW.shell.ir('estilo')`); await sleep(300);
check('guia de estilo mostra a tabela de afinidades', await ev(`document.querySelectorAll('#content-area .afinidade').length >= 10`));

await ev(`BW.shell.ir('mesa')`); await sleep(300);
check('#mesa abre a Ficha no modo Jogar e acende a Ficha', await ev(`currentView === 'SHEET' && BW.telas.ficha.modo() === 'jogar' && !!document.querySelector('.jogo') && document.querySelector('.medalhao.is-ativo')?.dataset.rota === 'ficha'`));
await ev(`(BW.telas.ficha.definirModo('editar'), 1)`);
check('botão "tela" saiu da ficha', await ev(`(BW.shell.ir('ficha'), ![...document.querySelectorAll('#content-area button')].some(b => b.textContent.trim().endsWith('tela')))`));

await app.finish();
