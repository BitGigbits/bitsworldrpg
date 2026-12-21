// =========================================================================
// MOLDES DOS REGISTROS DO LIVRO (BW.core.moldes): esquemas de dados, sem DOM
//
// Todo registro tem a BASE comum (título, ícone, subcategoria, selo,
// subtítulo, imagem, resumo, lore). O molde diz o que vem depois e em que
// ordem, conforme o domínio:
//   geral   capítulos de regras, conceitos e lore: texto, destaques, tabela
//   raca    raças: ficha técnica, mecânica, atributos, habilidades, sub-raças
//   classe  classes e subclasses: ficha técnica, mecânica, habilidades
//
// Qual molde vale (moldeDoRegistro): item.template → capítulo.template →
// capítulo padrão (racas → raca; classes/subclasses → classe) → geral.
//
// FICHA TÉCNICA = linhas guiadas do texto de regras (item.stats).
// O texto de regras continua sendo a fonte: o Wizard, o Level Up e o catálogo
// leem essas linhas ("• Crescimento: …", "• Deslocamento Base: …"). Cada campo
// guiado mostra e grava uma linha do texto; o formato salvo não muda, e um
// registro aberto e salvo sem mexer fica idêntico.
//
//   moldes.MOLDES / moldes.BLOCOS        os esquemas
//   moldes.moldeDoRegistro(item, cap)     → 'geral' | 'raca' | 'classe'
//   moldes.lerLinhas(texto, molde)        → [{ chave|null, marca, texto }]
//   moldes.juntarLinhas(linhas)           → texto
//   moldes.campo(linhas, chave)           → texto da linha (sem o "• ")
//   moldes.gravarCampo(linhas, molde, chave, valor)   (muda o array)
//   moldes.outras(linhas)                 → linhas fora da ficha técnica, em texto
//   moldes.gravarOutras(linhas, texto)    (muda o array)
// =========================================================================
(() => {
  const M = BW.core.moldes = {};

  // Campos comuns a todos (ficam fixos no topo do editor, em src/index.html)
  M.BASE = ['title', 'icon', 'category', 'badge', 'subtitle', 'image', 'imageFocus', 'summary', 'lore'];

  // Blocos que um molde pode ter (o editor desenha cada um; screens/editor.js)
  //   dado: campo(s) do registro que o bloco edita
  M.BLOCOS = {
    ficha:       { nome: 'Ficha técnica', dado: ['stats'] },
    regras:      { nome: 'Texto de regras', dado: ['stats'] },
    destaques:   { nome: 'Destaques e exemplos', dado: ['callouts'] },
    tabela:      { nome: 'Tabela de regras', dado: ['customTable'] },
    mecanica:    { nome: 'Dados mecânicos', dado: ['mechanicalData'] },
    atributos:   { nome: 'Tabela de atributos', dado: ['attributesTable'] },
    habilidades: { nome: 'Habilidades', dado: ['skills', 'skillChoiceNote'] },
    subracas:    { nome: 'Sub-raças e linhagens', dado: ['subraces', 'subraceOptional'] }
  };
  // Blocos que o Mestre pode acrescentar a um registro quando o molde não os traz
  M.EXTRAS = ['destaques', 'tabela', 'habilidades', 'atributos', 'subracas'];

  // Tipos de destaque (item.callouts = [{ kind, title, text }])
  M.DESTAQUES = {
    example: { nome: 'Exemplo', icone: '📘' },
    note:    { nome: 'Nota', icone: '📌' },
    warning: { nome: 'Atenção', icone: '⚠️' }
  };

  // Linhas da ficha técnica: re reconhece o começo da linha (sem o "• ");
  // rotulo é o começo usado quando o Mestre cria a linha
  const L = (chave, rotulo, re, dica = '') => ({ chave, rotulo, re, dica });

  M.MOLDES = {
    geral: {
      id: 'geral',
      nome: 'Geral (texto e tabelas)',
      descricao: 'Regras, conceitos e lore: texto de leitura, destaques/exemplos e tabela.',
      blocos: ['regras', 'destaques', 'tabela'],
      rotulos: { regras: 'Texto de regras', habilidades: 'Lista de entradas (com Rank)' },
      linhas: []
    },
    raca: {
      id: 'raca',
      nome: 'Raça',
      descricao: 'Ficha técnica, mecânica (deslocamento, PP, afinidades), atributos, habilidades raciais e sub-raças.',
      blocos: ['ficha', 'regras', 'mecanica', 'atributos', 'habilidades', 'subracas'],
      rotulos: { regras: 'Outros traços e regras', habilidades: 'Habilidades raciais' },
      linhas: [
        L('tendencia', 'Tendência', /^Tend[êe]ncia/i),
        L('deslocamento', 'Deslocamento Base', /^Deslocamento/i, 'deslocamento e Percepção Passiva'),
        L('afinidades', 'Afinidades', /^Afinidades/i, 'resistências e fraquezas naturais'),
        L('competencias', 'Competências', /^Compet[êe]ncias?\b/i),
        L('bonus', 'Bônus Raciais', /^B[ôo]nus/i),
        L('ataques', 'Ataques Naturais', /^Ataques Naturais/i)
      ]
    },
    classe: {
      id: 'classe',
      nome: 'Classe / Subclasse',
      descricao: 'Pré-requisitos, progressão (HP/MP, pontos), maestrias, competências, slots, mecânica e habilidades.',
      blocos: ['ficha', 'regras', 'mecanica', 'habilidades'],
      rotulos: { regras: 'Outras regras e recursos exclusivos', habilidades: 'Habilidades de classe' },
      linhas: [
        L('requisitos', 'Pré-requisitos', /^Pr[ée]-?requisitos?/i),
        L('valorSub', 'Valor de Subclasse', /^Valor de Sub[cl]+asse/i),
        L('crescimento', 'Crescimento', /^Crescimento/i, 'HP e MP por nível e iniciais'),
        L('defesa', 'Base de DEF e ESQ', /^Base de (DEF|ESQ)/i, 'uma caixa para cada'),
        L('atributos', 'Atributos Adicionais', /^Atributos (Adicionais|Extras)/i),
        L('maestrias', 'Maestrias', /^Maestrias?\b/i),
        L('competencias', 'Competências', /^Compet[êe]ncias?\b/i),
        L('slots', 'Espaços (Slots)', /^(Espa[çc]os|Slots)/i),
        L('pontos', 'Pontos de Habilidade', /^Pontos\b/i, 'progressão de pontos por nível'),
        L('fontes', 'Habilidades Fonte', /^Habilidades Fonte/i),
        L('vantagem', 'Vantagem', /^Vantage(m|ns)\b/i),
        L('bonus1', 'Bônus de 1ª Classe', /^B[ôo]nus de 1/i)
      ]
    }
  };

  const PADRAO_DO_CAPITULO = { racas: 'raca', classes: 'classe', subclasses: 'classe' };
  M.moldeDoCapitulo = sec => {
    if (sec && M.MOLDES[sec.template]) return sec.template;
    return PADRAO_DO_CAPITULO[sec && sec.id] || 'geral';
  };
  M.moldeDoRegistro = (item, sec) => (item && M.MOLDES[item.template] ? item.template : M.moldeDoCapitulo(sec));

  // ------------------------------------------------------------------ linhas
  const MARCA = /^(\s*(?:•|-|\d+\.)\s*)/;
  M.lerLinhas = (texto, moldeId) => {
    const def = M.MOLDES[moldeId] || M.MOLDES.geral;
    const usadas = new Set();
    return String(texto || '').split('\n').map(linha => {
      const m = linha.match(MARCA);
      const marca = m ? m[1] : '';
      const resto = linha.slice(marca.length);
      // só a 1ª linha de cada chave vira campo; repetidas ficam nas "outras"
      const achada = resto.includes(':') ? def.linhas.find(l => !usadas.has(l.chave) && l.re.test(resto)) : null;
      if (achada) usadas.add(achada.chave);
      return { chave: achada ? achada.chave : null, marca, texto: linha };
    });
  };
  M.juntarLinhas = linhas => linhas.map(l => l.texto).join('\n');

  M.campo = (linhas, chave) => {
    const l = linhas.find(x => x.chave === chave);
    return l ? l.texto.slice(l.marca.length) : '';
  };

  M.gravarCampo = (linhas, moldeId, chave, valor) => {
    const def = (M.MOLDES[moldeId] || M.MOLDES.geral).linhas.find(l => l.chave === chave);
    if (!def) return;
    const v = String(valor || '').trim();
    const i = linhas.findIndex(x => x.chave === chave);
    if (!v) { if (i >= 0) linhas.splice(i, 1); return; }
    // sem o começo reconhecido, a linha ganha o rótulo (as regras procuram por ele)
    const corpo = def.re.test(v) && v.includes(':') ? v : `${def.rotulo}: ${v}`;
    if (i >= 0) { linhas[i].texto = linhas[i].marca + corpo; return; }
    const nova = { chave, marca: '• ', texto: `• ${corpo}` };
    // entra depois da última linha da ficha técnica (ou no começo)
    let pos = -1;
    linhas.forEach((x, j) => { if (x.chave) pos = j; });
    linhas.splice(pos + 1, 0, nova);
  };

  // "Base de DEF: 10 | Base de ESQ: 11" (também lê "DEF: 10 e 11 de ESQ")
  M.lerDefesa = texto => {
    const t = String(texto || '');
    const def = t.match(/DEF\s*:?\s*(\d+(?:[.,]\d+)?)/i) || t.match(/(\d+(?:[.,]\d+)?)\s*de\s*DEF/i);
    const esq = t.match(/ESQ\s*:?\s*(\d+(?:[.,]\d+)?)/i) || t.match(/(\d+(?:[.,]\d+)?)\s*de\s*ESQ/i);
    return { def: def ? def[1] : '', esq: esq ? esq[1] : '' };
  };
  M.textoDefesa = (def, esq) => {
    const d = String(def ?? '').trim(), e = String(esq ?? '').trim();
    if (!d && !e) return '';
    return [d && `Base de DEF: ${d}`, e && `Base de ESQ: ${e}`].filter(Boolean).join(' | ');
  };

  M.outras = linhas => linhas.filter(l => !l.chave).map(l => l.texto).join('\n');

  M.gravarOutras = (linhas, texto) => {
    const primeira = linhas.findIndex(l => !l.chave);
    const novas = String(texto).split('\n').map(t => ({ chave: null, marca: '', texto: t }));
    const fixas = linhas.filter(l => l.chave);
    // as outras linhas voltam no lugar onde começavam (ou no fim)
    const antes = primeira < 0 ? fixas.length : linhas.slice(0, primeira).filter(l => l.chave).length;
    const vazio = novas.length === 1 && novas[0].texto === '';
    linhas.splice(0, linhas.length, ...fixas.slice(0, antes), ...(vazio ? [] : novas), ...fixas.slice(antes));
  };
})();
