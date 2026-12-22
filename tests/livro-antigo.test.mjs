// Livro salvo antigo (sem os remendos automáticos, aposentados em dez/2026):
//  • livro da revisão 9 (Adormecido +50%, Congelado +50%) recebe as mudanças pela Atualização do Livro
//  • livro de antes dos efeitos (sem os verbetes de Efeitos) recebe os verbetes como "novos"
//  • os dois abrem sem erro, e a regra dos efeitos vale mesmo antes de atualizar (vem do código)
//  • o livro padrão traz os verbetes de efeitos iguais aos montados pelo código (buildEffectGrimoireItems)
import { openApp } from './lib/app.mjs';

const app = await openApp('Livro salvo antigo');
const { ev, send, sleep, check } = app;

// ---- verbetes de efeitos do livro padrão × código ----
const fx = await ev(`(() => {
  const def = getEmbeddedBookData();
  const noLivro = Object.fromEntries(def.sections.flatMap(s => s.items || []).filter(i => /^efeito-/.test(i.id)).map(i => [i.id, i]));
  const difs = buildEffectGrimoireItems().filter(i => i.id !== 'efeitos-intro').filter(i => {
    const l = noLivro[i.id];
    return !l || ['title', 'subtitle', 'summary', 'stats'].some(k => String(l[k] || '') !== String(i[k] || ''));
  }).map(i => i.id);
  return { difs, total: Object.keys(noLivro).length };
})()`);
check(`livro padrão: verbetes de efeitos iguais aos do código (${fx.total})`, !fx.difs.length, fx.difs);

// ---- monta um livro antigo e recarrega a página com ele ----
const abrirCom = async montar => {
  await ev(`(() => {
    const def = getEmbeddedBookData();
    const old = JSON.parse(JSON.stringify(def));
    ${montar}
    localStorage.setItem(STORAGE_KEY, JSON.stringify(old));
  })()`);
  await send('Page.reload');
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) { await sleep(250); try { ok = await ev(`typeof getGrimoireCatalog === 'function' && getGrimoireCatalog().races.length > 0 && typeof playerSheet !== 'undefined'`); } catch { } }
  return ok;
};

const ANTIGO_9 = `
  const itens = old.sections.flatMap(s => s.items);
  const ad = itens.find(i => i.title === 'Adormecido'); ad.stats = ad.stats.replace('100% de dano extra', '50% de dano extra');
  const co = itens.find(i => i.title === 'Congelado'); co.stats = 'Congelado é simples: um alvo congelado recebe 50% de dano adicional de golpes.';
  old.bookRevision = 9; old.bookBase = computeBookBase(old); old.notices = [{ id: 'a', title: 'Aviso antigo' }];
`;
check('livro da revisão 9 abre sem erro', await abrirCom(ANTIGO_9));
const r9 = await ev(`(() => {
  const ch = diffBookWithDefault(appData, getEmbeddedBookData());
  const efeito = getEffectsCatalog().find(e => e.id === 'adormecido');
  return { tipos: ch.map(c => c.type + ':' + c.title).sort(), pend: bookUpdatePendingCount(), mult: (() => { const s = { effects: [] }; addEffectToSheet(s, 'adormecido'); return effectDamageTakenMult(s).mult; })(), avisos: (appData.notices || []).length, texto: efeito.text.slice(0, 60) };
})()`);
check('revisão 9: Atualização do Livro oferece Adormecido e Congelado', JSON.stringify(r9.tipos) === JSON.stringify(['update:Adormecido', 'update:Congelado']), r9.tipos);
check('revisão 9: a regra do dano já vale antes de atualizar (Adormecido ×2)', r9.mult === 2, r9);
check('revisão 9: avisos antigos ficam no livro salvo (nada lê, nada apaga)', r9.avisos === 1, r9);
const aplicado = await ev(`(async () => {
  openBookUpdateModal(); await new Promise(r => setTimeout(r, 150));
  applyBookUpdate(); await new Promise(r => setTimeout(r, 150));
  const t = n => (appData.sections.flatMap(s => s.items).find(i => i.title === n) || {}).stats || '';
  return { ad: /100% de dano extra/.test(t('Adormecido')), co: /Mestre escolhe/.test(t('Congelado')), rev: appData.bookRevision, resto: bookUpdatePendingCount(), salvo: JSON.parse(localStorage.getItem(STORAGE_KEY)).bookRevision };
})()`);
check('revisão 9: aplicar atualiza os dois verbetes e grava a revisão nova', aplicado.ad && aplicado.co && aplicado.resto === 0 && aplicado.rev === aplicado.salvo && aplicado.rev >= 10, aplicado);

const SEM_EFEITOS = `
  old.sections.forEach(s => { s.items = (s.items || []).filter(i => !/^efeito-/.test(i.id)); });
  old.bookRevision = 3; old.bookBase = computeBookBase(old); delete old.effectsV54;
`;
check('livro sem os verbetes de efeitos abre sem erro', await abrirCom(SEM_EFEITOS));
const sem = await ev(`(() => {
  const ch = diffBookWithDefault(appData, getEmbeddedBookData());
  return { novos: ch.filter(c => c.type === 'new' && /^efeito-/.test(c.itemId)).length, catalogo: getEffectsCatalog().length, total: getEmbeddedBookData().sections.flatMap(s => s.items).filter(i => /^efeito-/.test(i.id)).length };
})()`);
check('sem efeitos: os verbetes chegam como "novos" na Atualização do Livro', sem.novos === sem.total && sem.total > 20, sem);
check('sem efeitos: a lista de efeitos da ficha continua completa (vem do código)', sem.catalogo >= sem.total, sem);

// volta ao livro padrão para não deixar sujeira
await ev(`localStorage.removeItem(STORAGE_KEY)`);
await app.finish();
