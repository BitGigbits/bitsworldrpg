// =========================================================================
// BUILD do Bit's World v1.0 — junta tudo num HTML único, sem dependências (só Node).
//   node build.mjs   →  Bits_World_RPG_Atualizado.html  (uso local e .exe)
//                    →  index.html                      (GitHub Pages: mesmo arquivo)
// Ordem do CSS: fontes → tokens → base → componentes → casca → telas.
// Camadas: reset (styles/reset.css) < legacy (styles/legacy/mp.css, só o Multiplayer
// antigo, sai na F7) < CSS v1.0 sem camada, que vence sem !important.
// =========================================================================
import fs from 'fs';
import path from 'path';
import vm from 'vm';

const SRC_DIR = path.resolve('src');
const OUT_FILE = path.resolve('Bits_World_RPG_Atualizado.html');
const PAGES_FILE = path.resolve('index.html');

const indexHtml = fs.readFileSync(path.join(SRC_DIR, 'index.html'), 'utf8');
const resetCss = fs.readFileSync(path.join(SRC_DIR, 'styles/reset.css'), 'utf8');
// CSS antigo que só o Multiplayer usa (sai na F7)
const mpCss = fs.readFileSync(path.join(SRC_DIR, 'styles/legacy/mp.css'), 'utf8');

// CSS novo (v1.0), na ordem da cascata
const lerPasta = dir => fs.readdirSync(path.join(SRC_DIR, dir)).filter(f => f.endsWith('.css')).sort().map(f => path.join(dir, f));
const NEW_CSS = ['styles/tokens.css', 'styles/base.css', ...lerPasta('styles/components'), 'styles/shell.css', ...lerPasta('styles/screens')];
const newCss = NEW_CSS.map(f => `/* === ${f.replace(/\\/g, '/')} === */\n` + fs.readFileSync(path.join(SRC_DIR, f), 'utf8')).join('\n');
const databaseJson = fs.readFileSync(path.join(SRC_DIR, 'data/database.json'), 'utf8');

const jsOrder = [
  'legacy/diag.js',     // primeiro: registra falhas desde o início
  // ---- v1.0: base nova (BW.*) ----
  'ui/bw.js',           // cria o objeto BW
  'core/ficha.js',      // regras puras da ficha (BW.core)
  'core/moldes.js',     // moldes dos registros do livro (Geral, Raça, Classe)
  'ui/html.js',         // html`` com escape
  'ui/actions.js',      // cliques por data-acao
  'ui/icons.js',        // ícones da interface
  'ui/components.js',   // componentes (dados → HTML)
  'ui/seletor.js',      // seletor com busca (lista pesquisável)
  'ui/dados.js',        // dados com formato próprio (d2…d100) e animação
  'ui/rolagem.js',      // painel de resultado de rolagem sobre a tela (Ficha)
  'ui/efeitos.js',      // Efeitos & Condições: selos, bloco e janela (Ficha, Simulador, Mesa)
  'ui/janela.js',       // janelas criadas em tempo de execução (.modal)
  'shell/shell.js',     // trilho, gaveta, atalhos e rotas
  'screens/estilo.js',  // guia de estilo (#estilo)
  'screens/ficha.js',   // ficha de personagem (#ficha)
  'screens/ficha-blocos.js', // abas de listas da ficha (perícias, habilidades, slots)
  'screens/ficha-equipo.js', // inventário, ataques básicos, progressão e galeria
  'screens/ficha-impressa.js', // ficha A4 para imprimir / PDF
  'screens/mesa.js',    // Modo Mesa (#mesa)
  'screens/livro.js',   // Livro, Compêndio e Grimório: verbetes e janela de leitura
  'screens/editor.js',  // Editor do Mestre: mecânica, atributos, habilidades, sub-raças e efeitos
  'screens/wizard.js',  // Wizard de criação: os 6 passos
  'screens/gerador.js', // Gerador de personagem / NPC: opções
  'screens/linha-do-tempo.js', // Linha do Tempo: ordem manual e arrastar
  'screens/simulador.js', // Simulador de rolagens, dano e custos
  'screens/roll20.js',  // janela de exportação para o Roll20
  'screens/menu.js',    // Menu: busca, avisos, atalhos e backup
  'screens/treino.js',         // Centro de Treinamento
  'screens/levelup.js',        // janela de Level Up (regras em legacy/levelup.js)
  'screens/paineis.js',        // Validador, Diagnóstico, Acessibilidade, Atualização do Livro, Mecânicas
  'screens/loja.js',           // janela da Loja (regras em legacy/inventory.js)
  'screens/utilidades.js',     // botões Desfazer/Refazer e lembrete de backup
  'screens/janelas-ficha.js',  // Fichas salvas, troca de skills, enquadrar imagem
  // ---- código antigo, migrado tela a tela nas fases F2–F6 ----
  'legacy/a11y.js',     // acessibilidade: observa a página desde o início
  'legacy/storage.js',
  'legacy/ui.js',
  'legacy/effects.js',
  'legacy/deathdoor.js',    // Porta da Morte automática (regra 11.5)
  'legacy/catalog.js',
  'legacy/mechanics.js',   // mecânica editável no livro (efeitos, verificador)
  'legacy/bookupdate.js',  // atualização do livro salvo a partir do padrão
  'legacy/grimoire.js',
  'legacy/sheet.js',
  'legacy/inventory.js',
  'legacy/validator.js',
  'legacy/levelup.js',
  'legacy/charbuild.js',
  'legacy/wizard.js',
  'legacy/generator.js',
  'legacy/simulator.js',
  'legacy/simskills.js',
  'legacy/training.js',
  'legacy/timeline.js',
  'legacy/menu.js',
  'legacy/qol.js',
  'legacy/roll20.js',
  'legacy/roll20bio.js',
  'legacy/mp.js',
  'legacy/app.js'
];

