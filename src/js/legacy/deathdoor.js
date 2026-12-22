// =========================================================================
// PORTA DA MORTE AUTOMÁTICA (livro, regra 11.5)
// Chamado depois de cada mudança de HP por dano ou cura (ficha e Modo Mesa).
// Digitar o HP direto na caixa continua sendo ajuste livre do Mestre.
//
// vitals.deathState:
//   ''         de pé (HP > 0)
//   'down'     inconsciente na Porta da Morte (testes de Fortitude dif. 11)
//   'fighting' escolheu Continuar Lutando a 0 HP
//   'stable'   desmaiado estabilizado (sem testes); qualquer cura traz de volta
//   'dead'     5 falhas
// vitals.deathFallExtra: falhas que o golpe da queda somou (devolvidas se escolher Continuar Lutando)
// vitals.deathCanChoose: acabou de cair e ainda pode escolher Continuar Lutando
// =========================================================================
const DEATH_DOOR_MAX = 5;

// Golpe que leva a 0 HP: > 50% do HP máximo = +3 falhas; > 25% = +2
function bwDeathFallExtra(dmg, hpMax) { return BW.core.quedaPortaDaMorte(dmg, hpMax); }

function bwDeathReset(v) {
  v.deathSuccess = 0;
  v.deathFail = 0;
  v.deathState = '';
  v.deathFallExtra = 0;
  v.deathCanChoose = false;
}

// Acerta o estado a partir do HP e dos contadores (também depois de editar os contadores à mão)
function bwDeathSync(sheet) {
  const v = sheet && sheet.vitals;
  if (!v) return '';
  if ((Number(v.hpCur) || 0) > 0) {
    if (v.deathState) bwDeathReset(v);
    return '';
  }
  if ((Number(v.deathFail) || 0) >= DEATH_DOOR_MAX) v.deathState = 'dead';
  else if (v.deathState === 'dead') v.deathState = 'down';
  if (!v.deathState) v.deathState = 'down';
  if (v.deathState === 'down' && (Number(v.deathSuccess) || 0) >= DEATH_DOOR_MAX) { v.deathState = 'stable'; v.deathCanChoose = false; }
  return v.deathState;
}

// Quantos sucessos uma cura vale na Porta da Morte, lido do texto da habilidade:
// "Porta da Morte: Conta como 3 sucessos imediatos" • "(1 sucesso na Porta da Morte)". Sem menção = 1.
function bwDeathHealSuccesses(text) {
  const t = String(text || '');
  const m = t.match(/porta da morte[^.\n]{0,40}?(\d+)\s+sucessos?/i) || t.match(/(\d+)\s+sucessos?[^.\n]{0,40}?porta da morte/i);
  return m ? Math.max(0, Math.min(DEATH_DOOR_MAX, Number(m[1]))) : 1;
}

// before = HP antes da mudança; amount = negativo (dano) ou positivo (cura) já aplicado em vitals.hpCur.
// opts.successes: quantos sucessos a cura vale em quem está caído (padrão 1; ver bwDeathHealSuccesses).
// Pode mexer em vitals.hpCur (cura em quem está caído só vale como sucesso). Devolve a mensagem ('' = nada a dizer).
function bwDeathAfterHpChange(sheet, before, amount, opts = {}) {
  const v = sheet && sheet.vitals;
  const healSucc = opts.successes === undefined || opts.successes === null ? 1 : Math.max(0, Number(opts.successes) || 0);
  if (!v || (!amount && !(amount === 0 && opts.successes > 0))) return '';
  before = Number(before) || 0;
  const after = Number(v.hpCur) || 0;
  const max = Number(v.hpMax) || 0;
  const st = before > 0 ? '' : (v.deathState || 'down');
  const fails = () => Number(v.deathFail) || 0;
  const succ = () => Number(v.deathSuccess) || 0;
  const deadMsg = () => (fails() >= DEATH_DOOR_MAX ? (v.deathState = 'dead', ' ☠️ 5 falhas: morreu.') : '');
  let msg = '';

  if (amount < 0) {
    const dmg = -amount;
    if (before > 0 && after <= 0) {
      const extra = bwDeathFallExtra(dmg, max);
      v.deathSuccess = 0;
      v.deathFail = Math.min(DEATH_DOOR_MAX, extra);
      v.deathState = 'down';
      v.deathFallExtra = extra;
      v.deathCanChoose = true;
      msg = extra
        ? `💀 Caiu na Porta da Morte com ${extra} falhas (golpe de ${Math.round(dmg / max * 100)}% do HP máx.).`
        : '💀 Caiu na Porta da Morte.';
    } else if (before <= 0 && st !== 'dead') {
      v.deathCanChoose = false;
      if (st === 'fighting') {
        v.deathState = 'down';
        v.deathFail = Math.max(fails(), 3);
        msg = '💀 Continuou lutando e levou outro golpe: cai inconsciente com 3 falhas e uma Sequela grave.' + deadMsg();
      } else {
        v.deathState = 'down';
        v.deathFail = Math.min(DEATH_DOOR_MAX, fails() + 1);
        msg = `💀 Golpe na Porta da Morte: +1 falha (${fails()}/5).` + deadMsg();
      }
    }
  } else if (before <= 0) {
    if (st === 'dead') { v.hpCur = 0; msg = '☠️ Morto: a cura não faz efeito.'; }
    else if (st === 'fighting' || st === 'stable') {
      if (after > 0) { bwDeathReset(v); msg = st === 'stable' ? `💚 A cura trouxe de volta quem estava desmaiado: ${after} HP.` : `💚 De pé de novo com ${after} HP.`; }
    } else if (healSucc > 0) {
      v.deathCanChoose = false;
      v.deathSuccess = Math.min(DEATH_DOOR_MAX, succ() + healSucc);
      if (succ() >= DEATH_DOOR_MAX && after > 0) { bwDeathReset(v); msg = `💚 A cura deu o 5º sucesso: estabilizou já com ${after} HP e pode voltar ao combate!`; }
      else if (succ() >= DEATH_DOOR_MAX) { v.hpCur = 0; v.deathState = 'stable'; msg = '💚 5 sucessos: estabilizado (desmaiado). Uma cura o traz de volta.'; }
      else { v.hpCur = 0; msg = `💚 Cura na Porta da Morte: +${healSucc} sucesso${healSucc > 1 ? 's' : ''} (${succ()}/5).`; }
    } else v.hpCur = 0;
  }
  if (typeof playerSheet !== 'undefined' && sheet === playerSheet) setTimeout(bwDeathRefreshSheetBox, 0);
  return msg;
}

