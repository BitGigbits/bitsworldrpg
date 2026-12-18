// Versão nova no GitHub Pages (js/ui/atualizacao.js), com um servidor HTTP local de mentira.
// Não usa o site montado: a página de teste é feita aqui com o script e o CSS de src/.
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { openApp, ROOT } from './lib/app.mjs';

const ler = f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
const codigo = ler('js/ui/atualizacao.js');
const css = ['styles/tokens.css', 'styles/components/button.css', 'styles/components/toast.css', 'styles/components/versao-nova.css'].map(ler).join('\n');

// comVersao: grava a etiqueta SITE_VER; window.__buscas conta as chamadas a fetch
const pagina = ver => `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
${ver ? `<script>const SITE_VER = "${ver}";</script>` : ''}
<script>window.__buscas = 0; const __f = window.fetch.bind(window); window.fetch = (...a) => (window.__buscas++, __f(...a));</script>
<style>${css}</style></head><body><p id="ver">${ver || 'sem etiqueta'}</p><script>${codigo}</script></body></html>`;

// Estado do servidor:
//   servida   versão da página sem ?v= (a que está "no cache")
//   publicada versão em versao.json
//   teimoso   true: entrega sempre a servida, mesmo com ?v= (cache que não larga)
//   jsonFalha versao.json responde 500
const srv = { servida: '', publicada: '', teimoso: false, jsonFalha: false, semEtiqueta: false, pedidosPagina: 0, pedidosJson: 0 };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/versao.json') {
    srv.pedidosJson++;
    if (srv.jsonFalha) { res.writeHead(500); return res.end('erro'); }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=600' });
    return res.end(JSON.stringify({ v: srv.publicada, t: new Date().toISOString() }));
  }
  if (u.pathname === '/' || u.pathname === '/index.html') {
    srv.pedidosPagina++;
    const ver = srv.semEtiqueta ? '' : (!srv.teimoso && u.searchParams.get('v')) || srv.servida;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'max-age=600' });
    return res.end(pagina(ver));
  }
  res.writeHead(404); res.end();   // favicon e o resto
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const preparar = (o) => { Object.assign(srv, { teimoso: false, jsonFalha: false, semEtiqueta: false }, o); srv.pedidosPagina = 0; srv.pedidosJson = 0; };
srv.servida = srv.publicada = 'aaa111aaa111';
const app = await openApp('Versão nova (GitHub Pages)', { url: BASE, ready: `document.readyState === 'complete'` });
const { ev, send, check, sleep } = app;

const estado = () => ev(`({ caminho: location.pathname, busca: location.search, hash: location.hash, ver: typeof SITE_VER === 'string' ? SITE_VER : '', barra: !!document.getElementById('bw-versao-nova'), buscas: window.__buscas })`).catch(() => null);
async function abrir(url, espera = 1500) {
  await ev(`sessionStorage.clear()`).catch(() => { });
  srv.pedidosPagina = 0; srv.pedidosJson = 0;
  await send('Page.navigate', { url });
  await sleep(espera);
  for (let i = 0; i < 20; i++) { if (await ev(`document.readyState === 'complete'`).catch(() => false)) break; await sleep(150); }
  await sleep(300);
  return estado();
}
// Volta para a aba: o relógio anda 6 min para passar do limite de 5 min entre conferências
const voltarParaAba = async (minutos = 6) => {
  await ev(`(() => { const agora = Date.now; const pulo = ${minutos} * 60e3; Date.now = () => agora() + pulo; document.dispatchEvent(new Event('visibilitychange')); })()`);
  await sleep(500);
};

// 1. Versão igual → nada acontece
srv.pedidosPagina = 0;
let e = await abrir(BASE);
check('versão igual: fica na página, sem barra, um pedido só', e && e.busca === '' && !e.barra && srv.pedidosPagina === 1 && srv.pedidosJson === 1, { e, srv });

// 2. Página velha no cache → recarrega para ?v=nova (e guarda o #endereço)
preparar({ servida: 'velha1velha1', publicada: 'nova22nova22' });
e = await abrir(BASE + 'index.html#ficha');
check('página velha → recarrega para ?v=nova, a página nova chega; caminho e #endereço ficam', e && e.caminho === '/index.html' && e.busca === '?v=nova22nova22' && e.ver === 'nova22nova22' && e.hash === '#ficha' && !e.barra && srv.pedidosPagina === 2, { e, srv });

