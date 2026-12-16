// =========================================================================
// COMPONENTES — funções puras: recebem dados, devolvem HTML (via html``).
// Não leem a ficha, não salvam nada, não tocam no DOM. Quem chama decide
// de onde vêm os dados. O visual de cada um está em styles/components/.
//
//   BW.ui.c.Barra({ atual, max, bonus, tipo })        barra segmentada
//   BW.ui.c.Medidor({ rotulo, atual, max, tipo })     linha "HP ▮▮▮▮ 97/97"
//   BW.ui.c.Atributo({ sigla, valor, base, teto })    linha "FOR [21] ▮▮▮▮"
//   BW.ui.c.Cristal({ texto, tam, tom })              losango com valor
//   BW.ui.c.Cristais({ valor, min, max })             fileira de Controle Elemental
//   BW.ui.c.Afinidades({ elementos })                 tabela de afinidades (sempre aberta)
//   BW.ui.c.Chip({ texto, tom })                      etiqueta
//   BW.ui.c.Icone(icone, reserva)                     emoji ou imagem do livro
// =========================================================================
(() => {
  const { html } = BW.ui;
  const C = BW.ui.c;
  const pct = (v, max) => (max > 0 ? Math.max(0, Math.min(100, (Number(v) || 0) / max * 100)) : 0);
  const num = v => String(Number(v) || 0).replace('.', ',');

  // ---- Barra ----
  C.Barra = ({ atual = 0, max = 100, bonus = 0, tipo = '' } = {}) => {
    const base = pct(atual - bonus, max);
    const extra = Math.min(100 - base, pct(bonus, max));
    return html`<div class="barra ${tipo ? 'barra--' + tipo : ''}" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${atual}">
      <span class="barra__base" style="width:${base}%"></span>
      ${bonus > 0 ? html`<span class="barra__bonus" style="left:${base}%;width:${extra}%"></span>` : ''}
    </div>`;
  };

  // ---- Medidor (rótulo + barra + número) ----
  C.Medidor = ({ rotulo, atual = 0, max = 0, tipo = '' }) => html`<div class="painel__linha">
      <span class="rotulo">${rotulo}</span>
      <div class="medidor">${C.Barra({ atual, max, tipo })}<span class="medidor__num">${num(atual)}/${num(max)}</span></div>
    </div>`;

  // ---- Atributo (sigla + pílula + barra base/bônus) ----
  C.Atributo = ({ sigla, valor = 0, base = valor, teto = 30 }) => html`<div class="painel__linha painel__linha--atr">
      <span class="rotulo">${sigla}</span>
      <span class="pilula">${String(valor).padStart(2, '0')}</span>
      ${C.Barra({ atual: valor, max: teto, bonus: Math.max(0, valor - base) })}
    </div>`;

  // ---- Cristal ----
  C.Cristal = ({ texto = '', tam = '', tom = '', titulo = '' } = {}) =>
    html`<span class="cristal ${tam ? 'cristal--' + tam : ''} ${tom ? 'cristal--' + tom : ''}" ${titulo ? html`title="${titulo}"` : ''}><b>${texto}</b></span>`;

  // ---- Cristais de Controle Elemental (escala do livro: −2 … +4) ----
  const COR_CTRL = { '-2': 'var(--ctrl-m2)', '-1': 'var(--ctrl-m1)', 0: 'var(--ctrl-0)', 1: 'var(--ctrl-1)', 2: 'var(--ctrl-2)', 3: 'var(--ctrl-3)', 4: 'var(--ctrl-4)' };
  C.Cristais = ({ valor = 0, min = -2, max = 4 } = {}) => {
    const v = Math.max(min, Math.min(max, Math.round(Number(valor) || 0)));
    const itens = [];
    for (let n = min; n <= max; n++) {
      const aceso = n === 0 || (v > 0 && n > 0 && n <= v) || (v < 0 && n < 0 && n >= v);
      itens.push(html`<i class="cristais__item ${aceso ? 'is-aceso' : ''}" style="--c:${COR_CTRL[n]}"></i>`);
    }
    const sinal = v > 0 ? '+' : '';
    return html`<span class="cristais" role="img" aria-label="Controle ${sinal}${v}">${itens}<b class="cristais__valor" style="color:${COR_CTRL[v]}">${sinal}${v}</b></span>`;
  };

  // ---- Ícone de conteúdo (emoji ou imagem do livro) ----
  const ehImagem = s => /^(data:image\/|https?:\/\/|blob:|idb:)/i.test(String(s || ''));
  // Aceita também HTML já pronto (BW.ui.cru), como o ícone que o código antigo resolve do banco de imagens.
  C.Icone = (icone, reserva = '✦') => (icone instanceof BW.ui.Seguro ? icone : ehImagem(icone) && !/^idb:/i.test(icone)
    ? html`<img src="${icone}" alt="">`
    : html`<span aria-hidden="true">${ehImagem(icone) ? reserva : (icone || reserva)}</span>`);

  // ---- Afinidades ----
  // Escala oficial do livro (mesma lista de SHEET_AFFINITY_OPTIONS).
  const AFF = {
    'Fraqueza': { chave: 'fraqueza', sigla: 'Fr' },
    'Neutro': { chave: 'neutro', sigla: '—' },
    'Meia-Resistência': { chave: 'meia', sigla: '½' },
    'Resistência (Re)': { chave: 'res', sigla: 'Re' },
    'Resistência Superior (Rs)': { chave: 'sup', sigla: 'Rs' },
    'Nulificação (Nl)': { chave: 'nul', sigla: 'Nl' },
    'Absorção (Ab)': { chave: 'abs', sigla: 'Ab' }
  };
  C.AFINIDADES = Object.keys(AFF);
  const aff = nome => AFF[nome] || AFF.Neutro;

  // elementos: [{ id, nome, icone, afinidade, controle }]
  C.Afinidades = ({ elementos = [], min = -2, max = 4 } = {}) => html`<div class="afinidades">
      ${elementos.map(e => {
        const a = aff(e.afinidade);
        return html`<div class="afinidade" data-aff="${a.chave}">
          <span class="afinidade__icone">${C.Icone(e.icone)}</span>
          <span class="afinidade__nome">${e.nome}</span>
          <span class="afinidade__nivel">${e.afinidade || 'Neutro'}</span>
          <span class="cristal afinidade__selo" title="${e.afinidade || 'Neutro'}"><b>${a.sigla}</b></span>
          <span class="afinidade__ctrl">Controle ${C.Cristais({ valor: e.controle, min, max })}</span>
        </div>`;
      })}
    </div>
    <div class="afinidades-legenda">
      ${C.AFINIDADES.map(n => html`<span><i class="cristal" style="--c1:var(--aff-${aff(n).chave});--c2:var(--aff-${aff(n).chave})"></i>${n}</span>`)}
    </div>`;

  // ---- Chip ----
  C.Chip = ({ texto, tom = '' }) => html`<span class="chip ${tom ? 'chip--' + tom : ''}">${texto}</span>`;
})();
