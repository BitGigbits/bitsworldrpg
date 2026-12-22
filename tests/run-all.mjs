// Roda tudo: compila (node build.mjs), confere o livro e executa cada tests/*.test.mjs.
//   node tests/run-all.mjs            → tudo
//   node tests/run-all.mjs morte      → só os testes cujo arquivo contém "morte"
//   BW_FUZZ_N=200 BW_GEN_N=30 node tests/run-all.mjs   → gerador com menos personagens (mais rápido)
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { ROOT } from './lib/app.mjs';

const filter = (process.argv[2] || '').toLowerCase();
const run = (label, file) => {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [file], { cwd: ROOT, stdio: 'inherit', env: process.env });
  return { label, ok: r.status === 0, s: ((Date.now() - t0) / 1000).toFixed(1) };
};

const results = [];
const build = run('build', path.join(ROOT, 'build.mjs'));
results.push(build);
if (!build.ok) { console.log('\n✘ O build falhou: testes não rodados.'); process.exit(1); }
console.log('');
if (!filter || 'book-check livro'.includes(filter)) results.push(run('book-check', path.join(ROOT, 'tools', 'book-check.mjs')));
fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.test.mjs') && f.toLowerCase().includes(filter)).sort().forEach(f => {
  console.log('');
  results.push(run(f.replace('.test.mjs', ''), path.join(ROOT, 'tests', f)));
});

console.log('\n================ RESUMO ================');
results.forEach(r => console.log(`${r.ok ? '✔' : '✘'} ${r.label.padEnd(16)} ${r.s}s`));
const bad = results.filter(r => !r.ok).length;
console.log(bad ? `\n✘ ${bad} com falha.` : '\n✔ Tudo certo.');
process.exit(bad ? 1 : 0);
