// Editor do Mestre v1.0: abrir e salvar sem mexer não muda o livro, campos
// gravam no estado certo, efeitos (mecânica) por caminho e sub-raças.
import { openApp } from './lib/app.mjs';

const app = await openApp('Editor do Mestre v1.0');
const { ev, check, sleep } = app;

await ev(`isGMMode = true; updateGMUI(); renderSidebar(); selectSection('racas')`); await sleep(300);

// 1) Ida e volta: todos os registros de Classes, Subclasses e Raças
const ida = await ev(`(() => {
  // 1ª passada: só pode ACRESCENTAR os padrões que o editor sempre completou
  // (icon "", attributesTable [], subraces [], contagens de nascença); nada some nem muda
  const contido = (a, b) => {
    if (a === undefined) return true;
    if (a === null || typeof a !== 'object') return a === b;
    if (!b || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a) && a.length !== b.length) return false;
    return Object.keys(a).every(k => contido(a[k], b[k]));
  };
  const difs = [];
  ['classes', 'subclasses', 'racas'].forEach(capId => {
    const sec = appData.sections.find(s => s.id === capId);
    sec.items.map(i => i.id).forEach(id => {
      const antes = JSON.parse(JSON.stringify(sec.items.find(i => i.id === id)));
      openEditorModal(capId, id);
      document.getElementById('item-editor-form').requestSubmit();
      if (!contido(antes, sec.items.find(i => i.id === id))) difs.push(capId + '/' + id);
    });
  });
  return difs;
})()`);
await sleep(200);
const ida2 = await ev(`(() => {
  // a 1ª passada pode normalizar (ex.: trim); a 2ª tem de ser idêntica
  const difs = []; let semMec = 0;
  ['classes', 'subclasses', 'racas'].forEach(capId => {
    const sec = appData.sections.find(s => s.id === capId);
    sec.items.map(i => i.id).forEach(id => {
      const antes = JSON.stringify(sec.items.find(i => i.id === id));
      openEditorModal(capId, id);
      document.getElementById('item-editor-form').requestSubmit();
      const it = sec.items.find(i => i.id === id);
      if (antes !== JSON.stringify(it)) difs.push(capId + '/' + id);
      semMec += (it.skills || []).filter(sk => !('mechanics' in sk)).length;
    });
  });
  return { difs, semMec };
})()`);
check('abrir e salvar sem mexer não perde nem muda nada (2ª vez: idêntico)', ida.length === 0 && ida2.difs.length === 0, { ida, ida2 });
check('desenhar o editor não cria "mechanics" vazio', ida2.semMec > 0, ida2);

// 2) Campos da raça e efeitos por caminho
const raca = await ev(`(() => { const it = appData.sections.find(s => s.id === 'racas').items.find(i => (i.subraces || []).length && (i.skills || []).length); openEditorModal('racas', it.id); return { id: it.id, hab: it.skills.length, sub: it.subraces.length }; })()`);
await sleep(200);
const tela = await ev(`({
  mec: !document.getElementById('structured-mechanical-editor').classList.contains('hidden'),
  afinidades: document.querySelectorAll('.editor__afinidade').length,
  habs: document.querySelectorAll('#main-skills-editor-list > .editor-hab').length,
  subs: document.querySelectorAll('#subraces-editor-list > .editor-sub').length,
  tabela: document.querySelectorAll('#race-attr-editor-grid input').length,
  topo: document.querySelector('#editor-modal .modal__corpo').scrollTop
})`);
check('raça: mecânica, 11 afinidades, habilidades, sub-raças e tabela desenhadas', tela.mec && tela.afinidades === 11 && tela.habs === raca.hab && tela.subs === raca.sub && tela.tabela === 10 && tela.topo === 0, { tela, raca });

