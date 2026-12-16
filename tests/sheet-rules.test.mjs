// Regras da ficha: EXP de maestria acumulada, migrações de fichas antigas, Gelo = Água, Misticismo em CON,
// "Ofício" do White Mage e "+2 Controle Elemental" do Arcane Warrior.
import { openApp } from './lib/app.mjs';

const app = await openApp('Regras da ficha');
const { ev, check } = app;
const J = JSON.stringify;

// --- maestrias (EXP acumulada) ---
const m = await ev(`(() => {
  const r = {};
  playerSheet = ensureSheetStructure(createDefaultPlayerSheet());
  playerSheet.masteries = [{ name: 'Arma Pesada', category: 'Arma', level: 1, exp: 360, maxExp: 350 }];
  levelUpWeaponMastery(0); r.botao = playerSheet.masteries[0];
  playerSheet.masteries = [{ name: 'Arma Ágil', category: 'Arma', level: 1, exp: 300, maxExp: 350 }];
  applyExpToTrainingTarget({ source: 'mastery', index: 0 }, 400); r.treino = playerSheet.masteries[0];
  r.antiga = ensureSheetStructure({ masteries: [{ name: 'Arma Pesada', category: 'Arma', level: 2, exp: 0, maxExp: 700 }] }).masteries[0];
  return r;
})()`);
check('maestria: 360/350 no Iniciante sobe para Amador 360/700', m.botao.level === 2 && m.botao.exp === 360 && m.botao.maxExp === 700, m.botao);
check('maestria: treino de +400 em 300/350 → Intermediário 700/2100', m.treino.level === 3 && m.treino.exp === 700 && m.treino.maxExp === 2100, m.treino);
check('maestria: ficha antiga Amador 0/700 vira 350/700', m.antiga.exp === 350, m.antiga);

// --- migrações de competências ---
const g = await ev(`(() => {
  const r = {};
  const s1 = ensureSheetStructure({ competencies: [{ name: 'Misticismo', attr: 'INT', level: 2 }, { name: 'Corrida', attr: 'INT', level: 1 }, { name: 'Arcanismo', attr: 'INT', level: 1 }] });
  r.mig = s1.competencies.map(c => c.name + ':' + c.attr + ':' + c.level);
  s1.competencies[0].attr = 'INT';
  r.manual = ensureSheetStructure(JSON.parse(JSON.stringify(s1))).competencies[0].attr;
  const s2 = ensureSheetStructure({ competencies: [{ name: 'Aeróbico', attr: 'FOR', level: 2 }, { name: 'Corrida', attr: 'INT', level: 1 }] });
  r.soma = s2.competencies.map(c => c.name + ':' + c.level);
  r.catMist = getGrimoireCatalog().competencies.filter(c => c.name === 'Misticismo').map(c => c.attr);
  return r;
})()`);
check('Misticismo INT vira CON; Corrida → Aeróbico (FOR); Arcanismo soma no Misticismo', J(g.mig) === J(['Misticismo:CON:3', 'Aeróbico:FOR:1']), g.mig);
check('Misticismo: voltar para INT à mão depois da migração é respeitado', g.manual === 'INT', g.manual);
check('Corrida numa ficha que já tem Aeróbico: soma os níveis', J(g.soma) === J(['Aeróbico:3']), g.soma);
check('livro: Misticismo é de Conhecimento (CON)', J(g.catMist) === J(['CON']), g.catMist);

// --- Gelo = Água ---
const e = await ev(`(() => {
  playerSheet = ensureSheetStructure(createDefaultPlayerSheet());
  playerSheet.elements.agua.control = 3;
  return {
    ids: ['Gelo', 'gelo', 'Água', 'agua', 'Controle Elemental (Gelo)', 'dano de Trovão', 'Magma', ''].map(t => (findBaseElementInText(t) || {}).id || null),
    simName: simElementName('Gelo'),
    bonus: getElementControlBonus('Gelo')
  };
})()`);
check('Gelo é reconhecido como Água (texto, sem acento, Controle Elemental)', J(e.ids) === J(['agua', 'agua', 'agua', 'agua', 'agua', 'trovao', null, null]), e.ids);
check('simulador: magia de Gelo usa o elemento Água e o Controle de Água', /Água/.test(e.simName) && e.bonus === 3, e);

