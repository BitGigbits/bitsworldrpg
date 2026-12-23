# Bit's World v1.0: como o código está organizado

## Comandos

| Comando | O que faz |
|---|---|
| `node build.mjs` | Gera `Bits_World_RPG_Atualizado.html` (uso local e .exe) e `index.html` (GitHub Pages). O conteúdo dos dois é igual. |
| `node tests/run-all.mjs [filtro]` | Roda o build, `tools/book-check.mjs` e todos os `tests/*.test.mjs` (ou só os que têm o filtro no nome). Para uma rodada rápida: `BW_FUZZ_N=200 BW_GEN_N=30`. |
| `node tools/book-check.mjs` | Confere o livro (`src/data/database.json`): nomes de competências, capítulos e referências. O build também roda. |
| `node tests/golden.test.mjs` | Compara as fórmulas com a "foto" em `tests/fixtures/golden.json`. |
| `node tests/golden.test.mjs --gravar` | Grava a foto de novo. Use só quando uma regra mudar de propósito. |
| `node tests/golden-fichas.test.mjs` | Foto ampliada: 6 fichas fixas (`fixtures/golden-fichas.json`, níveis 1–20, subclasses, efeitos), elegibilidade de todas as subclasses e as funções de texto sobre o livro inteiro. `--gravar` também. |
| `node tests/carga.test.mjs` | Abre cada tela, modo da gaveta e janela: nenhum erro e todo `data-acao` com registro. |
| `node tools/fetch-fonts.mjs` | Baixa as fontes do Google Fonts para `src/fonts`. Rode só se a lista de fontes mudar. |

## Pastas

```
src/
  index.html            casca: trilho, gaveta, topo, barra de atalhos e as janelas fixas (.modal)
  data/database.json    livro padrão
  fonts/                Chakra Petch e Libre Baskerville (embutidas pelo build)
  styles/
    tokens.css          ÚNICA fonte de cor, fonte, espaço e borda
    reset.css           reset do navegador (camada "reset", a mais fraca)
    base.css            tipografia, foco e o estado .hidden
    components/         um arquivo por padrão visual (cabeçalho explica as classes)
    shell.css           onde cada parte da casca fica
    screens/            ajustes de cada tela nova
  js/
    core/               regras puras (BW.core): fórmulas da ficha, sem DOM
    ui/                 BW, html``, ações (data-acao), ícones e componentes
    shell/              trilho, gaveta, rotas (#ficha, #livro…) e teclado
    screens/            telas novas
    legacy/             código antigo, migrado tela a tela
arquivo/multiplayer/   Multiplayer antigo guardado (fora do build; ver docs/MULTIPLAYER-PLANO.md)
tests/                  testes (navegador sem janela) e a foto das regras
```

## Regras do código novo

1. **Um nome global só: `BW`.** Cada arquivo novo é um `(() => { … })()` que registra o que cria em `BW.core`, `BW.ui`, `BW.shell` ou `BW.telas`.
2. **Regra não tem HTML.** As fórmulas ficam em `BW.core` (`js/core/`) e recebem e devolvem dados. Os nomes antigos (`calcBitsWorldModifier`, `calcCarryCapacityKg`…) continuam valendo e só repassam para lá; a lista está no cabeçalho de `js/core/ficha.js`.
3. **Componente não lê a ficha.** As funções de `BW.ui.c` recebem dados prontos e devolvem HTML. Quem decide de onde vêm os dados é a tela.
4. **HTML sempre por `html```.** Texto de fora (ficha importada, multiplayer) é escapado sozinho. Use `BW.ui.cru()` só para HTML que o próprio app gerou.
5. **Sem `onclick` no código novo.** O botão leva `data-acao="nome"` e `data-arg="…"`, e a função é registrada com `BW.ui.acao('nome', fn)`.
6. **Cor só por token.** Componentes usam `var(--…)` de `tokens.css`. Uma classe nova não pode ter o nome de uma classe antiga, e o build para se tiver.

## Como fazer

- **Mudar uma cor ou fonte do app inteiro:** edite o token em `src/styles/tokens.css`.
- **Criar um componente:**
  1. Escreva o CSS em `src/styles/components/<nome>.css`, com um cabeçalho que liste as classes.
  2. Escreva a função em `src/js/ui/components.js`.
  3. Mostre um exemplo no guia de estilo (`#estilo`).
