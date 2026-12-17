# Multiplayer: plano guardado

O Multiplayer **saiu do site** na v1.0 (decisão do usuário, dez/2026).
Ele volta depois, refeito do zero. Este arquivo guarda o que existia e o que precisa mudar.

- Código antigo (v5.4), fora do build: [arquivo/multiplayer/mp.js](../arquivo/multiplayer/mp.js) e [arquivo/multiplayer/mp.css](../arquivo/multiplayer/mp.css).
- Nada do site carrega esses arquivos. Servem só de consulta.

## Reclamações a resolver (trazer à tona quando o Multiplayer voltar)

1. **Combate travado.** O turno ficava parado esperando:
   - defesa com janela de 30 s;
   - anti-spam;
   - conferência dupla (jogador e Mestre).

   Pensar em:
   - defesa automática configurável;
   - prazo menor;
   - o Mestre poder pular quem demora;
   - menos idas e voltas na rede.
2. **Visual confuso.** A tela juntava muitas coisas num lugar só:
   - mesa, ordem de iniciativa, ações, log, chat e painel do Mestre.

   Refazer no visual v1.0, com o Mestre e o jogador em telas separadas e menos coisa ao mesmo tempo.

## O que o Multiplayer antigo fazia

### Sala e conexão
- O Mestre cria a sala; os jogadores entram com um código de 5 letras e escolhem uma ficha salva.
- O computador do Mestre é o "servidor" da sala:
  - guarda a iniciativa, as fichas dos NPCs e o log;
  - salva a sala no navegador, para retomar depois.
- **Online:** WebRTC P2P pelo PeerJS (biblioteca de um CDN; o servidor público só faz o aperto de mão).
- **Local:** BroadcastChannel, várias abas no mesmo PC.
- Protocolo versionado (`MP_PROTOCOL = 2`). As imagens viajam como miniaturas.

### Privacidade
- Os jogadores veem dos outros:
  - token, nome, PA e efeitos (ícone, nome e duração);
  - barra de HP, se o Mestre deixar.
- O Mestre vê a ficha completa de todos e pode pedir a validação de uma ficha (Validador).
- O total do ataque só aparece na janela de defesa se o Mestre deixar.

### Combate
- **Iniciativa:**
  - rolar tudo ou ajustar à mão;
  - reordenar;
  - esconder NPC;
  - iniciar e encerrar combate;
  - próximo turno.
- **Turno:** custos de PA e MP cobrados sozinhos. O custo sobe quando a ação se repete no turno. Agir fora do turno, com a ação liberada pelo Mestre, é reação e custa +1 PA.
- **Ações básicas:** Deslocar e Falar custam 1 PA.
- **Ataque:**
  - o alvo tem 30 s para escolher a defesa: Esquiva, DEF com arma/armadura, DEF sem equipamento, ou receber o golpe;
  - se o tempo acaba, a Esquiva é automática.
- **DEF:** empate bloqueia 50%; DEF maior bloqueia 100% (sem arma/armadura, no máximo 50%).
- **Dano:** calculado com as afinidades **verdadeiras** do alvo:
  - inclui o físico, que tem afinidade mas não tem Controle Elemental;
  - Congelado e Adormecido aumentam o dano recebido; o Multiplayer aplicava isso sozinho.
- **Porta da Morte:** o golpe e a cura aplicavam as falhas e os sucessos. A cura em caído valia os sucessos do texto da habilidade (padrão 1), mesmo sem curar HP.
- O Mestre pode anular uma ação. Quando o Mestre recusa uma ação, os custos voltam para o jogador.
- **Anti-spam:** intervalo mínimo de 1,2 s entre ações do mesmo jogador.

### Ferramentas do Mestre
- Adicionar NPC de uma ficha salva, ou NPC rápido.
- Controlar o NPC com a ficha dele (a ficha vira a "ficha ativa" só dentro da sala).
- Ajustar HP, MP e PA na hora.
- Aplicar efeito, dar moedas, dar item da loja.
- Pedir teste de atributo ou competência. O jogador responde a qualquer hora.
- Liberar ação fora do turno.

### Sem turno
- Dados livres (1d20, 2d6+1...).
- Chat.
- Testes livres fora de combate.
- Avisos no log, como a Porta da Morte, a Confusão (1d4) e as compras na loja.

## Ganchos que existiam no app (para religar)
- `saveCurrentSheet`: gravar na ficha do NPC em vez do slot (`mpSheetOverride`) e avisar a sala (`mpOnSheetSaved`).
- Rolagens do Simulador e da Ficha enviadas à mesa (`mpOnLocalRoll`), iniciativa (`mpOnInitiative`).
- Avisos (`mpAnnounce`) na Porta da Morte, na Confusão e na loja.
- Resumo público de efeitos (`publicEffectsOf`), editor de efeito de outra ficha (`openEffectEditor(uid, getSheet, onSave)`).
- Rolagem com `dmgMult`, `dmgBases` e `deathSucc`, para recalcular no Mestre.
- Medalhão "Sala" na trilha e atalho no Menu.
