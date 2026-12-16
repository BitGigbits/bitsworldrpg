// =========================================================================
// MODO MULTIPLAYER (v5.4)
// O Mestre cria uma sala; os jogadores entram com o código e escolhem uma ficha.
// O computador do Mestre é o "servidor" da sala: guarda a iniciativa, as fichas
// dos NPCs e resolve os ataques (acerto x ESQ, DEF, afinidades, efeitos).
// Conexão: "Online" = WebRTC (PeerJS, P2P pela internet; só o aperto de mão
//          passa pelo servidor público do PeerJS) • "Mesma máquina" = abas do
//          mesmo navegador (BroadcastChannel), útil para testar ou mesa num PC só.
// Jogadores veem dos outros só: imagem, nome, PA, efeitos (e barra de HP se o
// Mestre deixar). Dados das fichas ficam em cada computador.
// =========================================================================
var mpSheetOverride = null; // Mestre agindo com a ficha de um NPC (ver storage.persistSheetsStore)
let mpRealSheet = null;

const MP_PROTOCOL = 2;
const MP_DEFENSE_MS = 30000;      // tempo para o alvo escolher a defesa (depois esquiva sozinho)
const MP_ACT_GAP_MS = 1200;       // anti-spam: intervalo mínimo entre ações do mesmo jogador
const MP_AFF_IDS = () => ['fisico', ...BASE_ELEMENTS_LIST.map(e => e.id)];
const MP_PEER_PREFIX = 'bitsworld-sala-';
const MP_HOST_ROOM_KEY = 'bits_world_mp_host_room_v1';
const MP_CLIENT_KEY = 'bits_world_mp_client_v1';
const MP_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const MP = {
  role: null,            // 'host' | 'player'
  status: 'off',         // off | connecting | online | lost | error
  error: '',
  transportKind: 'online',
  T: null,               // transporte ativo
  code: '',
  myName: '',
  myCid: '',
  room: null,            // host: sala completa • jogador: retrato público
  imgs: {},              // cid -> { v, data }
  log: [],
  target: '',            // cid do alvo selecionado
  attach: { id: '', rounds: '' }, // efeito a aplicar se acertar
  atk: null,             // Mestre: ataque esperando a defesa do alvo
  atkTimer: null,
  defense: null,         // janela de defesa aberta nesta tela (jogador atacado, ou Mestre por um NPC)
  lockEnds: {},          // id do ataque -> fim do cronômetro (relógio local)
  turnUses: {},          // usos de cada ação no turno (repetição +PA)
  regenRound: 0,         // rodada em que o PA Regen já foi aplicado
  lastAct: 0,            // anti-spam (cliente)
  chatTimes: [],
  rates: {},             // anti-spam (Mestre): cid -> { tipo: [horários] }
  lastSpend: null,       // custo da última ação (devolvido se o Mestre recusar)
  sending: false,        // a próxima rolagem local vai para a sala
  sendExtra: null,
  testReqs: [],          // jogador: testes pedidos pelo Mestre • Mestre: testes em aberto
  fulls: {},             // Mestre: ficha completa de cada jogador (só em memória)
  animStart: {},         // id do registro -> início da animação dos dados
  ticker: null,
  freeDice: '1d20',
  gmTest: { to: 'all', attr: 'FOR', comp: '', dc: '', desc: '', secret: true },
  gmAdj: 5,
  actingCid: '',         // Mestre: NPC que está controlando
  lastImgV: '',
  pubTimer: null,
  roomTimer: null,
  saveTimer: null,
  lobby: { hostName: 'Sessão de Bit\'s World', playerName: '', code: '', slotId: '', transport: 'online' },
  addNpc: { slotId: '', copies: 1, quickName: '', quickHp: 20, quickDef: 10, quickEsq: 11, quickPa: 8 }
};

// ------------------------------------------------------------------ utilidades
function mpUid(p = 'c') { return p + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7); }
function mpStr(v, max = 200) { return String(v ?? '').slice(0, max); }
function mpNum(v, def = 0) { const n = Number(v); return Number.isFinite(n) ? n : def; }
function mpHash(str) { let h = 5381; const s = String(str || ''); for (let i = 0; i < s.length; i += Math.max(1, Math.floor(s.length / 4000))) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return `${s.length}-${(h >>> 0).toString(36)}`; }
function mpIsOnline() { return MP.status === 'online' && !!MP.T; }
function mpRandomCode() { let c = ''; for (let i = 0; i < 5; i++) c += MP_CODE_CHARS[Math.floor(Math.random() * MP_CODE_CHARS.length)]; return c; }
function mpClientKey() {
  let k = sessionStorage.getItem('bits_world_mp_tab_key');
  if (!k) { k = mpUid('k'); sessionStorage.setItem('bits_world_mp_tab_key', k); }
  return k;
}
function mpSafeImg(d) { return typeof d === 'string' && /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(d) && d.length < 400000 ? d : ''; }

const mpThumbCache = new Map();
function mpThumb(src, size = 96) {
  const s = sanitizeImageSrc(src);
  if (!s) return Promise.resolve('');
  const key = mpHash(s) + ':' + size;
  if (mpThumbCache.has(key)) return Promise.resolve(mpThumbCache.get(key));
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        const r = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
        c.width = Math.max(1, Math.round(img.naturalWidth * r));
        c.height = Math.max(1, Math.round(img.naturalHeight * r));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const out = bwCompactDataUrl(c);
        mpThumbCache.set(key, out);
        resolve(out);
      } catch (e) { resolve(''); }
    };
    img.onerror = () => resolve('');
    img.src = s;
  });
}

// Afinidades de uma ficha por elemento básico
function mpAffOf(sheet) {
  const out = {};
  MP_AFF_IDS().forEach(id => { out[id] = sheet.elements?.[id]?.affinity || 'Neutro'; });
  return out;
}

// Dano físico também tem afinidade (resistência/fraqueza), só não tem Controle Elemental
function mpElementId(name) {
  const low = String(name || '').toLowerCase();
  if (!low || /f[ií]sico|neutro/.test(low)) return 'fisico';
  if (/puro/.test(low)) return '';
  const el = findBaseElementInText(low);
  return el ? el.id : '';
}

// Estado de combate de uma ficha (o que o Mestre precisa para resolver ataques)
function mpStatsOfSheet(sheet) {
  const v = sheet.vitals || {};
  const fxMult = typeof effectDamageTakenMult === 'function' ? effectDamageTakenMult(sheet) : { mult: 1 };
  return {
    name: sheet.info?.name || 'Sem nome',
    pa: { cur: mpNum(v.paCur), max: mpNum(v.paMax, 8) },
    hp: { cur: mpNum(v.hpCur), max: mpNum(v.hpMax, 1), temp: mpNum(v.tempHp) },
    mp: { cur: mpNum(v.mpCur), max: mpNum(v.mpMax) },
    def: mpNum(v.def, 10), esq: mpNum(v.esq, 10),
    aff: mpAffOf(sheet),
    effects: typeof publicEffectsOf === 'function' ? publicEffectsOf(sheet) : [],
    dmgTakenPct: Math.round((fxMult.mult - 1) * 100),
    autoHit: typeof sheetHasAutoHit === 'function' ? sheetHasAutoHit(sheet) : false
  };
}

// Dano de um golpe contra um alvo, com as afinidades VERDADEIRAS do alvo
function mpComputeHit(roll, stats) {
  const parts = [];
  let exact = 0;
  let paDelta = 0;
  let heal = 0;
  const notes = [];
  (roll.dmgBases || []).forEach(p => {
    const elId = mpElementId(p.element);
    const aff = elId ? (stats.aff?.[elId] || 'Neutro') : 'Neutro';
    const am = SIM_AFFINITY_MULT[aff] ?? 1;
    const base = Math.max(0, mpNum(p.base));
    const val = base * mpNum(roll.dmgMult, 1);
    if (am === -1) { heal += val; parts.push({ element: p.element, icon: p.icon, aff, final: -Math.round(val) }); return; }
    exact += val * am;
    parts.push({ element: p.element, icon: p.icon, aff, final: Math.round(val * am) });
    if (aff === 'Fraqueza' && val > 0) paDelta -= 2;
    if (aff === 'Nulificação (Nl)') paDelta += 1;
  });
  if (paDelta < 0) notes.push('Fraqueza: −2 PA');
  if (paDelta > 0) notes.push('Nulificação: +1 PA');
  let dmg = exact;
  if (stats.dmgTakenPct && dmg > 0) { dmg *= 1 + stats.dmgTakenPct / 100; notes.push(`efeitos +${stats.dmgTakenPct}% de dano`); }
  if (heal > 0) notes.push(`Absorção: cura ${Math.round(heal)}`);
  return { dmg: Math.round(dmg), heal: Math.round(heal), paDelta, parts, notes };
}

// Aplica um golpe numa ficha (NPC no Mestre, ou a própria ficha no jogador)
function mpApplyHitToSheet(sheet, hit, blockPct = 0) {
  const v = sheet.vitals;
  const out = [];
  let dmg = Math.round((hit.dmg || 0) * (1 - blockPct));
  if (blockPct > 0) out.push(`bloqueou ${Math.round(blockPct * 100)}%`);
  if (dmg > 0 && mpNum(v.tempHp) > 0) {
    const abs = Math.min(dmg, mpNum(v.tempHp));
    v.tempHp = mpNum(v.tempHp) - abs;
    dmg -= abs;
    out.push(`escudo absorveu ${abs}`);
  }
  const before = mpNum(v.hpCur);
  const deathMsgs = [];
  if (dmg > 0) { v.hpCur = Math.max(0, before - dmg); deathMsgs.push(bwDeathAfterHpChange(sheet, before, -dmg)); }
  if (hit.heal > 0) { const b2 = mpNum(v.hpCur); v.hpCur = Math.min(mpNum(v.hpMax), b2 + hit.heal); deathMsgs.push(bwDeathAfterHpChange(sheet, b2, hit.heal)); }
  if (hit.paDelta && blockPct < 1) v.paCur = Math.max(0, Math.min(mpNum(v.paMax, 20), mpNum(v.paCur) + hit.paDelta));
  if (dmg > 0) out.unshift(`−${dmg} HP`);
  if (hit.heal > 0) out.push(`+${hit.heal} HP (absorção)`);
  if (blockPct < 1 && typeof wakeEffectsOnHit === 'function') {
    const woke = wakeEffectsOnHit(sheet);
    if (woke.length) out.push(`acordou (${woke.join(', ')})`);
  }
  if (hit.effect && hit.effect.id && blockPct < 1 && typeof addEffectToSheet === 'function') {
    addEffectToSheet(sheet, hit.effect.id, { rounds: hit.effect.rounds, source: hit.attackerName, name: hit.effect.name, icon: hit.effect.icon });
    out.push(`+${hit.effect.name || 'efeito'}`);
  }
  if (mpNum(v.hpCur) <= 0 && before > 0 && typeof addEffectToSheet === 'function' && !(sheet.effects || []).some(e => e.id === 'incapacitado')) {
    addEffectToSheet(sheet, 'incapacitado', {});
    out.push('💀 Incapacitado');
  }
  if (mpNum(v.hpCur) > 0 && before <= 0) sheet.effects = (sheet.effects || []).filter(e => e.id !== 'incapacitado');
  deathMsgs.filter(Boolean).forEach(m => out.push(m));
  return { text: out.join(' • '), dmgDone: Math.max(0, dmg) };
}

function mpApplyHealToSheet(sheet, amount, kind, deathSucc = null) {
  const v = sheet.vitals;
  const n = Math.max(0, Math.round(mpNum(amount)));
  if (kind === 'escudo') { v.tempHp = mpNum(v.tempHp) + n; return `🛡️ +${n} de escudo`; }
  const before = mpNum(v.hpCur);
  v.hpCur = Math.min(mpNum(v.hpMax), before + n);
  const deathMsg = n > 0 || (before <= 0 && deathSucc > 0) ? bwDeathAfterHpChange(sheet, before, n, { successes: deathSucc }) : '';
  if (v.hpCur > 0 && typeof ensureSheetEffects === 'function') sheet.effects = ensureSheetEffects(sheet).filter(e => e.id !== 'incapacitado');
  return deathMsg && before <= 0 ? deathMsg : `💚 +${v.hpCur - before} HP`;
}

// ------------------------------------------------------------------ transportes
function mpLoadPeerJS() {
  if (window.Peer) return Promise.resolve();
  const urls = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'];
  return new Promise((resolve, reject) => {
    let i = 0;
    const next = () => {
      if (i >= urls.length) { reject(new Error('Não deu para carregar a biblioteca de conexão. Verifique a internet.')); return; }
      const s = document.createElement('script');
      s.src = urls[i++];
      s.setAttribute('data-runtime-ui', '1');
      s.onload = () => (window.Peer ? resolve() : next());
      s.onerror = next;
      document.head.appendChild(s);
    };
    next();
  });
}

// Interface comum: host.sendTo(id,msg) / host.broadcast(msg) • player.send(msg) • close()
async function mpCreateHostTransport(kind, code, handlers) {
  if (kind === 'local') {
    const ch = new BroadcastChannel(`bitsworld-mp-${code}`);
    const alive = new Set();
    ch.onmessage = (e) => {
      const d = e.data || {};
      if (d.to !== 'host' || !d.from) return;
      if (d.msg?.t === 'bye') { alive.delete(d.from); handlers.onLeave(d.from); return; }
      alive.add(d.from);
      handlers.onMsg(d.from, d.msg);
    };
    ch.postMessage({ from: 'host', to: '*', msg: { t: 'hostHere' } });
    handlers.onReady();
    return {
      sendTo: (id, msg) => ch.postMessage({ from: 'host', to: id, msg }),
      broadcast: (msg) => ch.postMessage({ from: 'host', to: '*', msg }),
      close: () => { try { ch.postMessage({ from: 'host', to: '*', msg: { t: 'closed' } }); ch.close(); } catch (e) { bwDiagLog('multiplayer', 'Falha ao fechar o canal local (já fechado?)', e, 'info'); } }
    };
  }
  await mpLoadPeerJS();
  return new Promise((resolve, reject) => {
    const conns = new Map();
    let tries = 0;
    const start = () => {
      const peer = new window.Peer(MP_PEER_PREFIX + code.toLowerCase(), { debug: 0 });
      let opened = false;
      peer.on('open', () => {
        opened = true;
        handlers.onReady();
        resolve({
          sendTo: (id, msg) => { const c = conns.get(id); if (c && c.open) c.send(msg); },
          broadcast: (msg) => conns.forEach(c => { if (c.open) c.send(msg); }),
          close: () => { try { conns.forEach(c => { if (c.open) c.send({ t: 'closed' }); }); setTimeout(() => peer.destroy(), 200); } catch (e) { bwDiagLog('multiplayer', 'Falha ao fechar a sala online (já fechada?)', e, 'info'); } }
        });
      });
      peer.on('connection', (conn) => {
        conn.on('open', () => conns.set(conn.peer, conn));
        conn.on('data', (msg) => handlers.onMsg(conn.peer, msg));
        conn.on('close', () => { conns.delete(conn.peer); handlers.onLeave(conn.peer); });
        conn.on('error', () => {});
      });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { bwDiagLog('multiplayer', 'Falha ao reconectar ao servidor de pareamento', e, 'aviso'); } });
      peer.on('error', (err) => {
        if (!opened && err.type === 'unavailable-id' && tries < 8) {
          // Código ainda "preso" (sala reaberta logo após fechar): tenta de novo
          tries++;
          try { peer.destroy(); } catch (e) { bwDiagLog('multiplayer', 'Falha ao encerrar a tentativa de conexão', e, 'info'); }
          setTimeout(start, 2500);
          return;
        }
        if (!opened) reject(new Error(err.type === 'unavailable-id' ? 'Este código de sala já está em uso.' : `Falha na conexão (${err.type || err.message}).`));
        else handlers.onError(err);
      });
    };
    start();
  });
}