- **Mexer na Ficha:** a tela é `js/screens/ficha.js` (abas na lista `ABAS`, conteúdo em `CONTEUDO_ABA`). Os ids `sheet-sec-*`, `vital-*`, `input-*Cur` e `attr-mod-*` são usados pelo validador e pelas atualizações sem redesenho: não renomeie.
- **Abas de lista e de equipamento da Ficha:** `js/screens/ficha-blocos.js` (Perícias, Habilidades, Slots) e `js/screens/ficha-equipo.js` (Inventário, Ataques Básicos, Progressão, galeria da História). As peças comuns (janela, ▲▼, ✕, caixa de texto) ficam em `BW.telas.ficha.blocos.pecas`.
- **Mexer no Modo Mesa:** virou o modo Jogar da Ficha (`js/screens/ficha-jogar.js`); a rota `#mesa` e `openTableModeView` só abrem a Ficha nele. A iniciativa continua em `qol.js` (`tableRollInitiative`, `rollInitiativeFor`).
- **CSS de tela:** os arquivos de `styles/screens/` entram em ordem alfabética, e `ficha-equipo.css` vem antes de `ficha.css` ("-" antes de "."). Para sobrescrever uma regra de `ficha.css` num desses arquivos, use um seletor mais forte (ex.: `.ficha-colunas.ficha-colunas--3`).
- **Mudar uma fórmula:** edite `js/core/ficha.js`, rode `node tests/golden.test.mjs` (vai acusar a mudança) e, se ela for de propósito, grave a foto de novo com `--gravar`.
- **Mexer na ficha impressa:** `js/screens/ficha-impressa.js` gera o documento A4 inteiro (CSS próprio, tema claro). `buildPrintableSheetHTML` continua existindo porque a Sala do Mestre usa.
- **Mexer no Livro (Livro, Compêndio, Grimório):** `js/screens/livro.js` desenha os cartões (`.verbete`), as abas de subcategoria, a busca e a janela de leitura. `renderMainContent()` e `openDetailModal()` continuam existindo e só repassam para lá. A Linha do Tempo também usa a janela de leitura (`#detail-modal`).
- **Mexer no editor do Mestre:** os campos fixos estão em `src/index.html` (`#editor-modal`); abrir e salvar continuam em `grimoire.js` (`openEditorModal`) e `app.js` (submit do formulário). As partes que mudam (dados mecânicos, afinidades, tabela, habilidades, sub-raças e efeitos) são de `js/screens/editor.js`. Cada campo aponta para o dado por um caminho curto no `data-arg`: `m` (mecânica da raça), `h:i` (habilidade i), `r:i` (sub-raça i), `s:i:j` (habilidade j da sub-raça i). Desenhar não cria `mechanics` vazio.
- **Moldes dos registros (Geral, Raça, Classe/Subclasse):** os esquemas estão em `js/core/moldes.js` (`MOLDES`: blocos em ordem, rótulos e as linhas da ficha técnica). Qual molde vale: `item.template` → `capítulo.template` (janela do capítulo) → Raças = Raça, Classes/Subclasses = Classe → Geral.
  - A **ficha técnica** (Pré-requisitos, Crescimento, Deslocamento…) é uma vista sobre as linhas de `item.stats`: o Wizard, o Level Up e o catálogo leem esse texto, então cada campo regrava só a sua linha e o formato salvo não muda. Para um campo novo, acrescente `L(chave, rótulo, regex)` na lista `linhas` do molde.
  - Campos novos, só presentes quando têm conteúdo: `callouts` (destaques: `{ kind: example|note|warning, title, text }`), `customTable` (agora editável), `template`; `subraceOptional` ganhou campo.
  - Um bloco fora do molde aparece se o registro tiver dado nele (nada some) ou se o Mestre o acrescentar. A mecânica aparece pelo capítulo (Classes, Subclasses, Raças), porque é de lá que as regras leem.