// --- competências de classe lidas do livro ---
const c = await ev(`(() => {
  const cat = getGrimoireCatalog();
  const wm = cat.classes.find(x => /White Mage/.test(x.title));
  const aw = cat.subclasses.find(x => x.title === 'Arcane Warrior');
  const wmOpts = getCreationClassRules(wm, cat, {}).compOptions;
  const awOpts = getCreationClassRules(aw, cat, {}).compOptions;
  return {
    oficios: wmOpts.filter(o => o.group === 'Ofício').map(o => o.name),
    unknown: [...wmOpts, ...awOpts].filter(o => o.unknown).map(o => o.name),
    aw: awOpts.filter(o => !o.elementId).map(o => o.name),
    awCtrl: awOpts.filter(o => o.elementId).every(o => o.bundle === 2 && o.groupMax === 2)
  };
})()`);
check('White Mage: "Ofício" vira escolha entre todos os Ofícios', c.oficios.length > 1 && c.oficios.every(n => /^Ofício/.test(n)), c.oficios);
check('White Mage e Arcane Warrior: nenhuma competência inexistente', c.unknown.length === 0, c.unknown);
check('Arcane Warrior: Aeróbico, Fortitude e Misticismo', J(c.aw) === J(['Aeróbico', 'Fortitude', 'Misticismo']), c.aw);
check('Arcane Warrior: "+2 Controle Elemental" = +1 em 2 elementos (1 escolha)', c.awCtrl, c);

// --- skill reserva: só Magias; ícone de habilidade por link ---
const rs = await ev(`(async () => {
  const wait = () => new Promise(r => setTimeout(r, 120));
  playerSheet = ensureSheetStructure(createDefaultPlayerSheet());
  playerSheet.noLongRest = false;
  playerSheet.techniques = [{ name: 'Golpe', rank: 'E', costPA: '2', costMP: '0', sources: '', icon: '', desc: '', reserve: { name: 'Antiga', rank: 'E' } }];
  playerSheet.spells = [{ name: 'Bola', rank: 'E', element: 'Fogo', costPA: '2', costMP: '2', sources: '', icon: '', desc: '', reserve: { name: 'Raio', rank: 'E' } }];
  renderCharacterSheetView(); await wait();
  const cards = [...document.querySelectorAll('.registro--icone')];
  const card = (n) => cards.find(c => [...c.querySelectorAll('input[type=text]')].some(i => i.value === n));
  const r = { tecReserva: !!card('Golpe')?.querySelector('.reserva'), magReserva: !!card('Bola')?.querySelector('.reserva') };
  openSkillSwapModal(); await wait();
  r.troca = [...document.querySelectorAll('#skill-swap-modal input[data-swap]')].map(b => b.dataset.swap);
  closeSkillSwapModal();
  setSheetSkillIconLink('techniques', 0, 'https://imgur.com/AbC12dE'); await wait();
  r.iconImgur = playerSheet.techniques[0].icon;
  setSheetSkillIconLink('spells', 0, 'https://exemplo.com/fogo.png'); await wait();
  r.iconDireto = playerSheet.spells[0].icon;
  r.img = !!card('Bola') && !![...document.querySelectorAll('.registro--icone img')].find(i => i.getAttribute('src') === 'https://exemplo.com/fogo.png');
  setSheetSkillIconLink('spells', 0, 'fogo.png'); r.semHttp = playerSheet.spells[0].icon;
  setSheetSkillIconLink('spells', 0, ''); r.limpo = playerSheet.spells[0].icon;
  return r;
})()`);
check('Técnica de Luta não mostra skill reserva; Magia mostra', !rs.tecReserva && rs.magReserva, rs);
check('troca do Descanso Longo só oferece Magias', JSON.stringify(rs.troca) === '["spells:0"]', rs.troca);
check('ícone por link: página do Imgur vira link direto', rs.iconImgur === 'https://i.imgur.com/AbC12dE.png', rs.iconImgur);
check('ícone por link: aparece na ficha', rs.iconDireto === 'https://exemplo.com/fogo.png' && rs.img, rs);
check('ícone por link: sem http é recusado; vazio limpa', rs.semHttp === 'https://exemplo.com/fogo.png' && rs.limpo === '', rs);

// --- imagens salvas em WebP (mais leve) ---
const im = await ev(`(() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 40; i++) { g.fillStyle = 'hsla(' + (i * 37 % 360) + ',70%,50%,' + (0.4 + (i % 6) / 10) + ')'; g.beginPath(); g.arc((i * 53) % 256, (i * 97) % 256, 20 + (i % 30), 0, 7); g.fill(); }
  const png = c.toDataURL('image/png');
  const webp = bwCompactDataUrl(c);
  const jpg = bwCompactDataUrl(c, { alpha: false });
  return { png: png.length, webp: webp.length, webpType: webp.slice(5, 15), opaqueType: jpg.slice(5, 15) };
})()`);
check('imagem com transparência sai em WebP e menor que PNG', im.webpType === 'image/webp' && im.webp < im.png, im);
check(`token de teste: PNG ${Math.round(im.png / 1024)} KB → WebP ${Math.round(im.webp / 1024)} KB`, im.webp < im.png * 0.7, im);

await app.finish();