async function mpCreatePlayerTransport(kind, code, handlers) {
  if (kind === 'local') {
    const ch = new BroadcastChannel(`bitsworld-mp-${code}`);
    const myId = mpClientKey();
    let gotHost = false;
    ch.onmessage = (e) => {
      const d = e.data || {};
      if (d.from !== 'host' || (d.to !== myId && d.to !== '*')) return;
      if (d.msg?.t === 'hostHere') { handlers.onReopen && handlers.onReopen(); return; }
      if (d.msg?.t === 'closed') { handlers.onClose(); return; }
      gotHost = true;
      handlers.onMsg(d.msg);
    };
    const T = {
      send: (msg) => ch.postMessage({ from: myId, to: 'host', msg }),
      close: () => { try { ch.postMessage({ from: myId, to: 'host', msg: { t: 'bye' } }); ch.close(); } catch (e) { bwDiagLog('multiplayer', 'Falha ao sair do canal local (já fechado?)', e, 'info'); } }
    };
    handlers.onReady(T);
    setTimeout(() => { if (!gotHost) handlers.onFail(new Error('Nenhuma sala com esse código nesta máquina.')); }, 2500);
    return T;
  }
  await mpLoadPeerJS();
  return new Promise((resolve, reject) => {
    const peer = new window.Peer({ debug: 0 });
    let done = false;
    peer.on('open', () => {
      const conn = peer.connect(MP_PEER_PREFIX + code.toLowerCase(), { reliable: true });
      conn.on('open', () => {
        done = true;
        const T = {
          send: (msg) => { if (conn.open) conn.send(msg); },
          close: () => { try { if (conn.open) conn.send({ t: 'bye' }); setTimeout(() => peer.destroy(), 200); } catch (e) { bwDiagLog('multiplayer', 'Falha ao sair da sala online (já fechada?)', e, 'info'); } }
        };
        handlers.onReady(T);
        resolve(T);
      });
      conn.on('data', (msg) => { if (msg?.t === 'closed') handlers.onClose(); else handlers.onMsg(msg); });
      conn.on('close', () => handlers.onClose());
    });
    peer.on('error', (err) => {
      const e2 = new Error(err.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código (e se o Mestre está com a sala aberta).' : `Falha na conexão (${err.type || err.message}).`);
      if (!done) { reject(e2); try { peer.destroy(); } catch (x) { bwDiagLog('multiplayer', 'Falha ao encerrar conexão recusada', x, 'info'); } } else handlers.onClose();
    });
    setTimeout(() => { if (!done) { reject(new Error('Tempo esgotado ao conectar. Confira o código e a internet.')); try { peer.destroy(); } catch (x) { bwDiagLog('multiplayer', 'Falha ao encerrar conexão expirada', x, 'info'); } } }, 20000);
  });
}

// =========================================================================
// MESTRE (HOST)
// =========================================================================
function mpNewRoom(name, code) {
  return {
    code, name: mpStr(name, 60) || 'Sessão', round: 0, turnIdx: 0, started: false,
    settings: { showNpcHp: false, showPlayerHp: true, showAtkTotal: true, npcAutoDodge: false },
    comb: {}, order: [], log: []
  };
}

async function mpHostCreate(reopen = false) {
  if (!isGMMode) { showToast('🔒 Só o Mestre cria salas. Desbloqueie o Modo Mestre.', 'warning'); handleGMButtonClick(); return; }
  const saved = reopen ? mpLoadHostRoom() : null;
  const code = saved?.code || mpRandomCode();
  MP.role = 'host';
  MP.status = 'connecting';
  MP.error = '';
  MP.transportKind = saved?.transportKind || MP.lobby.transport;
  MP.code = code;
  MP.room = saved?.room || mpNewRoom(MP.lobby.hostName, code);
  MP.room.code = code;
  MP.imgs = {};
  MP.log = MP.room.log || [];
  MP.atk = null;
  MP.defense = null;
  MP.testReqs = [];
  MP.room.freeCids = [];
  MP.room.settings = { showNpcHp: false, showPlayerHp: true, showAtkTotal: true, npcAutoDodge: false, ...(MP.room.settings || {}) };
  Object.values(MP.room.comb).forEach(c => { if (c.kind === 'player') c.online = false; });
  renderMultiplayerView();
  try {
    MP.T = await mpCreateHostTransport(MP.transportKind, code, {
      onReady: () => { MP.status = 'online'; },
      onMsg: (from, msg) => mpHostHandle(from, msg),
      onLeave: (from) => mpHostPlayerLeft(from),
      onError: (err) => { MP.error = String(err.type || err.message || err); renderMultiplayerViewIfOpen(); }
    });
    MP.status = 'online';
    Object.values(MP.room.comb).forEach(c => { if (c.kind === 'npc') mpHostRefreshNpcImg(c); });
    mpHostLog({ kind: 'sys', text: `🏰 Sala "${MP.room.name}" ${reopen ? 'reaberta' : 'criada'}. Código: ${code}` });
    mpHostSave();
    showToast(`🏰 Sala aberta! Código: ${code}`, 'success');
  } catch (err) {
    MP.status = 'error';
    MP.error = err.message;
    MP.T = null;
  }
  renderMultiplayerViewIfOpen();
}

function mpHostSave() {
  clearTimeout(MP.saveTimer);
  MP.saveTimer = setTimeout(() => {
    if (MP.role !== 'host' || !MP.room) return;
    try {
      MP.room.log = MP.log.slice(0, 80);
      localStorage.setItem(MP_HOST_ROOM_KEY, JSON.stringify({ code: MP.code, transportKind: MP.transportKind, savedAt: Date.now(), room: MP.room }));
    } catch (e) { bwDiagLog('multiplayer', 'Não consegui salvar a sala do Mestre no navegador', e, 'aviso'); }
  }, 400);
}

function mpLoadHostRoom() {
  try {
    const d = JSON.parse(localStorage.getItem(MP_HOST_ROOM_KEY) || 'null');
    return d && d.room && d.code ? d : null;
  } catch (e) { return null; }
}

function mpHostComb(cid) { return MP.room?.comb?.[cid] || null; }

function mpHostStats(c) {
  if (!c) return null;
  if (c.kind === 'npc') return mpStatsOfSheet(c.sheet);
  return c.pub || { pa: { cur: 0, max: 8 }, hp: { cur: 0, max: 1 }, effects: [], def: 10, esq: 10, aff: {} };
}

function mpPublicRoom() {
  const r = MP.room;
  const order = r.order.filter(cid => r.comb[cid] && !r.comb[cid].hidden);
  return {
    code: r.code, name: r.name, round: r.round, started: r.started,
    turnCid: r.started ? (r.order[r.turnIdx] || '') : '',
    lock: MP.atk ? { id: MP.atk.id, attackerCid: MP.atk.attackerCid, attackerName: MP.atk.attackerName, targetCid: MP.atk.targetCid, targetName: MP.atk.targetName, label: MP.atk.roll.label, remainMs: Math.max(0, MP.atk.startedAt + MP_DEFENSE_MS - Date.now()) } : null,
    freeCids: (r.freeCids || []).slice(),
    combatants: order.map(cid => {
      const c = r.comb[cid];
      const st = mpHostStats(c);
      const showHp = c.kind === 'player' ? r.settings.showPlayerHp : r.settings.showNpcHp;
      return {
        cid, kind: c.kind, name: c.kind === 'npc' ? (c.name || st.name) : (st.name || c.name),
        pa: st.pa, effects: st.effects || [],
        hpPct: showHp ? Math.max(0, Math.min(100, Math.round(mpNum(st.hp.cur) / Math.max(1, mpNum(st.hp.max, 1)) * 100))) : null,
        down: mpNum(st.hp.cur) <= 0, init: c.init ?? null, online: c.kind === 'npc' ? true : !!c.online, imgV: c.imgV || ''
      };
    })
  };
}

function mpHostBroadcastRoom() {
  clearTimeout(MP.roomTimer);
  MP.roomTimer = setTimeout(() => {
    if (MP.role !== 'host' || !MP.T) return;
    MP.T.broadcast({ t: 'room', room: mpPublicRoom() });
    mpHostSave();
    renderMultiplayerViewIfOpen();
  }, 80);
}

function mpHostSetImg(c, data) {
  const d = mpSafeImg(data);
  const v = d ? mpHash(d) : '';
  if (c.imgV === v) return;
  c.imgV = v;
  MP.imgs[c.cid] = { v, data: d };
  if (MP.T) MP.T.broadcast({ t: 'img', cid: c.cid, v, data: d });
}

async function mpHostRefreshNpcImg(c) {
  const src = c.sheet?.token || c.sheet?.portrait || '';
  const data = src ? await mpThumb(src) : '';
  mpHostSetImg(c, data);
  mpHostBroadcastRoom();
}

function mpHostLog(entry) {
  const e = { id: mpUid('l'), time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), ...entry };
  if ((e.dice && e.dice.length) || (e.dmgFaces && e.dmgFaces.length)) MP.animStart[e.id] = Date.now();
  MP.log.unshift(e);
  if (MP.log.length > 120) MP.log.length = 120;
  if (MP.T) {
    const pub = { ...e };
    delete pub.gm;
    MP.T.broadcast({ t: 'log', entry: pub });
  }
  mpHostSave();
  renderMultiplayerViewIfOpen();
  return e;
}

function mpHostHandle(from, msg) {
  if (!msg || typeof msg !== 'object' || MP.role !== 'host') return;
  const byPeer = Object.values(MP.room.comb).find(c => c.kind === 'player' && c.peer === from);
  switch (msg.t) {
    case 'hello': {
      if (mpNum(msg.v) !== MP_PROTOCOL) { MP.T.sendTo(from, { t: 'reject', reason: 'Versão diferente do app. Atualize o arquivo .html.' }); return; }
      const key = mpStr(msg.key, 40);
      let c = Object.values(MP.room.comb).find(x => x.kind === 'player' && x.key === key);
      if (!c) {
        c = { cid: mpUid('p'), kind: 'player', key, name: mpStr(msg.name, 40) || 'Jogador', init: null, hidden: false };
        MP.room.comb[c.cid] = c;
        MP.room.order.push(c.cid);
      }
      c.peer = from;
      c.online = true;
      c.player = mpStr(msg.player, 40);
      c.pub = mpSanitizePub(msg.pub);
      c.name = c.pub?.name || c.name;
      if (msg.img !== undefined) mpHostSetImg(c, msg.img);
      if (msg.full && typeof msg.full === 'object') MP.fulls[c.cid] = { at: Date.now(), sheet: msg.full };
      setTimeout(() => {
        // Reconectou no meio de uma defesa ou de um teste pedido: reenvia
        if (MP.atk && MP.atk.targetCid === c.cid) mpHostSendDefendReq(c);
        MP.testReqs.filter(q => q.targets.includes(c.cid) && !q.answered.includes(c.cid)).forEach(q => MP.T.sendTo(c.peer, { t: 'testReq', req: mpPublicTestReq(q) }));
      }, 300);
      MP.T.sendTo(from, { t: 'welcome', cid: c.cid, room: mpPublicRoom(), log: MP.log.slice(0, 50).map(e => { const p = { ...e }; delete p.gm; return p; }) });
      Object.entries(MP.imgs).forEach(([cid, im]) => { if (im.data) MP.T.sendTo(from, { t: 'img', cid, v: im.v, data: im.data }); });
      mpHostLog({ kind: 'sys', text: `🧝 ${c.player || 'Jogador'} entrou com ${c.name}.` });
      mpHostBroadcastRoom();
      return;
    }
    case 'pub':
      if (!byPeer) return;
      byPeer.pub = mpSanitizePub(msg.pub);
      if (byPeer.pub?.name) byPeer.name = byPeer.pub.name;
      if (msg.img !== undefined) mpHostSetImg(byPeer, msg.img);
      mpHostBroadcastRoom();
      return;
    case 'roll': {
      if (!byPeer || !mpHostRate(byPeer, 'act')) return;
      const roll = mpSanitizeRoll(msg.roll);
      if (roll.testReq) { mpHostResolveTestReply(byPeer, roll); return; }
      const why = mpHostCanAct(byPeer.cid);
      if (why) { MP.T.sendTo(from, { t: 'denied', reason: why, refund: true }); return; }
      mpHostConsumeFree(byPeer.cid);
      mpHostResolveRoll(byPeer.cid, roll);
      return;
    }
    case 'act': {
      if (!byPeer || !mpHostRate(byPeer, 'act')) return;
      const why = mpHostCanAct(byPeer.cid);
      if (why) { MP.T.sendTo(from, { t: 'denied', reason: why, refund: true }); return; }
      mpHostConsumeFree(byPeer.cid);
      const kind = msg.kind === 'talk' ? 'talk' : 'move';
      const extra = mpStr(msg.text, 160);
      mpHostLog({ kind: 'info', who: byPeer.name, cid: byPeer.cid, text: kind === 'move' ? `🏃 ${byPeer.name} se deslocou (−1 ⚡PA)${extra ? `: ${extra}` : ''}` : `💬 ${byPeer.name} fala (−1 ⚡PA)${extra ? `: "${extra}"` : ''}` });
      mpHostBroadcastRoom();
      return;
    }
    case 'defend':
      if (!byPeer || !MP.atk || MP.atk.id !== msg.id || MP.atk.targetCid !== byPeer.cid) return;
      mpHostResolveDefense(MP.atk.id, mpStr(msg.mode, 10), false);
      return;
    case 'freeRoll':
      if (!byPeer || !mpHostRate(byPeer, 'act')) return;
      mpHostLogFreeRoll(byPeer.name, byPeer.cid, msg);
      return;
    case 'full':
      if (!byPeer || !msg.sheet || typeof msg.sheet !== 'object') return;
      MP.fulls[byPeer.cid] = { at: Date.now(), sheet: msg.sheet };
      if (mpViewSheetCid === byPeer.cid) mpRenderSheetViewer();
      return;
    case 'chat':
      if (!byPeer || !mpHostRate(byPeer, 'chat')) return;
      mpHostLog({ kind: 'chat', who: byPeer.name, cid: byPeer.cid, text: mpStr(msg.text, 300) });
      return;
    case 'announce':
      if (!byPeer || !mpHostRate(byPeer, 'chat')) return;
      mpHostLog({ kind: 'info', who: byPeer.name, cid: byPeer.cid, text: mpStr(msg.text, 300) });
      return;
    case 'init':
      if (!byPeer) return;
      byPeer.init = Math.round(mpNum(msg.total) * 10) / 10;
      byPeer.initText = mpStr(msg.text, 120);
      mpHostLog({ kind: 'roll', who: byPeer.name, cid: byPeer.cid, text: `🏁 Iniciativa: ${byPeer.init}`, detail: byPeer.initText });
      if (!MP.room.started) mpHostSortByInit(false);
      mpHostBroadcastRoom();
      return;
    case 'endTurn':
      if (byPeer && !MP.atk && MP.room.started && MP.room.order[MP.room.turnIdx] === byPeer.cid) mpHostNextTurn();
      return;
    case 'validateRes':
      if (!byPeer) return;
      byPeer.validation = { at: Date.now(), issues: (Array.isArray(msg.issues) ? msg.issues : []).slice(0, 60).map(i => ({ sev: mpStr(i.sev, 8), area: mpStr(i.area, 30), msg: mpStr(i.msg, 220) })) };
      showToast(`🩺 Validação de ${byPeer.name} recebida.`, 'info');
      renderMultiplayerViewIfOpen();
      return;
    default:
  }
}

function mpHostPlayerLeft(peerId) {
  const c = Object.values(MP.room?.comb || {}).find(x => x.kind === 'player' && x.peer === peerId);
  if (!c) return;
  c.online = false;
  mpHostLog({ kind: 'sys', text: `🚪 ${c.name} saiu da sala.` });
  mpHostBroadcastRoom();
}

function mpSanitizePub(p) {
  if (!p || typeof p !== 'object') return null;
  const n2 = (o, d) => ({ cur: mpNum(o?.cur), max: mpNum(o?.max, d), temp: mpNum(o?.temp) });
  const aff = {};
  MP_AFF_IDS().forEach(id => { const a = mpStr(p.aff?.[id], 40); aff[id] = SIM_AFFINITY_MULT[a] !== undefined ? a : 'Neutro'; });
  return {
    name: mpStr(p.name, 40), pa: n2(p.pa, 8), hp: n2(p.hp, 1), mp: n2(p.mp, 0),
    def: mpNum(p.def, 10), esq: mpNum(p.esq, 10), aff,
    effects: (Array.isArray(p.effects) ? p.effects : []).slice(0, 30).map(e => ({ icon: isImageIcon(e.icon) ? (mpSafeImg(e.icon) || '✨') : mpStr(e.icon, 8), name: mpStr(e.name, 40), rounds: e.rounds === null ? null : mpNum(e.rounds), group: mpStr(e.group, 12) })),
    dmgTakenPct: Math.max(0, Math.min(500, mpNum(p.dmgTakenPct))), autoHit: !!p.autoHit
  };
}

function mpSanitizeRoll(r) {
  r = r || {};
  return {
    label: mpStr(r.label, 120), skillName: mpStr(r.skillName, 80), mode: mpStr(r.mode, 12),
    totalTest: mpNum(r.totalTest), rawDiceSum: mpNum(r.rawDiceSum), dice: (Array.isArray(r.dice) ? r.dice : []).slice(0, 6).map(x => mpNum(x)),
    isCritSuccess: !!r.isCritSuccess, isCritFail: !!r.isCritFail,
    testBreakdown: mpStr(r.testBreakdown, 400), altInfo: mpStr(r.altInfo, 200), dmgBreakdown: mpStr(r.dmgBreakdown, 500),
    finalDamage: mpNum(r.finalDamage), dmgMult: mpNum(r.dmgMult, 1),
    dmgBases: (Array.isArray(r.dmgBases) ? r.dmgBases : []).slice(0, 8).map(p => ({ element: mpStr(p.element, 40), icon: isImageIcon(p.icon) ? '' : mpStr(p.icon, 8), base: mpNum(p.base) })),
    target: mpStr(r.target, 40),
    dmgFaces: (Array.isArray(r.dmgFaces) ? r.dmgFaces : []).slice(0, 24).map(f => ({ v: mpNum(f?.v), s: Math.max(2, Math.min(100, mpNum(f?.s, 6))), neg: !!f?.neg })),
    costText: mpStr(r.costText, 80),
    testReq: mpStr(r.testReq, 40),
    deathSucc: r.deathSucc === undefined || r.deathSucc === null ? null : Math.max(0, Math.min(5, Math.round(mpNum(r.deathSucc)))),
    effect: r.effect && r.effect.id ? { id: mpStr(r.effect.id, 60), rounds: r.effect.rounds === '' || r.effect.rounds === null ? null : mpNum(r.effect.rounds), name: mpStr(r.effect.name, 40), icon: isImageIcon(r.effect.icon) ? '' : mpStr(r.effect.icon, 8) } : null
  };
}

function mpRollSummary(roll) {
  return `${roll.label || roll.skillName || 'Rolagem'}: ${roll.totalTest}${roll.isCritSuccess ? ' (CRÍTICO!)' : roll.isCritFail ? ' (falha crítica)' : ''}`;
}

// Resolve uma rolagem (de jogador ou de NPC controlado pelo Mestre)
function mpRollLogBase(actorCid, actorName, roll) {
  return {
    kind: 'roll', who: actorName, cid: actorCid,
    dice: (roll.dice || []).slice(0, 6),
    roll: { label: roll.label, totalTest: roll.totalTest, isCritSuccess: roll.isCritSuccess, isCritFail: roll.isCritFail, testBreakdown: roll.testBreakdown, altInfo: roll.altInfo, mode: roll.mode, finalDamage: roll.finalDamage, dmgBreakdown: roll.dmgBreakdown, costText: roll.costText }
  };
}

function mpHostResolveRoll(actorCid, roll) {
  const actor = mpHostComb(actorCid);
  const actorName = actor ? (mpHostStats(actor)?.name || actor.name) : 'Mestre';
  const target = roll.target ? mpHostComb(roll.target) : null;
  const base = mpRollLogBase(actorCid, actorName, roll);
  const cost = roll.costText ? ` (${roll.costText})` : '';
  if (!target || !['ataque', 'cura', 'escudo'].includes(roll.mode)) {
    mpHostLog({ ...base, dmgFaces: roll.mode && roll.mode !== 'teste' ? roll.dmgFaces : [], text: `🎲 ${actorName} — ${mpRollSummary(roll)}${roll.mode && roll.mode !== 'teste' && roll.finalDamage ? ` • valor ${roll.finalDamage}` : ''}${cost}` });
    mpHostBroadcastRoom();
    return;
  }
  const tStats = mpHostStats(target);
  const tName = tStats?.name || target.name;
  if (roll.mode === 'cura' || roll.mode === 'escudo') {
    const amount = Math.max(0, Math.round(roll.finalDamage));
    const icon = roll.mode === 'cura' ? '💚' : '🛡️';
    if (target.kind === 'npc') {
      const res = mpApplyHealToSheet(target.sheet, amount, roll.mode, roll.deathSucc);
      if (roll.effect) addEffectToSheet(target.sheet, roll.effect.id, { rounds: roll.effect.rounds, source: actorName, name: roll.effect.name, icon: roll.effect.icon });
      mpHostLog({ ...base, dmgFaces: roll.dmgFaces, text: `${icon} ${actorName} → ${tName}: ${roll.label} — ${roll.mode === 'cura' ? 'curou' : 'deu escudo de'} ${amount}${cost}`, gm: res });
    } else {
      if (target.online) MP.T.sendTo(target.peer, { t: 'heal', amount, kind: roll.mode, from: actorName, label: roll.label, effect: roll.effect, deathSucc: roll.deathSucc });
      mpHostLog({ ...base, dmgFaces: roll.dmgFaces, text: `${icon} ${actorName} → ${tName}: ${roll.label} — ${roll.mode === 'cura' ? 'curou' : 'deu escudo de'} ${amount}${cost}` });
    }
    mpHostBroadcastRoom();
    return;
  }
  // Ataque: falha crítica erra direto; senão o ALVO escolhe a defesa (ESQ ou DEF) antes de saber se acertou
  if (roll.isCritFail) {
    mpHostLog({ ...base, kind: 'hit', text: `⚔️ ${actorName} → ${tName}: ${roll.label} — 💀 falha crítica, ❌ ERROU${cost}` });
    mpHostBroadcastRoom();
    return;
  }
  if (MP.atk) { mpHostLog({ kind: 'sys', text: `⏳ Já existe uma defesa em andamento; o ataque de ${actorName} foi ignorado.` }); return; }
  MP.atk = {
    id: mpUid('a'), attackerCid: actorCid, attackerName: actorName, targetCid: target.cid, targetName: tName,
    roll, calc: mpComputeHit(roll, tStats), startedAt: Date.now()
  };
  MP.lockEnds[MP.atk.id] = MP.atk.startedAt + MP_DEFENSE_MS;
  clearTimeout(MP.atkTimer);
  MP.atkTimer = setTimeout(() => { if (MP.atk) mpHostResolveDefense(MP.atk.id, 'esq', true); }, MP_DEFENSE_MS + 200);
  if (target.kind === 'npc') {
    if (MP.room.settings.npcAutoDodge) { mpHostResolveDefense(MP.atk.id, 'esq', false, true); return; }
    MP.defense = mpDefenseInfo(MP.atk, target.sheet.vitals, true);
    showToast(`🛡️ ${actorName} atacou ${tName}: escolha a defesa do NPC!`, 'warning');
  } else if (target.online) {
    mpHostSendDefendReq(target);
  } else {
    mpHostResolveDefense(MP.atk.id, 'esq', false, true);
    return;
  }
  mpHostBroadcastRoom();
  renderMultiplayerViewIfOpen();
}

