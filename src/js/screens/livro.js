// =========================================================================
// TELA: LIVRO, COMPÊNDIO E GRIMÓRIO (#livro, #compendio)
// Um capítulo aberto mostra seus registros em cartões (verbetes), agrupados
// pela subcategoria; a busca do topo procura em todos os capítulos liberados.
// Clicar num verbete abre a janela de leitura (#detail-modal).
//
//   BW.telas.livro.render()               capítulo atual ou resultado da busca
//   BW.telas.livro.abrir(capId, itemId)   janela de leitura
//
// Os nomes antigos continuam valendo: renderMainContent() desenha esta tela
// quando a vista é o livro, e openDetailModal() chama abrir().
// Editar, mover e apagar continuam nas funções do Mestre (grimoire.js).
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const $ = id => document.getElementById(id);
  const L = BW.telas.livro = {};

  const categoria = item => (item.category && item.category.trim()) ? item.category.trim() : 'Geral';

  // ------------------------------------------------------------------ busca
  // Procura no título, categoria, selo, subtítulo, resumo, lore, regras e sub-raças
  L.buscar = termo => {
    const q = String(termo || '').toLowerCase();
    const achados = [];
    appData.sections.forEach(sec => {
      if (sec.restricted && !isGMMode) return;
      sec.items.forEach(item => {
        const sub = (item.subraces || []).map(sr => `${sr.name} ${sr.desc} ${(sr.skills || []).map(s => `${s.name} ${s.desc}`).join(' ')}`).join(' ');
        const texto = `${item.title} ${item.category} ${item.badge} ${item.subtitle} ${item.summary} ${item.lore} ${item.stats} ${sub}`.toLowerCase();
        if (texto.includes(q)) achados.push({ sec, item });
      });
    });
    return achados;
  };

  // ------------------------------------------------------------------ verbete (cartão)
  // vaga = na lista, registro sem imagem ganha uma moldura do mesmo tamanho (com o ícone) para as linhas alinharem
  function verbete(sec, item, mostrarCapitulo, vaga = false) {
    const img = sanitizeImageSrc(item.image);
    const nHab = (item.skills || []).length;
    const nSub = (item.subraces || []).length;
    const arg = `${sec.id}|${item.id}`;
    return html`<article class="verbete">
      <button type="button" class="verbete__abrir" data-acao="livro.abrir" data-arg="${arg}" aria-label="Abrir ${item.title}">
        <span class="verbete__topo">
          <span class="verbete__icone">${cru(renderIconHTML(item.icon, '📜', 26))}</span>
          <span class="verbete__titulo">${item.title}</span>
          ${item.badge ? html`<span class="chip chip--bonus">${item.badge}</span>` : ''}
        </span>
        ${img ? html`<span class="verbete__imagem"><img src="${img}" alt="" loading="lazy" style="${getImageFocusStyle(item.imageFocus)}"></span>`
          : vaga ? html`<span class="verbete__imagem verbete__imagem--vazia" aria-hidden="true">${cru(renderIconHTML(item.icon, '📜', 30))}</span>` : ''}
        <span class="verbete__texto">
          ${mostrarCapitulo ? html`<span class="verbete__capitulo">${sec.title} • ${item.category || 'Geral'}</span>` : ''}
          ${item.subtitle ? html`<span class="verbete__sub">${item.subtitle}</span>` : ''}
          <span class="verbete__resumo">${item.summary || ''}</span>
        </span>
      </button>
      ${nHab || nSub || isGMMode ? html`<div class="verbete__rodape">
        <span class="verbete__contas">
          ${nHab ? html`<span class="chip">✦ ${nHab} habilidade${nHab > 1 ? 's' : ''}</span>` : ''}
          ${nSub ? html`<span class="chip chip--ouro">${BW.ui.icone('raca')} ${nSub} sub-raça${nSub > 1 ? 's' : ''}</span>` : ''}
        </span>
        ${isGMMode ? html`<span class="verbete__mestre no-print">
          <button type="button" class="btn btn--pequeno btn--icone" data-acao="livro.editar" data-arg="${arg}" title="Editar" aria-label="Editar ${item.title}">${BW.ui.icone('lapis')}</button>
          <button type="button" class="btn btn--pequeno btn--icone" data-acao="backup.registro" data-arg="${arg}" title="Baixar backup só deste registro" aria-label="Baixar backup de ${item.title}">${BW.ui.icone('salvar')}</button>
          <button type="button" class="btn btn--pequeno btn--icone" data-acao="livro.mover" data-arg="${arg}" title="Mover para outro capítulo" aria-label="Mover ${item.title}">${BW.ui.icone('caixa')}</button>
          <button type="button" class="btn btn--pequeno btn--icone btn--perigo" data-acao="livro.apagar" data-arg="${arg}" title="Apagar" aria-label="Apagar ${item.title}">${BW.ui.icone('lixo')}</button>
        </span>` : ''}
      </div>` : ''}
    </article>`;
  }

  // lista: Compêndio e Grimório viram lista densa (uma linha por registro); o Livro de Regras fica em cartões
  const grade = (itens, lista = false) => html`<div class="verbetes${lista ? ' verbetes--lista' : ''}">${itens}</div>`;
  const aviso = (icone, titulo, texto) => html`<div class="livro-aviso janela">
    <span class="livro-aviso__icone" aria-hidden="true">${icone}</span>
    <p class="livro-aviso__titulo">${titulo}</p>
    <p class="livro-aviso__texto">${texto}</p>
  </div>`;

  // ------------------------------------------------------------------ tela
  function abasCategorias(sec, categorias) {
    const barra = $('subcategory-tabs');
    if (categorias.length <= 1) { barra.classList.add('hidden'); barra.innerHTML = ''; return; }
    barra.classList.remove('hidden');
    barra.setAttribute('role', 'tablist');
    barra.setAttribute('aria-label', 'Subcategorias do capítulo');
    const aba = (valor, rotulo, conta) => html`<button type="button" class="aba ${currentSubcategory === valor ? 'is-ativa' : ''}" role="tab" aria-selected="${String(currentSubcategory === valor)}" data-acao="livro.categoria" data-arg="${valor}">${rotulo} <span class="aba__conta">${conta}</span></button>`;
    barra.innerHTML = String(html`${aba('ALL', 'Todos', sec.items.length)}${categorias.map(c => aba(c, c, sec.items.filter(i => categoria(i) === c).length))}`);
  }

  L.render = () => {
    const area = $('content-area');
    const barra = $('subcategory-tabs');
    const botaoNovo = $('add-item-btn');
    const botaoImportar = $('import-item-btn');
    $('header-actions-bar').classList.remove('hidden');

    // Busca em todos os capítulos
    if (searchQuery.trim()) {
      setHeaderIcon('🔍', '', { tela: true });
      $('current-section-title').textContent = `Busca: "${searchQuery}"`;
      $('current-section-subtitle').textContent = 'Filtrando registros em todos os capítulos liberados';
      barra.innerHTML = '';
      barra.classList.add('hidden');
      botaoNovo.classList.add('hidden');
      botaoImportar.classList.add('hidden');
      const achados = L.buscar(searchQuery);
      area.innerHTML = String(achados.length
        ? html`<p class="livro-conta">${achados.length} registro${achados.length > 1 ? 's' : ''} encontrado${achados.length > 1 ? 's' : ''}</p>${grade(achados.map(r => verbete(r.sec, r.item, true)))}`
        : aviso('📜', 'Nenhum registro encontrado', 'Tente outro termo. Itens de capítulos trancados só aparecem com o Modo Mestre ativo.'));
      return;
    }

    const sec = getCurrentSection();
    if (!sec) return;
    if (sec.restricted && !isGMMode) {
      currentSectionId = 'introducao';
      renderSidebar();
      L.render();
      return;
    }

    setHeaderIcon(sec.icon, '📖');
    $('current-section-title').textContent = sec.title;
    $('current-section-subtitle').textContent = sec.subtitle || '';
    botaoNovo.classList.toggle('hidden', !isGMMode);
    botaoImportar.classList.toggle('hidden', !isGMMode);

    const denso = BW.shell.layoutDoCapitulo(sec) !== 'livro';
    const categorias = [...new Set(sec.items.map(categoria))];
    abasCategorias(sec, categorias);
    const itens = currentSubcategory === 'ALL' ? sec.items : sec.items.filter(i => categoria(i) === currentSubcategory);

    if (!itens.length) {
      area.innerHTML = String(aviso('📜', 'Página em branco', isGMMode
        ? 'O Modo Mestre está ativo: use "＋ Novo registro" no topo para escrever neste capítulo.'
        : 'Ainda não há registros aqui. O Mestre pode escrevê-los com o Modo Mestre (☰ Capítulos → Modo Mestre).'));
      return;
    }

    const vaga = denso && itens.some(i => sanitizeImageSrc(i.image));
    area.innerHTML = String(currentSubcategory === 'ALL' && categorias.length > 1
      ? html`${categorias.map(c => {
          const doGrupo = itens.filter(i => categoria(i) === c);
          return html`<section class="livro-grupo" aria-label="${c}">
            <h3 class="livro-grupo__titulo"><span aria-hidden="true">✦</span> ${c} <span class="janela__conta">${doGrupo.length}</span></h3>
            ${grade(doGrupo.map(i => verbete(sec, i, false, vaga)), denso)}
          </section>`;
        })}`
      : grade(itens.map(i => verbete(sec, i, false, vaga)), denso));
  };

  // ------------------------------------------------------------------ leitura
  // Linhas de regra: "• Nome: texto" e "1. Nome: texto" ganham o nome em destaque
  function linhasDeRegra(texto) {
    return String(texto || '').split('\n').map((linha, i) => {
      const quebra = i ? html`<br>` : '';
      let m = linha.match(/^•\s(.+?):(.*)$/);
      if (m) return html`${quebra}<span class="leitura__marca" aria-hidden="true">▸</span> <strong>${m[1]}:</strong>${m[2]}`;
      m = linha.match(/^(\d+\.\s.+?):(.*)$/);
      if (m) return html`${quebra}<strong class="leitura__num">${m[1]}:</strong>${m[2]}`;
      return html`${quebra}${linha}`;
    });
  }
  const paragrafos = texto => String(texto || '').split('\n').map((l, i) => html`${i ? html`<br>` : ''}${l}`);
  const sinalDe = v => (String(v).startsWith('+') && v !== '+0' ? 'pos' : String(v).startsWith('-') ? 'neg' : 'zero');

  function tabelaAtributos(linhas, titulo) {
    if (!linhas || !linhas.length) return '';
    return html`<section class="janela">
      <h4 class="janela__titulo">${BW.ui.icone('grafico')} ${titulo} <span class="janela__dica">Bônus base</span></h4>
      <table class="tabela-livro">
        <thead><tr><th scope="col">Atributo</th><th scope="col" class="tabela-livro__num">Modificação</th></tr></thead>
        <tbody>${linhas.map(r => html`<tr><td>${r.attr}</td><td class="tabela-livro__num" data-sinal="${sinalDe(r.bonus)}">${r.bonus}</td></tr>`)}</tbody>
      </table>
    </section>`;
  }

  function tabelaPropria(t) {
    if (!t || !t.rows) return '';
    return html`<section class="janela">
      <h4 class="janela__titulo">${BW.ui.icone('regua')} ${t.title || 'Tabela Oficial'} <span class="janela__dica">Consulta rápida</span></h4>
      <div class="tabela-livro__rolagem">
        <table class="tabela-livro tabela-livro--centro">
          <thead><tr>${(t.headers || []).map(h => html`<th scope="col">${h}</th>`)}</tr></thead>
          <tbody>${t.rows.map(row => html`<tr>${row.map((c, i) => html`<td ${i % 2 === 1 ? html`class="tabela-livro__num" data-sinal="${sinalDe(c)}"` : ''}>${c}</td>`)}</tr>`)}</tbody>
        </table>
      </div>
    </section>`;
  }

  function poderes(lista, nota, titulo, tom) {
    if (!lista || !lista.length) return '';
    return html`<section class="janela poderes" data-tom="${tom}">
      <h4 class="janela__titulo">${BW.ui.icone('brilho')} ${titulo} <span class="janela__conta">${lista.length}</span></h4>
      <div class="janela__corpo">
        ${nota ? html`<p class="poderes__nota"><span aria-hidden="true">${BW.ui.icone('alfinete')}</span> <strong>Regra de escolha (Nível 1):</strong> ${nota}</p>` : ''}
        ${lista.map(sk => {
          const icone = sanitizeImageSrc(sk.icon);
          return html`<article class="poder">
            <div class="poder__icone">${icone ? html`<img src="${icone}" alt="" loading="lazy">` : html`<span aria-hidden="true">✦</span>`}</div>
            <div class="poder__corpo">
              <div class="poder__topo">
                <h5 class="poder__nome">${sk.name}</h5>
                ${sk.type ? html`<span class="chip chip--bonus">${sk.type}</span>` : ''}
                ${sk.rank ? html`<span class="chip poder__rank" data-rank="${String(sk.rank).trim().toUpperCase()}">Rank ${sk.rank}</span>` : ''}
              </div>
              <p class="poder__texto">${paragrafos(sk.desc)}</p>
            </div>
          </article>`;
        })}
      </div>
    </section>`;
  }

  // Caixas de destaque (item.callouts): exemplo, nota, atenção
  function destaques(lista) {
    if (!Array.isArray(lista) || !lista.length) return '';
    const tipos = BW.core.moldes.DESTAQUES;
    return html`${lista.map(d => {
      const tipo = tipos[d.kind] ? d.kind : 'note';
      return html`<aside class="destaque" data-tipo="${tipo}">
        <p class="destaque__titulo"><span aria-hidden="true">${tipos[tipo].icone}</span> ${d.title || tipos[tipo].nome}</p>
        ${d.text ? html`<p class="destaque__texto">${paragrafos(d.text)}</p>` : ''}
      </aside>`;
    })}`;
  }

  L.corpoLeitura = (sec, item) => {
    const img = sanitizeImageSrc(item.image);
    const atributos = tabelaAtributos(item.attributesTable, `Atributos base — ${item.title}`);
    const temSub = (item.subraces || []).length > 0;
    // Molde (core/moldes.js): Raça e Classe mostram a ficha técnica à parte do resto das regras
    const MO = BW.core.moldes;
    const moldeId = MO.moldeDoRegistro(item, sec);
    const def = MO.MOLDES[moldeId];
    const linhas = def.linhas.length ? MO.lerLinhas(item.stats || '', moldeId) : [];
    const tecnicas = linhas.filter(l => l.chave);
    const outras = tecnicas.length ? MO.outras(linhas).trim() : '';
    const rotuloRegras = def.rotulos.regras || 'Características & Regras';
    const ficha = tecnicas.length ? html`<section class="janela">
      <h4 class="janela__titulo">${BW.ui.icone('lista')} Ficha técnica</h4>
      <dl class="janela__corpo ficha-tecnica">${tecnicas.map(l => {
        const corpo = l.texto.slice(l.marca.length);
        const linha = (rot, val) => html`<div class="ficha-tecnica__linha"><dt>${rot}</dt><dd>${val}</dd></div>`;
        // DEF e ESQ dividem a mesma linha do texto, mas cada uma tem o seu rótulo na ficha
        if (l.chave === 'defesa') {
          const { def: d, esq: e } = MO.lerDefesa(corpo);
          if (d || e) return html`${d ? linha('Base de DEF', d) : ''}${e ? linha('Base de ESQ', e) : ''}`;
        }
        const i = corpo.indexOf(':');
        return linha(corpo.slice(0, i), corpo.slice(i + 1).trim());
      })}</dl>
    </section>` : '';
    return html`
      ${img ? html`<figure class="leitura__imagem"><img src="${img}" alt="${item.title}"></figure>` : ''}
      ${item.lore ? html`<section class="leitura__lore">
        <h4 class="leitura__rotulo"><span aria-hidden="true">${BW.ui.icone('pergaminho')}</span> Crônicas &amp; Descrição</h4>
        <p>${paragrafos(item.lore)}</p>
      </section>` : ''}
      ${tabelaPropria(item.customTable)}
      ${ficha ? html`<div class="leitura__regras ${atributos ? 'leitura__regras--com-tabela' : ''}">${ficha}${atributos}</div>
        ${outras ? html`<section class="janela">
          <h4 class="janela__titulo">${BW.ui.icone('engrenagem')} ${rotuloRegras}</h4>
          <div class="janela__corpo leitura__stats">${linhasDeRegra(outras)}</div>
        </section>` : ''}`
      : item.stats || atributos ? html`<div class="leitura__regras ${atributos ? 'leitura__regras--com-tabela' : ''}">
        ${item.stats ? html`<section class="janela">
          <h4 class="janela__titulo">${BW.ui.icone('engrenagem')} Características &amp; Regras</h4>
          <div class="janela__corpo leitura__stats ${moldeId === 'geral' ? 'leitura__stats--texto' : ''}">${linhasDeRegra(item.stats)}</div>
        </section>` : ''}
        ${atributos}
      </div>` : ''}
      ${destaques(item.callouts)}
      ${poderes(item.skills, item.skillChoiceNote, temSub ? 'Habilidades base (comuns)' : 'Habilidades', 'ouro')}
      ${temSub ? html`<section class="leitura__subracas">
        <h4 class="livro-grupo__titulo"><span aria-hidden="true">${BW.ui.icone('raca')}</span> Sub-raças &amp; Linhagens <span class="janela__conta">${item.subraces.length}</span></h4>
        ${item.subraces.map(sr => html`<section class="janela subraca">
          <h4 class="janela__titulo">${BW.ui.icone('emblema')} ${sr.name} ${sr.badge ? html`<span class="chip">${sr.badge}</span>` : ''}</h4>
          <div class="janela__corpo">
            ${sr.desc ? html`<p class="subraca__texto">${paragrafos(sr.desc)}</p>` : ''}
            ${tabelaAtributos(sr.attributesTable, `Atributos — ${sr.name}`)}
            ${poderes(getNormalizedSubraceSkills(sr), sr.skillChoiceNote, `Habilidades — ${sr.name}`, 'roxo')}
          </div>
        </section>`)}
      </section>` : ''}`;
  };

  L.abrir = (secId, itemId) => {
    const sec = appData.sections.find(s => s.id === secId);
    if (!sec) return;
    if (sec.restricted && !isGMMode) { showToast('🔒 Conteúdo restrito ao Modo Mestre.', 'warning'); return; }
    const item = sec.items.find(i => i.id === itemId);
    if (!item) return;

    $('modal-icon').innerHTML = renderIconHTML(item.icon, '📜', 44);
    $('modal-title').textContent = item.title;
    $('modal-subtitle').textContent = item.subtitle || sec.title;
    const selo = $('modal-badge');
    selo.textContent = item.badge || '';
    selo.classList.toggle('hidden', !item.badge);

    const editar = $('modal-edit-btn');
    const apagar = $('modal-delete-btn');
    editar.classList.toggle('hidden', !isGMMode);
    apagar.classList.toggle('hidden', !isGMMode);
    editar.onclick = isGMMode ? () => { closeDetailModal(); openEditorModal(secId, itemId); } : null;
    apagar.onclick = isGMMode ? () => { closeDetailModal(); deleteItem(secId, itemId); } : null;

    $('modal-body').innerHTML = String(L.corpoLeitura(sec, item));
    const modal = $('detail-modal');
    modal.classList.remove('hidden');
    modal.scrollTop = 0;
    $('modal-body').scrollTop = 0;
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const par = arg => { const i = String(arg).indexOf('|'); return [arg.slice(0, i), arg.slice(i + 1)]; };
  A('livro.abrir', arg => { const [s, i] = par(arg); L.abrir(s, i); });
  A('livro.editar', arg => { const [s, i] = par(arg); openEditorModal(s, i); });
  A('livro.mover', arg => { const [s, i] = par(arg); openMoveItemModal(s, i); });
  A('livro.apagar', arg => { const [s, i] = par(arg); deleteItem(s, i); });
  A('livro.categoria', cat => selectSubcategory(cat));

  // Janelas do Livro e do Mestre
  A('modal.senhaFechar', () => closeGMPasswordModal());
  A('modal.leituraFechar', () => closeDetailModal());
  A('modal.capituloFechar', () => closeSectionModal());
  A('modal.confirmarFechar', () => closeConfirmModal());
  A('modal.moverFechar', () => closeMoveItemModal());
  A('modal.moverConfirmar', () => confirmMoveItem());

  // Campo de ícone (emoji ou imagem): arg = "idDoCampo|idDaPrevia|emojiPadrao"
  const icone = arg => String(arg).split('|');
  A('icone.previa', arg => { const [c, p, r] = icone(arg); refreshIconFieldPreview(c, p, r); });
  A('icone.enviar', arg => { const [c, p, r] = icone(arg); iconFieldUpload(c, p, r); });
  A('icone.enquadrar', arg => { const [c, p, r] = icone(arg); iconFieldReframe(c, p, r); });
  A('icone.limpar', arg => { const [c, p, r] = icone(arg); iconFieldClear(c, p, r); });

  // Senha do Mestre (o formulário já existe no HTML; o script roda depois dele)
  const form = $('gm-password-form');
  if (form) form.addEventListener('submit', ev => submitGMPassword(ev));

  // Clicar fora do painel de leitura fecha o painel. O fundo não recebe cliques (a ficha ao lado continua
  // usável), então quem escuta é o documento. Ficam de fora: outra janela aberta por cima, avisos e os
  // links do Códex (que só trocam o verbete).
  const leitura = $('detail-modal');
  if (leitura) document.addEventListener('pointerdown', ev => {
    if (leitura.classList.contains('hidden') || ev.button > 0) return;
    const alvo = ev.target;
    if (!(alvo instanceof Element) || !alvo.isConnected || leitura.querySelector('.modal__caixa').contains(alvo)) return;
    if (alvo.closest('.modal:not(#detail-modal), [role="dialog"]:not(#detail-modal), .toast, #toast-container, [data-acao="codex.abrir"], .codex-link')) return;
    closeDetailModal();
  }, true);

  // Painel lateral redimensionável: arrastar a borda esquerda muda a largura
  // (guardada em localStorage; duplo clique volta ao padrão). Teclado: ← → no puxador.
  const CHAVE_LARGURA = 'bw_leitura_largura_v1';
  const caixa = leitura && leitura.querySelector('.modal__caixa');
  if (caixa) {
    const limitar = l => Math.round(Math.max(380, Math.min(l, window.innerWidth - 80)));
    const aplicar = l => { if (l) caixa.style.setProperty('--leitura-largura', `${limitar(l)}px`); else caixa.style.removeProperty('--leitura-largura'); };
    const salva = Number(localStorage.getItem(CHAVE_LARGURA)) || 0;
    if (salva) aplicar(salva);
    const puxador = document.createElement('div');
    puxador.className = 'leitura-puxador';
    puxador.setAttribute('role', 'separator');
    puxador.setAttribute('aria-orientation', 'vertical');
    puxador.setAttribute('aria-label', 'Largura do painel (arraste; duplo clique volta ao padrão)');
    puxador.title = 'Arraste para mudar a largura · duplo clique volta ao padrão';
    puxador.tabIndex = 0;
    caixa.prepend(puxador);
    const guardar = () => localStorage.setItem(CHAVE_LARGURA, String(Math.round(caixa.getBoundingClientRect().width)));
    puxador.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      puxador.setPointerCapture(ev.pointerId);
      caixa.classList.add('is-arrastando');
      const mover = e => aplicar(window.innerWidth - e.clientX);
      const soltar = () => {
        puxador.removeEventListener('pointermove', mover);
        caixa.classList.remove('is-arrastando');
        guardar();
      };
      puxador.addEventListener('pointermove', mover);
      puxador.addEventListener('pointerup', soltar, { once: true });
      puxador.addEventListener('pointercancel', soltar, { once: true });
    });
    puxador.addEventListener('dblclick', () => { aplicar(0); localStorage.removeItem(CHAVE_LARGURA); });
    puxador.addEventListener('keydown', ev => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault();
      aplicar(caixa.getBoundingClientRect().width + (ev.key === 'ArrowLeft' ? 40 : -40));
      guardar();
    });
  }
})();
