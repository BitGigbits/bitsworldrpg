// =========================================================================
// JANELAS DA FICHA (padrão .modal, por BW.ui.janela)
//   BW.telas.janelasFicha.fichas()        Fichas Salvas (#sheets-manager-modal)
//   BW.telas.janelasFicha.corpoFichas()   só a lista (#sheets-manager-body)
//   BW.telas.janelasFicha.troca(linhas, restam)   troca de skill pela reserva (#skill-swap-modal)
//   BW.telas.janelasFicha.enquadrar(opcoes)       enquadrar imagem (#image-framer-modal)
//
// Regras: legacy/sheet.js (slots, troca de skills) e legacy/ui.js (enquadramento:
// framerState, updateImageFramer, confirmImageFramer).
// =========================================================================
(() => {
  const { html } = BW.ui;
  const J = BW.ui.janela;
  const T = BW.telas.janelasFicha = {};

  // ------------------------------------------------------------------ Fichas Salvas
  T.corpoFichas = () => html`<ul class="jf-fichas">${sheetsStore.sheets.map(slot => {
    const sh = slot.data;
    const ativa = slot.id === sheetsStore.activeId;
    const nome = sh.info?.name?.trim() || 'Personagem sem nome';
    const meta = [sh.info?.race, sh.info?.mainClass, `Nv ${sh.info?.level || 1}`].filter(Boolean).join(' · ');
    const retrato = sanitizeImageSrc(sh.portrait);
    return html`<li class="jf-ficha ${ativa ? 'is-ativa' : ''}">
      <span class="jf-ficha__retrato">${retrato ? html`<img src="${retrato}" alt="">` : '🧙'}</span>
      <span class="jf-ficha__textos"><b>${nome}${ativa ? html` <em class="jf-selo">ATIVA</em>` : ''}</b><small>${meta}</small></span>
      <span class="jf-ficha__botoes">
        ${ativa ? '' : html`<button type="button" class="btn btn--pequeno btn--primario" data-acao="jf.abrir" data-arg="${slot.id}">Abrir</button>`}
        <button type="button" class="btn btn--pequeno" data-acao="jf.duplicar" data-arg="${slot.id}" title="Duplicar ficha">${BW.ui.icone('lista')} Duplicar</button>
        ${sheetsStore.sheets.length > 1 ? html`<button type="button" class="btn btn--pequeno btn--icone btn--perigo" data-acao="jf.excluir" data-arg="${slot.id}" aria-label="Excluir ${nome}" title="Excluir ficha">${BW.ui.icone('lixo')}</button>` : ''}
      </span>
    </li>`;
  })}</ul>`;

  T.fichas = () => J.abrir('sheets-manager-modal', {
    icone: '🗂️',
    titulo: 'Fichas salvas',
    sub: 'Alterne, duplique ou crie fichas de personagens e NPCs (ficam neste navegador)',
    corpo: html`<div id="sheets-manager-body" class="jf-corpo">${T.corpoFichas()}</div>`,
    rodape: html`<button type="button" class="btn btn--primario" data-acao="jf.nova">＋ Criar ficha em branco</button>
      <button type="button" class="btn" data-acao="janela.fechar" data-arg="sheets-manager-modal">Fechar</button>`
  });

  // ------------------------------------------------------------------ troca de skills (Descanso Longo)
  T.troca = (linhas, restam) => J.abrir('skill-swap-modal', {
    icone: '🧠',
    titulo: 'Trocar skills pela reserva',
    sub: 'Descanso Longo',
    tamanho: 'estreita',
    corpo: html`<p class="modal__texto">Marque os slots que vão trocar. A skill atual vira a reserva daquele slot (dá para destrocar em outro Descanso Longo). Magias: <strong>${restam} de ${SLOT_SWAP_SPELL_LIMIT}</strong> trocas restantes neste nível.</p>
      <div class="jf-trocas">${linhas.map(({ listKey, i, slot }) => html`<label class="jf-troca">
        <input type="checkbox" data-swap="${listKey}:${i}" data-kind="${listKey === 'spells' ? 'spell' : 'tech'}" data-acao-mudar="jf.trocaMarcar">
        <span class="jf-troca__tipo">${BW.ui.icone('orbe')} #${i + 1} · Rank ${slot.rank || 'E'}</span>
        <span class="jf-troca__nomes"><b>${slot.name || '(vazio)'}</b> ⇄ <b class="jf-troca__reserva">${slot.reserve.name}</b></span>
      </label>`)}</div>`,
    rodape: html`<button type="button" class="btn" data-acao="janela.fechar" data-arg="skill-swap-modal">Não trocar nada</button>
      <button type="button" class="btn btn--primario" data-acao="jf.trocar">${BW.ui.icone('ok')} Trocar marcadas</button>`
  });

  // ------------------------------------------------------------------ enquadrar imagem
  T.enquadrar = ({ titulo, src, aspecto }) => {
    const faixa = (id, rotulo, min, max, passo, campo) => html`<label class="campo">
      <span class="campo__rotulo">${rotulo} <strong id="${id}-val"></strong></span>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${passo}" data-acao-digitar="jf.enquadrar" data-arg="${campo}">
    </label>`;
    return J.abrir('image-framer-modal', {
      icone: '🎯',
      titulo,
      aoFechar: () => closeImageFramer(),
      corpo: html`<p class="modal__texto">Arraste a imagem para escolher a área que aparece. A rodinha do mouse ou o zoom aproximam.</p>
        <div class="jf-moldura" style="max-width:${aspecto >= 1.4 ? '100%' : '340px'}">
          <div id="framer-frame" class="jf-moldura__quadro" style="aspect-ratio:${aspecto}">
            <img id="framer-img" src="${src}" alt="" draggable="false">
            <div class="jf-moldura__grade" aria-hidden="true"></div>
          </div>
        </div>
        <div class="jf-faixas">
          ${faixa('framer-zoom', '🔍 Zoom', 1, 4, 0.05, 'zoom')}
          ${faixa('framer-x', '↔ Horizontal', 0, 100, 0.5, 'x')}
          ${faixa('framer-y', '↕ Vertical', 0, 100, 0.5, 'y')}
        </div>`,
      rodape: html`<button type="button" class="btn btn--fantasma" data-acao="jf.centralizar">↺ Centralizar</button>
        <span class="jf-rodape-fim">
          <button type="button" class="btn" data-acao="janela.fechar" data-arg="image-framer-modal">Cancelar</button>
          <button type="button" class="btn btn--primario" data-acao="jf.aplicar">✔ Aplicar enquadramento</button>
        </span>`
    });
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('jf.abrir', id => { switchSheetSlot(id); renderSheetsManagerBody(); });
  A('jf.duplicar', id => duplicateSheetSlot(id));
  A('jf.excluir', id => deleteSheetSlot(id));
  A('jf.nova', () => createNewSheetSlot());
  A('jf.trocaMarcar', () => enforceSkillSwapLimit());
  A('jf.trocar', () => confirmSkillSwaps());
  A('jf.enquadrar', (campo, el) => updateImageFramer({ [campo]: Number(el.value) }));
  A('jf.centralizar', () => updateImageFramer({ x: 50, y: 50, zoom: 1 }));
  A('jf.aplicar', () => confirmImageFramer());
})();
