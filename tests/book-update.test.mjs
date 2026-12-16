// Atualização do Livro: um livro salvo numa revisão anterior recebe as mudanças do livro padrão,
// e um livro igual ao padrão não mostra nada para atualizar.
import { openApp } from './lib/app.mjs';

const app = await openApp('Atualização do Livro');
const r = await app.ev(`(() => {
  const def = getEmbeddedBookData();
  const r = { rev: def.bookRevision };
  const same = JSON.parse(JSON.stringify(def)); same.bookBase = computeBookBase(same);
  r.igual = diffBookWithDefault(same, def).map(d => d.type + ':' + d.key);
  // livro salvo antes de 2 mudanças: Arcane Warrior e Porta da Morte
  const old = JSON.parse(JSON.stringify(def));
  const items = old.sections.flatMap(s => s.items);
  const aw = items.find(i => i.title === 'Arcane Warrior');
  aw.stats = aw.stats.replace('+1 Aeróbico', '+1 Corrida');
  const hp = items.find(i => i.id === 'combate-hp-mp-morte');
  hp.stats = hp.stats.replace(/\\n• Dano ao Cair:[^\\n]*/, '');
  old.bookRevision = def.bookRevision - 1; old.bookBase = computeBookBase(old);
  r.antigo = diffBookWithDefault(old, def).map(d => d.type + ':' + d.key).sort();
  // o autor mudou o mesmo item no livro dele: vira conflito, não é sobrescrito sozinho
  const mine = JSON.parse(JSON.stringify(old)); mine.bookBase = computeBookBase(old);
  mine.sections.flatMap(s => s.items).find(i => i.id === 'combate-hp-mp-morte').stats += '\\n• Regra da casa.';
  r.conflito = diffBookWithDefault(mine, def).filter(d => /combate-hp-mp-morte/.test(d.key)).map(d => d.type);
  return r;
})()`);
app.check('livro igual ao padrão: nada para atualizar', r.igual.length === 0, r.igual);
app.check('livro da revisão anterior recebe as 2 mudanças', r.antigo.length === 2 && r.antigo.every(x => x.startsWith('update:')), r.antigo);
app.check('item que o autor também mudou aparece como conflito', r.conflito.length === 1 && r.conflito[0] !== 'update', r.conflito);
await app.finish();
