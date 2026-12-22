// =========================================================================
// PAINÉIS DO MENU (padrão .modal por BW.ui.janela)
//   BW.telas.paineis.info(titulo, corpo)   janela genérica #bw-info-modal (corpo em #bw-info-body)
//   BW.telas.paineis.validador()           Validador de Ficha (#bw-val-modal)
//   BW.telas.paineis.seloValidador(s, cls) botão 🩺 Validar com o selo (barra da Ficha)
//   BW.telas.paineis.problemas(s)          erros + atenções da ficha (Validar sai do menu quando > 0)
//   BW.telas.paineis.diagnostico()         corpo do Diagnóstico
//   BW.telas.paineis.acessibilidade()      corpo das preferências de acessibilidade
//   BW.telas.paineis.livro()               corpo da Atualização do Livro
//   BW.telas.paineis.mecanicas(lista)      corpo de Verificar Mecânicas
// Regras: legacy/validator.js, diag.js, a11y.js, bookupdate.js, mechanics.js.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const J = BW.ui.janela;
  const P = BW.telas.paineis = {};

  // ------------------------------------------------------------------ janela genérica
  P.info = (titulo, corpo) => J.abrir('bw-info-modal', {
    titulo,
    aoFechar: () => closeBwInfoModal(),
    corpo: html`<div id="bw-info-body" class="painel-info">${corpo}</div>`
  });
  const trocarCorpo = corpo => { const el = document.getElementById('bw-info-body'); if (el) el.innerHTML = String(corpo); };
  P.trocarCorpo = trocarCorpo;

  // ------------------------------------------------------------------ Validador
  P.problemas = s => { const c = validatorCounts(validateSheet(s)); return c.error + c.warn; };
  P.seloValidador = (s, cls = '') => {
    const c = validatorCounts(validateSheet(s));
    const ruins = c.error + c.warn;
    const tom = c.error ? 'ruim' : ruins ? 'aviso' : 'bom';
    return html`<button type="button" class="btn btn--pequeno val-botao${cls ? ' ' + cls : ''}" data-tom="${tom}" data-acao="val.abrir" title="Validar a ficha: ${c.error} erro(s), ${c.warn} atenção, ${c.info} pendente(s)">${BW.ui.icone('validar')} Validar${ruins ? html` <span class="val-selo" data-tom="${c.error ? 'ruim' : 'aviso'}">${ruins}</span>` : c.info ? html` <span class="val-selo" data-tom="info">${c.info}</span>` : ' ✓'}</button>`;
  };

  P.validador = () => {
    const { sheet, active } = validatorTargetSheet();
    const problemas = validateSheet(sheet);
    const n = validatorCounts(problemas);
    validatorFixes = [];
    const ordem = { error: 0, warn: 1, info: 2 };
    problemas.sort((a, b) => ordem[a.sev] - ordem[b.sev]);
    const TOM = { error: 'ruim', warn: 'aviso', info: 'info' };
    J.abrir('bw-val-modal', {
      icone: '🩺',
      titulo: 'Validador de ficha',
      tamanho: 'larga',
      aoFechar: () => closeSheetValidator(),
      faixa: html`<div class="val-faixa">
        <select class="entrada entrada--mini" data-acao-mudar="val.ficha" aria-label="Ficha a validar">
          ${sheetsStore.sheets.map(sl => html`<option value="${sl.id}" ${sl.id === validatorSlotId ? 'selected' : ''}>${sl.data?.info?.name || 'Sem nome'} (Nv ${sl.data?.info?.level || 1})${sl.id === sheetsStore.activeId ? ' · ativa' : ''}</option>`)}
        </select>
        <span class="val-conta" data-tom="ruim">${BW.ui.icone('proibido')} ${n.error} erro(s)</span>
        <span class="val-conta" data-tom="aviso">${BW.ui.icone('alerta')} ${n.warn} atenção</span>
        <span class="val-conta" data-tom="info">${BW.ui.icone('ideia')} ${n.info} pendente(s)</span>
      </div>`,
      corpo: problemas.length ? html`<ul class="val-lista">${problemas.map(it => {
        const sev = VALIDATOR_SEV[it.sev];
        let corrigir = '';
        if (it.fix) { validatorFixes.push(it.fix); corrigir = html`<button type="button" class="btn btn--pequeno btn--primario" data-acao="val.corrigir" data-arg="${validatorFixes.length - 1}">${BW.ui.icone('engrenagem')} ${it.fix.label}</button>`; }
        return html`<li class="val-item" data-tom="${TOM[it.sev]}">
          <span class="val-item__icone" aria-label="${sev.label}">${sev.icon}</span>
          <div class="val-item__textos"><small>${it.area}</small><p>${it.msg}</p></div>
          <span class="val-item__botoes">${corrigir}${active && it.goto ? html`<button type="button" class="btn btn--pequeno" data-acao="val.ir" data-arg="${it.goto}">Ir ➜</button>` : ''}</span>
        </li>`;
      })}</ul>` : html`<p class="painel-ok">${BW.ui.icone('ok')} Tudo certo com esta ficha!</p>`,
      rodape: html`<p class="loja-nota">Erro = contra a regra · Atenção = provável problema · Pendente = algo para fazer (subir de nível, gastar pontos...). O validador não altera nada sem você clicar em 🔧.</p>`
    });
  };

  // ------------------------------------------------------------------ Diagnóstico
  P.diagnostico = () => {
    const nivel = { erro: '❌', aviso: '⚠️', info: 'ℹ️' };
    const quando = iso => { try { return new Date(iso).toLocaleString('pt-BR'); } catch (e) { return iso; } };
    return html`
      <p class="painel-texto">Falhas que o app encontrou e contornou sozinho. Se algo estranho acontecer, use <strong>${BW.ui.icone('lista')} Copiar relatório</strong> e mande para quem cuida do app.</p>
      <div class="painel-botoes">
        <button type="button" class="btn btn--pequeno" data-acao="diag.copiar">${BW.ui.icone('lista')} Copiar relatório</button>
        <button type="button" class="btn btn--pequeno btn--perigo" data-acao="diag.limpar">${BW.ui.icone('lixo')} Limpar</button>
      </div>
      ${bwDiagEntries.length ? html`<ul class="painel-lista">${bwDiagEntries.map(e => html`<li data-tom="${e.level === 'erro' ? 'ruim' : e.level === 'aviso' ? 'aviso' : 'info'}">
        <div><span aria-hidden="true">${nivel[e.level] || '•'}</span> <strong>${e.area}</strong>: ${e.msg}${e.count > 1 ? html` <em>(${e.count}×)</em>` : ''}</div>
        <small>${quando(e.last)}</small>
        ${e.detail ? html`<details><summary>Detalhes técnicos</summary><pre>${e.detail}</pre></details>` : ''}
      </li>`)}</ul>` : html`<p class="painel-ok">${BW.ui.icone('ok')} Nenhuma falha registrada.</p>`}`;
  };

  // ------------------------------------------------------------------ Acessibilidade
  P.acessibilidade = () => {
    const p = bwA11yPrefs;
    const marca = (chave, rotulo, dica) => html`<label class="painel-marca">
      <input type="checkbox" ${p[chave] ? 'checked' : ''} data-acao-mudar="a11y.marca" data-arg="${chave}">
      <span><strong>${BW.ui.rotulo(rotulo)}</strong><small>${dica}</small></span>
    </label>`;
    return html`<div id="bw-a11y-panel" class="painel-a11y">
      <fieldset class="painel-grupo">
        <legend>${BW.ui.rotulo('🔠 Tamanho do texto e da tela')}</legend>
        <div class="painel-botoes" role="group" aria-label="Tamanho">
          ${[90, 100, 115, 130, 150].map(z => html`<button type="button" class="btn btn--pequeno ${Number(p.zoom) === z ? 'btn--primario' : ''}" data-acao="a11y.zoom" data-arg="${z}" aria-pressed="${Number(p.zoom) === z ? 'true' : 'false'}">${z}%</button>`)}
        </div>
      </fieldset>
      ${marca('contrast', '🌓 Alto contraste', 'Textos claros mais fortes, bordas visíveis e textos pequenos maiores.')}
      ${marca('motion', '🐢 Menos animação', 'Desliga transições e animações (também segue a preferência do sistema).')}
      ${marca('underline', '🔗 Sublinhar links e botões de texto', 'Facilita achar o que é clicável sem depender da cor.')}
      <p class="painel-texto painel-texto--pe">Teclado: <kbd>Tab</kbd> anda pelos controles, <kbd>Enter</kbd> ou <kbd>Espaço</kbd> ativa, <kbd>Esc</kbd> fecha janelas. O primeiro <kbd>Tab</kbd> da página oferece "Pular para o conteúdo".</p>
    </div>`;
  };

  // ------------------------------------------------------------------ Atualização do Livro
  const comparar = c => {
    const chaves = ['title', 'summary', 'subtitle', 'badge', 'stats', 'lore', 'skillChoiceNote'];
    const linhas = chaves.filter(k => bwStableString(c.userItem?.[k]) !== bwStableString(c.defItem?.[k])).map(k => html`<div class="painel-comparar">
      <div><b>${BOOK_FIELD_LABELS[k] || k} — seu livro</b><pre>${String(c.userItem?.[k] || '—')}</pre></div>
      <div><b>${BOOK_FIELD_LABELS[k] || k} — padrão</b><pre>${String(c.defItem?.[k] || '—')}</pre></div>
    </div>`);
    const outros = c.fields.filter(f => !chaves.map(k => BOOK_FIELD_LABELS[k]).includes(f));
    return html`${linhas}${outros.length ? html`<p class="painel-texto">Também muda: ${outros.join(', ')} (não mostrado aqui).</p>` : ''}`;
  };

  P.livro = () => {
    const st = bookUpdateState;
    const def = getBookUpdateDefault();
    const TIPO = {
      new: ['🆕 Novo no livro padrão', 'bom'],
      update: ['🔄 Atualizado no padrão (você não tinha mexido)', 'info'],
      removed: ['🗑️ Tirado do livro padrão (você não tinha mexido)', 'ruim'],
      conflict: ['⚠️ Conflito: o padrão mudou e você também editou', 'aviso'],
      differs: ['❔ Diferente do livro padrão', '']
    };
    const revSua = Number(appData.bookRevision) || 0;
    const revPadrao = Number(def?.bookRevision) || 0;
    if (!st.changes.length) return html`<p class="painel-ok">${BW.ui.icone('ok')} Seu livro está em dia com o livro padrão deste arquivo (revisão ${revPadrao}).</p>`;
    const grupos = Object.keys(TIPO).map(t => ({ t, lista: st.changes.map((c, i) => ({ c, i })).filter(x => x.c.type === t) })).filter(g => g.lista.length);
    const tituloDe = c => (c.restricted && !isGMMode ? '🔒 Item de capítulo do Mestre' : c.title);
    const capitulo = id => (appData.sections.find(s => s.id === id) || def.sections.find(s => s.id === id) || {}).title || id;
    return html`
      <p class="painel-texto">Este arquivo traz o livro padrão <strong>revisão ${revPadrao}</strong>${revSua ? ` (seu livro veio da revisão ${revSua})` : ''}. Marque o que quer trazer para o seu livro. O que você escreveu e o padrão não mudou fica como está.</p>
      ${!appData.bookBase ? html`<p class="painel-texto" data-tom="aviso">Primeira comparação: não dá para saber o que foi editado por você. Os itens diferentes vêm desmarcados; confira os campos antes de marcar.</p>` : ''}
      <div class="painel-botoes">
        <button type="button" class="btn btn--pequeno" data-acao="livroAtt.todos" data-arg="1">${BW.ui.icone('ok')} Marcar todos</button>
        <button type="button" class="btn btn--pequeno" data-acao="livroAtt.todos" data-arg="0">⬜ Desmarcar todos</button>
      </div>
      ${grupos.map(g => html`<fieldset class="painel-grupo" data-tom="${TIPO[g.t][1]}">
        <legend>${BW.ui.rotulo(`${TIPO[g.t][0]} (${g.lista.length})`)}</legend>
        ${g.lista.map(({ c, i }) => html`<div class="painel-mudanca">
          <label class="painel-marca">
            <input type="checkbox" ${c.checked ? 'checked' : ''} data-acao-mudar="livroAtt.marca" data-arg="${i}">
            <span><strong>${tituloDe(c)}</strong> <small>— ${capitulo(c.secId)}</small>${c.fields.length ? html`<small class="painel-campos">Muda: ${c.fields.join(', ')}</small>` : ''}</span>
          </label>
          ${(c.type === 'conflict' || c.type === 'differs') && !(c.restricted && !isGMMode) ? html`<details><summary>Ver as duas versões</summary>${comparar(c)}</details>` : ''}
        </div>`)}
      </fieldset>`)}
      <div class="painel-botoes painel-botoes--pe">
        <button type="button" class="btn btn--primario" data-acao="livroAtt.aplicar">${BW.ui.icone('ok')} Aplicar marcados</button>
        <button type="button" class="btn" data-acao="livroAtt.adiar" title="Não abre sozinho de novo até o livro padrão mudar; continua no Menu">${BW.ui.icone('proximo')} Agora não</button>
        <button type="button" class="btn btn--perigo" data-acao="livroAtt.ignorar" title="Fica com o seu livro e não pergunta mais sobre estas mudanças">${BW.ui.icone('proibido')} Ignorar estas mudanças</button>
      </div>`;
  };

  // ------------------------------------------------------------------ Verificar Mecânicas
  P.mecanicas = lista => html`
    <p class="painel-texto">Procura textos com cara de regra (ex.: "+1 HP por nível", "Imunidade a…") que não têm o efeito mecânico correspondente. Abra o item e use "⚙️ Mecânica" no editor.</p>
    ${lista.length ? html`<ul class="painel-lista">${lista.map(f => html`<li data-tom="aviso">
      <div><strong>${f.title}</strong> <em>${f.where}</em></div>
      <p>${f.msg}</p>
      ${isGMMode ? html`<button type="button" class="btn btn--pequeno" data-acao="mec.abrir" data-arg="${f.sectionId}|${f.itemId}">${BW.ui.icone('lapis')} Abrir no editor</button>` : ''}
    </li>`)}</ul>` : html`<p class="painel-ok">${BW.ui.icone('ok')} Nenhum texto de regra sem mecânica encontrado.</p>`}`;

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('val.abrir', () => openSheetValidator());
  A('val.ficha', (_, el) => { validatorSlotId = el.value; renderSheetValidator(); });
  A('val.corrigir', i => runValidatorFix(Number(i)));
  A('val.ir', alvo => { closeSheetValidator(); if (currentView !== 'SHEET') openCharacterSheetView(); setTimeout(() => scrollSheetSection(alvo), 60); });
  A('diag.copiar', () => copyDiagnosticsReport());
  A('diag.limpar', () => clearDiagnostics());
  A('a11y.zoom', z => setA11yPref('zoom', Number(z)));
  A('a11y.marca', (chave, el) => setA11yPref(chave, el.checked));
  A('livroAtt.todos', v => bookUpdateSelectAll(v === '1'));
  A('livroAtt.marca', (i, el) => { bookUpdateState.changes[Number(i)].checked = el.checked; });
  A('livroAtt.aplicar', () => applyBookUpdate());
  A('livroAtt.adiar', () => snoozeBookUpdate());
  A('livroAtt.ignorar', () => ignoreBookUpdate());
  A('mec.abrir', arg => { const [sec, item] = arg.split('|'); closeBwInfoModal(); openEditorModal(sec, item); });
})();
