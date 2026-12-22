<div align="center">

<img src="src/marca.svg" alt="Bit's World" width="120">

# Bit's World RPG

**O livro de regras, a ficha e a mesa do Bit's World em um só lugar.**
Crie personagens, jogue com a ficha, consulte as regras e leve tudo para o Roll20.

[**▶ Abrir o app**](https://bitgigbits.github.io/bitsworldrpg/)

![Versão](https://img.shields.io/badge/vers%C3%A3o-1.0-ffd23f?style=flat-square&labelColor=1f1140)
![Funciona offline](https://img.shields.io/badge/funciona-offline-6e52b0?style=flat-square&labelColor=1f1140)
![Sem instalação](https://img.shields.io/badge/sem-instala%C3%A7%C3%A3o-6e52b0?style=flat-square&labelColor=1f1140)

</div>

---

## ✨ O que dá para fazer

| | |
|---|---|
| 🧙 **Criar personagens** | O **Wizard** guia raça, classe, atributos e competências pelas regras do livro. Com pressa? O **Gerador** monta um personagem ou NPC inteiro, até com subclasse. |
| 📜 **Jogar com a Ficha** | Modo **Editar** para montar e ajustar; modo **Jogar** para a mesa: testes e ataques num toque, HP, MP e PA, efeitos e condições, Porta da Morte e o custo de cada ação. |
| 🧮 **Contas automáticas** | DEF, ESQ, PP, PA e Deslocamento calculados a partir de classe, raça, atributos, itens equipados, skills e vantagens, mostrando de onde vem cada ponto. |
| 📚 **Consultar as regras** | **Livro de Regras**, **Compêndio** e **Grimório** sempre à mão. `Ctrl+K` abre o **Códex**, que busca tudo; nomes de habilidade na ficha abrem a regra ao lado. |
| ⬆️ **Subir de nível** | O **Level Up** rola HP e MP, distribui pontos de habilidade e oferece subclasses quando o Valor de Subclasse paga o custo delas. |
| 🎲 **Jogar** | No modo **Jogar** da Ficha, cada ação é uma carta com "Usar": rola 3d6 com atributos, maestrias, elementos e efeitos, gasta PA/MP e guarda o histórico. O painel **Modificadores da rolagem** liga surpresa, Ataque Poderoso, afinidade do alvo e outros ajustes. |
| 🏋️ **Treinar** | Horas de treino viram EXP de maestria, com previsão de quanto falta para o próximo nível. |
| 🌐 **Levar para o Roll20** | Um botão gera a Bio, a aba de atributos e as macros prontas para colar. Para NPC, uma folha só com tudo dentro. |
| 🖨️ **Imprimir** | Ficha completa, ficha em branco ou o modo para mesa presencial, com linhas para o lápis no que muda durante a sessão. |
| 🛡️ **Modo Mestre** | Edite o livro, crie e tranque capítulos, organize a Linha do Tempo da campanha e publique atualizações de regras. |

## 🚀 Como usar

1. Abra **<https://bitgigbits.github.io/bitsworldrpg/>**. Não precisa de conta nem de instalação.
2. Siga os **Primeiros Passos** na tela inicial (Campanha).
3. Tudo fica salvo **no seu navegador**. De vez em quando, baixe um **Backup Completo** para não perder nada ao trocar de computador ou limpar o navegador.

> 💡 Quer jogar sem internet? No app, use **Salvar App Atualizado**: ele baixa um único arquivo `.html` com o livro e o app inteiros, que abre em qualquer navegador.

## 🗂️ Seus dados

- Fichas, livro e preferências ficam no `localStorage` do navegador. Nada é enviado para servidor nenhum.
- **Fichas Salvas** troca entre vários personagens; cada ficha também pode ser exportada e importada como `.json`.
- O **Backup Completo** guarda tudo de uma vez (fichas, retratos, livro, Linha do Tempo e histórico de rolagens) e restaura do mesmo jeito.

---

## 🛠️ Para quem mexe no código

O app é um único arquivo HTML, sem framework e sem dependências em tempo de execução. O código fica em `src/`, e o build junta tudo.

```bash
node build.mjs            # gera index.html (GitHub Pages) e Bits_World_RPG_Atualizado.html
node tests/run-all.mjs    # build, conferência do livro e todos os testes
```

Os testes abrem o app num navegador sem janela (Edge ou Chrome) e conferem regras, telas, fichas geradas e a "foto" das fórmulas. Para uma rodada rápida: `BW_FUZZ_N=200 BW_GEN_N=30 node tests/run-all.mjs`.

```
src/
  data/database.json   livro padrão
  js/core/             regras puras (fórmulas da ficha)
  js/ui/               componentes, html`` e ações
  js/shell/            trilho, gaveta, rotas e teclado
  js/screens/          telas
  js/legacy/           código antigo, migrado aos poucos
  styles/              tokens, componentes e telas
tests/                 testes e fotos das regras
tools/                 conferência do livro, fontes e o .exe
```

Como o código está organizado e as regras para código novo: [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

<div align="center">
<sub>Feito com 🎲 para a mesa do Bit's World.</sub>
</div>