const mexe = (sel, valor, evento = 'input') => `(() => { const el = document.querySelector('${sel}'); el.value = ${JSON.stringify(valor)}; el.dispatchEvent(new Event('${evento}', { bubbles: true })); return true; })()`;
await ev(mexe('[data-acao-digitar="editor.hab"][data-arg="h:0|name"]', 'Nome Novo'));
await ev(mexe('[data-acao-mudar="editor.hab"][data-arg="h:0|rank"]', 'B', 'change'));
await ev(mexe('[data-acao-digitar="editor.hab"][data-arg="h:0|desc"]', 'Descrição nova'));
await ev(mexe('[data-acao-digitar="editor.tabela"][data-arg="2"]', '+5'));
await ev(mexe('[data-acao-mudar="editor.afinidade"][data-arg="fogo|step"]', '2', 'change'));
await ev(mexe('[data-acao-mudar="editor.afinidade"][data-arg="fogo|control"]', '3', 'change'));
await ev(mexe('[data-acao-mudar="editor.mec"][data-arg="birthResistCount|cont"]', '2.7', 'change'));
await ev(mexe('[data-acao-digitar="editor.mec"][data-arg="speed|texto"]', '5m'));
// efeito novo na habilidade 0: HP por nível
await ev(mexe('[data-acao-mudar="editor.fxNovo"][data-arg="h:0"]', 'hpPerLevel', 'change')); await sleep(100);
const fxNum = await ev(`!!document.querySelector('[data-acao-mudar="editor.fxNum"][data-arg="h:0|hpPerLevel"]')`);
await ev(mexe('[data-acao-mudar="editor.fxNum"][data-arg="h:0|hpPerLevel"]', '3', 'change'));
// elemento superior na mecânica da raça + 1 item a mais e tira o primeiro
await ev(mexe('[data-acao-mudar="editor.fxNovo"][data-arg="m"]', 'superior', 'change')); await sleep(100);
await ev(`document.querySelector('[data-acao="editor.fxItemNovo"][data-arg="m|superior"]').click()`); await sleep(100);
await ev(mexe('[data-acao-mudar="editor.fxItem"][data-arg="m|superior|1|name|texto"]', 'Energia Negativa', 'change'));
await ev(mexe('[data-acao-mudar="editor.fxItem"][data-arg="m|superior|1|control|num"]', '2', 'change'));
await ev(`document.querySelector('[data-acao="editor.fxItemTirar"][data-arg="m|superior|0"]').click()`); await sleep(100);
// sub-raça: nome, efeito social fixo e habilidade nova
await ev(mexe('[data-acao-digitar="editor.sr"][data-arg="0|badge"]', 'Selo Novo'));
await ev(mexe('[data-acao-mudar="editor.fxNovo"][data-arg="r:0"]', 'socialFixed', 'change')); await sleep(100);
await ev(mexe('[data-acao-mudar="editor.fxSocial"][data-arg="r:0|Labia"]', '4', 'change'));
await ev(mexe('[data-acao-mudar="editor.fxSocial"][data-arg="r:0|Aparencia"]', '', 'change'));
await ev(`document.querySelector('[data-acao="editor.srHabNova"][data-arg="0"]').click()`); await sleep(100);
const novaSub = await ev(`currentEditingSubraces[0].skills.length - 1`);
await ev(mexe(`[data-acao-digitar="editor.hab"][data-arg="s:0:${novaSub}|name"]`, 'Hab da Sub'));
await ev(`document.getElementById('item-editor-form').requestSubmit()`); await sleep(200);

