// =========================================================================
// JANELA: EXPORTAR PARA O ROLL20 (#bw-r20-modal)
//   BW.telas.roll20.render()   desenha a janela (renderRoll20Export repassa)
//   3 abas: 📄 Ficha (Bio & Info; "Gerar para NPC" = folha única, r20BuildNpc) · 🔢 Atributos · 🎲 Macros
//
// Montagem dos textos, macros, avisos e cópia: legacy/roll20.js e
// legacy/roll20bio.js (r20State, r20BuildAll, r20BuildBioCache, r20AttrRows,
// r20Copy, r20CopyBio, r20RefreshBio…). As prévias da Bio ficam em iframes
// (#bw-r20-bio-frame, #bw-r20-extras-frame) que r20RefreshBio atualiza sem
// redesenhar a janela (o campo em edição não perde o foco).
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const R = BW.telas.roll20 = {};
  const ABAS = [['bio', '📄 Ficha (Bio & Info)'], ['attrs', '🔢 Atributos'], ['macros', '🎲 Macros']];

  const opcaoMarca = (acao, chave, rotulo, dica) => html`<label class="marca" title="${dica}"><input type="checkbox" ${r20State[chave] ? 'checked' : ''} data-acao-mudar="${acao}" data-arg="${chave}|check"> <span>${BW.ui.rotulo(rotulo)}</span></label>`;
  const campo = (rotulo, controle) => html`<label class="campo"><span class="campo__rotulo">${rotulo}</span>${controle}</label>`;

  // ------------------------------------------------------------------ Bio & Info
  function quadro(id, chave, rotulo) {
    return html`<div class="r20-parte">
      <div class="r20-parte__topo"><span>${cru(rotulo)}</span>
        <span class="r20-acoes">
          <button type="button" class="btn btn--pequeno" data-acao="r20.copiarBio" data-arg="${chave}|1">&lt;/&gt; Código HTML</button>
          <button type="button" class="btn btn--pequeno btn--primario" data-acao="r20.copiarBio" data-arg="${chave}|">${BW.ui.icone('lista')} Copiar</button>
        </span></div>
      <iframe id="${id}" class="r20-quadro" title="Prévia: ${rotulo.replace(/<[^>]+>/g, '')}" sandbox="allow-same-origin" srcdoc="${r20FrameDoc(r20BioCache[chave])}"></iframe>
    </div>`;
  }

  function bio() {
    const s = playerSheet;
    r20BuildBioCache();
    const avisos = r20IssuesText(r20BioCache.issues);
    return html`
      <div class="r20-opcoes">
        <div class="r20-grade">
          ${campo('Peso', html`<input type="text" class="entrada" value="${s.info.weight || ''}" placeholder="Ex: 79kg" data-acao-mudar="r20.campoFicha" data-arg="weight">`)}
          ${campo('Locais', html`<input type="text" class="entrada" value="${s.info.places || ''}" placeholder="Ex: Paraíso, ilhas desconhecidas" data-acao-mudar="r20.campoFicha" data-arg="places">`)}
          ${campo('Link do retrato (opcional)', html`<input type="text" class="entrada" value="${s.r20?.portraitUrl || ''}" placeholder="https://i.imgur.com/....png" data-acao-mudar="r20.campoFicha" data-arg="portraitUrl">`)}
        </div>
        <div class="r20-marcas">
          ${opcaoMarca('r20.bioOpt', 'npc', '👤 Gerar para NPC', 'NPC tem uma folha só: sai um texto mais enxuto no formato da ficha, com habilidades (inclusive as criadas) e inventário no próprio Bio & Info')}
          ${opcaoMarca('r20.bioOpt', 'skillIcons', '🖼️ Incluir ícones das habilidades', 'Adiciona uma coluna com o ícone de cada habilidade (link direto de imagem ou emoji)')}
          ${opcaoMarca('r20.bioOpt', 'portrait', '🧙 Incluir retrato no topo', 'Mostra o retrato ao lado de "Informações Básicas", como no molde preenchido')}
        </div>
      </div>
      <p id="bw-r20-bio-warn" class="r20-aviso" ${avisos.length ? '' : 'hidden'}>${cru(avisos.map(a => String(html`${a}`)).join('<br>'))}</p>
      <details class="r20-como">
        <summary>${BW.ui.icone('ajuda')} Como colocar no Roll20</summary>
        <ol>
          <li>No Roll20, abra a ficha → aba <b>Bio &amp; Info</b> → <b>Edit</b>.</li>
          <li>Clique em <b>${BW.ui.icone('lista')} Copiar</b> na parte 1 e cole (Ctrl+V) no campo <b>Bio &amp; Info</b>. Faça o mesmo com a parte 2 no lugar onde você guarda inventário e skills.</li>
          <li>Se o Roll20 colar sem formatação, use <b>&lt;/&gt; Código HTML</b> (para editores que aceitam HTML).</li>
          <li>Os números da aba <b>Attributes &amp; Abilities</b> estão na aba <b>🔢 Atributos</b> desta janela (lá é preciso digitar).</li>
        </ol>
        <p>Imagens: só links diretos https (ex.: <code>https://i.imgur.com/abc123.png</code>). Fontes: os nomes dos elementos usam a gótica "Old English Text MT" (vem com o Office); quem não tem vê uma serifada clássica.</p>
      </details>
      <div class="r20-partes">
        ${r20State.npc
          ? quadro('bw-r20-npc-frame', 'npc', 'NPC · <b>Bio &amp; Info</b> (folha única)')
          : html`${quadro('bw-r20-bio-frame', 'bio', 'Parte 1 · <b>Bio &amp; Info</b>')}
        ${quadro('bw-r20-extras-frame', 'extras', 'Parte 2 · <b>Inventário &amp; Skills</b>')}`}
      </div>`;
  }

  // ------------------------------------------------------------------ Atributos
  function atributos() {
    const { rows, warnings } = r20AttrRows();
    const celula = v => {
      const t = String(v ?? '');
      return t ? html`<button type="button" class="r20-valor" data-acao="r20.copiarValor" data-arg="${t}" title="Clique para copiar">${t}</button>` : '';
    };
    return html`
      <p class="r20-texto">A aba <b>Attributes &amp; Abilities</b> do Roll20 não aceita colar tudo de uma vez: digite estes valores (clique num valor para copiar). Os nomes à esquerda são os mesmos que as suas macros usam, como <code>@{FOR}</code>.</p>
      ${warnings.length ? html`<p class="r20-aviso">${cru(warnings.map(w => String(html`⚠️ ${w}`)).join('<br>'))}</p>` : ''}
      <table class="r20-atributos">
        <thead><tr><th scope="col">Name</th><th scope="col">Current</th><th scope="col">Max</th></tr></thead>
        <tbody>${rows.map(([n, c, m]) => html`<tr><th scope="row">${n}</th><td>${celula(c)}</td><td>${celula(m)}</td></tr>`)}</tbody>
      </table>
      <p class="r20-nota">ESQ, DEF e PP: Current = base (classe/raça + atributo, sem equipamento nem habilidades), Max = total da ficha. PA = PA atual / PA máximo (barra do token). FOR…SOR e sociais: Current = modificador como número puro (2, 0, −1; sem o sinal "+", que o Roll20 não soma), Max = valor. EXP: atual / 100 para subir. Base_DL = deslocamento base da raça.</p>`;
  }

  // ------------------------------------------------------------------ Macros
  // Prévia de como a caixa aparece no chat do Roll20 (números de exemplo)
  R.previa = m => {
    const seg = x => {
      if (x.t === 'raw') return html`${(x.preview || []).map(seg).map((p, i) => html`${i ? ' ' : ''}${p}`)}`;
      if (x.t === 'roll') return html`<span class="r20-previa__rolagem" title="${x.hint || x.expr}">${r20FakeRoll(x)}</span>`;
      if (x.t === 'btn') return html`<span class="r20-previa__botao">${r20Label(x.label)}</span>`;
      return html`${x.s}`;
    };
    return html`<div class="r20-previa">
      <div class="r20-previa__titulo">${m.title}</div>
      ${m.rows.filter(r => r.v.length).map(r => html`<div class="r20-previa__linha"><b>${r.k}</b><span>${r.v.map((x, i) => html`${i ? ' ' : ''}${seg(x)}`)}</span></div>`)}
    </div>`;
  };

  function macros() {
    r20Cache = r20BuildAll();
    const F = r20State.filter;
    const ref = r20Ref();
    const filtros = [['all', 'Tudo'], ['menu', '📜 Menu'], ['card', '🧙 Ficha'], ['action', `⚔️ Ações (${r20Cache.filter(x => x.kind === 'action').length})`], ['test', '🎯 Testes']];
    const visiveis = r20Cache.map((m, i) => ({ m, i })).filter(({ m }) => F === 'all' || F === m.kind);
    return html`
      <div class="r20-opcoes">
        <div class="r20-grade">
          ${campo('Nome do personagem no Roll20', html`<input type="text" class="entrada" value="${r20State.charName}" placeholder="${playerSheet.info.name || ''}" data-acao-mudar="r20.opt" data-arg="charName|">`)}
          ${campo('Botões do menu chamam', html`<select class="entrada" data-acao-mudar="r20.opt" data-arg="refMode|">
            <option value="auto" ${r20State.refMode === 'auto' ? 'selected' : ''}>Automático (${ref === 'selected' ? 'token selecionado' : 'pelo nome'})</option>
            <option value="name" ${r20State.refMode === 'name' ? 'selected' : ''}>Pelo nome do personagem</option>
            <option value="selected" ${r20State.refMode === 'selected' ? 'selected' : ''}>O token selecionado</option>
          </select>`)}
        </div>
        <div class="r20-marcas">
          ${opcaoMarca('r20.opt', 'askAdv', '🎲 Perguntar vantagem/desvantagem', 'Abre uma caixa: Normal, Vantagem ({3d6,3d6} guarda o maior) ou Desvantagem')}
          ${opcaoMarca('r20.opt', 'askBonus', '➕ Perguntar bônus no acerto', 'Abre uma caixa para somar um bônus/penalidade da hora')}
          ${opcaoMarca('r20.opt', 'desc', '📖 Incluir descrição', 'Mostra o texto da habilidade na caixa')}
          ${opcaoMarca('r20.opt', 'whisper', '🤫 Rolar escondido (só o Mestre vê)', 'Coloca /w gm na frente das rolagens')}
        </div>
      </div>
      <details class="r20-como">
        <summary>${BW.ui.icone('ajuda')} Como colocar no Roll20 (1 minuto)</summary>
        <ol>
          <li>No Roll20, abra a ficha do personagem (o nome precisa ser <b>${r20CharName()}</b>) → aba <b>Attributes &amp; Abilities</b>.</li>
          <li>Em <b>Abilities</b>, clique <b>+ Add</b>, dê o nome indicado em cada caixa (ex.: <code>BW-Menu</code>) e cole a macro com o botão 📋.</li>
          <li>Marque <b>Show as Token Action</b> no <code>BW-Menu</code>: com o token selecionado, aparece um botão que abre o menu com todas as ações.</li>
          <li>As macros leem os atributos e os sociais da aba <b>Attributes</b> (<code>@{FOR}</code>, <code>@{Lábia}</code>…): mudou um deles, basta atualizar o valor lá. Dados, competências e bônus ficam fixos: mudou isso, exporte de novo.</li>
        </ol>
        <p>Funciona em conta grátis (usa o template padrão do Roll20). Os dados com borda verde/vermelha no chat indicam 18 (crítico) e 3 (falha crítica).${ref === 'selected' ? html` Como o nome tem espaço, os botões do menu usam o <b>token selecionado</b>.` : ''}</p>
      </details>
      <div class="r20-barra">
        <div class="abas r20-filtros" role="group" aria-label="Filtrar macros">${filtros.map(([k, l]) => html`<button type="button" class="aba ${F === k ? 'is-ativa' : ''}" aria-pressed="${F === k ? 'true' : 'false'}" data-acao="r20.opt" data-arg="filter|${k}">${l}</button>`)}</div>
        <span class="r20-acoes">
          <button type="button" class="btn btn--pequeno" data-acao="r20.copiarTudo">${BW.ui.icone('lista')} Copiar tudo</button>
          <button type="button" class="btn btn--pequeno btn--primario" data-acao="r20.baixar">${BW.ui.icone('salvar')} Baixar .txt</button>
        </span>
      </div>
      <div class="r20-macros">
        ${visiveis.length ? visiveis.map(({ m, i }) => html`<article class="r20-macro">
          ${R.previa(m)}
          <div class="r20-codigo">
            <div class="r20-parte__topo">
              <span>Ability: <b>${m.ability}</b>${m.kind === 'menu' ? html` <em>← marque "Token Action"</em>` : ''}</span>
              <button type="button" class="btn btn--pequeno btn--primario" data-acao="r20.copiarUma" data-arg="${i}">${BW.ui.icone('lista')} Copiar</button>
            </div>
            <textarea readonly rows="4" class="entrada r20-codigo__texto" aria-label="Macro ${m.ability}" data-acao="r20.selecionar">${m.code}</textarea>
          </div>
        </article>`) : html`<p class="r20-texto">Nada aqui.</p>`}
      </div>`;
  }

  // ------------------------------------------------------------------ desenho
  R.render = () => {
    const m = document.getElementById('bw-r20-modal');
    if (!m) return;
    const V = ABAS.some(([k]) => k === r20State.view) ? r20State.view : 'bio';
    const corpoAntigo = m.querySelector('.modal__corpo');
    const rolagem = corpoAntigo && m.dataset.view === V ? corpoAntigo.scrollTop : 0;
    m.dataset.view = V;
    const conteudo = V === 'bio' ? bio() : V === 'attrs' ? atributos() : macros();
    m.innerHTML = String(html`<div class="modal__caixa modal__caixa--larga r20">
      <div class="modal__topo">
        <span class="modal__icone" aria-hidden="true">${BW.ui.icone('dados')}</span>
        <div class="modal__textos">
          <h3 id="r20-titulo" class="modal__titulo">Exportar para o Roll20</h3>
          <p class="modal__sub">${playerSheet.info.name || 'Sem nome'}${V === 'macros' ? ` · ${r20Cache.length} macros` : ''}</p>
        </div>
        <button type="button" class="btn btn--icone btn--fantasma modal__fechar" data-acao="r20.fechar" aria-label="Fechar">✕</button>
      </div>
      <nav class="abas r20-abas" aria-label="Partes da exportação">${ABAS.map(([k, l]) => html`<button type="button" class="aba ${V === k ? 'is-ativa' : ''}" aria-current="${V === k ? 'page' : 'false'}" data-acao="r20.opt" data-arg="view|${k}">${BW.ui.rotulo(l)}</button>`)}</nav>
      <div class="modal__corpo r20__corpo">${conteudo}</div>
    </div>`);
    // prévias da Bio acompanham a altura do conteúdo (também quando r20RefreshBio troca o srcdoc)
    m.querySelectorAll('.r20-quadro').forEach(f => f.addEventListener('load', () => r20FitFrame(f)));
    if (rolagem) m.querySelector('.modal__corpo').scrollTop = rolagem;
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const valor = (arg, el) => {
    const [chave, tipo] = String(arg).split('|');
    return [chave, tipo === 'check' ? el.checked : el.tagName === 'BUTTON' ? tipo : el.value];
  };
  A('r20.fechar', () => closeRoll20Export());
  A('r20.opt', (arg, el) => r20SetOpt(...valor(arg, el)));
  A('r20.bioOpt', (arg, el) => r20SetBioOpt(...valor(arg, el)));
  A('r20.campoFicha', (caminho, el) => r20SetSheetField(caminho, el.value));
  A('r20.copiarBio', arg => { const [parte, codigo] = String(arg).split('|'); r20CopyBio(parte, codigo === '1'); });
  A('r20.copiarValor', v => r20Copy(v, `📋 Copiado: ${v}`));
  A('r20.copiarTudo', () => r20Copy(r20AllText(), '📋 Todas as macros copiadas!'));
  A('r20.baixar', () => r20DownloadAll());
  A('r20.copiarUma', i => r20CopyOne(Number(i)));
  A('r20.selecionar', (_, el) => el.select());
})();
