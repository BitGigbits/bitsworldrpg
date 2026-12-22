// =========================================================================
// BUILD do Bit's World v1.0 — junta tudo num HTML único, sem dependências (só Node).
//   node build.mjs   →  Bits_World_RPG_Atualizado.html  (uso local e .exe)
//                    →  index.html                      (GitHub Pages: mesmo arquivo)
//                    →  versao.json                     (GitHub Pages: etiqueta da versão, ver js/ui/atualizacao.js)
// Ordem do CSS: fontes → tokens → base → componentes → casca → telas.
// O reset (styles/reset.css) entra na camada @layer reset; o CSS v1.0, sem camada, vence sempre.
// =========================================================================
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import crypto from 'crypto';

const SRC_DIR = path.resolve('src');
const OUT_FILE = path.resolve('Bits_World_RPG_Atualizado.html');
const PAGES_FILE = path.resolve('index.html');
const VERSION_FILE = path.resolve('versao.json');

const indexHtml = fs.readFileSync(path.join(SRC_DIR, 'index.html'), 'utf8');
const resetCss = fs.readFileSync(path.join(SRC_DIR, 'styles/reset.css'), 'utf8');

// CSS novo (v1.0), na ordem da cascata
const lerPasta = dir => fs.readdirSync(path.join(SRC_DIR, dir)).filter(f => f.endsWith('.css')).sort().map(f => path.join(dir, f));
const NEW_CSS = ['styles/tokens.css', 'styles/base.css', ...lerPasta('styles/components'), 'styles/shell.css', ...lerPasta('styles/screens')];
const newCss = NEW_CSS.map(f => `/* === ${f.replace(/\\/g, '/')} === */\n` + fs.readFileSync(path.join(SRC_DIR, f), 'utf8')).join('\n');
const databaseJson = fs.readFileSync(path.join(SRC_DIR, 'data/database.json'), 'utf8');