- **Janelas:** use o padrão `.modal` (`components/modal.css`). As fixas do `index.html` aparecem tirando `.hidden`; não ponha a classe `flex` nela.
- **Janela criada na hora:** `BW.ui.janela.abrir(id, { titulo, icone, sub, faixa, corpo, rodape, tamanho, aoFechar })` (`js/ui/janela.js`). Sem `icone`, um emoji de interface no começo do título vira o ícone. Redesenhar é chamar de novo (o foco volta ao mesmo botão); fechar remove do DOM. O Esc fecha a de cima (a confirmação `#confirm-modal` antes de todas). O `a11y.js` prende o Tab e devolve o foco ao fechar.
- **Level Up:** desenho em `js/screens/levelup.js` (6 passos, ações `lu.*`); regras, elegibilidade, dados e o plano continuam em `legacy/levelup.js`. `luBuildPlan()` monta o plano e `applyLevelUpPlan(ficha, plano, lv)` o aplica sem gravar nem desenhar; `confirmLevelUp` valida, chama as duas, grava e avisa. Botões com `data-lu-trava` travam enquanto os dados rolam.
- **Janelas pequenas:** Fichas salvas, troca de skills e enquadrar imagem em `js/screens/janelas-ficha.js`; Loja em `js/screens/loja.js`; Validador, Diagnóstico, Acessibilidade, Atualização do Livro e Verificar Mecânicas em `js/screens/paineis.js` (a janela genérica é `openBwInfoModal`); Desfazer/Refazer e o lembrete de backup em `js/screens/utilidades.js`.
- **Menu, Linha do Tempo e Treino:** `js/screens/menu.js`, `linha-do-tempo.js` e `treino.js`; as regras ficam nos arquivos de mesmo assunto em `legacy/`.
- **Auto-organizar a Linha do Tempo:** `js/core/linha-tempo.js` (sem DOM). Os anos não mudam de lugar; dentro de cada ano, a ordem que deixa as conexões curtas e sem cruzar, respeitando mês/dia e o sentido da Sequência. O resultado vira a ordem manual (`appData.timeline.order`).
- **Backup por partes:** `js/screens/backups.js`. Um registro do livro (💾 no cartão; 📥 no topo do capítulo aberto: mesmo id no capítulo substitui, senão adiciona). Arquivo `type: bitsworld-registro`, imagens embutidas.
- **Menu (Campanha):** `js/screens/menu.js`. A coluna larga é **Primeiros Passos** (`PASSOS`: ícone, título, texto e botões com `data-acao`). O Quadro de Avisos saiu em dez/2026; `appData.notices` antigos continuam nos backups, mas nada os mostra nem sincroniza.
- **Medalhões Livro e Compêndio:** só abrem a gaveta de capítulos; a tela atual continua no fundo até o usuário escolher um capítulo. A rota `#livro`/`#compendio` (endereço) ainda abre o 1º capítulo.
- **Acessibilidade:** as preferências viram atributos no `<html>` (`data-contraste`, `data-sem-animacao`, `data-sublinhar`), lidos por `components/acessibilidade.css`.
- **Caixa numérica com − / +:** aparece sozinha em `input[type=number]` com `data-acao-mudar` (`.passo-num`, em `components/field.css`).
- **Lista com busca** (escolher efeito, item, vantagem…): `BW.ui.seletor.html(id, opcoes, aoEscolher, { dica })` em `js/ui/seletor.js`. O nome antigo `renderSearchPicker` repassa para lá.
- **Wizard e Gerador:** o desenho está em `js/screens/wizard.js` e `js/screens/gerador.js` (CSS em `styles/screens/criacao.css`); regras, rascunho e navegação continuam em `legacy/wizard.js`, `legacy/generator.js` e `legacy/charbuild.js`. Um campo do Wizard grava pelo caminho no estado: `data-acao-mudar="wiz.valor" data-arg="caminho|num|campos,que,zeram"` (ex.: `allocations.FOR|num`, `selectedComps.2.idx|num`, `raceId||subraceIdx,selectedRaceChoiceSkillIdx`). Texto livre usa `wiz.texto`; caixas de marcar, `wiz.marca`.
- **Dados:** `BW.ui.dados.html(lados, valor, { estado, tom, tamanho, negativo })` desenha d2, d4, d6, d8, d10, d12, d20 e d100, cada um com o seu formato e o número no centro (outros lados viram círculo). Para animar, use `BW.ui.dados.animar(elementos, { duracao, aoFim })`; o valor final vai em `data-final`.
- **Rolagem feita na Ficha:** aparece no aviso flutuante `BW.ui.rolagem.mostrar(entrada)` (`js/ui/rolagem.js`), que recebe uma entrada do histórico de rolagens. O botão "Ver no histórico" do aviso abre o Jogar na aba Histórico.
- **Efeitos & Condições:** `BW.ui.efeitos` (`js/ui/efeitos.js`). `bloco(ficha)` desenha o bloco inteiro; `chips(ficha)` desenha só os selos; `editor()` abre a janela de um efeito. As regras dos efeitos continuam em `legacy/effects.js`.
- **Modificadores da rolagem (o antigo Simulador):** o Simulador não é mais uma tela (dez/2026). Os ajustes ficam no Jogar da Ficha, no painel recolhível "Modificadores da rolagem" no topo da aba Ações (`BW.telas.jogarAjustes.painel`, `js/screens/jogar-ajustes.js`, CSS `styles/screens/jogar-ajustes.css`): condição do teste, bônus, Ponto Heroico, Arauto, surpresa, Ataque Poderoso, ATP E-Cal, multiplicador, reação, repetições, Aproveitamento, Combo Link e a afinidade do alvo por elemento. O resumo mostra os que estão ligados; "Desligar todos" zera.
  - O ✏️ de cada carta abre `editarPerfil(uid)` (atributo, maestria e fontes da rolagem daquela ação); "Rolagem livre" (`rolagemLivre()`) rola 3d6 e dano sem uma ação.
  - As regras e o estado (`simState`) continuam em `legacy/simulator.js` e `legacy/simskills.js`. Um campo grava pelo nome em `simState`: `data-acao-mudar="sim.campo" data-arg="campo|num|1"` (o "1" redesenha). Depois de mudar o estado, chame `simRerender()`: ela redesenha a Ficha e a janela de perfil aberta.
  - A rota `#simulador` e `openDiceSimulatorView()` abrem o painel (`abrirPainel()`). `renderDiceSimulatorView` só repassa para `simRerender`.
