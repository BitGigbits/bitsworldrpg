// Identidade visual (UI/UX 2.4): uma moldura forte por tela, janelas lisas,
// arte grande no Jogar e só 4 tamanhos de letra no texto.
import fs from 'fs';
import { openApp } from './lib/app.mjs';

const app = await openApp('Identidade visual', { width: 1400, height: 900 });
const { ev, check, sleep } = app;
const odinson = fs.readFileSync(new URL('./fixtures/odinson.json', import.meta.url), 'utf8');
await ev(`playerSheet = ensureSheetStructure(JSON.parse(${JSON.stringify(odinson)})); savePlayerSheet(); BW.telas.ficha.definirModo('jogar'); BW.shell.ir('jogar'); 1`);
await sleep(400);

const moldura = await ev(`(() => {
  const c = getComputedStyle(document.querySelector('.conteudo'));
  const jan = [...document.querySelectorAll('#content-area .janela')];
  return { borda: c.borderTopWidth, cor: c.borderTopColor, rebites: getComputedStyle(document.querySelector('.conteudo'), '::before').backgroundImage.split('url(').length - 1,
    janelas: jan.length, comSombra: jan.filter(j => getComputedStyle(j).boxShadow !== 'none').length, comBorda: jan.filter(j => parseFloat(getComputedStyle(j).borderTopWidth) > 0).length };
})()`);
check('uma moldura de latão na área principal (com 4 rebites)', moldura.borda === '2px' && moldura.cor === 'rgb(184, 138, 58)' && moldura.rebites === 4, moldura);
check('janelas internas são superfícies lisas (sem sombra nem borda)', moldura.janelas > 3 && moldura.comSombra === 0 && moldura.comBorda === 0, moldura);

const arte = await ev(`(() => {
  const f = document.querySelector('.jogo-palco .jogo-arte'), img = f && f.querySelector('img');
  const v = document.querySelector('.jogo-palco .jogo-vitais').getBoundingClientRect(), a = f.getBoundingClientRect();
  return { img: !!img && img.complete && img.naturalWidth > 0, alt: img?.alt, lado: a.left > v.right, alta: a.height >= 360, cabecaSemRetrato: !document.querySelector('.jogo-cabeca img') };
})()`);
check('Jogar: arte grande do personagem ao lado dos vitais', arte.img && arte.lado && arte.alta && arte.cabecaSemRetrato && /Odinson/.test(arte.alt), arte);

const semArte = await ev(`(async () => {
  const p = playerSheet.portrait, t = playerSheet.token; playerSheet.portrait = ''; playerSheet.token = '';
  BW.shell.ir('jogar'); await new Promise(r => setTimeout(r, 150));
  const b = document.querySelector('.jogo-arte__vazio [data-acao="ficha.modo"][data-arg="editar"]');
  playerSheet.portrait = p; playerSheet.token = t; BW.shell.ir('jogar');
  return !!b;
})()`);
check('sem arte: aviso com atalho para o modo Editar', semArte);

// Texto visível: só 4 tamanhos. Placas do trilho, glifos e mostradores são desenho.
const tamanhos = await ev(`(async () => {
  const vistos = new Set(), onde = {};
  for (const r of ['jogar', 'ficha', 'cap-racas', 'cap-introducao', 'menu', 'tempo', 'treino']) {
    BW.shell.ir(r); await new Promise(res => setTimeout(res, 250));
    document.querySelectorAll('body *').forEach(el => {
      if (el.closest('.medalhao, .cristal, .dado, .rolagem, .trilho__marca')) return;
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return;
      if (![...el.childNodes].some(n => n.nodeType === 3 && /[\\p{L}\\p{N}]/u.test(n.textContent))) return;
      const t = getComputedStyle(el).fontSize; vistos.add(t); onde[t] ||= r + ' ' + String(el.className || el.tagName).slice(0, 40);
    });
  }
  return { tamanhos: [...vistos].sort(), onde };
})()`);
check('texto usa no máximo 4 tamanhos (14, 16, 20, 32 px)', tamanhos.tamanhos.every(t => ['14px', '16px', '20px', '32px'].includes(t)) && tamanhos.tamanhos.length <= 4, tamanhos);

const fontes = await ev(`(() => {
  BW.shell.ir('cap-introducao');
  const f = s => getComputedStyle(document.querySelector(s) || document.body).fontFamily;
  return { botao: f('.btn'), corpo: f('.verbete__resumo, .verbete p'), num: getComputedStyle(document.body).fontVariantNumeric };
})()`);
check('Chakra Petch nos botões e números fixos; Baskerville no texto corrido', /Chakra/.test(fontes.botao) && /Baskerville/.test(fontes.corpo) && fontes.num === 'tabular-nums', fontes);

await app.finish();