// O que a janela de defesa mostra (o total do ataque só aparece se o Mestre deixar)
function mpDefenseInfo(atk, vitals, isNpc) {
  const showTotal = MP.room?.settings?.showAtkTotal !== false;
  return {
    id: atk.id, attackerCid: atk.attackerCid, attackerName: atk.attackerName, targetName: atk.targetName, label: atk.roll.label,
    total: showTotal ? atk.roll.totalTest : null, crit: !!atk.roll.isCritSuccess,
    esq: mpNum(vitals?.esq, 10), def: mpNum(vitals?.def, 10), isNpc: !!isNpc,
    endsAt: Date.now() + Math.max(0, atk.startedAt + MP_DEFENSE_MS - Date.now())
  };
}

function mpHostSendDefendReq(target) {
  const a = MP.atk;
  if (!a || !target?.online) return;
  const showTotal = MP.room.settings.showAtkTotal !== false;
  MP.T.sendTo(target.peer, {
    t: 'defendReq',
    atk: { id: a.id, attackerCid: a.attackerCid, attackerName: a.attackerName, targetName: a.targetName, label: a.roll.label, total: showTotal ? a.roll.totalTest : null, crit: !!a.roll.isCritSuccess, remainMs: Math.max(0, a.startedAt + MP_DEFENSE_MS - Date.now()) }
  });
}

// Defesa (DEF): empate bloqueia 50%; DEF maior bloqueia 100% (sem arma/armadura, no máximo 50%)
function mpDefendBlock(def, total, withGear) {
  if (def > total) return withGear ? 1 : 0.5;
  if (def === total) return 0.5;
  return 0;
}

// Resultado da defesa escolhida: esq | gear | nogear | take | cancel (Mestre anula)
function mpHostResolveDefense(id, mode, timedOut = false, auto = false) {
  const a = MP.atk;
  if (!a || a.id !== id) return;
  clearTimeout(MP.atkTimer);
  MP.atk = null;
  MP.defense = null;
  delete MP.lockEnds[id];
  const target = mpHostComb(a.targetCid);
  const tOnline = target && target.kind === 'player' && target.online;
  if (tOnline) MP.T.sendTo(target.peer, { t: 'defendDone', id });
  const roll = a.roll;
  const base = { ...mpRollLogBase(a.attackerCid, a.attackerName, roll), kind: 'hit' };
  const cost = roll.costText ? ` (${roll.costText})` : '';
  if (!target || mode === 'cancel') {
    mpHostLog({ ...base, text: `⚔️ ${a.attackerName} → ${a.targetName}: ${roll.label} — ✋ golpe anulado pelo Mestre${cost}` });
    mpHostBroadcastRoom();
    return;
  }
  const st = mpHostStats(target);
  const T = roll.totalTest;
  const crit = roll.isCritSuccess;
  let hit = true;
  let block = 0;
  let how = '';
  if (mode === 'esq') {
    const esq = mpNum(st.esq, 10);
    hit = crit || st.autoHit || T >= esq;
    how = `💨 tentou esquivar (ESQ ${esq})`;
  } else if (mode === 'gear' || mode === 'nogear') {
    const def = mpNum(st.def, 10);
    block = crit || st.autoHit ? 0 : mpDefendBlock(def, T, mode === 'gear');
    hit = block < 1;
    how = `${mode === 'gear' ? '🛡️ defendeu com equipamento' : '✋ defendeu sem equipamento'} (DEF ${def})`;
  } else {
    how = '💥 não reagiu';
  }
  const why = timedOut ? ' ⏱️ (tempo esgotado: esquiva automática)' : auto ? ' (esquiva automática)' : '';
  const versus = `${T}${crit ? ' CRÍTICO' : ''} vs ${how}${why}`;
  if (!hit) {
    mpHostLog({ ...base, text: `⚔️ ${a.attackerName} → ${a.targetName}: ${roll.label} — ${versus} → ❌ ERROU${block >= 1 ? ' (bloqueou tudo)' : ''}${cost}` });
    if (block >= 1 && mode === 'gear' && tOnline) MP.T.sendTo(target.peer, { t: 'toast', kind: 'info', text: '🛡️ O dano bloqueado vai para a durabilidade do seu equipamento.' });
    mpHostBroadcastRoom();
    return;
  }
  const c = a.calc;
  const hitObj = {
    hitId: a.id, attackerName: a.attackerName, label: roll.label, total: T, crit,
    dmg: c.dmg, heal: c.heal, paDelta: c.paDelta, parts: c.parts, notes: c.notes, effect: roll.effect
  };
  const dmgAfter = Math.round(c.dmg * (1 - block));
  let gm = `dano calculado ${c.dmg}${c.notes.length ? ' • ' + c.notes.join(', ') : ''}`;
  if (target.kind === 'npc') {
    const res = mpApplyHitToSheet(target.sheet, hitObj, block);
    gm += ` • ${res.text} • HP ${target.sheet.vitals.hpCur}/${target.sheet.vitals.hpMax}`;
  } else if (tOnline) {
    MP.T.sendTo(target.peer, { t: 'applyHit', hit: hitObj, block });
  }
  const dmgTxt = c.heal > 0 && !c.dmg ? `🌀 absorveu e curou ${c.heal}` : `💥 ${dmgAfter} de dano${block > 0 ? ` (bloqueou ${Math.round(block * 100)}%)` : ''}`;
  const extras = [c.paDelta < 0 ? '−2 ⚡PA (Fraqueza)' : '', c.paDelta > 0 ? '+1 ⚡PA (Nulificação)' : '', roll.effect ? `✨ ${roll.effect.name || 'efeito'}` : ''].filter(Boolean).join(' • ');
  mpHostLog({ ...base, dmgFaces: roll.dmgFaces, text: `⚔️ ${a.attackerName} → ${a.targetName}: ${roll.label} — ${versus} → ✅ ACERTOU! ${dmgTxt}${extras ? ` • ${extras}` : ''}${cost}`, gm });
  if (block > 0 && mode === 'gear' && tOnline) MP.T.sendTo(target.peer, { t: 'toast', kind: 'info', text: '🛡️ O dano bloqueado vai para a durabilidade do seu equipamento.' });
  mpHostBroadcastRoom();
}

// ---------- regras de turno, ação livre e anti-spam (Mestre) ----------
function mpHostCanAct(cid) {
  if (MP.atk) return 'Espere: há uma defesa em andamento.';
  const r = MP.room;
  if (r.started && r.order[r.turnIdx] !== cid && !(r.freeCids || []).includes(cid)) return 'Não é o seu turno.';
  return '';
}

function mpHostConsumeFree(cid) {
  const r = MP.room;
  if (!r.started || r.order[r.turnIdx] === cid) return;
  r.freeCids = (r.freeCids || []).filter(x => x !== cid);
}

function mpHostToggleFree(cid) {
  const r = MP.room;
  const c = mpHostComb(cid);
  if (!c) return;
  r.freeCids = r.freeCids || [];
  if (r.freeCids.includes(cid)) r.freeCids = r.freeCids.filter(x => x !== cid);
  else { r.freeCids.push(cid); mpHostLog({ kind: 'sys', text: `⚡ O Mestre liberou 1 ação fora do turno para ${c.name} (reação: +1 PA).` }); }
  mpHostBroadcastRoom();
}

function mpHostRate(c, kind) {
  const lim = kind === 'chat' ? { n: 5, ms: 10000 } : { n: 4, ms: 6000 };
  const now = Date.now();
  const bucket = MP.rates[c.cid] || (MP.rates[c.cid] = {});
  const arr = (bucket[kind] || []).filter(t => now - t < lim.ms);
  bucket[kind] = arr;
  if (arr.length >= lim.n) {
    if (!bucket.warned || now - bucket.warned > 3000) { bucket.warned = now; if (c.online) MP.T.sendTo(c.peer, { t: 'slow' }); }
    return false;
  }
  arr.push(now);
  return true;
}

// ---------- dados livres e testes pedidos pelo Mestre ----------
function mpParseFaces(arr) {
  return (Array.isArray(arr) ? arr : []).slice(0, 24).map(f => ({ v: mpNum(f?.v), s: Math.max(2, Math.min(100, mpNum(f?.s, 6))), neg: !!f?.neg }));
}

function mpHostLogFreeRoll(who, cid, msg) {
  const formula = mpStr(msg.formula, 30);
  const faces = mpParseFaces(msg.faces);
  mpHostLog({ kind: 'roll', who, cid, dmgFaces: faces, text: `🎲 ${who} rolou ${formula}: ${mpNum(msg.total)}${msg.why ? ` (${mpStr(msg.why, 80)})` : ''}` });
}

function mpPublicTestReq(q) {
  return { id: q.id, attr: q.attr, comp: q.comp, desc: q.desc, dc: q.secret ? null : q.dc };
}

function mpHostRequestTest() {
  const g = MP.gmTest;
  const r = MP.room;
  const players = Object.values(r.comb).filter(c => c.kind === 'player' && c.online && !c.hidden);
  const targets = g.to === 'all' ? players : players.filter(c => c.cid === g.to);
  if (!targets.length) { showToast('Nenhum jogador conectado para pedir o teste.', 'warning'); return; }
  const dc = String(g.dc).trim() === '' ? null : mpNum(g.dc);
  const q = { id: mpUid('t'), attr: g.attr, comp: mpStr(g.comp, 60), desc: mpStr(g.desc, 120), dc, secret: !!g.secret, targets: targets.map(c => c.cid), answered: [], at: Date.now() };
  MP.testReqs.unshift(q);
  if (MP.testReqs.length > 12) MP.testReqs.length = 12;
  targets.forEach(c => MP.T.sendTo(c.peer, { t: 'testReq', req: mpPublicTestReq(q) }));
  mpHostLog({ kind: 'sys', text: `🎯 O Mestre pediu um teste de ${q.comp || q.attr}${q.desc ? ` — ${q.desc}` : ''} para ${targets.map(c => c.name).join(', ')}${dc !== null && !q.secret ? ` (dificuldade ${dc})` : ''}.`, gm: dc !== null ? `Dificuldade ${dc}${q.secret ? ' (secreta)' : ''}` : 'sem dificuldade: você decide' });
}

function mpHostResolveTestReply(c, roll) {
  const q = MP.testReqs.find(x => x.id === roll.testReq);
  if (!q || !q.targets.includes(c.cid) || q.answered.includes(c.cid)) return;
  q.answered.push(c.cid);
  let verdict = '';
  if (q.dc !== null) {
    const ok = roll.isCritSuccess || (!roll.isCritFail && roll.totalTest >= q.dc);
    verdict = ok ? ' → ✅ SUCESSO' : ' → ❌ FALHA';
  }
  mpHostLog({ ...mpRollLogBase(c.cid, c.name, roll), text: `🎯 ${c.name} — ${q.comp || q.attr}${q.desc ? ` (${q.desc})` : ''}: ${roll.totalTest}${roll.isCritSuccess ? ' CRÍTICO' : roll.isCritFail ? ' falha crítica' : ''}${verdict}`, gm: q.dc !== null ? `Dificuldade ${q.dc}` : '' });
}

// ---------- iniciativa e turnos ----------
function mpHostSortByInit(log = true) {
  const r = MP.room;
  const cur = r.order[r.turnIdx];
  r.order.sort((a, b) => (mpNum(r.comb[b]?.init, -99) - mpNum(r.comb[a]?.init, -99)));
  if (r.started && cur) r.turnIdx = Math.max(0, r.order.indexOf(cur));
  if (log) mpHostLog({ kind: 'sys', text: `📋 Ordem de iniciativa: ${r.order.map(cid => r.comb[cid]).filter(c => c && !c.hidden).map(c => `${c.name} (${c.init ?? '—'})`).join(' → ')}` });
  mpHostBroadcastRoom();
}

function mpHostRollAllInit() {
  const r = MP.room;
  Object.values(r.comb).forEach(c => {
    if (c.kind === 'npc') {
      const res = rollInitiativeFor(c.sheet);
      c.init = Math.round(res.total * 10) / 10;
      c.initText = res.text;
    } else if (c.online) {
      c.init = null;
      MP.T.sendTo(c.peer, { t: 'rollInitReq' });
    }
  });
  mpHostLog({ kind: 'sys', text: '🏁 O Mestre pediu a Iniciativa (3d6 + AGI). NPCs já rolaram.' });
  mpHostSortByInit(false);
  setTimeout(() => { if (MP.role === 'host') mpHostSortByInit(true); }, 1500);
}

function mpHostStartCombat() {
  const r = MP.room;
  if (!r.order.length) { showToast('Adicione combatentes primeiro.', 'warning'); return; }
  r.started = true;
  r.round = 1;
  r.turnIdx = 0;
  while (r.comb[r.order[r.turnIdx]]?.hidden && r.turnIdx < r.order.length - 1) r.turnIdx++;
  r.freeCids = [];
  MP.turnUses = {};
  Object.values(r.comb).forEach(c => {
    if (c.kind === 'npc') { c.sheet.vitals.paCur = mpNum(c.sheet.vitals.paInit, 6); c.regenRound = 1; }
  });
  MP.T.broadcast({ t: 'combatStart' });
  mpHostLog({ kind: 'sys', text: '⚔️ COMBATE INICIADO — Rodada 1. Todos começam com o PA Inicial.' });
  mpHostBeginTurn();
  mpHostBroadcastRoom();
}

function mpHostEndCombat() {
  const r = MP.room;
  if (MP.atk) mpHostResolveDefense(MP.atk.id, 'cancel');
  r.freeCids = [];
  r.started = false;
  r.round = 0;
  r.turnIdx = 0;
  MP.T.broadcast({ t: 'combatEnd' });
  mpHostLog({ kind: 'sys', text: '🏳️ Combate encerrado.' });
  Object.values(r.comb).forEach(c => {
    if (c.kind !== 'npc' || !c.sheet) return;
    const m = bwDeathCombatEnd(c.sheet);
    if (m) mpHostLog({ kind: 'sys', text: `${c.name}: ${m}` });
  });
  mpHostBroadcastRoom();
}

function mpHostBeginTurn() {
  const r = MP.room;
  const c = r.comb[r.order[r.turnIdx]];
  if (!c) return;
  r.freeCids = [];
  MP.turnUses = {};
  let regenTxt = '';
  if (c.kind === 'npc') {
    // PA Regen no começo do turno, nunca na 1ª rodada (e só uma vez por rodada)
    if (r.round > 1 && c.regenRound !== r.round) {
      const v = c.sheet.vitals;
      const before = mpNum(v.paCur);
      v.paCur = Math.min(mpNum(v.paMax, 8), before + mpNum(v.paRegen, 4));
      regenTxt = ` • +${v.paCur - before} ⚡PA`;
    }
    c.regenRound = r.round;
    if (isGMMode) { MP.actingCid = c.cid; mpReleaseOverride(); }
  } else if (c.online) {
    MP.T.sendTo(c.peer, { t: 'turnStart', round: r.round });
  }
  mpHostLog({ kind: 'turn', who: c.name, cid: c.cid, text: `▶ Turno de ${c.name} (Rodada ${r.round})${regenTxt}` });
}

function mpHostNextTurn() {
  const r = MP.room;
  if (!r.started || !r.order.length) return;
  if (MP.atk) { showToast('⏳ Resolva a defesa em andamento antes de passar o turno (ou anule o golpe).', 'warning'); return; }
  const cur = r.comb[r.order[r.turnIdx]];
  if (cur) {
    if (cur.kind === 'npc') {
      const t = tickSheetEffects(cur.sheet);
      const txt = tickSummaryText(t);
      if (txt) mpHostLog({ kind: 'sys', text: `⏳ ${cur.name}: ${txt}` });
    } else if (cur.online) MP.T.sendTo(cur.peer, { t: 'turnEnd' });
  }
  let guard = 0;
  do {
    r.turnIdx++;
    if (r.turnIdx >= r.order.length) { r.turnIdx = 0; r.round++; mpHostLog({ kind: 'sys', text: `🔄 Rodada ${r.round}` }); }
    guard++;
  } while (r.comb[r.order[r.turnIdx]]?.hidden && guard < r.order.length + 1);
  mpHostBeginTurn();
  mpHostBroadcastRoom();
}

function mpHostMove(cid, dir) {
  const r = MP.room;
  const i = r.order.indexOf(cid);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= r.order.length) return;
  const cur = r.order[r.turnIdx];
  [r.order[i], r.order[j]] = [r.order[j], r.order[i]];
  if (r.started) r.turnIdx = Math.max(0, r.order.indexOf(cur));
  mpHostBroadcastRoom();
}

function mpHostSetInit(cid, val) {
  const c = mpHostComb(cid);
  if (!c) return;
  c.init = val === '' ? null : mpNum(val);
  mpHostBroadcastRoom();
}

// ---------- combatentes ----------
function mpHostAddFromSlot() {
  const slot = sheetsStore.sheets.find(s => s.id === MP.addNpc.slotId) || sheetsStore.sheets.find(s => s.id === sheetsStore.activeId);
  if (!slot) return;
  const copies = Math.max(1, Math.min(12, mpNum(MP.addNpc.copies, 1)));
  const baseName = slot.id === sheetsStore.activeId && mpRealSheet ? (mpRealSheet.info.name || 'NPC') : (slot.data.info.name || 'NPC');
  const src = slot.id === sheetsStore.activeId ? (mpSheetOverride ? mpRealSheet : playerSheet) : slot.data;
  for (let i = 0; i < copies; i++) {
    const sheet = ensureSheetStructure(JSON.parse(JSON.stringify(src)));
    const c = { cid: mpUid('n'), kind: 'npc', name: copies > 1 ? `${baseName} #${i + 1}` : baseName, sheet, init: null, hidden: false, slotId: slot.id };
    sheet.info.name = c.name;
    MP.room.comb[c.cid] = c;
    MP.room.order.push(c.cid);
    mpHostRefreshNpcImg(c);
  }
  mpHostLog({ kind: 'sys', text: `👹 ${copies > 1 ? `${copies}× ` : ''}${baseName} entrou na cena.` });
  mpHostBroadcastRoom();
}

function mpHostAddQuickNpc() {
  const a = MP.addNpc;
  const sheet = createDefaultPlayerSheet();
  sheet.info.name = mpStr(a.quickName, 40) || 'Inimigo';
  Object.assign(sheet.vitals, {
    hpCur: mpNum(a.quickHp, 20), hpMax: mpNum(a.quickHp, 20), def: mpNum(a.quickDef, 10), esq: mpNum(a.quickEsq, 11),
    paMax: mpNum(a.quickPa, 8), paCur: mpNum(a.quickPa, 8), paInit: Math.min(mpNum(a.quickPa, 8), 6), paRegen: 4
  });
  const c = { cid: mpUid('n'), kind: 'npc', name: sheet.info.name, sheet: ensureSheetStructure(sheet), init: null, hidden: false };
  MP.room.comb[c.cid] = c;
  MP.room.order.push(c.cid);
  mpHostLog({ kind: 'sys', text: `👹 ${c.name} entrou na cena.` });
  mpHostBroadcastRoom();
}

