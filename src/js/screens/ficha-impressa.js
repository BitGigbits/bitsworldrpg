// =========================================================================
// FICHA IMPRESSA (A4) — documento HTML completo, pronto para imprimir ou
// salvar em PDF. Usada pelo botão 🖨️ da ficha (num iframe escondido) e pelo
// Mestre na Sala (iframe com sandbox, sem scripts: aqui não há JavaScript).
//
//   BW.telas.fichaImpressa.html(ficha, { branca, maximos })
//     branca: true   → mesma ficha, sem os valores, para preencher à mão.
//     maximos: true  → para a mesa presencial: só o que é fixo (máximos, atributos,
//                      afinidades, listas); o que muda na sessão (HP/MP/PA atuais,
//                      EXP, Heroico, Porta da Morte, quantidades, anotações) fica
//                      em branco para o lápis.
//   Os dois modos de mesa usam o estilo econômico (sem fundos, títulos só em contorno).
//
// Tema claro (papel), molduras roxas e destaques dourados; Chakra Petch nos
// títulos e números, Libre Baskerville nos textos (fontes copiadas do app,
// então funciona sem internet).
// =========================================================================
(() => {
  const { html } = BW.ui;
  const C = BW.ui.c;
  const FI = BW.telas.fichaImpressa = {};

  const ATRIBUTOS = [['FOR', 'Força'], ['VIT', 'Vitalidade'], ['AGI', 'Agilidade'], ['DES', 'Destreza'], ['INT', 'Inteligência'], ['MEN', 'Mentalidade'], ['CON', 'Conhecimento'], ['SOR', 'Sorte']];
  const SOCIAIS = [['Labia', 'Lábia'], ['Enganacao', 'Enganação'], ['Intimidacao', 'Intimidação'], ['Aparencia', 'Aparência'], ['Psique', 'Psique']];
  const LINHAS_BRANCAS = { competencias: 10, maestrias: 5, lista: 6, tecnicas: 7, magias: 7, ataques: 4, inventario: 12 };

  // Fontes do app (@font-face com os arquivos embutidos), para o documento impresso
  function fontes() {
    const regras = [];
    for (const folha of document.styleSheets) {
      let lista;
      try { lista = folha.cssRules; } catch (e) { continue; }
      for (const r of lista) if (r.type === CSSRule.FONT_FACE_RULE) regras.push(r.cssText);
    }
    return regras.join('\n');
  }

  const CSS = `
@page { size: A4; margin: 9mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
:root { --roxo: #3b1f6e; --roxo-2: #5b3a9c; --lavanda: #ece6fa; --lavanda-2: #f7f4fd; --ouro: #b8860b; --ouro-2: #e8c25a; --tinta: #1f1433; --tinta-2: #5a4d78; }
body { margin: 0; background: #fff; color: var(--tinta); font: 10px/1.35 'Libre Baskerville', Georgia, serif; }
h1, h2, h3, .hud, th, .n { font-family: 'Chakra Petch', 'Segoe UI', sans-serif; }
.folha { display: grid; gap: 7px; }
.cab { display: grid; grid-template-columns: 112px 1fr 66px; gap: 10px; align-items: start; padding: 8px; border: 2px solid var(--roxo); border-radius: 10px; background: linear-gradient(var(--lavanda-2), #fff); }
.retrato { width: 112px; height: 140px; border: 2px solid var(--ouro); border-radius: 8px; overflow: hidden; display: grid; place-items: center; background: var(--lavanda); font-size: 36px; }
.retrato img, .token img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
.token { width: 66px; height: 66px; border-radius: 50%; border: 2px solid var(--ouro); overflow: hidden; display: grid; place-items: center; background: var(--lavanda); font-size: 24px; }
.nome { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.nivel { width: 40px; height: 40px; flex: none; display: grid; place-items: center; transform: rotate(45deg); background: linear-gradient(135deg, var(--ouro-2), var(--ouro)); border: 2px solid var(--roxo); }
.nivel b { transform: rotate(-45deg); font: 700 16px/1 'Chakra Petch', sans-serif; color: var(--roxo); }
h1 { margin: 0; font-size: 22px; line-height: 1.05; color: var(--roxo); }
.sub { font: 600 10px/1.2 'Chakra Petch', sans-serif; color: var(--tinta-2); letter-spacing: .04em; }
.campos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px 10px; }
.campo { border-bottom: 1px solid #cfc3ea; min-height: 24px; }
.campo small, .caixa small { display: block; font: 700 7px/1.2 'Chakra Petch', sans-serif; text-transform: uppercase; letter-spacing: .08em; color: var(--ouro); }
.campo b { font-size: 10px; font-weight: 700; }
h2 { margin: 0 0 4px; padding: 2px 8px; border-radius: 4px; background: var(--roxo); color: #fff; font-size: 10px; letter-spacing: .12em; text-transform: uppercase; display: flex; justify-content: space-between; }
h2 span { color: var(--ouro-2); letter-spacing: .04em; }
.bloco { border: 1.5px solid var(--roxo-2); border-radius: 8px; padding: 5px 6px; break-inside: avoid; background: #fff; }
.bloco.flui { break-inside: auto; }
.g2 { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; } .g3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
.vitais { display: grid; grid-template-columns: 1.3fr 1.3fr 1.3fr 1fr 1fr 1fr 1fr 1fr; gap: 5px; }
.caixa { border: 1.5px solid var(--roxo-2); border-radius: 6px; padding: 3px 4px; text-align: center; background: var(--lavanda-2); }
.caixa .n { font-size: 15px; font-weight: 700; color: var(--roxo); min-height: 18px; }
.caixa .n em { font-style: normal; font-size: 10px; color: var(--tinta-2); }
.caixa--hp { border-top: 4px solid #e8141c; } .caixa--mp { border-top: 4px solid #1a6bff; } .caixa--pa { border-top: 4px solid #8fdc72; } .caixa--heroi { border-top: 4px solid #e0559a; }
.atrs { display: grid; grid-template-columns: repeat(8, 1fr); gap: 5px; }
.atr { text-align: center; border: 2px solid var(--roxo); border-radius: 50% 50% 8px 8px; padding: 4px 0 3px; background: var(--lavanda-2); }
.atr small { display: block; font: 700 7px/1 'Chakra Petch', sans-serif; text-transform: uppercase; color: var(--tinta-2); }
.atr b { display: block; font: 700 18px/1.1 'Chakra Petch', sans-serif; color: var(--roxo); min-height: 20px; }
.atr i { display: inline-block; min-width: 28px; padding: 0 4px; border-radius: 8px; background: var(--roxo); color: var(--ouro-2); font: 700 9px/1.5 'Chakra Petch', sans-serif; font-style: normal; }
.sociais { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; margin-top: 5px; }
.sociais div { display: flex; justify-content: space-between; align-items: center; border: 1px solid #cfc3ea; border-radius: 5px; padding: 2px 6px; font: 600 9px/1.4 'Chakra Petch', sans-serif; }
.sociais b { font-size: 12px; color: var(--roxo); min-width: 16px; text-align: right; }
.afs { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; }
.af { display: grid; grid-template-columns: 16px 1fr 22px 92px 18px; align-items: center; gap: 5px; padding: 2px 0; border-bottom: 1px dotted #cfc3ea; }
.af .nm { font: 600 9.5px/1.2 'Chakra Petch', sans-serif; } .af .nm small { display: block; font-size: 7.5px; color: var(--tinta-2); font-weight: 500; }
.selo { width: 18px; height: 18px; display: grid; place-items: center; transform: rotate(45deg); border: 1.5px solid var(--roxo); background: var(--c, #fff); }
.selo b { transform: rotate(-45deg); font: 700 7.5px/1 'Chakra Petch', sans-serif; color: var(--roxo); }
.cr { display: flex; gap: 4px; align-items: center; } .cr i { width: 8px; height: 8px; transform: rotate(45deg); border: 1px solid var(--tinta-2); background: #fff; }
.cr i.on { background: var(--c); border-color: var(--roxo); }
.af .v { font: 700 9px/1 'Chakra Petch', sans-serif; text-align: right; color: var(--roxo); }
.legenda { display: flex; flex-wrap: wrap; gap: 2px 10px; margin-top: 4px; font: 600 7.5px/1.3 'Chakra Petch', sans-serif; color: var(--tinta-2); }
table { width: 100%; border-collapse: collapse; }
th { font-size: 7.5px; text-transform: uppercase; letter-spacing: .06em; text-align: left; color: var(--ouro); border-bottom: 1.5px solid var(--roxo-2); padding: 1px 3px; }
td { border-bottom: 1px dotted #cfc3ea; padding: 2px 3px; vertical-align: top; height: 15px; }
td.c { text-align: center; white-space: nowrap; font-family: 'Chakra Petch', sans-serif; font-weight: 600; }
.d { font-size: 8.5px; color: var(--tinta-2); }
.texto { white-space: pre-wrap; font-size: 9.5px; line-height: 1.45; }
.texto.vazio { min-height: 70px; background: repeating-linear-gradient(transparent 0 15px, #cfc3ea 15px 16px); }
.morte { display: flex; gap: 14px; align-items: center; font: 600 9px/1 'Chakra Petch', sans-serif; }
.morte span { display: inline-flex; gap: 3px; } .morte i { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid var(--roxo); }
.morte i.ok { background: #6fbf3a; } .morte i.x { background: #d93a4e; }
.fx { display: inline-block; border: 1px solid var(--roxo-2); border-radius: 10px; padding: 0 6px; margin: 1px; font: 600 8.5px/1.5 'Chakra Petch', sans-serif; }
.vazio-item { color: #b4a8cf; }
.lapis { display: inline-block; min-width: 30px; height: 14px; border-bottom: 1px solid var(--tinta-2); vertical-align: bottom; }
.rodape { text-align: right; font: 600 7px/1 'Chakra Petch', sans-serif; color: var(--tinta-2); letter-spacing: .1em; }
`;

  // Mesa presencial: sem fundos cheios nem faixas roxas, para gastar pouca tinta
  const CSS_ECONOMICO = `
.cab, .retrato, .token, .caixa, .atr { background: none; }
.nivel { background: #fff; }
h2 { background: none; color: var(--roxo); border-radius: 0; border-bottom: 1.5px solid var(--roxo); padding: 0 2px 1px; }
h2 span { color: var(--ouro); }
.atr i { background: none; color: var(--roxo); border: 1px solid var(--roxo); }
.caixa--hp, .caixa--mp, .caixa--pa, .caixa--heroi { border-top-width: 2px; }
`;

  // Cores das afinidades no papel (mais claras que na tela, para economizar tinta)
  const COR_AFF = { fraqueza: '#f6a3ad', neutro: '#ffffff', meia: '#c8f3c9', res: '#7fdc9a', sup: '#2e9e57', nul: '#ffe14d', abs: '#7ff0ff' };
  const COR_CTRL = { '-2': '#9b111e', '-1': '#e0294a', 0: '#bdb5cf', 1: '#f5d76e', 2: '#eebc2f', 3: '#d99a00', 4: '#a87400' };

  FI.html = (s, { branca = false, maximos = false } = {}) => {
    // Em branco: rótulos e estrutura ficam, os valores somem
    const v = x => (branca ? '' : x ?? '');
    // Valores que mudam durante a sessão: somem também no modo "só máximos"
    const semAtuais = branca || maximos;
    const atual = x => (semAtuais ? '' : x ?? '');
    const lapis = x => (semAtuais ? html`<span class="lapis"></span>` : (x ?? ''));
    const lista = (arr, n) => (branca ? Array.from({ length: n }, () => null) : (arr || []).filter(x => x && String(x.name || '').trim()));
    const vt = s.vitals || {};
    const info = s.info || {};
    const retrato = !branca && sanitizeImageSrc(s.portrait);
    const token = !branca && sanitizeImageSrc(s.token);

    const cristais = controle => {
      const c = Math.max(-2, Math.min(4, Math.round(Number(controle) || 0)));
      return html`<span class="cr">${[-2, -1, 0, 1, 2, 3, 4].map(n => {
        const aceso = !branca && (n === 0 || (c > 0 && n > 0 && n <= c) || (c < 0 && n < 0 && n >= c));
        return html`<i class="${aceso ? 'on' : ''}" style="--c:${COR_CTRL[n]}"></i>`;
      })}</span>`;
    };
    const linhaAfinidade = (icone, nome, aff, controle, semControle = false) => {
      const a = C.afinidade(aff);
      return html`<div class="af">
        <span>${icone}</span>
        <span class="nm">${nome}${branca ? '' : html`<small>${aff || 'Neutro'}</small>`}</span>
        <span class="selo" style="--c:${branca ? '#fff' : COR_AFF[a.chave]}"><b>${branca ? '' : a.sigla}</b></span>
        ${semControle ? html`<span class="d">sem Controle</span>` : cristais(controle)}
        <span class="v">${semControle || branca ? '' : formatMod(Number(controle) || 0)}</span>
      </div>`;
    };
    // Físico vai no fim e só quando existe (na ficha em branco, sempre, para preencher à mão)
    const elementos = [
      ...BASE_ELEMENTS_LIST.map(el => {
        const d = s.elements?.[el.id] || {};
        return linhaAfinidade(el.icon, el.name, d.affinity || 'Neutro', d.control);
      }),
      branca || BW.core.temAfinidadeFisica(s) ? linhaAfinidade('🗡️', 'Físico', s.elements?.fisico?.affinity || 'Neutro', 0, true) : ''
    ];
    const superiores = branca
      ? [1, 2].map(() => linhaAfinidade('💠', '____________', 'Neutro', 0))
      : (s.superiorElements || []).filter(x => String(x.name || '').trim()).map(x => linhaAfinidade(isImageIcon(x.icon) ? '💠' : (x.icon || '💠'), x.name, x.affinity || 'Neutro', x.control));

    const linhasTabela = (itens, celulas, colunas) => itens.length
      ? itens.map(x => html`<tr>${x ? celulas(x) : Array.from({ length: colunas }, () => html`<td></td>`)}</tr>`)
      : html`<tr><td class="vazio-item" colspan="${colunas}">—</td></tr>`;
    const linhasNomes = (itens, extra = () => '') => itens.length
      ? itens.map(x => html`<tr><td>${x ? html`<b>${x.name}</b>${extra(x)}` : ''}</td></tr>`)
      : html`<tr><td class="vazio-item">—</td></tr>`;
    // Texto livre; vazio vira pauta (na ficha em branco, com a altura pedida para escrever à mão)
    const textoLivre = (t, alturaBranca = 70, pauta = branca) => (pauta || !String(t || '').trim()
      ? html`<div class="texto vazio" style="min-height:${pauta ? alturaBranca : 70}px"></div>`
      : html`<div class="texto">${t}</div>`);

    const magias = (itens, comElemento) => linhasTabela(itens, x => html`
      <td><b>${x.name}</b>${x.desc ? html`<div class="d">${x.desc}</div>` : ''}</td><td class="c">${x.rank || ''}</td><td class="c">${x.costPA ?? ''}</td><td class="c">${x.costMP ?? ''}</td>${comElemento ? html`<td class="c">${x.element || ''}</td>` : ''}`, comElemento ? 5 : 4);

    const inv = s.inventoryData || {};
    const itensInv = branca ? lista(null, LINHAS_BRANCAS.inventario) : [
      ...(inv.weightedItems || []).map(it => ({ ...it, onde: 'Equip.' })),
      ...(inv.freeItems || []).map(it => ({ ...it, onde: 'Livre' })),
      ...(inv.extraBags || []).flatMap(b => (b.items || []).map(it => ({ ...it, onde: b.name || 'Mochila' })))
    ].filter(it => String(it.name || '').trim());
    const efeitos = !semAtuais && typeof resolveActiveEffects === 'function' ? resolveActiveEffects(s) : [];
    const energia = getEnergyStateInfo(Number(vt.energy ?? 3));
    const humor = getMoodStateInfo(Number(vt.mood ?? 3));
    const bolinhas = (n, classe) => html`<span>${[0, 1, 2, 3, 4].map(i => html`<i class="${!semAtuais && i < (Number(n) || 0) ? classe : ''}"></i>`)}</span>`;

    const corpo = html`<div class="folha">
      <section class="cab">
        <div class="retrato">${retrato ? html`<img src="${retrato}" alt="">` : '🧙'}</div>
        <div>
          <div class="nome">
            <span class="nivel"><b>${v(info.level)}</b></span>
            <div>
              <h1>${branca ? html`&nbsp;` : (info.name || 'Personagem sem nome')}</h1>
              <div class="sub">BIT'S WORLD RPG · NÍVEL ${v(info.level) || '___'} · EXP ${semAtuais ? '____' : (info.exp || 0)} / ${EXP_PER_LEVEL}</div>
            </div>
          </div>
          <div class="campos">
            <div class="campo"><small>Jogador</small><b>${v(info.player)}</b></div>
            <div class="campo"><small>Raça / Sub-raça</small><b>${v([info.race, info.subrace].filter(Boolean).join(' · '))}</b></div>
            <div class="campo"><small>Classe principal</small><b>${v(info.mainClass)}</b></div>
            <div class="campo"><small>Subclasses</small><b>${v(info.subclasses)}</b></div>
            <div class="campo"><small>Tendência</small><b>${v(info.alignment)}</b></div>
            <div class="campo"><small>Sexo · Idade</small><b>${v([info.sex, info.age].filter(Boolean).join(' · '))}</b></div>
            <div class="campo"><small>Altura · Peso</small><b>${v([info.height, info.weight].filter(Boolean).join(' · '))}</b></div>
            <div class="campo"><small>Trabalho / Ofício</small><b>${v(info.work)}</b></div>
            <div class="campo"><small>Vínculo</small><b>${v(info.bond)}</b></div>
            <div class="campo"><small>Locais</small><b>${v(info.places)}</b></div>
            <div class="campo"><small>Objetivos</small><b>${v(info.goals)}</b></div>
          </div>
        </div>
        <div class="token">${token ? html`<img src="${token}" alt="">` : '🪙'}</div>
      </section>

      <section class="vitais">
        <div class="caixa caixa--hp"><small>HP</small><div class="n">${lapis(vt.hpCur)} <em>/ ${v(vt.hpMax)}</em></div></div>
        <div class="caixa caixa--mp"><small>MP</small><div class="n">${lapis(vt.mpCur)} <em>/ ${v(vt.mpMax)}</em></div></div>
        <div class="caixa caixa--pa"><small>PA · Inicial ${v(vt.paInit)} · Regen ${v(vt.paRegen)}</small><div class="n">${lapis(vt.paCur)} <em>/ ${v(vt.paMax)}</em></div></div>
        <div class="caixa"><small>DEF</small><div class="n">${v(vt.def)}</div></div>
        <div class="caixa"><small>ESQ</small><div class="n">${v(vt.esq)}</div></div>
        <div class="caixa"><small>PP</small><div class="n">${v(vt.pp)}</div></div>
        <div class="caixa"><small>Desloc.</small><div class="n">${v(vt.speed)}</div></div>
        <div class="caixa caixa--heroi"><small>Heroico</small><div class="n">${atual(vt.heroPoints)}</div></div>
      </section>

      <section>
        <div class="atrs">${ATRIBUTOS.map(([k, nome]) => html`<div class="atr"><small>${nome}</small><b>${v(s.attributes?.[k])}</b><i>${branca ? 'MOD' : formatMod(calcBitsWorldModifier(s.attributes?.[k] ?? 5))}</i></div>`)}</div>
        <div class="sociais">${SOCIAIS.map(([k, nome]) => html`<div>${nome}<b>${v(s.social?.[k] ?? 0)}</b></div>`)}</div>
      </section>

      <section class="bloco">
        <h2>Afinidades &amp; Controle Elemental <span>−2 … +4</span></h2>
        <div class="afs">${elementos}${superiores}</div>
        <div class="legenda">${C.AFINIDADES.map(n => html`<span>${C.afinidade(n).sigla} = ${n}</span>`)}</div>
      </section>

      <section class="g2">
        <div class="bloco"><h2>Competências</h2>
          <table><tr><th>Competência</th><th>Atrib.</th><th>Nv</th></tr>
          ${linhasTabela(lista(BW.core.ordenarCompetencias([...(s.competencies || [])], BW.core.ordemCompetencias(s)), LINHAS_BRANCAS.competencias), c => html`<td>${c.name}</td><td class="c">${c.attr || ''}</td><td class="c">${Number(c.level) >= 0 ? '+' : ''}${c.level}</td>`, 3)}</table>
        </div>
        <div class="bloco"><h2>Maestrias</h2>
          <table><tr><th>Maestria</th><th>Nv</th><th>Bônus</th><th>EXP</th></tr>
          ${linhasTabela(lista(s.masteries, LINHAS_BRANCAS.maestrias), m => html`<td>${m.name}</td><td class="c">${m.level}</td><td class="c">${formatMod(getMasteryBonusFromLevel(m.level))}</td><td class="c">${atual(m.exp || 0)}</td>`, 4)}</table>
          <h2 style="margin-top:6px">Estado</h2>
          <div class="morte">Porta da Morte: sucessos ${bolinhas(vt.deathSuccess, 'ok')} falhas ${bolinhas(vt.deathFail, 'x')}</div>
          <div class="morte" style="margin-top:5px">Energia: ${semAtuais ? '____' : `${energia.label} (${vt.energy ?? 3})`} · Humor: ${semAtuais ? '____' : `${humor.label} (${vt.mood ?? 3})`}</div>
          ${(vt.extraBars || []).length && !branca ? html`<div class="morte" style="margin-top:5px">${vt.extraBars.map(b => html`<span>${b.name || 'Barra'}: ${lapis(b.cur)}/${b.max}</span>`)}</div>` : ''}
          ${efeitos.length ? html`<div style="margin-top:4px">${efeitos.map(({ a, def }) => html`<span class="fx">${isImageIcon(def.icon) ? '' : def.icon} ${effectLabel(a, def)} ${effectRoundsText(a)}</span>`)}</div>` : ''}
        </div>
      </section>

      <section class="g3">
        <div class="bloco"><h2>Vantagens</h2><table>${linhasNomes(lista(s.advantages, LINHAS_BRANCAS.lista))}</table></div>
        <div class="bloco"><h2>Raça &amp; Classe</h2><table>${linhasNomes(lista([...(s.raceSkills || []), ...(s.classSkills || [])], LINHAS_BRANCAS.lista), x => (x.rank ? html` <span class="d">(${x.rank})</span>` : ''))}</table></div>
        <div class="bloco"><h2>Fontes</h2><table>${linhasNomes(lista(s.sourceSkills, LINHAS_BRANCAS.lista))}</table></div>
      </section>

      <section class="g2">
        <div class="bloco"><h2>Técnicas</h2><table><tr><th>Nome</th><th>Rk</th><th>PA</th><th>MP</th></tr>${magias(lista(s.techniques, LINHAS_BRANCAS.tecnicas), false)}</table></div>
        <div class="bloco"><h2>Magias</h2><table><tr><th>Nome</th><th>Rk</th><th>PA</th><th>MP</th><th>Elem.</th></tr>${magias(lista(s.spells, LINHAS_BRANCAS.magias), true)}</table></div>
      </section>

      <section class="g2">
        <div class="bloco"><h2>Ataques Básicos</h2>
          <table><tr><th>Ataque</th><th>Dano</th></tr>
          ${linhasTabela(lista(s.basicAttacks, LINHAS_BRANCAS.ataques), x => html`<td><b>${x.name}</b></td><td class="c">${x.roll ? `${x.roll.dmgDice || ''} ${(x.roll.dmgAttrs || []).join('+')}` : ''}</td>`, 2)}</table>
        </div>
        <div class="bloco"><h2>Inventário <span>${BW.ui.icone('moedas')} ${semAtuais ? '' : (inv.coins || '—')}</span></h2>
          <table><tr><th>Item</th><th>Qtd</th><th>Durab.</th><th>Onde</th></tr>
          ${linhasTabela(itensInv, it => html`<td>${it.name}${it.notes ? html`<div class="d">${it.notes}</div>` : ''}</td><td class="c">${atual(it.qty)}</td><td class="c">${atual(it.durability || '')}</td><td class="c">${it.onde}</td>`, 4)}</table>
        </div>
      </section>

      <section class="g2">
        <div class="bloco flui"><h2>Personalidade</h2>${textoLivre(info.personality, 160)}</div>
        <div class="bloco flui"><h2>Anotações</h2>${textoLivre(maximos ? '' : s.notes, 160, semAtuais)}</div>
      </section>
      <section class="bloco flui"><h2>História</h2>${textoLivre(s.background, 400)}</section>
      <div class="rodape">BIT'S WORLD RPG · v${BW.VERSAO}${branca ? ' · FICHA EM BRANCO' : maximos ? ' · FICHA PARA A MESA (atuais a lápis)' : ''}</div>
    </div>`;

    const titulo = branca ? 'Ficha em branco' : `${info.name || 'Ficha'}${maximos ? ' (mesa)' : ''}`;
    return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${BW.ui.escapar(titulo)} — Bit's World RPG</title>
<style>${fontes()}\n${CSS}${semAtuais ? CSS_ECONOMICO : ''}</style></head><body>${corpo}</body></html>`;
  };

})();
