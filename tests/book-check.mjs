// Conferência do livro: nomes de competências citados por raças, sub-raças, classes e subclasses
// precisam existir na lista de competências (seção Competências do livro).
// Usa o próprio código do app (catalog.js, charbuild.js, storage.js) para ler o livro do mesmo jeito.
//   node tests/book-check.mjs        → lista os avisos (sai com código 1 se houver algum)
//   import { checkBook } ...         → usado pelo build.mjs, que só mostra os avisos
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function checkBook(bookData) {
  const src = (f) => fs.readFileSync(path.join(ROOT, 'src/js/legacy', f), 'utf8');
  const ctx = {
    console,
    __book: bookData || JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/database.json'), 'utf8')),
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    BW: { core: {}, ui: {} },
    window: { addEventListener() {}, removeEventListener() {} }
  };
  vm.createContext(ctx);
  // Junta os arquivos num script só para que as declarações de topo (const/let) se enxerguem
  // utilitários do BW.core que essas regras usam (texto: comparar sem acento)
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/js/core/texto.js'), 'utf8'), ctx, { filename: 'core/texto.js' });
  vm.runInContext(['storage.js', 'catalog.js', 'charbuild.js'].map(src).join('\n;\n') + '\n;appData = globalThis.__book;\nglobalThis.__bw = { getGrimoireCatalog, getRaceCompetencyRules, getCreationClassRules };', ctx, { filename: 'book-check' });
  const { getGrimoireCatalog, getRaceCompetencyRules, getCreationClassRules } = ctx.__bw;
  const catalog = getGrimoireCatalog();
  const warnings = [];
  // "+1 em Esquiva (ESQ)", "+2 VIT", "HP por nível": bônus de atributo/status, não competência
  const isStatBonus = (n) => /\b(FOR|VIT|AGI|DES|INT|MEN|CON|SOR|ESQ|DEF|HP|MP|PA)\b/.test(n) || /atribut|pontos? soc|apar[êe]ncia/i.test(n);
  if (!catalog.races.length || !catalog.classes.length) throw new Error('book-check: o livro não foi lido (nenhuma raça/classe encontrada).');

  catalog.races.forEach(race => {
    const subs = [null, ...(race.subraces || [])];
    subs.forEach(sub => {
      const r = getRaceCompetencyRules({ effectiveRace: race, raceObj: race, subraceObj: sub, undead: false }, catalog);
      const where = sub ? `Raça ${race.title} › ${sub.name}` : `Raça ${race.title}`;
      // a linha da raça aparece de novo em cada sub-raça: só avisa uma vez
      r.unknown.filter(n => !isStatBonus(n)).forEach(n => {
        const msg = `${sub ? `Raça ${race.title}` : where}: competência "${n}" não existe na lista de competências.`;
        if (!warnings.includes(msg)) warnings.push(msg);
      });
    });
  });

  [...catalog.classes.map(c => ['Classe', c]), ...catalog.subclasses.map(c => ['Subclasse', c])].forEach(([kind, cls]) => {
    const rules = getCreationClassRules(cls, catalog, {});
    rules.compOptions.forEach(o => {
      if (o.unknown) warnings.push(`${kind} ${cls.title}: competência "${o.name}" não existe na lista de competências.`);
      else if (o.fuzzyFrom) warnings.push(`${kind} ${cls.title}: "${o.fuzzyFrom}" foi lido como "${o.name}" (erro de digitação?).`);
    });
  });
  return warnings;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const w = checkBook();
  if (!w.length) console.log('Livro: todos os nomes de competências conferem.');
  else { console.log(`Livro: ${w.length} aviso(s):`); w.forEach(x => console.log('  ⚠ ' + x)); }
  process.exit(w.length ? 1 : 0);
}