// Congelado a 0 HP: o Mestre escolhe. 'membro' anota a Sequela e segue a Porta da Morte; 'morte' = morto na hora.
function bwFrozenAtZero(sheet, escolha, efeito = 'Congelado') {
  const v = sheet && sheet.vitals;
  if (!v || (Number(v.hpCur) || 0) > 0) return '';
  if (escolha === 'morte') {
    v.deathFail = DEATH_DOOR_MAX;
    v.deathState = 'dead';
    v.deathCanChoose = false;
    return `☠️ ${efeito} a 0 HP: morte instantânea.`;
  }
  if (escolha === 'membro') {
    const nota = `Sequela: perdeu um membro (${efeito} a 0 HP, nível ${Number(sheet.info?.level) || 1}).`;
    sheet.notes = (String(sheet.notes || '').trim() ? String(sheet.notes).replace(/\s+$/, '') + '\n' : '') + nota;
    return `🦴 ${efeito} a 0 HP: perdeu um membro (anotado em Sequelas). Segue na Porta da Morte.`;
  }
  return '';
}

// Continuar Lutando a 0 HP: devolve as falhas que o golpe da queda somou
function bwDeathKeepFighting(sheet) {
  const v = sheet && sheet.vitals;
  if (!v || (Number(v.hpCur) || 0) > 0 || !v.deathCanChoose || v.deathState !== 'down') return false;
  v.deathFail = Math.max(0, (Number(v.deathFail) || 0) - (Number(v.deathFallExtra) || 0));
  v.deathSuccess = 0;
  v.deathFallExtra = 0;
  v.deathCanChoose = false;
  v.deathState = 'fighting';
  return true;
}

// Fim do combate: quem estava Continuando a Lutar desmaia já estabilizado
function bwDeathCombatEnd(sheet) {
  const v = sheet && sheet.vitals;
  if (!v || (Number(v.hpCur) || 0) > 0) return '';
  v.deathCanChoose = false;
  if (v.deathState === 'fighting') { v.deathState = 'stable'; return '😵 O combate acabou: desmaiou estabilizado. Uma cura o traz de volta.'; }
  return '';
}

// Teste de morte: 3d6 + mod. de VIT + Fortitude contra dif. 11 (≥ 11 = sucesso). Críticos não têm efeito especial.
// dice: opcional (testes); senão rola. Devolve null se não estiver caído.
function bwDeathRollTest(sheet, dice = null) {
  const v = sheet && sheet.vitals;
  if (!v || bwDeathSync(sheet) !== 'down') return null;
  const d = Array.isArray(dice) && dice.length === 3 ? dice.map(Number) : BW.core.sorteio.r3d6();
  const mod = calcBitsWorldModifier(Number(sheet.attributes?.VIT ?? 5));
  const fort = Number(((sheet.competencies || []).find(c => /^fortitude$/i.test(String(c.name || '').trim())) || {}).level) || 0;
  const total = d[0] + d[1] + d[2] + mod + fort;
  const ok = total >= 11;
  if (ok) v.deathSuccess = Math.min(DEATH_DOOR_MAX, (Number(v.deathSuccess) || 0) + 1);
  else v.deathFail = Math.min(DEATH_DOOR_MAX, (Number(v.deathFail) || 0) + 1);
  v.deathCanChoose = false;
  const st = bwDeathSync(sheet);
  const tail = st === 'stable' ? ' 5 sucessos: estabilizado!' : st === 'dead' ? ' ☠️ 5 falhas: morreu.' : '';
  const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
  const msg = `🎲 Teste de morte: ${d.join('+')} ${sign(mod)} (VIT)${fort ? ` ${sign(fort)} (Fortitude)` : ''} = ${total} vs 11 → ${ok ? 'sucesso' : 'falha'} (${Number(v.deathSuccess) || 0}✔ / ${Number(v.deathFail) || 0}✘).${tail}`;
  return { dice: d, mod, fort, total, ok, state: st, msg };
}