// 3. App aberto e sai versão nova → barra, sem recarregar
srv.publicada = 'nova33nova33'; srv.pedidosPagina = 0; srv.pedidosJson = 0;
await ev(`document.dispatchEvent(new Event('visibilitychange'))`); await sleep(400);
check('voltar para a aba antes de 5 min: não confere de novo', srv.pedidosJson === 0 && !(await estado()).barra, srv);
await voltarParaAba();
e = await estado();
const visual = await ev(`(() => { const b = document.getElementById('bw-versao-nova'); if (!b) return null; const r = b.getBoundingClientRect(); return { texto: b.querySelector('.versao-nova__texto').textContent, botoes: [...b.querySelectorAll('button')].map(x => x.textContent), fixa: getComputedStyle(b).position === 'fixed', naTela: r.height > 0 && r.bottom <= innerHeight && r.top > innerHeight / 2 }; })()`);
check('versão nova com o app aberto: aparece a barra no rodapé e a página não recarrega', e && e.barra && e.ver === 'nova22nova22' && srv.pedidosPagina === 0 && srv.pedidosJson === 1, { e, srv });
check('barra: "Saiu uma versão nova." com ATUALIZAR e depois, fixa no rodapé', visual && visual.texto === 'Saiu uma versão nova.' && visual.botoes.join() === 'ATUALIZAR,depois' && visual.fixa && visual.naTela, visual);

// 4. "depois" fecha a barra (e não volta para a mesma versão)
await ev(`document.querySelector('#bw-versao-nova [data-versao="depois"]').click()`); await sleep(100);
check('"depois" fecha a barra', !(await estado()).barra);
await voltarParaAba(12);
check('a mesma versão não volta a incomodar depois de "depois"', !(await estado()).barra && srv.pedidosPagina === 0);

// 5. ATUALIZAR leva para ?v=nova
srv.publicada = 'nova44nova44';
await voltarParaAba(18);
check('outra versão nova: a barra volta', (await estado()).barra);
await ev(`document.querySelector('#bw-versao-nova [data-versao="atualizar"]').click()`); await sleep(1200);
e = await estado();
check('ATUALIZAR vai para ?v=nova e carrega a página nova', e && e.busca === '?v=nova44nova44' && e.ver === 'nova44nova44' && !e.barra, e);

// 6. Cache teimoso: uma tentativa só, depois a barra, sem laço
preparar({ servida: 'velha5velha5', publicada: 'nova66nova66', teimoso: true });
e = await abrir(BASE, 2500);
await sleep(1500);
check('cache teimoso: uma tentativa só (2 pedidos da página, sem contar o favicon) e depois a barra', e && srv.pedidosPagina === 2 && e.busca === '?v=nova66nova66' && e.ver === 'velha5velha5' && (await estado()).barra, { e, srv });

// 7. versao.json com erro (ou sem internet) → nada
preparar({ servida: 'velha7velha7', publicada: 'nova88nova88', jsonFalha: true });
e = await abrir(BASE);
check('versao.json com erro: não faz nada', e && e.busca === '' && !e.barra && srv.pedidosPagina === 1, { e, srv });

// 8. Cópia sem a etiqueta → não confere nada
preparar({ semEtiqueta: true, publicada: 'nova99nova99' });
e = await abrir(BASE);
check('página sem a etiqueta: não busca versao.json', e && e.buscas === 0 && srv.pedidosJson === 0 && !e.barra, { e, srv });

// 9. Arquivo aberto do computador (file://) → não confere nada
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'bitsworld-tests', 'f-'));
const arq = path.join(pasta, 'index.html');
fs.writeFileSync(arq, pagina('velhaAvelhaA'));
e = await abrir('file:///' + arq.replace(/\\/g, '/'));
check('file:// com etiqueta: não busca nada', e && e.ver === 'velhaAvelhaA' && e.buscas === 0 && !e.barra, e);
fs.rmSync(pasta, { recursive: true, force: true });

server.close();
await app.finish();
