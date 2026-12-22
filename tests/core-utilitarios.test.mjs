// Utilitários únicos do BW.core (limpeza de dez/2026) e o que eles substituíram:
//   sorteio  → os 3d6 e dados espalhados (mesma ordem de sorteio: com Math.random fixo, mesmo resultado)
//   texto    → as cópias de "sem acento + minúsculo"
//   guardar  → preferências pequenas no localStorage (chaves e formato iguais aos de antes)
// E ainda: chaves do localStorage travadas, exportação do HTML com chave própria (meta bw-storage-key)
// e uma regra só de elegibilidade de subclasse para Level Up e Gerador.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { openApp } from './lib/app.mjs';

const app = await openApp('Utilitários do BW.core');
const { ev, send, sleep, check } = app;

// ---- sorteio ----
const sorteio = await ev(`(() => {
  const S = BW.core.sorteio;
  const fixo = semente => { let seed = semente; return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); };
  const orig = Math.random;
  // mesma sequência que a fórmula antiga
  Math.random = fixo(42); const novo = Array.from({ length: 50 }, () => S.r3d6()).concat(Array.from({ length: 50 }, (_, i) => S.d([4, 6, 8, 10, 12, 20][i % 6])));
  Math.random = fixo(42); const antigo = Array.from({ length: 50 }, () => [1, 2, 3].map(() => Math.floor(Math.random() * 6) + 1)).concat(Array.from({ length: 50 }, (_, i) => Math.floor(Math.random() * [4, 6, 8, 10, 12, 20][i % 6]) + 1));
  Math.random = orig;
  const faces = [0, 0, 0, 0, 0, 0, 0]; let fora = 0;
  for (let i = 0; i < 60000; i++) { const v = S.d(6); if (v < 1 || v > 6 || !Number.isInteger(v)) fora++; else faces[v]++; }
  const somas = Array.from({ length: 20000 }, () => S.soma(S.r3d6()));
  // pontas: Math.random no limite
  Math.random = () => 0; const min = S.d(20); Math.random = () => 0.9999999; const max = S.d(20); Math.random = orig;
  return { igual: JSON.stringify(novo) === JSON.stringify(antigo), fora, faces: faces.slice(1), menor: Math.min(...somas), maior: Math.max(...somas), media: somas.reduce((a, b) => a + b, 0) / somas.length, min, max };
})()`);
check('sorteio: mesma sequência da fórmula antiga (Math.random fixo)', sorteio.igual);
check('sorteio: d6 sempre inteiro de 1 a 6', sorteio.fora === 0, sorteio.fora);
check('sorteio: d6 equilibrado (cada face 15–18%)', sorteio.faces.every(n => n / 60000 > 0.15 && n / 60000 < 0.18), sorteio.faces);
check('sorteio: 3d6 entre 3 e 18, média perto de 10,5', sorteio.menor === 3 && sorteio.maior === 18 && Math.abs(sorteio.media - 10.5) < 0.15, sorteio);
check('sorteio: pontas do d20 (1 e 20)', sorteio.min === 1 && sorteio.max === 20, sorteio);

// ---- texto ----
const texto = await ev(`(() => {
  const T = BW.core.texto;
  return {
    norm: T.norm('  Água ÉLFICA  '), chave: T.chave('  Água ÉLFICA  '), sem: T.semAcento('Trovão'),
    vazio: [T.norm(null), T.norm(undefined), T.chave('')],
    nomesAntigos: [normClassTitle(' Warrior+  (Básica) '), wizNorm(' Mão '), r20Norm(' Ação '), bwElNorm('Água '), BW.ui.seletor.normalizar('Água '), normalizeSearchText('Ó')]
  };
})()`);
check('texto: norm, chave e semAcento', texto.norm === '  agua elfica  ' && texto.chave === 'agua elfica' && texto.sem === 'Trovao', texto);
check('texto: vazio vira ""', texto.vazio.every(x => x === ''), texto.vazio);
check('texto: nomes antigos com o mesmo resultado de antes', JSON.stringify(texto.nomesAntigos) === JSON.stringify(['warrior+', 'mao', 'acao', 'agua ', 'agua ', 'o']), texto.nomesAntigos);