- **Roll20:** a janela é `js/screens/roll20.js` (`#bw-r20-modal`). A montagem da Bio e das macros continua em `legacy/roll20.js` e `legacy/roll20bio.js`. "👤 Gerar para NPC" (`r20State.npc`) troca as duas partes por uma folha só (`r20BuildNpc`): habilidades de todo tipo, competências e inventário dentro do Bio & Info.
- **Complexidade e Poder das skills:** `js/core/skill-nivel.js` (`BW.core.skillNivel`: `ler`, `evoluir`, `completar`; Rank E = 1+1, cada Rank acima dá +1 em um dos dois; Complexidade até 3, Poder até 4). Os valores ficam em `skill.complexity` e `skill.power`. Na ficha, `nivelSkill` (`ficha-blocos.js`) desenha a caixinha; o botão ⬆ Rank do slot (`ficha.evoluirSlot`) gasta os pontos e pergunta qual sobe. O Gerador usa o mesmo `evoluir`.
- **Valor de Subclasse:** cada subclasse custa o próprio "Valor de Subclasse: N" (`getClassScore`). `subclassesInReach(ficha, valor)` diz quais um Valor paga e `subclassValueAfter` o que sobra depois de adquirir (`legacy/levelup.js`); Level Up, Gerador, Ficha e Validador usam as duas. `subclassNeed` ainda é gravado, mas nada depende dele.
- **Regras de uma subclasse:** o que o texto do livro já diz (Valor, dados, DEF/ESQ, EXP de maestria, atributos, competências, "Habilidades Fonte: +N") é lido sozinho por `getSubclassRules`. Pontos por nível da subclasse, slots e pré-requisitos testáveis vão em `BUILTIN_SUBCLASS_RULES` (ex.: Pitcher).
- **Classe em rascunho:** `mechanicalData.draft = true` mostra no livro, mas o Wizard e o Gerador não deixam escolher (ex.: Berserker, até ter os valores iniciais).
- **Janela de leitura:** a largura sai de `--leitura-largura` (padrão 780px); a alça `.leitura-puxador` na borda esquerda arrasta, setas mudam 40px, duplo clique volta ao padrão. Fica salvo em `bw_leitura_largura_v1`. Clicar fora do painel fecha (listener `pointerdown` no documento em `livro.js`; outras janelas por cima e links do Códex não contam).
- **Imagem do verbete:** `.verbete__imagem` tem `aspect-ratio: 5 / 2`, a mesma moldura de "Escolher Área Exibida" (`openEditorImageFramer`, `aspect: 2.5`): cartão, lista e prévia do editor mostram exatamente o enquadrado. Na lista, quem não tem imagem ganha a vaga `--vazia` com o ícone.
- **Gerador (`buildGeneratedCharacter`, `legacy/generator.js`):** monta a ficha sem salvar (o botão usa `executeCharacterGenerator`, que chama ela e grava). Com subclasse escolhida, tenta até 80 criações e ajusta atributos/maestria (`genFitSubclassPrereqs`) para cumprir os pré-requisitos dela; só libera (com nota) se nada der. O teste `gerador` (fichas aleatórias e, por subclasse, Valor, slots, pontos, skills e Fontes) cobre os dois casos.
- **Habilidades recolhíveis:** `janela(..., chave)` em `ficha-blocos.js`. O que está fechado fica guardado em `localStorage` (`bw_ficha_recolhidas_v1`).
- **Ordem da Linha do Tempo:** fica em `appData.timeline.order`, uma lista de ids, e entra no backup. Um evento que não está na lista é encaixado pela data. Só o Mestre arrasta (`js/screens/linha-do-tempo.js`). "Ordem por data" apaga a lista.
- **Ícone BW:** `src/marca.svg`. O build embute o arquivo como favicon (`<link rel="icon">`, em data URI, então funciona offline e no GitHub Pages), e o trilho mostra o mesmo desenho lendo esse link.
- **Ficha impressa:** `BW.telas.fichaImpressa.html(ficha, { branca, maximos })`. `maximos` é o modo para a mesa presencial: preenche só o que é fixo, e o que muda na sessão sai como linha para o lápis (`.lapis`). Os dois modos de mesa usam o CSS econômico (`CSS_ECONOMICO`). A ação é `ficha.imprimir` com `data-arg` = `cheia`, `maximos` ou `branca`.
- **Teste Social:** `quickRollSocial` (`legacy/simulator.js`) rola 3d6 + o social e mais nada: só entram efeitos com `testMod` (que valem em todo teste 3d6), Vantagem/Desvantagem e Ponto Heroico. Não mexe no `simState`.
- **Macros do Roll20:** os modificadores de atributo e os sociais vão como `@{FOR}` e `@{Lábia}`, e a vida e os recursos do cartão como `@{HP}` e `@{HP|max}`. Os nomes têm de existir na aba Atributos (`r20AttrRows`), onde o Current dos modificadores é número puro. O teste `mesa-roll20` confere isso.
- **Utilitários do `BW.core`** (sem DOM): `BW.core.sorteio` (`d(lados)`, `r3d6()`, `soma`) para todo dado com `Math.random` (o Level Up e a criação seguem em `rollDie`, com crypto); `BW.core.texto` (`semAcento`, `norm`, `chave`) para comparar sem acento — `normClassTitle`, `wizNorm`, `r20Norm`, `bwElNorm` e `BW.ui.seletor.normalizar` usam ele; `BW.core.guardar` (`ler`, `gravar`, `apagar`) para preferências pequenas no `localStorage` (livro e fichas ficam em `storage.js`, com tratamento próprio).
- **Pode pegar a subclasse?** Uma regra só: `subclassEligibility(ficha, obj, { valor, ctx })` em `legacy/levelup.js` (→ `ok`, `reasons`, `pending`, `jaPossui`, `semValor`). `luEligibility` (Level Up, Valor + 1 durante a subida) e `genPreEligible` (Gerador) chamam ela. Subclasse que dá para pegar: `isPlayableSubclass(sc, minTexto)` (`legacy/catalog.js`).
- **Chave do livro no HTML exportado:** "Salvar App Atualizado" grava `<meta name="bw-storage-key">` no arquivo, e `STORAGE_KEY` (`storage.js`) lê dela; sem a meta (o site), vale `bits_world_rpg_custom_v44`.
- **Nomes antigos que não são só apelido:** `renderCharacterSheetView`, `renderTrainingView`, `renderTimelineView`, `renderMenuView`, `renderWizardStep`, `renderGeneratorModal`, `renderLevelUpModal` são embrulhados por `keepViewOnRerender` (`legacy/app.js`) para manter a rolagem ao redesenhar. Chame por eles, não direto pela tela nova.
- **`progression.subclassNeed`:** não decide mais nada, mas a falta dele marca ficha de antes do Valor de Subclasse (`ensureSheetProgression` estima o Valor só então). Continue gravando.
- **Dano no HP e efeitos:** o botão "Dano" do HP passa por `sheetDamageAfterEffects(ficha, dano)` (`legacy/effects.js`), que soma os `dmgTakenPct` dos efeitos ativos (Adormecido +100%, Congelado −50%; juntos, +50%). Efeito com `wakeOnHit` some ao receber dano. Se um efeito com `shatterAtZero` (Congelado) estiver ativo e o HP cair a 0, abre `janela-congelado`: o Mestre escolhe "Perde um membro" (anota a sequela em `notes`) ou "Morte instantânea" (`bwFrozenAtZero`, `legacy/deathdoor.js`).
- **🧮 Calcular (DEF, ESQ, PP, PA e Deslocamento):** `computeSheetAutoStats(ficha)` (`legacy/catalog.js`) devolve, para cada campo, `{ total, partes }`: base de classe/raça/atributos (`secondaryStatsParts`, a mesma de `computeSecondaryStats`), "DEF base em" das skills, `bonus` dos itens **equipados** e bônus fixos lidos do texto de skills e vantagens (`parseFixedStatBonuses`; frases condicionais como "contra", "em voo", "durante" ficam de fora). A janela `janela-calcular` (`ficha.calcular`) mostra Atual × Calculado com a origem e aplica um campo ou todos (`applySheetAutoStats`). Os campos continuam editáveis à mão; o Validador compara o PA com o mesmo cálculo.
- **Bônus de item:** `item.bonus = { def, esq, pp, paMax, speed }`, editado no painel de mecânica do item (`ficha-equipo.js`, ação com prefixo `bonus.`). Só conta quando o item está equipado.
- **Ícones da interface:** tudo que é botão, rótulo, título de janela e aviso usa os ícones de linha de `js/ui/icons.js` (o mesmo traço do trilho), não emoji. `BW.ui.icone(nome)` devolve o SVG pronto para a tag `html`; `BW.ui.rotulo(texto)` troca o emoji do começo de um texto pelo ícone (o mapa fica em `icone.doEmoji`) e escapa o resto; `BW.ui.icone.texto(el, texto)` faz o mesmo direto num elemento. `showToast` e `setHeaderIcon(icone, reserva, { tela: true })` já passam por aí. Emoji que é **conteúdo** (raça, classe, capítulo, elemento, efeito, ícone escolhido pelo Mestre) continua emoji. Para um ícone novo: acrescente o SVG e, se for o caso, a linha no mapa de emoji.
- **Regra × tela no legado:** as regras da ficha que não precisam de tela ficam em `legacy/sheetrules.js` e recebem a ficha como parâmetro: `sheetApplyRace`, `sheetApplySubrace`, `sheetApplyClass`, `sheetSyncElementCompetency`, `sheetAdjustVital` (devolve o aviso da Porta da Morte), `sheetAdjustExtraBar`, `sheetShortRest` (devolve os ganhos), `sheetLongRest`. Os nomes antigos de `sheet.js` (`pullRaceToSheet`, `adjustSheetVital`, `applyLongRest`…) chamam elas e só gravam, desenham e avisam. No Treino, `trainingHourOutcome` resolve a hora (pausa, sucesso ou falha) e `executeSingleTrainingHour` grava e desenha uma vez. O teste `regras-ficha` usa as regras numa ficha solta.
- **Funções grandes:** nenhuma função passa de 100 linhas. As que passavam viraram um roteiro curto que chama partes com nome: `getCreationIssues` (um passo por etapa do Wizard), `buildCharacterSheetFromChoices` (`sheet*FromChoices`), `generateCreationChoices` (`genChoices*`, na mesma ordem dos sorteios), `advanceSheetLevels` (`genRollLevel`, `genTryLevelSubclass`), `getGrimoireCatalog` (`catalog*`), `computeTrainingForecast`, `executeSingleTrainingHour` e `execute3d6Simulation` (`simFreeTest`, `simFreeDamage`). A troca foi conferida com uma foto de antes e depois (mesmo sorteio, mesmo resultado).
- **Exportar / Importar:** o arquivo do livro (medalhão Exportar → Exportar livro / Importar livro; Mestre → Livro jogadores) leva só o que está em `BOOK_FILE_KEYS` (`legacy/grimoire.js`): capítulos, ícones de elemento, Linha do Tempo, Loja, Guia de Treino, a identificação e o `bookBase` do aviso de atualização. `bookFileData` filtra ao exportar e ao importar; o "lembrar depois" do aviso continua o do aparelho. Importar livro recusa uma ficha e, de um Backup Completo, usa só o livro. O arquivo da ficha (Exportar ficha / Importar ficha) passa por `sheetFileData` (`legacy/sheet.js`), que tira as partes de livro e de backup; Importar ficha recusa o livro e o Backup Completo. Teste: `exportar-importar`.
- **Validador:** cada área é uma regra em `VALIDATOR_RULES` (`legacy/validator.js`); `validateSheet` só roda todas em ordem. Para uma conferência nova, acrescente uma função lá.
- **Regras do livro antigo:** `applyRulesPatches` saiu em dez/2026. Mudança de regra em verbete do livro chega por "Atualizações do livro" (`bookRevision` em `database.json`); um verbete que falta no livro salvo (ex.: um efeito novo) aparece ali como novidade, e `fillMissingBookMechanics` completa a mecânica que faltar nos verbetes existentes. O teste `livro-antigo` confere esse caminho.
- **Mudar onde um capítulo aparece** (Livro, Compêndio ou Grimório): no Modo Mestre, edite o capítulo e use o campo "Aparece em". Sem escolha, vale o mapa em `js/shell/shell.js` (`LAYOUT_PADRAO`).