// ------------------------------------------------------------------ caixa da ficha
// Desenho v1.0 (estilo: screens/ficha.css, .morte-*); ações morte.* no fim deste arquivo
function bwDeathBoxInner(s) {
  const { html } = BW.ui;
  const v = s.vitals;
  const st = bwDeathSync(s);
  const estado = {
    down: ['ruim', 'Inconsciente'],
    fighting: ['aviso', '⚔️ Continuando a lutar a 0 HP'],
    stable: ['bom', '😵 Desmaiado, estabilizado'],
    dead: ['morto', '☠️ Morto']
  }[st] || ['', 'de pé'];
  const botao = (acao, texto, dica, tom) => html`<button type="button" class="btn btn--pequeno morte-botao" data-tom="${tom}" data-acao="${acao}" title="${dica}">${texto}</button>`;
  const acoes = [
    st === 'down' ? botao('morte.teste', '🎲 Teste de morte', '3d6 + VIT + Fortitude contra dificuldade 11 (11 ou mais = sucesso).', 'ruim') : '',
    st === 'down' && v.deathCanChoose ? botao('morte.lutar', '⚔️ Continuar Lutando', 'Age normalmente a 0 HP. Outro golpe: cai com 3 falhas e uma Sequela grave. As falhas do golpe da queda são devolvidas.', 'aviso') : '',
    st === 'fighting' ? botao('morte.fim', '🏁 Fim do combate', 'Combate acabou com você de pé: desmaia estabilizado e uma cura o traz de volta.', '') : ''
  ].filter(Boolean);
  const contador = (campo, rotulo, tom, valor) => html`<label class="morte-conta" data-tom="${tom}">${rotulo}
    <input type="number" min="0" max="5" value="${Number(valor) || 0}" class="entrada entrada--mini entrada--num" data-acao-digitar="morte.conta" data-acao-mudar="morte.contaFim" data-arg="${campo}">/5</label>`;
  return String(html`
    <span class="morte-titulo" title="Ao cair: golpe acima de 25% do HP máx. = +2 falhas; acima de 50% = +3 falhas (Continuar Lutando: 3 falhas, não soma).&#10;Golpe = +1 falha; Cura = +1 sucesso. A cura que dá o 5º sucesso já cura o HP e o alvo pode voltar ao combate.&#10;Continuar Lutando: se o combate acabar com você de pé, desmaia estabilizado e uma cura o traz de volta.&#10;Os botões −/+ de HP aplicam isso sozinhos; digitar o HP na caixa é ajuste livre.">💀 Porta da Morte (Dif. 11) ⓘ</span>
    <b class="morte-estado" data-tom="${estado[0]}">${estado[1]}</b>
    ${acoes.length ? html`<span class="morte-acoes">${acoes}</span>` : ''}
    <span class="morte-contas">
      ${contador('deathSuccess', 'Sucessos', 'bom', v.deathSuccess)}
      ${contador('deathFail', 'Falhas', 'ruim', v.deathFail)}
    </span>`);
}

function bwDeathRefreshSheetBox() {
  const box = document.getElementById('sheet-death-door');
  if (box && typeof playerSheet !== 'undefined' && playerSheet) box.innerHTML = bwDeathBoxInner(playerSheet);
}

function sheetDeathRoll() {
  const r = bwDeathRollTest(playerSheet);
  if (!r) return;
  savePlayerSheet();
  bwDeathRefreshSheetBox();
  showToast(r.msg, r.ok ? 'success' : 'warning');
}

function sheetDeathKeepFighting() {
  if (!bwDeathKeepFighting(playerSheet)) return;
  savePlayerSheet();
  bwDeathRefreshSheetBox();
  showToast('⚔️ Continuando a lutar a 0 HP. Outro golpe: cai com 3 falhas e uma Sequela grave.', 'warning');
}

function sheetDeathCombatEnd() {
  const msg = bwDeathCombatEnd(playerSheet);
  if (!msg) return;
  savePlayerSheet();
  bwDeathRefreshSheetBox();
  showToast(msg, 'info');
}

// ------------------------------------------------------------------ ações da caixa (data-acao)
BW.ui.acao('morte.teste', () => sheetDeathRoll());
BW.ui.acao('morte.lutar', () => sheetDeathKeepFighting());
BW.ui.acao('morte.fim', () => sheetDeathCombatEnd());
BW.ui.acao('morte.conta', (campo, el) => updateSheetField(`vitals.${campo}`, Number(el.value)));
BW.ui.acao('morte.contaFim', () => { bwDeathSync(playerSheet); savePlayerSheet(); bwRenderWhenIdle(bwDeathRefreshSheetBox); });
