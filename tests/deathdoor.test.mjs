// Porta da Morte automática (src/js/legacy/deathdoor.js, livro regra 11.5)
import { openApp } from './lib/app.mjs';

const app = await openApp('Porta da Morte');
const { ev, check } = app;

const r = await ev(`(() => {
  const mk = (hp, max) => { const s = ensureSheetStructure(createDefaultPlayerSheet()); s.vitals.hpCur = hp; s.vitals.hpMax = max; return s; };
  const hit = (s, dmg) => { const b = s.vitals.hpCur; s.vitals.hpCur = Math.max(0, b - dmg); return bwDeathAfterHpChange(s, b, -dmg); };
  const heal = (s, n) => { const b = s.vitals.hpCur; s.vitals.hpCur = Math.min(s.vitals.hpMax, b + n); return bwDeathAfterHpChange(s, b, n); };
  const snap = s => ({ hp: s.vitals.hpCur, ok: s.vitals.deathSuccess, f: s.vitals.deathFail, st: s.vitals.deathState || '' });
  const out = {};
  let s = mk(10, 100); hit(s, 10); out.cairLeve = snap(s);            // 10% do máx.
  s = mk(30, 100); hit(s, 30); out.cair30 = snap(s);                  // > 25%
  s = mk(60, 100); hit(s, 60); out.cair60 = snap(s);                  // > 50%
  s = mk(25, 100); hit(s, 25); out.cair25exato = snap(s);             // = 25%: não passa
  s = mk(60, 100); hit(s, 60); bwDeathKeepFighting(s); out.continuar = snap(s);
  hit(s, 40); out.continuarGolpe = snap(s);                           // 3 falhas, não soma o golpe forte
  s = mk(10, 100); hit(s, 10); hit(s, 5); out.golpeCaido = snap(s);
  s = mk(10, 100); hit(s, 10); heal(s, 8); out.curaSucesso = snap(s);  // +1 sucesso, HP continua 0
  s.vitals.deathSuccess = 4; heal(s, 12); out.curaEstabiliza = snap(s); // 5º sucesso: já cura
  s = mk(10, 100); hit(s, 10); bwDeathKeepFighting(s); out.fimCombateMsg = bwDeathCombatEnd(s); out.fimCombate = snap(s);
  heal(s, 7); out.curaDesmaiado = snap(s);
  s = mk(60, 100); hit(s, 60); hit(s, 1); out.quaseMorte = snap(s); hit(s, 1); out.morte = snap(s);
  heal(s, 20); out.curaMorto = snap(s);
  s = mk(10, 100); hit(s, 10); s.vitals.deathSuccess = 5; bwDeathSync(s); out.estabilizouTeste = snap(s);
  s = mk(10, 100); hit(s, 10); hit(s, 3); out.semEscolhaDepois = bwDeathKeepFighting(s);
  return out;
})()`);

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check('golpe leve (10% do HP máx.): cai com 0 falhas', eq(r.cairLeve, { hp: 0, ok: 0, f: 0, st: 'down' }), r.cairLeve);
check('golpe de 30% do HP máx.: cai com 2 falhas', r.cair30.f === 2, r.cair30);
check('golpe de 60% do HP máx.: cai com 3 falhas', r.cair60.f === 3, r.cair60);
check('golpe de exatamente 25%: não soma falhas', r.cair25exato.f === 0, r.cair25exato);
check('Continuar Lutando devolve as falhas da queda', eq(r.continuar, { hp: 0, ok: 0, f: 0, st: 'fighting' }), r.continuar);
check('Continuando a lutar + golpe forte: cai com 3 falhas (não soma)', eq(r.continuarGolpe, { hp: 0, ok: 0, f: 3, st: 'down' }), r.continuarGolpe);
check('golpe em quem está caído: +1 falha', r.golpeCaido.f === 1, r.golpeCaido);
check('cura em quem está caído: +1 sucesso, HP fica 0', eq(r.curaSucesso, { hp: 0, ok: 1, f: 0, st: 'down' }), r.curaSucesso);
check('cura que dá o 5º sucesso: já cura o HP e zera a Porta', eq(r.curaEstabiliza, { hp: 12, ok: 0, f: 0, st: '' }), r.curaEstabiliza);
check('fim do combate continuando a lutar: desmaia estabilizado', r.fimCombate.st === 'stable' && /estabilizado/.test(r.fimCombateMsg), r);
check('cura em quem desmaiou estabilizado: volta com o HP da cura', eq(r.curaDesmaiado, { hp: 7, ok: 0, f: 0, st: '' }), r.curaDesmaiado);
check('3 falhas + 1 golpe = 4 falhas', r.quaseMorte.f === 4 && r.quaseMorte.st === 'down', r.quaseMorte);
check('5 falhas = morto', r.morte.f === 5 && r.morte.st === 'dead', r.morte);
check('cura em morto não faz efeito', r.curaMorto.hp === 0 && r.curaMorto.st === 'dead', r.curaMorto);
check('5 sucessos nos testes = estabilizado', r.estabilizouTeste.st === 'stable', r.estabilizouTeste);
check('Continuar Lutando só logo depois de cair', r.semEscolhaDepois === false, r.semEscolhaDepois);