function mpHostRemove(cid) {
  const c = mpHostComb(cid);
  if (!c) return;
  showConfirmModal({
    title: '🗑️ Tirar da cena',
    message: `Tirar "${c.name}" da sala${c.kind === 'player' ? ' (o jogador continua conectado, mas sai da iniciativa)' : ''}?`,
    confirmText: 'Tirar',
    onConfirm: () => {
      if (MP.actingCid === cid) mpSetActing('');
      if (MP.atk && (MP.atk.targetCid === cid || MP.atk.attackerCid === cid)) mpHostResolveDefense(MP.atk.id, 'cancel');
      const r = MP.room;
      const cur = r.order[r.turnIdx];
      delete r.comb[cid];
      r.order = r.order.filter(x => x !== cid);
      r.turnIdx = Math.max(0, cur === cid ? Math.min(r.turnIdx, r.order.length - 1) : r.order.indexOf(cur));
      if (MP.target === cid) MP.target = '';
      if (c.kind === 'player' && c.online) MP.T.sendTo(c.peer, { t: 'removed' });
      mpHostBroadcastRoom();
    }
  });
}

function mpHostToggleHidden(cid) {
  const c = mpHostComb(cid);
  if (!c) return;
  c.hidden = !c.hidden;
  if (!c.hidden) mpHostLog({ kind: 'sys', text: `👁️ ${c.name} apareceu!` });
  mpHostBroadcastRoom();
}

// Ajuste direto do Mestre em HP / MP / PA (NPC na hora; jogador recebe e aplica na própria ficha)
const MP_VITAL_LABEL = { hp: '❤️ HP', mp: '💧 MP', pa: '⚡ PA' };
function mpApplyVitalDelta(sheet, kind, delta) {
  const v = sheet.vitals;
  const key = { hp: ['hpCur', 'hpMax'], mp: ['mpCur', 'mpMax'], pa: ['paCur', 'paMax'] }[kind];
  if (!key) return 0;
  const before = mpNum(v[key[0]]);
  v[key[0]] = Math.max(0, Math.min(mpNum(v[key[1]], 999), before + delta));
  if (kind === 'hp') {
    const deathMsg = bwDeathAfterHpChange(sheet, before, delta);
    if (deathMsg) {
      if (sheet === playerSheet) showToast(deathMsg, delta < 0 ? 'warning' : 'success');
      else if (MP.role === 'host' && typeof mpHostLog === 'function') mpHostLog({ kind: 'sys', text: `${sheet.info?.name || 'NPC'}: ${deathMsg}` });
    }
    if (v.hpCur <= 0 && before > 0 && typeof addEffectToSheet === 'function' && !(sheet.effects || []).some(e => e.id === 'incapacitado')) addEffectToSheet(sheet, 'incapacitado', {});
    if (v.hpCur > 0) sheet.effects = (sheet.effects || []).filter(e => e.id !== 'incapacitado');
  }
  return v[key[0]] - before;
}

function mpHostAdjustVital(cid, kind, delta) {
  const c = mpHostComb(cid);
  delta = Math.round(mpNum(delta));
  if (!c || !delta || !MP_VITAL_LABEL[kind]) return;
  if (c.kind === 'npc') {
    if (mpSheetOverride && mpSheetOverride.cid === cid) mpReleaseOverride();
    const done = mpApplyVitalDelta(c.sheet, kind, delta);
    // Ajuste em NPC não vai para o registro público (não revela a vida do inimigo)
    showToast(`🎩 ${c.name}: ${done >= 0 ? '+' : ''}${done} ${MP_VITAL_LABEL[kind]}`, 'info');
    mpHostBroadcastRoom();
  } else if (c.online) {
    MP.T.sendTo(c.peer, { t: 'vital', kind, delta });
    mpHostLog({ kind: 'sys', text: `🎩 Mestre: ${c.name} ${delta > 0 ? '+' : ''}${delta} ${MP_VITAL_LABEL[kind]}` });
  } else showToast('Jogador desconectado.', 'warning');
}

function mpHostAddEffect(cid, effId, rounds) {
  const c = mpHostComb(cid);
  if (!c || !effId) return;
  const def = findEffectDef(effId);
  if (c.kind === 'npc') {
    addEffectToSheet(c.sheet, effId, { rounds, source: 'Mestre' });
    mpHostBroadcastRoom();
  } else if (c.online) {
    MP.T.sendTo(c.peer, { t: 'effect', add: { id: effId, rounds, source: 'Mestre', name: def?.name, icon: def?.icon } });
  }
  mpHostLog({ kind: 'sys', text: `${def && !isImageIcon(def.icon) ? def.icon : '✨'} ${c.name} recebeu ${def?.name || 'um efeito'}${rounds ? ` (${rounds} rodadas)` : ''}.` });
}

function mpHostGiveCoins(cid, amount) {
  const c = mpHostComb(cid);
  if (!c || c.kind !== 'player' || !c.online || !mpNum(amount)) return;
  MP.T.sendTo(c.peer, { t: 'giveCoins', amount: mpNum(amount) });
  mpHostLog({ kind: 'sys', text: `💰 ${c.name} recebeu ${amount} ${getShopData().currency}.` });
}

function mpHostGiveShopItem(cid, shopId) {
  const c = mpHostComb(cid);
  const it = getShopData().items.find(x => x.id === shopId);
  if (!c || !it || c.kind !== 'player' || !c.online) return;
  MP.T.sendTo(c.peer, { t: 'giveItem', item: JSON.parse(JSON.stringify(it)), qty: 1 });
  mpHostLog({ kind: 'sys', text: `🎁 ${c.name} recebeu ${it.name}.` });
}

function mpHostRequestValidation(cid) {
  const c = mpHostComb(cid);
  if (!c || !c.online) return;
  MP.T.sendTo(c.peer, { t: 'validateReq' });
}

function mpHostSetting(key, value) {
  MP.room.settings[key] = value;
  mpHostBroadcastRoom();
}

// Mestre controlando um NPC: a ficha do NPC vira a "ficha ativa" só dentro desta tela
function mpAcquireOverride() {
  if (MP.role !== 'host' || currentView !== 'MULTIPLAYER') return;
  const c = mpHostComb(MP.actingCid);
  if (!c || c.kind !== 'npc') { mpReleaseOverride(); return; }
  if (mpSheetOverride && mpSheetOverride.cid === c.cid) { playerSheet = c.sheet; return; }
  mpReleaseOverride();
  mpRealSheet = playerSheet;
  playerSheet = c.sheet;
  mpSheetOverride = { cid: c.cid, save: (sh) => { c.sheet = sh; mpHostBroadcastRoom(); } };
}

function mpReleaseOverride() {
  if (!mpSheetOverride) return;
  const c = mpHostComb(mpSheetOverride.cid);
  if (c) c.sheet = playerSheet;
  playerSheet = mpRealSheet || playerSheet;
  mpSheetOverride = null;
  mpRealSheet = null;
}

function mpSetActing(cid) {
  MP.actingCid = cid;
  mpReleaseOverride();
  renderMultiplayerView();
}

// =========================================================================
// JOGADOR
// =========================================================================
async function mpPlayerJoin(fromSaved = false) {
  const saved = fromSaved ? mpLoadClient() : null;
  const code = String((saved?.code || MP.lobby.code) || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { showToast('Digite o código da sala (5 letras/números).', 'warning'); return; }
  const slotId = saved?.slotId || MP.lobby.slotId || sheetsStore.activeId;
  if (slotId && slotId !== sheetsStore.activeId && sheetsStore.sheets.some(s => s.id === slotId)) switchSheetSlot(slotId);
  MP.role = 'player';
  MP.status = 'connecting';
  MP.error = '';
  MP.code = code;
  MP.myName = mpStr(saved?.name || MP.lobby.playerName || playerSheet.info.player, 40);
  MP.transportKind = saved?.transport || MP.lobby.transport;
  MP.room = null;
  MP.log = [];
  MP.defense = null;
  MP.testReqs = [];
  MP.turnUses = {};
  MP.regenRound = 0;
  MP.imgs = {};
  MP.lastImgV = '';
  currentView = 'MULTIPLAYER';
  renderMultiplayerView();
  try {
    await mpCreatePlayerTransport(MP.transportKind, code, {
      onReady: (T) => { MP.T = T; mpPlayerHello(); },
      onMsg: (msg) => mpPlayerHandle(msg),
      onClose: () => { if (MP.role === 'player') { MP.status = 'lost'; MP.error = 'A conexão com a sala caiu.'; renderMultiplayerViewIfOpen(); showToast('📡 Conexão com a sala perdida.', 'warning'); } },
      onFail: (err) => { if (MP.status === 'connecting') { MP.status = 'error'; MP.error = err.message; MP.T = null; renderMultiplayerViewIfOpen(); } },
      onReopen: () => { if (MP.role === 'player') mpPlayerHello(); }
    });
    try { localStorage.setItem(MP_CLIENT_KEY, JSON.stringify({ code, name: MP.myName, slotId: sheetsStore.activeId, transport: MP.transportKind })); } catch (e) { bwDiagLog('multiplayer', 'Não consegui lembrar a última sala do jogador', e, 'aviso'); }
  } catch (err) {
    MP.status = 'error';
    MP.error = err.message;
    MP.T = null;
    renderMultiplayerViewIfOpen();
  }
}

function mpLoadClient() {
  try { return JSON.parse(localStorage.getItem(MP_CLIENT_KEY) || 'null'); } catch (e) { return null; }
}

async function mpPlayerPubPayload(forceImg = false) {
  const s = playerSheet;
  const stats = mpStatsOfSheet(s);
  const payload = { pub: { ...stats, name: s.info.name || 'Personagem' } };
  const img = await mpThumb(s.token || s.portrait || '');
  const v = img ? mpHash(img) : '';
  if (forceImg || v !== MP.lastImgV) { payload.img = img; MP.lastImgV = v; }
  return payload;
}

async function mpPlayerHello() {
  if (!MP.T) return;
  const p = await mpPlayerPubPayload(true);
  const full = await mpFullSheetPayload();
  MP.T.send({ t: 'hello', v: MP_PROTOCOL, key: mpClientKey(), name: playerSheet.info.name, player: MP.myName, full, ...p });
}

// Ficha completa para o Mestre consultar (imagens grandes trocadas por miniatura)
async function mpFullSheetPayload() {
  try {
    const copy = JSON.parse(JSON.stringify(playerSheet));
    const thumb = await mpThumb(playerSheet.portrait || playerSheet.token || '', 180);
    copy.portrait = '';
    copy.token = '';
    const strip = (o, depth = 0) => {
      if (!o || typeof o !== 'object' || depth > 8) return;
      Object.keys(o).forEach(k => {
        const val = o[k];
        if (typeof val === 'string' && val.length > 4000 && /^data:/i.test(val)) o[k] = '';
        else if (val && typeof val === 'object') strip(val, depth + 1);
      });
    };
    strip(copy);
    copy.portrait = thumb && thumb.length < 400000 ? thumb : '';
    const size = JSON.stringify(copy).length;
    return size < 1500000 ? copy : null;
  } catch (e) { return null; }
}

function mpPlayerHandle(msg) {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.t) {
    case 'welcome':
      MP.status = 'online';
      MP.error = '';
      MP.myCid = mpStr(msg.cid, 40);
      MP.room = msg.room;
      if (MP.room?.lock) MP.lockEnds[MP.room.lock.id] = Date.now() + Math.max(0, mpNum(MP.room.lock.remainMs, MP_DEFENSE_MS));
      MP.log = Array.isArray(msg.log) ? msg.log : [];
      showToast(`🏰 Conectado à sala "${MP.room?.name || ''}"!`, 'success');
      renderMultiplayerViewIfOpen();
      return;
    case 'reject':
      MP.status = 'error';
      MP.error = mpStr(msg.reason, 200);
      renderMultiplayerViewIfOpen();
      return;
    case 'room':
      MP.room = msg.room;
      if (MP.room?.lock && !MP.lockEnds[MP.room.lock.id]) MP.lockEnds[MP.room.lock.id] = Date.now() + Math.max(0, Math.min(MP_DEFENSE_MS, mpNum(MP.room.lock.remainMs, MP_DEFENSE_MS)));
      if (MP.defense && (!MP.room?.lock || MP.room.lock.id !== MP.defense.id)) MP.defense = null;
      if (MP.target && !(MP.room?.combatants || []).some(c => c.cid === MP.target)) MP.target = '';
      renderMultiplayerViewIfOpen();
      return;
    case 'img':
      MP.imgs[mpStr(msg.cid, 40)] = { v: mpStr(msg.v, 40), data: mpSafeImg(msg.data) };
      renderMultiplayerViewIfOpen();
      return;
    case 'log': {
      const e = msg.entry;
      if (!e || typeof e !== 'object') return;
      if ((Array.isArray(e.dice) && e.dice.length) || (Array.isArray(e.dmgFaces) && e.dmgFaces.length)) MP.animStart[e.id] = Date.now();
      MP.log.unshift(e);
      if (MP.log.length > 120) MP.log.length = 120;
      renderMultiplayerViewIfOpen();
      return;
    }
    case 'defendReq': {
      const a = msg.atk || {};
      MP.defense = {
        id: mpStr(a.id, 40), attackerCid: mpStr(a.attackerCid, 40), attackerName: mpStr(a.attackerName, 40), targetName: playerSheet.info.name, label: mpStr(a.label, 120),
        total: a.total === null || a.total === undefined ? null : mpNum(a.total), crit: !!a.crit,
        esq: mpNum(playerSheet.vitals.esq, 10), def: mpNum(playerSheet.vitals.def, 10), isNpc: false,
        endsAt: Date.now() + Math.max(0, Math.min(MP_DEFENSE_MS, mpNum(a.remainMs, MP_DEFENSE_MS)))
      };
      showToast(`⚔️ ${MP.defense.attackerName} está te atacando! Escolha a defesa.`, 'warning');
      renderMultiplayerViewIfOpen();
      return;
    }
    case 'defendDone':
      if (MP.defense && MP.defense.id === msg.id) { MP.defense = null; renderMultiplayerViewIfOpen(); }
      return;
    case 'applyHit': {
      const hit = msg.hit || {};
      const safe = { attackerName: mpStr(hit.attackerName, 40), dmg: Math.max(0, mpNum(hit.dmg)), heal: Math.max(0, mpNum(hit.heal)), paDelta: Math.max(-2, Math.min(1, mpNum(hit.paDelta))), effect: hit.effect && hit.effect.id ? { id: mpStr(hit.effect.id, 60), rounds: hit.effect.rounds, name: mpStr(hit.effect.name, 40), icon: mpStr(hit.effect.icon, 8) } : null };
      const res = mpApplyHitToSheet(playerSheet, safe, Math.max(0, Math.min(1, mpNum(msg.block))));
      savePlayerSheet();
      showToast(`💥 ${safe.attackerName} te acertou: ${res.text || 'sem dano'}`, 'warning');
      simAfterChange();
      return;
    }
    case 'vital': {
      const kind = mpStr(msg.kind, 4);
      const done = mpApplyVitalDelta(playerSheet, kind, Math.round(mpNum(msg.delta)));
      savePlayerSheet();
      showToast(`🎩 O Mestre: ${done >= 0 ? '+' : ''}${done} ${MP_VITAL_LABEL[kind] || ''}`, done < 0 ? 'warning' : 'success');
      simAfterChange();
      return;
    }
    case 'denied':
      showToast(`🔒 ${mpStr(msg.reason, 120) || 'Ação recusada.'}`, 'warning');
      if (msg.refund) mpRefundLastSpend();
      return;
    case 'slow':
      showToast('⏳ Calma! Muitas ações seguidas: espere um instante.', 'warning');
      return;
    case 'toast':
      showToast(mpStr(msg.text, 200), ['info', 'success', 'warning'].includes(msg.kind) ? msg.kind : 'info');
      return;
    case 'testReq': {
      const q = msg.req || {};
      const req = { id: mpStr(q.id, 40), attr: SIM_ATTRS.includes(q.attr) ? q.attr : 'FOR', comp: mpStr(q.comp, 60), desc: mpStr(q.desc, 120), dc: q.dc === null || q.dc === undefined ? null : mpNum(q.dc) };
      if (!req.id || MP.testReqs.some(x => x.id === req.id)) return;
      MP.testReqs.unshift(req);
      showToast(`🎯 O Mestre pediu um teste de ${req.comp || req.attr}${req.desc ? `: ${req.desc}` : ''}!`, 'warning');
      renderMultiplayerViewIfOpen();
      return;
    }
    case 'heal': {
      const res = mpApplyHealToSheet(playerSheet, msg.amount, msg.kind, msg.deathSucc === undefined || msg.deathSucc === null ? null : Math.max(0, Math.min(5, Math.round(mpNum(msg.deathSucc)))));
      if (msg.effect && msg.effect.id) addEffectToSheet(playerSheet, msg.effect.id, { rounds: msg.effect.rounds, source: msg.from, name: msg.effect.name, icon: msg.effect.icon });
      savePlayerSheet();
      showToast(`${res} (${mpStr(msg.from, 40)})`, 'success');
      simAfterChange();
      return;
    }
    case 'effect':
      if (msg.add && msg.add.id) {
        addEffectToSheet(playerSheet, mpStr(msg.add.id, 60), { rounds: msg.add.rounds, source: mpStr(msg.add.source, 40), name: mpStr(msg.add.name, 40), icon: mpStr(msg.add.icon, 8) });
        savePlayerSheet();
        showToast(`✨ Você recebeu ${mpStr(msg.add.name, 40) || 'um efeito'}.`, 'info');
        simAfterChange();
      }
      return;
    case 'combatStart':
      playerSheet.vitals.paCur = mpNum(playerSheet.vitals.paInit, 6);
      MP.regenRound = 1;
      MP.turnUses = {};
      simState.roundNumber = 1;
      savePlayerSheet();
      saveSimState();
      showToast('⚔️ Combate iniciado! PA no Inicial.', 'warning');
      simAfterChange();
      return;
    case 'combatEnd': {
      const m = bwDeathCombatEnd(playerSheet);
      if (m) { savePlayerSheet(); bwDeathRefreshSheetBox(); }
      showToast(m ? `🏳️ Combate encerrado. ${m}` : '🏳️ Combate encerrado.', 'info');
      return;
    }
    case 'turnStart': {
      const v = playerSheet.vitals;
      let msgTxt = '🎯 É o seu turno!';
      const round = mpNum(msg.round, 1);
      // PA Regen só a partir da 2ª rodada, uma vez por rodada (reconexão não regenera de novo)
      if (round > 1 && MP.regenRound !== round) {
        const regen = mpNum(v.paRegen, 4);
        const before = mpNum(v.paCur);
        v.paCur = Math.min(mpNum(v.paMax, 8), before + regen);
        msgTxt += ` +${v.paCur - before} ⚡PA (Regen)`;
      }
      MP.regenRound = round;
      MP.turnUses = {};
      simState.roundNumber = mpNum(msg.round, 1);
      simState.repeatCount = 0;
      simState.isReaction = false;
      simState.reactionCount = 1;
      saveSimState();
      if ((playerSheet.effects || []).some(e => e.id === 'confuso')) msgTxt += ' • Confuso: role o 1d4!';
      savePlayerSheet();
      showToast(msgTxt, 'success');
      simAfterChange();
      return;
    }
    case 'turnEnd': {
      MP.turnUses = {};
      const t = tickSheetEffects(playerSheet);
      savePlayerSheet();
      const txt = tickSummaryText(t);
      if (txt) { showToast(`⏳ ${txt}`, 'info'); MP.T.send({ t: 'announce', text: `⏳ ${txt}` }); }
      simAfterChange();
      return;
    }
    case 'rollInitReq': {
      const r = rollInitiativeFor(playerSheet);
      MP.T.send({ t: 'init', total: r.total, text: r.text });
      showToast(`🏁 Sua Iniciativa: ${r.total}`, 'info');
      return;
    }
    case 'giveCoins': {
      const p = parseCoins(playerSheet.inventoryData.coins);
      setSheetCoins(p.value + mpNum(msg.amount));
      savePlayerSheet();
      showToast(`💰 Você recebeu ${mpNum(msg.amount)} moedas.`, 'success');
      simAfterChange();
      return;
    }
    case 'giveItem':
      if (msg.item && typeof msg.item === 'object') {
        const it = { name: mpStr(msg.item.name, 80), weight: mpNum(msg.item.weight), durability: mpStr(msg.item.durability, 20), desc: mpStr(msg.item.desc, 400), kind: mpStr(msg.item.kind, 20), price: mpStr(msg.item.price, 20), use: msg.item.use && typeof msg.item.use === 'object' ? { hp: mpStr(msg.item.use.hp, 20), mp: mpStr(msg.item.use.mp, 20), pa: mpStr(msg.item.use.pa, 20), addEffect: mpStr(msg.item.use.addEffect, 40), addRounds: mpStr(msg.item.use.addRounds, 6), removeEffects: mpStr(msg.item.use.removeEffects, 120), consume: msg.item.use.consume !== false } : {} };
        giveItemToSheet(playerSheet, it, Math.max(1, mpNum(msg.qty, 1)));
        savePlayerSheet();
        showToast(`🎁 Você recebeu ${it.name}!`, 'success');
        simAfterChange();
      }
      return;
    case 'validateReq': {
      const issues = validateSheet(playerSheet).map(i => ({ sev: i.sev, area: i.area, msg: i.msg }));
      MP.T.send({ t: 'validateRes', issues });
      showToast('🩺 O Mestre conferiu sua ficha no validador.', 'info');
      return;
    }
    case 'removed':
      showToast('O Mestre tirou seu personagem da cena (você continua na sala).', 'info');
      return;
    default:
  }
}