const jsContents = jsOrder.map(file => ({
  file,
  code: fs.readFileSync(path.join(SRC_DIR, 'js', file), 'utf8')
}));

// Segurança: um "</script" literal dentro do JS fecha a tag no HTML final e quebra o app inteiro
for (const j of jsContents) {
  const bad = j.code.search(/<\/script/i);
  if (bad !== -1) {
    const line = j.code.slice(0, bad).split('\n').length;
    console.error(`ERRO: ${j.file}:${line} contém "</script" literal. Use "<\\/script" ou reescreva o texto.`);
    process.exit(1);
  }
}

// Segurança 2: cada arquivo vira um <script> separado no MESMO escopo global.
//  • "function X" repetida: a última substitui a anterior em silêncio (bug escondido)
//  • "const/let/class X" repetida: erro de sintaxe que derruba o <script> inteiro
// Por isso o build para se algum nome de nível superior aparecer duas vezes, ou se algum arquivo não compilar.
{
  const declRe = /^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)|^(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/;
  const seen = new Map();
  const dups = [];
  for (const j of jsContents) {
    j.code.split('\n').forEach((line, i) => {
      const m = line.match(declRe);
      if (!m) return;
      const name = m[1] || m[2];
      const where = `${j.file}:${i + 1}`;
      if (seen.has(name)) dups.push(`  "${name}" em ${where} (já declarado em ${seen.get(name)})`);
      else seen.set(name, where);
    });
    try { new vm.Script(j.code, { filename: j.file }); } catch (e) {
      console.error(`ERRO de sintaxe em ${j.file}: ${e.message}\n${(e.stack || '').split('\n').slice(0, 3).join('\n')}`);
      process.exit(1);
    }
  }
  if (dups.length) {
    console.error(`ERRO: nomes globais repetidos (renomeie um deles):\n${dups.join('\n')}`);
    process.exit(1);
  }
  console.log(`Nomes globais conferidos: ${seen.size}, nenhum repetido.`);
}

// Collect all CSS class tokens used in HTML & JS templates
const combinedSource = indexHtml + '\n' + jsContents.map(j => j.code).join('\n');
const classAttrRegex = /class\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/g;
const usedClasses = new Set();

