# Plano mestre de UI/UX do Bit's World

Saiu da crítica de UI/UX de 17/12/2026, feita a partir de fotos das telas reais: Ficha do Odinson, Livro, Compêndio, Simulador, Modo Mesa, Treino e a ficha no celular.
A execução é por partes. Cada item tem **problema**, **solução** e **por que ajuda na sessão**.
Status possíveis: `a fazer`, `em andamento`, `feito`, `feito (com pendência)`.

**Diagnóstico geral:** a v1.0 trocou a pele, mas manteve a organização de uma planilha:

- tudo é campo editável;
- tudo tem borda dourada;
- a mesma coisa (HP, efeitos, rolagem) existe em três telas.

## 1. Melhorias imediatas (alto impacto, pouco esforço)

| # | Item | Status |
|---|---|---|
| 1.1 | Ícones únicos no lugar dos emojis da interface | feito |
| 1.2 | Dourado só para o que importa; painéis sem moldura dentro de moldura | feito |
| 1.3 | Barras de HP/MP/PA: tocar abre Dano / Cura / Definir | feito |
| 1.4 | Livro ocupando a largura toda; cartão sem rodapé vazio | feito |
| 1.5 | Afinidades em faixa compacta; Neutro apagado; detalhe ao tocar | feito |
| 1.6 | Barra da Ficha enxuta: seletor + Desfazer; o resto no "Mais" | feito |
| 1.7 | Cabeçalho de uma linha; atalhos de teclado numa janela com "?" | feito |
| 1.8 | Abas da Ficha no topo, presas ao rolar | feito |
| 1.9 | Rolagem diz SUCESSO / FALHA / CRÍTICO e não cobre os vitais | feito |
| 1.10 | Mais contraste no texto secundário; fundo liso atrás do conteúdo | feito |

### 1.1 Ícones
- **Problema:** o trilho usa ícones de linha desenhados, mas os botões usam emoji (📁 🖨️ 🎲 ✨ 🛡️ 📖). Emoji muda de cara em cada sistema (Windows, Android, iPhone), então a mesma tela mostra três estilos de ícone, e nenhum combina com a arte do personagem nem com os ícones de elemento.
- **Solução:** um único conjunto de ícones, no mesmo traço do trilho, para tudo que é interface. Emoji fica só onde é conteúdo do usuário: ícone de registro, de campanha, de aviso.
- **Por quê:** o olho para de tropeçar em cada botão, e a interface parece de jogo, não de um site montado com peças soltas.
- **Feito (dez/2026):** botões, rótulos, títulos de janela, avisos e cabeçalhos de tela usam os ícones de linha (`BW.ui.icone`, `BW.ui.rotulo`). Ficaram como emoji só o conteúdo (raças, classes, capítulos, elementos, efeitos, ícones escolhidos pelo Mestre) e os sinais de texto (☰ ✓ ➜ ✕).

### 1.2 Dourado
- **Problema:** o dourado é usado para tudo, e por isso não destaca nada:
  - borda de painel e título de painel;
  - aba ativa e botão principal;
  - selo de nível e barra de atributo;
  - medalhão aceso.

  Além disso há painel dentro de painel (moldura → caixa → linha com borda).
- **Solução:** dourado só para a ação principal, o item ativo e os valores críticos. Painéis com fundo em degraus de roxo e sem contorno. Borda só no que é clicável.
- **Por quê:** você acha o botão de agir em meio segundo.

### 1.3 Barras de vitais
- **Problema:** cada barra tem 6 botões (±1/±5) e 2 campos, e o "97/97" aparece duas vezes. São 24 controles só nos vitais, e ninguém toma "−1" de dano: o mestre fala "toma 14".
- **Solução:** tocar na barra abre uma janelinha com:
  - número e as opções Dano / Cura / Definir;
  - atalhos rápidos;
  - o máximo, para quem precisa ajustar.
- **Por quê:** uma ação em vez de vários toques, e a barra volta a ser uma barra.