const salvo = await ev(`(() => { const it = appData.sections.find(s => s.id === 'racas').items.find(i => i.id === '${raca.id}'); return {
  nome: it.skills[0].name, rank: it.skills[0].rank, desc: it.skills[0].desc, hp: it.skills[0].mechanics && it.skills[0].mechanics.hpPerLevel,
  tabela: it.attributesTable[2].bonus, fogo: it.mechanicalData.affinities.fogo, nasc: it.mechanicalData.birthResistCount, desl: it.mechanicalData.speed,
  sup: it.mechanicalData.effects && it.mechanicalData.effects.superior,
  selo: it.subraces[0].badge, social: it.subraces[0].mechanicalData && it.subraces[0].mechanicalData.effects.socialFixed,
  habSub: it.subraces[0].skills[it.subraces[0].skills.length - 1].name
}; })()`);
check('habilidade: nome, rank, descrição e efeito salvos', fxNum && salvo.nome === 'Nome Novo' && salvo.rank === 'B' && salvo.desc === 'Descrição nova' && salvo.hp === 3, salvo);
check('raça: tabela, afinidade com controle, nascença inteira e deslocamento', salvo.tabela === '+5' && salvo.fogo.step === 2 && salvo.fogo.control === 3 && salvo.nasc === 2 && salvo.desl === '5m', salvo);
check('elemento superior: adiciona, edita e remove pelo índice certo', Array.isArray(salvo.sup) && salvo.sup.length === 1 && salvo.sup[0].name === 'Energia Negativa' && salvo.sup[0].control === 2, salvo);
check('sub-raça: selo, social fixo (vazio = livre) e habilidade nova', salvo.selo === 'Selo Novo' && salvo.social.Labia === 4 && !('Aparencia' in salvo.social) && salvo.habSub === 'Hab da Sub', salvo);

// 3) Classe: efeitos só de classe aparecem; rascunho; remover habilidade
await ev(`openEditorModal('classes', appData.sections.find(s => s.id === 'classes').items[0].id)`); await sleep(200);
const classe = await ev(`(() => { const op = [...document.querySelectorAll('[data-acao-mudar="editor.fxNovo"][data-arg="h:0"] option')].map(o => o.value); return { ctrl: op.includes('ctrl'), mastery: op.includes('masteryUp'), attrs: document.querySelectorAll('[data-acao-mudar="editor.mecAttr"]').length, hab: currentEditingSkills.length }; })()`);
check('classe: efeitos de classe no menu e 8 atributos', classe.ctrl && classe.mastery && classe.attrs === 8, classe);
await ev(`(() => { const c = document.querySelector('[data-acao-mudar="editor.rascunho"]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await ev(`document.querySelector('[data-acao="editor.habTirar"][data-arg="h:0"]').click()`); await sleep(100);
check('🗑️ remove a habilidade da lista', await ev(`currentEditingSkills.length === ${classe.hab - 1} && document.querySelectorAll('#main-skills-editor-list > .editor-hab').length === ${classe.hab - 1}`));
await ev(`document.querySelector('#editor-modal [data-acao="editor.fechar"]').click()`); await sleep(100);
check('Cancelar não salva (rascunho e remoção descartados)', await ev(`(() => { const it = appData.sections.find(s => s.id === 'classes').items[0]; return !it.mechanicalData?.draft && it.skills.length === ${classe.hab} && document.getElementById('editor-modal').classList.contains('hidden'); })()`));

// 4) Registro novo de raça: tabela padrão e capítulo sem mecânica
await ev(`openEditorModal('racas')`); await sleep(150);
check('registro novo de raça já vem com as 10 linhas da tabela', await ev(`currentEditingAttrTable.length === 10 && currentEditingAttrTable[0].bonus === '+2' && document.querySelectorAll('#race-attr-editor-grid input').length === 10`));
await ev(`closeEditorModal(); openEditorModal('introducao')`); await sleep(150);
check('capítulo sem dados mecânicos esconde o bloco e a mecânica das habilidades', await ev(`(() => { currentEditingSkills.push({ name: 'x', rank: 'E', type: 'H', icon: '', desc: '' }); BW.telas.editor.habilidades(); const ok = document.getElementById('structured-mechanical-editor').classList.contains('hidden') && !document.querySelector('#main-skills-editor-list .editor__efeitos'); closeEditorModal(); return ok; })()`));

await app.finish();
