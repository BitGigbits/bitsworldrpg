// =========================================================================
// TELA: GUIA DE ESTILO (#estilo)
// Catálogo vivo do design system v1.0: cores, tipos e cada componente com
// dados reais da ficha ativa. Antes de criar um visual novo, confira aqui se
// já existe um padrão. Abre pela gaveta "Dados" ou pelo endereço #estilo.
// =========================================================================
(() => {
  const { html } = BW.ui;
  const C = BW.ui.c;
  const $ = id => document.getElementById(id);

  const CORES = [
    ['--roxo-950', 'Fundo da página'], ['--roxo-900', 'Janelas'], ['--roxo-800', 'Painel'], ['--roxo-700', 'Linha de painel'],
    ['--roxo-linha', 'Contornos'], ['--lavanda', 'Texto claro, pílulas'], ['--ouro-400', 'Rótulos, aba ativa'], ['--ouro-500', 'Ação principal'],
    ['--latao', 'Moldura de medalhão'], ['--selecao-a', 'Item selecionado'], ['--bonus', 'Bônus, resistência'], ['--hp', 'HP'],
    ['--mp', 'MP'], ['--pa', 'PA'], ['--perigo', 'Dano, fraqueza'], ['--heroi', 'Pontos de Herói']
  ];

  // Elementos da ficha ativa no formato do componente de afinidades
  function elementosDaFicha(s) {
    const base = BASE_ELEMENTS_LIST.map(el => ({
      chave: el.id,
      nome: el.name,
      icone: BW.ui.cru(renderElementIconHTML(el, 36)), // resolve imagens do banco do navegador
      afinidade: s.elements?.[el.id]?.affinity || 'Neutro',
      controle: s.elements?.[el.id]?.control || 0
    }));
    const sup = (s.superiorElements || []).filter(e => e && e.name).map((e, i) => ({
      chave: 'sup' + i, nome: e.name, icone: BW.ui.cru(renderIconHTML(e.icon, '✴️', 36)), afinidade: e.affinity || 'Neutro', controle: e.control || 0
    }));
    return base.concat(sup);
  }

  function render() {
    const s = playerSheet;
    const nome = s.info?.name || 'Ficha sem nome';
    const atr = s.attributes || {};
    const v = s.vitals || {};
    return html`<div class="guia">
      <section class="janela">
        <div class="janela__titulo">Guia de estilo · Bit's World v${BW.VERSAO}</div>
        <div class="janela__corpo guia__intro texto">
          Cada padrão desta página tem um arquivo próprio em <code>src/styles/components</code> e uma função em
          <code>BW.ui.c</code>. Os exemplos usam a ficha ativa: <b>${nome}</b>.
        </div>
      </section>

      <section>
        <h2 class="secao-titulo contorno">Afinidades da ficha ativa</h2>
        ${C.Afinidades({ elementos: elementosDaFicha(s) })}
      </section>

      <div class="guia__grade">
        <section>
          <h2 class="secao-titulo contorno">Vitais</h2>
          <div class="painel">
            ${C.Medidor({ rotulo: 'HP', atual: v.hpCur, max: v.hpMax, tipo: 'hp' })}
            ${C.Medidor({ rotulo: 'MP', atual: v.mpCur, max: v.mpMax, tipo: 'mp' })}
            ${C.Medidor({ rotulo: 'PA', atual: v.paCur, max: v.paMax, tipo: 'pa' })}
          </div>
        </section>
        <section>
          <h2 class="secao-titulo contorno">Atributos</h2>
          <div class="painel">
            ${Object.keys(atr).map(k => C.Atributo({ sigla: k, valor: Number(atr[k]) || 0 }))}
          </div>
        </section>
      </div>

      <section>
        <h2 class="secao-titulo contorno">Botões, cristais e etiquetas</h2>
        <div class="guia__amostras">
          <button type="button" class="btn btn--primario">Rolar ataque</button>
          <button type="button" class="btn">Descanso curto</button>
          <button type="button" class="btn btn--perigo">Excluir</button>
          <button type="button" class="btn btn--fantasma">Cancelar</button>
          ${C.Cristal({ texto: s.info?.level || 1, tam: 'g', titulo: 'Nível' })}
          ${C.Cristal({ texto: 'D', tom: 'bonus', titulo: 'Rank' })}
          ${C.Cristal({ texto: '!', tom: 'perigo' })}
          ${C.Chip({ texto: 'PA 4', tom: 'pa' })}${C.Chip({ texto: 'MP 4', tom: 'mp' })}${C.Chip({ texto: 'Fogo', tom: 'perigo' })}${C.Chip({ texto: 'Técnica' })}
          <span class="pilula">21</span>
          <span><span class="tecla">Ctrl</span> <span class="tecla">Z</span></span>
        </div>
      </section>

      <section>
        <h2 class="secao-titulo contorno">Cores</h2>
        <div class="guia__cores">
          ${CORES.map(([nomeVar, uso]) => html`<div class="guia__cor"><i style="background:var(${nomeVar})"></i><div>${uso}<code>${nomeVar}</code></div></div>`)}
        </div>
      </section>

      <section>
        <h2 class="secao-titulo contorno">Tipografia</h2>
        <div class="guia__tipos">
          <div class="guia__tipo"><small>Chakra Petch 700 · títulos, rótulos</small><span class="rotulo">FOR · VIT · AGI</span></div>
          <div class="guia__tipo"><small>Chakra Petch · números</small><span class="num" style="font-size:24px">97/97 · 3d6+5 = 16</span></div>
          <div class="guia__tipo"><small>Chakra Petch · interface</small><span>Mercenário solitário, fala pouco e resolve muito.</span></div>
          <div class="guia__tipo"><small>Libre Baskerville · livro e lore</small><span class="texto">O Grande Cristal o reconheceu nas pedreiras de lava.</span></div>
        </div>
      </section>
    </div>`.toString();
  }

  BW.telas.estilo = {
    abrir() {
      currentView = 'ESTILO';
      searchQuery = '';
      BW.shell.fecharGaveta();
      $('current-section-icon').textContent = '🎨';
      $('current-section-title').textContent = 'Guia de estilo';
      $('current-section-subtitle').textContent = 'Padrões visuais do Bit\'s World v' + BW.VERSAO;
      $('header-actions-bar').classList.add('hidden');
      $('subcategory-tabs').classList.add('hidden');
      renderSidebar();
      this.render();
      window.scrollTo(0, 0);
    },
    render() { $('content-area').innerHTML = render(); }
  };
})();