// ------------------------------------------------------------------ ações na sala
// Quem pode agir agora (o Mestre confere de novo do lado dele)
function mpCanActLocal() {
  if (!mpIsOnline()) return 'Sem conexão com a sala.';
  const r = MP.room;
  if (MP.role === 'host') {
    if (MP.atk) return 'Espere: há uma defesa em andamento.';
    if (!mpHostComb(MP.actingCid)) return 'Escolha um NPC em "Agindo como".';
    return '';
  }
  if (!r) return 'Aguardando a sala...';
  if (r.lock) return `Espere: ${r.lock.targetName} está escolhendo a defesa.`;
  if (r.started && r.turnCid !== MP.myCid && !(r.freeCids || []).includes(MP.myCid)) return 'Não é o seu turno.';
  return '';
}

// Agindo fora do turno com a ação liberada pelo Mestre (reação: +1 PA)
function mpIsOffTurn() {
  const r = MP.room;
  if (MP.role !== 'player' || !r || !r.started) return false;
  return r.turnCid !== MP.myCid && (r.freeCids || []).includes(MP.myCid);
}

// Anti-spam no próprio aparelho (o Mestre também limita)
function mpThrottle() {
  const now = Date.now();
  if (now - MP.lastAct < MP_ACT_GAP_MS) { showToast('⏳ Calma! Espere um instante entre as ações.', 'warning'); return false; }
  MP.lastAct = now;
  return true;
}

function mpUseKey(uid) { return `${MP.role === 'host' ? MP.actingCid : MP.myCid}:${uid}`; }

// Custo real da ação agora: perfil + repetição no turno (+ reação fora do turno)
function mpActionCost(uid) {
  const src = findSimSource(uid);
  if (!src) return null;
  const saved = { action: JSON.parse(JSON.stringify(getSimAction())), basePA: simState.basePA, baseMP: simState.baseMP, rank: simState.skillRank, el: simState.damageElement, rep: simState.repeatCount, isR: simState.isReaction, rc: simState.reactionCount };
  const restoreFn = () => { simState.action = saved.action; Object.assign(simState, { basePA: saved.basePA, baseMP: saved.baseMP, skillRank: saved.rank, damageElement: saved.el, repeatCount: saved.rep, isReaction: saved.isR, reactionCount: saved.rc }); };
  // Monta a ação na memória (sem gravar): executeSimAction grava quando a ação for usada de verdade
  const all = new Set(getSimSources().map(x => x.uid));
  const a = getSimAction();
  a.main = uid;
  a.links = getRollProfile(src).links.filter(u => u !== uid && all.has(u));
  const act = computeSimAction();
  if (!act) { restoreFn(); return null; }
  simState.basePA = act.pa;
  simState.baseMP = act.mpc;
  simState.skillRank = act.rank;
  simState.damageElement = act.dmgComps[0]?.element || SIM_PHYSICAL;
  simState.repeatCount = MP.turnUses[mpUseKey(uid)] || 0;
  simState.isReaction = false;
  simState.reactionCount = 1;
  const costs = computeDynamicCosts();
  if (mpIsOffTurn()) { costs.finalPA += 1; costs.notes.push('+1 PA (reação fora do turno)'); }
  return { act, costs, restore: restoreFn };
}

function mpCostText(costs) {
  return [costs.finalPA ? `−${costs.finalPA} ⚡PA` : '', costs.finalMP ? `−${costs.finalMP} 💧MP` : '', costs.finalATP ? `−${costs.finalATP} ATP` : ''].filter(Boolean).join(' ');
}

// Por que não dá para pagar (ou '' se dá)
function mpCannotPay(costs, sheet = playerSheet) {
  const v = sheet.vitals;
  if (mpNum(v.paCur) < costs.finalPA) return `⚡ PA insuficiente: precisa de ${costs.finalPA}, você tem ${mpNum(v.paCur)}.`;
  if (mpNum(v.mpCur) < costs.finalMP) return `💧 MP insuficiente: precisa de ${costs.finalMP}, você tem ${mpNum(v.mpCur)}.`;
  if (costs.finalATP > 0) {
    const atp = (v.extraBars || []).find(b => (b.name || '').toUpperCase() === 'ATP');
    if (!atp || mpNum(atp.cur) < costs.finalATP) return `ATP insuficiente: precisa de ${costs.finalATP}.`;
  }
  if (simState.useHeroPoint && mpNum(v.heroPoints) <= 0) return 'Sem Pontos Heroicos.';
  return '';
}

function mpSpend(costs) {
  const v = playerSheet.vitals;
  v.paCur = Math.max(0, mpNum(v.paCur) - costs.finalPA);
  v.mpCur = Math.max(0, mpNum(v.mpCur) - costs.finalMP);
  let atp = 0;
  if (costs.finalATP > 0) {
    const bar = (v.extraBars || []).find(b => (b.name || '').toUpperCase() === 'ATP');
    if (bar) { bar.cur = Math.max(0, mpNum(bar.cur) - costs.finalATP); atp = costs.finalATP; }
  }
  let hero = 0;
  if (simState.useHeroPoint && mpNum(v.heroPoints) > 0) { v.heroPoints = mpNum(v.heroPoints) - 1; hero = 1; }
  MP.lastSpend = { pa: costs.finalPA, mp: costs.finalMP, atp, hero, at: Date.now(), cid: MP.role === 'host' ? MP.actingCid : MP.myCid };
}

// O Mestre recusou (turno/defesa): devolve o que foi gasto
function mpRefundLastSpend() {
  const s = MP.lastSpend;
  if (!s || Date.now() - s.at > 8000) return;
  const v = playerSheet.vitals;
  v.paCur = Math.min(mpNum(v.paMax, 20), mpNum(v.paCur) + s.pa);
  v.mpCur = Math.min(mpNum(v.mpMax, 999), mpNum(v.mpCur) + s.mp);
  if (s.atp) { const bar = (v.extraBars || []).find(b => (b.name || '').toUpperCase() === 'ATP'); if (bar) bar.cur = mpNum(bar.cur) + s.atp; }
  if (s.hero) v.heroPoints = mpNum(v.heroPoints) + 1;
  MP.lastSpend = null;
  savePlayerSheet();
  showToast('↩️ Custo devolvido.', 'info');
  simAfterChange();
}

// Usar uma arma / técnica / magia / habilidade na sala
function mpUseAction(uid) {
  const why = mpCanActLocal();
  if (why) { showToast(`🔒 ${why}`, 'warning'); return; }
  const info = mpActionCost(uid);
  if (!info) { showToast('Ação não encontrada.', 'warning'); return; }
  const { act, costs } = info;
  const myCid = MP.role === 'host' ? MP.actingCid : MP.myCid;
  if (act.mode === 'ataque') {
    if (!MP.target) { info.restore(); showToast('🎯 Escolha o alvo: clique num token da iniciativa.', 'warning'); return; }
    if (MP.target === myCid) { info.restore(); showToast('🎯 Você não pode atacar a si mesmo.', 'warning'); return; }
  }
  const cant = mpCannotPay(costs);
  if (cant) { info.restore(); showToast(`🚫 ${cant}`, 'error'); return; }
  if (!mpThrottle()) { info.restore(); return; }
  mpSpend(costs);
  MP.turnUses[mpUseKey(uid)] = (MP.turnUses[mpUseKey(uid)] || 0) + 1;
  savePlayerSheet();
  MP.sending = true;
  MP.sendExtra = { costText: mpCostText(costs), noTarget: !['ataque', 'cura', 'escudo'].includes(act.mode) };
  try { executeSimAction(); } finally { MP.sending = false; MP.sendExtra = null; simState.repeatCount = 0; }
}

// Deslocar / Falar: sempre 1 PA
function mpBasicAct(kind) {
  const why = mpCanActLocal();
  if (why) { showToast(`🔒 ${why}`, 'warning'); return; }
  const v = playerSheet.vitals;
  const cost = 1 + (mpIsOffTurn() ? 1 : 0);
  if (mpNum(v.paCur) < cost) { showToast(`🚫 ⚡ PA insuficiente: precisa de ${cost}, você tem ${mpNum(v.paCur)}.`, 'error'); return; }
  if (!mpThrottle()) return;
  const input = document.getElementById('mp-basic-text');
  const text = mpStr(input ? input.value.trim() : '', 160);
  if (input) input.value = '';
  v.paCur = mpNum(v.paCur) - cost;
  MP.lastSpend = { pa: cost, mp: 0, atp: 0, hero: 0, at: Date.now() };
  savePlayerSheet();
  if (MP.role === 'player') MP.T.send({ t: 'act', kind, text });
  else {
    const c = mpHostComb(MP.actingCid);
    mpHostLog({ kind: 'info', who: c.name, cid: c.cid, text: kind === 'move' ? `🏃 ${c.name} se deslocou (−1 ⚡PA)${text ? `: ${text}` : ''}` : `💬 ${c.name} fala (−1 ⚡PA)${text ? `: "${text}"` : ''}` });
    mpHostBroadcastRoom();
  }
  simAfterChange();
}

// Teste de atributo/competência: livre (fora de combate ou no seu turno) ou pedido pelo Mestre (a qualquer hora)
function mpRollTest(attr, compIdx = -1, reqId = '') {
  if (!reqId) {
    const why = mpCanActLocal();
    if (why) { showToast(`🔒 ${why}`, 'warning'); return; }
  } else if (!mpIsOnline()) { showToast('Sem conexão com a sala.', 'warning'); return; }
  if (!mpThrottle()) return;
  const s = playerSheet;
  const comp = compIdx >= 0 ? s.competencies[compIdx] : null;
  simState.rollType = comp ? 'competency' : 'attribute';
  simState.attrKey = comp ? comp.attr : attr;
  simState.compIndex = comp ? compIdx : -1;
  simState.masteryIndex = -1;
  saveSimState();
  MP.sending = true;
  MP.sendExtra = { testReq: reqId, noTarget: true };
  try { execute3d6Simulation(comp ? `Teste: ${comp.name}` : `Teste de ${simState.attrKey}`); } finally { MP.sending = false; MP.sendExtra = null; }
  if (reqId) { MP.testReqs = MP.testReqs.filter(q => q.id !== reqId); renderMultiplayerViewIfOpen(); }
}

// Teste pedido pelo Mestre: usa a competência escolhida pelo jogador (ou só o atributo)
function mpAnswerTest(reqId) {
  const q = MP.testReqs.find(x => x.id === reqId);
  if (!q) return;
  const sel = document.getElementById(`mp-tq-${reqId}`);
  const idx = sel ? Number(sel.value) : -1;
  mpRollTest(q.attr, Number.isFinite(idx) ? idx : -1, reqId);
}

// Dados livres (ex.: 1d20, 2d6+1): ninguém precisa de turno para isso
function mpRollFree() {
  if (!mpIsOnline()) { showToast('Sem conexão com a sala.', 'warning'); return; }
  const formula = String(MP.freeDice || '').replace(/\s+/g, '').toLowerCase().slice(0, 30);
  if (!/^(\d{0,2}d\d{1,3}([+-]\d{1,3})?)([+-]\d{0,2}d\d{1,3}([+-]\d{1,3})?)*$/.test(formula)) { showToast('Fórmula inválida. Ex.: 1d20, 2d6+1, 1d8+1d4', 'warning'); return; }
  const count = (formula.match(/(\d*)d/g) || []).reduce((t, m) => t + (parseInt(m, 10) || 1), 0);
  if (count > 20) { showToast('No máximo 20 dados por rolagem.', 'warning'); return; }
  if (!mpThrottle()) return;
  const r = rollDiceFormula(formula);
  const payload = { formula, total: r.total, faces: r.faces };
  if (MP.role === 'player') MP.T.send({ t: 'freeRoll', ...payload });
  else {
    const c = mpHostComb(MP.actingCid);
    mpHostLogFreeRoll(c ? c.name : 'Mestre', c ? c.cid : '', payload);
  }
}

// Defesa escolhida na janela (jogador atacado, ou o Mestre por um NPC)
function mpChooseDefense(mode) {
  const d = MP.defense;
  if (!d) return;
  if (MP.role === 'host') { mpHostResolveDefense(d.id, mode, false); return; }
  if (!mpIsOnline()) return;
  MP.T.send({ t: 'defend', id: d.id, mode });
  MP.defense = null;
  renderMultiplayerViewIfOpen();
}

// ------------------------------------------------------------------ ganchos do app
// Só as rolagens disparadas pelos botões da sala vão para a mesa (custos e turno já conferidos)
function mpOnLocalRoll(entry) {
  if (!mpIsOnline() || !entry || !MP.sending) return;
  const extra = MP.sendExtra || {};
  const eff = !extra.noTarget && MP.attach.id ? findEffectDef(MP.attach.id) : null;
  const roll = mpSanitizeRoll({
    ...entry, target: extra.noTarget ? '' : MP.target, costText: extra.costText || '', testReq: extra.testReq || '',
    deathSucc: entry.mode === 'cura' ? (entry.deathSucc ?? 1) : null,
    effect: eff ? { id: eff.id, rounds: MP.attach.rounds, name: eff.name, icon: eff.icon } : null
  });
  if (MP.role === 'player') MP.T.send({ t: 'roll', roll });
  else if (MP.role === 'host') mpHostResolveRoll(MP.actingCid || '', roll);
}


function mpAnnounce(text) {
  if (!mpIsOnline()) return;
  if (MP.role === 'player') MP.T.send({ t: 'announce', text: mpStr(text, 300) });
  else if (MP.role === 'host') {
    const c = mpHostComb(MP.actingCid);
    mpHostLog({ kind: 'info', who: c ? c.name : 'Mestre', cid: c ? c.cid : '', text: mpStr(text, 300) });
  }
}

function mpOnInitiative(r) {
  if (!mpIsOnline()) return false;
  if (MP.role === 'player') { MP.T.send({ t: 'init', total: r.total, text: r.text }); return true; }
  if (MP.role === 'host' && MP.actingCid) {
    const c = mpHostComb(MP.actingCid);
    if (c) { c.init = Math.round(r.total * 10) / 10; c.initText = r.text; mpHostLog({ kind: 'roll', who: c.name, cid: c.cid, text: `🏁 Iniciativa: ${c.init}`, detail: r.text }); mpHostBroadcastRoom(); return true; }
  }
  return false;
}

function mpOnSheetSaved() {
  if (MP.role !== 'player' || !mpIsOnline()) return;
  clearTimeout(MP.pubTimer);
  MP.pubTimer = setTimeout(async () => {
    if (!mpIsOnline()) return;
    MP.T.send({ t: 'pub', ...(await mpPlayerPubPayload(false)) });
  }, 250);
  // Ficha completa para o Mestre (menos frequente)
  clearTimeout(MP.fullTimer);
  MP.fullTimer = setTimeout(async () => {
    if (!mpIsOnline()) return;
    const full = await mpFullSheetPayload();
    if (full) MP.T.send({ t: 'full', sheet: full });
  }, 2000);
}

function mpLeave() {
  const doLeave = () => {
    mpReleaseOverride();
    try { if (MP.T) MP.T.close(); } catch (e) { bwDiagLog('multiplayer', 'Falha ao fechar a conexão ao sair da sala', e, 'info'); }
    if (MP.role === 'host') mpHostSave();
    clearTimeout(MP.atkTimer);
    Object.assign(MP, { role: null, status: 'off', T: null, room: null, log: [], atk: null, defense: null, testReqs: [], fulls: {}, target: '', actingCid: '', myCid: '', error: '' });
    renderMultiplayerViewIfOpen();
  };
  if (MP.role === 'host' && MP.status === 'online') {
    showConfirmModal({ title: '🚪 Fechar a sala', message: 'Fechar a sala desconecta todos os jogadores. A cena (NPCs, iniciativa, registro) fica salva para reabrir depois.', confirmText: 'Fechar sala', onConfirm: doLeave });
  } else doLeave();
}

function mpSendChat(input) {
  const text = String(input.value || '').trim();
  if (!text) return;
  if (MP.role === 'player') {
    // Anti-spam: até 4 mensagens a cada 8 segundos
    const now = Date.now();
    MP.chatTimes = MP.chatTimes.filter(t => now - t < 8000);
    if (MP.chatTimes.length >= 4) { showToast('⏳ Muitas mensagens seguidas: espere um pouco.', 'warning'); return; }
    MP.chatTimes.push(now);
  }
  input.value = '';
  MP.chatDraft = '';
  if (MP.role === 'player' && mpIsOnline()) MP.T.send({ t: 'chat', text: mpStr(text, 300) });
  else if (MP.role === 'host') mpHostLog({ kind: 'chat', who: 'Mestre', cid: '', text: mpStr(text, 300) });
}

function mpSelectTarget(cid) {
  MP.target = MP.target === cid ? '' : cid;
  renderMultiplayerView();
}

function mpPlayerEndTurn() {
  if (mpIsOnline() && MP.role === 'player') MP.T.send({ t: 'endTurn' });
}

// Antes de qualquer outra tela/modal, o Mestre volta para a própria ficha
['renderCharacterSheetView', 'renderDiceSimulatorView', 'renderTrainingView', 'renderTimelineView', 'renderMenuView', 'renderMainContent',
  'renderTableModeView', 'openWizardModal', 'openGeneratorModal', 'openLevelUpModal', 'openSheetsManagerModal', 'openShopModal',
  'openSheetValidator', 'switchSheetSlot', 'createNewSheetSlot', 'importPlayerSheetJSON', 'downloadFullBackup', 'importFullBackup',
  'printCharacterSheetPretty', 'exportPlayerSheetJSON', 'printCharacterSheet'].forEach(fn => {
  const orig = window[fn];
  if (typeof orig !== 'function') return;
  window[fn] = function (...args) { mpReleaseOverride(); return orig.apply(this, args); };
});

