// Base dos testes: abre o HTML compilado num Edge/Chrome sem janela e conversa com a página.
//   const app = await openApp();          // espera o app carregar
//   await app.ev('1 + 1')                 // roda JS na página (aceita async)
//   app.check('nome', condição, detalhe)  // registra um resultado
//   await app.finish()                    // fecha e sai com código 1 se algo falhou
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const HTML = path.join(ROOT, 'Bits_World_RPG_Atualizado.html');
const BROWSERS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// Resultados (também usados por testes que não abrem o navegador)
export function makeChecker(title) {
  const results = [];
  const check = (name, ok, detail) => {
    results.push({ name, ok: !!ok });
    console.log(`${ok ? '  ✔' : '  ✘'} ${name}${!ok && detail !== undefined ? `\n      → ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
  };
  const done = () => {
    const bad = results.filter(r => !r.ok).length;
    console.log(`${title}: ${results.length - bad} ok, ${bad} falha(s)`);
    return bad;
  };
  console.log(`— ${title}`);
  return { check, done };
}

// url/ready: abre outra página (ex.: servidor local de teste) e espera a expressão ready ficar verdadeira
export async function openApp(title, { width = 1300, height = 1000, url, ready } = {}) {
  if (!url && !fs.existsSync(HTML)) throw new Error('Rode "node build.mjs" antes: o HTML compilado não existe.');
  const browser = BROWSERS.find(p => fs.existsSync(p));
  if (!browser) throw new Error('Nenhum Edge/Chrome encontrado.');
  const port = 9400 + Math.floor(Math.random() * 400);
  // Perfis temporários numa pasta só (Temp/bitsworld-tests); sobras com mais de 30 min são apagadas (disco limitado)
  const base = path.join(os.tmpdir(), 'bitsworld-tests');
  fs.mkdirSync(base, { recursive: true });
  for (const d of fs.readdirSync(base)) { const p = path.join(base, d); try { if (Date.now() - fs.statSync(p).mtimeMs > 30 * 60e3) fs.rmSync(p, { recursive: true, force: true }); } catch { } }
  const prof = fs.mkdtempSync(path.join(base, 'p-'));
  const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--allow-file-access-from-files', '--no-first-run', '--disable-extensions', '--disable-component-update', '--disk-cache-size=1', 'about:blank'], { stdio: 'ignore' });
  let tabs;
  for (let i = 0; i < 80 && !tabs; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); } }
  if (!tabs) { proc.kill(); throw new Error('O navegador não abriu.'); }
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let seq = 0;
  const pend = new Map();
  const pageErrors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') pageErrors.push(JSON.stringify(m.params.exceptionDetails).slice(0, 400));
  };
  const send = (method, params = {}) => new Promise(r => { const id = ++seq; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || JSON.stringify(r.result.exceptionDetails));
    return r.result.result.value;
  };
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: url || 'file:///' + HTML.replace(/\\/g, '/') });
  const readyExpr = ready || `typeof getGrimoireCatalog === 'function' && getGrimoireCatalog().races.length > 0 && typeof playerSheet !== 'undefined'`;
  let ok = false;
  for (let i = 0; i < 100 && !ok; i++) { await sleep(250); try { ok = await ev(readyExpr); } catch { } }
  if (!ok) { ws.close(); proc.kill(); throw new Error('O app não carregou.'); }
  await sleep(400);

  const { check, done } = makeChecker(title);
  const mouse = {
    async click(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await sleep(40);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    },
    async wheel(x, y, deltaY) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY }); }
  };
  const finish = async () => {
    check('nenhum erro de JavaScript na página', pageErrors.length === 0, pageErrors.slice(0, 3));
    try { await Promise.race([send('Browser.close'), sleep(1500)]); } catch { }
    ws.close();
    proc.kill();
    for (let i = 0; i < 10; i++) { try { fs.rmSync(prof, { recursive: true, force: true }); break; } catch { await sleep(300); } }
    process.exitCode = done() ? 1 : 0;
  };
  return { ev, send, sleep, mouse, check, finish, pageErrors };
}
