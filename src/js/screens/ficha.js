// =========================================================================
// TELA: FICHA DE PERSONAGEM (#ficha)
// Tela de status no estilo das fichas de JRPG: retrato, nível em cristal,
// vitais e atributos sempre à vista, tabela de afinidades sempre aberta e
// o resto em abas (Q / E trocam de aba).
//
// Regras e gravação continuam nas funções de sempre (updateSheetField,
// adjustSheetVital, updateSheetAttr…): esta tela só desenha e chama.
// Os ids que essas funções atualizam sem redesenhar a tela são mantidos:
//   vital-label-*, vital-bar-*, input-*Cur, input-extraCur-i, vital-bar-extra-i,
//   attr-mod-KEY, sheet-header-level-label, sheet-slot-selector,
//   sheet-death-door, sheet-effects-box e as seções sheet-sec-* (validador).
// As abas de listas ficam em ficha-blocos.js; inventário, ataques,
// progressão e galeria da História em ficha-equipo.js.
// =========================================================================
(() => {
  const { html, cru } = BW.ui;
  const C = BW.ui.c;
  const $ = id => document.getElementById(id);
  const F = BW.telas.ficha = {};

  const ATRIBUTOS = [
    ['FOR', 'Força'], ['VIT', 'Vitalidade'], ['AGI', 'Agilidade'], ['DES', 'Destreza'],
    ['INT', 'Inteligência'], ['MEN', 'Mentalidade'], ['CON', 'Conhecimento'], ['SOR', 'Sorte']
  ];
  const TETO_ATRIBUTO = 30; // escala visual da barra (não é limite de regra)
  const SOCIAIS = [
    ['Labia', 'Lábia'], ['Enganacao', 'Enganação'], ['Intimidacao', 'Intimidação'], ['Aparencia', 'Aparência'], ['Psique', 'Psique']
  ];
  const ABAS = [
    { id: 'combate', nome: 'Combate', icone: 'espadas' },
    { id: 'identidade', nome: 'Identidade', icone: 'emblema' },
    { id: 'pericias', nome: 'Perícias', icone: 'alvo' },
    { id: 'habilidades', nome: 'Habilidades', icone: 'brilho' },
    { id: 'slots', nome: 'Slots', icone: 'espada' },
    { id: 'inventario', nome: 'Inventário', icone: 'mochila' },
    { id: 'progressao', nome: 'Progressão', icone: 'grafico' },
    { id: 'historia', nome: 'História', icone: 'pergaminho' }
  ];
  const CORES_EXTRA = [['emerald', '🟢 Verde'], ['amber', '🟡 Âmbar'], ['purple', '🟣 Roxo'], ['cyan', '🔵 Ciano'], ['rose', '🔴 Rosa']];

  let abaAtual = 'combate';

  // Modo da Ficha (2.1): "jogar" (sessão: nada é campo de texto) ou "editar" (todos os campos).
  // Fica guardado no navegador; o antigo Modo Mesa (#mesa) abre a Ficha em "jogar".
  const CHAVE_MODO = 'bw_ficha_modo';
  F.modo = () => { try { return localStorage.getItem(CHAVE_MODO) === 'jogar' ? 'jogar' : 'editar'; } catch { return 'editar'; } };
  F.definirModo = modo => { try { localStorage.setItem(CHAVE_MODO, modo === 'jogar' ? 'jogar' : 'editar'); } catch { /* modo privado */ } };

  const sinal = n => (Number(n) > 0 ? '+' : '') + n;
  const sinalMod = m => (m > 0 ? 'pos' : m < 0 ? 'neg' : 'zero');
  const num = v => Number(v) || 0;

  // ------------------------------------------------------------------ partes
  function campo(rotulo, conteudo, extra = '') {
    return html`<label class="campo ${extra}"><span class="campo__rotulo">${rotulo}</span>${conteudo}</label>`;
  }
  // Campo de texto ligado a um caminho da ficha (salva a cada tecla)
  function texto(caminho, valor, dica = '') {
    return html`<input class="entrada" type="text" value="${valor ?? ''}" placeholder="${dica}" data-acao-digitar="ficha.texto" data-arg="${caminho}">`;
  }
  function numero(caminho, valor, { id = '', min = '' } = {}) {
    return html`<input class="entrada entrada--num" type="number" ${id ? html`id="${id}"` : ''} ${min !== '' ? html`min="${min}"` : ''} value="${num(valor)}" data-acao-digitar="ficha.numero" data-arg="${caminho}">`;
  }

  // ---- Barra de ferramentas ----
  // À vista: ficha ativa, Desfazer/Refazer e Mesa. O resto fica no "Mais".
  // Validar sai do menu (ao lado da ficha) só quando a ficha tem erro ou atenção.
  function barraFerramentas(s) {
    const problemas = BW.telas.paineis.problemas(s);
    return html`<div class="ficha-barra no-print">
      <div class="ficha-barra__grupo">
        <select id="sheet-slot-selector" class="entrada ficha-barra__fichas" aria-label="Ficha ativa" data-acao-mudar="ficha.trocar">
          ${sheetsStore.sheets.map(slot => html`<option value="${slot.id}" ${slot.id === sheetsStore.activeId ? 'selected' : ''}>${slot.data?.info?.name || 'Sem Nome'} (Nv ${slot.data?.info?.level || 1})</option>`)}
        </select>
        ${problemas ? BW.telas.paineis.seloValidador(s) : ''}
        ${cru(renderUndoButtonsHTML())}
      </div>
      <div class="ficha-barra__grupo">
        <span class="modo-ficha" role="group" aria-label="Modo da ficha">
          <button type="button" class="modo-ficha__botao" data-acao="ficha.modo" data-arg="jogar" aria-pressed="${String(F.modo() === 'jogar')}" title="Jogar: barras, ações com Usar, testes e histórico — sem campos de texto">${BW.ui.icone('dados')} Jogar</button>
          <button type="button" class="modo-ficha__botao" data-acao="ficha.modo" data-arg="editar" aria-pressed="${String(F.modo() === 'editar')}" title="Editar: todos os campos da ficha">${BW.ui.icone('lapis')} Editar</button>
        </span>
        <details class="ficha-mais">
          <summary class="btn btn--pequeno" title="Fichas, validar, imprimir, Roll20, criar e arquivos">☰ Mais</summary>
          <div class="ficha-mais__menu">
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.fichas">${BW.ui.icone('pasta')} Fichas (${sheetsStore.sheets.length})</button>
            ${!problemas ? BW.telas.paineis.seloValidador(s, 'btn--bloco') : ''}
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.roll20" title="Macros prontas para o Roll20">${BW.ui.icone('dados')} Roll20</button>
            <span class="ficha-mais__secao" title="Ficha em A4 para imprimir ou salvar em PDF">${BW.ui.icone('impressora')} Imprimir</span>
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.imprimir" data-arg="cheia" title="Tudo como está na ficha agora">${BW.ui.icone('nota')} Ficha completa</button>
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.imprimir" data-arg="maximos" title="Máximos, atributos e listas preenchidos; HP/MP/PA atuais, EXP e anotações em branco para o lápis">${BW.ui.icone('lapis')} Mesa: só valores máximos</button>
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.imprimir" data-arg="branca" title="Estrutura completa e vazia, para preencher à mão">⬜ Ficha em branco</button>
            <span class="ficha-mais__secao">Criar e arquivos</span>
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.wizard">${BW.ui.icone('personagem')} Wizard de Criação</button>
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.gerar">${BW.ui.icone('dados')} Gerar Personagem</button>
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.simular">${BW.ui.icone('alvo')} Simular Rolagens &amp; Dano</button>
            <button type="button" class="btn btn--pequeno btn--bloco" data-acao="ficha.exportar">${BW.ui.icone('exportar')} Exportar (.json)</button>
            <label class="btn btn--pequeno btn--bloco">${BW.ui.icone('importar')} Importar (.json)<input type="file" accept=".json" hidden data-acao-mudar="ficha.importar"></label>
            <button type="button" class="btn btn--pequeno btn--bloco btn--perigo" data-acao="ficha.limpar">↺ Limpar ficha</button>
          </div>
        </details>
      </div>
    </div>`;
  }

  // ---- Cabeça: retrato, nível, nome, EXP, defesas ----
  function cabeca(s) {
    const retrato = sanitizeImageSrc(s.portrait);
    const card = s.portraitMode === 'card';
    const lvl = Math.min(MAX_CHAR_LEVEL, Math.max(1, num(s.info.level) || 1));
    const exp = num(s.info.exp);
    const pronto = exp >= EXP_PER_LEVEL && lvl < MAX_CHAR_LEVEL;
    const origem = [s.info.race, s.info.subrace].filter(Boolean).join(' · ') || 'Raça não definida';
    const classe = s.info.mainClass || 'Classe não definida';
    const subclasses = String(s.info.subclasses || '').split(',').map(x => x.trim()).filter(Boolean);
    const defesa = (rotulo, caminho, valor, tom, tipo = 'number') => html`<label class="ficha-defesa ficha-defesa--${tom}">
        <span class="ficha-defesa__rotulo">${rotulo}</span>
        ${tipo === 'number'
          ? html`<input class="ficha-defesa__valor" type="number" value="${num(valor)}" data-acao-digitar="ficha.numero" data-arg="${caminho}">`
          : html`<input class="ficha-defesa__valor" type="text" value="${valor ?? ''}" data-acao-digitar="ficha.texto" data-arg="${caminho}">`}
      </label>`;
    return html`<section class="ficha-cabeca janela">
      <div class="ficha-retrato ${card ? 'ficha-retrato--card' : ''}">
        <div class="ficha-retrato__moldura">
          ${retrato ? html`<img src="${retrato}" alt="Retrato de ${s.info.name || 'personagem'}">` : html`<span aria-hidden="true">${BW.ui.icone('personagem')}</span>`}
        </div>
        <div class="ficha-retrato__acoes no-print">
          <label class="btn btn--pequeno" title="Enviar imagem do retrato">${BW.ui.icone('camera')} Foto<input type="file" accept="image/*" hidden data-acao-mudar="ficha.retrato"></label>
          <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.formatoRetrato" data-arg="${card ? 'square' : 'card'}" title="Alternar entre quadrado (1:1) e card (5:7)">${card ? '🃏 Card' : '🔲 1:1'}</button>
        </div>
      </div>

      <div class="ficha-ident">
        <div class="ficha-ident__topo">
          <span class="cristal cristal--g" title="Nível do personagem"><b id="sheet-header-level-label">${lvl}</b></span>
          <div class="ficha-ident__textos">
            <h2 class="ficha-ident__nome" id="ficha-nome">${s.info.name || 'Sem Nome'}</h2>
            <p class="ficha-ident__linha"><span id="ficha-origem">${origem}</span> — <span id="ficha-classe">${classe}</span></p>
            ${subclasses.length ? html`<p class="ficha-ident__chips">${subclasses.map(t => C.Chip({ texto: t, tom: 'ouro' }))}</p>` : ''}
          </div>
        </div>
        <div class="ficha-exp">
          <span class="rotulo">EXP</span>
          <div class="medidor">${C.Barra({ atual: exp, max: EXP_PER_LEVEL, tipo: 'exp' })}<span class="medidor__num">${exp}/${EXP_PER_LEVEL}</span></div>
          ${lvl < MAX_CHAR_LEVEL
            ? html`<button type="button" class="btn btn--pequeno ${pronto ? 'btn--primario' : ''} no-print" data-acao="ficha.subirNivel">${BW.ui.icone('subir')} Subir de Nível</button>`
            : html`<span class="chip chip--ouro">Nível máximo</span>`}
        </div>
        <div class="ficha-defesas">
          ${defesa('DEF', 'vitals.def', s.vitals.def, 'def')}
          ${defesa('ESQ', 'vitals.esq', s.vitals.esq, 'esq')}
          ${defesa('PP', 'vitals.pp', s.vitals.pp, 'pp')}
          ${defesa('Desl.', 'vitals.speed', s.vitals.speed, 'desl', 'text')}
          ${defesa('Heroico', 'vitals.heroPoints', s.vitals.heroPoints, 'heroi')}
        </div>
        <button type="button" class="btn btn--pequeno btn--fantasma no-print ficha-defesas__calcular" data-acao="ficha.calcular" title="Calcula DEF, ESQ, PP, Deslocamento e PA pela ficha e mostra de onde vem cada número. Os campos continuam editáveis à mão.">🧮 Calcular DEF/ESQ/PP/PA</button>
      </div>
    </section>`;
  }

  // ---- Vitais (HP, MP, PA, barras extras, Porta da Morte, efeitos) ----
  // Toque na barra (ou no número) abre o ajuste: quantidade + Dano / Cura / Definir,
  // atalhos rápidos e o máximo. Tudo passa por adjustSheetVital / adjustSheetExtraBar
  // (Porta da Morte, limites e gravação continuam lá).
  function ajusteVital({ alvo, rotulo, max, chips, acaoPasso, prefixo, maxAcao, maxArg }) {
    return html`<div class="vital__pop no-print" id="vital-pop-${alvo}" hidden>
      <div class="vital__modos">
        <input class="entrada entrada--num vital__qtd bw-no-step" type="number" min="0" inputmode="numeric" placeholder="Qtd." aria-label="Quantidade de ${rotulo}" data-vital-qtd>
        <button type="button" class="btn btn--pequeno vital__modo vital__modo--dano" data-acao="ficha.vitalAplicar" data-arg="${alvo}|dano">Dano</button>
        <button type="button" class="btn btn--pequeno vital__modo vital__modo--cura" data-acao="ficha.vitalAplicar" data-arg="${alvo}|cura">Cura</button>
        <button type="button" class="btn btn--pequeno vital__modo" data-acao="ficha.vitalAplicar" data-arg="${alvo}|definir">Definir</button>
      </div>
      <div class="vital__chips">
        ${chips.map(p => html`<button type="button" class="vital__chip${p < 0 ? ' vital__chip--menos' : ''}" data-acao="${acaoPasso}" data-arg="${prefixo}|${p}">${p > 0 ? '+' + p : p}</button>`)}
      </div>
      <label class="vital__max"><span>Máximo</span>
        <input class="entrada entrada--num vital__entrada bw-no-step" type="number" min="0" value="${max}" aria-label="${rotulo} máximo" data-acao-digitar="${maxAcao}" data-arg="${maxArg}">
      </label>
    </div>`;
  }

  function vital({ tipo, rotulo, cur, max, chips, chaveMax }) {
    return html`<div class="vital vital--${tipo}" data-vital="${tipo}">
      <div class="vital__topo">
        <span class="rotulo">${rotulo}</span>
        <button type="button" class="vital__abrir" data-acao="ficha.vitalPop" data-arg="${tipo}" aria-expanded="false" aria-controls="vital-pop-${tipo}" title="Ajustar ${rotulo}">
          <span class="medidor__num" id="vital-label-${tipo}">${cur}/${max}</span>${BW.ui.icone('lapis')}
        </button>
      </div>
      <div class="vital__barra" data-acao="ficha.vitalPop" data-arg="${tipo}">${C.Barra({ atual: cur, max, tipo, id: `vital-bar-${tipo}` })}</div>
      ${ajusteVital({ alvo: tipo, rotulo, max, chips, acaoPasso: 'ficha.vital', prefixo: tipo, maxAcao: 'ficha.numero', maxArg: chaveMax })}
    </div>`;
  }

  // jogar: nome só para ler (sem campo, cor nem remover) — modo Jogar
  function barraExtra(bar, i, { jogar = false } = {}) {
    const nome = bar.name || 'Barra';
    return html`<div class="vital vital--extra" data-cor="${bar.color || 'emerald'}" data-vital="x${i}">
      <div class="vital__topo">
        ${jogar ? html`<span class="rotulo vital__nome-fixo">${nome}</span>` : html`<input class="vital__nome" type="text" value="${bar.name || ''}" placeholder="Ex: ATP, Fúria…" aria-label="Nome da barra" data-acao-digitar="ficha.extraTexto" data-arg="${i}">
        <select class="vital__cor no-print" aria-label="Cor da barra" data-acao-mudar="ficha.extraCor" data-arg="${i}">
          ${CORES_EXTRA.map(([v, n]) => html`<option value="${v}" ${bar.color === v ? 'selected' : ''}>${n}</option>`)}
        </select>`}
        <button type="button" class="vital__abrir" data-acao="ficha.vitalPop" data-arg="x${i}" aria-expanded="false" aria-controls="vital-pop-x${i}" title="Ajustar ${nome}">
          <span class="medidor__num" id="vital-label-extra-${i}">${num(bar.cur)}/${num(bar.max)}</span>${BW.ui.icone('lapis')}
        </button>
        ${jogar ? '' : html`<button type="button" class="btn btn--pequeno btn--fantasma no-print" data-acao="ficha.extraRemover" data-arg="${i}" aria-label="Remover barra">✕</button>`}
      </div>
      <div class="vital__barra" data-acao="ficha.vitalPop" data-arg="x${i}">${C.Barra({ atual: bar.cur, max: bar.max, id: `vital-bar-extra-${i}` })}</div>
      ${ajusteVital({ alvo: 'x' + i, rotulo: nome, max: num(bar.max), chips: [-2, -1, 1, 2], acaoPasso: 'ficha.extra', prefixo: i, maxAcao: 'ficha.extraNum', maxArg: i + '|max' })}
    </div>`;
  }

  F.partes = { vital: a => vital(a), barraExtra: (b, i) => barraExtra(b, i, { jogar: true }) };

  function vitais(s) {
    const v = s.vitals;
    return html`<section id="sheet-sec-vitals" class="janela ficha-vitais">
      <h3 class="janela__titulo">Vitais
        <span class="janela__acoes no-print">
          <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.extraNova">＋ Barra extra</button>
          <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.calcular" title="Calcula DEF, ESQ, PP, Deslocamento e PA pela ficha (atributos, raça, classe, itens equipados e habilidades) e mostra de onde vem cada número">🧮 Calcular</button>
        </span>
      </h3>
      <div class="janela__corpo ficha-vitais__corpo">
        ${vital({ tipo: 'hp', rotulo: 'HP', cur: v.hpCur, max: v.hpMax, chips: [-10, -5, -1, 1, 5, 10], chaveMax: 'vitals.hpMax' })}
        ${vital({ tipo: 'mp', rotulo: 'MP', cur: v.mpCur, max: v.mpMax, chips: [-10, -5, -1, 1, 5, 10], chaveMax: 'vitals.mpMax' })}
        ${vital({ tipo: 'pa', rotulo: 'PA', cur: v.paCur, max: v.paMax, chips: [-2, -1, 1, 2], chaveMax: 'vitals.paMax' })}
        <div class="vital__pa">
          ${campo('PA Inicial', numero('vitals.paInit', v.paInit))}
          ${campo('PA Regen', numero('vitals.paRegen', v.paRegen))}
          <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.paRegen" title="Soma o PA Regen ao PA atual">＋Regen</button>
          <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.paInicial" title="Volta ao PA Inicial (ex.: fim de combate)">↺ Inicial</button>
        </div>
        ${(v.extraBars || []).map(barraExtra)}
        <div id="sheet-death-door" class="ficha-morte">${cru(bwDeathBoxInner(s))}</div>
        ${BW.ui.efeitos.bloco(s)}
      </div>
    </section>`;
  }

  // ---- Atributos (8 primários + 5 sociais) ----
  function atributos(s) {
    return html`<section id="sheet-sec-attrs" class="janela ficha-atrs">
      <h3 class="janela__titulo">Atributos <span class="janela__dica no-print">${BW.ui.icone('dados')} rola 3d6 + MOD</span></h3>
      <div class="janela__corpo">
        <div class="painel">
          ${ATRIBUTOS.map(([k, nome]) => {
            const val = s.attributes[k] ?? 5;
            const mod = calcBitsWorldModifier(val);
            return html`<div class="atr">
              <span class="rotulo" title="${nome}">${k}</span>
              <input class="atr__valor" type="number" value="${val}" aria-label="${nome}" data-acao-digitar="ficha.atributo" data-arg="${k}">
              <span class="atr__mod" id="attr-mod-${k}" data-sinal="${sinalMod(mod)}" title="Modificador">${formatMod(mod)}</span>
              ${C.Barra({ atual: num(val), max: TETO_ATRIBUTO, id: `ficha-atr-barra-${k}` })}
              <button type="button" class="btn btn--icone btn--pequeno btn--fantasma no-print" data-acao="ficha.rolarAtributo" data-arg="${k}" title="Rolar 3d6 + ${k} (${formatMod(mod)})">${BW.ui.icone('dados')}</button>
            </div>`;
          })}
        </div>
        <h4 class="ficha-subtitulo">Atributos Sociais</h4>
        <div class="sociais">
          ${SOCIAIS.map(([k, nome]) => html`<div class="social">
            <span class="social__nome">${nome}</span>
            <input class="atr__valor" type="number" value="${num(s.social[k])}" aria-label="${nome}" data-acao-digitar="ficha.numero" data-arg="social.${k}">
            <button type="button" class="btn btn--icone btn--pequeno btn--fantasma no-print" data-acao="ficha.rolarSocial" data-arg="${k}" title="Rolar 3d6 + ${nome}">${BW.ui.icone('dados')}</button>
          </div>`)}
        </div>
      </div>
    </section>`;
  }

  // ---- Afinidades (faixa sempre à vista; o elemento tocado abre o cartão) ----
  const affAberta = { base: null, sup: null };
  function afinidades(s) {
    const comFisico = BW.core.temAfinidadeFisica(s);
    const lista = comFisico ? [...BASE_ELEMENTS_LIST, { id: 'fisico', name: 'Físico', physical: true }] : BASE_ELEMENTS_LIST;
    const base = lista.map(el => {
      const e = s.elements[el.id] || { control: 0, affinity: 'Neutro' };
      const iconeProprio = !el.physical && appData.elementIcons?.[el.id]?.icon;
      return {
        chave: el.id,
        nome: el.name,
        icone: el.physical ? '🗡️' : cru(renderElementIconHTML(el, 40)),
        afinidade: e.affinity,
        controle: el.physical ? null : num(e.control),
        extra: el.physical
          ? html`<button type="button" class="btn btn--pequeno btn--fantasma no-print" data-acao="ficha.fisicoRemover" title="Tira a afinidade física da ficha (volta a Neutro)">✕ Remover</button>`
          : isGMMode ? html`<span class="no-print afinidade__mestre">
            <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.iconeElemento" data-arg="${el.id}" title="Ícone customizado (Mestre)">${BW.ui.icone('imagem')} Ícone</button>
            ${iconeProprio ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.iconeElementoLimpar" data-arg="${el.id}" title="Voltar ao emoji">✕</button>` : ''}
          </span>` : ''
      };
    });
    const sup = (s.superiorElements || []).map((e, i) => ({
      chave: `sup:${i}`,
      nome: e.name || 'Sem nome',
      icone: cru(renderIconHTML(e.icon || '💠', '💠', 40)),
      afinidade: e.affinity || 'Neutro',
      controle: num(e.control),
      extra: html`<div class="ficha-superior no-print">
        <button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.supIcone" data-arg="${i}" title="Enviar uma imagem como ícone">${BW.ui.icone('imagem')}</button>
        ${isImageIcon(e.icon)
          ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.supIconeLimpar" data-arg="${i}" title="Voltar ao emoji">✕</button>`
          : html`<input class="entrada ficha-superior__emoji" type="text" value="${e.icon || '💠'}" aria-label="Emoji do elemento" data-acao-mudar="ficha.supEmoji" data-arg="${i}">`}
        <input class="entrada" type="text" value="${e.name || ''}" placeholder="Ex: Magma, Puro…" aria-label="Nome do elemento superior" data-acao-digitar="ficha.supNome" data-arg="${i}">
        ${F.blocos.mover('superiorElements', i, s.superiorElements.length)}
        <button type="button" class="btn btn--pequeno btn--perigo" data-acao="ficha.supRemover" data-arg="${i}" aria-label="Remover elemento superior">✕</button>
      </div>`
    }));
    const editavel = { acaoControle: 'ficha.controle', acaoAfinidade: 'ficha.afinidade' };
    const faixa = grupo => ({ grupo, aberta: affAberta[grupo], acao: 'ficha.afinidadeVer' });
    return html`<section id="sheet-sec-elements" class="janela ficha-afinidades">
      <h3 class="janela__titulo">Afinidades &amp; Controle Elemental</h3>
      <div class="janela__corpo">
        ${C.Afinidades({ elementos: base, editavel, faixa: faixa('base') })}
        ${comFisico ? '' : html`<p class="ficha-fisico no-print"><button type="button" class="btn btn--pequeno" data-acao="ficha.fisicoNovo">＋ Afinidade Física</button> <span>Rara: só se a raça, uma habilidade ou o Mestre der resistência ou fraqueza a dano físico.</span></p>`}
        <div class="ficha-afinidades__sup">
          <h4 class="ficha-subtitulo">Elementos Superiores &amp; Fusões
            <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.supNovo">＋ Adicionar</button>
          </h4>
          ${sup.length ? C.Afinidades({ elementos: sup, editavel, legenda: false, faixa: faixa('sup') }) : html`<p class="ficha-vazio">Nenhum elemento superior cadastrado.</p>`}
        </div>
      </div>
    </section>`;
  }

  // ---- Abas ----
  function abaCombate(s) {
    const en = num(s.vitals.energy ?? 3);
    const hu = num(s.vitals.mood ?? 3);
    const ie = getEnergyStateInfo(en);
    const ih = getMoodStateInfo(hu);
    const estado = (rotulo, prop, valor, info, tom) => html`<div class="estado" data-tom="${tom}">
      <div class="estado__topo"><span class="rotulo">${rotulo}</span><strong>${info.label}</strong></div>
      <div class="estado__ctrl">
        <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.estado" data-arg="${prop}|-1">−1</button>
        <input class="entrada entrada--num bw-no-step" type="number" min="-10" max="10" value="${valor}" aria-label="${rotulo}" data-acao-digitar="ficha.numero" data-acao-mudar="ficha.redesenhar" data-arg="vitals.${prop}">
        <button type="button" class="btn btn--pequeno no-print" data-acao="ficha.estado" data-arg="${prop}|1">+1</button>
      </div>
      <p class="estado__efeito">${info.effect}</p>
    </div>`;
    const tomE = en >= 3 ? 'bom' : en >= 1 ? 'normal' : en === 0 ? 'alerta' : 'ruim';
    const tomH = hu >= 2 ? 'bom' : hu >= 0 ? 'normal' : 'ruim';
    return html`<div class="ficha-grade">
      <section class="janela">
        <h3 class="janela__titulo">Energia &amp; Humor</h3>
        <div class="janela__corpo ficha-estados">
          ${estado('Energia', 'energy', en, ie, tomE)}
          ${estado('Humor', 'mood', hu, ih, tomH)}
        </div>
      </section>
      <section class="janela no-print">
        <h3 class="janela__titulo">Descansos</h3>
        <div class="janela__corpo ficha-descansos">
          <button type="button" class="btn" data-acao="ficha.descanso" data-arg="0.25" title="1–2h: recupera 25% de HP/MP">Curto 25%</button>
          <button type="button" class="btn" data-acao="ficha.descanso" data-arg="0.5" title="3–5h: recupera 50% de HP/MP">Curto 50%</button>
          <button type="button" class="btn" data-acao="ficha.descanso" data-arg="0.75" title="6h: recupera 75% de HP/MP">Curto 75%</button>
          <button type="button" class="btn btn--primario" data-acao="ficha.descansoLongo" title="7h+: recupera 100% de HP/MP, PA Inicial e limpa a Porta da Morte">${BW.ui.icone('descanso')} Longo 100%</button>
        </div>
      </section>
    </div>
    ${F.equipo.ataques(s)}`;
  }

  function abaIdentidade(s) {
    const catalog = getGrimoireCatalog();
    const racaAtual = catalog.races.find(r => r.title.toLowerCase() === (s.info.race || '').toLowerCase());
    const token = sanitizeImageSrc(s.token);

    const pickerRaca = renderSearchPicker('sheet-race',
      catalog.races.map(r => ({ value: r.id, label: r.title, icon: r.icon || '🧬', group: r.category || 'Raça', owned: r.title.toLowerCase() === (s.info.race || '').toLowerCase() })),
      (id, opt) => opt.owned
        ? showConfirmModal({
            title: '🧬 Reaplicar Raça',
            message: `"${opt.label}" já é a raça desta ficha. Reaplicar soma de novo os bônus de Controle Elemental. Continuar?`,
            confirmText: 'Reaplicar',
            onConfirm: () => pullRaceToSheet(id)
          })
        : pullRaceToSheet(id),
      { placeholder: '🧬 Puxar Raça do Grimório' });

    const pickerSubraca = racaAtual && racaAtual.subraces && racaAtual.subraces.length
      ? renderSearchPicker('sheet-subrace',
          racaAtual.subraces.map((sr, idx) => ({ value: idx, label: sr.name, group: sr.badge || racaAtual.title })),
          idx => pullSubraceToSheet(racaAtual.title, idx),
          { placeholder: '⚜️ Escolher Sub-Raça' })
      : '';

    const pickerClasse = renderSearchPicker('sheet-class',
      catalog.classes.map(c => ({ value: c.id, label: c.title, icon: c.icon || '⚔️', group: c.category || 'Classe', owned: c.title.toLowerCase() === (s.info.mainClass || '').toLowerCase() })),
      id => pullClassToSheet(id),
      { placeholder: '⚔️ Puxar Classe do Grimório' });

    const pickerSubclasse = catalog.subclasses.length
      ? renderSearchPicker('sheet-subclass',
          catalog.subclasses.map(sc => ({ value: sc.title, label: sc.title, icon: sc.icon || '⚜️', group: sc.badge || 'Subclasse', owned: (s.info.subclasses || '').toLowerCase().includes(sc.title.toLowerCase()) })),
          title => {
            updateSheetField('info.subclasses', (playerSheet.info.subclasses ? playerSheet.info.subclasses + ', ' : '') + title);
            registerSubclassNoteOnSheet(playerSheet, title);
            savePlayerSheet();
            renderCharacterSheetView();
            showToast(`⚜️ Subclasse "${title}" anotada (sem mexer no Valor de Subclasse). Para adquirir com as regras completas, use o ⬆️ Level Up.`, 'success');
          },
          { placeholder: '⚜️ Adicionar Subclasse do Grimório' })
      : '';

    const lvl = Math.min(20, Math.max(1, num(s.info.level) || 1));
    return html`<section id="sheet-sec-identity" class="janela">
      <h3 class="janela__titulo">Identidade &amp; Antecedentes</h3>
      <div class="janela__corpo ficha-identidade">
        <div class="ficha-token">
          <span class="campo__rotulo">Token</span>
          <div class="ficha-token__moldura">${token ? html`<img src="${token}" alt="Token">` : html`<span aria-hidden="true">${BW.ui.icone('moedas')}</span>`}</div>
          <div class="ficha-token__acoes no-print">
            <label class="btn btn--pequeno" title="PNG com fundo transparente fica melhor">${BW.ui.icone('moedas')} Enviar<input type="file" accept="image/*" hidden data-acao-mudar="ficha.token"></label>
            ${s.token ? html`<button type="button" class="btn btn--pequeno btn--fantasma" data-acao="ficha.tokenLimpar" aria-label="Remover token">✕</button>` : ''}
          </div>
        </div>
        <div class="ficha-campos">
          ${campo('Nome do personagem', texto('info.name', s.info.name, 'Ex: Kaelen Drakos'), 'ficha-campos--largo')}
          ${campo('Jogador', texto('info.player', s.info.player, 'Seu nome'))}
          ${campo('Sexo', texto('info.sex', s.info.sex, 'M / F'))}
          <div class="campo"><span class="campo__rotulo">Raça</span><div class="no-print">${cru(pickerRaca)}</div>${texto('info.race', s.info.race, 'Raça selecionada…')}</div>
          <div class="campo"><span class="campo__rotulo">Sub-raça / Variante</span>${pickerSubraca ? html`<div class="no-print">${cru(pickerSubraca)}</div>` : ''}${texto('info.subrace', s.info.subrace, 'Opcional')}</div>
          ${campo('Tendência', texto('info.alignment', s.info.alignment))}
          <div class="campo"><span class="campo__rotulo">Classe principal</span><div class="no-print">${cru(pickerClasse)}</div>${texto('info.mainClass', s.info.mainClass, 'Classe principal…')}</div>
          <div class="campo ficha-campos--largo"><span class="campo__rotulo">Subclasses / Títulos</span>${pickerSubclasse ? html`<div class="no-print">${cru(pickerSubclasse)}</div>` : ''}${texto('info.subclasses', s.info.subclasses, 'Ex: Arcane Warrior (Nv 3)')}</div>
          <label class="campo" title="Para subir de nível use ⬆️ Subir de Nível. Este campo é só para correções do Mestre.">
            <span class="campo__rotulo">Nível (correção manual)</span>
            <input class="entrada entrada--num" type="number" min="1" max="20" value="${lvl}" data-acao-mudar="ficha.nivel" data-arg="info.level">
          </label>
          ${campo('Idade', texto('info.age', s.info.age, 'Ex: 22 anos'))}
          ${campo('Altura', texto('info.height', s.info.height, 'Ex: 1,78m'))}
          ${campo('Peso', texto('info.weight', s.info.weight, 'Ex: 79kg'))}
          ${campo('Trabalho / Ofício', texto('info.work', s.info.work, 'Ex: Ferreiro, Mercenário'))}
          ${campo('Vínculo', texto('info.bond', s.info.bond, 'Laço com o grupo ou NPC…'))}
          ${campo('Locais', texto('info.places', s.info.places, 'Lugares importantes…'))}
          ${campo('Objetivos', texto('info.goals', s.info.goals, 'Meta pessoal…'))}
          <div class="campo ficha-campos--todo"><span class="campo__rotulo">Traços de personalidade</span>
            ${F.blocos.pecas.caixaTexto(s.info.personality, 'ficha.texto', 'info.personality', 'Temperamento, manias, ideais, medos e jeito de agir do personagem...')}
          </div>
        </div>
      </div>
    </section>`;
  }

  function abaHistoria(s) {
    return html`<section id="sheet-sec-story" class="janela">
      <h3 class="janela__titulo">Background &amp; História</h3>
      <div class="janela__corpo texto">
        ${F.blocos.pecas.caixaTexto(s.background, 'ficha.texto', 'background', 'Escreva aqui a história completa do seu personagem... (arraste o canto inferior para expandir mais)', 'entrada--historia')}
        ${F.equipo.galeria(s)}
      </div>
    </section>`;
  }

  const CONTEUDO_ABA = {
    combate: abaCombate,
    identidade: abaIdentidade,
    pericias: s => F.blocos.pericias(s),
    habilidades: s => F.blocos.habilidades(s),
    slots: s => F.blocos.slots(s),
    inventario: s => F.equipo.inventario(s),
    progressao: s => F.equipo.progressao(s),
    historia: abaHistoria
  };

  // Abas logo abaixo do cabeçalho do personagem, presas ao rolar (1.8). Os painéis
  // continuam no fim da ficha: tocar numa aba troca o painel e rola até ele;
  // "Status" volta para Vitais, Atributos e Afinidades.
  function navAbas() {
    return html`<nav class="abas ficha-abas no-print" aria-label="Seções da ficha">
        <button type="button" class="aba ficha-abas__status" data-acao="ficha.status" title="Voltar para Vitais, Atributos e Afinidades">${BW.ui.icone('coracao')} Status</button>
        <span class="ficha-abas__lista" role="tablist" aria-label="Abas da ficha">
          <span class="tecla" title="Aba anterior">Q</span>
          ${ABAS.map(a => html`<button type="button" class="aba ${a.id === abaAtual ? 'is-ativa' : ''}" role="tab" id="ficha-aba-${a.id}" aria-selected="${String(a.id === abaAtual)}" aria-controls="ficha-painel-${a.id}" data-acao="ficha.aba" data-arg="${a.id}">${BW.ui.icone(a.icone)} ${a.nome}</button>`)}
          <span class="tecla" title="Próxima aba">E</span>
        </span>
      </nav>`;
  }

  function paineis(s) {
    return ABAS.map(a => html`<div class="ficha-painel" id="ficha-painel-${a.id}" role="tabpanel" aria-labelledby="ficha-aba-${a.id}" data-aba-painel="${a.id}" ${a.id === abaAtual ? '' : 'hidden'}>
        <h2 class="ficha-painel__titulo">${BW.ui.icone(a.icone)} ${a.nome}</h2>
        ${CONTEUDO_ABA[a.id](s)}
      </div>`);
  }

  // ------------------------------------------------------------------ tela
  F.render = () => {
    $('current-section-icon').textContent = '📜';
    $('current-section-title').textContent = 'Ficha de Personagem';
    const jogar = F.modo() === 'jogar';
    $('current-section-subtitle').textContent = jogar
      ? 'Modo Jogar: toque nas barras, use ações e faça testes; o histórico fica ao lado'
      : 'Status, afinidades e tudo do personagem — Q / E trocam de aba';
    $('subcategory-tabs').classList.add('hidden');
    $('header-actions-bar').classList.add('hidden');

    const s = playerSheet;
    if (jogar) {
      $('content-area').innerHTML = String(html`<div class="ficha ficha--jogar">${barraFerramentas(s)}${BW.telas.fichaJogar.html(s)}</div>`);
      syncStickyHeaderOffset();
      BW.telas.fichaJogar.depois();
      return;
    }
    $('content-area').innerHTML = String(html`<div class="ficha">
      ${barraFerramentas(s)}
      ${cabeca(s)}
      ${navAbas()}
      <div class="ficha-status" id="ficha-status">
        ${vitais(s)}
        ${atributos(s)}
      </div>
      ${afinidades(s)}
      ${paineis(s)}
    </div>`);
    autoResizeAllTextareas();
    syncStickyHeaderOffset();
  };

  // Troca de aba sem redesenhar a ficha (os campos continuam onde estão)
  // rolar: leva a tela até o painel (toque na aba e Q / E); o validador rola sozinho
  const rolarAte = el => {
    if (!el) return;
    syncStickyHeaderOffset();
    const nav = document.querySelector('.ficha-abas');
    const header = document.querySelector('main > header');
    const off = (nav ? nav.offsetHeight : 0) + (header ? header.offsetHeight : 0) + 12;
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off, behavior: suave ? 'smooth' : 'auto' });
  };
  F.aba = (id, rolar = false) => {
    if (!CONTEUDO_ABA[id]) return;
    abaAtual = id;
    document.querySelectorAll('.ficha-abas .aba').forEach(b => {
      const ativa = b.dataset.arg === id;
      b.classList.toggle('is-ativa', ativa);
      b.setAttribute('aria-selected', String(ativa));
    });
    document.querySelectorAll('[data-aba-painel]').forEach(p => { p.hidden = p.dataset.abaPainel !== id; });
    autoResizeAllTextareas(); // caixas de texto que estavam escondidas não tinham altura
    if (rolar) rolarAte($(`ficha-painel-${id}`));
  };

  // Mostra a aba que contém um elemento (usado pelo validador e por scrollSheetSection)
  F.revelar = idElemento => {
    const el = $(idElemento);
    const painel = el && el.closest('[data-aba-painel]');
    if (painel && painel.hidden) F.aba(painel.dataset.abaPainel);
  };

  // Chamado por updateSheetField: mantém a cabeça da ficha em dia sem redesenhar
  F.aoMudarCampo = (caminho, valor) => {
    if (currentView !== 'SHEET') return;
    if (caminho === 'info.level') { const b = $('sheet-header-level-label'); if (b) b.textContent = valor; }
    if (caminho === 'info.name') { const n = $('ficha-nome'); if (n) n.textContent = valor || 'Sem Nome'; }
    if (caminho === 'info.race' || caminho === 'info.subrace') {
      const o = $('ficha-origem');
      if (o) o.textContent = [playerSheet.info.race, playerSheet.info.subrace].filter(Boolean).join(' · ') || 'Raça não definida';
    }
    if (caminho === 'info.mainClass') { const c = $('ficha-classe'); if (c) c.textContent = valor || 'Classe não definida'; }
  };

  // Chamado por updateSheetAttr: barra do atributo
  F.aoMudarAtributo = (chave, valor) => {
    const barra = $(`ficha-atr-barra-${chave}`);
    if (barra) barra.style.width = `${C.pct(valor, TETO_ATRIBUTO)}%`;
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  const par = arg => { const i = String(arg).lastIndexOf('|'); return [arg.slice(0, i), Number(arg.slice(i + 1))]; };

  // Barra de ferramentas
  A('ficha.trocar', (_, el) => switchSheetSlot(el.value));
  A('ficha.fichas', () => openSheetsManagerModal());
  A('ficha.mesa', () => openTableModeView());
  A('ficha.modo', modo => {
    if (modo === F.modo()) return;
    F.definirModo(modo);
    window.scrollTo(0, 0);
    renderCharacterSheetView();
    BW.shell.sincronizar(); // Jogar e Personagem são medalhões diferentes
  });
  A('ficha.imprimir', (modo, el) => {
    el.closest('details')?.removeAttribute('open');
    printCharacterSheetPretty(modo === 'branca' ? { branca: true } : modo === 'maximos' ? { maximos: true } : {});
  });
  A('ficha.roll20', () => openRoll20Export());
  A('ficha.wizard', () => openWizardModal());
  A('ficha.gerar', () => openGeneratorModal());
  A('ficha.simular', () => openDiceSimulatorView());
  A('ficha.exportar', () => exportPlayerSheetJSON());
  A('ficha.importar', (_, el, ev) => importPlayerSheetJSON(ev));
  A('ficha.limpar', () => resetPlayerSheet());

  // Campos
  A('ficha.texto', (caminho, el) => updateSheetField(caminho, el.value));
  A('ficha.numero', (caminho, el) => updateSheetField(caminho, Number(el.value)));
  A('ficha.redesenhar', () => renderCharacterSheetView());
  A('ficha.nivel', (_, el) => { updateSheetField('info.level', Math.min(20, Math.max(1, Number(el.value) || 1))); renderCharacterSheetView(); });
  A('ficha.atributo', (k, el) => updateSheetAttr(k, Number(el.value)));

  // Retrato e token
  A('ficha.retrato', (_, el, ev) => handleSheetPortraitUpload(ev));
  A('ficha.formatoRetrato', modo => toggleSheetPortraitMode(modo));
  A('ficha.token', (_, el, ev) => handleSheetTokenUpload(ev));
  A('ficha.tokenLimpar', () => clearSheetToken());

  // Progressão
  A('ficha.subirNivel', () => openLevelUpModal());

  // Vitais
  A('ficha.vital', arg => { const [tipo, d] = par(arg); adjustSheetVital(tipo, d); });
  A('ficha.paRegen', () => adjustSheetVital('pa', Number(playerSheet.vitals.paRegen) || 4));
  A('ficha.paInicial', () => resetSheetPAInit());
  // Calcular automático: mostra atual × calculado, a origem de cada parcela, e aplica o que o jogador pedir
  const CALC_ROTULOS = { def: 'DEF', esq: 'ESQ', pp: 'PP', speed: 'Deslocamento', paMax: 'PA Máx', paInit: 'PA Inicial', paRegen: 'PA Regen' };
  const fmtNum = n => String(n).replace('.', ',');
  const janelaCalcular = () => {
    const s = playerSheet;
    const calc = computeSheetAutoStats(s);
    const linhas = AUTO_STATS_CAMPOS.map(k => {
      const c = calc[k];
      const atual = s.vitals[k];
      const novo = c ? (k === 'speed' ? c.texto : c.total) : null;
      const igual = c && String(atual ?? '') === String(novo);
      return html`<tr data-campo="${k}" data-igual="${String(!!igual)}">
        <th scope="row">${CALC_ROTULOS[k]}</th>
        <td class="calc__atual">${atual === undefined || atual === '' ? '—' : fmtNum(atual)}</td>
        <td class="calc__novo"><b>${c ? fmtNum(novo) : '—'}</b></td>
        <td><span class="calc__partes">${c ? c.partes.filter(p => p.v).map(p => html`<span class="chip">${p.de} ${p.v > 0 ? '+' : '−'}${fmtNum(Math.abs(p.v))}</span>`)
          : html`<small>Falta ${k === 'def' || k === 'esq' ? 'a classe principal' : 'a raça'} no livro.</small>`}</span></td>
        <td>${c && !igual ? html`<button type="button" class="btn btn--pequeno" data-acao="ficha.calcAplicar" data-arg="${k}">Aplicar</button>` : ''}</td>
      </tr>`;
    });
    const algum = AUTO_STATS_CAMPOS.some(k => calc[k] && String(s.vitals[k] ?? '') !== String(k === 'speed' ? calc[k].texto : calc[k].total));
    BW.ui.janela.abrir('janela-calcular', {
      titulo: 'Calcular DEF, ESQ, PP e PA', icone: '🧮', tamanho: 'larga',
      corpo: html`<p class="calc__dica">Soma raça, classe principal, atributos, Percepção, Bônus de 1ª Classe, <b>itens equipados</b> (bônus no ⚙️ do item) e bônus fixos escritos nas habilidades e vantagens (frases com condição, como "contra…" ou "por 2 rodadas", ficam de fora). Os campos da ficha continuam editáveis à mão.</p>
        <table class="calc"><thead><tr><th>Campo</th><th>Atual</th><th>Calculado</th><th>De onde vem</th><th></th></tr></thead><tbody>${linhas}</tbody></table>`,
      rodape: html`<button type="button" class="btn" data-acao="ficha.calcFechar">Fechar</button>
        ${algum ? html`<button type="button" class="btn btn--primario" data-acao="ficha.calcAplicar" data-arg="todos">Aplicar tudo</button>` : ''}`
    });
  };
  A('ficha.calcular', () => janelaCalcular());
  A('ficha.calcFechar', () => BW.ui.janela.fechar('janela-calcular'));
  A('ficha.calcAplicar', k => {
    const mudou = applySheetAutoStats(playerSheet, k === 'todos' ? AUTO_STATS_CAMPOS : [k]);
    savePlayerSheet();
    renderCharacterSheetView();
    janelaCalcular();
    showToast(mudou.length ? `🧮 ${mudou.map(m => `${CALC_ROTULOS[m.k]} ${fmtNum(m.de ?? '—')} → ${fmtNum(m.para)}`).join(' • ')}` : 'Nada mudou.', 'success');
  });
  A('ficha.extraNova', () => addSheetExtraBar());
  A('ficha.extra', arg => { const [i, d] = par(arg); adjustSheetExtraBar(Number(i), d); });

  // Ajuste das barras (popover): um aberto por vez; fecha com Esc ou clique fora
  const fecharAjustes = exceto => document.querySelectorAll('.vital__pop:not([hidden])').forEach(p => {
    if (p === exceto) return;
    p.hidden = true;
    document.querySelectorAll(`[aria-controls="${p.id}"]`).forEach(b => b.setAttribute('aria-expanded', 'false'));
  });
  A('ficha.vitalPop', alvo => {
    const pop = $(`vital-pop-${alvo}`);
    if (!pop) return;
    fecharAjustes(pop);
    pop.hidden = !pop.hidden;
    document.querySelectorAll(`[aria-controls="${pop.id}"]`).forEach(b => b.setAttribute('aria-expanded', String(!pop.hidden)));
    if (!pop.hidden) pop.querySelector('[data-vital-qtd]').focus({ preventScroll: true });
  });
  const vitalAtual = alvo => alvo[0] === 'x'
    ? Number(playerSheet.vitals.extraBars?.[Number(alvo.slice(1))]?.cur) || 0
    : Number(playerSheet.vitals[alvo + 'Cur']) || 0;
  const vitalSomar = (alvo, d) => alvo[0] === 'x' ? adjustSheetExtraBar(Number(alvo.slice(1)), d) : adjustSheetVital(alvo, d);
  A('ficha.vitalAplicar', arg => {
    const [alvo, modo] = String(arg).split('|');
    const pop = $(`vital-pop-${alvo}`);
    const caixa = pop && pop.querySelector('[data-vital-qtd]');
    const qtd = Math.abs(Number(caixa && caixa.value));
    if (!caixa || caixa.value === '' || !Number.isFinite(qtd)) { if (caixa) caixa.focus(); return; }
    if (alvo === 'hp' && modo === 'dano') danoNoHp(qtd);
    else {
      const d = modo === 'dano' ? -qtd : modo === 'cura' ? qtd : qtd - vitalAtual(alvo);
      if (d) vitalSomar(alvo, d);
    }
    caixa.value = '';
    caixa.focus({ preventScroll: true });
  });
  // Dano no HP: efeitos mudam o dano (Adormecido dobra, Congelado corta pela metade), Adormecido acorda,
  // e Congelado a 0 HP abre a escolha do Mestre (perde um membro ou morte instantânea)
  function danoNoHp(qtd) {
    const s = playerSheet;
    const antes = vitalAtual('hp');
    const quebra = sheetShatterEffect(s);
    const r = sheetDamageAfterEffects(s, qtd);
    if (r.labels.length) showToast(`🎯 Dano ${qtd} → ${r.dano} (${r.labels.join(', ')})`, 'info');
    if (r.dano) adjustSheetVital('hp', -r.dano);
    const acordou = wakeEffectsOnHit(s);
    if (acordou.length) { savePlayerSheet(); refreshEffectsUI(); showToast(`⏰ ${acordou.join(', ')}: saiu com o golpe.`, 'info'); }
    if (quebra && antes > 0 && vitalAtual('hp') <= 0) congeladoAZero(quebra.name);
  }
  const congeladoAZero = nome => BW.ui.janela.abrir('janela-congelado', {
    titulo: `${nome} a 0 HP`, icone: '🧊', tamanho: 'estreita', tom: 'perigo',
    corpo: html`<p>O personagem chegou a 0 HP enquanto estava <b>${nome}</b>. O Mestre escolhe o que acontece:</p>`,
    rodape: html`<button type="button" class="btn" data-acao="ficha.congelado" data-arg="membro|${nome}">🦴 Perde um membro</button>
      <button type="button" class="btn btn--perigo" data-acao="ficha.congelado" data-arg="morte|${nome}">☠️ Morte instantânea</button>`
  });
  A('ficha.congelado', arg => {
    const [escolha, nome] = String(arg).split('|');
    const msg = bwFrozenAtZero(playerSheet, escolha, nome);
    BW.ui.janela.fechar('janela-congelado');
    if (!msg) return;
    savePlayerSheet();
    renderCharacterSheetView();
    showToast(msg, escolha === 'morte' ? 'error' : 'warning');
  });
  document.addEventListener('click', ev => {
    if (!ev.target.closest('.vital__pop, [data-acao="ficha.vitalPop"]')) fecharAjustes(null);
  });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape') return;
    const aberto = document.querySelector('.vital__pop:not([hidden])');
    if (!aberto) return;
    ev.stopPropagation();
    fecharAjustes(null);
    const b = document.querySelector(`.vital__abrir[aria-controls="${aberto.id}"]`);
    if (b) b.focus({ preventScroll: true });
  }, true);
  A('ficha.extraTexto', (i, el) => updateSheetExtraBar(Number(i), 'name', el.value));
  A('ficha.extraNum', (arg, el) => { const [i, prop] = arg.split('|'); updateSheetExtraBar(Number(i), prop, Number(el.value)); });
  A('ficha.extraCor', (i, el) => { updateSheetExtraBar(Number(i), 'color', el.value); renderCharacterSheetView(); });
  A('ficha.extraRemover', i => removeSheetExtraBar(Number(i)));

  // Energia, humor e descansos
  A('ficha.estado', arg => { const [prop, d] = par(arg); adjustSheetEnergyMood(prop, d); });
  A('ficha.descanso', fr => applyShortRest(Number(fr)));
  A('ficha.descansoLongo', () => applyLongRest());

  // Rolagens rápidas
  A('ficha.rolarAtributo', k => quickRollAttribute(k));
  A('ficha.rolarSocial', k => {
    const nome = (SOCIAIS.find(x => x[0] === k) || [k, k])[1];
    quickRollSocial(nome, Number(playerSheet.social[k] ?? 0));
  });

  // Faixa de afinidades: toca → abre o cartão do elemento; toca de novo → fecha (sem redesenhar)
  A('ficha.afinidadeVer', arg => {
    const i = String(arg).indexOf('|');
    const grupo = arg.slice(0, i), chave = arg.slice(i + 1);
    affAberta[grupo] = affAberta[grupo] === chave ? null : chave;
    document.querySelectorAll(`.aff-botao[data-arg^="${grupo}|"]`).forEach(b => {
      const sim = b.dataset.arg === `${grupo}|${affAberta[grupo]}`;
      b.classList.toggle('is-aberto', sim);
      b.setAttribute('aria-expanded', String(sim));
      const cartao = $(b.getAttribute('aria-controls'));
      if (cartao) cartao.hidden = !sim;
    });
  });

  // Afinidades e Controle Elemental (elementos básicos e superiores "sup:i")
  const superior = chave => (String(chave).startsWith('sup:') ? Number(chave.slice(4)) : null);
  A('ficha.controle', arg => {
    const [chave, v] = par(arg);
    const i = superior(chave);
    if (i === null) setElementControlCrystal(chave, v);
    else setSuperiorControlCrystal(i, v);
  });
  A('ficha.afinidade', (chave, el) => {
    const i = superior(chave);
    if (i === null) updateSheetElement(chave, 'affinity', el.value);
    else updateSheetListItem('superiorElements', i, 'affinity', el.value);
    renderCharacterSheetView();
  });
  A('ficha.iconeElemento', id => pickElementIcon(id));
  A('ficha.iconeElementoLimpar', id => clearElementIcon(id));
  A('ficha.fisicoNovo', () => {
    playerSheet.elements.fisico = { ...(playerSheet.elements.fisico || {}), control: 0, affinity: playerSheet.elements.fisico?.affinity || 'Neutro', visible: true };
    savePlayerSheet();
    renderCharacterSheetView();
  });
  A('ficha.fisicoRemover', () => {
    playerSheet.elements.fisico = { control: 0, affinity: 'Neutro', visible: false };
    savePlayerSheet();
    renderCharacterSheetView();
  });
  A('ficha.supNovo', () => addSheetListItem('superiorElements', { icon: '💠', name: '', control: 1, affinity: 'Neutro' }));
  A('ficha.supIcone', i => pickSuperiorElementIcon(Number(i)));
  A('ficha.supIconeLimpar', i => clearSuperiorElementIcon(Number(i)));
  A('ficha.supEmoji', (i, el) => { updateSheetListItem('superiorElements', Number(i), 'icon', el.value); renderCharacterSheetView(); });
  A('ficha.supNome', (i, el) => updateSheetListItem('superiorElements', Number(i), 'name', el.value));
  A('ficha.supRemover', i => removeSheetListItem('superiorElements', Number(i)));

  // Abas
  A('ficha.aba', id => F.aba(id, true));
  A('ficha.status', () => rolarAte($('ficha-status')));

  // Q / E trocam de aba (fora de campos de texto e sem janela aberta)
  document.addEventListener('keydown', ev => {
    if (currentView !== 'SHEET' || F.modo() !== 'editar' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const k = ev.key.toLowerCase();
    if (k !== 'q' && k !== 'e') return;
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
    if (document.querySelector('.modal:not(.hidden), [id$="-modal"]:not(.hidden)')) return;
    const i = ABAS.findIndex(a => a.id === abaAtual);
    const prox = ABAS[(i + (k === 'e' ? 1 : -1) + ABAS.length) % ABAS.length];
    ev.preventDefault();
    F.aba(prox.id, true);
    const botao = $(`ficha-aba-${prox.id}`);
    if (botao) botao.focus({ preventScroll: true });
  });
})();