window.addEventListener('beforeunload', () => {
  try { if (MP.role === 'host') { mpReleaseOverride(); MP.room.log = MP.log.slice(0, 80); localStorage.setItem(MP_HOST_ROOM_KEY, JSON.stringify({ code: MP.code, transportKind: MP.transportKind, savedAt: Date.now(), room: MP.room })); } } catch (e) { bwDiagLog('multiplayer', 'Não consegui salvar a sala ao fechar a página', e, 'aviso'); }
  try { if (MP.T) MP.T.close(); } catch (e) { bwDiagLog('multiplayer', 'Falha ao fechar a conexão ao fechar a página', e, 'info'); }
});

// =========================================================================
// TELA
// =========================================================================
function openMultiplayerView() {
  currentView = 'MULTIPLAYER';
  searchQuery = '';
  document.getElementById('sidebar').classList.add('-translate-x-full');
  document.getElementById('sidebar-backdrop').classList.add('hidden');
  renderSidebar();
  renderMultiplayerView();
}

// Mensagens da rede não redesenham a tela enquanto alguém digita/escolhe algo: espera sair do campo
let mpRenderDeferred = false;
function renderMultiplayerViewIfOpen() {
  mpSyncDefenseOverlay();
  if (currentView !== 'MULTIPLAYER') return;
  const el = document.activeElement;
  const area = document.getElementById('content-area');
  if (el && area && area.contains(el) && !el.dataset.mpLive && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !['checkbox', 'range', 'button'].includes(el.type)) {
    if (!mpRenderDeferred) {
      mpRenderDeferred = true;
      el.addEventListener('blur', () => setTimeout(() => { mpRenderDeferred = false; renderMultiplayerViewIfOpen(); }, 150), { once: true });
    }
    return;
  }
  renderMultiplayerView();
}

function mpTokenHTML(cid, name, size = 44) {
  const im = MP.imgs[cid];
  return `<span class="bw-mp-token" style="width:${size}px;height:${size}px">${im && im.data ? `<img src="${esc(im.data)}" alt="">` : `<b>${esc(String(name || '?').trim().charAt(0).toUpperCase() || '?')}</b>`}</span>`;
}

function mpEffectsMiniHTML(effects) {
  return (effects || []).map(e => `<span class="bw-mp-fx" title="${esc(e.name)}${e.rounds ? ` (${e.rounds} rod.)` : ''}">${renderIconHTML(e.icon || '✨', '✨', 14)}${e.rounds ? `<sub>${esc(e.rounds)}</sub>` : ''}</span>`).join('');
}

function renderMultiplayerView() {
  setHeaderIcon('🌐');
  document.getElementById('current-section-title').textContent = 'Modo Multiplayer';
  document.getElementById('current-section-subtitle').textContent = MP.role ? `Sala ${MP.code} • ${MP.role === 'host' ? 'Mestre' : 'Jogador'}` : 'O Mestre cria a sala, os jogadores entram com o código e escolhem a ficha';
  document.getElementById('subcategory-tabs').classList.add('hidden');
  document.getElementById('header-actions-bar').classList.add('hidden');
  const area = document.getElementById('content-area');
  if (!MP.role) { mpReleaseOverride(); area.innerHTML = renderMpLobbyHTML(); return; }
  if (MP.role === 'host') mpAcquireOverride();
  const log = document.getElementById('mp-log-list');
  const keepScroll = log ? log.scrollTop : 0;
  area.innerHTML = MP.role === 'host' ? renderMpHostHTML() : renderMpPlayerHTML();
  const log2 = document.getElementById('mp-log-list');
  if (log2) log2.scrollTop = keepScroll < 40 ? 0 : keepScroll;
  mpSyncDefenseOverlay();
  mpEnsureTicker();
}

// Um relógio só para os dados girando e os cronômetros (não redesenha a tela)
function mpEnsureTicker() {
  if (MP.ticker) return;
  MP.ticker = setInterval(mpTick, 70);
}

function mpTick() {
  if (!MP.role || (currentView !== 'MULTIPLAYER' && !MP.defense)) { clearInterval(MP.ticker); MP.ticker = null; return; }
  const now = Date.now();
  document.querySelectorAll('#content-area .bw-die.is-rolling[data-end]').forEach(el => {
    const sides = Number(el.dataset.sides) || 6;
    const b = el.querySelector('b');
    if (now < Number(el.dataset.end)) { if (b) b.textContent = Math.floor(Math.random() * sides) + 1; return; }
    const v = Number(el.dataset.final);
    if (b) b.textContent = v;
    el.classList.remove('is-rolling');
    el.classList.add('is-final');
    if (v === sides) el.classList.add('is-max');
    if (v === 1) el.classList.add('is-min');
  });
  document.querySelectorAll('#content-area [data-reveal-at]').forEach(el => {
    if (now >= Number(el.dataset.revealAt)) { el.classList.remove('bw-mp-veiled'); el.removeAttribute('data-reveal-at'); }
  });
  document.querySelectorAll('[data-mp-countdown]').forEach(el => {
    const left = Math.max(0, Math.ceil((Number(el.dataset.mpCountdown) - now) / 1000));
    el.textContent = `${left}s`;
    el.classList.toggle('is-low', left <= 10);
  });
}

function renderMpStatusHTML() {
  const st = { online: ['🟢', 'Conectado'], connecting: ['🟡', 'Conectando...'], lost: ['🔴', 'Conexão perdida'], error: ['🔴', 'Erro'], off: ['⚪', 'Desligado'] }[MP.status] || ['⚪', ''];
  const r = MP.room;
  return `
    <div class="bw-mp-bar mmo-window-gold">
      <div class="flex items-center gap-2 min-w-0">
        <span class="bw-mp-status">${st[0]} ${st[1]}</span>
        <b class="truncate">${esc(r?.name || 'Sala')}</b>
        <span class="bw-mp-code" title="Passe este código para os jogadores">Código: <b>${esc(MP.code)}</b>
          <button type="button" onclick="navigator.clipboard && navigator.clipboard.writeText('${escJs(MP.code)}').then(() => showToast('📋 Código copiado!', 'success'))">📋</button></span>
        <span class="text-[10px] font-mono text-slate-400">${MP.transportKind === 'local' ? '💻 mesma máquina' : '🌐 online'}</span>
      </div>
      <div class="flex items-center gap-2">
        ${r?.started ? `<span class="bw-mp-round">🔄 Rodada ${esc(r.round)}</span>` : '<span class="text-[11px] text-slate-400 font-mono">fora de combate</span>'}
        ${MP.status === 'lost' || MP.status === 'error' ? `<button type="button" onclick="${MP.role === 'host' ? 'mpHostCreate(true)' : 'mpPlayerJoin(true)'}" class="mmo-btn-gold px-2.5 py-1 rounded text-xs font-bold">🔁 Reconectar</button>` : ''}
        <button type="button" onclick="mpLeave()" class="px-2.5 py-1 rounded bg-red-950 border border-red-700 text-red-200 text-xs font-bold">🚪 ${MP.role === 'host' ? 'Fechar sala' : 'Sair'}</button>
      </div>
      ${MP.error ? `<p class="w-full text-[11px] text-rose-300">⚠️ ${esc(MP.error)}</p>` : ''}
    </div>`;
}

function renderMpLobbyHTML() {
  const savedHost = mpLoadHostRoom();
  const savedClient = mpLoadClient();
  const L = MP.lobby;
  const transportSel = () => `
    <select onchange="MP.lobby.transport = this.value" class="sheet-input text-xs w-full">
      <option value="online" ${L.transport === 'online' ? 'selected' : ''}>🌐 Online (internet, cada um no seu aparelho)</option>
      <option value="local" ${L.transport === 'local' ? 'selected' : ''}>💻 Mesma máquina (abas deste navegador)</option>
    </select>`;
  return `
    <div class="bw-mp-lobby">
      <section class="mmo-window-gold overflow-hidden">
        <div class="px-4 py-2.5 mmo-titlebar-gold"><span class="font-display font-bold text-sm text-amber-300 uppercase">🎩 Criar sala (Mestre)</span></div>
        <div class="p-4 space-y-2.5 text-xs">
          ${isGMMode ? '' : '<p class="text-amber-200">🔒 Desbloqueie o Modo Mestre para criar uma sala. <button type="button" onclick="handleGMButtonClick()" class="underline">Desbloquear</button></p>'}
          <label class="block">Nome da sessão<input type="text" value="${esc(L.hostName)}" oninput="MP.lobby.hostName = this.value" class="sheet-input w-full mt-0.5" /></label>
          <label class="block">Conexão${transportSel()}</label>
          <div class="flex flex-wrap gap-2">
            <button type="button" ${isGMMode ? '' : 'disabled'} onclick="mpHostCreate(false)" class="mmo-btn-gold px-3 py-2 rounded font-bold">🏰 Criar sala nova</button>
            ${savedHost ? `<button type="button" ${isGMMode ? '' : 'disabled'} onclick="mpHostCreate(true)" class="mmo-btn px-3 py-2 rounded text-emerald-200" title="Reabre com o mesmo código, NPCs, iniciativa e registro">♻️ Reabrir "${esc(savedHost.room?.name || 'sala')}" (${esc(savedHost.code)})</button>` : ''}
          </div>
          <p class="text-[10px] text-slate-400">Você vira o "servidor": a sala só existe enquanto esta aba estiver aberta. As fichas dos NPCs vêm das suas fichas salvas (ou de um NPC rápido).</p>
        </div>
      </section>
      <section class="mmo-window-emerald overflow-hidden">
        <div class="px-4 py-2.5 mmo-titlebar-emerald"><span class="font-display font-bold text-sm text-emerald-300 uppercase">🧝 Entrar numa sala (Jogador)</span></div>
        <div class="p-4 space-y-2.5 text-xs">
          <label class="block">Código da sala<input type="text" value="${esc(L.code)}" oninput="MP.lobby.code = this.value.toUpperCase()" maxlength="8" placeholder="Ex: K7P2Q" class="sheet-input w-full mt-0.5 font-mono text-lg tracking-widest uppercase" /></label>
          <label class="block">Seu nome (jogador)<input type="text" value="${esc(L.playerName || playerSheet.info.player || '')}" oninput="MP.lobby.playerName = this.value" class="sheet-input w-full mt-0.5" /></label>
          <label class="block">Ficha que vai usar
            <select onchange="MP.lobby.slotId = this.value" class="sheet-input w-full mt-0.5">
              ${sheetsStore.sheets.map(sl => `<option value="${esc(sl.id)}" ${(L.slotId || sheetsStore.activeId) === sl.id ? 'selected' : ''}>${esc(sl.data?.info?.name || 'Sem Nome')} (Nv ${sl.data?.info?.level || 1})</option>`).join('')}
            </select>
          </label>
          <label class="block">Conexão${transportSel()}</label>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="mpPlayerJoin(false)" class="mmo-btn-gold px-3 py-2 rounded font-bold">🚪 Entrar</button>
            ${savedClient ? `<button type="button" onclick="mpPlayerJoin(true)" class="mmo-btn px-3 py-2 rounded text-cyan-200">🔁 Voltar para ${esc(savedClient.code)}</button>` : ''}
          </div>
          <p class="text-[10px] text-slate-400">Os outros jogadores veem do seu personagem só o token, o nome, o PA, os efeitos e (se o Mestre deixar) a barra de HP. O Mestre vê a sua ficha completa.</p>
        </div>
      </section>
      <section class="mmo-window overflow-hidden bw-mp-help">
        <div class="px-4 py-2.5 mmo-titlebar"><span class="font-display font-bold text-xs text-slate-300 uppercase">❓ Como funciona</span></div>
        <ul class="p-4 text-[11px] text-slate-300 space-y-1.5 list-disc pl-8">
          <li><b>Turnos</b>: em combate só age quem está no turno (o Mestre pode liberar uma reação fora do turno, que custa +1 PA).</li>
          <li><b>Custos</b>: ao usar uma ação o PA/MP sai sozinho da ficha; sem PA ou MP o botão trava. <b>Deslocar</b> e <b>Falar</b> custam 1 PA. Repetir a mesma ação no turno custa +1 PA.</li>
          <li><b>PA Regen</b>: entra no começo do seu turno, a partir da 2ª rodada.</li>
          <li><b>Ataque</b>: clique num token para mirar e use a ação. O alvo escolhe a defesa — <b>ESQ</b> (desvia tudo se o ataque for menor; empate acerta) ou <b>DEF</b> (empate bloqueia 50%; maior bloqueia 100%, sem equipamento no máx. 50%). Ninguém age até ele escolher; em 30 s ele esquiva sozinho.</li>
          <li>O dano usa as <b>afinidades verdadeiras</b> do alvo, inclusive a física (Fraqueza −2 PA, Nulificação +1 PA, Absorção cura) e efeitos como Congelado/Adormecido (+50%).</li>
          <li><b>Testes</b>: o Mestre pode pedir um teste (ex.: FOR para abrir a porta); também há dados livres (1d20, 2d6...).</li>
          <li>Conexão online usa WebRTC: os dados vão direto entre os computadores. Em algumas redes (ex.: 4G ou empresas) a conexão pode falhar.</li>
        </ul>
      </section>
    </div>`;
}

// ---------- barra de turno (todos veem de quem é a vez) ----------
function renderMpTurnBannerHTML(isHost) {
  const r = MP.room;
  if (!r) return '';
  const lock = isHost ? (MP.atk ? { id: MP.atk.id, attackerName: MP.atk.attackerName, targetName: MP.atk.targetName, label: MP.atk.roll.label } : null) : r.lock;
  let lockHTML = '';
  if (lock) {
    const end = MP.lockEnds[lock.id] || Date.now() + MP_DEFENSE_MS;
    lockHTML = `
      <div class="bw-mp-lockbar">
        <span>⏳ <b>${esc(lock.targetName)}</b> está escolhendo a defesa contra <b>${esc(lock.attackerName)}</b> (${esc(lock.label)}). Ninguém age até decidir.</span>
        <em class="bw-mp-timer" data-mp-countdown="${end}">${Math.max(0, Math.ceil((end - Date.now()) / 1000))}s</em>
        ${isHost ? `<button type="button" onclick="mpHostResolveDefense(MP.atk && MP.atk.id, 'cancel')" class="bw-mp-tool">✋ Anular golpe</button>` : ''}
      </div>`;
  }
  if (!r.started) return `${lockHTML}<div class="bw-mp-turnbar is-free"><span class="text-2xl">🕊️</span><div><b>Fora de combate</b><span>Ações livres (sem turno). Quando o Mestre iniciar o combate, cada um age na sua vez.</span></div></div>`;
  const turnCid = isHost ? r.order[r.turnIdx] : r.turnCid;
  const name = isHost ? (r.comb[turnCid]?.name || '—') : ((r.combatants || []).find(c => c.cid === turnCid)?.name || '—');
  const isNpc = isHost ? r.comb[turnCid]?.kind === 'npc' : (r.combatants || []).find(c => c.cid === turnCid)?.kind === 'npc';
  const mine = !isHost && turnCid === MP.myCid;
  const free = !isHost && (r.freeCids || []).includes(MP.myCid);
  const sub = mine ? 'Use suas ações (o custo sai sozinho) e clique em Encerrar turno.'
    : isHost ? (isNpc ? 'Vez de um NPC: você controla as ações dele.' : 'Aguardando o jogador agir e encerrar o turno.')
    : free ? '⚡ O Mestre liberou 1 ação fora do turno para você (reação: +1 PA).'
    : '🔒 Aguarde a sua vez: suas ações estão bloqueadas.';
  return `
    ${lockHTML}
    <div class="bw-mp-turnbar ${mine ? 'is-mine' : ''} ${free ? 'is-free-act' : ''}">
      ${mpTokenHTML(turnCid, name, 46)}
      <div class="min-w-0 flex-1">
        <small>Rodada ${esc(r.round)} • turno atual</small>
        <b>${mine ? '🎯 É o SEU turno!' : `▶ Turno de ${esc(name)}`}</b>
        <span>${esc(sub)}</span>
      </div>
      ${mine ? '<button type="button" onclick="mpPlayerEndTurn()" class="mmo-btn-gold px-3 py-2 rounded font-bold text-xs">⏭️ Encerrar turno</button>' : ''}
      ${isHost ? '<button type="button" onclick="mpHostNextTurn()" class="mmo-btn-gold px-3 py-2 rounded font-bold text-xs">⏭️ Próximo turno</button>' : ''}
    </div>`;
}

// ---------- janela de defesa (trava a mesa até escolher) ----------
// Fica numa camada própria: aparece em qualquer tela do app, mesmo com alguém digitando
function mpSyncDefenseOverlay() {
  let m = document.getElementById('bw-mp-def-modal');
  if (!MP.defense) { if (m) m.remove(); return; }
  if (m && m.dataset.defId === MP.defense.id) return;
  if (!m) {
    m = document.createElement('div');
    m.id = 'bw-mp-def-modal';
    m.setAttribute('data-runtime-ui', '1');
    m.className = 'no-print';
    document.body.appendChild(m);
  }
  m.dataset.defId = MP.defense.id;
  m.innerHTML = renderMpDefenseHTML();
  mpEnsureTicker();
}

function renderMpDefenseHTML() {
  const d = MP.defense;
  if (!d) return '';
  const T = d.total;
  const known = T !== null && T !== undefined;
  const pred = (mode) => {
    if (!known) return '';
    if (d.crit) return 'crítico: acerta de qualquer jeito';
    if (mode === 'esq') return T >= d.esq ? `${T} ≥ ${d.esq}: acerta` : `${T} < ${d.esq}: desvia 100%`;
    if (mode === 'gear' || mode === 'nogear') {
      const b = mpDefendBlock(d.def, T, mode === 'gear');
      return b >= 1 ? 'bloqueia 100%' : b > 0 ? 'bloqueia 50%' : `${T} > ${d.def}: não bloqueia`;
    }
    return 'recebe o golpe inteiro';
  };
  const btn = (mode, cls, title, sub) => `
    <button type="button" onclick="mpChooseDefense('${mode}')" class="${cls}">
      <b>${title}</b><small>${sub}</small>${pred(mode) ? `<em>→ ${esc(pred(mode))}</em>` : ''}
    </button>`;
  return `
    <div class="bw-mp-def-overlay">
      <div class="bw-mp-def">
        <header>
          ${mpTokenHTML(d.attackerCid, d.attackerName, 56)}
          <div class="min-w-0 flex-1">
            <small>${d.isNpc ? `🎩 Defesa do NPC ${esc(d.targetName)}` : '⚠️ Você está sendo atacado!'}</small>
            <b>⚔️ ${esc(d.attackerName)} → ${esc(d.targetName)}</b>
            <span>${esc(d.label)} — ${known ? `ataque <b class="bw-mp-def-total">${esc(T)}</b>${d.crit ? ' <b class="text-amber-300">CRÍTICO</b>' : ''}` : 'total escondido pelo Mestre'}</span>
          </div>
          <em class="bw-mp-timer" data-mp-countdown="${d.endsAt}">${Math.max(0, Math.ceil((d.endsAt - Date.now()) / 1000))}s</em>
        </header>
        <p>Escolha a defesa: <b>ESQ</b> e <b>DEF</b> funcionam como a "CA". Sem escolha no tempo: <b>esquiva automática</b>.</p>
        <div class="bw-mp-def-btns">
          ${btn('esq', 'is-esq', `💨 Esquivar • ESQ ${esc(d.esq)}`, 'Desvia 100% se o ataque for MENOR que a ESQ (empate acerta).')}
          ${btn('gear', 'is-def', `🛡️ Defender com equipamento • DEF ${esc(d.def)}`, 'Empate bloqueia 50%; DEF maior bloqueia 100% (o dano vai para a durabilidade).')}
          ${btn('nogear', 'is-def2', `✋ Defender sem equipamento • DEF ${esc(d.def)}`, 'Bloqueia no máximo 50%.')}
          ${btn('take', 'is-take', '💥 Não reagir', 'Recebe o golpe sem defesa.')}
          ${d.isNpc ? `<button type="button" onclick="mpChooseDefense('cancel')" class="is-cancel"><b>🚫 Anular o golpe</b><small>Decisão do Mestre: nada acontece.</small></button>` : ''}
        </div>
      </div>
    </div>`;
}

