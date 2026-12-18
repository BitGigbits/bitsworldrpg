// =========================================================================
// Versão nova no GitHub Pages, sem Ctrl+F5.
// O Pages deixa o navegador guardar a página por até 10 min (max-age=600). Por isso:
//   • o build grava a etiqueta SITE_VER (hash do HTML) num <script> no <head> e em versao.json;
//   • ao abrir (load): se versao.json tiver outra versão, salva e vai para ?v=<nova>
//     (endereço novo = fora do cache). Uma tentativa por versão (sessionStorage 'upd-<versão>');
//     se a página velha voltar mesmo assim, mostra a barra em vez de recarregar de novo;
//   • app aberto: ao voltar para a aba, confere de novo (no máximo a cada 5 min) e só mostra a barra.
// Sem a etiqueta (cópia local, .exe) ou fora de http/https: não confere nada. Sem internet: nada.
// Arquivo independente (não usa BW): tests/atualizacao.test.mjs o carrega numa página de mentira.
// =========================================================================
(function () {
  const atual = typeof SITE_VER === 'string' ? SITE_VER : '';
  if (!atual || !/^https?:$/.test(location.protocol)) return;

  const INTERVALO = 5 * 60e3;
  let ultimaConferida = 0;
  let adiada = '';   // versão cuja barra foi fechada com "depois": não insiste nesta página

  async function versaoPublicada() {
    try {
      const r = await fetch('versao.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return '';
      const j = await r.json();
      return j && typeof j.v === 'string' ? j.v : '';
    } catch (e) { return ''; }
  }

  // Fichas, livro e simulador já se salvam a cada mudança; isto só garante antes de trocar de página
  function salvarTudo() {
    ['savePlayerSheet', 'saveSimState'].forEach(nome => {
      try { if (typeof window[nome] === 'function') window[nome](); } catch (e) { }
    });
  }

  function irPara(nova) {
    salvarTudo();
    location.replace(location.pathname + '?v=' + encodeURIComponent(nova) + location.hash);
  }

  function mostrarBarra(nova) {
    if (nova === adiada || document.getElementById('bw-versao-nova')) return;
    const barra = document.createElement('div');
    barra.id = 'bw-versao-nova';
    barra.className = 'versao-nova no-print';
    barra.setAttribute('role', 'status');
    barra.innerHTML = '<span class="versao-nova__texto">Saiu uma versão nova.</span>' +
      '<button type="button" class="btn btn--primario btn--pequeno" data-versao="atualizar">ATUALIZAR</button>' +
      '<button type="button" class="btn btn--fantasma btn--pequeno" data-versao="depois">depois</button>';
    barra.querySelector('[data-versao="atualizar"]').addEventListener('click', () => irPara(nova));
    barra.querySelector('[data-versao="depois"]').addEventListener('click', () => { adiada = nova; barra.remove(); });
    document.body.appendChild(barra);
  }

  window.addEventListener('load', async () => {
    ultimaConferida = Date.now();
    const nova = await versaoPublicada();
    if (!nova || nova === atual) return;
    const marca = 'upd-' + nova;
    let jaTentou = true;   // sem sessionStorage não há trava: fica só a barra
    try { jaTentou = sessionStorage.getItem(marca) === '1'; if (!jaTentou) sessionStorage.setItem(marca, '1'); } catch (e) { jaTentou = true; }
    if (jaTentou) mostrarBarra(nova);
    else irPara(nova);
  });

  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || Date.now() - ultimaConferida < INTERVALO) return;
    ultimaConferida = Date.now();
    const nova = await versaoPublicada();
    if (nova && nova !== atual) mostrarBarra(nova);
  });
})();