// ---- guardar + chaves travadas ----
const guardar = await ev(`(() => {
  const G = BW.core.guardar;
  const k = 'bw_teste_guardar';
  const r = {};
  r.gravou = G.gravar(k, { a: 1, b: [2, 3] });
  r.cru = localStorage.getItem(k);
  r.lido = G.ler(k, null);
  localStorage.setItem(k, '{quebrado');
  const antes = bwDiagEntries.length;
  r.ilegivel = G.ler(k, { padrao: true }, { area: 'teste', msg: 'ilegível' });
  r.diag = bwDiagEntries.length > antes || bwDiagEntries.some(e => e.area === 'teste');
  localStorage.setItem(k, 'null');
  r.nulo = G.ler(k, 7);
  G.apagar(k);
  r.apagou = localStorage.getItem(k) === null;
  r.faltando = G.ler(k, 'p');
  r.chaves = { STORAGE_KEY, CUSTOM_DEFAULT_KEY, LEGACY_SHEET_STORAGE_KEY, SHEETS_STORE_KEY, SIM_STORAGE_KEY, WIZARD_DRAFT_KEY, BW_A11Y_KEY, BW_DIAG_KEY, BACKUP_META_KEY, R20_KEY };
  // as preferências continuam no mesmo formato
  saveA11yPrefs(); r.a11y = JSON.parse(localStorage.getItem(BW_A11Y_KEY));
  setBackupMeta({ snoozeUntil: 5 }); r.backup = getBackupMeta().snoozeUntil;
  return r;
})()`);
check('guardar: grava JSON e lê de volta', guardar.gravou && guardar.cru === '{"a":1,"b":[2,3]}' && JSON.stringify(guardar.lido) === guardar.cru, guardar);
check('guardar: ilegível devolve o padrão e avisa no Diagnóstico', guardar.ilegivel?.padrao === true && guardar.diag, guardar);
check('guardar: "null" e chave ausente devolvem o padrão; apagar apaga', guardar.nulo === 7 && guardar.apagou && guardar.faltando === 'p', guardar);
check('chaves do localStorage não mudaram', JSON.stringify(guardar.chaves) === JSON.stringify({
  STORAGE_KEY: 'bits_world_rpg_custom_v44', CUSTOM_DEFAULT_KEY: 'bits_world_rpg_custom_book_default_v43', LEGACY_SHEET_STORAGE_KEY: 'bits_world_rpg_player_sheet_v2',
  SHEETS_STORE_KEY: 'bits_world_rpg_sheets_store_v1', SIM_STORAGE_KEY: 'bits_world_rpg_sim_state_v1', WIZARD_DRAFT_KEY: guardar.chaves.WIZARD_DRAFT_KEY,
  BW_A11Y_KEY: 'bits_world_a11y_v1', BW_DIAG_KEY: guardar.chaves.BW_DIAG_KEY, BACKUP_META_KEY: 'bits_world_backup_meta_v1', R20_KEY: 'bits_world_roll20_opts_v1'
}), guardar.chaves);
check('preferências no mesmo formato (acessibilidade, lembrete de backup)', 'zoom' in (guardar.a11y || {}) && guardar.backup === 5, guardar);

// ---- elegibilidade única ----
const eleg = await ev(`(() => {
  const subs = getGrimoireCatalog().subclasses.filter(sc => isPlayableSubclass(sc));
  const salvo = playerSheet, salvoLu = luState;
  const difs = [];
  let casos = 0;
  [1, 4, 7, 12, 20].forEach((nv, i) => {
    Object.assign(generatorConfig, { name: '', gender: 'RANDOM', raceId: 'RANDOM', subraceIdx: 'RANDOM', baseRaceId: 'RANDOM', classId: 'RANDOM',
      archetypeId: GENERATOR_ARCHETYPES[i % GENERATOR_ARCHETYPES.length].id, level: nv, levelDice: 'media', subclassMode: 'auto', includeStarterGear: false });
    const s = buildGeneratedCharacter().sheet;
    playerSheet = s; luState = { stepIdx: 0 }; // Level Up aberto: Valor + 1, como no Gerador
    subs.forEach(sc => {
      casos++;
      const lu = luEligibility(sc), gen = genPreEligible(s, sc);
      if (lu.ok !== (gen.length === 0)) difs.push([s.info.mainClass, nv, sc.title, lu.reasons, gen]);
      if (lu.jaPossui !== gen.includes('já possui') || lu.semValor !== gen.includes(GEN_SEM_VALOR)) difs.push(['marcas', sc.title, lu, gen]);
    });
  });
  playerSheet = salvo; luState = salvoLu;
  return { casos, difs: difs.slice(0, 4), n: difs.length };
})()`);
check(`elegibilidade: Level Up e Gerador dão o mesmo veredito (${eleg.casos} casos)`, eleg.n === 0, eleg.difs);

// ---- exportação do HTML com chave própria ----
const exp = await ev(`(async () => {
  const salvoGM = isGMMode; isGMMode = true;
  let blob = null;
  const orig = URL.createObjectURL; URL.createObjectURL = b => { blob = b; return 'blob:teste'; };
  const origClick = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { };
  try { exportUpdatedAppHTML(false); } finally { URL.createObjectURL = orig; HTMLAnchorElement.prototype.click = origClick; isGMMode = salvoGM; }
  const txt = blob ? await blob.text() : '';
  const doc = new DOMParser().parseFromString(txt, 'text/html');
  return { tam: txt.length, chave: doc.querySelector('meta[name="bw-storage-key"]')?.content || '', site: STORAGE_KEY,
    linhaIntacta: txt.includes("const STORAGE_KEY = document.querySelector('meta[name=\\"bw-storage-key\\"]')?.content || 'bits_world_rpg_custom_v44';"), txt };
})()`);
check('exportar HTML: arquivo com chave própria (meta bw-storage-key)', /^bits_world_rpg_custom_\d+$/.test(exp.chave) && exp.chave !== exp.site, { chave: exp.chave, site: exp.site, tam: exp.tam });
check('exportar HTML: código da chave não é reescrito', exp.linhaIntacta);
// abre o arquivo exportado e confere que ele usa a chave dele
const arq = path.join(os.tmpdir(), 'bitsworld-tests', `exportado-${Date.now()}.html`);
fs.writeFileSync(arq, exp.txt, 'utf8');
try {
  await send('Page.navigate', { url: 'file:///' + arq.replace(/\\/g, '/') });
  let pronto = false;
  for (let i = 0; i < 60 && !pronto; i++) { await sleep(250); try { pronto = await ev(`typeof getGrimoireCatalog === 'function' && getGrimoireCatalog().races.length > 0`); } catch { } }
  const usada = pronto ? await ev('STORAGE_KEY') : '';
  check('arquivo exportado abre e grava na chave dele', pronto && usada === exp.chave, { pronto, usada, esperada: exp.chave });
} finally { fs.rmSync(arq, { force: true }); }

await app.finish();