// Ficha: botões −/+ de HP e a caixa da Porta da Morte
const ui = await ev(`(async () => {
  playerSheet.vitals.hpMax = 40; playerSheet.vitals.hpCur = 4; bwDeathReset(playerSheet.vitals);
  renderCharacterSheetView(); await new Promise(r => setTimeout(r, 100));
  adjustSheetVital('hp', -5); await new Promise(r => setTimeout(r, 50));
  const box = document.getElementById('sheet-death-door');
  const a = { hp: playerSheet.vitals.hpCur, st: playerSheet.vitals.deathState, txt: box && box.textContent.replace(/\\s+/g, ' ').trim(), btn: !!(box && box.querySelector('[onclick="sheetDeathKeepFighting()"]')) };
  sheetDeathKeepFighting(); await new Promise(r => setTimeout(r, 50));
  a.btnFim = !!document.querySelector('#sheet-death-door [onclick="sheetDeathCombatEnd()"]');
  sheetDeathCombatEnd(); a.st2 = playerSheet.vitals.deathState;
  adjustSheetVital('hp', 5); a.hp2 = playerSheet.vitals.hpCur; a.st3 = playerSheet.vitals.deathState;
  // multiplayer: golpe e cura aplicados na ficha
  const npc = ensureSheetStructure(createDefaultPlayerSheet()); npc.vitals.hpMax = 20; npc.vitals.hpCur = 12;
  a.mpHit = mpApplyHitToSheet(npc, { dmg: 12, attackerName: 'X' }).text; a.mpF = npc.vitals.deathFail;
  a.mpHeal = mpApplyHealToSheet(npc, 6, 'cura'); a.mpHp = npc.vitals.hpCur; a.mpOk = npc.vitals.deathSuccess;
  return a;
})()`);
check('ficha: −5 HP com 4 de 40 → 0 HP e caído', ui.hp === 0 && ui.st === 'down', ui);
check('ficha: caixa mostra "Inconsciente" e o botão Continuar Lutando', /Inconsciente/.test(ui.txt) && ui.btn, ui.txt);
check('ficha: Continuar Lutando mostra o botão Fim do combate', ui.btnFim, ui);
check('ficha: Fim do combate → estabilizado; +5 HP traz de volta', ui.st2 === 'stable' && ui.hp2 === 5 && ui.st3 === '', ui);
check('multiplayer: golpe de 60% derruba com 3 falhas', ui.mpF === 3 && /3 falhas/.test(ui.mpHit), ui.mpHit);
check('multiplayer: cura em caído vira +1 sucesso', ui.mpHp === 0 && ui.mpOk === 1, ui);

