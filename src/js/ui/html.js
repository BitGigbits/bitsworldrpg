// =========================================================================
// html`` — monta HTML com escape automático.
//   html`<b>${nome}</b>`            → o nome vira texto (< > & " ' escapados)
//   html`<ul>${itens.map(i => html`<li>${i}</li>`)}</ul>`   → listas juntam sozinhas
//   BW.ui.cru(textoConfiavel)       → entra sem escape (só para HTML que o app gerou)
// Por que: ficha importada ou recebida no multiplayer é dado de fora. Com html``
// um nome como  <img onerror=…>  aparece como texto e não vira código.
// =========================================================================
(() => {
  class Seguro {
    constructor(s) { this.s = s; }
    toString() { return this.s; }
  }

  const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapar = v => String(v).replace(/[&<>"']/g, c => MAPA[c]);

  function valor(v) {
    if (v === null || v === undefined || v === false) return '';
    if (v instanceof Seguro) return v.s;
    if (Array.isArray(v)) return v.map(valor).join('');
    return escapar(v);
  }

  function html(partes, ...vals) {
    let out = partes[0];
    for (let i = 0; i < vals.length; i++) out += valor(vals[i]) + partes[i + 1];
    return new Seguro(out);
  }

  BW.ui.html = html;
  BW.ui.escapar = escapar;
  BW.ui.cru = s => new Seguro(String(s ?? ''));
  BW.ui.Seguro = Seguro;
})();
