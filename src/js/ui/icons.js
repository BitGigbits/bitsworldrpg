// =========================================================================
// ÍCONES DA INTERFACE (traço, 24×24): trilho, botões, títulos e rótulos.
// Ícones de CONTEÚDO (raça, elemento, habilidade, registro, aviso) continuam
// vindo do livro: emoji ou imagem enviada pelo Mestre.
//
//   BW.ui.icone('ficha')        → <svg class="ico">…</svg> (pronto para html``)
//   BW.ui.icone.nomes()         → lista dos ícones
//   BW.ui.icone.svg('ficha')    → o mesmo SVG como texto
//   BW.ui.rotulo('📌 Avisos')    → ícone + texto escapado (emoji de interface no começo)
//
// No index.html (HTML fixo): <i data-ico="nome"></i>. O build troca pelo SVG.
// Tamanho e cor: .ico em styles/components/icone.css (1.15em, cor do texto).
// =========================================================================
(() => {
  const P = {
    // ---- trilho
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
    capitulos: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    // ---- ações
    alvo: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    lapis: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    lixo: '<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    importar: '<path d="M12 4v10M8 10l4 4 4-4"/><path d="M4 15v4h16v-4"/>',
    exportar: '<path d="M12 14V4M8 8l4-4 4 4"/><path d="M4 15v4h16v-4"/>',
    subir: '<path d="M12 20V5M6 11l6-6 6 6"/>',
    descer: '<path d="M12 4v15M6 13l6 6 6-6"/>',
    proximo: '<path d="M4 6l7 6-7 6zM11 6l7 6-7 6zM20 6v12"/>',
    restaurar: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    ok: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>',
    validar: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    proibido: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    alerta: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
    ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17v.5"/>',
    ideia: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
    sino: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    engrenagem: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    alfinete: '<path d="M9 4h6l-1 5 3 3H7l3-3z"/><path d="M12 12v8"/>',
    impressora: '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    imagem: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/>',
    paleta: '<path d="M12 3a9 9 0 0 0 0 18c1 0 1.5-.7 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    // ---- coisas
    pasta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    lista: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>',
    nota: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
    pergaminho: '<path d="M8 4h10v13a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-1h11v1"/><path d="M8 4a2 2 0 0 0-2 2v10M10 8h5M10 12h5"/>',
    caixa: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
    mochila: '<rect x="5" y="7" width="14" height="14" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M9 13h6"/>',
    moedas: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
    loja: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v2a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 11z"/><path d="M5 13v7h14v-7M10 20v-4h4v4"/>',
    balanca: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>',
    regua: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    grafico: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
    bandeira: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
    descanso: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/><path d="M17 3v3M15.5 4.5h3"/>',
    frasco: '<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7.5 15h9"/>',
    orbe: '<circle cx="12" cy="10" r="6"/><path d="M7 20h10M9 16l-1 4M15 16l1 4"/>',
    martelo: '<path d="M13 4l7 7-3 3-7-7z"/><path d="M10 10l-6 6a2 2 0 0 0 3 3l6-6"/>',
    // ---- jogo
    personagem: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    raca: '<path d="M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9M9.5 6.5h5M9.5 17.5h5"/>',
    emblema: '<path d="M12 3c2 2 2 5 0 7-2-2-2-5 0-7zM12 10v11M8 21h8"/><path d="M5 9c0 3 2.5 5 7 5s7-2 7-5c-2.5 0-5 1-7 3-2-2-4.5-3-7-3z"/>',
    espada: '<path d="M19 4l-1 5-9 9-3-3 9-9z"/><path d="M5 14l5 5M4 20l2-2"/>',
    espadas: '<path d="M5 4l11 11M19 4L8 15"/><path d="M16 15l-2 2 3 3 2-2zM8 15l2 2-3 3-2-2z"/>',
    raio: '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>',
    brilho: '<path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8z"/><path d="M19 3v4M17 5h4"/>',
    coracao: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/>',
    gota: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
    fogo: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-5 1-8z"/>',
    curativo: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>',
    caveira: '<path d="M12 3a7 7 0 0 0-7 7c0 2.5 1 4 3 5v3h8v-3c2-1 3-2.5 3-5a7 7 0 0 0-7-7z"/><circle cx="9" cy="10" r="1.3"/><circle cx="15" cy="10" r="1.3"/><path d="M10 18v3M14 18v3"/>',
    explosao: '<path d="M12 2l2 6 6-2-3 5 5 3-6 1 1 6-5-4-5 4 1-6-6-1 5-3-3-5 6 2z"/>',
    trofeu: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8l-1-3H9z"/>',
    bussola: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    acessibilidade: '<circle cx="12" cy="4.5" r="1.8"/><path d="M5 8l7 1.5L19 8M12 9.5V14l-3 6M12 14l3 6"/>'
  };

  // Emoji de interface → ícone (rótulos, títulos de janela, abas e atalhos)
  const EMOJI = {
    '🎲': 'dados', '🎰': 'dados', '🎯': 'alvo', '✨': 'brilho', '🗑': 'lixo', '📋': 'lista', '📜': 'pergaminho', '🖼': 'imagem',
    '💾': 'salvar', '⚠': 'alerta', '✏': 'lapis', '⚡': 'raio', '✅': 'ok', '☑': 'ok', '⏭': 'proximo', '⚙': 'engrenagem',
    '🔧': 'engrenagem', '🛠': 'martelo', '⚒': 'martelo', '🧬': 'raca', '⏳': 'tempo', '⚜': 'emblema', '🔗': 'link',
    '📦': 'caixa', '🧙': 'personagem', '⚔': 'espadas', '📌': 'alfinete', '🗂': 'pasta', '📁': 'pasta', '📥': 'importar',
    '📤': 'exportar', '🔒': 'cadeado', '🔓': 'cadeado', '📖': 'livro', '📓': 'livro', '📚': 'livro', '⬆': 'subir', '⬇': 'descer',
    '🎒': 'mochila', '🧳': 'mochila', '🏕': 'descanso', '☕': 'descanso', '🔮': 'orbe', '💀': 'caveira', '💡': 'ideia',
    '🧠': 'ideia', '📐': 'regua', '📏': 'regua', '📊': 'grafico', '📈': 'grafico', '💰': 'moedas', '🪙': 'moedas',
    '🗡': 'espada', '👊': 'espada', '🌟': 'grimorio', '💧': 'gota', '❓': 'ajuda', '🩹': 'curativo', '🏥': 'curativo',
    '📝': 'nota', '📄': 'nota', '🔑': 'chave', '👥': 'sala', '🔥': 'fogo', '🧪': 'frasco', '🏪': 'loja', '🛒': 'loja',
    '⚖': 'balanca', '📱': 'celular', '🖨': 'impressora', '📷': 'camera', '♻': 'restaurar', '🔄': 'restaurar',
    '🔁': 'restaurar', '🏁': 'bandeira', '🩺': 'validar', '⛔': 'proibido', '🚫': 'proibido', '🛑': 'proibido',
    '❤': 'coracao', '👑': 'mestre', '💥': 'explosao', '🏋': 'treino', '🛡': 'ficha', '🎨': 'paleta', '🚧': 'alerta',
    '🔔': 'sino', '🏆': 'trofeu', '🧭': 'bussola', '🔎': 'busca', '🔍': 'busca', '♿': 'acessibilidade'
  };
  const INICIO = /^((?:\p{Extended_Pictographic}|[\u2600-\u27BF])\uFE0F?)(\s*)/u;

  const svg = nome => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[nome] || ''}</svg>`;
  BW.ui.icone = nome => BW.ui.cru(svg(nome));
  BW.ui.icone.svg = svg;
  BW.ui.icone.nomes = () => Object.keys(P);
  BW.ui.icone.doEmoji = e => EMOJI[String(e || '').replace(/\uFE0F/g, '')] || '';

  // Texto de rótulo/título: o emoji do começo vira ícone; o resto entra escapado.
  // HTML já montado (html``) e emoji sem ícone passam como estão.
  BW.ui.rotulo = texto => {
    if (texto && typeof texto === 'object') return texto;
    const s = String(texto ?? '');
    const m = s.match(INICIO);
    const nome = m && BW.ui.icone.doEmoji(m[1]);
    if (!nome) return s;
    const resto = s.slice(m[0].length);
    return BW.ui.cru(svg(nome) + (m[2] || resto ? ' ' : '') + BW.ui.escapar(resto));
  };
})();
