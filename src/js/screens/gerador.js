// =========================================================================
// TELA: GERADOR DE PERSONAGEM / NPC (#generator-modal)
//   BW.telas.gerador.render()   desenha as opções (renderGeneratorModal repassa)
//
// Geração: legacy/generator.js (generatorConfig, executeCharacterGenerator,
// generateCreationChoices…), com as mesmas regras do Wizard e do Level Up.
// =========================================================================
(() => {
  const { html } = BW.ui;
  const G = BW.telas.gerador = {};
  const opcao = (valor, rotulo, sel) => html`<option value="${valor}" ${sel ? 'selected' : ''}>${rotulo}</option>`;
  // <select> que grava em generatorConfig[chave]; redesenha quando a escolha muda as opções
  const escolha = (chave, opcoes, { redesenha = false, rotulo = '' } = {}) => html`<select class="entrada" data-acao-mudar="gen.valor" data-arg="${chave}|${redesenha ? 1 : ''}" ${rotulo ? html`aria-label="${rotulo}"` : ''}>${opcoes}</select>`;
  const campo = (rotulo, corpo, classe = '') => html`<label class="campo ${classe}"><span class="campo__rotulo">${rotulo}</span>${corpo}</label>`;

  G.render = () => {
    const corpo = document.getElementById('generator-body');
    if (!corpo) return;
    const cfg = generatorConfig;
    const catalog = getGrimoireCatalog();
    const raca = cfg.raceId !== 'RANDOM' ? catalog.races.find(r => r.id === cfg.raceId) : null;
    const ativo = GENERATOR_ARCHETYPES.find(a => a.id === cfg.archetypeId) || GENERATOR_ARCHETYPES[0];
    const subclasses = catalog.subclasses.filter(sc => !/regra/i.test(sc.category || '') && !isDraftClass(sc) && String(sc.stats || '').trim().length > 20);
    corpo.innerHTML = String(html`
      <section class="janela criacao__bloco" data-tom="roxo">
        <div class="janela__corpo criacao__corpo">
          <div class="criacao__grade criacao__grade--gerador">
            <div class="campo">
              <label class="campo__rotulo" for="gen-nome">Nome (vazio = gerar automaticamente)</label>
              <div class="criacao__linha criacao__linha--justa">
                <input type="text" id="gen-nome" class="entrada" value="${cfg.name}" placeholder="Ex: Kaelen Vance (ou deixe vazio)" data-acao-digitar="gen.nome">
                <button type="button" class="btn btn--icone" data-acao="gen.sortearNome" title="Sortear nome" aria-label="Sortear nome">${BW.ui.icone('dados')}</button>
              </div>
            </div>
            ${campo('Gênero', escolha('gender', html`${opcao('RANDOM', '🎲 Aleatório', cfg.gender === 'RANDOM')}${GENERATOR_GENDERS.map(g => opcao(g, g, cfg.gender === g))}`))}
            ${campo(`Nível (1 a ${MAX_CHAR_LEVEL})`, html`<input type="number" class="entrada bw-step criacao__nivel" min="1" max="${MAX_CHAR_LEVEL}" value="${cfg.level}" data-acao-digitar="gen.nivel">`)}
          </div>
          <div id="gen-nivel" class="criacao__pilha ${cfg.level <= 1 ? 'is-apagado' : ''}">
            <div id="gen-level-dice" class="criacao__linha">
              <span class="campo__rotulo">HP/MP por nível (regras do Level Up):</span>
              <label class="marca"><input type="radio" name="gen-level-dice" ${cfg.levelDice !== 'rolar' ? 'checked' : ''} data-acao-mudar="gen.dados" data-arg="media"> Média dos dados</label>
              <label class="marca"><input type="radio" name="gen-level-dice" ${cfg.levelDice === 'rolar' ? 'checked' : ''} data-acao-mudar="gen.dados" data-arg="rolar"> 🎲 Rolar</label>
            </div>
            <p class="criacao__nota">Pontos de Maestria e de Habilidade são distribuídos automaticamente.</p>
            ${campo('⚜️ Subclasses', escolha('subclassMode', html`
              ${opcao('auto', '🎲 Automático (quando o Valor de Subclasse permitir)', cfg.subclassMode === 'auto')}
              ${opcao('none', 'Nenhuma', cfg.subclassMode === 'none')}
              ${subclasses.map(sc => opcao(sc.id, `${iconText(sc.icon, '⚜️')} ${sc.title} (${sc.category || ''})`, cfg.subclassMode === sc.id))}`))}
            <p class="criacao__nota">Usa as regras do Level Up: dados, atributos (HP/MP retroativo), skills, slots, competências e pré-requisitos.</p>
          </div>
        </div>
      </section>

      <div class="criacao__grade criacao__grade--2">
        <section class="janela criacao__bloco" data-tom="roxo">
          <h4 class="janela__titulo">${BW.ui.icone('raca')} Raça</h4>
          <div class="janela__corpo criacao__corpo">
            ${escolha('raceId', html`${opcao('RANDOM', '🎲 Qualquer raça (aleatória)', cfg.raceId === 'RANDOM')}${catalog.races.map(r => opcao(r.id, `${iconText(r.icon, '🧬')} ${r.title}`, cfg.raceId === r.id))}`, { redesenha: true, rotulo: 'Raça' })}
            ${raca && isUndeadRace(raca) ? campo('💀 Raça original (base)', escolha('baseRaceId', html`${opcao('RANDOM', '🎲 Aleatória', cfg.baseRaceId === 'RANDOM')}${catalog.races.filter(r => !isUndeadRace(r)).map(r => opcao(r.id, r.title, cfg.baseRaceId === r.id))}`)) : ''}
            ${raca && (raca.subraces || []).length ? campo('Sub-raça / linhagem', escolha('subraceIdx', html`
              ${opcao('RANDOM', '🎲 Aleatória', cfg.subraceIdx === 'RANDOM')}
              ${isSubraceOptional(raca) ? opcao('NONE', `Nenhuma (${raca.title} comum)`, cfg.subraceIdx === 'NONE') : ''}
              ${raca.subraces.map((sr, i) => opcao(i, sr.name, String(cfg.subraceIdx) === String(i)))}`)) : ''}
          </div>
        </section>
        <section class="janela criacao__bloco" data-tom="azul">
          <h4 class="janela__titulo">${BW.ui.icone('espadas')} Classe</h4>
          <div class="janela__corpo criacao__corpo">
            ${escolha('classId', html`${opcao('RANDOM', '🎲 Coerente com o arquétipo / aleatória', cfg.classId === 'RANDOM')}${catalog.classes.map(c => opcao(c.id, `${iconText(c.icon, '⚔️')} ${c.title}`, cfg.classId === c.id))}`, { redesenha: true, rotulo: 'Classe' })}
            <label class="marca"><input type="checkbox" ${cfg.includeStarterGear ? 'checked' : ''} data-acao-mudar="gen.marca" data-arg="includeStarterGear"> <span>${BW.ui.icone('mochila')} Gerar kit inicial de equipamentos e mochila coerente</span></label>
            <label class="marca"><input type="checkbox" ${cfg.createInNewSlot ? 'checked' : ''} data-acao-mudar="gen.marca" data-arg="createInNewSlot"> <span>${BW.ui.icone('pasta')} Criar em novo slot (não sobrescreve sua ficha atual)</span></label>
          </div>
        </section>
      </div>

      <section class="janela criacao__bloco" data-tom="ouro">
        <h4 class="janela__titulo">${BW.ui.icone('alvo')} Arquétipo / estilo de build <span class="janela__dica">define distribuição de atributos, perícias e habilidades</span></h4>
        <div class="janela__corpo criacao__corpo">
          <div class="criacao__arquetipos" role="radiogroup" aria-label="Arquétipo">
            ${GENERATOR_ARCHETYPES.map(a => html`<button type="button" class="arquetipo ${a.id === cfg.archetypeId ? 'is-ativo' : ''}" role="radio" aria-checked="${a.id === cfg.archetypeId ? 'true' : 'false'}" data-acao="gen.arquetipo" data-arg="${a.id}">${a.icon} ${a.name}</button>`)}
          </div>
          <p class="criacao__resumo"><span><strong class="criacao__sub">${ativo.icon} ${ativo.name}:</strong> ${ativo.desc}</span></p>
        </div>
      </section>`);
  };

  const A = BW.ui.acao;
  A('gen.valor', (arg, el) => {
    const [chave, redesenha] = String(arg).split('|');
    generatorConfig[chave] = el.value;
    if (chave === 'raceId') generatorConfig.subraceIdx = 'RANDOM';
    if (redesenha) G.render();
  });
  A('gen.nome', (_, el) => { generatorConfig.name = el.value; });
  A('gen.sortearNome', () => { generatorConfig.name = generateRandomCharacterName(generatorConfig.gender); G.render(); });
  A('gen.nivel', (_, el) => {
    generatorConfig.level = Math.min(MAX_CHAR_LEVEL, Math.max(1, Number(el.value) || 1));
    document.getElementById('gen-nivel').classList.toggle('is-apagado', generatorConfig.level <= 1);
  });
  A('gen.dados', modo => { generatorConfig.levelDice = modo; });
  A('gen.marca', (chave, el) => { generatorConfig[chave] = el.checked; });
  A('gen.arquetipo', id => { generatorConfig.archetypeId = id; G.render(); });
  A('gen.sortear', () => randomizeGeneratorOptions());
  A('gen.gerar', () => executeCharacterGenerator());
  A('gen.fechar', () => closeGeneratorModal());
})();
