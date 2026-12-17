// =========================================================================
// AUTO-ORGANIZADOR DA LINHA DO TEMPO (BW.core.linhaTempo): sem DOM
//
// A tela põe cada ano numa linha (de cima para baixo) e as campanhas do mesmo
// ano lado a lado, centralizadas. O ano nunca muda de lugar: o organizador só
// escolhe a ordem DENTRO de cada ano, para as conexões ficarem curtas e com o
// mínimo de cruzamentos.
//
// Regras que ele respeita dentro de um ano:
//   • mês/dia: se as duas campanhas têm mês, a mais antiga vem antes;
//   • Sequência: a campanha de origem vem antes da seguinte (o mesmo sentido
//     da seta desenhada na tela).
//
// Como: começa pela ordem por data, faz varreduras de baricentro (cada
// campanha vai para perto da média das campanhas ligadas a ela) e termina com
// uma busca local (tira um cartão e testa cada posição da linha). Fica a
// ordem de menor custo: cruzamentos × 6 + distância das conexões. Empate:
// vence a que menos se afasta da ordem por data. Sem conexões, o resultado é
// a própria ordem por data.
//
//   linhaTempo.organizar(entradas)  → [ids] na ordem nova (todas as campanhas)
//   linhaTempo.medir(entradasEmOrdem) → { cruzamentos, distancia }
// =========================================================================
(() => {
  const LT = BW.core.linhaTempo = {};
  const PESO_CRUZAMENTO = 6;
  const LIMITE_MS = 1200; // busca local para aqui, mesmo sem terminar (linhas do tempo enormes)

  const chave = e => (Number(e.year) || 0) * 10000 + (Number(e.month) || 0) * 100 + (Number(e.day) || 0);
  const porData = (a, b) => chave(a) - chave(b) || String(a.name || '').localeCompare(String(b.name || ''));
  const ano = e => Number(e.year) || 0;

  // Conexões sem repetir A↔B; Sequência já no sentido da seta (mais antiga → mais nova)
  function conexoes(entradas) {
    const ids = new Set(entradas.map(e => e.id));
    const vistas = new Set();
    const porId = new Map(entradas.map(e => [e.id, e]));
    const out = [];
    entradas.forEach(a => (a.links || []).forEach(l => {
      if (!ids.has(l.to) || l.to === a.id) return;
      const k = [a.id, l.to].sort().join('|');
      if (vistas.has(k)) return;
      vistas.add(k);
      let de = a.id, para = l.to;
      const seq = l.type === 'sequencia';
      if (seq && chave(porId.get(para)) < chave(porId.get(de))) [de, para] = [para, de];
      out.push({ de, para, seq });
    }));
    return out;
  }

  // "a tem de vir antes de b" (só vale entre campanhas do mesmo ano)
  function regras(entradas, cons) {
    const seq = new Set(cons.filter(c => c.seq).map(c => `${c.de}|${c.para}`));
    return (a, b) => (a.month && b.month && chave(a) < chave(b)) || seq.has(`${a.id}|${b.id}`);
  }

  // Põe na ordem mais próxima da proposta sem quebrar as regras
  function consertar(linha, antes) {
    const resto = linha.slice();
    const out = [];
    while (resto.length) {
      let k = resto.findIndex(e => !resto.some(o => o !== e && antes(o, e)));
      if (k < 0) k = 0; // regras em círculo (Sequência contraditória): segue a proposta
      out.push(resto.splice(k, 1)[0]);
    }
    return out;
  }
  const valida = (linha, antes) => linha.every((e, i) => linha.slice(i + 1).every(o => !antes(o, e)));

  // Custo de uma disposição (linhas = [[entrada…]…], de cima para baixo)
  function medirLinhas(linhas, cons) {
    const pos = new Map();
    linhas.forEach((l, r) => l.forEach((e, i) => pos.set(e.id, { r, x: i - (l.length - 1) / 2 })));
    const arestas = cons.map(c => ({ c, a: pos.get(c.de), b: pos.get(c.para) })).filter(x => x.a && x.b);
    let distancia = 0;
    arestas.forEach(({ a, b }) => {
      const dx = Math.abs(a.x - b.x);
      distancia += a.r === b.r ? (dx - 1) * 2 : dx; // mesmo ano: vizinhos não custam; arco por cima custa mais
    });
    let cruzamentos = 0;
    for (let i = 0; i < arestas.length; i++) {
      for (let j = i + 1; j < arestas.length; j++) {
        const p = arestas[i], q = arestas[j];
        const pts = [p.c.de, p.c.para, q.c.de, q.c.para];
        if (new Set(pts).size < 4) continue; // dividem uma campanha: não conta
        if (p.a.r === p.b.r || q.a.r === q.b.r) {
          // arcos do mesmo ano se cruzam quando se intercalam
          if (p.a.r === p.b.r && q.a.r === q.b.r && p.a.r === q.a.r) {
            const [a1, a2] = [p.a.x, p.b.x].sort((m, n) => m - n), [b1, b2] = [q.a.x, q.b.x].sort((m, n) => m - n);
            if ((a1 < b1 && b1 < a2 && a2 < b2) || (b1 < a1 && a1 < b2 && b2 < a2)) cruzamentos++;
          }
          continue;
        }
        if (seCruzam(p.a, p.b, q.a, q.b)) cruzamentos++;
      }
    }
    return { cruzamentos, distancia: Math.round(distancia * 10) / 10, custo: cruzamentos * PESO_CRUZAMENTO + distancia };
  }
  const lado = (p, q, s) => Math.sign((q.x - p.x) * (s.r - p.r) - (q.r - p.r) * (s.x - p.x));
  const seCruzam = (a, b, c, d) => lado(a, b, c) * lado(a, b, d) < 0 && lado(c, d, a) * lado(c, d, b) < 0;

  // Linhas como a tela desenha: anos iguais em sequência ficam juntos
  function emLinhas(ordem) {
    const linhas = [];
    ordem.forEach(e => {
      const ult = linhas[linhas.length - 1];
      if (ult && ano(ult[0]) === ano(e)) ult.push(e); else linhas.push([e]);
    });
    return linhas;
  }

  LT.medir = entradasEmOrdem => {
    const m = medirLinhas(emLinhas(entradasEmOrdem), conexoes(entradasEmOrdem));
    return { cruzamentos: m.cruzamentos, distancia: m.distancia };
  };

  LT.organizar = entradas => {
    const lista = (entradas || []).filter(e => e && e.id);
    const cons = conexoes(lista);
    const antes = regras(lista, cons);
    const anos = [...new Set(lista.map(ano))].sort((a, b) => a - b);
    let linhas = anos.map(y => consertar(lista.filter(e => ano(e) === y).sort(porData), antes));
    // desempate: quanto cada cartão andou em relação à ordem por data
    const inicial = new Map();
    linhas.forEach(l => l.forEach((e, i) => inicial.set(e.id, i)));
    const custoDe = ls => medirLinhas(ls, cons).custo + 0.001 * ls.reduce((s, l) => s + l.reduce((t, e, i) => t + Math.abs(i - inicial.get(e.id)), 0), 0);
    const vizinhos = new Map(lista.map(e => [e.id, []]));
    cons.forEach(c => { vizinhos.get(c.de).push(c.para); vizinhos.get(c.para).push(c.de); });

    let melhor = { linhas: linhas.map(l => l.slice()), custo: custoDe(linhas) };
    const copia = ls => ls.map(l => l.slice());

    // Varreduras de baricentro: de cima para baixo e de baixo para cima
    for (let it = 0; it < 8 && cons.length; it++) {
      const ordemLinhas = it % 2 ? [...linhas.keys()].reverse() : [...linhas.keys()];
      ordemLinhas.forEach(r => {
        const pos = new Map();
        linhas.forEach(l => l.forEach((e, i) => pos.set(e.id, i - (l.length - 1) / 2)));
        const bari = e => {
          const xs = vizinhos.get(e.id).map(id => pos.get(id)).filter(x => x !== undefined);
          return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : pos.get(e.id);
        };
        const proposta = linhas[r].map((e, i) => ({ e, b: bari(e), i })).sort((p, q) => p.b - q.b || p.i - q.i).map(p => p.e);
        linhas[r] = consertar(proposta, antes);
      });
      const custo = custoDe(linhas);
      if (custo < melhor.custo - 1e-9) melhor = { linhas: copia(linhas), custo };
    }

    // Busca local: tira um cartão e testa cada posição da linha dele
    const fim = Date.now() + LIMITE_MS;
    linhas = copia(melhor.linhas);
    let custo = melhor.custo;
    for (let volta = 0, mudou = true; mudou && volta < 40 && Date.now() < fim; volta++) {
      mudou = false;
      for (let r = 0; r < linhas.length; r++) {
        const n = linhas[r].length;
        for (let i = 0; i < n && Date.now() < fim; i++) {
          for (let j = 0; j < n; j++) {
            if (i === j) continue;
            const l = linhas[r].slice();
            l.splice(j, 0, l.splice(i, 1)[0]);
            if (!valida(l, antes)) continue;
            const teste = linhas.slice();
            teste[r] = l;
            const c = custoDe(teste);
            if (c < custo - 1e-9) { linhas = teste; custo = c; mudou = true; }
          }
        }
      }
    }
    return linhas.flat().map(e => e.id);
  };
})();
