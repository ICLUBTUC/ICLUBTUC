/* ICLUB · Stock que compra plata y se publica en la página.
   - Al cargar o sumar stock: "¿Cuánto pagaste y de qué cuenta salió?" → db.comprasStock, se resta del Capital y aparece en Finanzas.
   - "Mostrar en la página y el cotizador": crea o actualiza su ficha en el catálogo de la página. */
(function () {
  'use strict';
  const A = window.ICA, M = window.ICLUBMetrics; const { esc } = A;
  const rate = () => Number(A.db.settings && A.db.settings.rate) || 1520;
  const catWeb = (cat) => ({ Apple: 'Apple', Celulares: 'Celulares', 'Smart TV': 'Smart TV', Accesorios: 'Accesorios' })[cat] || 'Accesorios';
  const enPagina = (it) => { const c = it && it.catalogId && A.db.catalog[it.catalogId]; return !!(c && !c.hidden && !c.deleted); };
  const cuentaOpts = (sel) => { const cs = A.capCuentas_ ? A.capCuentas_() : []; if (!cs.length) return ''; return '<label class="f">Salió de<select name="compraCuenta">' + cs.map((a) => '<option value="' + esc(a.id) + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + (a.cur === 'USD' ? ' (USD)' : '') + '</option>').join('') + '<option value="__prestamo"' + (sel === '__prestamo' ? ' selected' : '') + '>Con un préstamo (lo devuelvo después)</option></select></label>'; };
  const cuentaOptList = (sel) => { const cs = A.capCuentas_ ? A.capCuentas_() : []; return cs.map((a) => '<option value="' + esc(a.id) + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + (a.cur === 'USD' ? ' (USD)' : '') + '</option>').join('') + '<option value="__prestamo"' + (sel === '__prestamo' ? ' selected' : '') + '>Con un préstamo (lo devuelvo después)</option>'; };
  /* Pagar una compra con varias cuentas (ej: parte efectivo, parte transferencia, parte préstamo). La primera cuenta lleva lo que falta. */
  const multiHtml = () => (A.capCuentas_ && A.capCuentas_().length ? '<div class="pg-extra"></div><button type="button" class="btn-link small pg-add" data-act="pg-add">+ Pagué una parte con otra cuenta</button><p class="small pg-sum"></p>' : '');
  const multiLeer = (f) => [...f.querySelectorAll('.pg-row')].map((r) => ({ cuenta: r.querySelector('select').value, monto: M.r2(A.num(r.querySelector('input').value)) })).filter((x) => x.monto > 0);
  const multiSum = (f, totalName, cuentaName) => { const box = f.querySelector('.pg-sum'); if (!box) return; const ex = multiLeer(f), tot = A.num(f.elements[totalName].value), resto = M.r2(tot - ex.reduce((a, x) => a + x.monto, 0)), sel = f.elements[cuentaName]; const nom = sel && sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].text : '';
    box.innerHTML = ex.length ? (resto > 0.004 ? 'De <b>' + esc(nom) + '</b> sale lo que falta: <b>' + resto.toLocaleString('es-AR') + '</b>' : '<span class="bad">Las otras cuentas ya suman el total o más: bajá algún monto.</span>') : ''; };
  document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-act="pg-add"],[data-act="pg-del"]'); if (!b) return; ev.preventDefault(); const f = b.closest('form');
    if (b.dataset.act === 'pg-add') { const box = f.querySelector('.pg-extra'), d = document.createElement('div'); d.className = 'pg-row'; d.innerHTML = '<select aria-label="Cuenta">' + cuentaOptList('') + '</select><input inputmode="decimal" placeholder="Monto" aria-label="Monto"><button type="button" class="btn-2 btn-sm" data-act="pg-del" aria-label="Sacar">✕</button>'; box.appendChild(d); d.querySelector('input').focus(); }
    else b.closest('.pg-row').remove();
    f.dispatchEvent(new Event('input', { bubbles: true })); });
  const lastCuenta = () => { try { return localStorage.getItem('iclub-cap-compra') || ''; } catch (_) { return ''; } };

  const compraBlock = (editing, x) => '<div class="card compra-box" style="padding:12px 14px;margin:0;background:#f6f7f9;box-shadow:none"><label class="check"><input type="checkbox" name="compraOn" checked> <b>Lo compré: restar la plata</b> <span class="small muted">(se descuenta de tu capital y queda en Finanzas como compra)</span></label>' +
    '<div class="grid g3" style="margin-top:8px"><label class="f">Unidades que compraste<input name="compraQty" inputmode="numeric" value="' + (editing ? 0 : (x.stock || 1)) + '" readonly tabindex="-1"></label><label class="f">Pagaste en total<input name="compraMonto" inputmode="decimal" placeholder="Costo × unidades"><small class="compra-cur">' + (x.moneda === 'ARS' ? 'en pesos' : 'en USD') + '</small></label>' + cuentaOpts(lastCuenta()) + '</div>' + multiHtml() + '</div>';
  const pubBlock = (x) => '<label class="check"><input type="checkbox" name="publicar" ' + ((x.id ? enPagina(x) : true) ? 'checked' : '') + '> <b>Mostrar en la página y el cotizador</b> <span class="small muted">(con el precio de venta; si no hay stock aparece como agotado)</span></label>';

  /* Agrega los dos bloques al formulario de producto. */
  const base = A.itemForm;
  A.itemForm = (id, preset) => {
    base(id, preset); const f = A.$('#itemForm'); if (!f) return; const x = id ? A.db.inventory.find((i) => i.id === id) : preset || {};
    const row = f.querySelector('.row-flex'); row.insertAdjacentHTML('beforebegin', pubBlock(x || {}) + (A.isAdmin && A.isAdmin() ? compraBlock(!!id, x || {}) : ''));
    const prev = id ? Number(x.stock) || 0 : 0, box = f.querySelector('.compra-box'); let touched = false;
    const upd = () => { if (!box) return; const e = f.elements, q = Math.max(0, Math.round(A.num(e.stock.value)) - prev); e.compraQty.value = q; box.style.display = q > 0 ? '' : 'none'; f.querySelector('.compra-cur').textContent = e.moneda.value === 'ARS' ? 'en pesos' : 'en USD'; if (!touched) e.compraMonto.value = q > 0 && A.num(e.costo.value) > 0 ? String(M.r2(A.num(e.costo.value) * q)) : ''; };
    if (box) { f.addEventListener('input', () => multiSum(f, 'compraMonto', 'compraCuenta')); f.elements.compraMonto.addEventListener('input', () => { touched = true; }); f.addEventListener('input', (ev) => { if (ev.target.name !== 'compraMonto') upd(); }); f.addEventListener('change', upd); upd(); }
  };

  /* Se llama al guardar un producto, antes de guardar la base. Devuelve un texto para la bitácora. */
  A.stockExtras = (next, it, delta, f) => {
    const e = f.elements, out = [];
    /* Lo personal (ej. tu moto) no se publica ni descuenta plata de las cuentas de iCLUB. */
    if (it.personal) { publicar(next, it, false); return ''; }
    if (delta > 0 && e.compraOn && e.compraOn.checked) {
      const monto = A.num(e.compraMonto.value); if (!(monto > 0)) throw Error('Poné cuánto pagaste por el stock, o destildá "Lo compré".');
      out.push(registrarCompra(next, it, delta, monto, e.compraCuenta && e.compraCuenta.value, multiLeer(f)));
    }
    if (e.publicar) publicar(next, it, e.publicar.checked);
    return out.length ? ' · ' + out.join(' · ') : '';
  };
  const registrarCompra = (next, it, qty, monto, cuenta, extras) => {
    const cur = it.moneda === 'ARS' ? 'ARS' : 'USD', id = A.uid(), toArs = (v) => M.r2(cur === 'USD' ? v * rate() : v), ex = (extras || []).filter((x) => x.monto > 0), resto = M.r2(monto - ex.reduce((a, x) => a + x.monto, 0));
    if (resto < -0.004) throw Error('Lo que pusiste en las otras cuentas supera el total pagado.');
    const partes = [{ cuenta: cuenta || null, monto: resto }].concat(ex).filter((x) => x.monto > 0.004).map((x) => (x.cuenta === '__prestamo' ? { prestamo: true, cuenta: null, monto: x.monto } : x));
    const deudas = []; partes.filter((x) => x.prestamo).forEach((x) => { const d = A.deudaNueva ? A.deudaNueva(next, 'Yo (mi sueldo)', toArs(x.monto), 'Compra de ' + qty + ' × ' + it.name) : null; if (d) { d.compraId = id; deudas.push(d.id); } });
    const todoPrestamo = partes.length === 1 && partes[0].prestamo;
    next.comprasStock = (next.comprasStock || []).concat([Object.assign({ id, at: new Date().toISOString(), f: A.today(), invId: it.id, name: it.name + (it.spec ? ' ' + it.spec : ''), qty, monto: M.r2(monto), cur, montoArs: toArs(monto), cuenta: todoPrestamo ? null : (partes.find((x) => !x.prestamo) || {}).cuenta || null, by: (A.me && A.me.name) || '' }, todoPrestamo ? { prestamo: true } : {}, partes.length > 1 ? { partes } : {}, deudas.length ? { deudas } : {})]);
    if (cuenta && cuenta !== '__prestamo') { try { localStorage.setItem('iclub-cap-compra', cuenta); } catch (_) {} }
    return 'compra ' + A.money(monto, cur) + (partes.length > 1 ? ' (' + partes.length + ' formas de pago)' : todoPrestamo ? ' con préstamo' : '');
  };
  /* Anular una compra de stock: la plata vuelve a las cuentas (y se borra el préstamo que generó, si no tiene devoluciones). */
  A.compraAnular = (next, cid, sacarStock) => { const x = (next.comprasStock || []).find((q) => q.id === cid); if (!x) return '';
    const ds = (next.capital && next.capital.deudas) || [], mias = ds.filter((d) => d.compraId === cid || (x.deudas || []).includes(d.id)); if (mias.some((d) => (d.pagos || []).length)) throw Error('El préstamo de esta compra ya tiene devoluciones. Borralas primero en Capital.');
    if (next.capital) next.capital.deudas = ds.filter((d) => !mias.includes(d));
    next.comprasStock = next.comprasStock.filter((q) => q.id !== cid);
    if (sacarStock) { const it = next.inventory.find((q) => q.id === x.invId); if (it) { const q = Math.min(Number(x.qty) || 0, Number(it.stock) || 0); if (q > 0) { it.stock = (Number(it.stock) || 0) - q; A.stockMove(next, it, -q, 'Compra anulada'); } } }
    return 'Compra anulada: ' + x.qty + ' × ' + x.name + ' · ' + A.money(x.monto, x.cur); };
  const publicar = (next, it, on) => {
    const usd = M.r2(it.moneda === 'ARS' ? Number(it.venta || 0) / rate() : Number(it.venta || 0)), sinStock = !(Number(it.stock) > 0);
    let id = it.catalogId && next.catalog[it.catalogId] ? it.catalogId : null;
    if (!on) { if (id) next.catalog[id] = Object.assign({}, next.catalog[id], { hidden: true }); return; }
    if (!(usd > 0)) throw Error('Para mostrarlo en la página poné el precio de venta.');
    if (id) next.catalog[id] = Object.assign({}, next.catalog[id], { hidden: false, deleted: false, usd, sinStock });
    else { id = 'c' + Date.now().toString(36); next.catalog[id] = { custom: true, name: it.name, spec: it.spec || '', cat: catWeb(it.cat), usd, sinStock, hidden: false, cond: it.cat === 'Apple' ? 'impecable' : 'nuevo', fromInv: it.id }; it.catalogId = id; }
  };
  A.stockPublicar = publicar;

  /* +1 en el inventario: pregunta si lo compraste. */
  const stock0 = A.stock;
  A.stock = (id, d) => {
    if (d < 0 || !(A.isAdmin && A.isAdmin())) return stock0(id, d);
    const x = A.db.inventory.find((i) => i.id === id); if (!x) return;
    const cur = x.moneda === 'ARS' ? 'ARS' : 'USD';
    A.modal('Sumar stock · ' + x.name, '<form id="stockInForm" data-id="' + esc(id) + '" class="grid"><label class="f">Unidades que entran<input name="qty" inputmode="numeric" value="1" required></label><label class="check"><input type="checkbox" name="compraOn" checked> <b>Lo compré: restar la plata</b></label><div class="grid g2"><label class="f">Pagaste en total (' + (cur === 'USD' ? 'USD' : 'pesos') + ')<input name="monto" inputmode="decimal" value="' + esc(Number(x.costo) > 0 ? String(x.costo) : '') + '"></label>' + cuentaOpts(lastCuenta()).replace('name="compraCuenta"', 'name="cuenta"') + '</div>' + multiHtml() + '<button class="btn-good">Sumar al stock</button></form>', { noFocus: true });
    const f = A.$('#stockInForm'); f.addEventListener('input', () => multiSum(f, 'monto', 'cuenta')); let touched = false; f.elements.monto.addEventListener('input', () => { touched = true; }); f.elements.qty.addEventListener('input', () => { if (!touched && Number(x.costo) > 0) f.elements.monto.value = String(M.r2(Number(x.costo) * Math.max(1, Math.round(A.num(f.elements.qty.value) || 1)))); });
  };
  document.addEventListener('submit', (ev) => {
    const f = ev.target; if (f.id !== 'stockInForm') return;
    A.act(async () => {
      const e = f.elements, q = Math.round(A.num(e.qty.value)); if (!(q > 0)) throw Error('Poné cuántas unidades entran.');
      const next = A.clone(A.db), x = next.inventory.find((i) => i.id === f.dataset.id), prev = Number(x.stock) || 0; x.stock = prev + q;
      let extra = ''; if (e.compraOn.checked) { const m = A.num(e.monto.value); if (!(m > 0)) throw Error('Poné cuánto pagaste, o destildá "Lo compré".'); extra = ' · ' + registrarCompra(next, x, q, m, e.cuenta && e.cuenta.value, multiLeer(f)); }
      A.stockMove(next, x, q, e.compraOn.checked ? 'Compra de stock' : 'Ingreso manual');
      if (x.catalogId && next.catalog[x.catalogId] && next.catalog[x.catalogId].sinStock) next.catalog[x.catalogId] = Object.assign({}, next.catalog[x.catalogId], { sinStock: false });
      await A.saveDb(next, 'Stock de ' + x.name + ': ' + prev + ' → ' + x.stock + extra); A.closeModal(); A.render();
    }, 'Stock actualizado.');
  });

  /* Finanzas: lo que compraste de mercadería en el mes. */
  A.comprasStockCard = (month) => {
    const list = (A.db.comprasStock || []).filter((x) => { const d = x.at ? new Date(x.at) : M.parseDate(x.f); return d && (!month || M.monthKey(d) === month); }); if (!list.length) return '';
    const tot = M.r2(list.reduce((s, x) => s + (Number(x.montoArs) || 0), 0)), cs = A.capCuentas_ ? A.capCuentas_() : [];
    return '<div class="card fin-only" style="margin-top:16px"><div class="card-head"><div><h2>Compras de mercadería del mes · ' + A.ars(tot) + '</h2><p>Plata que salió para comprar stock. No es un gasto: se descuenta de la ganancia recién cuando vendés el equipo (como costo).</p></div></div><div class="list">' + list.slice().reverse().map((x) => '<div class="item"><div class="grow"><div class="main-t">' + x.qty + ' × ' + esc(x.name) + '</div><div class="sub-t">' + esc(x.f) + (x.prestamo ? ' · con préstamo' : '')+((cs.find((a) => a.id === x.cuenta) || {}).name ? ' · desde ' + esc(cs.find((a) => a.id === x.cuenta).name) : '') + (x.by ? ' · ' + esc(x.by) : '') + (x.partes ? ' · ' + x.partes.map((p) => (p.prestamo ? 'préstamo' : esc((cs.find((a) => a.id === p.cuenta) || {}).name || 'cuenta')) + ' ' + A.money(p.monto, x.cur)).join(' + ') : '') + '</div></div><b>' + A.money(x.monto, x.cur) + (x.cur === 'USD' ? '<div class="tiny muted">' + A.ars(x.montoArs) + '</div>' : '') + '</b>' + (A.isAdmin && A.isAdmin() ? '<button class="btn-2 btn-sm" data-act="compra-anular" data-id="' + esc(x.id) + '" title="Anular la compra: la plata vuelve a la cuenta">Anular</button>' : '') + '</div>').join('') + '</div></div>';
  };
  document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-act="compra-anular"]'); if (!b) return; ev.preventDefault(); const x = (A.db.comprasStock || []).find((q) => q.id === b.dataset.id); if (!x) return; const it = A.db.inventory.find((q) => q.id === x.invId);
    A.modal('Anular compra', '<form id="compraAnularForm" data-id="' + esc(x.id) + '" class="grid"><p><b>' + x.qty + ' × ' + esc(x.name) + '</b> · ' + A.money(x.monto, x.cur) + ' · ' + esc(x.f) + '</p><p class="small">La plata vuelve a ' + (x.partes ? 'las cuentas de donde salió' : x.prestamo ? 'tu capital (y se borra el préstamo)' : 'la cuenta de donde salió') + '. Usalo si la cargaste mal o si no se concretó.</p>' + (it && Number(it.stock) > 0 ? '<label class="check"><input type="checkbox" name="stock" checked> Restar también ' + Math.min(x.qty, Number(it.stock)) + ' del stock de ' + esc(it.name) + ' (hoy hay ' + it.stock + ')</label>' : '<p class="small muted">El producto ya no tiene stock (o se borró): solo se devuelve la plata.</p>') + '<button class="btn-bad">Anular la compra</button></form>'); });
  document.addEventListener('submit', (ev) => { const f = ev.target; if (f.id !== 'compraAnularForm') return; ev.preventDefault();
    A.act(async () => { const next = A.clone(A.db), d = A.compraAnular(next, f.dataset.id, !!(f.elements.stock && f.elements.stock.checked)); await A.saveDb(next, d); A.closeModal(); A._keepScroll = true; A.render(); }, 'Compra anulada: la plata volvió a la cuenta.'); });
  A.enPagina = enPagina;
  /* ---------- Cargar stock pegando una lista (como la escribís en WhatsApp) ---------- */
  const num = (t) => { t = String(t).toLowerCase().replace(/\$|\s/g, ''); let k = 1; if (/k$/.test(t)) { k = 1000; t = t.slice(0, -1); } if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(',', '.'); const n = parseFloat(t); return Number.isFinite(n) ? n * k : NaN; };
  const catDe = (n) => /funda|templad|vidrio|cable|cargador|cabezal|auricular|airpods|soporte|correa|power ?bank|adaptador|malla|protector|lightning|usb/i.test(n) ? 'Accesorios' : /iphone|ipad|apple watch|macbook/i.test(n) ? 'Apple' : /\btv\b|smart tv|televisor/i.test(n) ? 'Smart TV' : /samsung|galaxy|motorola|moto |xiaomi|redmi|poco|celular|infinix|realme/i.test(n) ? 'Celulares' : 'Accesorios';
  /* Listas en tabla (copiadas de Excel, WhatsApp o un chat): Producto | Modelo | Cant. | Precio unit. | Subtotal.
     Ignora encabezado, resumen y total para no cargar dos veces. */
  const celdas = (l) => (/\t/.test(l) ? l.split('\t') : /\|/.test(l) ? l.replace(/^\s*\||\|\s*$/g, '').split('|') : l.split(/\s{2,}/)).map((c) => c.trim());
  const esResumen = (l) => /^[^a-z0-9]*(resumen|total|subtotal)\b/i.test(l) || /→|=>/.test(l) || /^[\s|:-]+$/.test(l);
  const parseTabla = (txt) => {
    const lines = String(txt || '').split('\n'); let col = null; const rows = [];
    for (const raw of lines) {
      const l = raw.trim(); if (!l) continue;
      if (/^[^a-z0-9]*resumen\b/i.test(l)) break;
      if (esResumen(l)) continue;
      const c = celdas(raw);
      if (!col && c.length >= 2 && c.some((x) => /^producto|^art[ií]culo|^descrip/i.test(x)) && c.some((x) => /^cant/i.test(x))) {
        col = {}; c.forEach((x, i) => { const k = x.toLowerCase(); if (/^producto|^art[ií]culo|^descrip/.test(k)) col.p = i; else if (/^modelo|^equipo|^para/.test(k)) col.m = i; else if (/^cant/.test(k)) col.q = i; else if (/^subtotal|^total/.test(k)) col.t = i; else if (/venta/.test(k)) col.v = i; else if (/precio|costo|unit|c\/u/.test(k)) col.c = i; }); continue;
      }
      if (!col || c.length < 2) continue;
      const prod = c[col.p] || '', mod = col.m != null ? (c[col.m] || '') : ''; if (!/[a-záéíóúñ]/i.test(prod)) continue;
      const q = Math.max(1, parseInt(String(c[col.q] || '1').replace(/\D/g, ''), 10) || 1);
      let k = col.c != null ? num(c[col.c]) : NaN; if (!Number.isFinite(k) && col.t != null) { const t = num(c[col.t]); if (Number.isFinite(t)) k = t / q; }
      const v = col.v != null ? num(c[col.v]) : NaN, usd = /usd|u\$s|us\$/i.test(raw);
      const modTxt = mod && !/^(todos|todas|universal|-|—)$/i.test(mod) ? (/^\d/.test(mod) && !/iphone/i.test(prod + mod) ? 'iPhone ' + mod : mod) : '';
      const name = (prod + (modTxt ? ' ' + modTxt : '')).replace(/\s+/g, ' ').trim();
      rows.push({ raw: l, name: name.charAt(0).toUpperCase() + name.slice(1), qty: q, costo: Number.isFinite(k) ? M.r2(k) : '', venta: Number.isFinite(v) ? v : '', moneda: usd ? 'USD' : 'ARS', cat: catDe(name) });
    }
    return col ? rows : null;
  };
  A.parseLista = (txt) => parseTabla(txt) || parseLibre(String(txt || '').split('\n').filter((l) => !esResumen(l.trim())).join('\n'));
  const parseLibre = (txt) => String(txt || '').split(/\n|;/).map((raw) => raw.trim()).filter((l) => l && /[a-záéíóúñ]/i.test(l)).map((raw) => {
    let l = ' ' + raw.replace(/^\s*[•*\-–]+\s*/, '') + ' ', qty = 1, costo = NaN, venta = NaN; const usd = /\b(usd|u\$s|us\$|d[oó]lar(es)?)\b/i.test(l);
    const mV = l.match(/(?:venta|vendo|precio de venta|pv|lo vendo a)\s*[:=]?\s*\$?\s*([\d.,]+k?)/i); if (mV) { venta = num(mV[1]); l = l.replace(mV[0], ' '); }
    const mC = l.match(/(?:\ba\b|costo|cost[oó]|c\/u|cada uno|cada una|\$)\s*[:=]?\s*\$?\s*([\d.,]+k?)/i); if (mC) { costo = num(mC[1]); l = l.replace(mC[0], ' '); }
    const mQ = l.match(/^\s*(\d{1,4})\s*(?:x|u\.?|unidades?|uds?\.?)?\s+(?=\D)/i) || l.match(/\s(?:x|×)\s*(\d{1,4})\b/i) || l.match(/\((\d{1,4})\)/); if (mQ) { qty = parseInt(mQ[1], 10); l = l.replace(mQ[0], ' '); }
    const rest = (l.match(/\$?\s*\d[\d.,]*k?\b/g) || []).map((x) => num(x)).filter((n) => n >= 50); if (!Number.isFinite(costo) && rest.length) { costo = rest[0]; } if (!Number.isFinite(venta) && rest.length > 1) venta = rest[1];
    const name = l.replace(/\$?\s*\d[\d.,]*k?\b(?!\s*(gb|tb|w|mm|mah|pro|max|plus|mini))/gi, (x) => (/\$|k$/i.test(x.trim()) || num(x) >= 50) ? ' ' : x).replace(/\b(usd|u\$s|us\$|d[oó]lar(es)?|pesos|ars|c\/u|cada uno|cada una)\b/gi, ' ').replace(/[:=]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^de\s+/i, '');
    return { raw, name: name.charAt(0).toUpperCase() + name.slice(1), qty: Math.max(1, qty), costo: Number.isFinite(costo) ? costo : '', venta: Number.isFinite(venta) ? venta : '', moneda: usd ? 'USD' : 'ARS', cat: catDe(name) };
  }).filter((r) => r.name);
  const igual = (a) => (A.db.inventory || []).find((it) => String(it.name + (it.spec ? ' ' + it.spec : '')).trim().toLowerCase() === a.trim().toLowerCase() || String(it.name).trim().toLowerCase() === a.trim().toLowerCase());
  A.invLista = () => A.modal('Cargar stock pegando una lista', '<p class="small muted">Pegá la lista como la tengas, una cosa por renglón. Ejemplos:<br><code>2 cables USB-C a 3.000</code> · <code>Funda iPhone 13 x3 2500 venta 6000</code> · <code>4 templados 14 Pro $1500</code><br>También podés pegar una tabla (Producto · Modelo · Cant. · Precio unit. · Subtotal): el resumen y el total se ignoran.<br>Antes de guardar te muestro cómo quedó para que lo revises.</p><textarea id="invListaTxt" rows="8" placeholder="Pegá acá tu lista…"></textarea><div class="row-flex" style="margin-top:8px"><button class="btn-brand" data-act="inv-lista-ver">Ver cómo queda</button></div><div id="invListaPrev"></div>', { wide: true });
  const prevHtml = (rows) => { if (!rows.length) return '<p class="small bad" style="margin-top:10px">No encontré productos en la lista.</p>';
    return '<form id="invListaForm" class="grid" style="margin-top:12px"><div class="row-flex small" style="gap:8px;align-items:center"><span>Precio de venta = costo ×</span><input id="invMult" inputmode="decimal" value="2" style="width:64px;min-height:34px"><button type="button" class="btn-2 btn-sm" data-act="inv-lista-mult">Aplicar a todos</button><span class="muted">Los que no traían precio de venta ya vienen al doble.</span></div><div class="table-wrap"><table class="table"><thead><tr><th>Producto</th><th>Categoría</th><th class="num">Cant.</th><th class="num">Costo c/u</th><th class="num">Venta c/u</th><th>Moneda</th><th></th></tr></thead><tbody>' + rows.map((r, i) => { const ex = igual(r.name); return '<tr data-i="' + i + '"><td><input name="n' + i + '" value="' + esc(r.name) + '" style="min-width:180px"><div class="tiny ' + (ex ? 'good' : 'muted') + '">' + (ex ? 'Ya existe: suma ' + r.qty + ' al stock (' + ex.stock + ' → ' + (Number(ex.stock) + r.qty) + ')' : 'Producto nuevo') + '</div></td><td><select name="c' + i + '">' + ['Accesorios', 'Apple', 'Celulares', 'Smart TV', 'Otro'].map((c) => '<option' + (c === r.cat ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></td><td class="num"><input name="q' + i + '" type="number" min="1" value="' + r.qty + '" style="width:64px"></td><td class="num"><input name="k' + i + '" inputmode="decimal" value="' + esc(r.costo) + '" style="width:90px"></td><td class="num"><input name="v' + i + '" inputmode="decimal" value="' + esc(r.venta !== '' ? r.venta : (Number(r.costo) > 0 ? M.r2(Number(r.costo) * 2) : '')) + '" style="width:90px" placeholder="0 = regalo"></td><td><select name="m' + i + '"><option' + (r.moneda === 'ARS' ? ' selected' : '') + '>ARS</option><option' + (r.moneda === 'USD' ? ' selected' : '') + '>USD</option></select></td><td><button type="button" class="btn-sm btn-2" data-act="inv-lista-del" data-i="' + i + '">✕</button></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="note" id="invListaTot"></div>' + (A.isAdmin && A.isAdmin() ? '<label class="check"><input type="checkbox" name="compraOn" checked> <b>Lo compré: restar la plata</b></label><div class="grid g2">' + (cuentaOpts(lastCuenta()) || '<span class="small muted">Configurá Capital para elegir la cuenta.</span>') + '</div>' : '') + '<button class="btn-good">Cargar ' + rows.length + ' producto' + (rows.length === 1 ? '' : 's') + ' al stock</button></form>'; };
  let LR = [];
  const totPrev = () => { const f = A.$('#invListaForm'), el = A.$('#invListaTot'); if (!f || !el) return; let ars = 0, u = 0; LR.forEach((r, i) => { if (r.del) return; const q = Math.max(1, Math.round(A.num(f.elements['q' + i].value) || 1)), k = A.num(f.elements['k' + i].value) || 0; u += q; ars += q * k * (f.elements['m' + i].value === 'USD' ? rate() : 1); }); el.innerHTML = '<b>' + u + ' unidades</b> · pagaste en total <b>' + A.ars(ars) + '</b>'; };
  document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-act="inv-lista"],[data-act="inv-lista-ver"],[data-act="inv-lista-del"],[data-act="inv-lista-mult"]'); if (!b) return; ev.preventDefault();
    if (b.dataset.act === 'inv-lista-mult') { const f = A.$('#invListaForm'), m = A.num(A.$('#invMult').value) || 2; LR.forEach((r, i) => { if (r.del || !f.elements['k' + i]) return; const k = A.num(f.elements['k' + i].value); if (k > 0) f.elements['v' + i].value = M.r2(k * m); }); return; }
    if (b.dataset.act === 'inv-lista') A.invLista();
    else if (b.dataset.act === 'inv-lista-ver') { LR = A.parseLista(A.$('#invListaTxt').value); A.$('#invListaPrev').innerHTML = prevHtml(LR); totPrev(); }
    else { const i = Number(b.dataset.i); LR[i].del = true; b.closest('tr').remove(); totPrev(); } });
  document.addEventListener('input', (ev) => { if (ev.target.form && ev.target.form.id === 'invListaForm') totPrev(); });
  document.addEventListener('submit', (ev) => { const f = ev.target; if (f.id !== 'invListaForm') return; ev.preventDefault();
    A.act(async () => { const next = A.clone(A.db), e = f.elements, compra = e.compraOn && e.compraOn.checked, cuenta = e.compraCuenta && e.compraCuenta.value, out = []; let totArs = 0;
      LR.forEach((r, i) => { if (r.del) return; const name = e['n' + i].value.trim(); if (!name) return; const q = Math.max(1, Math.round(A.num(e['q' + i].value) || 1)), k = A.num(e['k' + i].value) || 0, v = A.num(e['v' + i].value) || 0, mon = e['m' + i].value, cat = e['c' + i].value;
        let it = (next.inventory || []).find((x) => String(x.name + (x.spec ? ' ' + x.spec : '')).trim().toLowerCase() === name.toLowerCase() || String(x.name).trim().toLowerCase() === name.toLowerCase());
        if (it) { it.stock = (Number(it.stock) || 0) + q; if (k > 0) it.costo = k; if (v > 0) it.venta = v; A.stockMove(next, it, q, compra ? 'Compra de stock (lista)' : 'Ingreso (lista)'); }
        else { it = { id: A.uid(), name, spec: '', cat, moneda: mon, costo: k, venta: v, stock: q, createdAt: new Date().toISOString() }; next.inventory.push(it); A.stockMove(next, it, q, 'Alta (lista)'); }
        out.push(q + ' × ' + name); const pagado = M.r2(q * k); if (compra && pagado > 0) { registrarCompra(next, it, q, pagado, cuenta); } });
      if (!out.length) throw Error('No hay productos para cargar.');
      if (totArs > 0 && A.deudaNueva) A.deudaNueva(next, 'Yo (mi sueldo)', M.r2(totArs), 'Compra de stock: ' + out.length + ' productos');
      await A.saveDb(next, 'Stock cargado por lista: ' + out.join(', ')); A.closeModal(); A.render(); }, 'Stock cargado.'); });
  /* Lo que vale tu stock y lo que te puede quedar si lo vendés todo al precio cargado. */
  A.stockValor = () => { const r = rate(); let costo = 0, venta = 0, u = 0, sinPrecio = 0; const porCat = {}; (A.db.inventory || []).forEach((it) => { const q = Math.max(0, Number(it.stock) || 0); if (!q || it.personal) return; const k = it.moneda === 'ARS' ? 1 : r, c = q * (Number(it.costo) || 0) * k, v = q * (Number(it.venta) || 0) * k; u += q; costo += c; venta += v; if (!(Number(it.venta) > 0)) sinPrecio += q; const g = porCat[it.cat || 'Otro'] || (porCat[it.cat || 'Otro'] = { u: 0, costo: 0, venta: 0 }); g.u += q; g.costo += c; g.venta += v; }); return { u, costo: M.r2(costo), venta: M.r2(venta), ganancia: M.r2(venta - costo), margen: venta > 0 ? Math.round((venta - costo) / venta * 100) : 0, sinPrecio, porCat }; };
  A.stockValorCard = () => { if (A.can && !A.can('finanzas')) return ''; const v = A.stockValor(); if (!v.u) return ''; const box = (l, n, s, cls) => '<div class="kpi"><div class="lbl">' + l + '</div><div class="num ' + (cls || '') + '">' + A.ars(n) + '</div><div class="small muted">' + s + '</div></div>';
    return '<div class="kpis fin-only" style="margin-bottom:14px">' + box('Tu stock vale', v.costo, v.u + ' unidades, a lo que te costaron') + box('Si lo vendés todo', v.venta, 'a tu precio de venta' + (v.sinPrecio ? ' · ' + v.sinPrecio + ' sin precio' : '')) + box('Ganancia posible', v.ganancia, 'margen ' + v.margen + '%', 'good') + '</div>' +
      (Object.keys(v.porCat).length > 1 ? '<details class="fin-only" style="margin:-4px 0 14px"><summary class="small strong">Ver por categoría</summary><div class="table-wrap" style="margin-top:8px"><table class="table"><thead><tr><th>Categoría</th><th class="num">Unidades</th><th class="num">Vale (costo)</th><th class="num">Si lo vendés</th><th class="num">Ganancia posible</th></tr></thead><tbody>' + Object.entries(v.porCat).sort((a, b) => b[1].costo - a[1].costo).map(([k, g]) => '<tr><td>' + esc(k) + '</td><td class="num">' + g.u + '</td><td class="num">' + A.ars(g.costo) + '</td><td class="num">' + A.ars(g.venta) + '</td><td class="num strong good">' + A.ars(g.venta - g.costo) + '</td></tr>').join('') + '</tbody></table></div></details>' : ''); };
  if (A.registerWidget) A.registerWidget('stockValor', { t: 'Valor del stock y ganancia posible', s: 4, fn: () => { const v = A.stockValor(); return '<div class="card-head"><h2>Tu stock</h2><div class="spacer"></div><a class="small" href="#inventario">Ver</a></div><div class="sum-line"><span>Vale (costo)</span><b>' + A.ars(v.costo) + '</b></div><div class="sum-line"><span>Si lo vendés todo</span><b>' + A.ars(v.venta) + '</b></div><div class="sum-line"><span>Ganancia posible</span><b class="good">' + A.ars(v.ganancia) + '</b></div><div class="tiny muted">' + v.u + ' unidades · margen ' + v.margen + '%</div>'; } }, true);
  /* Productos con stock y precio que todavía no se ven en la página ni en el cotizador. */
  const pendientes = () => (A.db.inventory || []).filter((it) => Number(it.stock) > 0 && Number(it.venta) > 0 && !enPagina(it) && it.source !== 'Plan canje');
  A.pubPendAviso = () => { if (!(A.isAdmin && A.isAdmin())) return ''; const l = pendientes(); if (!l.length) return ''; return '<div class="note" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span><b>' + l.length + ' producto' + (l.length === 1 ? '' : 's') + ' con stock no se ve' + (l.length === 1 ? '' : 'n') + ' en la página ni en el cotizador:</b> ' + esc(l.slice(0, 4).map((x) => x.name + (x.spec ? ' ' + x.spec : '')).join(', ')) + (l.length > 4 ? ' y ' + (l.length - 4) + ' más' : '') + '.</span><button class="btn-brand btn-sm" data-act="pub-todos">Publicar ' + (l.length === 1 ? 'este' : 'todos') + '</button></div>'; };
  document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-act="pub-todos"]'); if (!b) return; ev.preventDefault(); A.act(async () => { const next = A.clone(A.db), ids = new Set(pendientes().map((x) => x.id)); let n = 0; next.inventory.filter((it) => ids.has(it.id)).forEach((it) => { publicar(next, it, true); n++; }); await A.saveDb(next, 'Publicados en la página: ' + n + ' productos del inventario'); A.render(); }, 'Listo: ya se ven en la página y en el cotizador.'); });
})();