let m;
while ((m = classAttrRegex.exec(combinedSource)) !== null) {
  const raw = m[1] || m[2] || m[3] || '';
  // Strip JS template expressions ${...} before splitting tokens, and also scan string literals inside ${...}
  const cleaned = raw.replace(/\$\{[^}]*\}/g, ' ');
  cleaned.split(/\s+/).forEach(tok => {
    const t = tok.trim();
    if (t && /^[a-zA-Z0-9_!:\-\[\]\/\.]+$/.test(t)) usedClasses.add(t);
  });
}

// Also pick up class strings inside ternary JS expressions like ? '...' : '...'
const quoteClassRegex = /['"]([a-z0-9\-:\[\]\/\.\s]+)['"]/g;
const jsTextOnly = jsContents.map(j => j.code).join('\n');
while ((m = quoteClassRegex.exec(jsTextOnly)) !== null) {
  const str = m[1];
  if (/(?:bg-|text-|border-|grid-|flex|col-span|p-|px-|py-|m-|w-|h-|from-|via-|to-|hover:|sm:|md:|lg:|xl:)/.test(str)) {
    str.split(/\s+/).forEach(tok => {
      const t = tok.trim();
      if (t && /^[a-zA-Z0-9_!:\-\[\]\/\.]+$/.test(t) && !t.includes('://')) {
        usedClasses.add(t);
      }
    });
  }
}

// Escape CSS selector
function cssEsc(cls) {
  return cls.replace(/([:\[\]\/\.!])/g, '\\$1');
}

// Tailwind color palette (RGB tuples used in the app)
const COLORS = {
  white: '255 255 255',
  black: '0 0 0',
  transparent: 'transparent',
  slate: { 100:'241 245 249', 200:'226 232 240', 300:'203 213 225', 400:'148 163 184', 500:'100 116 139', 600:'71 85 105', 700:'51 65 85', 800:'30 41 59', 900:'15 23 42', 950:'2 6 23' },
  amber: { 100:'254 243 199', 200:'253 230 138', 300:'252 211 77', 400:'251 191 36', 500:'245 158 11', 600:'217 119 6', 700:'180 83 9', 800:'146 64 14', 900:'120 53 15', 950:'69 26 3' },
  emerald: { 200:'167 243 208', 300:'110 231 183', 400:'52 211 153', 500:'16 185 129', 600:'5 150 105', 700:'4 120 87', 800:'6 95 70', 900:'6 78 59', 950:'2 44 34' },
  teal: { 500:'20 184 166', 600:'13 148 136', 700:'15 118 110', 900:'19 78 74' },
  cyan: { 100:'207 250 254', 200:'165 243 252', 300:'103 232 249', 400:'34 211 238', 500:'6 182 212', 600:'8 145 178', 700:'14 116 144', 800:'21 94 117', 900:'22 78 99', 950:'8 51 68' },
  blue: { 300:'147 197 253', 400:'96 165 250', 500:'59 130 246', 950:'23 37 84' },
  indigo: { 200:'199 210 254', 500:'99 102 241', 600:'79 70 229', 700:'67 56 202', 800:'55 48 163', 900:'49 46 129', 950:'30 27 75' },
  purple: { 200:'233 213 255', 300:'216 180 254', 400:'192 132 252', 500:'168 85 247', 600:'147 51 234', 700:'126 34 206', 800:'107 33 168', 900:'88 28 135', 950:'59 7 100' },
  pink: { 300:'249 168 212' },
  sky: { 200:'186 230 253', 300:'125 211 252', 400:'56 189 248', 500:'14 165 233', 600:'2 132 199', 700:'3 105 161', 800:'7 89 133', 900:'12 74 110', 950:'8 47 73' },
  rose: { 200:'254 205 211', 300:'253 164 175', 400:'251 113 133', 500:'244 63 94', 600:'225 29 72', 700:'190 18 60', 800:'159 18 57', 900:'136 19 55', 950:'76 5 25' },
  red: { 200:'254 202 202', 300:'252 165 165', 400:'248 113 113', 500:'239 68 68', 600:'220 38 38', 700:'185 28 28', 900:'127 29 29', 950:'69 10 10' },
  grimoire: { 950:'6 10 20', 900:'11 19 36', 850:'15 26 48', 800:'20 34 61', 700:'29 49 87', border:'44 71 122', gold:'212 175 55', goldLight:'243 212 116', goldDark:'140 109 31' }
};

function resolveColor(token) {
  const [cPart, opPart] = token.split('/');
  const op = opPart ? Number(opPart) / 100 : null;
  if (cPart === 'white' || cPart === 'black' || cPart === 'transparent') {
    if (cPart === 'transparent') return 'transparent';
    const rgb = COLORS[cPart];
    return op !== null ? `rgb(${rgb} / ${op})` : `rgb(${rgb})`;
  }
  const [name, shade] = cPart.split('-');
  const rgb = COLORS[name]?.[shade];
  if (!rgb) return null;
  return op !== null ? `rgb(${rgb} / ${op})` : `rgb(${rgb})`;
}

const SPACING = {
  '0': '0px', '0.5': '0.125rem', '1': '0.25rem', '1.5': '0.375rem', '2': '0.5rem',
  '2.5': '0.625rem', '3': '0.75rem', '3.5': '0.875rem', '4': '1rem', '5': '1.25rem',
  '6': '1.5rem', '7': '1.75rem', '8': '2rem', '10': '2.5rem', '11': '2.75rem',
  '12': '3rem', '14': '3.5rem', '16': '4rem', '20': '5rem', '24': '6rem',
  '28': '7rem', '32': '8rem', '36': '9rem', '40': '10rem', '44': '11rem', '48': '12rem',
  '56': '14rem', '64': '16rem', '72': '18rem'
};

function generateUtilityRule(baseCls) {
  let m;
  if (baseCls === 'inline-block') return 'display:inline-block';
  if (baseCls === 'inline-flex') return 'display:inline-flex';
  if (baseCls === 'table') return 'display:table';
  if (baseCls === 'underline') return 'text-decoration-line:underline';
  if (baseCls === 'italic') return 'font-style:italic';
  if (baseCls === 'rounded-xl') return 'border-radius:0.75rem';
  if (baseCls === 'shadow-2xl') return 'box-shadow:0 25px 50px -12px rgb(0 0 0 / 0.25)';
  if (baseCls === 'border-b-2') return 'border-bottom-width:2px';
  if (baseCls === 'border-r') return 'border-right-width:1px';
  if (baseCls === 'last:border-r-0') return null; // handled as variant
  if (baseCls === 'border-r-0') return 'border-right-width:0px';
  if (baseCls === 'max-h-72') return 'max-height:18rem';
  if (baseCls === 'max-h-[88vh]') return 'max-height:88vh';
  if (baseCls === 'max-w-2xl') return 'max-width:42rem';
  if (baseCls === 'max-w-3xl') return 'max-width:48rem';
  if (baseCls === 'min-w-[120px]') return 'min-width:120px';
  if (baseCls === 'col-span-full') return 'grid-column:1 / -1';
  if (baseCls === 'text-2xl') return 'font-size:1.5rem;line-height:2rem';
  if (baseCls === 'text-4xl') return 'font-size:2.25rem;line-height:2.5rem';
  if (baseCls === 'text-right') return 'text-align:right';
  if (baseCls === 'items-end') return 'align-items:flex-end';
  if (baseCls === 'transition') return 'transition-property:color,background-color,border-color,opacity,box-shadow,transform;transition-duration:150ms';

  if (baseCls === 'max-h-56') return 'max-height:14rem';
  if (baseCls === 'max-h-[540px]') return 'max-height:540px';
  if (baseCls === 'max-h-[92vh]') return 'max-height:92vh';
  if (baseCls === 'max-h-[94vh]') return 'max-height:94vh';
  if ((m = baseCls.match(/^opacity-(\d+)$/))) return `opacity:${Number(m[1]) / 100}`;
  if ((m = baseCls.match(/^text-\[(\d+)px\]$/))) return `font-size:${m[1]}px`;
  if ((m = baseCls.match(/^pr-(.+)$/))) return SPACING[m[1]] ? `padding-right:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^col-span-(\d+)$/))) return `grid-column:span ${m[1]} / span ${m[1]}`;
  if ((m = baseCls.match(/^grid-cols-(\d+)$/))) return `grid-template-columns:repeat(${m[1]}, minmax(0, 1fr))`;
  if ((m = baseCls.match(/^w-(.+)$/))) {
    if (SPACING[m[1]]) return `width:${SPACING[m[1]]}`;
    if (m[1] === 'auto') return 'width:auto';
  }
  if ((m = baseCls.match(/^h-(.+)$/))) {
    if (SPACING[m[1]]) return `height:${SPACING[m[1]]}`;
  }
  if ((m = baseCls.match(/^p-(.+)$/))) return SPACING[m[1]] ? `padding:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^px-(.+)$/))) return SPACING[m[1]] ? `padding-left:${SPACING[m[1]]};padding-right:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^py-(.+)$/))) return SPACING[m[1]] ? `padding-top:${SPACING[m[1]]};padding-bottom:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^pt-(.+)$/))) return SPACING[m[1]] ? `padding-top:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^pb-(.+)$/))) return SPACING[m[1]] ? `padding-bottom:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^mt-(.+)$/))) return SPACING[m[1]] ? `margin-top:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^mb-(.+)$/))) return SPACING[m[1]] ? `margin-bottom:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^my-(.+)$/))) return SPACING[m[1]] ? `margin-top:${SPACING[m[1]]};margin-bottom:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^mx-(.+)$/))) return SPACING[m[1]] ? `margin-left:${SPACING[m[1]]};margin-right:${SPACING[m[1]]}` : (m[1] === 'auto' ? 'margin-left:auto;margin-right:auto' : null);
  if ((m = baseCls.match(/^cursor-(pointer|help|default|not-allowed|move|grab|text|wait)$/))) return `cursor:${m[1]}`;
  if ((m = baseCls.match(/^ml-(.+)$/))) return SPACING[m[1]] ? `margin-left:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^mr-(.+)$/))) return SPACING[m[1]] ? `margin-right:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^gap-(.+)$/))) return SPACING[m[1]] ? `gap:${SPACING[m[1]]}` : null;
  if ((m = baseCls.match(/^bg-(.+)$/))) {
    const col = resolveColor(m[1]);
    return col ? `background-color:${col}` : null;
  }
  if ((m = baseCls.match(/^text-(.+)$/))) {
    const col = resolveColor(m[1]);
    return col ? `color:${col}` : null;
  }
  if ((m = baseCls.match(/^border-(.+)$/))) {
    const col = resolveColor(m[1]);
    return col ? `border-color:${col}` : null;
  }
  if ((m = baseCls.match(/^from-(.+)$/))) {
    const col = resolveColor(m[1]);
    if (!col) return null;
    return `--tw-gradient-from:${col};--tw-gradient-to:rgb(0 0 0 / 0);--tw-gradient-stops:var(--tw-gradient-from), var(--tw-gradient-to)`;
  }
  if ((m = baseCls.match(/^via-(.+)$/))) {
    const col = resolveColor(m[1]);
    if (!col) return null;
    return `--tw-gradient-stops:var(--tw-gradient-from), ${col}, var(--tw-gradient-to)`;
  }
  if ((m = baseCls.match(/^to-(.+)$/))) {
    const col = resolveColor(m[1]);
    return col ? `--tw-gradient-to:${col}` : null;
  }
  return null;
}

const existingCss = mpCss;
const missingRules = [];
const unresolved = [];

for (const cls of [...usedClasses].sort()) {
  // Seletores de atributo vindos de querySelector('[data-...]') não são classes
  if (cls.startsWith('[')) continue;
  const escaped = cssEsc(cls);
  // Check if selector already exists in tailwind-base.css or app.css
  let selRegex;
  try { selRegex = new RegExp(`\\.${escaped.replace(/\\/g, '\\\\')}(?=[\\s,{:])`); } catch (e) { unresolved.push(cls); continue; }
  if (selRegex.test(existingCss)) continue;

  // Parse variants: sm:, md:, lg:, xl:, hover:, focus:, last:
  let base = cls;
  let media = null;
  let pseudo = '';

  const parts = cls.split(':');
  if (parts.length === 2) {
    const [v, b] = parts;
    base = b;
    if (v === 'sm') media = '@media (min-width: 640px)';
    else if (v === 'md') media = '@media (min-width: 768px)';
    else if (v === 'lg') media = '@media (min-width: 1024px)';
    else if (v === 'xl') media = '@media (min-width: 1280px)';
    else if (v === 'hover') pseudo = ':hover';
    else if (v === 'focus') pseudo = ':focus';
    else if (v === 'last') pseudo = ':last-child';
  }

  const decl = generateUtilityRule(base);
  if (decl) {
    const rule = `.${escaped}${pseudo}{${decl}}`;
    missingRules.push(media ? `${media}{${rule}}` : rule);
  } else {
    unresolved.push(cls);
  }
}

console.log(`Scanned ${usedClasses.size} utility class tokens.`);
console.log(`Generated ${missingRules.length} extra utility rules.`);
if (unresolved.length > 0) {
  // Só avisa o que parece estilo do Tailwind sem regra: o resto são ids e classes próprias usadas pelo JS
  const UTILITY_LIKE = /^(?:(?:sm|md|lg|xl|hover|focus|last):)?-?(?:[mp][xytrbl]?|w|h|min-[wh]|max-[wh]|gap|space-[xy]|text|bg|border|rounded|shadow|font|leading|tracking|opacity|cursor|z|top|left|right|bottom|inset|grid-cols|col-span|from|via|to|ring|outline|overflow|justify|items|self|order|flex|basis|grow|shrink)-[\w.\/\[\]-]+$/;
  const styleLike = unresolved.filter(c => UTILITY_LIKE.test(c));
  if (styleLike.length) console.log(`⚠ ${styleLike.length} classe(s) de estilo sem regra (não terão efeito na tela): ${styleLike.join(', ')}`);
}

// Fontes embutidas (src/fonts, baixadas do Google Fonts por tools/fetch-fonts.mjs): o app funciona
// offline, no .exe e no GitHub Pages. Chakra Petch e Libre Baskerville — SIL Open Font License 1.1.
const FONTS_DIR = path.join(SRC_DIR, 'fonts');
let fontsCss = '';
if (fs.existsSync(path.join(FONTS_DIR, 'fonts.css'))) {
  fontsCss = fs.readFileSync(path.join(FONTS_DIR, 'fonts.css'), 'utf8').replace(/url\(([^)]+\.woff2)\)/g, (m, file) => {
    const p = path.join(FONTS_DIR, file);
    if (!fs.existsSync(p)) { console.error(`ERRO: fonte ${file} não encontrada em src/fonts (rode node tools/fetch-fonts.mjs)`); process.exit(1); }
    return `url(data:font/woff2;base64,${fs.readFileSync(p).toString('base64')})`;
  });
  fontsCss = `/* Fontes: Chakra Petch e Libre Baskerville — SIL Open Font License 1.1 (scripts.sil.org/OFL) */\n${fontsCss}`;
  console.log(`Fontes embutidas: ${(fontsCss.length / 1024).toFixed(0)} KB.`);
}

// ---- Ponte do visual antigo (sai com o Multiplayer antigo, na F7) ----
// O Multiplayer antigo passa a usar as fontes e o roxo/amarelo da v1.0 trocando, só no CSS
// antigo, as famílias de fonte e os azuis-marinho da paleta "grimoire".
const LEGACY_FONTS = [
  [/'Cinzel',\s*serif|Cinzel,\s*serif/g, "'Chakra Petch', sans-serif"],
  [/'Crimson (?:Pro|Text)',\s*Georgia,\s*serif|Crimson Pro,\s*Georgia,\s*serif/g, "'Libre Baskerville', Georgia, serif"],
  [/'JetBrains Mono',\s*monospace|JetBrains Mono,\s*monospace|ui-monospace,\s*(?:SFMono-Regular,\s*Menlo,\s*|Consolas,\s*)?monospace/g, "'Chakra Petch', monospace"],
  [/(font-family:\s*)Inter,\s*sans-serif/g, "$1'Chakra Petch', sans-serif"],
  [/"Helvetica Neue", Helvetica, Arial, sans-serif/g, "'Chakra Petch', sans-serif"]
];
const LEGACY_COLORS = {
  // paleta grimoire (azul-marinho → roxo)
  '6 10 20': '20 10 38', '11 19 36': '31 17 64', '15 26 48': '38 21 80', '20 34 61': '44 24 88', '29 49 87': '59 34 114',
  '44 71 122': '110 82 176', '212 175 55': '245 184 0', '243 212 116': '255 230 128', '140 109 31': '168 122 0',
  // cinzas-azulados de fundo (slate escuro → roxo escuro)
  '2 6 23': '14 6 32', '15 23 42': '26 14 52', '30 41 59': '42 22 80', '51 65 85': '61 39 102',
  '#0b1324': '#1f1140', '#142340': '#2c1858', '#2b4575': '#4d2f8f', '#3c5f9e': '#6e52b0', '#111827': '#170c30',
  '#1e293b': '#2a1650', '#334155': '#3d2766', '#0f172a': '#1a0e34', '#060a14': '#140a26', '#d4af37': '#f5b800'
};
const toLegacy = css => {
  let out = css;
  LEGACY_FONTS.forEach(([re, to]) => { out = out.replace(re, to); });
  Object.entries(LEGACY_COLORS).forEach(([de, para]) => { out = out.split(de).join(para); });
  return out;
};
const legacyCss = toLegacy(`${missingRules.join('\n')}\n${mpCss}`);

// ---- Conferência: classe nova com o mesmo nome de uma antiga mistura visuais ----
{
  const nomes = css => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map(m => m[1]));
  const novos = nomes(newCss), antigos = nomes(legacyCss);
  const PERMITIDAS = new Set(['hidden', 'dark', 'sr-only', 'no-print']); // utilitários globais com o mesmo efeito nos dois
  const choque = [...novos].filter(n => antigos.has(n) && !PERMITIDAS.has(n));
  if (choque.length) { console.error(`ERRO: classes novas com nome de classe antiga: ${choque.join(', ')}`); process.exit(1); }
  console.log(`CSS v1.0: ${NEW_CSS.length} arquivos, ${novos.size} classes, nenhuma colide com o CSS antigo.`);
}

const combinedCss = `${fontsCss}\n@layer reset, legacy;\n@layer reset {\n${resetCss}\n}\n@layer legacy {\n${legacyCss}\n}\n${newCss}`;
const styleTag = `<style>\n${combinedCss}\n</style>`;
const scriptsTag = jsContents.map(j => `<script>\n// === ${j.file} ===\n${j.code}\n</script>`).join('\n\n');

// Funções de substituição: evitam que "$'" / "$&" dentro do código/dados sejam interpretados
// "<\/" impede que um texto contendo "</script>" feche a tag do banco embutido
const safeDatabaseJson = databaseJson.replace(/<\//g, '<\\/');
// Ícone BW: o mesmo SVG serve de favicon e de marca no trilho (lido do <link rel=icon>)
const iconSvg = fs.readFileSync(path.join(SRC_DIR, 'marca.svg'), 'utf8').trim();
const iconTag = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(iconSvg).replace(/'/g, '%27')}" />`;
let finalHtml = indexHtml
  .replace('<!-- BUILD_ICON_PLACEHOLDER -->', () => iconTag)
  .replace('<!-- BUILD_STYLES_PLACEHOLDER -->', () => styleTag)
  .replace('<!-- BUILD_DATABASE_PLACEHOLDER -->', () => safeDatabaseJson)
  .replace('<!-- BUILD_SCRIPTS_PLACEHOLDER -->', () => scriptsTag);

fs.writeFileSync(OUT_FILE, finalHtml, 'utf8');
fs.writeFileSync(PAGES_FILE, finalHtml, 'utf8');
console.log(`Pronto: ${path.basename(OUT_FILE)} e ${path.basename(PAGES_FILE)} (${(finalHtml.length / 1024).toFixed(0)} KB).`);
// Conferência do livro (tests/book-check.mjs): só avisa, não impede o build
try {
  const { checkBook } = await import('./tests/book-check.mjs');
  const warns = checkBook(JSON.parse(databaseJson));
  if (warns.length) { console.log(`⚠ Livro: ${warns.length} aviso(s):`); warns.forEach(w => console.log('  ⚠ ' + w)); }
  else console.log('Livro: nomes de competências conferem.');
} catch (e) { console.log('⚠ Não consegui conferir o livro: ' + e.message); }
