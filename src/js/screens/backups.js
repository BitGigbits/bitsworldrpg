// =========================================================================
// BACKUP POR PARTES (Modo Mestre): sem baixar o livro inteiro
//
//   Registro do livro  💾 no cartão → BitsWorld_Registro_<título>.json
//                      📥 Importar registro (topo do capítulo) → entra no
//                                    capítulo aberto; se ele já tem esse
//                                    registro (mesmo id), substitui
//
// Imagens guardadas no navegador (idb://) vão embutidas no arquivo e voltam
// para o navegador ao importar, como no backup completo.
// Ações: backup.registro, backup.importarRegistro
// =========================================================================
(() => {
  const B = BW.telas.backups = {};
  const TIPO_REGISTRO = 'bitsworld-registro';

  const nomeArquivo = txt => String(txt || 'registro').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'registro';

  // Lê o JSON escolhido no <input type="file"> (e limpa o campo para poder escolher o mesmo de novo)
  function lerArquivo(ev) {
    const input = ev && ev.target;
    const arq = input && input.files && input.files[0];
    if (input) input.value = '';
    if (!arq) return Promise.resolve(null);
    return arq.text().then(txt => {
      try { return JSON.parse(txt); } catch { showToast('❌ Este arquivo não é um JSON válido.', 'error'); return null; }
    });
  }

  // ------------------------------------------------------------------ registro
  B.exportarRegistro = (secId, itemId) => {
    if (!isGMMode) return;
    const sec = appData.sections.find(s => s.id === secId);
    const item = sec && sec.items.find(i => i.id === itemId);
    if (!item) return;
    downloadJSONFile({
      type: TIPO_REGISTRO, createdAt: new Date().toISOString(),
      section: { id: sec.id, title: sec.title }, item: inlineMediaRefsForExport(item)
    }, `BitsWorld_Registro_${nomeArquivo(item.title)}.json`);
    showToast(`💾 Registro "${item.title}" baixado.`, 'success');
  };

  B.importarRegistro = async ev => {
    if (!isGMMode) return;
    const dados = await lerArquivo(ev);
    if (!dados) return;
    const item = dados.item;
    if (dados.type !== TIPO_REGISTRO || !item || typeof item !== 'object' || Array.isArray(item)) {
      showToast('❌ Este arquivo não é o backup de um registro do livro.', 'error');
      return;
    }
    const sec = getCurrentSection();
    if (!sec || currentView !== 'GRIMOIRE') { showToast('📖 Abra o capítulo onde o registro deve entrar.', 'warning'); return; }
    const titulo = String(item.title || 'Registro sem título');
    const igual = item.id ? sec.items.find(i => i.id === item.id) : null;
    // id repetido em outro capítulo vira um id novo (cada registro com o seu)
    const emOutro = item.id && !igual && appData.sections.some(s => s.items.some(i => i.id === item.id));
    const origem = dados.section && dados.section.title && dados.section.id !== sec.id ? ` (veio de "${dados.section.title}")` : '';
    showConfirmModal({
      title: '📥 Importar registro',
      message: igual
        ? `"${igual.title}" já está em "${sec.title}". Substituir pelo registro do arquivo${origem}?`
        : `Adicionar "${titulo}"${origem} ao capítulo "${sec.title}"?`,
      confirmText: igual ? 'Substituir' : 'Adicionar',
      onConfirm: async () => {
        const novo = JSON.parse(JSON.stringify(item));
        novo.title = titulo;
        if (!novo.id || emOutro) novo.id = `item-${Date.now()}`;
        await migrateObjectImagesToIDB(novo);
        const i = sec.items.findIndex(x => x.id === novo.id);
        if (i >= 0) sec.items[i] = novo; else sec.items.push(novo);
        saveDataToLocal();
        renderSidebar();
        refreshCurrentView();
        showToast(`📥 Registro "${titulo}" ${igual ? 'substituído' : 'adicionado'} em "${sec.title}".`, 'success');
      }
    });
  };

  // ------------------------------------------------------------------ ações
  const A = BW.ui.acao;
  A('backup.registro', arg => { const [s, i] = String(arg).split('|'); B.exportarRegistro(s, i); });
  A('backup.importarRegistro', (_, el, ev) => B.importarRegistro(ev));
})();