## Compatibilidade

As chaves do `localStorage` não mudaram (`bits_world_rpg_custom_v44`, `bits_world_rpg_sheets_store_v1`…), e a ficha continua na `sheetVersion 2.2`. Fichas JSON antigas, backups completos e livros exportados abrem como antes.

## Fases da reconstrução

| Fase | Conteúdo | Situação |
|---|---|---|
| F0 | Git, foto das regras, limpeza dos perfis de teste | feita |
| F1 | Tokens, componentes, fontes, casca nova, rotas, guia de estilo; Compêndio e Grimório num medalhão só; Modo Mesa só dentro da Ficha | feita |
| F2 | Ficha nova: barra de ferramentas, cabeça de status (retrato, nível, EXP, defesas), vitais, atributos, tabela de afinidades sempre aberta, 8 abas com Q/E, Identidade, Combate, História; ficha A4 cheia e em branco | feita |
| F2b | Perícias, Habilidades, Slots, Inventário, Progressão, Ataques e galeria da História no visual novo; Modo Mesa novo; fórmulas da ficha em `BW.core` (foto das regras ampliada) | feita |
| F3 | Livro, Compêndio, Grimório (cartões, busca, leitura), janelas do Mestre (senha, capítulo, confirmar, mover), editor do Mestre, seletor com busca como componente; moldes Geral / Raça / Classe no editor e na leitura | feita |
| F4 | Wizard (6 passos, trilha de passos clicável, rascunho) e Gerador no visual novo, sem handlers inline | feita |
| F5 | Simulador e Roll20 (inclui o bloco "Efeitos & Condições", que a Ficha e o Simulador dividem); dados com formato próprio, rolagem da Ficha em aviso flutuante. Em dez/2026 o Simulador virou o painel "Modificadores da rolagem" do Jogar | feita |
| F6 | Linha do tempo, Treino, Menu, Level Up e as janelas pequenas; CSS antigo trocado por `reset.css` | feita |
| F7 | Multiplayer fora do site: código guardado em `arquivo/multiplayer/` (fora do build) e plano em [MULTIPLAYER-PLANO.md](MULTIPLAYER-PLANO.md). Saíram também a camada `legacy` do CSS, a ponte de cores/fontes e o gerador de utilitários do `build.mjs` | feita |
| depois | Multiplayer refeito do zero, quando o usuário pedir (ver o plano: "combate travado" e "visual confuso") | guardado |