const jsOrder = [
  'legacy/diag.js',     // primeiro: registra falhas desde o início
  // ---- v1.0: base nova (BW.*) ----
  'ui/bw.js',           // cria o objeto BW
  'ui/atualizacao.js',  // GitHub Pages: confere versao.json e leva à versão nova (sem Ctrl+F5)
  'core/ficha.js',      // regras puras da ficha (BW.core)
  'core/guardar.js',    // preferências pequenas no localStorage
  'core/texto.js',      // comparar sem acento: norm(), chave()
  'core/sorteio.js',    // dados: d(lados), r3d6()
  'core/skill-nivel.js', // Complexidade e Poder das habilidades criadas
  'core/moldes.js',     // moldes dos registros do livro (Geral, Raça, Classe)
  'core/linha-tempo.js', // auto-organizador da Linha do Tempo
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
  'screens/ficha-jogar.js', // modo Jogar da Ficha (antigo Modo Mesa, #mesa)
  'screens/jogar-ajustes.js', // Jogar: modificadores da rolagem, editar perfil e rolagem livre (antigo Simulador)
  'screens/livro.js',   // Livro, Compêndio e Grimório: verbetes e janela de leitura
  'screens/codex.js',   // Códex: busca única (Ctrl+K) e links para os verbetes
  'screens/editor.js',  // Editor do Mestre: mecânica, atributos, habilidades, sub-raças e efeitos
  'screens/wizard.js',  // Wizard de criação: os 6 passos
  'screens/gerador.js', // Gerador de personagem / NPC: opções
  'screens/linha-do-tempo.js', // Linha do Tempo: ordem manual e arrastar
  'screens/roll20.js',  // janela de exportação para o Roll20
  'screens/menu.js',    // Menu: Primeiros Passos, atalhos e campanhas
  'screens/treino.js',         // Centro de Treinamento
  'screens/levelup.js',        // janela de Level Up (regras em legacy/levelup.js)
  'screens/paineis.js',        // Validador, Diagnóstico, Acessibilidade, Atualização do Livro, Mecânicas
  'screens/loja.js',           // janela da Loja (regras em legacy/inventory.js)
  'screens/utilidades.js',     // botões Desfazer/Refazer e lembrete de backup
  'screens/janelas-ficha.js',  // Fichas salvas, troca de skills, enquadrar imagem
  'screens/backups.js',        // backup por partes: um registro do livro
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
  'legacy/sheetrules.js', // regras da ficha sem tela (raça, classe, vitais, descansos)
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

console.log(`CSS v1.0: ${NEW_CSS.length} arquivos.`);

const combinedCss = `${fontsCss}\n@layer reset {\n${resetCss}\n}\n${newCss}`;
const styleTag = `<style>\n${combinedCss}\n</style>`;
const scriptsTag = jsContents.map(j => `<script>\n// === ${j.file} ===\n${j.code}\n</script>`).join('\n\n');

// Funções de substituição: evitam que "$'" / "$&" dentro do código/dados sejam interpretados
// "<\/" impede que um texto contendo "</script>" feche a tag do banco embutido
const safeDatabaseJson = databaseJson.replace(/<\//g, '<\\/');
// Ícone BW: o mesmo SVG serve de favicon e de marca no trilho (lido do <link rel=icon>)
const iconSvg = fs.readFileSync(path.join(SRC_DIR, 'marca.svg'), 'utf8').trim();
const iconTag = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(iconSvg).replace(/'/g, '%27')}" />`;
// Ícones da interface no HTML fixo: <i data-ico="nome"></i> vira o SVG de js/ui/icons.js
const icones = (() => {
  const ctx = { BW: { ui: { cru: s => s } } };
  vm.runInNewContext(fs.readFileSync(path.join(SRC_DIR, 'js/ui/icons.js'), 'utf8'), ctx);
  return ctx.BW.ui.icone;
})();
const htmlComIcones = indexHtml.replace(/<i data-ico="([a-z]+)"><\/i>/g, (_, nome) => {
  if (!icones.nomes().includes(nome)) { console.error(`ERRO: ícone "${nome}" não existe em js/ui/icons.js`); process.exit(1); }
  return icones.svg(nome);
});
let finalHtml = htmlComIcones
  .replace('<!-- BUILD_ICON_PLACEHOLDER -->', () => iconTag)
  .replace('<!-- BUILD_STYLES_PLACEHOLDER -->', () => styleTag)
  .replace('<!-- BUILD_DATABASE_PLACEHOLDER -->', () => safeDatabaseJson)
  .replace('<!-- BUILD_SCRIPTS_PLACEHOLDER -->', () => scriptsTag);

// Etiqueta de versão: hash curto do HTML montado, gravado na página (antes do programa) e em versao.json.
// O Pages guarda a página por até 10 min; js/ui/atualizacao.js compara as duas e busca a nova.
const siteVer = crypto.createHash('sha256').update(finalHtml).digest('hex').slice(0, 12);
finalHtml = finalHtml.replace('<!-- BUILD_VERSION_PLACEHOLDER -->', () => `<script>const SITE_VER = "${siteVer}";</script>`);
if (!finalHtml.includes(`const SITE_VER = "${siteVer}"`)) { console.error('ERRO: src/index.html sem <!-- BUILD_VERSION_PLACEHOLDER -->.'); process.exit(1); }

fs.writeFileSync(OUT_FILE, finalHtml, 'utf8');
fs.writeFileSync(PAGES_FILE, finalHtml, 'utf8');
fs.writeFileSync(VERSION_FILE, JSON.stringify({ v: siteVer, t: new Date().toISOString() }) + '\n', 'utf8');
console.log(`Pronto: ${path.basename(OUT_FILE)} e ${path.basename(PAGES_FILE)} (${(finalHtml.length / 1024).toFixed(0)} KB), versão ${siteVer}.`);
// Conferência do livro (tools/book-check.mjs): só avisa, não impede o build
try {
  const { checkBook } = await import('./tools/book-check.mjs');
  const warns = checkBook(JSON.parse(databaseJson));
  if (warns.length) { console.log(`⚠ Livro: ${warns.length} aviso(s):`); warns.forEach(w => console.log('  ⚠ ' + w)); }
  else console.log('Livro: nomes de competências conferem.');
} catch (e) { console.log('⚠ Não consegui conferir o livro: ' + e.message); }
