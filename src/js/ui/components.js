// =========================================================================
// COMPONENTES — funções puras: recebem dados, devolvem HTML (via html``).
// Não leem a ficha, não salvam nada, não tocam no DOM. Quem chama decide
// de onde vêm os dados. O visual de cada um está em styles/components/.
//
//   BW.ui.c.Barra({ atual, max, bonus, tipo, id })        barra segmentada
//   BW.ui.c.Medidor({ rotulo, atual, max, tipo, … })      linha "HP ▮▮▮▮ 97/97"
//   BW.ui.c.Atributo({ sigla, valor, base, teto })        linha "FOR [21] ▮▮▮▮"
//   BW.ui.c.Cristal({ texto, tam, tom })                  losango com valor
//   BW.ui.c.Cristais({ valor, min, max, acao, arg })      fileira de Controle Elemental
//   BW.ui.c.Afinidades({ elementos, editavel, faixa })    tabela de afinidades (sempre à vista; faixa = modo compacto)
//   BW.ui.c.Chip({ texto, tom })                          etiqueta
//   BW.ui.c.Icone(icone, reserva)                         emoji, imagem ou HTML pronto
// =========================================================================
(() => {
  const { html } = BW.ui;
  const C = BW.ui.c;
  const pct = (v, max) => (max > 0 ? Math.max(0, Math.min(100, (Number(v) || 0) / max * 100)) : 0);
  const num = v => String(Number(v) || 0).replace('.', ',');
  C.pct = pct;

  // ---- Barra ----
  // id: vai na parte preenchida (o código da ficha atualiza a largura por ele)
  C.Barra = ({ atual = 0, max = 100, bonus = 0, tipo = '', id = '' } = {}) => {
    const base = pct(atual - bonus, max);
    const extra = Math.min(100 - base, pct(bonus, max));
    return html`<div class="barra ${tipo ? 'barra--' + tipo : ''}" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${atual}">
      <span class="barra__base" ${id ? html`id="${id}"` : ''} style="width:${base}%"></span>
      ${bonus > 0 ? html`<span class="barra__bonus" style="left:${base}%;width:${extra}%"></span>` : ''}
    </div>`;
  };

  // ---- Medidor (rótulo + barra + número) ----
  // idBarra / idNumero: para atualizações sem redesenhar a tela
  C.Medidor = ({ rotulo, atual = 0, max = 0, tipo = '', idBarra = '', idNumero = '' }) => html`<div class="painel__linha">
      <span class="rotulo">${rotulo}</span>
      <div class="medidor">${C.Barra({ atual, max, tipo, id: idBarra })}<span class="medidor__num" ${idNumero ? html`id="${idNumero}"` : ''}>${num(atual)}/${num(max)}</span></div>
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
  // Com "acao", cada cristal vira botão: data-arg = "<arg>|<novo valor>".
  // Clicar no cristal da ponta recolhe um passo em direção ao 0 (igual à ficha antiga).
  const COR_CTRL = { '-2': 'var(--ctrl-m2)', '-1': 'var(--ctrl-m1)', 0: 'var(--ctrl-0)', 1: 'var(--ctrl-1)', 2: 'var(--ctrl-2)', 3: 'var(--ctrl-3)', 4: 'var(--ctrl-4)' };
  C.Cristais = ({ valor = 0, min = -2, max = 4, acao = '', arg = '' } = {}) => {
    const bruto = Number(valor) || 0;
    const v = Math.max(min, Math.min(max, Math.round(bruto)));
    const sinal = n => (n > 0 ? '+' : '') + n;
    const itens = [];
    for (let n = min; n <= max; n++) {
      const aceso = n === 0 || (v > 0 && n > 0 && n <= v) || (v < 0 && n < 0 && n >= v);
      const alvo = n === v && n !== 0 ? n - Math.sign(n) : n;
      itens.push(acao
        ? html`<button type="button" class="cristais__item ${aceso ? 'is-aceso' : ''}" style="--c:${COR_CTRL[n]}" data-acao="${acao}" data-arg="${arg}|${alvo}" aria-label="Controle ${sinal(n)}" title="${sinal(n)}"></button>`
        : html`<i class="cristais__item ${aceso ? 'is-aceso' : ''}" style="--c:${COR_CTRL[n]}"></i>`);
    }
    const fora = bruto !== v ? html` <em class="cristais__fora" title="Valor fora da escala de cristais">(${sinal(bruto)})</em>` : '';
    return html`<span class="cristais" role="group" aria-label="Controle ${sinal(v)}">${itens}<b class="cristais__valor" style="color:${COR_CTRL[v]}">${sinal(v)}</b>${fora}</span>`;
  };

  // ---- Ícone de conteúdo (emoji ou imagem do livro) ----
  // Aceita também HTML já pronto (BW.ui.cru), como o ícone que o código antigo resolve do banco de imagens.
  const ehImagem = s => /^(data:image\/|https?:\/\/|blob:|idb:)/i.test(String(s || ''));
  C.Icone = (icone, reserva = '✦') => (icone instanceof BW.ui.Seguro ? icone : ehImagem(icone) && !/^idb:/i.test(icone)
    ? html`<img src="${icone}" alt="">`
    : html`<span aria-hidden="true">${ehImagem(icone) ? reserva : (icone || reserva)}</span>`);

  // ---- Afinidades ----
  // Escala oficial do livro (mesma lista e mesmos efeitos da ficha antiga).
  const AFF = {
    'Fraqueza': { chave: 'fraqueza', sigla: 'Fr', curto: 'Fraqueza', efeito: '+50% dano recebido e −2 PA ao sofrer dano' },
    'Neutro': { chave: 'neutro', sigla: '—', curto: 'Neutro', efeito: 'Dano normal (100%)' },
    'Meia-Resistência': { chave: 'meia', sigla: '½', curto: 'Meia-Res.', efeito: 'Reduz dano elemental em 25%' },
    'Resistência (Re)': { chave: 'res', sigla: 'Re', curto: 'Resistência', efeito: 'Reduz dano elemental em 50%' },
    'Resistência Superior (Rs)': { chave: 'sup', sigla: 'Rs', curto: 'Res. Superior', efeito: 'Reduz dano elemental em 75%' },
    'Nulificação (Nl)': { chave: 'nul', sigla: 'Nl', curto: 'Nulificação', efeito: 'Anula o dano (0%) e regenera +1 PA' },
    'Absorção (Ab)': { chave: 'abs', sigla: 'Ab', curto: 'Absorção', efeito: 'Anula o dano e cura HP igual ao dano' }
  };
  C.AFINIDADES = Object.keys(AFF);
  C.afinidade = nome => AFF[nome] || AFF.Neutro;

  // elementos: [{ chave, nome, icone, afinidade, controle (null = sem Controle), extra }]
  // editavel: { acaoControle, acaoAfinidade } — os cristais e a afinidade viram controles;
  //           data-arg leva a "chave" do elemento. "extra" (HTML pronto) entra no pé do cartão.
// legenda: false esconde a legenda da escala (quando já há outra tabela acima).
// faixa: { grupo, aberta, acao } — modo compacto: uma fileira de botões (ícone, selo, controle;
//        Neutro sem controle fica apagado) e só o cartão do elemento tocado aberto embaixo.
//        Os cartões continuam no HTML (ocultos), com os mesmos controles.
  const sinalCtrl = n => (n > 0 ? '+' : '') + n;
  const ctrlNum = e => (e.controle === null || e.controle === undefined ? null : Number(e.controle) || 0);
  const botaoFaixa = (e, faixa) => {
    const nomeAff = AFF[e.afinidade] ? e.afinidade : 'Neutro';
    const a = AFF[nomeAff];
    const c = ctrlNum(e);
    const aberto = faixa.aberta === e.chave;
    const apagado = a.chave === 'neutro' && !c;
    return html`<button type="button" class="aff-botao${aberto ? ' is-aberto' : ''}${apagado ? ' is-apagado' : ''}" data-aff="${a.chave}"
        data-acao="${faixa.acao}" data-arg="${faixa.grupo}|${e.chave}" aria-expanded="${aberto}" aria-controls="aff-${faixa.grupo}-${e.chave}"
        title="${e.nome}: ${nomeAff} — ${a.efeito}${c ? ` · Controle ${sinalCtrl(c)}` : ''}">
      <span class="aff-botao__icone">${C.Icone(e.icone)}<span class="cristal aff-botao__selo"><b>${a.sigla}</b></span></span>
      <span class="aff-botao__nome">${e.nome}</span>
      ${c ? html`<span class="aff-botao__ctrl" style="color:${COR_CTRL[Math.max(-2, Math.min(4, c))]}">${sinalCtrl(c)}</span>` : ''}
    </button>`;
  };
  C.Afinidades = ({ elementos = [], min = -2, max = 4, editavel = null, legenda = true, faixa = null } = {}) => html`${faixa ? html`<div class="aff-faixa" role="group" aria-label="Afinidades: toque num elemento para ver e editar">
      ${elementos.map(e => botaoFaixa(e, faixa))}
    </div>` : ''}<div class="afinidades${faixa ? ' afinidades--faixa' : ''}">
      ${elementos.map(e => {
        const nomeAff = AFF[e.afinidade] ? e.afinidade : 'Neutro';
        const a = AFF[nomeAff];
        const nivel = editavel
          ? html`<select class="afinidade__escolha" data-acao-mudar="${editavel.acaoAfinidade}" data-arg="${e.chave}" aria-label="Afinidade com ${e.nome}" title="${a.efeito}">
              ${C.AFINIDADES.map(n => html`<option value="${n}" title="${n}" ${n === nomeAff ? 'selected' : ''}>${AFF[n].curto}</option>`)}
            </select>`
          : html`<span class="afinidade__nivel" title="${a.efeito}">${nomeAff}</span>`;
        const ctrl = e.controle === null || e.controle === undefined
          ? html`<span class="afinidade__sem">Sem Controle (só afinidade)</span>`
          : C.Cristais({ valor: e.controle, min, max, acao: editavel ? editavel.acaoControle : '', arg: e.chave });
        return html`<div class="afinidade" data-aff="${a.chave}" ${faixa ? html`id="aff-${faixa.grupo}-${e.chave}" ${faixa.aberta === e.chave ? '' : 'hidden'}` : ''}>
          <span class="afinidade__icone">${C.Icone(e.icone)}</span>
          <span class="afinidade__nome">${e.nome}</span>
          ${nivel}
          <span class="cristal afinidade__selo" title="${nomeAff}: ${a.efeito}"><b>${a.sigla}</b></span>
          <span class="afinidade__efeito">${a.efeito}</span>
          <span class="afinidade__ctrl">Controle ${ctrl}</span>
          ${e.extra ? html`<div class="afinidade__extra">${e.extra}</div>` : ''}
        </div>`;
      })}
    </div>
    ${legenda ? html`<div class="afinidades-legenda">
      ${C.AFINIDADES.map(n => html`<span title="${AFF[n].efeito}"><i class="cristal" style="--c1:var(--aff-${AFF[n].chave});--c2:var(--aff-${AFF[n].chave})"></i>${n}</span>`)}
    </div>` : ''}`;

  // ---- Chip ----
  C.Chip = ({ texto, tom = '' }) => html`<span class="chip ${tom ? 'chip--' + tom : ''}">${texto}</span>`;
})();
