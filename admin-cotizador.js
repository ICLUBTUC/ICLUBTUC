/* ICLUB · Cotizador rápido (lo uso YO para cotizarle al cliente por WhatsApp).
   Izquierda: carga en pocos campos (con costos y ganancia: solo lo veo yo).
   Derecha: la ficha 1080×1920 que recibe el cliente, sin costos, recargos ni márgenes.
   Un botón principal: "Enviar al cliente" (en el celu comparte la imagen + el texto; en la compu descarga la imagen y abre su WhatsApp).
   Historial en db.cotizaciones = [{ id, at, f, name, phone, estado, hist:[{at,estado}], hasta, data, resumen }]. */
(function () {
  'use strict';
  const A = window.ICA, M = window.ICLUBMetrics; const { esc } = A; const ui = A.ui;
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const ars = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-AR');
  const usdT = (n) => 'USD ' + Math.round(Number(n) || 0).toLocaleString('es-AR');
  const ESTADOS = ['Usado premium', 'Usado', 'Nuevo sellado', 'Reacondicionado', 'Exhibición'];
  const GARANTIAS = ['Garantía iCLUB 1 mes', 'Garantía iCLUB 3 meses', 'Garantía iCLUB 6 meses', 'Garantía oficial 1 año', 'Sin garantía (no se muestra)'];
  const EST = { enviada: ['Enviada', 'brand'], respondio: ['Respondió', 'warn'], vendida: ['Vendida', 'good'], perdida: ['Perdida', 'muted'] };
  /* Recargo por cantidad de cuotas (⚙️ Recargos). Por defecto: 1 cuota +10%, 2 cuotas +20%, el resto +95% (el coeficiente 1,95 de siempre). */
  const DEF_REC = { 1: 10, 2: 20, 3: 95, 4: 95, 5: 95, 6: 95, 7: 95, 8: 95, 9: 95, 10: 95, 11: 95, 12: 95 };
  const cqT = (n) => (Number(n) === 1 ? '1 cuota' : n + ' cuotas');
  const REDONDEOS = [[0, 'Sin redondeo'], [500, 'A $500'], [1000, 'A $1.000'], [5000, 'A $5.000']];
  /* Una sola cuenta para la cuota: la usan el cotizador y Registrar venta. */
  A.cotCuota = (saldo, n, pct, red) => { red = Number(red) || 0; let c = saldo * (1 + (Number(pct) || 0) / 100) / n; c = red ? Math.ceil(c / red) * red : Math.round(c); const tot = c * n, ns = n * 4, r5 = Math.min(red || 0, 500); let sm = tot / ns; sm = r5 ? Math.ceil(sm / r5) * r5 : Math.round(sm); return { cuota: c, total: tot, ns, sem: sm }; };
  A.cotCfg = () => { const s = (A.db && A.db.settings) || {}, c = s.cot || {}, aj = {}; Object.keys(s.recargos || {}).forEach((n) => { const v = s.recargos[n]; if (v !== '' && v != null && Number.isFinite(Number(v))) aj[n] = Number(v); }); return { rec: Object.assign({}, aj, DEF_REC, c.rec || {}), ofrecer: Array.isArray(c.ofrecer) && c.ofrecer.length ? c.ofrecer.map(Number) : [3, 6, 9, 12], redondeo: c.redondeo != null ? Number(c.redondeo) : 500 }; };
  A.cotRecargo = (costo) => { const c = Number(costo) || 0; return c < 500 ? 50 : c < 800 ? 70 : 90; };
  const eqVacio = () => ({ inv: '', modelo: '', cap: '', color: '', bat: '', estado: 'Usado premium', gar: 'Garantía iCLUB 1 mes', costo: '', precio: '', det: false });
  /* Cargador original recomendado: se ofrece aparte, con su precio (por defecto $135.000). */
  const CARG_DEF = () => { const c = ((A.db && A.db.settings) || {}).cot || {}; return A.num(c.cargMonto) > 0 ? A.num(c.cargMonto) : 135000; };
  const cargOn = (q) => q.cargador !== false && A.num(q.cargMonto) > 0;
  const nuevo = () => { const c = A.cotCfg(); return { id: null, name: '', phone: '', rate: A.rate(), rec: Object.assign({}, c.rec), horas: 48, presu: '', planes: c.ofrecer.slice(), redondeo: c.redondeo, verContado: true, semanal: true, cargador: true, cargMonto: String(CARG_DEF()), manual: {}, canje: { desc: '', val: '', cur: 'ARS' }, entrega: '', eqs: [eqVacio()], reco: 0, creada: new Date().toISOString(), opts: false }; };
  /* Cotizaciones guardadas con la versión anterior: recargo a mano → precio fijo. */
  const migrar = (q) => { if (q.cargMonto == null) q.cargMonto = String(CARG_DEF()); (q.eqs || []).forEach((e) => { if (e.precio == null) e.precio = e.recManual && e.rec !== '' && e.rec != null ? String(r2(A.num(e.costo) + A.num(e.rec))) : ''; }); if (q.canje && q.canje.on === false) q.canje = { desc: '', val: '', cur: q.canje.cur || 'ARS' };
    /* Versión con coeficiente único: se respeta el mismo recargo para todas las cuotas, así los montos no cambian. */
    if (!q.rec) { const pc = q.coef != null ? r2((Number(q.coef) - 1) * 100) : null; q.rec = pc != null ? Object.fromEntries(Object.keys(DEF_REC).map((n) => [n, pc])) : Object.assign({}, A.cotCfg().rec); }
    if (typeof q.redondeo === 'boolean' || q.redondeo == null) q.redondeo = q.redondeo === false ? 0 : 500; if (q.verContado == null) q.verContado = true; if (q.semanal == null) q.semanal = true; if (!q.manual) q.manual = {}; delete q.coef; return q; };
  const draft = () => { if (!ui.cot) ui.cot = nuevo(); else migrar(ui.cot); return ui.cot; };
  const list = () => A.db.cotizaciones || [];
  const d10 = (x) => String(x || '').replace(/\D/g, '').slice(-10);

  /* ---------- Cálculo ---------- */
  A.cotCalc = (q) => {
    const rate = Number(q.rate) || A.rate(), recT = Object.assign({}, A.cotCfg().rec, q.rec || {}), red = Number(q.redondeo) || 0, man = q.manual || {}, cv = A.num(q.canje && q.canje.val), canjeArs = cv > 0 ? (q.canje.cur === 'USD' ? cv * rate : cv) : 0, entrega = A.num(q.entrega) || 0, presu = A.num(q.presu) || 0;
    const planes = (q.planes || []).map(Number).filter((n) => n >= 1 && n <= 12).sort((a, b) => a - b);
    const eqs = (q.eqs || []).map((e, idx) => Object.assign({}, e, { idx })).filter((e) => String(e.modelo || '').trim() || A.num(e.costo) > 0).map((e) => {
      const costo = A.num(e.costo) || 0, auto = r2(costo + A.cotRecargo(costo)), usdEq = String(e.precio || '').trim() !== '' ? r2(A.num(e.precio)) : auto, rec = r2(usdEq - costo);
      /* Accesorios que van con el equipo (cargador original, funda, templado…): suman su precio de venta y su costo. */
      const accL = (e.acc || []).map((a) => { const it = (A.db.inventory || []).find((x) => x.id === a.id); if (!it) return null; const q = Math.max(1, Math.round(Number(a.qty) || 1)), enU = (v) => (it.moneda === 'ARS' ? (Number(v) || 0) / rate : Number(v) || 0), vU = Number(it.venta) > 0 ? enU(it.venta) : enU(it.costo) * 2; return { id: it.id, name: it.name + (it.spec ? ' ' + it.spec : ''), qty: q, usd: r2(vU * q), costoUsd: r2(enU(it.costo) * q) }; }).filter(Boolean);
      const accUsd = r2(accL.reduce((t, a) => t + a.usd, 0)), accCostoUsd = r2(accL.reduce((t, a) => t + a.costoUsd, 0)), usd = r2(usdEq + accUsd), contado = Math.round(usd * rate), saldo = Math.max(0, contado - canjeArs - entrega);
      const cuotas = saldo > 0 ? planes.map((n) => { const pct = Number(recT[n]) || 0, m = A.num(man[e.idx + '-' + n]); let { cuota: c } = A.cotCuota(saldo, n, pct, red); if (m > 0) c = m; const tot = c * n, ns = n * 4, r5 = Math.min(red, 500); let sm = tot / ns; sm = r5 ? Math.ceil(sm / r5) * r5 : Math.round(sm); return { n, pct, cuota: c, total: tot, man: m > 0, ns, sem: sm }; }) : [];
      let cerca = null; if (presu > 0 && cuotas.length) cerca = cuotas.reduce((b, x) => Math.abs(x.cuota - presu) < Math.abs(b.cuota - presu) ? x : b).n;
      const principal = cerca || (cuotas.find((x) => x.n === 6) || cuotas[Math.floor((cuotas.length - 1) / 2)] || {}).n || null;
      const costoArs = Math.round((costo + accCostoUsd) * rate), pl = cuotas.find((x) => x.n === principal);
      return Object.assign(e, { costo, auto, rec, usd, usdEq, accL, accUsd, contado, saldo, cuotas, cerca, principal, costoArs, ganContado: contado - costoArs, ganFin: pl ? Math.round(pl.total + canjeArs + entrega - costoArs) : 0, reco: e.idx === Number(q.reco) });
    });
    return { rate, rec: recT, canjeArs, entrega, presu, planes, eqs };
  };
  const hastaDe = (q) => new Date(new Date(q.creada || Date.now()).getTime() + (Number(q.horas) || 48) * 36e5);
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const fHasta = (d) => DIAS[d.getDay()] + ' ' + d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) + ' a las ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' h';
  const nombreEq = (e) => [String(e.modelo || '').trim(), String(e.cap || '').trim()].filter(Boolean).join(' ');
  const batTxt = (e) => String(e.bat == null ? '' : e.bat).replace('%', '').trim();
  const biz = () => Object.assign({ wa: '', ig: '' }, (A.db.settings && A.db.settings.biz) || {});
  const asis = (e) => /AS IS|sin garant/i.test(e.gar || '');

  /* ---------- Texto para WhatsApp (sin costos) ---------- */
  /* Cuotas con tarjeta: la misma tabla de Ajustes → Cuotas con tarjeta de crédito, sobre lo que queda por pagar. */
  const tarjetaDe = (monto) => { const t = (A.ajTarjeta ? A.ajTarjeta() : (A.db.settings && A.db.settings.tarjeta)) || {}; return Object.keys(t).map(Number).filter((n) => n >= 1 && A.pct(t[n]) > 0).sort((a, b) => a - b).map((n) => ({ n, cuota: Math.ceil(monto * (1 + A.pct(t[n]) / 100) / n / 100) * 100 })); };
  A.cotTarjeta = tarjetaDe;
  /* Texto para WhatsApp: sin emojis (algunos teléfonos los muestran como "?") y cada forma de pago en su propia línea. */
  A.cotTexto = (q) => {
    const k = A.cotCalc(q), b = biz(), nom = A.first(q.name || ''), L = ['Hola' + (nom ? ' ' + nom : '') + '! Te paso la cotización de *iCLUB*.', ''];
    if (k.canjeArs > 0) L.push('Tomamos tu *' + (q.canje.desc || 'equipo') + '* en *' + ars(k.canjeArs) + '*.');
    if (k.entrega > 0) L.push('Entregás *' + ars(k.entrega) + '* al comprar.');
    if (k.canjeArs > 0 || k.entrega > 0) L.push('');
    const sem = q.semanal !== false;
    const linea = (c) => '- ' + (c.n === 1 ? 'En *1 cuota*: pagás *' + ars(c.cuota) + '* el mes que viene' : 'En *' + c.n + ' cuotas mensuales* de *' + ars(c.cuota) + '*') + (sem ? ' (o en ' + c.ns + ' cuotas semanales de ' + ars(c.sem) + ')' : '');
    k.eqs.forEach((e) => {
      L.push('*' + nombreEq(e) + '*' + (e.reco ? ' (te lo recomiendo)' : ''));
      const det = [batTxt(e) ? 'Batería ' + batTxt(e) + '%' : '', e.estado, asis(e) ? '' : e.gar].filter(Boolean).join(' · '); if (det) L.push(det);
      if ((e.accL || []).length) L.push('Incluye: ' + e.accL.map((a) => (a.qty > 1 ? a.qty + ' ' : '') + a.name).join(', '));
      if (q.verContado !== false || !e.cuotas.length) L.push('Precio de contado: *' + usdT(e.usd) + '* (' + ars(e.contado) + ')');
      if ((k.canjeArs > 0 || k.entrega > 0) && e.saldo > 0) L.push('Te queda por pagar: *' + ars(e.saldo) + '*');
      if (e.cuotas.length) { const mc = e.cuotas.find((c) => c.n === e.principal) || e.cuotas[0];
        L.push('', (k.entrega > 0 || k.canjeArs > 0 ? 'Y el resto lo pagás así:' : 'Formas de pago:'));
        e.cuotas.slice().sort((a, b) => a.n - b.n).forEach((c) => L.push(linea(c))); }
      if (q.tarjeta && e.saldo > 0) { const tj = tarjetaDe(e.saldo); if (tj.length) { L.push('', 'Con tarjeta de crédito:'); tj.forEach((t) => L.push('- ' + (t.n === 1 ? '1 pago' : t.n + ' cuotas') + ' de ' + ars(t.cuota))); } }
      L.push('');
    });
    if (cargOn(q)) L.push('*Te recomendamos sumar el cargador original* por *' + ars(A.num(q.cargMonto)) + '* más: con el cargador original la garantía de tu equipo es más amplia. Si no lo sumás, te regalamos un cargador certificado.', '');
    L.push('Todos nuestros equipos están testeados' + (k.eqs.some((e) => !asis(e)) ? ' y tienen garantía iCLUB' : '') + '.');
    L.push('Precio válido hasta el ' + fHasta(hastaDe(q)) + '.');
    L.push('Los pesos están calculados con el dólar a ' + ars(k.rate) + '. Si el dólar cambia, cambia el precio en pesos.');
    if (b.wa || b.ig) L.push('', [b.ig ? 'Instagram: ' + b.ig : '', b.wa ? 'WhatsApp: ' + b.wa : ''].filter(Boolean).join(' · '));
    return L.join('\n');
  };

  /* ---------- Ficha 1080×1920 (canvas) ---------- */
  const FONT = "-apple-system,'SF Pro Display','Helvetica Neue','Segoe UI','Inter',system-ui,Roboto,Arial,sans-serif,'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji'";
  const rr = (g, x, y, w, h, r) => { r = Math.min(r, h / 2, w / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const setF = (g, size, weight) => { g.font = (weight || 400) + ' ' + Math.round(size) + 'px ' + FONT; };
  const fitSize = (g, txt, max, size, weight) => { let s = size; setF(g, s, weight); while (s > 14 && g.measureText(txt).width > max) { s -= 2; setF(g, s, weight); } return s; };
  const T = (g, txt, x, y, size, color, weight, align, max) => { const s = max ? fitSize(g, txt, max, size, weight) : size; setF(g, s, weight); g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.fillText(txt, x, y); return g.measureText(txt).width; };
  const pill = (g, txt, x, y, size, fg, bg, bd, wt) => { setF(g, size, wt || 600); const w = g.measureText(txt).width + size * 1.3, h = size * 1.9; g.fillStyle = bg; rr(g, x, y, w, h, h / 2); g.fill(); if (bd) { g.strokeStyle = bd; g.lineWidth = 2; g.stroke(); } g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, x + size * 0.65, y + h / 2 + 1); g.textBaseline = 'alphabetic'; return w; };
  const pills = (g, items, x, y, size, maxW, gap, wt) => { let cx = x, cy = y; const h = size * 1.9; items.forEach((it) => { setF(g, size, wt || 600); const w = g.measureText(it[0]).width + size * 1.3; if (cx + w > x + maxW && cx > x) { cx = x; cy += h + gap; } pill(g, it[0], cx, cy, size, it[1], it[2], it[3], wt); cx += w + gap; }); return cy + h - y; };
  const pillsAlto = (g, items, size, maxW, gap, wt) => { if (!items.length) return 0; let cx = 0, rows = 1; items.forEach((it) => { setF(g, size, wt || 600); const w = g.measureText(it[0]).width + size * 1.3; if (cx + w > maxW && cx > 0) { cx = 0; rows++; } cx += w + gap; }); return rows * size * 1.9 + (rows - 1) * gap; };
  const logo = (g, x, y, s) => { g.fillStyle = '#0a84ff'; rr(g, x, y, s, s, s * 0.26); g.fill(); g.fillStyle = '#fff'; rr(g, x + s * 0.42, y + s * 0.25, s * 0.16, s * 0.5, s * 0.06); g.fill(); setF(g, s * 0.74, 600); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#1d1d1f'; g.fillText('i', x + s * 1.25, y + s * 0.54); const iw = g.measureText('i').width; g.fillStyle = '#1d1d1f'; g.fillText('CLUB', x + s * 1.25 + iw + 2, y + s * 0.54); const w = g.measureText('CLUB').width; g.textBaseline = 'alphabetic'; return s * 1.25 + iw + 2 + w; };
  A.cotDibujar = (cv, q) => {
    /* Ficha blanca, limpia, estilo Apple: tipografía fina, grises suaves y un solo color de acento. */
    const W = 1080, H = 1920, P = 64, g = cv.getContext('2d'); cv.width = W; cv.height = H; const k = A.cotCalc(q), b = biz(), hayCanje = k.canjeArs > 0 || k.entrega > 0, verCont = q.verContado !== false;
    const INK = '#1d1d1f', GR = '#6e6e73', SOFT = '#f5f5f7', LINE = '#d2d2d7', ACC = '#0071e3';
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    /* Cabecera */
    logo(g, P, 64, 76); const tag = 'Usados testeados'; setF(g, 26, 500); const tw = g.measureText(tag).width + 26 * 1.3; pill(g, tag, W - P - tw, 78, 26, INK, SOFT, null, 500);
    let y = 262; const nom = A.first(q.name || ''); T(g, 'Hola' + (nom ? ' ' + nom : ''), P, y, 80, INK, 600, 'left', W - 2 * P); y += 58; T(g, 'Tu cotización · ' + new Date(q.creada || Date.now()).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }), P, y, 34, GR, 300, 'left', W - 2 * P); y += 50;
    if (k.canjeArs > 0) { const t = 'Tomamos tu ' + (q.canje.desc || 'equipo') + ' en ' + ars(k.canjeArs); g.fillStyle = SOFT; rr(g, P, y, W - 2 * P, 92, 30); g.fill(); T(g, t, W / 2, y + 58, 34, '#248a3d', 500, 'center', W - 2 * P - 48); y += 118; }
    const cg = cargOn(q), foot = 352 + (cg ? 250 : 0), n = k.eqs.length, gap = 26, iw0 = W - 2 * P - 88, sem = q.semanal !== false;
    if (n === 1) k.eqs[0].reco = false; /* con un solo equipo no hace falta marcar el recomendado */
    const chips = (e) => lvl >= 2 ? [] : [batTxt(e) ? ['Batería ' + batTxt(e) + '%', INK, '#fff', LINE] : null, e.estado ? [e.estado, INK, '#fff', LINE] : null, e.gar && !asis(e) ? [e.gar.replace('Garantía iCLUB', 'Garantía'), INK, '#fff', LINE] : null].concat((e.accL || []).map((a) => ['+ ' + (a.qty > 1 ? a.qty + ' ' : '') + a.name, ACC, '#fff', '#b3d4ff'])).filter(Boolean);
    const mainDe = (e) => e.cuotas.find((c) => c.n === e.principal) || e.cuotas[0];
    let lvl = 0; const otrosDe = (e) => { if (lvl >= 1) return []; const m = mainDe(e); return e.cuotas.filter((c) => c !== m).map((c) => [cqT(c.n) + ' de ' + ars(c.cuota) + (sem ? '  ·  o ' + c.ns + ' semanas de ' + ars(c.sem) : ''), INK, '#fff', LINE]); };
    /* Título en grande: hasta 2 renglones; si es muy largo baja el tamaño (y como último recurso, 3 renglones). */
    const wrap = (txt, max, size) => { setF(g, size, 700); const words = String(txt).split(/\s+/).filter(Boolean), lines = []; let cur = ''; words.forEach((w) => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width <= max || !cur) cur = t; else { lines.push(cur); cur = w; } }); if (cur) lines.push(cur); return lines; };
    const titulo = (e, s, max) => { const txt = nombreEq(e) || 'Equipo'; for (let z = 76; z >= 40; z -= 2) { const l = wrap(txt, max, z * s); if (l.length <= 2) return { l, z: z * s }; } const z = 40 * s; return { l: wrap(txt, max, z).slice(0, 3), z }; };
    const bloque = (e, s) => { const m = mainDe(e); if (!m) return 170 * s; return (k.entrega > 0 ? 176 : 168) * s + (sem ? 52 * s : 0) + (verCont ? 56 * s : 0); };
    const alto = (e, s) => { const tt = titulo(e, s, (e.reco ? iw0 - 290 * s : iw0)); let h = 44 * s + tt.l.length * tt.z * 1.08 + 26 * s + pillsAlto(g, chips(e), 28 * s, iw0, 10 * s, 500) + 34 * s + bloque(e, s); if (hayCanje && e.saldo > 0 && k.canjeArs > 0) h += 50 * s; const o = otrosDe(e); if (o.length) h += 40 * s + 22 * s + pillsAlto(g, o, 28 * s, iw0, 12 * s, 400); return h + 40 * s; };
    const avail = H - foot - y - gap * Math.max(0, n - 1); /* Si no entra: primero achica; con muchos equipos saca "otras opciones" y después las etiquetas, antes de achicar de más. */
    let s = 1.12; const cabe = (z) => k.eqs.reduce((a, e) => a + alto(e, z), 0) <= avail; for (lvl = 0; lvl <= 2; lvl++) { s = n === 1 ? 1.12 : 1; while (!cabe(s) && s > 0.72) s -= 0.02; if (cabe(s)) break; } if (lvl > 2) { lvl = 2; while (!cabe(s) && s > 0.45) s -= 0.02; }
    if (!n) T(g, 'Cargá un equipo y acá ves la ficha', W / 2, y + 240, 40, '#a1a1a6', 300, 'center');
    const sobra = n ? Math.max(0, avail - k.eqs.reduce((a, e) => a + alto(e, s), 0)) : 0; y += Math.min(sobra / 2, 110);
    k.eqs.forEach((e) => {
      const x = P, w = W - 2 * P, ch = alto(e, s), ix = x + 44, iw = w - 88;
      g.fillStyle = SOFT; rr(g, x, y, w, ch, 44 * s); g.fill(); if (e.reco) { g.lineWidth = 4; g.strokeStyle = ACC; rr(g, x, y, w, ch, 44 * s); g.stroke(); }
      if (e.reco) { setF(g, 24 * s, 600); const bt = 'Recomendado', bw = g.measureText(bt).width + 44 * s, bh = 50 * s; g.fillStyle = ACC; rr(g, x + w - bw - 32 * s, y + 32 * s, bw, bh, bh / 2); g.fill(); T(g, bt, x + w - bw / 2 - 32 * s, y + 32 * s + bh * 0.66, 24 * s, '#fff', 600, 'center'); }
      const tt = titulo(e, s, e.reco ? iw - 290 * s : iw); let yy = y + 44 * s;
      tt.l.forEach((ln) => { yy += tt.z * 1.08; setF(g, tt.z, 700); g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(ln, ix, yy - tt.z * 0.16); });
      yy += 26 * s; yy += pillsAlto(g, chips(e), 28 * s, iw, 10 * s, 500) ? pills(g, chips(e), ix, yy, 28 * s, iw, 10 * s, 500) : 0; yy += 34 * s;
      const m = mainDe(e);
      if (m) {
        if (k.entrega > 0) { const half = iw / 2 - 20, rx = ix + iw / 2 + 20;
          T(g, 'Entregás', ix, yy + 30 * s, 30 * s, GR, 500); T(g, ars(k.entrega), ix, yy + 118 * s, 84 * s, INK, 700, 'left', half);
          g.strokeStyle = LINE; g.lineWidth = 2; g.beginPath(); g.moveTo(ix + iw / 2, yy + 6 * s); g.lineTo(ix + iw / 2, yy + 150 * s); g.stroke();
          T(g, 'y ' + cqT(m.n) + ' de', rx, yy + 30 * s, 30 * s, GR, 500, 'left', half); T(g, ars(m.cuota), rx, yy + 118 * s, 84 * s, ACC, 700, 'left', half); yy += 176 * s; }
        else { T(g, cqT(m.n) + ' de', ix, yy + 30 * s, 32 * s, GR, 500); T(g, ars(m.cuota), ix, yy + 128 * s, 100 * s, ACC, 700, 'left', iw); yy += 168 * s; }
        if (sem) { T(g, 'o ' + m.ns + ' pagos semanales de ' + ars(m.sem), ix, yy + 22 * s, 36 * s, INK, 500, 'left', iw); yy += 52 * s; }
        if (verCont) { T(g, 'Contado ' + usdT(e.usd) + '  ·  ' + ars(e.contado), ix, yy + 34 * s, 30 * s, GR, 400, 'left', iw); yy += 56 * s; }
      } else { T(g, 'Precio de contado', ix, yy + 30 * s, 30 * s, GR, 500); T(g, usdT(e.usd), ix, yy + 118 * s, 84 * s, INK, 700, 'left', iw / 2); T(g, ars(e.contado), ix + iw / 2, yy + 118 * s, 44 * s, GR, 400, 'left', iw / 2); yy += 170 * s; }
      if (hayCanje && e.saldo > 0 && k.canjeArs > 0) { T(g, 'Con tu ' + (q.canje.desc || 'equipo') + ' te queda un saldo de ' + ars(e.saldo), ix, yy + 30 * s, 30 * s, '#248a3d', 500, 'left', iw); yy += 50 * s; }
      const o = otrosDe(e); if (o.length) { yy += 40 * s; T(g, 'Otras opciones', ix, yy, 24 * s, GR, 500); yy += 22 * s; pills(g, o, ix, yy, 28 * s, iw, 12 * s, 400); }
      y += ch + gap;
    });
    /* Pie */
    let fy = H - foot + 40;
    if (cg) { const by = H - foot + 6, bh = 224, bx = P, bw = W - 2 * P;
      g.fillStyle = '#f2f8ff'; rr(g, bx, by, bw, bh, 36); g.fill(); g.lineWidth = 3; g.strokeStyle = ACC; rr(g, bx, by, bw, bh, 36); g.stroke();
      setF(g, 22, 700); const et = 'RECOMENDADO', ew = g.measureText(et).width + 34; g.fillStyle = ACC; rr(g, bx + 36, by + 26, ew, 38, 19); g.fill(); T(g, et, bx + 36 + ew / 2, by + 52, 22, '#fff', 700, 'center');
      T(g, '+ ' + ars(A.num(q.cargMonto)), bx + bw - 36, by + 58, 40, ACC, 700, 'right');
      T(g, 'Sumá el cargador original', bx + 36, by + 108, 38, INK, 650, 'left', bw - 72);
      T(g, 'Con el cargador original tu equipo tiene una garantía más amplia.', bx + 36, by + 152, 28, GR, 400, 'left', bw - 72);
      T(g, 'Si no lo sumás, te regalamos un cargador certificado.', bx + 36, by + 192, 28, GR, 400, 'left', bw - 72);
      fy = by + bh + 58; }
    T(g, 'Cotizado con el dólar a ' + ars(k.rate) + '.', W / 2, fy, 30, INK, 600, 'center', W - 2 * P); fy += 38; T(g, 'Si el dólar cambia, cambia el valor de esta cotización.', W / 2, fy, 26, GR, 400, 'center', W - 2 * P); fy += 12;
    const badges = [['✓ Testeado', INK, '#fff', LINE]].concat(k.eqs.some((e) => !asis(e)) ? [['Garantía iCLUB', INK, '#fff', LINE]] : []).concat([['Válido hasta el ' + fHasta(hastaDe(q)), INK, '#fff', LINE]]);
    const anchoB = () => { setF(g, 26, 500); return badges.reduce((a, it) => a + g.measureText(it[0]).width + 26 * 1.3 + 12, -12); };
    if (anchoB() > W - 2 * P) badges[badges.length - 1][0] = 'Hasta ' + fHasta(hastaDe(q)).replace(/^\S+ /, '').replace(' a las', '');
    pills(g, badges, Math.max(P, (W - anchoB()) / 2), fy + 18, 26, W - 2 * P, 12, 500); fy += 18 + 50 + 46;
    g.strokeStyle = LINE; g.lineWidth = 2; g.beginPath(); g.moveTo(P, fy); g.lineTo(W - P, fy); g.stroke(); fy += 66;
    const contacto = [b.wa ? 'WhatsApp ' + b.wa : '', b.ig ? 'Instagram ' + b.ig : ''].filter(Boolean).join('     ·     '); T(g, contacto || 'iCLUB · Tucumán', W / 2, fy, 32, INK, 500, 'center', W - 2 * P);
    return cv;
  };

  /* ---------- Pantalla ---------- */
  const stock = () => (A.db.inventory || []).filter((x) => Number(x.stock) > 0 && !x.personal);
  const stockLbl = (x) => x.name + (x.spec ? ' · ' + x.spec : '') + ' · ' + (x.moneda === 'ARS' ? ars(x.costo) : 'USD ' + x.costo);
  const verCostos = () => !A.can || A.can('finanzas');
  const inp = (path, val, attrs) => '<input data-cot="' + path + '" value="' + esc(val == null ? '' : val) + '"' + (attrs || '') + '>';
  const sel = (path, opts, val) => '<select data-cot="' + path + '">' + opts.map((o) => '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
  const eqRow = (e, i, q) => '<div class="cq-eq' + (Number(q.reco) === i ? ' reco' : '') + '" data-i="' + i + '"><div class="cq-eq-main">' +
    '<button type="button" class="cq-star' + (Number(q.reco) === i ? ' on' : '') + '" data-act="cot-reco" data-i="' + i + '" title="Marcar como recomendado">★</button>' +
    '<label class="f cq-modelo">Equipo ' + (i + 1) + inp('eqs.' + i + '.modelo', e.modelo, ' list="cotStock" placeholder="Escribí o elegí del stock" autocomplete="off"') + '</label>' +
    (verCostos() ? '<label class="f cq-num">Costo USD' + inp('eqs.' + i + '.costo', e.costo, ' inputmode="decimal" placeholder="0"') + '</label>' : '') +
    '<label class="f cq-num">Precio USD' + inp('eqs.' + i + '.precio', e.precio, ' inputmode="decimal" placeholder="auto"') + '</label>' +
    '<button type="button" class="cq-more' + (e.det ? ' on' : '') + '" data-act="cot-det" data-i="' + i + '" title="Capacidad, batería, estado y garantía">' + (e.det ? 'Listo' : 'Detalles') + '</button>' + (q.eqs.length > 1 ? '<button type="button" class="cq-x" data-act="cot-quitar" data-i="' + i + '" title="Quitar">✕</button>' : '') + '</div>' +
    (e.det ? '<div class="cq-det"><label class="f">Capacidad' + inp('eqs.' + i + '.cap', e.cap, ' placeholder="128 GB"') + '</label><label class="f">Batería %' + inp('eqs.' + i + '.bat', e.bat, ' inputmode="numeric" placeholder="88"') + '</label><label class="f">Estado' + sel('eqs.' + i + '.estado', ESTADOS, e.estado) + '</label><label class="f">Garantía' + sel('eqs.' + i + '.gar', GARANTIAS, e.gar) + '</label></div>' : '<div class="cq-sum small muted" data-act="cot-det" data-i="' + i + '">' + esc([e.cap, batTxt(e) ? '🔋 ' + batTxt(e) + '%' : '', e.estado, e.gar].filter(Boolean).join(' · ')) + ' <u>cambiar</u></div>') +
    accRow(e, i) + '<div class="cq-out" data-out="' + i + '"></div></div>';
  /* Accesorios del stock para sumar al equipo (cargador original, cable, funda, templado…). */
  const accDisp = () => (A.db.inventory || []).filter((it) => Number(it.stock) > 0 && !it.personal && (/^accesorios$/i.test(it.cat || '') || (!(A.esCelular && A.esCelular(it)) && !/^(celulares|apple)$/i.test(it.cat || ''))));
  const accRow = (e, i) => { const l = e.acc || [], d = accDisp().filter((it) => !l.some((a) => a.id === it.id)), inv = A.db.inventory || [];
    return '<div class="cq-acc">' + l.map((a) => { const it = inv.find((x) => x.id === a.id); if (!it) return ''; const pv = Number(it.venta) > 0 ? A.money(it.venta, it.moneda === 'ARS' ? 'ARS' : 'USD') : 'sin precio'; return '<span class="cq-accc">' + (a.qty > 1 ? a.qty + ' × ' : '') + esc(it.name + (it.spec ? ' ' + it.spec : '')) + ' <small>' + pv + '</small><button type="button" data-act="cot-acc-del" data-i="' + i + '" data-id="' + esc(a.id) + '" aria-label="Sacar">✕</button></span>'; }).join('') +
      (d.length ? '<select class="cq-accsel" data-acc-i="' + i + '" aria-label="Sumar un accesorio"><option value="">+ Sumar accesorio (cargador, funda, templado…)</option>' + d.map((it) => '<option value="' + esc(it.id) + '">' + esc(it.name + (it.spec ? ' ' + it.spec : '')) + ' · ' + (Number(it.venta) > 0 ? A.money(it.venta, it.moneda === 'ARS' ? 'ARS' : 'USD') : 'sin precio') + ' · quedan ' + it.stock + '</option>').join('') + '</select>' : (l.length ? '' : '<span class="tiny muted">Cargá accesorios en Inventario para sumarlos acá.</span>')) + '</div>'; };
  const panelHtml = () => { const q = draft();
    return '<div class="card cq-panel">' +
      '<div class="cq-sec"><div class="cq-h"><b>1</b> Cliente</div><div class="cq-row"><label class="f grow">Nombre' + inp('name', q.name, ' list="cotClients" autocomplete="off" placeholder="Buscá un cliente o escribí el nombre"') + '</label><label class="f cq-tel">WhatsApp' + inp('phone', q.phone, ' inputmode="tel" placeholder="381…"') + '</label></div></div>' +
      '<div class="cq-sec"><div class="cq-h"><b>2</b> Equipos <small>hasta 3 · ★ = recomendado</small></div>' + q.eqs.map((e, i) => eqRow(e, i, q)).join('') + (q.eqs.length < 3 ? '<button type="button" class="cq-add" data-act="cot-agregar">+ Comparar con otro equipo</button>' : '') + '</div>' +
      /* Pago: a la vista solo lo que se usa siempre (adelanto y cuotas). Lo demás se abre cuando hace falta. */
      '<div class="cq-sec"><div class="cq-h"><b>3</b> Pago</div><div class="cq-row"><label class="f cq-num">Adelanto $' + inp('entrega', q.entrega, ' inputmode="decimal" placeholder="0"') + '</label><div class="cq-planes"><span class="small strong">Cuotas</span>' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => '<button type="button" data-act="cot-plan" data-n="' + n + '" class="' + (q.planes.includes(n) ? 'on' : '') + '" title="+' + esc((q.rec || {})[n]) + '%">' + n + '</button>').join('') + '</div></div>' +
      '<details class="cq-opts cq-o" data-o="canje"' + (q.oCanje || A.num(q.canje.val) > 0 ? ' open' : '') + '><summary>🔁 Le tomo un equipo (canje)' + (A.num(q.canje.val) > 0 ? ' · ' + esc(q.canje.desc || 'equipo') + ' ' + esc(q.canje.cur === 'USD' ? 'USD ' + q.canje.val : ars(A.num(q.canje.val))) : '') + '</summary><div class="cq-canje">' + inp('canje.desc', q.canje.desc, ' placeholder="¿Qué entrega? Ej: iPhone 11" aria-label="Qué entrega"') + inp('canje.val', q.canje.val, ' inputmode="decimal" placeholder="Le tomo…" aria-label="Valor de toma"') + sel('canje.cur', ['ARS', 'USD'], q.canje.cur) + '</div></details>' +
      '<details class="cq-opts cq-o" data-o="opts"' + (q.opts ? ' open' : '') + '><summary>⚙️ Más opciones · dólar ' + esc(ars(A.num(q.rate))) + (q.semanal !== false ? ' · con semanal' : '') + (q.verContado === false ? ' · sin contado' : '') + '</summary>' +
        '<div class="cq-grid4"><label class="f">Dólar del día' + inp('rate', q.rate, ' inputmode="decimal"') + '</label><label class="f">Puede pagar por mes $' + inp('presu', q.presu, ' inputmode="decimal" placeholder="opcional"') + '</label><label class="f cq-num">Válida (horas)' + inp('horas', q.horas, ' inputmode="numeric"') + '</label><label class="f">Redondear cuotas<select data-cot="redondeo">' + REDONDEOS.map((r) => '<option value="' + r[0] + '"' + (Number(q.redondeo) === r[0] ? ' selected' : '') + '>' + r[1] + '</option>').join('') + '</select></label></div>' +
        '<label class="check cq-vercont"><input type="checkbox" data-cot="cargador"' + (q.cargador !== false ? ' checked' : '') + '> Recomendar cargador original</label><label class="f cq-num">Cargador original $' + inp('cargMonto', q.cargMonto, ' inputmode="decimal" placeholder="135000"') + '</label><label class="check cq-vercont"><input type="checkbox" data-cot="semanal"' + (q.semanal !== false ? ' checked' : '') + '> Mostrar pago semanal</label><label class="check cq-vercont"><input type="checkbox" data-cot="verContado"' + (q.verContado !== false ? ' checked' : '') + '> Mostrar precio de contado</label><label class="check cq-vercont"><input type="checkbox" data-cot="tarjeta"' + (q.tarjeta ? ' checked' : '') + '> Mostrar cuotas con tarjeta (tabla de Ajustes)</label>' +
        '<div class="row-flex" style="gap:8px;align-items:center"><button type="button" class="btn-2 btn-sm" data-act="cot-recargos">⚙️ Recargos de cada cuota</button><span class="tiny muted">Tocá una cuota de la lista para escribir el monto a mano.</span></div></details></div>' +
      '<datalist id="cotClients">' + Object.entries(A.db.clients || {}).slice(0, 600).map(([ph, c]) => '<option value="' + esc(c.name || '') + '" data-ph="' + esc(ph) + '">' + esc(ph) + '</option>').join('') + '</datalist><datalist id="cotStock">' + stock().map((x) => '<option value="' + esc(stockLbl(x)) + '">').join('') + '</datalist></div>'; };
  /* Partes que cambian al escribir (sin redibujar los campos: no se pierde el foco). */
  const actualizar = () => { const q = draft(), k = A.cotCalc(q), vc = verCostos();
    q.eqs.forEach((e, i) => { const box = document.querySelector('[data-out="' + i + '"]'); if (!box) return; const c = k.eqs.find((x) => x.idx === i), pi = document.querySelector('[data-cot="eqs.' + i + '.precio"]'); if (pi) pi.placeholder = c ? 'auto: ' + c.auto : 'auto';
      box.innerHTML = c ? '<span class="cq-k"><i>Contado</i><b>' + usdT(c.usd) + '</b> ' + ars(c.contado) + '</span>' + (vc ? '<span class="cq-k cq-gan"><i>Ganás</i><b>' + ars(c.ganContado) + '</b>' + (c.cuotas.length ? ' · en ' + c.principal + ' cuotas ' + ars(c.ganFin) : '') + '</span>' : '') + (c.saldo !== c.contado ? '<span class="cq-k"><i>Saldo</i><b>' + ars(c.saldo) + '</b></span>' : '') +
        (c.cuotas.length ? '<span class="cq-cuotas">' + c.cuotas.map((x) => '<em role="button" tabindex="0" data-act="cot-editc" data-i="' + i + '" data-n="' + x.n + '" class="' + (x.n === c.cerca ? 'cerca' : x.n === c.principal ? 'pp' : '') + (x.man ? ' man' : '') + '" title="' + (x.man ? 'Monto a mano · tocá para cambiar' : '+' + x.pct + '% · tocá para cambiar el monto') + '">' + x.n + '× ' + ars(x.cuota) + (x.man ? ' ✎' : '') + (q.semanal !== false ? '<small> · ' + x.ns + ' sem. ' + ars(x.sem) + '</small>' : '') + '</em>').join('') + '</span>' : '') : '<span class="muted small">Escribí el equipo y el costo.</span>'; });
    const cv = A.$('#cotCanvas'); if (cv) { cancelAnimationFrame(actualizar._r); actualizar._r = requestAnimationFrame(() => A.cotDibujar(cv, q)); } };
  const histHtml = () => { const all = list().slice().sort((a, b) => String(b.at).localeCompare(String(a.at))), qf = String(ui.cotQ || '').toLowerCase(), ef = ui.cotEst || '', pend = A.cotPendientes();
    const rows = all.filter((c) => (!ef || c.estado === ef) && (!qf || (c.name + ' ' + c.phone + ' ' + c.resumen).toLowerCase().includes(qf)));
    return '<div class="card" style="margin-top:16px"><div class="cq-hist-h"><h2>Historial</h2>' + A.chip(all.length + '', 'muted') + '<div class="spacer"></div><input class="cot-buscar" data-act="cot-q" placeholder="Buscar cliente…" value="' + esc(ui.cotQ || '') + '"><select class="cot-filtro" data-act="cot-est"><option value="">Todas</option>' + Object.entries(EST).map(([k2, v]) => '<option value="' + k2 + '"' + (ef === k2 ? ' selected' : '') + '>' + v[0] + '</option>').join('') + '</select></div>' +
      (pend.length ? '<div class="fd-alerta bad">⏰ ' + pend.length + ' cotización' + (pend.length === 1 ? '' : 'es') + ' lleva' + (pend.length === 1 ? '' : 'n') + ' más de 2 días en "Enviada" sin respuesta. Escribiles para seguir la venta.</div>' : '') +
      '<div class="list">' + (rows.length ? rows.map((c) => { const late = pend.includes(c), e = EST[c.estado] || EST.enviada;
        return '<div class="item' + (late ? ' cot-late' : '') + '"><div class="grow"><span class="strong">' + esc(c.name || 'Sin nombre') + '</span> ' + A.chip(e[0], e[1]) + (late ? ' ' + A.chip('2+ días sin respuesta', 'bad') : '') + '<div class="sub-t">' + esc(c.f) + ' · ' + esc(c.resumen || '') + '</div></div>' +
          '<select class="cot-estado" data-act="cot-estado" data-id="' + esc(c.id) + '">' + Object.entries(EST).map(([k2, v]) => '<option value="' + k2 + '"' + (c.estado === k2 ? ' selected' : '') + '>' + v[0] + '</option>').join('') + '</select>' +
          (c.phone ? '<a class="btn-sm btn-wa" target="_blank" rel="noopener" href="' + A.waLink(c.phone, 'Hola ' + A.first(c.name || '') + '! ¿Pudiste ver la cotización que te pasé? Cualquier duda te ayudo 🙌') + '">Seguir</a>' : '') +
          '<button class="btn-sm btn-2" data-act="cot-abrir" data-id="' + esc(c.id) + '">Abrir</button>' + (c.estado !== 'vendida' ? '<button class="btn-sm btn-good" data-act="cot-vender" data-id="' + esc(c.id) + '">Pasar a venta</button>' : '') + '<button class="btn-sm btn-2" data-act="cot-borrar" data-id="' + esc(c.id) + '" title="Borrar">✕</button></div>'; }).join('') : '<div class="empty">Todavía no hay cotizaciones guardadas.</div>') + '</div></div>'; };
  A.extra.cotizador = () => { setTimeout(actualizar, 0); const q = draft();
    return '<div class="page-head"><div><h1>Cotizador</h1><p>Cargá el cliente y el equipo: la ficha se arma sola.</p></div><div class="spacer"></div>' + (q.id ? A.chip('Editando una guardada', 'warn') + ' ' : '') + '<button class="btn-2" data-act="cot-nueva">Nueva cotización</button></div>' +
      '<div class="cq-wrap"><div id="cotPanel">' + panelHtml() + '</div><div class="cq-side"><div class="cq-prev"><canvas id="cotCanvas" width="1080" height="1920" data-act="cot-zoom" title="Ver grande"></canvas></div>' +
      '<button class="btn btn-wa cq-send" data-act="cot-enviar">📲 Enviar al cliente</button><div class="cq-acts"><button class="btn-2" data-act="cot-png">⬇ Imagen</button><button class="btn-2" data-act="cot-copiar">Copiar texto</button><button class="btn-2" data-act="cot-guardar">Guardar</button></div><p class="small muted cq-note">' + (A.esCelu && A.esCelu() ? 'Abre compartir con la imagen y el texto: elegí WhatsApp y el contacto.' : 'Descarga la imagen y abre su chat con el texto listo: arrastrá la imagen al chat.') + ' Queda guardada en el historial. La ficha no muestra costos.</p></div></div>' + histHtml() + '<div class="cq-fab"><button class="btn-2" data-act="cot-zoom">👁 Ver ficha</button><button class="btn btn-wa" data-act="cot-enviar">📲 Enviar al cliente</button></div>'; };
  const refrescarPanel = () => { const box = A.$('#cotPanel'); if (!box) return; box.innerHTML = panelHtml(); actualizar(); };
  const setPath = (q, path, v) => { const ps = path.split('.'); let o = q; for (let i = 0; i < ps.length - 1; i++) o = o[ps[i]]; o[ps[ps.length - 1]] = v; };

  /* ---------- Guardar / estados ---------- */
  const resumenDe = (q) => A.cotCalc(q).eqs.map((e) => nombreEq(e) + ' ' + usdT(e.usd)).join(' · ');
  A.cotPendientes = () => { const lim = Date.now() - 2 * 864e5; return list().filter((c) => c.estado === 'enviada' && new Date((c.hist && c.hist.length ? c.hist[c.hist.length - 1].at : c.at)).getTime() < lim); };
  const guardar = (q, msg) => A.act(async () => { const next = A.clone(A.db); next.cotizaciones = (next.cotizaciones || []).slice(); const now = new Date().toISOString(), data = A.clone(q); data.id = q.id || A.uid();
    const i = next.cotizaciones.findIndex((c) => c.id === data.id), base = i >= 0 ? next.cotizaciones[i] : { id: data.id, at: now, f: A.today(), estado: 'enviada', hist: [{ at: now, estado: 'enviada' }] };
    const row = Object.assign({}, base, { name: String(q.name || '').trim(), phone: String(q.phone || '').replace(/\D/g, ''), hasta: hastaDe(q).toISOString(), data, resumen: resumenDe(q), upd: now });
    if (i >= 0) next.cotizaciones[i] = row; else next.cotizaciones.push(row); await A.saveDb(next, 'Cotización ' + (i >= 0 ? 'actualizada' : 'guardada') + ' para ' + row.name + ': ' + row.resumen); q.id = data.id; A._keepScroll = true; A.render(); }, msg);
  const validar = (q) => { if (!String(q.name || '').trim()) { A.toast('Poné el nombre del cliente.', true); const el = A.$('[data-cot="name"]'); if (el) el.focus(); return false; } if (!A.cotCalc(q).eqs.length) { A.toast('Cargá al menos un equipo.', true); return false; } return true; };
  const nombreArchivo = (q) => ('Cotizacion iCLUB ' + (q.name || '')).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w .-]/g, '').trim() + '.png';
  const blobDe = (q) => new Promise((res) => A.cotDibujar(document.createElement('canvas'), q).toBlob(res, 'image/png'));
  const bajar = (blob, name) => { const a = document.createElement('a'); a.download = name; a.rel = 'noopener'; a.href = URL.createObjectURL(blob); a.style.display = 'none'; document.body.appendChild(a); a.dispatchEvent(new MouseEvent('click')); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000); };
  const copiar = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch (_) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* nada */ } ta.remove(); return ok; } };

  /* ---------- Convertir en venta ---------- */
  A.cotVender = (id) => { const c = list().find((x) => x.id === id); if (!c) return; const k = A.cotCalc(migrar(A.clone(c.data)));
    A.modal('Pasar a venta · ' + c.name, '<form id="cotVentaForm" class="grid" data-id="' + esc(id) + '"><label class="f">Equipo<select name="eq">' + k.eqs.map((e, i) => '<option value="' + i + '"' + (e.reco ? ' selected' : '') + '>' + esc(nombreEq(e) + ' · ' + usdT(e.usd)) + '</option>').join('') + '</select></label><label class="f">Cómo paga<select name="forma"><option value="contado">Contado</option>' + (() => { const e0 = k.eqs.find((e) => e.reco) || k.eqs[0], q0 = migrar(A.clone(c.data)); return (e0 ? e0.cuotas : k.planes.map((n) => ({ n }))).map((x) => '<option value="' + x.n + '">' + cqT(x.n) + (x.cuota ? ' de ' + ars(x.cuota) : '') + '</option>' + (q0.semanal !== false && x.sem ? '<option value="S' + x.n + '">' + x.ns + ' cuotas semanales de ' + ars(x.sem) + '</option>' : '')).join(''); })() + '</select></label><p class="small muted">Se abre Registrar venta con todo cargado (cliente, equipo, precio, canje y cuotas). Revisás y confirmás ahí.</p><button class="btn-good">Pasar a Registrar venta</button></form>', { noFocus: true }); };
  const aVenta = (c, ei, forma) => { const q = migrar(A.clone(c.data)), k = A.cotCalc(q), e = k.eqs[ei]; if (!e) throw Error('Equipo inválido.'); const pos = A.pos; pos.reset();
    const ph = d10(c.phone), key = Object.keys(A.db.clients || {}).find((p) => ph && d10(p) === ph);
    if (key) pos.client = key; else { pos.newClient = true; pos.nc.name = c.name; pos.nc.phone = String(c.phone || '').replace(/\D/g, ''); }
    const it = e.inv && (A.db.inventory || []).find((x) => x.id === e.inv && Number(x.stock) > 0);
    if (it) pos.item = it.id; else { pos.newProduct = true; Object.assign(pos.np, { name: nombreEq(e), cat: 'Celulares', currency: 'USD', cost: String(e.costo), price: String(e.usdEq), stock: 1, spec: [e.color, batTxt(e) ? batTxt(e) + '% batería' : '', e.estado].filter(Boolean).join(' · ') }); }
    pos.cash = String(e.contado); pos.regalos = (e.accL || []).map((a) => ({ id: a.id, qty: a.qty }));
    if (k.canjeArs > 0) { pos.trade = true; pos.tr.model = q.canje.desc || 'Equipo en canje'; pos.tr.value = String(Math.round(k.canjeArs)); }
    const sem = /^S/.test(forma), pl = forma !== 'contado' && e.cuotas.find((x) => x.n === Number(String(forma).replace('S', '')));
    if (pl) { pos.mode = 'financiado'; pos.adel = String(k.entrega || 0); pos.count = String(sem ? pl.ns : pl.n); pos.installment = String(sem ? pl.sem : pl.cuota); pos.freq = sem ? 'Semanal' : 'Mensual'; const d = new Date(); if (sem) d.setDate(d.getDate() + 7); else d.setMonth(d.getMonth() + 1); pos.firstDue = d.toISOString().slice(0, 10); }
    else { pos.mode = 'contado'; pos.paid = String(Math.max(0, e.contado - k.canjeArs)); pos.paidTouched = true; }
    pos.cotId = c.id;
    /* Lo cotizado queda guardado en la venta: si toca un plan, se calcula con los recargos y el dólar DE ESA cotización, no con los de hoy. */
    pos.cot = { id: c.id, name: c.name, f: new Date(c.data.creada || c.at || Date.now()).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }), rate: k.rate, rec: k.rec, red: Number(q.redondeo) || 0, contado: e.contado, canje: Math.round(k.canjeArs || 0), adel: k.entrega || 0, eq: nombreEq(e), forma: pl ? (sem ? pl.ns + ' cuotas semanales de ' + A.ars(pl.sem) : cqT(pl.n) + ' de ' + A.ars(pl.cuota)) : 'contado', count: pos.count, installment: pos.installment, freq: pos.freq, mode: pos.mode, paid: pos.paid, planes: e.cuotas.map((x) => x.n) }; };

  /* ---------- ⚙️ Recargos: % por cantidad de cuotas, cuáles ofrecer y redondeo (quedan guardados para las próximas) ---------- */
  A.cotRecargosModal = () => { const c = A.cotCfg(), q = draft(), rec = Object.assign({}, c.rec, q.rec || {}), ej = 100000;
    A.modal('⚙️ Recargos de las cuotas', '<form id="cotRecForm"><p class="small muted">Recargo sobre el saldo para cada plan. Tildá los que querés ofrecer siempre. Ejemplo con un saldo de ' + ars(ej) + '.</p><div class="table-wrap"><table class="table cq-rec"><thead><tr><th>Ofrecer</th><th>Cuotas</th><th>Recargo %</th><th class="num">Total</th><th class="num">Cuota</th></tr></thead><tbody>' +
      Object.keys(DEF_REC).map(Number).map((n) => { const p = Number(rec[n]) || 0, tot = ej * (1 + p / 100); return '<tr><td><input type="checkbox" name="o' + n + '"' + (q.planes.includes(n) ? ' checked' : '') + ' style="width:20px;height:20px;min-height:0"></td><td><b>' + n + '</b></td><td><input name="r' + n + '" inputmode="decimal" value="' + esc(p) + '" style="width:90px" data-n="' + n + '"></td><td class="num" data-tot="' + n + '">' + ars(tot) + '</td><td class="num" data-cu="' + n + '">' + ars(tot / n) + '</td></tr>'; }).join('') +
      '</tbody></table></div><label class="f" style="margin-top:10px">Redondear cuotas<select name="red">' + REDONDEOS.map((r) => '<option value="' + r[0] + '"' + (Number(q.redondeo) === r[0] ? ' selected' : '') + '>' + r[1] + '</option>').join('') + '</select></label><div class="row-flex" style="margin-top:12px"><button class="btn-good">Guardar</button><button type="button" class="btn-2" data-act="cot-rec-def">Volver a los de siempre</button></div><p class="small muted">Es la misma tabla de Ajustes y de Registrar venta: cambia en todos lados. Las cotizaciones ya enviadas mantienen sus números.</p></form>', { noFocus: true }); };
  document.addEventListener('input', (ev) => { const el = ev.target; if (!el.closest || !el.closest('#cotRecForm') || !el.dataset.n) return; const n = Number(el.dataset.n), tot = 100000 * (1 + A.num(el.value) / 100); const t = A.$('[data-tot="' + n + '"]'), cu = A.$('[data-cu="' + n + '"]'); if (t) t.textContent = ars(tot); if (cu) cu.textContent = ars(tot / n); });
  document.addEventListener('click', (ev) => { if (!ev.target.closest('[data-act="cot-rec-def"]')) return; ev.preventDefault(); const f = A.$('#cotRecForm'); if (!f) return; Object.entries(DEF_REC).forEach(([n, p]) => { f.elements['r' + n].value = p; f.elements['r' + n].dispatchEvent(new Event('input', { bubbles: true })); f.elements['o' + n].checked = [3, 6, 9, 12].includes(Number(n)); }); f.elements.red.value = '500'; });
  document.addEventListener('submit', (ev) => { const f = ev.target; if (f.id !== 'cotRecForm') return; ev.preventDefault(); const rec = {}, of = [];
    Object.keys(DEF_REC).forEach((n) => { rec[n] = Math.max(0, A.num(f.elements['r' + n].value)); if (f.elements['o' + n].checked) of.push(Number(n)); }); if (!of.length) { A.toast('Tildá al menos un plan para ofrecer.', true); return; } const red = Number(f.elements.red.value) || 0;
    const q = draft(); q.rec = rec; q.planes = of.slice(); q.redondeo = red; q.manual = {};
    A.act(async () => { const next = A.clone(A.db); const aj = Object.assign({}, (next.settings && next.settings.recargos) || {}); Object.keys(aj).forEach((n) => { if (rec[n] != null) aj[n] = rec[n]; }); next.settings = Object.assign({}, next.settings, { cot: { rec, ofrecer: of, redondeo: red }, recargos: aj }); await A.saveDb(next, 'Recargos actualizados (cotizador, Registrar venta y Ajustes)'); A.closeModal(); refrescarPanel(); }, 'Recargos guardados.'); });

  /* ---------- Eventos ---------- */
  const desdeStock = (e, val, q) => { const it = stock().find((x) => stockLbl(x) === val); if (!it) { e.inv = ''; return false; } e.inv = it.id; e.modelo = it.name; e.cap = it.spec || ''; e.costo = String(M.r2(it.moneda === 'ARS' ? Number(it.costo || 0) / (Number(q.rate) || A.rate()) : Number(it.costo || 0))); e.precio = ''; return true; };
  document.addEventListener('input', (ev) => { const el = ev.target; if (!el.dataset) return;
    if (el.dataset.cot && el.closest('#cotPanel')) { const q = draft(), p = el.dataset.cot; if (el.type === 'checkbox') { setPath(q, p, el.checked); actualizar(); return; }
      const m = p.match(/^eqs\.(\d+)\.modelo$/); if (m && desdeStock(q.eqs[+m[1]], el.value, q)) { Object.keys(q.manual || {}).forEach((kk) => { if (kk.split('-')[0] === m[1]) delete q.manual[kk]; }); refrescarPanel(); return; }
      setPath(q, p, el.value); if (q.manual && /^(rate|entrega|canje\.|eqs\.\d+\.(costo|precio))/.test(p)) { const mm = p.match(/^eqs\.(\d+)\./); Object.keys(q.manual).forEach((kk) => { if (!mm || kk.split('-')[0] === mm[1]) delete q.manual[kk]; }); } if (p === 'name') { const o = [...document.querySelectorAll('#cotClients option')].find((x) => x.value === el.value); if (o) { q.phone = o.dataset.ph; const t = A.$('[data-cot="phone"]'); if (t) t.value = o.dataset.ph; } }
      actualizar(); return; }
    if (el.dataset.act === 'cot-q') { ui.cotQ = el.value; clearTimeout(A._cotT); A._cotT = setTimeout(() => { A._keepScroll = true; A.render(); const s2 = A.$('.cot-buscar'); if (s2) { s2.focus(); s2.setSelectionRange(s2.value.length, s2.value.length); } }, 300); } });
  document.addEventListener('change', (ev) => { const el = ev.target; if (!el.dataset) return;
    if (el.dataset.accI != null && el.value) { const q = draft(), e = q.eqs[Number(el.dataset.accI)]; if (e) { e.acc = (e.acc || []).concat([{ id: el.value, qty: 1 }]); q.manual = {}; refrescarPanel(); } return; }
    if (el.dataset.cot && el.tagName === 'SELECT' && el.closest('#cotPanel')) { const q = draft(); setPath(q, el.dataset.cot, el.dataset.cot === 'redondeo' ? Number(el.value) : el.value); if (el.dataset.cot === 'redondeo' || el.dataset.cot === 'canje.cur') q.manual = {}; if (el.dataset.cot === 'redondeo') refrescarPanel(); else actualizar(); return; }
    if (el.dataset.act === 'cot-est') { ui.cotEst = el.value; A._keepScroll = true; A.render(); }
    else if (el.dataset.act === 'cot-estado') { const id = el.dataset.id, v = el.value; A.act(async () => { const next = A.clone(A.db); next.cotizaciones = next.cotizaciones.map((c) => c.id === id ? Object.assign({}, c, { estado: v, hist: (c.hist || []).concat([{ at: new Date().toISOString(), estado: v }]) }) : c); const c = next.cotizaciones.find((x) => x.id === id); await A.saveDb(next, 'Cotización de ' + c.name + ': ' + EST[v][0]); A._keepScroll = true; A.render(); }, 'Estado: ' + EST[v][0] + '.'); } });
  document.addEventListener('toggle', (ev) => { const t = ev.target; if (!t.classList || !t.classList.contains('cq-o')) return; const q = draft(); if (t.dataset.o === 'canje') q.oCanje = t.open; else q.opts = t.open; }, true);
  document.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-act^="cot-"]'); if (!b || b.matches('select,input')) return; ev.preventDefault(); const act = b.dataset.act, q = draft(), i = Number(b.dataset.i);
    if (act === 'cot-agregar') { if (q.eqs.length < 3) q.eqs.push(eqVacio()); refrescarPanel(); const el = A.$('[data-cot="eqs.' + (q.eqs.length - 1) + '.modelo"]'); if (el) el.focus(); }
    else if (act === 'cot-acc-del') { const e = q.eqs[i]; if (e) { e.acc = (e.acc || []).filter((a) => a.id !== b.dataset.id); q.manual = {}; refrescarPanel(); } }
    else if (act === 'cot-quitar') { q.eqs.splice(i, 1); q.manual = {}; if (Number(q.reco) >= q.eqs.length) q.reco = 0; refrescarPanel(); }
    else if (act === 'cot-reco') { q.reco = i; refrescarPanel(); }
    else if (act === 'cot-det') { q.eqs[i].det = !q.eqs[i].det; refrescarPanel(); }
    else if (act === 'cot-plan') { const n = Number(b.dataset.n); q.planes = q.planes.includes(n) ? q.planes.filter((x) => x !== n) : [...new Set(q.planes.concat(n))].sort((a, c) => a - c); b.classList.toggle('on'); actualizar(); }
    else if (act === 'cot-editc') { const n = Number(b.dataset.n), key = i + '-' + n, c = (A.cotCalc(q).eqs.find((x) => x.idx === i) || { cuotas: [] }).cuotas.find((x) => x.n === n); if (!c) return;
      const v = prompt('Cuota de ' + n + ' meses. Escribí el monto que querés (vacío = volver al automático):', c.man ? String(c.cuota) : ''); if (v === null) return; const m = A.num(v); q.manual = q.manual || {}; if (m > 0) q.manual[key] = m; else delete q.manual[key]; actualizar(); }
    else if (act === 'cot-recargos') A.cotRecargosModal();
    else if (act === 'cot-nueva') { ui.cot = nuevo(); A._keepScroll = true; A.render(); setTimeout(() => { const el = A.$('[data-cot="name"]'); if (el) el.focus(); }, 30); }
    else if (act === 'cot-zoom') { const url = A.$('#cotCanvas').toDataURL('image/png'); A.modal('Así la ve el cliente', '<img src="' + url + '" alt="" style="width:100%;max-width:420px;display:block;margin:0 auto;border-radius:16px">', { noFocus: true }); }
    else if (act === 'cot-png') { if (!validar(q)) return; bajar(await blobDe(q), nombreArchivo(q)); A.toast('Imagen descargada.'); }
    else if (act === 'cot-copiar') { if (!validar(q)) return; await copiar(A.cotTexto(q)); A.toast('Texto copiado. Pegalo en WhatsApp.'); }
    else if (act === 'cot-guardar') { if (!validar(q)) return; guardar(q, 'Guardada en el historial.'); }
    else if (act === 'cot-enviar') { if (!validar(q)) return; const txt = A.cotTexto(q), blob = await blobDe(q), file = new File([blob], nombreArchivo(q), { type: 'image/png' });
      if (A.esCelu && A.esCelu() && navigator.canShare && navigator.canShare({ files: [file], text: txt })) { try { await navigator.share({ files: [file], text: txt }); } catch (_) { /* canceló */ } }
      else { bajar(blob, nombreArchivo(q)); await copiar(txt); window.open(A.waLink(q.phone || '', txt), '_blank', 'noopener'); }
      guardar(q, 'Listo: imagen descargada, texto en el chat y cotización guardada.'); }
    else if (act === 'cot-abrir') { const c = list().find((x) => x.id === b.dataset.id); if (!c) return; ui.cot = Object.assign(nuevo(), migrar(A.clone(c.data)), { id: c.id }); window.scrollTo(0, 0); A.render(); }
    else if (act === 'cot-vender') A.cotVender(b.dataset.id);
    else if (act === 'cot-borrar') { const c = list().find((x) => x.id === b.dataset.id); if (!c || !confirm('¿Borrar la cotización de ' + c.name + '?')) return; A.act(async () => { const next = A.clone(A.db); next.cotizaciones = next.cotizaciones.filter((x) => x.id !== c.id); await A.saveDb(next, 'Cotización borrada: ' + c.name); if (ui.cot && ui.cot.id === c.id) ui.cot = nuevo(); A._keepScroll = true; A.render(); }, 'Cotización borrada.'); } });
  document.addEventListener('submit', (ev) => { const f = ev.target; if (f.id !== 'cotVentaForm') return; ev.preventDefault(); const c = list().find((x) => x.id === f.dataset.id); if (!c) return;
    try { aVenta(c, Number(f.elements.eq.value), f.elements.forma.value); } catch (e) { A.toast(e.message, true); return; }
    A.act(async () => { const next = A.clone(A.db); next.cotizaciones = next.cotizaciones.map((x) => x.id === c.id ? Object.assign({}, x, { estado: 'vendida', hist: (x.hist || []).concat([{ at: new Date().toISOString(), estado: 'vendida' }]) }) : x); await A.saveDb(next, 'Cotización de ' + c.name + ' pasada a venta'); A.closeModal(); location.hash = 'vender'; A.render(); }, 'Revisá y confirmá la venta.'); });

  /* La "Cotización rápida" de siempre ahora abre el cotizador. */
  A.quickQuote = () => { location.hash = 'cotizador'; };
  /* Aviso en Seguimiento: cotizaciones enviadas hace 2+ días sin respuesta. */
  const segCount = A.seguimientoCount; if (segCount) A.seguimientoCount = () => segCount() + A.cotPendientes().length;
  const segView = A.extra.seguimiento; if (segView) A.extra.seguimiento = () => { const html = segView(), p = A.cotPendientes(); if (!p.length) return html; const t = A.ui.segTab || 'hoy'; if (t !== 'hoy' && t !== 'consultas') return html;
    const card = '<div class="card seg-card"><div class="card-head"><div><h2>Cotizaciones sin respuesta <span class="seg-n">' + p.length + '</span></h2><p>Enviadas hace más de 2 días. Escribiles para seguir la venta.</p></div><div class="spacer"></div><a class="btn-sm btn-2" href="#cotizador">Ver cotizador</a></div><div class="list">' + p.map((c) => '<div class="item"><div class="grow"><span class="strong">' + esc(c.name) + '</span><div class="sub-t">' + esc(c.f) + ' · ' + esc(c.resumen || '') + '</div></div>' + (c.phone ? '<a class="btn-sm btn-wa" target="_blank" rel="noopener" href="' + A.waLink(c.phone, 'Hola ' + A.first(c.name || '') + '! ¿Pudiste ver la cotización que te pasé? Cualquier duda te ayudo 🙌') + '">Escribir</a>' : '') + '</div>').join('') + '</div></div>';
    return html.replace('<div class="seg-body">', '<div class="seg-body">' + card).replace('Hoy no hay nada pendiente. 🎉', 'Nada más pendiente para hoy.'); };
})();
