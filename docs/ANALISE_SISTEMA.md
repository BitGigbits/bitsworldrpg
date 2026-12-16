# Bit's World RPG — Análise do sistema e do programa

*Versão analisada: v5.5.2 (livro revisão 6) · 13/12/2026*

Olhei o projeto de dois jeitos: como mestre que levaria o sistema para a mesa e como engenheiro que herdou o código. Comparei com os sistemas que você citou como inspiração: Call of Cthulhu 7e (CoC), D&D 5e, Pathfinder 2e (PF2), Tormenta20 (T20) e Fate Core. As porcentagens foram calculadas por enumeração exata dos 216 resultados de 3d6, sem estimativa.

---

## 1. Resumo executivo

| # | Problema | Área | Gravidade |
|---|----------|------|-----------|
| 1 | A Porta da Morte mata quase com certeza personagens de VIT baixa (≈1,5% de sobreviver caindo com +2 falhas, VIT 5) e quase nunca mata os de VIT alta | Regra | 🔴 Alta |
| 2 | Crítico só no 18 natural: 0,46%. Na prática o crítico não existe | Regra | 🔴 Alta |
| 3 | Na roda de elementos as relações não são recíprocas, e Gelo (que é Água) vence Terra enquanto Terra vence Água | Regra | 🔴 Alta |
| 4 | Atributos não crescem por nível: subclasse é a única fonte de atributo, o que incentiva multiclasse em "dip" | Equilíbrio | 🟠 Média |
| 5 | O PA usa o valor do atributo e o combate usa o modificador: personagens DES+CON fazem um "alfa" no 1º turno | Equilíbrio | 🟠 Média |
| 6 | Erros de texto no livro (Paladino, Mago Branco, Vingador, rascunhos) | Texto | 🟠 Média |
| 7 | Falta uma tabela geral de dificuldade (CD), e EXP de treino e atributo só existe no app | Texto | 🟠 Média |
| 8 | A senha do Mestre é verificada no navegador e os segredos de NPC vão dentro do HTML | Programa | 🟠 Média |
| 9 | Os dados ficam presos ao caminho do arquivo e ao navegador (file://) | Programa | 🟠 Média |
| 10 | O multiplayer depende de internet (PeerJS por CDN) | Programa | 🟡 Baixa |
| 11 | O código não está em controle de versão (git) e há arquivos gigantes com mais de mil globais | Programa | 🟡 Baixa |

---

## 2. Comparação com as inspirações

| Aspecto | Bit's World | CoC 7e | D&D 5e | PF2e | T20 | Fate Core |
|---|---|---|---|---|---|---|
| Dado base | 3d6 (curva) | d100 (linear) | d20 (linear) | d20 (linear) | d20 (linear) | 4dF (curva) |
| Peso do bônus | Alto: +1 muda até 12,5 p.p. | — | Fixo em 5 p.p. | Fixo em 5 p.p. | Fixo em 5 p.p. | Alto, como o seu |
| Crítico | 18 natural (0,46%) | 1–5% da perícia | 20 natural (5%) | 20 natural **ou** margem de 10 | Margem de ameaça da arma (5–15%) | "Sucesso com estilo" com margem de 3 |
| Defesa | ESQ/DEF fixas | Teste oposto (esquiva) | CA fixa | CA fixa | Defesa fixa | Teste oposto |
| Morte | 5 sucessos/5 falhas com bônus de VIT | Ferimento grave + teste de CON | 3/3, CD 10 fixa, sem bônus | "Morrendo" 1–4, CD crescente | Pontos de vida negativos | Consequências e "concessão" |
| Progressão | 100 EXP por nível, subclasses empilháveis | Melhoria de perícias por uso | Níveis e multiclasse | Talentos por nível | Poderes por nível | Marcos |
| Recurso narrativo | Ponto de Herói | Sorte (gasta) | Inspiração | Pontos de Heroísmo | Pontos de Mana | Pontos de Destino |

**Leitura:** o 3d6 deixa o sistema muito mais sensível a bônus que os d20. Com o alvo na média (10–11), cada +1 vale de 11 a 12,5 p.p. Na ponta (alvo 15+), +1 vale só 3–5 p.p. Isso é bom para a competência de personagens treinados, mas tem duas consequências:
- ESQ, DEF e dificuldades precisam de faixas estreitas. Três pontos de diferença transformam 50% em 9% (tabela da seção 3).
- Efeitos de margem e de dado natural (crítico) quase somem. O Fate resolve isso com "sucesso com estilo" por margem. O PF2 resolve com crítico por margem de 10.

---

## 3. Resolução central (3d6 + modificador)

### 3.1 Modificador
`≤2 → −4, ≤4 → −3, ≤6 → −2, ≤8 → −1, 9 → 0, acima de 9 → (v−9)×0,5`

- **Assimetria:** abaixo de 9 o modificador cai 1 a cada 2 pontos. Acima, sobe 0,5 por ponto, o que também dá 1 a cada 2 pontos. Na prática são iguais, mas o valor neutro (9) fica fora do centro. Atributo 10 já dá +0,5, e 8 dá −1. Ou seja, 10 é melhor que a média por meio ponto e 8 é pior por um ponto inteiro.
- **Meios pontos:** o resultado aceita .5 (ex.: 3d6 + 2,5). Como o dado só dá inteiros, +2,5 funciona igual a +3 em "≥" e igual a +2 em ">". As regras de **empate** (a DEF usa empate) ficam impossíveis quando só um dos lados tem .5. **Sugestão:** arredondar o modificador para baixo na hora de rolar, ou multiplicar tudo por 2 (atributo 13 → +2, como no D&D, com a fórmula `floor((v−9)/2)`).

### 3.2 Probabilidades de acerto (3d6 + bônus ≥ ESQ)

| ESQ \ bônus | +0 | +2,5 | +4 | +6 | +8 |
|---|---|---|---|---|---|
| 9 | 74% | 91% | 98% | 100% | 100% |
| 11 | 50% | 74% | 91% | 98% | 100% |
| 13 | 26% | 50% | 74% | 91% | 98% |
| 15 | 9% | 26% | 50% | 74% | 91% |
| 17 | 2% | 9% | 26% | 50% | 74% |

**Problema:** uma diferença de 5 entre ataque e ESQ já leva a 2% ou 98%. No D&D a mesma diferença move só 25 p.p. Monstros e PJs com ESQ alta (Ladino ágil + raça) ficam praticamente imunes, e o único escape é o 18 natural (0,46%).
**Sugestão:** documente no livro uma "faixa saudável" para o Mestre: ESQ do inimigo ≈ ataque do grupo + 9 a 12. Também vale colocar um teto de ESQ por nível.

### 3.3 Críticos
- O sucesso crítico só acontece no 18 natural: **0,46%** (≥17 com Arauto: 1,85%). Uma pessoa joga meses sem ver um crítico, e as habilidades que dependem de crítico ficam sem valor.
- A falha crítica no 3 também é de 0,46%. Ela é simétrica, o que é bom.
- O Ponto de Herói não gera crítico. É coerente, mas reforça o problema.

**Sugestões (escolha uma):**
1. **Crítico por margem** (PF2/Fate): passar a CD/ESQ por 5 ou mais. Funciona bem com 3d6 porque premia a competência.
2. **Trinca** (três dados iguais, 2,8%): tem sabor, e o 6-6-6 e o 1-1-1 continuam sendo os extremos.
3. **16+ natural** (4,6%): fica próximo do D&D.

### 3.4 Dificuldades
O livro não traz uma **tabela geral de dificuldade** fora do treino. Para comparação: D&D (5/10/15/20/25/30), T20 (CD por nível) e CoC (regular/difícil/extremo = 1, 1/2, 1/5 da perícia). Com 3d6 a tabela precisa ser estreita:

| Dificuldade sugerida | Alvo | +0 | +4 | +9 |
|---|---|---|---|---|
| Fácil | 8 | 84% | 99% | 100% |
| Normal | 11 | 50% | 91% | 100% |
| Difícil | 14 | 16% | 63% | 98% |
| Muito difícil | 17 | 2% | 26% | 84% |
| Heroica | 20 | 0% | 5% | 50% |

---

## 4. Combate e PA

1. **PA usa o valor, combate usa o modificador.** As fórmulas de PA somam valores de atributo (DES/CON), mas o acerto e o dano usam o modificador (meio ponto por ponto). Investir em DES/CON rende o dobro: mais ações **e** melhores ações. Isso gera o risco de um "nova" no 1º turno, porque quem tem muito PA despeja tudo antes do inimigo agir.
   *Sugestão:* limitar o PA gasto por turno em ataques (como os 3 ataques do PF2 com penalidade de ataque múltiplo), ou aplicar −2 cumulativo por ataque extra no mesmo turno.
2. **Fraqueza pune duas vezes:** dá +50% de dano **e** −2 PA por acerto. Dois ou três golpes de fraqueza deixam o alvo sem ação: é um *lock*. D&D e PF2 aplicam só o multiplicador. *Sugestão:* aplicar o −2 PA uma vez por rodada.
3. **ESQ/DEF são fixas no app, mas o livro diz "rola defesa"** em "Bloquear com Força". Decida: ou a defesa é sempre fixa (CA, mais rápido) ou é sempre rolada (oposto, como CoC/Fate, mais dramático e mais lento). Hoje a mesa e o app podem divergir.
4. **Postura Defensiva** custa pouco para o que dá. Ela empilha com a ESQ alta da curva 3d6, e +2 numa ESQ que já está na média equivale a uns 20 p.p. de esquiva.
5. **Dano em nível baixo:** com HP ≈ 12 + VIT no nível 1, um golpe médio de 7 (1d8 + 2,5) tira **27% a 39% do HP**, e o golpe máximo tira 40% a 58%. Logo, **quase todo golpe que derruba alguém no nível 1 dá +2 ou +3 falhas na Porta da Morte.** Isso se liga ao item 5.1.

---

## 5. Porta da Morte

Regra atual: teste de 3d6 + mod(VIT) + Fortitude ≥ 11. São 5 sucessos para estabilizar e 5 falhas para morrer. Cair com um golpe de mais de 25% do HP máximo dá +2 falhas, e de mais de 50% dá +3. Cada cura dá 1 sucesso (ou mais, se o texto da cura disser).

### 5.1 Chance de estabilizar sem ajuda

| VIT / Fort | Chance por teste | Começando com 0 falhas | Com +2 falhas | Com +3 falhas |
|---|---|---|---|---|
| 5 / 0 | 26% | 5,6% | **1,5%** | 0,6% |
| 6 / 1 | 38% | 22% | 7,4% | 3,1% |
| 9 / 1 | 63% | 78% | 48% | 27% |
| 13 / 2 | 91% | 99,9% | 98% | 90% |
| 17 / 3 | 99,5% | 100% | 100% | 100% |

*Referência: D&D 5e (d20 ≥ 10, 3/3, sem bônus) ≈ 59% para qualquer personagem.*

**Diagnóstico:**
- **A disparidade é enorme.** Um personagem frágil (mago, VIT 5–6) morre quase com certeza se o grupo não o curar a tempo. Um guerreiro de VIT 13+ praticamente nunca morre. No D&D a morte é igual para todos justamente para que ela não vire mais um bônus de quem já tem HP alto.
- Pela seção 4.5, as falhas extras por "golpe forte" acontecem **quase sempre** no nível 1. Então a linha relevante é a de +2/+3 falhas, não a de 0 falhas.
- A VIT conta três vezes: mais HP, menos chance de golpe ">25%" e um bônus maior no teste.

**Sugestões:**
1. Testar contra **10 sem o mod(VIT)** e deixar só a Fortitude (perícia treinável). Fica entre 50% e 75%, e quem investe em Fortitude é recompensado.
2. Ou **4 sucessos e 4 falhas**, com no máximo +1 falha extra por golpe forte.
3. Ou deixar as falhas extras apenas para golpes acima de 50% (remover a faixa de 25%).

### 5.2 Casos de borda verificados no app
- Uma cura que leva o HP acima de 0 mas não dá o 5º sucesso deixa o personagem com HP e ainda na porta. O app trata isso, mas o **livro não diz o que acontece**. Escreva isso no livro.
- "Continuar Lutando" **não soma** com as falhas extras (sua decisão). Isso está implementado, mas falta no livro.
- Editar os campos de sucesso e falha à mão chama `bwDeathSync`. Digitar 5 falhas mata o personagem na hora, sem confirmação. *Sugestão:* pedir confirmação.

---

## 6. Elementos

### 6.1 A roda não é consistente
| Caso | Problema |
|---|---|
| Terra vence Água, mas **Gelo** (que o app trata como Água) vence Terra | Contradição pelo parentesco |
| Fogo vence Terra, mas Terra não lista Fogo como fraqueza | Relação não recíproca |
| Trovão perde para Terra, mas Terra não lista Trovão como vantagem | Relação não recíproca |
| Gás Venenoso vence Terra, e Terra vence Veneno | Ciclo entre subtipos sem regra |

**Sugestão:** troque as listas por elemento por **uma matriz única** (linha = atacante, coluna = defensor, célula = vantagem/neutro/desvantagem). O app pode gerar a roda a partir dela, e o `book-check.mjs` pode validar a simetria automaticamente.

### 6.2 Nomes duplicados
- "Mental" e "Psíquico" (Rakshasa, fusão Vital). Hoje `findBaseElementInText('Mental')` não encontra nada.
- "Cura" e "Vital".
- "Energia Negativa" e "Negativa".

Escolha um nome canônico e trate os outros como apelidos no código (como já é feito com Gelo → Água).

### 6.3 Escala de resistência incompleta
O texto cita "meia-resistência" e "semi-resistência 25%", que não existem na escala oficial (fraqueza / normal / resistência / imunidade / absorção). Ou entram na escala, ou saem do texto.

---

## 7. Progressão e multiclasse

1. **Os atributos não crescem com o nível.** A principal fonte de atributo são os bônus de subclasse, e o teto é Base + 15. A otimização ideal vira "pegar o primeiro nível de várias subclasses". No D&D o mesmo problema foi resolvido com pré-requisitos de multiclasse (13 no atributo-chave). O PF2 usa "dedicação" com talentos caros.
   *Sugestão:* dar +1 em dois atributos a cada 4 níveis (como o PF2 faz a cada 5), ou exigir pré-requisito para a 2ª subclasse.
2. **"Guerreiro+" é repetível.** Confira se a repetição soma atributo de novo. Se soma, é o "dip" mais eficiente do jogo.
3. **100 EXP por nível, fixo.** É simples, mas a EXP conta **duas vezes**: sobe o nível e também vira ponto de maestria. Quem ganha muita EXP cresce dos dois lados. Tudo bem se for intencional, mas o livro precisa dizer isso.
4. **SOR** controla 100% dos encontros aleatórios e não pode ser treinada. É o único atributo "morto" para quem quer construir personagem. *Sugestão:* deixar ela ser treinada lentamente ou dar a ela uma função ativa (como os rerrolagens da Sorte no CoC).
5. **Milagre** (50% de sucesso automático) é o efeito mais forte do livro. No 3d6, um sucesso garantido vale muito mais do que no d20. *Sugestão:* "trata o dado como 10 + mod" em vez de sucesso automático.

---

## 8. Classes, raças e erros no texto do livro

| Onde | Problema |
|---|---|
| Paladino, slots | "caso a classe anterior seja mágica … técnica, caso seja classe mágica … magia": as duas condições se contradizem |
| Mago Branco | HP/MP iniciais 12/7, iguais ao Guerreiro. O Mago tem 8/14. Parece cópia |
| Vigilante, Arremessador | O texto de lore é só "a" |
| Necromante, Invocador | Ainda são rascunhos |
| Vingador | "2*MEN[max]" é ambíguo: dobro do máximo ou máximo do dobro? |
| Geral | "Valor de Sublasse" (Subclasse), "preenchar" (preencher) |
| Geral | Não há tabela geral de dificuldade (seção 3.4) |
| Geral | O custo de EXP do treino e de atributos só aparece no app |

**Corrigido nesta versão:** as Técnicas de Luta tinham slot reserva no app. Agora só as Magias têm, como diz o livro (revisão 6).

---

## 9. Redundâncias

- **ESQ e DEF** fazem quase a mesma coisa (um valor fixo contra o ataque) com fórmulas diferentes (AGI e VIT). Isso é razoável se a escolha for tática (esquivar ou bloquear), mas hoje o app aplica as duas de forma automática.
- **Fortitude e VIT** se sobrepõem na Porta da Morte (seção 5).
- **"Cura" e "Vital"**, **"Mental" e "Psíquico"** (seção 6.2).
- **Ponto de Herói e Milagre:** os dois "salvam" um teste. Defina um como narrativo (Fate: declarar um detalhe) e outro como mecânico.

---

## 10. O programa (HTML)

### 10.1 Arquitetura
- **Um único escopo global** com cerca de 1160 nomes, em arquivos de até 2800 linhas (sheet.js). O build já detecta nomes duplicados, o que ajuda, mas qualquer função nova pode colidir.
  *Sugestão de longo prazo:* módulos ES (`<script type="module">`) com o build concatenando por `import`. Dá para migrar um arquivo por vez.
- **Redesenho por `innerHTML` inteiro** é a raiz de vários bugs já corrigidos: foco perdido, setinhas do campo de horas, rolagem que pula. O `bwRenderWhenIdle` e os steppers resolvem os sintomas. A cura de verdade é atualizar só o trecho que mudou, componente por componente.
- **Não é um repositório git.** Os backups em `history/` funcionam, mas o git daria diffs, permitiria desfazer uma única mudança e protegeria contra o OneDrive sobrescrever arquivos. **É a recomendação mais barata e de maior retorno.**

### 10.2 Segurança e confiança
- **Senha do Mestre:** o hash é comparado no navegador. Qualquer jogador abre o console, digita `isGMMode = true` e vira Mestre. Também vê todos os segredos de NPC e monstro, porque eles estão dentro do HTML distribuído. Contra jogador curioso numa mesa entre amigos isso basta. Para segredo de verdade, os segredos precisam ficar **fora** do HTML dos jogadores: o arquivo do Mestre é carregado só por ele e enviado via multiplayer quando for revelado.
- **`onclick` inline com dados importados:** fichas vindas de JSON ou multiplayer são escritas em atributos HTML. Onde faltar `esc`/`escJs`, um nome com `'` ou `<` quebra a tela (ou injeta código). O teste de nomes estranhos cobre os casos principais. Vale um teste automático que importe uma ficha com `"<img src=x onerror=alert(1)>"` em todos os campos.
- **Links de ícone (novo):** só `http(s)` é aceito, o que bloqueia `javascript:`. Imagens externas revelam o IP de quem abre a ficha ao dono do link. Para uma mesa privada isso é aceitável.

### 10.3 Dados
- Em `file://` o `localStorage` fica preso ao **caminho do arquivo e ao navegador**. Mover o HTML, renomear o arquivo ou trocar de navegador "some" com as fichas. O executável ajuda porque fixa o caminho (`%LOCALAPPDATA%\BitsWorldRPG\`). Mesmo assim, **o botão de Backup JSON deveria ser sugerido periodicamente** (por exemplo, um aviso a cada 7 dias sem backup).
- Fichas antigas ainda guardam o campo `reserve` nas Técnicas. Ele fica inerte (não aparece nem é usado), então só ocupa espaço.
- Imagens: a conversão para WebP já reduziu bastante o peso. O limite de cerca de 5 MB do `localStorage` continua sendo o teto. *Sugestão:* migrar as imagens para IndexedDB.

### 10.4 Multiplayer
- O PeerJS vem de CDN, então **sem internet não há multiplayer**, nem em rede local. Embutir o PeerJS no build (cerca de 100 KB) resolve metade do problema. O servidor de sinalização público do PeerJS continua necessário.
- O anfitrião é a fonte da verdade, mas os clientes calculam as próprias rolagens. Um jogador pode forjar uma rolagem pelo console. Isso é aceitável entre amigos. Para impedir, o anfitrião teria que rolar.

### 10.5 Executável
- `dist/Bits_World_RPG.exe` é um lançador pequeno (C#/.NET Framework, que já vem no Windows). Ele embute o HTML e o abre no Edge em modo aplicativo (sem barra de endereço).
- **Dependência:** precisa de Edge ou Chrome instalado. Sem nenhum dos dois, cai no navegador padrão.
- **Não é assinado:** o SmartScreen pode mostrar o aviso "O Windows protegeu o computador". Clique em *Mais informações → Executar assim mesmo*.
- Uma alternativa "de verdade" seria **WebView2** ou **Electron/Tauri**, com armazenamento próprio e sem depender do perfil do navegador. O custo é um exe de 2 a 150 MB e um build mais complexo.

### 10.6 Acessibilidade e uso
- Já existem: navegação por teclado, foco visível, steppers numéricos e contraste. Falta conferir com um leitor de tela os diálogos (modais) e os toasts, que precisam de `role="status"`/`aria-live`.
- No celular, as fichas largas e os popovers (incluindo o novo popover de link) precisam ser testados em telas de 360 px.

---

## 11. Recomendações em ordem de prioridade

1. **Rebalancear a Porta da Morte**: tirar o mod(VIT) do teste ou reduzir as falhas extras (seção 5). Impacto alto, mudança pequena.
2. **Crítico por margem ou trinca** (seção 3.3).
3. **Matriz única de elementos** com validação automática (seção 6).
4. **Corrigir os erros de texto do livro** (seção 8) e adicionar a **tabela de dificuldade** (seção 3.4).
5. **Iniciar um repositório git** no projeto.
6. **Crescimento de atributo por nível** ou pré-requisito de multiclasse (seção 7).
7. **Limitar ataques por turno ou o PA ofensivo** e aplicar a Fraqueza 1× por rodada (seção 4).
8. **Lembrete de backup** e migração das imagens para IndexedDB (seção 10.3).
9. **Embutir o PeerJS** no build (seção 10.4).
10. Separar os segredos do Mestre do HTML dos jogadores, se o sigilo importar (seção 10.2).
