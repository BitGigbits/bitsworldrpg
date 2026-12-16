// Baixa as fontes do app (subconjunto "latin", que cobre o português) para src/fonts/.
// Rodar só quando mudar a lista de fontes:  node tools/fetch-fonts.mjs
// O build.mjs embute os .woff2 no HTML (o app funciona offline com as fontes certas).
import fs from 'fs';
import path from 'path';

const CSS_URL = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Crimson+Pro:ital,wght@0,400;0,600;1,400&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap';
const OUT = path.resolve('src/fonts');
fs.mkdirSync(OUT, { recursive: true });

// Navegador moderno → o Google devolve woff2 com subconjuntos por comentário (/* latin */)
const css = await (await fetch(CSS_URL, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' } })).text();
const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g)].filter(m => m[1] === 'latin');
if (!blocks.length) throw new Error('Nenhum @font-face latin encontrado; o Google mudou o formato?');

const files = new Map();
const faces = [];
for (const [, , body] of blocks) {
  const fam = body.match(/font-family:\s*'([^']+)'/)[1];
  const style = body.match(/font-style:\s*(\w+)/)[1];
  const weight = body.match(/font-weight:\s*([\d ]+)/)[1].trim();
  const url = body.match(/url\(([^)]+)\)/)[1];
  const range = (body.match(/unicode-range:\s*([^;]+);/) || [])[1] || '';
  if (!files.has(url)) {
    const name = `${fam.replace(/\s+/g, '')}-${style}-${files.size}.woff2`;
    const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
    fs.writeFileSync(path.join(OUT, name), buf);
    files.set(url, { name, size: buf.length, fam, style, range, weights: [] });
  }
  files.get(url).weights.push(Number(weight.split(' ')[0]));
}
// Fontes variáveis: o mesmo arquivo serve vários pesos → uma regra por arquivo
// (faixa "min max"), senão o build embutiria o mesmo arquivo várias vezes.
files.forEach(f => {
  const lo = Math.min(...f.weights), hi = Math.max(...f.weights);
  faces.push(`@font-face{font-family:'${f.fam}';font-style:${f.style};font-weight:${lo === hi ? lo : `${lo} ${hi}`};font-display:swap;src:url(${f.name}) format('woff2');unicode-range:${f.range}}`);
});
fs.writeFileSync(path.join(OUT, 'fonts.css'), faces.join('\n') + '\n', 'utf8');
let total = 0;
files.forEach(f => { total += f.size; console.log(`${f.name}  ${(f.size / 1024).toFixed(1)} KB`); });
console.log(`${faces.length} @font-face, ${files.size} arquivos, ${(total / 1024).toFixed(1)} KB`);
