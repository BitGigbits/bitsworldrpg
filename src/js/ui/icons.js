// =========================================================================
// ÍCONES DA INTERFACE (traço, 24×24). Ícones de conteúdo (raça, elemento,
// habilidade) continuam vindo do livro: emoji ou imagem enviada pelo Mestre.
//   BW.ui.icone('ficha')  → <svg>…</svg>
// =========================================================================
(() => {
  const P = {
    menu: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
    ficha: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M12 8v8M8.5 11.5h7"/>',
    livro: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/>',
    compendio: '<path d="M5 20c0-6 3-9 7-9s7 3 7 9"/><circle cx="12" cy="7" r="3.5"/><path d="M4 9l3 2M20 9l-3 2"/>',
    grimorio: '<path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.8z"/>',
    dados: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>',
    sala: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2 20c0-3.5 2.7-6 6-6s6 2.5 6 6M10 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/>',
    celular: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 17h2"/>',
    tempo: '<path d="M7 3h10M7 21h10M8 3c0 6 8 6 8 9s-8 3-8 9M16 3c0 6-8 6-8 9"/>',
    treino: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
    mestre: '<path d="M4 17l2-9 4 4 2-6 2 6 4-4 2 9z"/><path d="M4 20h16"/>',
    salvar: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
    busca: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
    capitulos: '<path d="M4 6h16M4 12h16M4 18h10"/>'
  };

  BW.ui.icone = nome => BW.ui.cru(`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[nome] || ''}</svg>`);
})();