### 1.4 Grade do Livro
- **Problema:** os cartões ocupam cerca de 60% da largura e o resto fica vazio. O rodapé "Ler →" só ocupa espaço.
- **Solução:** a grade preenche a largura (3 colunas em 1400 px). O cartão inteiro já é clicável, então o rodapé sai.
- **Por quê:** o dobro de regras visíveis sem rolar, para achar uma regra no meio do combate.

### 1.5 Afinidades
- **Problema:** 10 cartões grandes (menu, texto e diamantes cada) para dizer "Neutro" 6 vezes. O bloco toma uma tela inteira da ficha.
- **Solução:**
  - uma faixa com os 10 ícones de elemento;
  - Neutro apagado; Fraqueza, Resistência e as outras com o selo colorido;
  - tocar abre o detalhe (escolha da afinidade, efeito e controle).
- **Por quê:** "isso me machuca mais?" se responde num olhar, e a tabela de afinidades continua sempre visível.

### 1.6 Barra da Ficha
- **Problema:** 9 botões de mesmo peso. No celular viram 4 linhas de botão antes do personagem.
- **Solução:**
  - ficam à vista o seletor de ficha, Desfazer/Refazer e o Mesa (que é de jogo);
  - Fichas, Imprimir, Roll20 e Validar vão para o "Mais";
  - o Validar aparece fora do menu só quando há problema na ficha.
- **Por quê:** no celular o personagem aparece logo, sem uma parede de botões.

### 1.7 Cabeçalho e rodapé
- **Problema:** o título da página, com subtítulo, repete o que o medalhão aceso já diz. Os atalhos de teclado ficam sempre visíveis, inúteis no toque.
- **Solução:** cabeçalho de uma linha, sem subtítulo, e os atalhos numa janela que abre com "?".
- **Por quê:** cerca de 120 px a mais para conteúdo em toda tela.

### 1.8 Abas da Ficha
- **Problema:** Combate, Perícias, Habilidades e Inventário só aparecem a umas duas telas de rolagem para baixo.
- **Solução:** abas no topo, logo abaixo do cabeçalho do personagem, presas ao rolar.
- **Por quê:** "cadê minha habilidade?" vira um toque.

### 1.9 Resultado da rolagem
- **Problema:** mostra "TESTE 18" sem dizer se passou, e cobre os Vitais.
- **Solução:** resultado grande com SUCESSO / FALHA / CRÍTICO quando há dificuldade, num canto que não cobre o HP.
- **Por quê:** vira informação que se anuncia na mesa.

### 1.10 Contraste
- **Problema:** texto secundário lilás sobre roxo, e o fundo de losangos competindo com o conteúdo. Mesa de RPG tem pouca luz.
- **Solução:** texto secundário mais claro e fundo liso atrás do conteúdo (os losangos só nas margens).
- **Por quê:** dá para ler o número do lado do mestre.

## 2. Refazer do zero (mudanças radicais)

| # | Item | Status |
|---|---|---|
| 2.1 | Uma ficha só, com "Jogar" e "Editar" (engole Simulador e Modo Mesa) | feito |
| 2.2 | Navegação por intenção: Jogar / Personagem / Códex / Campanha | feito |
| 2.3 | Códex: busca única (Ctrl+K), leitura em painel lateral, tudo com link | feito |
| 2.4 | Identidade: uma moldura forte por tela, arte grande, tipografia com papéis | feito |
| 2.5 | Rolagem como momento (faixa central de 1 s, depois o histórico) | feito |
| 2.6 | Celular primeiro: faixa fixa de vitais, abas deslizantes, botão "Rolar" | feito |

### 2.1 Uma ficha só
- **Problema:** Ficha, Simulador e Modo Mesa mexem em HP, PA e Efeitos e os três rolam dados. O Modo Mesa existe porque a Ficha não é jogável. O Simulador tem conceitos difíceis de entender de primeira ("Ação Montada", "+🔗").
- **Solução:** uma tela de personagem com dois modos:
  - **Jogar:** nada é campo de texto. Barras grandes de tocar e ações como cartas com "Usar", que rola, gasta PA/MP e registra. O histórico fica numa coluna lateral.
  - **Editar:** todos os campos.

  Juntar ações vira "Usar com…" dentro da carta.