// Curas especiais (texto da habilidade) e teste de morte
const sp = await ev(`(() => {
  const mk = () => { const s = ensureSheetStructure(createDefaultPlayerSheet()); s.vitals.hpMax = 40; s.vitals.hpCur = 0; s.vitals.deathState = 'down'; return s; };
  const out = {};
  out.parse = [
    '• Porta da Morte: Conta como 3 sucessos imediatos.',
    'Anula debuffs (1 sucesso na Porta da Morte).',
    'Cura 2d8 de HP.'
  ].map(bwDeathHealSuccesses);
  let s = mk(); s.vitals.hpCur = 9; out.msg3 = bwDeathAfterHpChange(s, 0, 9, { successes: 3 }); out.cura3 = [s.vitals.hpCur, s.vitals.deathSuccess];
  s.vitals.hpCur = 9; bwDeathAfterHpChange(s, 0, 9, { successes: 3 }); out.cura3b = [s.vitals.hpCur, s.vitals.deathSuccess, s.vitals.deathState];
  s = mk(); out.semHp = mpApplyHealToSheet(s, 0, 'cura', 1); out.semHpOk = s.vitals.deathSuccess;
  s = mk(); mpApplyHealToSheet(s, 6, 'cura', 3); out.mp3 = s.vitals.deathSuccess;
  // teste de morte (dados fixos); VIT 5 e Fortitude 1 na ficha padrão
  s = mk(); s.attributes.VIT = 5;
  const mod = calcBitsWorldModifier(5); const fort = 1;
  const need = 11 - mod - fort; // soma dos dados que passa exato
  const a = Math.min(6, need - 2), b = Math.min(6, need - 1 - a), c = need - a - b;
  out.passa = bwDeathRollTest(s, [a, b, c]); out.passaOk = s.vitals.deathSuccess;
  out.falha = bwDeathRollTest(s, [1, 1, 1]); out.falhaF = s.vitals.deathFail;
  out.critico = bwDeathRollTest(s, [6, 6, 6]); out.criticoOk = s.vitals.deathSuccess;
  s.vitals.deathSuccess = 4; bwDeathRollTest(s, [6, 6, 6]); out.estab = s.vitals.deathState;
  out.emPe = bwDeathRollTest(ensureSheetStructure(createDefaultPlayerSheet()), [6, 6, 6]);
  return out;
})()`);
check('lê do texto: "3 sucessos imediatos" = 3, "1 sucesso" = 1, sem menção = 1', JSON.stringify(sp.parse) === '[3,1,1]', sp.parse);
check('cura que vale 3 sucessos: +3, HP fica 0', JSON.stringify(sp.cura3) === '[0,3]', sp);
check('segunda cura de 3 passa de 5: estabiliza já com o HP dela', JSON.stringify(sp.cura3b) === '[9,0,""]', sp.cura3b);
check('multiplayer: cura sem HP (ex.: Remover Dor) ainda dá o sucesso', sp.semHpOk === 1, sp);
check('multiplayer: a cura leva os sucessos da habilidade', sp.mp3 === 3, sp.mp3);
check('teste de morte: total 11 exato = sucesso', sp.passa && sp.passa.ok && sp.passa.total === 11 && sp.passaOk === 1, sp.passa);
check('teste de morte: falha soma 1 falha', sp.falha && !sp.falha.ok && sp.falhaF === 1, sp.falha);
check('teste de morte: crítico (18) vale só 1 sucesso', sp.criticoOk === 2, sp.criticoOk);
check('teste de morte: 5º sucesso estabiliza', sp.estab === 'stable', sp.estab);
check('teste de morte: não rola em quem está de pé', sp.emPe === null, sp.emPe);
const btn = await ev(`(async () => { playerSheet.vitals.hpMax = 40; playerSheet.vitals.hpCur = 5; bwDeathReset(playerSheet.vitals); renderCharacterSheetView(); await new Promise(r => setTimeout(r, 80)); adjustSheetVital('hp', -5); await new Promise(r => setTimeout(r, 50)); const b = document.querySelector('#sheet-death-door [onclick="sheetDeathRoll()"]'); if (!b) return null; b.click(); return (playerSheet.vitals.deathSuccess || 0) + (playerSheet.vitals.deathFail || 0); })()`);
check('ficha: botão 🎲 Teste de morte rola e marca 1 resultado', btn === 1, btn);

await app.finish();