// ---------- iniciativa ----------
function mpMiniBar(cls, icon, cur, max, showNums = true) {
  const pct = Math.max(0, Math.min(100, Math.round(mpNum(cur) / Math.max(1, mpNum(max, 1)) * 100)));
  return `<span class="bw-mp-minibar ${cls}"><i style="width:${pct}%"></i><em>${icon}${showNums ? ` ${esc(cur ?? 0)}/${esc(max ?? 0)}` : ''}</em></span>`;
}

function renderMpInitiativeHTML(isHost) {
  const r = MP.room;
  if (!r) return '<p class="text-[11px] text-slate-400 p-3">Aguardando a sala...</p>';
  const list = isHost
    ? r.order.map(cid => ({ c: r.comb[cid], pub: null })).filter(x => x.c)
    : (r.combatants || []).map(pub => ({ c: null, pub }));
  const turnCid = isHost ? (r.started ? r.order[r.turnIdx] : '') : r.turnCid;
  const free = r.freeCids || [];
  return `
    <div class="bw-mp-init">
      ${list.length ? list.map(({ c, pub }) => {
        const cid = c ? c.cid : pub.cid;
        const st = c ? mpHostStats(c) : null;
        const kind = c ? c.kind : pub.kind;
        const name = c ? (c.kind === 'npc' ? c.name : (st?.name || c.name)) : pub.name;
        const isTurn = cid === turnCid;
        const isMine = !isHost && cid === MP.myCid;
        const isTarget = cid === MP.target;
        const down = c ? mpNum(st.hp.cur) <= 0 : pub.down;
        const offline = c ? (c.kind === 'player' && !c.online) : !pub.online;
        // Barras: Mestre vê tudo; o jogador vê o próprio HP/MP com números; dos outros só PA (e HP se o Mestre deixar)
        let bars = '';
        if (isHost) {
          bars = mpMiniBar('is-pa', '⚡', st.pa.cur, st.pa.max) + mpMiniBar('is-hp', '❤️', st.hp.cur, st.hp.max) + mpMiniBar('is-mp', '💧', st.mp?.cur ?? 0, st.mp?.max ?? 0);
        } else if (isMine) {
          const v = playerSheet.vitals;
          bars = mpMiniBar('is-pa', '⚡', v.paCur, v.paMax) + mpMiniBar('is-hp', '❤️', v.hpCur, v.hpMax) + mpMiniBar('is-mp', '💧', v.mpCur, v.mpMax);
        } else {
          bars = mpMiniBar('is-pa', '⚡', pub.pa?.cur, pub.pa?.max) + (pub.hpPct !== null && pub.hpPct !== undefined ? mpMiniBar('is-hp', '❤️', pub.hpPct, 100, false) : '');
        }
        const effects = c ? st.effects : pub.effects;
        return `
          <div class="bw-mp-comb ${isTurn ? 'is-turn' : ''} ${isMine ? 'is-mine' : ''} ${isTarget ? 'is-target' : ''} ${down ? 'is-down' : ''} ${c?.hidden ? 'is-hidden' : ''} ${kind === 'npc' ? 'is-npc' : 'is-pc'}">
            <button type="button" class="bw-mp-comb-main" onclick="mpSelectTarget('${escJs(cid)}')" title="Clique para mirar (alvo)">
              ${mpTokenHTML(cid, name)}
              <span class="min-w-0 flex-1">
                <b>${isTurn ? '▶ ' : ''}${esc(name)}${isMine ? ' (você)' : ''}${c?.hidden ? ' 🙈' : ''}${offline ? ' 📴' : ''}${free.includes(cid) ? ' ⚡' : ''}${isTarget ? ' 🎯' : ''}</b>
                ${bars}
                <span class="bw-mp-fxs">${mpEffectsMiniHTML(effects)}</span>
              </span>
              <span class="bw-mp-init-val" title="Iniciativa">${(c ? c.init : pub.init) ?? '—'}</span>
            </button>
            ${isHost ? `
              <div class="bw-mp-gm-row">
                <input type="number" value="${c.init ?? ''}" onchange="mpHostSetInit('${escJs(cid)}', this.value)" title="Iniciativa" class="sheet-input bw-no-step w-11 text-center text-[10px]" />
                <button type="button" onclick="mpHostMove('${escJs(cid)}', -1)" title="Subir na ordem">▲</button>
                <button type="button" onclick="mpHostMove('${escJs(cid)}', 1)" title="Descer na ordem">▼</button>
                ${c.kind === 'npc'
                  ? `<button type="button" onclick="mpSetActing('${MP.actingCid === cid ? '' : escJs(cid)}')" class="${MP.actingCid === cid ? 'is-on' : ''}" title="Controlar este NPC (usar as ações dele)">🎮</button>`
                  : `<button type="button" onclick="mpHostViewSheet('${escJs(cid)}')" title="Ver a ficha completa">📜</button>
                     <button type="button" onclick="mpHostRequestValidation('${escJs(cid)}')" title="Pedir a validação da ficha">🩺</button>
                     ${r.started && cid !== turnCid ? `<button type="button" onclick="mpHostToggleFree('${escJs(cid)}')" class="${free.includes(cid) ? 'is-on' : ''}" title="Liberar 1 ação fora do turno (reação, +1 PA)">⚡</button>` : ''}`}
                <button type="button" onclick="mpHostToggleHidden('${escJs(cid)}')" title="${c.hidden ? 'Revelar aos jogadores' : 'Esconder dos jogadores'}">${c.hidden ? '🙈' : '👁️'}</button>
                <button type="button" onclick="mpHostRemove('${escJs(cid)}')" title="Tirar da cena" class="text-rose-300">✕</button>
              </div>
              <div class="bw-mp-adj" title="Ajuste direto do Mestre (o valor do campo no topo da lista)">
                <button type="button" class="is-hp" onclick="mpHostAdjustVital('${escJs(cid)}', 'hp', -MP.gmAdj)">❤️ −</button><button type="button" class="is-hp" onclick="mpHostAdjustVital('${escJs(cid)}', 'hp', MP.gmAdj)">❤️ +</button>
                <button type="button" class="is-mp" onclick="mpHostAdjustVital('${escJs(cid)}', 'mp', -MP.gmAdj)">💧 −</button><button type="button" class="is-mp" onclick="mpHostAdjustVital('${escJs(cid)}', 'mp', MP.gmAdj)">💧 +</button>
                <button type="button" class="is-pa" onclick="mpHostAdjustVital('${escJs(cid)}', 'pa', -MP.gmAdj)">⚡ −</button><button type="button" class="is-pa" onclick="mpHostAdjustVital('${escJs(cid)}', 'pa', MP.gmAdj)">⚡ +</button>
              </div>
              ${c.validation ? `<details class="bw-mp-val"><summary>🩺 Validação (${c.validation.issues.length})</summary>${c.validation.issues.map(i => `<p class="${(VALIDATOR_SEV[i.sev] || {}).cls || ''}">${(VALIDATOR_SEV[i.sev] || {}).icon || '•'} <b>${esc(i.area)}</b>: ${esc(i.msg)}</p>`).join('') || '<p>✅ Tudo certo.</p>'}</details>` : ''}` : ''}
          </div>`;
      }).join('') : '<p class="text-[11px] text-slate-400 italic p-3">Ninguém na cena ainda.</p>'}
    </div>`;
}

// ---------- registro / chat (com avatar e dados girando) ----------
function mpLogDiceHTML(e) {
  const start = MP.animStart[e.id] || 0;
  const now = Date.now();
  const faces = [
    ...(Array.isArray(e.dice) ? e.dice : []).map(v => ({ v: mpNum(v), s: 6, cls: '' })),
    ...(Array.isArray(e.dmgFaces) ? e.dmgFaces : []).map(f => ({ v: mpNum(f?.v), s: mpNum(f?.s, 6), cls: 'is-dmg', neg: !!f?.neg }))
  ];
  if (!faces.length) return { html: '', revealAt: 0 };
  let revealAt = 0;
  const html = faces.map((f, i) => {
    const end = start ? start + 700 + i * 120 : 0;
    revealAt = Math.max(revealAt, end);
    const rolling = end && now < end;
    return `<div class="bw-die ${f.cls} ${rolling ? 'is-rolling' : (f.v === f.s ? 'is-max' : f.v === 1 ? 'is-min' : '')}" ${rolling ? `data-end="${end}"` : ''} data-final="${f.v}" data-sides="${f.s}"><b>${rolling ? '?' : f.v}</b><small>${f.neg ? '−' : ''}d${f.s}</small></div>`;
  }).join('');
  return { html: `<div class="bw-dice-tray bw-mp-dice">${html}</div>`, revealAt: revealAt > now ? revealAt : 0 };
}

function mpLogAvatarHTML(e) {
  if (e.cid) return mpTokenHTML(e.cid, e.who, 34);
  if (e.kind === 'chat' || e.who === 'Mestre') return '<span class="bw-mp-token is-gm" style="width:34px;height:34px"><b>🎩</b></span>';
  return `<span class="bw-mp-token is-sys" style="width:34px;height:34px"><b>${e.kind === 'turn' ? '▶' : '📣'}</b></span>`;
}

function renderMpLogHTML(isHost) {
  const now = Date.now();
  Object.keys(MP.animStart).forEach(id => { if (now - MP.animStart[id] > 15000) delete MP.animStart[id]; });
  return `
    <section class="mmo-window overflow-hidden bw-mp-logbox">
      <div class="px-3 py-2 mmo-titlebar flex items-center justify-between"><span class="font-display font-bold text-xs text-amber-300 uppercase">📜 Mesa: chat & rolagens</span><span class="text-[10px] text-slate-500 font-mono">${MP.log.length}</span></div>
      <div class="bw-mp-chat">
        <input type="text" data-mp-live="1" maxlength="300" value="${esc(MP.chatDraft || '')}" oninput="MP.chatDraft = this.value" placeholder="Mensagem para a mesa (Enter)" onkeydown="if(event.key==='Enter') mpSendChat(this)" class="sheet-input flex-1" />
        <button type="button" onclick="mpSendChat(this.previousElementSibling)" class="mmo-btn-gold px-3 rounded text-xs font-bold">➤</button>
      </div>
      <div id="mp-log-list" class="bw-mp-log">
        ${MP.log.map(e => {
          const dice = mpLogDiceHTML(e);
          const mine = e.cid && e.cid === MP.myCid;
          return `
          <div class="bw-mp-log-row is-${esc(e.kind || 'sys')} ${mine ? 'is-mine' : ''}">
            ${mpLogAvatarHTML(e)}
            <div class="min-w-0 flex-1">
              <small>${esc(e.time || '')}${e.who && e.kind !== 'sys' && e.kind !== 'turn' ? ` • <b>${esc(e.who)}</b>` : ''}</small>
              ${dice.html}
              <p class="${dice.revealAt ? 'bw-mp-veiled' : ''}" ${dice.revealAt ? `data-reveal-at="${dice.revealAt}"` : ''}>${esc(e.text || '')}</p>
              ${e.roll && e.roll.testBreakdown ? `<details><summary>detalhes</summary><p>${esc(e.roll.testBreakdown)}</p>${e.roll.altInfo ? `<p>${esc(e.roll.altInfo)}</p>` : ''}${e.roll.mode && e.roll.mode !== 'teste' && e.roll.finalDamage !== undefined ? `<p>${e.roll.mode === 'cura' ? 'Cura' : e.roll.mode === 'escudo' ? 'Escudo' : 'Dano rolado'}: <b>${esc(e.roll.finalDamage)}</b> ${esc(e.roll.dmgBreakdown || '')}</p>` : ''}</details>` : ''}
              ${e.detail ? `<p class="bw-mp-log-detail">${esc(e.detail)}</p>` : ''}
              ${isHost && e.gm ? `<p class="bw-mp-log-gm">🎩 ${esc(e.gm)}</p>` : ''}
            </div>
          </div>`;
        }).join('') || '<p class="text-[11px] text-slate-500 italic p-3">Nada ainda.</p>'}
      </div>
    </section>`;
}

function renderMpTargetBarHTML() {
  const name = MP.target ? (MP.role === 'host' ? mpHostComb(MP.target)?.name : (MP.room?.combatants || []).find(c => c.cid === MP.target)?.name) : '';
  const effs = typeof getEffectsCatalog === 'function' ? getEffectsCatalog() : [];
  return `
    <div class="bw-mp-targetbar">
      <span>🎯 Alvo: ${name ? `<b>${esc(name)}</b> <button type="button" onclick="mpSelectTarget('${escJs(MP.target)}')" title="Sem alvo">✕</button>` : '<em>clique num token da iniciativa</em>'}</span>
      <span class="flex items-center gap-1">✨ Ao acertar:
        <select onchange="MP.attach.id = this.value" class="sheet-input text-[11px]">
          <option value="">nenhum efeito</option>
          ${effs.map(e => `<option value="${esc(e.id)}" ${MP.attach.id === e.id ? 'selected' : ''}>${isImageIcon(e.icon) ? '' : esc(e.icon)} ${esc(e.name)}</option>`).join('')}
        </select>
        <input type="number" min="0" value="${esc(MP.attach.rounds)}" oninput="MP.attach.rounds = this.value" placeholder="∞" title="Rodadas" class="sheet-input w-12 text-center text-[11px]" />
      </span>
    </div>`;
}

// ---------- testes pedidos pelo Mestre (jogador) ----------
function renderMpTestReqsHTML(s) {
  if (!MP.testReqs.length) return '';
  return `<div class="bw-mp-testreqs">${MP.testReqs.map(q => {
    const comps = (s.competencies || []).map((c, i) => ({ c, i })).filter(x => String(x.c.name || '').trim());
    const pre = comps.find(x => q.comp && String(x.c.name).toLowerCase() === q.comp.toLowerCase());
    return `
      <div class="bw-mp-testreq">
        <b>🎯 O Mestre pede: teste de ${esc(q.comp || q.attr)}</b>${q.desc ? `<span>${esc(q.desc)}</span>` : ''}${q.dc !== null ? `<span>Dificuldade: <b>${esc(q.dc)}</b></span>` : ''}
        <div class="flex gap-1.5 items-center">
          <select id="mp-tq-${esc(q.id)}" class="sheet-input text-xs flex-1">
            <option value="-1">Só o atributo ${esc(q.attr)} (${formatMod(calcBitsWorldModifier(s.attributes[q.attr] ?? 5))})</option>
            ${comps.map(x => `<option value="${x.i}" ${pre && pre.i === x.i ? 'selected' : ''}>${esc(x.c.name)} (+${esc(x.c.level)} • ${esc(x.c.attr)})</option>`).join('')}
          </select>
          <button type="button" onclick="mpAnswerTest('${escJs(q.id)}')" class="mmo-btn-gold px-3 py-1.5 rounded text-xs font-bold">🎲 Rolar</button>
        </div>
      </div>`;
  }).join('')}</div>`;
}

