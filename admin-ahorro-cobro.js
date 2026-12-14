/* ICLUB · Plan de ahorro, Fase 2: cobrar mejor.
   - Adelantar cuotas: paga 1 o más cuotas antes, con bonificación opcional (% de descuento por pagar antes).
     Se acredita en dólares la cuota completa; en pesos entra lo que pagó de verdad (eso es lo que suma en Capital y Caja).
   - Pausar o reprogramar: corre las fechas de los pagos que faltan (por N pagos o hasta una fecha), con motivo e historial.
   - Avisos: planes con pago hoy/mañana o atrasados, con WhatsApp listo. Aparecen arriba en Plan de ahorro y como widget del Inicio.
   - Buscador y filtros en la lista (al día, atrasados, para entregar, terminados).
   - Retirar antes: abre la entrega con el saldo financiado y el recargo que corresponde; queda la venta hecha. */
(function () {
  'use strict';
  const A = window.ICA, M = window.ICLUBMetrics; const { esc } = A;
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const usd = (n) => (A.ahUsd ? A.ahUsd(n) : 'USD ' + r2(n));
  const list = () => A.db.ahorros || [];
  const byId = (id) => list().find((x) => x.id === id);
  const DAY = 86400000, sod = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const fd = (d) => d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const first = (n) => String(n || '').split(' ')[0] || '';

  /* ---------- Retirar antes = entrega con saldo financiado y recargo ---------- */
  A.ahRetirar = (id) => { if (A.ahEntrega) A.ahEntrega(id, { retiro: true }); };

  /* ---------- Adelantar cuotas ---------- */
  const pendientes = (p) => { const k = A.ahorroCalc(p), out = []; let resto = k.aportado;
    for (let i = 0; i < k.n; i++) { const monto = i === k.n - 1 ? r2(p.usd - k.cuota * (k.n - 1)) : k.cuota, cub = r2(Math.min(monto, Math.max(0, resto))); resto = r2(resto - cub); if (monto - cub > 0.009) out.push({ n: i + 1, usd: r2(monto - cub), f: A.ahorroFecha(p, i) }); }
    return out; };
  A.ahAdelantar = (id) => { const p = byId(id); if (!p) return; const pen = pendientes(p); if (!pen.length) { A.toast('Este plan ya está completo.', true); return; }
    const R = A.ahR(), def = Number((A.db.settings && A.db.settings.ahorro && A.db.settings.ahorro.bonifAdel) || 0);
    A.modal('Adelantar cuotas · ' + p.name, '<form id="ahAdelForm" data-id="' + esc(id) + '" class="grid"><p class="small muted">Le faltan ' + pen.length + ' cuota' + (pen.length === 1 ? '' : 's') + '. Elegí cuántas adelanta: se le acreditan completas' + (A._ahCur === 'ARS' ? '' : ' en dólares') + '.</p>' +
      '<div class="grid g3"><label class="f">Cuántas cuotas<select name="cant">' + pen.map((q, i) => '<option value="' + (i + 1) + '">' + (i + 1) + (i + 1 === pen.length ? ' (todas)' : '') + '</option>').join('') + '</select></label><label class="f"' + (A._ahCur === 'ARS' ? ' hidden' : '') + '>Dólar del día<input name="rate" inputmode="decimal" value="' + R + '"></label><label class="f">Bonificación (%)<input name="bonif" inputmode="decimal" value="' + def + '"><small>Descuento por pagar antes. 0 = sin descuento.</small></label></div>' +
      '<div class="grid g3"><label class="f">Fecha del pago<input type="date" name="fecha" value="' + A.ahIso(new Date()) + '"></label><label class="f">Medio<select name="medio"><option>Efectivo</option><option>Transferencia</option></select></label>' + (A.ahCuentaSel ? A.ahCuentaSel() : '') + '</div>' +
      '<div class="note" id="ahAdelRes"></div><button class="btn-good" style="min-height:48px">Registrar adelanto</button></form>', { noFocus: true });
    const f = A.$('#ahAdelForm'), upd = () => { const x = adelDatos(f); A.$('#ahAdelRes').innerHTML = '<div class="sum-line"><span>Cuotas ' + x.cuotas.map((q) => q.n).join(', ') + '</span><b>' + usd(x.usd) + '</b></div>' + (x.bonifUsd > 0.009 ? '<div class="sum-line"><span>Bonificación ' + x.pct + '%</span><b class="good">- ' + usd(x.bonifUsd) + '</b></div>' : '') + '<div class="sum-line strong"><span>Paga hoy</span><b>' + A.ars(x.ars) + '</b></div><p class="tiny muted" style="margin:6px 0 0">Se le acreditan ' + usd(x.usd) + ' en el plan.' + (x.bonifUsd > 0.009 ? ' El descuento (' + A.ars(x.bonifArs) + ') no entra a la caja.' : '') + '</p>'; };
    f.addEventListener('input', upd); f.addEventListener('change', upd); upd(); };
  const adelDatos = (f) => { const p = byId(f.dataset.id), e = f.elements, pen = pendientes(p), cant = Math.min(pen.length, Math.max(1, Number(e.cant.value) || 1)), cuotas = pen.slice(0, cant);
    const u = r2(cuotas.reduce((s, q) => s + q.usd, 0)), pct = Math.min(50, Math.max(0, A.num(e.bonif.value))), rate = A.num(e.rate.value) || A.ahR(), bonifUsd = r2(u * pct / 100), ars = Math.round((u - bonifUsd) * rate);
    return { p, cuotas, usd: u, pct, rate, bonifUsd, bonifArs: Math.round(bonifUsd * rate), ars }; };
  document.addEventListener('submit', (ev) => { const f = ev.target; if (f.id === 'ahAdelForm') { ev.preventDefault(); const x = adelDatos(f), cu = f.elements.cuenta && f.elements.cuenta.value; if (!(x.ars > 0)) { A.toast('El importe tiene que ser mayor a cero.', true); return; }
      A.ahSave((next) => { const p = next.ahorros.find((q) => q.id === x.p.id), fe = A.ahFechaDe(f), a = { id: A.uid(), at: fe.at, f: fe.f, ars: x.ars, rate: x.rate, usd: x.usd, medio: f.elements.medio.value, cuenta: cu || null, by: (A.me && A.me.name) || '', adelanto: x.cuotas.map((q) => q.n), bonifPct: x.pct, bonifUsd: x.bonifUsd, nota: 'Adelanto de cuota' + (x.cuotas.length > 1 ? 's ' : ' ') + x.cuotas.map((q) => q.n).join(', ') + (x.pct ? ' · bonificación ' + x.pct + '%' : '') };
        p.aportes.push(a); A.ahHist(p, 'Adelantó cuota' + (x.cuotas.length > 1 ? 's ' : ' ') + x.cuotas.map((q) => q.n).join(', ') + ': ' + usd(x.usd) + ' por ' + A.ars(x.ars) + (x.pct ? ' (bonificación ' + x.pct + '% = ' + usd(x.bonifUsd) + ')' : '') + ' · ' + a.medio);
        return 'Adelanto plan de ahorro ' + p.name + ': ' + usd(x.usd) + ' por ' + A.ars(x.ars); }, 'Adelanto registrado.', () => { const p = byId(x.p.id); if (p && A.ahListo) A.ahListo(p.id); }); }
    else if (f.id === 'ahRepForm') { ev.preventDefault(); repGuardar(f); } });

  /* ---------- Pausar o reprogramar ---------- */
  const corrido = (p, i, desde) => { /* Nueva fecha de inicio para que el pago i caiga en "desde". */ const fq = p.freq || 'Mensual'; return fq === 'Mensual' ? new Date(desde.getFullYear(), desde.getMonth() - i, 1) : new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() - i * (fq === 'Semanal' ? 7 : 15)); };
  A.ahReprogramar = (id) => { const p = byId(id); if (!p) return; const k = A.ahorroCalc(p); if (k.falta <= 0.009) { A.toast('El plan ya está completo.', true); return; } const i = Math.min(k.n - 1, k.pagadas), prox = A.ahorroFecha(p, i);
    A.modal('Pausar o reprogramar · ' + p.name, '<form id="ahRepForm" data-id="' + esc(id) + '" class="grid"><p class="small">Próximo pago: <b>' + fd(prox) + '</b> (pago ' + (i + 1) + ' de ' + k.n + '). Todos los que faltan se corren igual; el precio no cambia.</p>' +
      '<div class="options"><label class="check"><input type="radio" name="modo" value="pausa" checked> Pausar</label><label class="check"><input type="radio" name="modo" value="fecha"> Elegir la nueva fecha</label></div>' +
      '<div class="grid g2"><label class="f ah-rp-p">Cuántos pagos se corren<select name="cant">' + [1, 2, 3, 4, 6].map((n) => '<option>' + n + '</option>').join('') + '</select></label><label class="f ah-rp-f" hidden>El próximo pago pasa al<input type="date" name="nueva" value="' + A.ahIso(new Date(prox.getTime() + 30 * DAY)) + '"></label><label class="f">Motivo<input name="motivo" maxlength="100" placeholder="Ej: pidió un mes por un gasto médico"></label></div>' +
      '<div class="note" id="ahRepRes"></div><button class="btn-good">Guardar</button></form>', { noFocus: true });
    const f = A.$('#ahRepForm'), upd = () => { const x = repDatos(f); f.querySelector('.ah-rp-p').hidden = x.modo !== 'pausa'; f.querySelector('.ah-rp-f').hidden = x.modo !== 'fecha'; A.$('#ahRepRes').innerHTML = x.nuevaProx ? 'El próximo pago pasa del <b>' + fd(x.prox) + '</b> al <b>' + fd(x.nuevaProx) + '</b>. El último queda el <b>' + fd(x.ultimo) + '</b>.' : 'Elegí la fecha.'; };
    f.addEventListener('input', upd); f.addEventListener('change', upd); upd(); };
  const repDatos = (f) => { const p = byId(f.dataset.id), e = f.elements, k = A.ahorroCalc(p), i = Math.min(k.n - 1, k.pagadas), prox = A.ahorroFecha(p, i), modo = e.modo.value;
    let nuevaProx = null; if (modo === 'pausa') { const c = Number(e.cant.value) || 1; nuevaProx = A.ahorroFecha(p, i + c); } else if (e.nueva.value) nuevaProx = new Date(e.nueva.value + 'T12:00:00');
    const ini = nuevaProx ? corrido(p, i, nuevaProx) : null, dia = nuevaProx && (p.freq || 'Mensual') === 'Mensual' ? (modo === 'pausa' ? (Number(p.diaPago) || (M.parseDate(p.inicio || p.f) || nuevaProx).getDate()) : nuevaProx.getDate()) : null, fake = ini ? Object.assign({}, p, { inicio: fd(ini), diaPago: dia }) : null;
    return { p, k, i, prox, modo, nuevaProx, ini, dia, ultimo: fake ? A.ahorroFecha(fake, k.n - 1) : null, cant: Number(e.cant.value) || 1, motivo: e.motivo.value.trim() }; };
  const repGuardar = (f) => { const x = repDatos(f); if (!x.ini) { A.toast('Elegí la nueva fecha.', true); return; } if (x.nuevaProx < sod(new Date())) { A.toast('La nueva fecha no puede ser anterior a hoy.', true); return; }
    A.ahSave((next) => { const p = next.ahorros.find((q) => q.id === x.p.id), antes = p.inicio || p.f; p.inicio = fd(x.ini); if (x.dia) p.diaPago = x.dia; else delete p.diaPago; p.pausas = (p.pausas || []).concat([{ at: new Date().toISOString(), by: (A.me && A.me.name) || '', modo: x.modo, cant: x.modo === 'pausa' ? x.cant : null, de: fd(x.prox), a: fd(x.nuevaProx), motivo: x.motivo }]);
      A.ahHist(p, (x.modo === 'pausa' ? 'Pausado ' + x.cant + ' pago' + (x.cant === 1 ? '' : 's') : 'Reprogramado') + ': próximo pago ' + fd(x.prox) + ' → ' + fd(x.nuevaProx) + (x.motivo ? ' · ' + x.motivo : '') + ' (inicio ' + antes + ' → ' + p.inicio + ')');
      return 'Plan de ahorro ' + p.name + ': próximo pago ' + fd(x.prox) + ' → ' + fd(x.nuevaProx); }, 'Fechas actualizadas.'); };

  /* ---------- Avisos ---------- */
  A.ahAvisos = (today) => { today = sod(today || new Date()); const sent = (A.db.panel && A.db.panel.ahAvisados) || {}, out = [];
    list().filter((p) => p.estado === 'activo' && p.phone).forEach((p) => { const k = A.ahorroCalc(p); if (k.falta <= 0.009) return;
      const prox = k.prox ? sod(k.prox) : null, dias = prox ? Math.round((prox - today) / DAY) : null;
      const tipo = k.atrasado > 0.5 ? 'atraso' : dias != null && dias >= 0 && dias <= 1 ? 'vence' : null; if (!tipo) return;
      const key = p.id + '|' + tipo + '|' + (prox ? A.ahIso(prox) : '') + '|' + (tipo === 'atraso' ? Math.round(k.atrasado) : ''); if (sent[key]) return;
      out.push({ p, k, tipo, dias, prox, key }); });
    return out.sort((a, b) => (a.tipo === 'atraso' ? -1 : 0) - (b.tipo === 'atraso' ? -1 : 0) || (a.prox || 0) - (b.prox || 0)); };
  A.ahAvisoTxt = (x) => { const R = A.ahR(), al = (A.db.settings && A.db.settings.biz && A.db.settings.biz.alias) || 'ICLUBTUC', n = first(x.p.name);
    if (x.tipo === 'atraso') return 'Hola ' + n + '! Te escribimos de ICLUB por tu plan de ahorro del ' + x.p.equipo + ': tenés ' + usd(x.k.atrasado) + ' pendientes' + (A._ahCur === 'ARS' ? '' : ' (hoy ' + A.ars(x.k.atrasado * R) + ')') + '. Cuando puedas, ponete al día así seguimos con la entrega en fecha. Si ya pagaste, ignorá este mensaje. ¡Gracias!\nAlias: ' + al;
    return 'Hola ' + n + '! Te recordamos que ' + (x.dias === 0 ? 'hoy' : 'mañana') + ' toca el pago de tu plan de ahorro del ' + x.p.equipo + ': ' + usd(x.k.cuota) + (A._ahCur === 'ARS' ? '' : ' (hoy ' + A.ars(x.k.cuota * R) + ')') + '. Llevás ' + usd(x.k.aportado) + ' de ' + usd(x.p.usd) + ' (' + x.k.pct + '%). Si ya pagaste, ignorá este mensaje. ¡Gracias!\nAlias: ' + al; };
  const marcar = (keys, how) => A.act(async () => { const next = A.clone(A.db); next.panel = next.panel || {}; const map = Object.assign({}, next.panel.ahAvisados || {}), cut = Date.now() - 200 * DAY;
    Object.keys(map).forEach((k) => { if (Date.parse(map[k].at) < cut) delete map[k]; }); keys.forEach((k) => { map[k] = { at: new Date().toISOString(), how }; }); next.panel.ahAvisados = map; await A.saveDb(next, 'Aviso plan de ahorro ' + how); A._keepScroll = true; A.render(); });
  const avisosHtml = (max) => { const L = A.ahAvisos(); if (!L.length) return ''; return '<div class="list">' + L.slice(0, max || 50).map((x) => (A.ahSet(x.p), '') + '<div class="item"><div class="grow"><a class="strong" style="color:inherit;text-decoration:none" href="#ahorro/' + encodeURIComponent(x.p.id) + '">' + esc(x.p.name) + '</a> ' + (x.tipo === 'atraso' ? A.chip('Atrasado ' + usd(x.k.atrasado), 'bad') : A.chip(x.dias === 0 ? 'Paga hoy' : 'Paga mañana', 'warn')) + '<div class="sub-t">' + esc(x.p.equipo) + ' · cuota ' + usd(x.k.cuota) + ' · lleva ' + x.k.pct + '%</div></div><button class="btn-sm btn-wa" data-act="ahc-avisar" data-k="' + esc(x.key) + '">Enviar</button><button class="btn-sm btn-2" data-act="ahc-saltar" data-k="' + esc(x.key) + '" title="No avisar">✕</button></div>').join('') + '</div>'; };
  if (A.registerWidget) A.registerWidget('ahAvisos', { t: 'Avisos del plan de ahorro', s: 6, fn: () => { const h = avisosHtml(6); return '<div class="card-head" style="margin-bottom:6px"><h2>Avisos del plan de ahorro</h2><div class="spacer"></div><a class="small" href="#ahorro">Ver</a></div>' + (h || '<p class="small muted">Nadie para avisar hoy.</p>'); } }, true);

  /* ---------- Lista: avisos arriba, buscador y filtros ---------- */
  const F = { q: '', st: 'activos' };
  const FILTROS = [['activos', 'Activos'], ['aldia', 'Al día'], ['atrasado', 'Atrasados'], ['entregar', 'Para entregar'], ['fin', 'Terminados'], ['todos', 'Todos']];
  const base = A.extra && A.extra.ahorro;
  if (base) A.extra.ahorro = () => { let h = base(); if ((location.hash.split('/')[1] || '')) return h; const av = avisosHtml();
    const bar = '<div class="ah-tools"><input id="ahBuscar" type="search" placeholder="Buscar por nombre, equipo o celular" value="' + esc(F.q) + '" autocomplete="off"><div class="ah-chips">' + FILTROS.map(([k, t]) => '<button type="button" class="chipbtn' + (F.st === k ? ' on' : '') + '" data-act="ahc-f" data-st="' + k + '">' + t + '</button>').join('') + '</div></div><div class="ah-vacio small muted" hidden>No hay planes con ese filtro.</div>';
    const top = (av ? '<div class="card ah-avisos"><div class="card-head"><h2>Para avisar hoy</h2><div class="spacer"></div><span class="small muted">WhatsApp con el mensaje listo</span></div>' + av + '</div>' : '') + bar;
    const i = h.indexOf('<div class="card ah-plan"'); if (i < 0) return h; h = h.slice(0, i) + top + h.slice(i); setTimeout(filtrar, 0); return h; };
  const filtrar = () => { const cards = [...document.querySelectorAll('.ah-plan')]; if (!cards.length) return; const q = F.q.trim().toLowerCase(); let vis = 0;
    cards.forEach((c) => { const st = c.dataset.st || '', okSt = F.st === 'todos' || (F.st === 'activos' ? st !== 'fin' : st === F.st), ok = okSt && (!q || (c.dataset.q || '').includes(q)); c.hidden = !ok; if (ok) vis++; });
    const det = [...document.querySelectorAll('details')].find((d) => d.querySelector('.ah-plan')); if (det) { det.hidden = !det.querySelector('.ah-plan:not([hidden])'); if (!det.hidden && (F.st === 'fin' || F.st === 'todos' || q)) det.open = true; }
    const v = document.querySelector('.ah-vacio'); if (v) v.hidden = vis > 0; };
  document.addEventListener('input', (ev) => { if (ev.target && ev.target.id === 'ahBuscar') { F.q = ev.target.value; filtrar(); } });

  /* ---------- Ficha: botones de Fase 2 ---------- */
  const ficha = A.ahFicha;
  if (ficha) A.ahFicha = (id) => { let h = ficha(id); const p = byId(id); if (!p || p.estado !== 'activo') return h; const k = A.ahorroCalc(p); if (k.falta <= 0.009) return h;
    const extra = '<button class="btn-2" data-act="ahc-adel" data-id="' + esc(id) + '">⏩ Adelantar cuotas</button><button class="btn-2" data-act="ahc-rep" data-id="' + esc(id) + '">⏸ Pausar o reprogramar</button>' + (p.phone ? '<button class="btn-2 btn-wa" data-act="ahc-wa" data-id="' + esc(id) + '">Recordar por WhatsApp</button>' : '');
    return h.replace('<div class="ah-acts">', '<div class="ah-acts">' + extra); };


  /* ---------- Moneda del plan: cada pantalla, ventana, aviso y PDF se dibuja en la moneda de SU plan ---------- */
  const conPlan = (x) => { const p = typeof x === 'string' ? byId(x) : x && x.p && x.k ? x.p : x; if (p && p.id) A.ahSet(p); };
  ['ahFicha', 'ahEntrega', 'ahAdelantar', 'ahReprogramar', 'ahCancelar', 'ahRetirar', 'ahAporte', 'ahAporteEdit', 'ahEditar', 'ahListo', 'ahCreado', 'ahPdf', 'ahRc', 'ahVer', 'ahAvisoTxt', 'ahDiff', 'ahorroDocData'].forEach((nm) => { const f = A[nm]; if (typeof f !== 'function') return; A[nm] = function (x) { conPlan(x); return f.apply(this, arguments); }; });
  ['click', 'submit', 'input', 'change'].forEach((t) => document.addEventListener(t, (ev) => { const el = ev.target && ev.target.closest && ev.target.closest('[data-id]'); if (el && byId(el.dataset.id)) A.ahSet(byId(el.dataset.id)); }, true));
  document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('[data-act^="ahc-"]'); if (!b) return; ev.preventDefault(); const act = b.dataset.act;
    if (act === 'ahc-adel') A.ahAdelantar(b.dataset.id);
    else if (act === 'ahc-rep') A.ahReprogramar(b.dataset.id);
    else if (act === 'ahc-f') { F.st = b.dataset.st; document.querySelectorAll('[data-act="ahc-f"]').forEach((x) => x.classList.toggle('on', x === b)); filtrar(); }
    else if (act === 'ahc-avisar' || act === 'ahc-saltar') { const x = A.ahAvisos().find((y) => y.key === b.dataset.k); if (!x) return; if (act === 'ahc-avisar') window.open(A.waLink(x.p.phone, A.ahAvisoTxt(x)), '_blank', 'noopener'); marcar([x.key], act === 'ahc-avisar' ? 'enviado' : 'no enviado'); }
    else if (act === 'ahc-wa') { const p = byId(b.dataset.id), k = A.ahorroCalc(p); const x = { p, k, tipo: k.atrasado > 0.5 ? 'atraso' : 'vence', dias: k.prox ? Math.max(0, Math.round((sod(k.prox) - sod(new Date())) / DAY)) : 1 };
      let t = A.ahAvisoTxt(x); if (x.tipo === 'vence' && x.dias > 1) t = t.replace(/ (hoy|mañana) toca el pago/, ' el ' + fd(k.prox) + ' toca el pago'); window.open(A.waLink(p.phone, t), '_blank', 'noopener'); }
  });
})();