- **Por quê:** na sessão ninguém edita ficha, só joga. Um único estado para HP, PA e efeitos, em vez de três telas que podem discordar.

- **Feito (2.1):** a Ficha tem os modos Jogar e Editar; o Modo Mesa virou o Jogar (#mesa abre a Ficha nele).
- **Feito (dez/2026):** o Simulador deixou de ser tela. Os ajustes avançados viraram o painel recolhível "Modificadores da rolagem" no topo das Ações do Jogar (condição, bônus, surpresa, Ataque Poderoso, multiplicador, reação, Combo Link, afinidade do alvo). O ✏️ da carta edita o perfil da rolagem e "Rolagem livre" rola sem uma ação. O link #simulador abre o painel.

### 2.2 Navegação por intenção
- **Problema:** são 9 medalhões organizados por ferramenta (Simular, Treino, Linha do Tempo…), o que não diz a quem chega para que serve cada um.
- **Solução:**
  - **Jogar:** ficha em modo jogo.
  - **Personagem:** criação, Level Up, Treino, Identidade, História e Inventário (a parte entre sessões).
  - **Códex:** o livro inteiro.
  - **Campanha:** Linha do Tempo, avisos e ferramentas do Mestre.

  No celular, essas quatro ficam na barra de baixo, mais um botão "Rolar".
- **Por quê:** separa o tempo de sessão (rápido) do tempo entre sessões (formulário).

### 2.3 Códex
- **Problema:** a leitura abre numa janela que cobre a ficha, e os nomes de habilidade na ficha não levam a lugar nenhum.
- **Solução:**
  - uma busca única (Ctrl+K) para regras, raças, habilidades, efeitos e a própria ficha;
  - leitura em painel lateral, com a ficha visível ao lado;
  - nome de habilidade e selo de efeito viram link para o verbete;
  - o Compêndio vira lista densa com filtros.
- **Por quê:** "o que Envenenado faz?" se resolve em 2 segundos, sem sair da ficha.

### 2.4 Identidade visual
- **Problema:** o Demon Gaze tem uma moldura forte por tela, a arte do personagem grande e pouco enfeite. Aqui são muitas molduras pequenas iguais e a arte espremida.
- **Solução:**
  - uma moldura ornamentada só no painel principal da tela; dentro dela, superfícies lisas;
  - a arte do personagem grande no centro da tela de Jogar;
  - Chakra Petch só para números, rótulos e botões, com números de largura fixa;
  - Libre Baskerville para texto corrido e lore;
  - no máximo 4 tamanhos de letra.
- **Por quê:** imersão vem do contraste entre a moldura e o vazio, e a sua arte vira a assinatura do sistema.

### 2.5 Rolagem como momento
- **Problema:** rolar hoje é técnico: uma janela com dados e um número.
- **Solução:**
  - uma faixa central de cerca de 1 s: os dados caem, o número sobe e aparece SUCESSO/FALHA/CRÍTICO;
  - crítico e falha crítica com destaque próprio;
  - depois, o resultado vai para o histórico da sessão (a base do futuro Multiplayer).
- **Por quê:** a mesa vê o resultado de longe, e o histórico já nasce pronto para ser compartilhado.

### 2.6 Celular primeiro
- **Problema:** o celular é o computador empilhado: 4 linhas de botões e um retrato de meia tela antes do HP.
- **Solução:** na tela de Jogar:
  - uma faixa fixa no topo com retrato pequeno, HP/MP/PA e efeitos;
  - abas que deslizam para os lados (Ações, Perícias, Inventário);
  - o botão flutuante "Rolar".
- **Por quê:** o jogador usa com uma mão, entre uma fala e outra.

## Ordem sugerida
1. Primeiro os itens 1.1 a 1.6 (a etapa atual).
2. Depois 1.8, 1.7, 1.9 e 1.10.
3. Por fim o 2.1, que engole o Modo Mesa e o Simulador e destrava 2.2, 2.5 e 2.6.