// ---------- painel de ações da ficha (jogador, ou Mestre agindo como NPC) ----------
function renderMpActionPanelHTML(s, isHost) {
  const v = s.vitals;
  const why = mpCanActLocal();
  const sources = getSimSources();
  const groups = [
    ['weapons', '⚔️ Ataques & Armas'], ['techniques', '🗡️ Técnicas'], ['spells', '🔮 Magias'],
    ['classSkills', '🛡️ Classe'], ['raceSkills', '🧬 Raça'], ['sourceSkills', '✨ Fontes']
  ];
  const token = sanitizeImageSrc(s.token) || sanitizeImageSrc(s.portrait);
  const pct = (a, b) => Math.max(0, Math.min(100, Math.round(((Number(a) || 0) / Math.max(1, Number(b) || 1)) * 100)));
  const bar = (cls, label, cur, max, extra = '') => `
    <div class="bw-mp-vbar ${cls}"><span>${label}</span><div class="bw-tbl-track"><i style="width:${pct(cur, max)}%"></i></div><b>${esc(cur)}/${esc(max)}${extra}</b></div>`;
  const offTurn = mpIsOffTurn();
  const lockedAttr = why ? `disabled title="${esc(why)}"` : '';
  const paBasic = 1 + (offTurn ? 1 : 0);
  const noPaBasic = mpNum(v.paCur) < paBasic;
  return `
    <div class="bw-tbl bw-mp-panel">
      <div class="bw-tbl-head">
        <div class="bw-tbl-token">${token ? `<img src="${esc(token)}" alt="">` : '🧙'}</div>
        <div class="min-w-0 flex-1">
          <b>${esc(s.info.name || 'Sem nome')}${isHost ? ' <small class="text-rose-300">(NPC)</small>' : ''}</b>
          <small>Nv ${esc(s.info.level)} • ${esc([s.info.race, s.info.mainClass].filter(Boolean).join(' • '))}</small>
          <small>🛡️ DEF ${esc(v.def)} • 💨 ESQ ${esc(v.esq)} • 👁️ PP ${esc(v.pp)} • 👑 ${esc(v.heroPoints)}</small>
        </div>
      </div>
      <div class="bw-mp-vbars">
        ${bar('is-hp', '❤️ HP', v.hpCur, v.hpMax, mpNum(v.tempHp) > 0 ? ` <em>+${esc(v.tempHp)}🛡️</em>` : '')}
        ${bar('is-mp', '💧 MP', v.mpCur, v.mpMax)}
        ${bar('is-pa', '⚡ PA', v.paCur, v.paMax, ` <em>regen +${esc(v.paRegen)}</em>`)}
      </div>
      <p class="bw-mp-legend"><span class="is-pa">⚡ = gasta PA</span><span class="is-mp">💧 = gasta MP</span><span class="is-hp">❤️ = mexe no HP</span><span>O custo sai sozinho ao usar. Sem PA/MP suficiente o botão trava.</span></p>
      <div class="bw-tbl-fx">
        ${renderEffectChipsHTML(s)}
        <div class="bw-tbl-fx-add">${renderSearchPicker(`mp-effect-${isHost ? 'npc' : 'pc'}`, effectPickerOptions(s), (id) => addEffectFromPicker(id), { placeholder: '＋ efeito', inputCls: 'text-emerald-200' })}</div>
      </div>
      ${isHost ? '' : renderMpTestReqsHTML(s)}
      ${why ? `<div class="bw-mp-locked">🔒 ${esc(why)}</div>` : offTurn ? '<div class="bw-mp-locked is-free">⚡ Ação liberada fora do turno: custa +1 PA (reação).</div>' : ''}
      <div class="bw-mp-basics">
        <input id="mp-basic-text" type="text" maxlength="160" placeholder="O que faz / diz (opcional)" class="sheet-input flex-1 text-xs" data-mp-live="1" />
        <button type="button" onclick="mpBasicAct('move')" ${why ? lockedAttr : noPaBasic ? 'disabled title="PA insuficiente"' : ''}>🏃 Deslocar <span class="bw-mp-cost is-pa">−${paBasic} ⚡PA</span></button>
        <button type="button" onclick="mpBasicAct('talk')" ${why ? lockedAttr : noPaBasic ? 'disabled title="PA insuficiente"' : ''}>💬 Falar <span class="bw-mp-cost is-pa">−${paBasic} ⚡PA</span></button>
      </div>
      <div class="bw-tbl-actions">
        ${groups.map(([g, label]) => {
          const list = sources.filter(x => x.group === g);
          if (!list.length) return '';
          return `<div class="bw-tbl-group"><h4>${label}</h4>${list.map(src => {
            const pr = getRollProfile(src);
            const info = mpActionCost(src.uid);
            if (info) info.restore();
            const costs = info ? info.costs : { finalPA: pr.costPA, finalMP: pr.costMP, finalATP: 0, notes: [] };
            const cant = mpCannotPay(costs, s);
            const reps = MP.turnUses[mpUseKey(src.uid)] || 0;
            const dis = why || cant;
            const mode = info ? info.act.mode : pr.mode;
            const hpChip = mode === 'ataque' ? '<span class="bw-mp-cost is-hp" title="Tira HP do alvo">❤️ dano no alvo</span>' : mode === 'cura' ? '<span class="bw-mp-cost is-heal" title="Devolve HP ao alvo">💚 cura</span>' : mode === 'escudo' ? '<span class="bw-mp-cost is-heal">🛡️ escudo</span>' : '';
            return `
              <div class="bw-mp-act-row">
                <button type="button" class="bw-tbl-act ${dis ? 'is-locked' : ''}" onclick="mpUseAction('${escJs(src.uid)}')" ${dis ? `disabled title="${esc(why || cant)}"` : `title="${esc(src.obj.desc || src.obj.notes || '')}"`}>
                  <span class="bw-tbl-act-ic">${src.obj.icon ? renderIconHTML(src.obj.icon, '⚔️', 20) : (SIM_MODES[pr.mode]?.icon || '🎲')}</span>
                  <span class="min-w-0 flex-1"><b>${esc(src.obj.name)}</b>
                    <small>${src.obj.rank ? `Rank ${esc(src.obj.rank)} • ` : ''}${SIM_MODES[mode]?.label || ''}${pr.dmgDice ? ` • ${esc(pr.dmgDice)}` : ''}${reps ? ` • usada ${reps}× (repetição +PA)` : ''}</small>
                    <span class="bw-mp-costs">
                      <span class="bw-mp-cost is-pa ${mpNum(v.paCur) < costs.finalPA ? 'is-short' : ''}">−${costs.finalPA} ⚡PA</span>
                      ${costs.finalMP ? `<span class="bw-mp-cost is-mp ${mpNum(v.mpCur) < costs.finalMP ? 'is-short' : ''}">−${costs.finalMP} 💧MP</span>` : ''}
                      ${costs.finalATP ? `<span class="bw-mp-cost">−${costs.finalATP} ATP</span>` : ''}
                      ${hpChip}
                    </span>
                  </span>
                  <span class="bw-tbl-act-roll">${dis ? '🔒' : '🎲'}</span>
                </button>
                <button type="button" class="bw-mp-edit ${simEditingUid === src.uid ? 'is-on' : ''}" onclick="toggleSimEditor('${escJs(src.uid)}')" title="Editar a fórmula de dados desta ação">✏️</button>
              </div>
              ${simEditingUid === src.uid ? renderSimSourceEditor(src, pr, sources) : ''}`;
          }).join('')}</div>`;
        }).join('') || '<p class="text-[11px] text-slate-400 italic">Nenhuma ação: equipe armas ou dê nome às técnicas e magias na ficha.</p>'}
      </div>
      <div class="bw-tbl-tests">
        <h4>🎯 Testes (não gastam PA)</h4>
        <div class="bw-tbl-attrs">${SIM_ATTRS.map(k => `<button type="button" onclick="mpRollTest('${k}')" ${lockedAttr}><b>${k}</b><small>${formatMod(calcBitsWorldModifier(s.attributes[k] ?? 5))}</small></button>`).join('')}</div>
        <div class="flex gap-1.5 mt-1.5">
          <select onchange="tableCompIdx = Number(this.value)" class="sheet-input flex-1 text-xs">
            <option value="-1">Competência...</option>
            ${(s.competencies || []).map((c, i) => `<option value="${i}" ${tableCompIdx === i ? 'selected' : ''}>${esc(c.name)} (+${esc(c.level)} • ${esc(c.attr)})</option>`).join('')}
          </select>
          <button type="button" onclick="if (tableCompIdx < 0) showToast('Escolha uma competência.', 'info'); else mpRollTest('', tableCompIdx)" ${lockedAttr} class="mmo-btn-gold px-3 rounded text-xs font-bold">🎲</button>
        </div>
        ${renderMpFreeDiceHTML()}
      </div>
    </div>`;
}

function renderMpFreeDiceHTML() {
  return `
    <div class="bw-mp-freedice">
      <span>🎲 Dados livres</span>
      <input type="text" value="${esc(MP.freeDice)}" oninput="MP.freeDice = this.value" onkeydown="if(event.key==='Enter') mpRollFree()" placeholder="1d20, 2d6+1" class="sheet-input w-24 text-center font-mono text-xs" data-mp-live="1" />
      ${['1d20', '1d6', '2d6', '3d6'].map(f => `<button type="button" onclick="MP.freeDice='${f}'; mpRollFree()">${f}</button>`).join('')}
      <button type="button" onclick="mpRollFree()" class="is-go">Rolar</button>
    </div>`;
}

function renderMpPlayerHTML() {
  return `
    ${renderMpStatusHTML()}
    ${renderMpTurnBannerHTML(false)}
    <div class="bw-mp-grid">
      <section class="mmo-window overflow-hidden">
        <div class="px-3 py-2 mmo-titlebar flex items-center justify-between"><span class="font-display font-bold text-xs text-cyan-300 uppercase">🏁 Iniciativa</span><button type="button" onclick="tableRollInitiative()" class="px-2 py-0.5 rounded mmo-btn text-[10px] text-amber-200">🎲 Rolar a minha</button></div>
        ${renderMpInitiativeHTML(false)}
      </section>
      <section class="space-y-2 min-w-0">
        ${renderMpTargetBarHTML()}
        ${renderMpActionPanelHTML(playerSheet, false)}
      </section>
      ${renderMpLogHTML(false)}
    </div>`;
}

// ---------- ferramentas do Mestre ----------
function renderMpGmTestHTML() {
  const g = MP.gmTest;
  const r = MP.room;
  const players = Object.values(r.comb).filter(c => c.kind === 'player');
  const open = MP.testReqs.filter(q => q.answered.length < q.targets.length).slice(0, 4);
  return `
    <details class="bw-mp-add bw-mp-gmtest" open>
      <summary>🎯 Pedir teste (porta, armadilha, percepção...)</summary>
      <div class="bw-mp-gmtest-grid">
        <label>Para<select onchange="MP.gmTest.to = this.value" class="sheet-input text-[11px]">
          <option value="all">Todos os jogadores</option>
          ${players.map(c => `<option value="${esc(c.cid)}" ${g.to === c.cid ? 'selected' : ''}>${esc(c.name)}${c.online ? '' : ' (off)'}</option>`).join('')}
        </select></label>
        <label>Atributo<select onchange="MP.gmTest.attr = this.value" class="sheet-input text-[11px]">${SIM_ATTRS.map(k => `<option ${g.attr === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <label>Competência (opcional)<input type="text" value="${esc(g.comp)}" oninput="MP.gmTest.comp = this.value" placeholder="Atletismo" class="sheet-input text-[11px]" /></label>
        <label>Dificuldade<input type="number" value="${esc(g.dc)}" oninput="MP.gmTest.dc = this.value" placeholder="—" class="sheet-input text-[11px] text-center" /></label>
        <label class="col-span-2">Descrição<input type="text" value="${esc(g.desc)}" oninput="MP.gmTest.desc = this.value" placeholder="Abrir a porta emperrada" class="sheet-input text-[11px]" /></label>
      </div>
      <div class="flex items-center justify-between gap-2 mt-1.5">
        <label class="bw-mp-opt"><input type="checkbox" ${g.secret ? 'checked' : ''} onchange="MP.gmTest.secret = this.checked" /> Dificuldade secreta</label>
        <button type="button" onclick="mpHostRequestTest()" class="bw-mp-tool is-gold">📣 Pedir teste</button>
      </div>
      ${open.length ? `<div class="bw-mp-open-tests">${open.map(q => `<p>⏳ ${esc(q.comp || q.attr)}${q.desc ? ` — ${esc(q.desc)}` : ''}: ${q.answered.length}/${q.targets.length} rolaram</p>`).join('')}</div>` : ''}
    </details>`;
}

function renderMpHostHTML() {
  const r = MP.room;
  const acting = mpHostComb(MP.actingCid);
  const A = MP.addNpc;
  const shop = getShopData();
  return `
    ${renderMpStatusHTML()}
    ${renderMpTurnBannerHTML(true)}
    <div class="bw-mp-grid">
      <section class="mmo-window overflow-hidden">
        <div class="px-3 py-2 mmo-titlebar flex flex-wrap items-center justify-between gap-1">
          <span class="font-display font-bold text-xs text-cyan-300 uppercase">🏁 Iniciativa & Cena</span>
          <span class="flex flex-wrap gap-1">
            <button type="button" onclick="mpHostRollAllInit()" class="bw-mp-tool">🎲 Rolar todas</button>
            <button type="button" onclick="mpHostSortByInit()" class="bw-mp-tool">⇅ Ordenar</button>
            ${r.started ? `<button type="button" onclick="mpHostEndCombat()" class="bw-mp-tool">🏳️ Fim</button>` : `<button type="button" onclick="mpHostStartCombat()" class="bw-mp-tool is-gold">⚔️ Iniciar combate</button>`}
          </span>
        </div>
        <div class="bw-mp-adjval">Ajuste do Mestre: <input type="number" min="1" value="${esc(MP.gmAdj)}" oninput="MP.gmAdj = Math.max(1, Math.abs(Number(this.value) || 1))" class="sheet-input w-14 text-center" /> pontos por clique em ❤️ / 💧 / ⚡</div>
        ${renderMpInitiativeHTML(true)}
        <details class="bw-mp-add">
          <summary>＋ Colocar na cena</summary>
          <div class="space-y-1.5">
            <div class="flex gap-1">
              <select onchange="MP.addNpc.slotId = this.value" class="sheet-input flex-1 text-[11px]">
                ${sheetsStore.sheets.map(sl => `<option value="${esc(sl.id)}" ${(A.slotId || sheetsStore.activeId) === sl.id ? 'selected' : ''}>${esc((sl.id === sheetsStore.activeId && mpRealSheet ? mpRealSheet : sl.data)?.info?.name || 'Sem Nome')} (Nv ${sl.data?.info?.level || 1})</option>`).join('')}
              </select>
              <input type="number" min="1" max="12" value="${esc(A.copies)}" oninput="MP.addNpc.copies = this.value" title="Cópias" class="sheet-input w-12 text-center text-[11px]" />
              <button type="button" onclick="mpHostAddFromSlot()" class="bw-mp-tool is-gold">＋ Ficha</button>
            </div>
            <div class="bw-mp-quick">
              <input type="text" value="${esc(A.quickName)}" oninput="MP.addNpc.quickName = this.value" placeholder="NPC rápido (nome)" class="sheet-input text-[11px]" />
              <label>HP<input type="number" value="${esc(A.quickHp)}" oninput="MP.addNpc.quickHp = this.value" class="sheet-input" /></label>
              <label>DEF<input type="number" value="${esc(A.quickDef)}" oninput="MP.addNpc.quickDef = this.value" class="sheet-input" /></label>
              <label>ESQ<input type="number" value="${esc(A.quickEsq)}" oninput="MP.addNpc.quickEsq = this.value" class="sheet-input" /></label>
              <label>PA<input type="number" value="${esc(A.quickPa)}" oninput="MP.addNpc.quickPa = this.value" class="sheet-input" /></label>
              <button type="button" onclick="mpHostAddQuickNpc()" class="bw-mp-tool">＋ NPC rápido</button>
            </div>
            <p class="text-[10px] text-slate-500">Dica: gere inimigos no 🎰 Gerador (eles viram fichas salvas) e coloque aqui com várias cópias.</p>
          </div>
        </details>
        <details class="bw-mp-add">
          <summary>⚙️ Opções da sala</summary>
          <label class="bw-mp-opt"><input type="checkbox" ${r.settings.showNpcHp ? 'checked' : ''} onchange="mpHostSetting('showNpcHp', this.checked)" /> Jogadores veem a barra de HP dos NPCs</label>
          <label class="bw-mp-opt"><input type="checkbox" ${r.settings.showPlayerHp ? 'checked' : ''} onchange="mpHostSetting('showPlayerHp', this.checked)" /> Jogadores veem a barra de HP dos outros jogadores</label>
          <label class="bw-mp-opt"><input type="checkbox" ${r.settings.showAtkTotal !== false ? 'checked' : ''} onchange="mpHostSetting('showAtkTotal', this.checked)" /> Quem defende vê o total do ataque antes de escolher</label>
          <label class="bw-mp-opt"><input type="checkbox" ${r.settings.npcAutoDodge ? 'checked' : ''} onchange="mpHostSetting('npcAutoDodge', this.checked)" /> NPCs esquivam sozinhos (sem abrir a janela de defesa para o Mestre)</label>
        </details>
      </section>

      <section class="space-y-2 min-w-0">
        <div class="bw-mp-acting">
          <span>🎮 Agindo como:</span>
          <select onchange="mpSetActing(this.value)" class="sheet-input text-xs flex-1">
            <option value="">— Mestre (sem NPC) —</option>
            ${r.order.map(cid => r.comb[cid]).filter(c => c && c.kind === 'npc').map(c => `<option value="${esc(c.cid)}" ${MP.actingCid === c.cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        ${renderMpTargetBarHTML()}
        ${acting ? `
          <div class="bw-mp-npc-tools">
            <label>DEF<input type="number" value="${esc(acting.sheet.vitals.def)}" onchange="updateSheetField('vitals.def', Number(this.value)); renderMultiplayerView();" class="sheet-input w-14 text-center" /></label>
            <label>ESQ<input type="number" value="${esc(acting.sheet.vitals.esq)}" onchange="updateSheetField('vitals.esq', Number(this.value)); renderMultiplayerView();" class="sheet-input w-14 text-center" /></label>
            <label>HP máx<input type="number" value="${esc(acting.sheet.vitals.hpMax)}" onchange="updateSheetField('vitals.hpMax', Number(this.value)); renderMultiplayerView();" class="sheet-input w-14 text-center" /></label>
            <button type="button" onclick="mpHostToggleHidden('${escJs(acting.cid)}')" class="bw-mp-tool">${acting.hidden ? '🙈 escondido' : '👁️ visível'}</button>
          </div>
          ${renderMpActionPanelHTML(playerSheet, true)}` : `
          <div class="mmo-window p-4 text-[12px] text-slate-300 space-y-2">
            <p>🎩 Escolha um NPC em <b>"Agindo como"</b> (ou o 🎮 na iniciativa) para usar as ações dele. Na vez de um NPC, ele é selecionado sozinho.</p>
            ${MP.target && mpHostComb(MP.target)?.kind === 'player' ? (() => {
              const t = mpHostComb(MP.target);
              return `
                <div class="bw-mp-give">
                  <b>Para ${esc(t.name)}:</b>
                  <button type="button" onclick="mpHostViewSheet('${escJs(t.cid)}')" class="bw-mp-tool">📜 Ver ficha completa</button>
                  <div class="flex gap-1 items-center">✨ ${renderSearchPicker('mp-gm-fx', effectPickerOptions({ effects: [] }), (id) => mpHostAddEffect(MP.target, id, MP.attach.rounds), { placeholder: 'Aplicar efeito', inputCls: 'text-emerald-200' })}</div>
                  <div class="flex gap-1 items-center">💰 <input type="number" id="mp-give-coins" value="10" class="sheet-input w-20 text-center" /><button type="button" onclick="mpHostGiveCoins(MP.target, document.getElementById('mp-give-coins').value)" class="bw-mp-tool">Dar moedas</button></div>
                  <div class="flex gap-1 items-center">🎁 <select id="mp-give-item" class="sheet-input flex-1 text-[11px]">${shop.items.map(it => `<option value="${esc(it.id)}">${esc(it.name)}</option>`).join('')}</select><button type="button" onclick="mpHostGiveShopItem(MP.target, document.getElementById('mp-give-item').value)" class="bw-mp-tool">Dar item</button></div>
                </div>`;
            })() : MP.target && mpHostComb(MP.target)?.kind === 'npc' ? `
              <div class="bw-mp-give">
                <b>Efeito em ${esc(mpHostComb(MP.target).name)}:</b>
                ${renderSearchPicker('mp-gm-fx-npc', effectPickerOptions(mpHostComb(MP.target).sheet), (id) => mpHostAddEffect(MP.target, id, MP.attach.rounds), { placeholder: 'Aplicar efeito', inputCls: 'text-emerald-200' })}
              </div>` : '<p class="text-[11px] text-slate-400">Clique num jogador na iniciativa para ver a ficha, dar efeitos, moedas ou itens da Loja.</p>'}
            ${renderMpFreeDiceHTML()}
          </div>`}
        ${renderMpGmTestHTML()}
      </section>

      ${renderMpLogHTML(true)}
    </div>`;
}

// ---------- ficha completa de um jogador (só o Mestre) ----------
let mpViewSheetCid = '';
function mpHostViewSheet(cid) {
  mpViewSheetCid = cid;
  mpRenderSheetViewer();
}

function mpCloseSheetViewer() {
  mpViewSheetCid = '';
  const m = document.getElementById('bw-mp-sheet-modal');
  if (m) m.remove();
}

function mpRenderSheetViewer() {
  if (!mpViewSheetCid) return;
  const c = mpHostComb(mpViewSheetCid);
  const f = MP.fulls[mpViewSheetCid];
  let m = document.getElementById('bw-mp-sheet-modal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'bw-mp-sheet-modal';
    m.setAttribute('data-runtime-ui', '1');
    m.className = 'bw-shop-modal no-print';
    m.addEventListener('mousedown', e => { if (e.target === m) mpCloseSheetViewer(); });
    document.body.appendChild(m);
  }
  let body = '<p class="p-6 text-sm text-slate-300">A ficha deste jogador ainda não chegou. Ela é enviada quando ele entra na sala e sempre que a ficha muda (o jogador precisa estar com a versão nova do app).</p>';
  if (f) {
    try {
      const sheet = ensureSheetStructure(JSON.parse(JSON.stringify(f.sheet)));
      body = `<iframe class="bw-mp-sheet-frame" sandbox="" srcdoc="${esc(buildPrintableSheetHTML(sheet))}"></iframe>`;
    } catch (e) { body = '<p class="p-6 text-sm text-rose-300">Não deu para abrir esta ficha.</p>'; }
  }
  m.innerHTML = `
    <div class="bw-shop-card mmo-window-gold bw-mp-sheetview">
      <header class="mmo-titlebar-gold">
        <span class="font-display font-bold text-amber-300 uppercase text-sm">📜 Ficha de ${esc(c ? c.name : 'jogador')}</span>
        <small class="text-[10px] text-slate-300">${f ? `atualizada às ${esc(new Date(f.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))} • só leitura` : ''}</small>
        <button type="button" onclick="mpCloseSheetViewer()" class="bw-fx-x">✕</button>
      </header>
      ${body}
    </div>`;
}
