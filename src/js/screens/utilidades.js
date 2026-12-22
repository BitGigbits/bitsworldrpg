// =========================================================================
// PEÇAS PEQUENAS COMPARTILHADAS (regras em legacy/qol.js)
//   BW.telas.utilidades.desfazer()   botões ↶ Desfazer / ↷ (Ficha e Mesa)
//   BW.telas.utilidades.lembrete(st) aviso de backup no canto (#bw-backup-reminder)
// Ações: util.desfazer, util.refazer, util.backup, util.adiar, util.semLembrete
// =========================================================================
(() => {
  const { html } = BW.ui;
  const U = BW.telas.utilidades = {};

  U.desfazer = () => html`<span class="util-desfazer">
    <button type="button" class="btn btn--pequeno" data-undo-btn="undo" data-acao="util.desfazer" ${undoState.stack.length ? '' : 'disabled'} title="Desfazer a última alteração da ficha (Ctrl+Z)">↶ <span class="util-desfazer__texto">Desfazer</span> <em>${undoState.stack.length || ''}</em></button>
    <button type="button" class="btn btn--pequeno" data-undo-btn="redo" data-acao="util.refazer" ${undoState.redo.length ? '' : 'disabled'} title="Refazer (Ctrl+Y)" aria-label="Refazer">↷ <em>${undoState.redo.length || ''}</em></button>
  </span>`;

  U.lembrete = st => html`
    <b class="util-lembrete__titulo">${BW.ui.icone('salvar')} ${st.days === null ? 'Você ainda não fez um backup completo' : `Faz ${st.days} dia(s) sem backup`}</b>
    <p class="util-lembrete__texto">Suas fichas ficam só neste navegador. Um backup protege contra limpeza de dados ou troca de computador.</p>
    <div class="util-lembrete__botoes">
      <button type="button" class="btn btn--pequeno btn--primario" data-acao="util.backup">Baixar backup agora</button>
      <button type="button" class="btn btn--pequeno" data-acao="util.adiar">Amanhã</button>
      <button type="button" class="btn btn--pequeno btn--icone" data-acao="util.semLembrete" title="Desligar o lembrete (dá para religar no Menu)" aria-label="Desligar o lembrete">${BW.ui.icone('sinoMudo')}</button>
    </div>`;

  const A = BW.ui.acao;
  A('util.desfazer', () => undoSheet());
  A('util.refazer', () => redoSheet());
  A('util.backup', () => downloadFullBackup());
  A('util.adiar', () => snoozeBackupReminder());
  A('util.semLembrete', () => { setBackupInterval(0); hideBackupReminder(); });
})();
