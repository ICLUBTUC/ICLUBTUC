/* ICLUB · Fondos de gastos.
   Capitales separados dentro de ICLUB: la GANANCIA de cada fondo paga un gasto fijo (ej: la cuota de la moto).
   Regla de oro: el capital del fondo nunca se usa para pagar el gasto, solo su ganancia.
   Datos en db.fondos = [{ id, name, rend, gasto:{cuota,n,inicio}, aportes:[{id,f,ars,nota,tipo,mes}], retiros:[{id,f,ars,mes}], decision:{'AAAA-MM':'reinvertido'|'retirado'}, modo }] */
(function () {
  'use strict';
  const A = window.ICA, M = window.ICLUBMetrics; const { esc } = A;
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const list = () => A.db.fondos || [];
  const money = (n) => A.ars(Math.round(n));
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  const mesTxt = (d) => MESES[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
  const MES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dmy = (v) => { const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(v || ''); };
  const ymd = (v) => { const d = M.parseDate(v); return d ? iso(d) : ''; };
  const fechaCuota = (f, i) => { const ini = M.parseDate(f.gasto.inicio) || new Date(); return new Date(ini.getFullYear(), ini.getMonth() + i, Math.min(ini.getDate(), 28)); };

  /* ---------- Cálculos ---------- */
  /* Monto de la cuota N (1 = la primera). Si una cuota tiene otro monto (ej. la 1ª), está en gasto.montos. */
  A.fondoCuota = (f, i) => { const m = (f.gasto && f.gasto.montos) || {}; return Number(m[i]) > 0 ? Number(m[i]) : Number(f.gasto.cuota) || 0; };
  A.fondoCalc = (f) => {
    const r = (Number(f.rend) || 0) / 100, base = Number(f.gasto.cuota) || 0, n = Math.max(1, Number(f.gasto.n) || 1), hoy = new Date(), kHoy = key(hoy);
    const ini = fechaCuota(f, 0); let cuotaN = (hoy.getFullYear() - ini.getFullYear()) * 12 + hoy.getMonth() - ini.getMonth() + 1; if (cuotaN < 1) cuotaN = 0;
    const cuota = A.fondoCuota(f, Math.min(Math.max(1, cuotaN), n));
    const capital = r2((f.aportes || []).reduce((s, a) => s + Number(a.ars || 0), 0));
    /* La ganancia de este mes se calcula con el capital de antes de reinvertir el excedente de este mismo mes. */
    const capMes = r2(capital - (f.aportes || []).filter((a) => a.tipo === 'reinversion' && a.mes === kHoy).reduce((s, a) => s + Number(a.ars || 0), 0));
    const ganancia = r2(capMes * r), dif = r2(ganancia - cuota), sueldo = r2(Math.max(0, -dif)), excedente = r2(Math.max(0, dif));
    const meta = r > 0 ? r2(base / r) : 0, pctMeta = meta > 0 ? Math.min(100, Math.round(capital / meta * 1000) / 10) : 100, faltaMeta = r2(Math.max(0, meta - capital));
    const terminado = cuotaN > n, empieza = cuotaN === 0;
    const decision = (f.decision || {})[kHoy] || '';
    return { r, cuota, base, n, capital, capMes, ganancia, dif, sueldo, excedente, meta, pctMeta, faltaMeta, cuotaN: Math.min(cuotaN, n), terminado, empieza, kHoy, decision, retirado: r2((f.retiros || []).reduce((s, x) => s + Number(x.ars || 0), 0)) };
  };
  /* Proyección mes a mes desde la cuota de este mes (o la primera, si todavía no empezó) hasta la última. */
  A.fondoProyeccion = (f, modo) => {
    const k = A.fondoCalc(f), rows = []; if (k.terminado) return { rows, k };
    let cap = k.capMes; const desde = Math.max(1, k.cuotaN);
    for (let i = desde; i <= k.n; i++) {
      const cq = A.fondoCuota(f, i), g = r2(cap * k.r), sueldo = r2(Math.max(0, cq - g)), exc = r2(Math.max(0, g - cq));
      rows.push({ i, fecha: fechaCuota(f, i - 1), capital: cap, ganancia: g, cuota: cq, sueldo, excedente: exc, sola: g >= cq - 0.5 });
      if (modo === 'reinvertir') cap = r2(cap + exc);
    }
    const tot = rows.reduce((s, x) => ({ sueldo: s.sueldo + x.sueldo, excedente: s.excedente + x.excedente, ganancia: s.ganancia + x.ganancia, cuota: s.cuota + x.cuota }), { sueldo: 0, excedente: 0, ganancia: 0, cuota: 0 });
    return { rows, k, tot, capFinal: modo === 'reinvertir' ? cap : k.capMes, solaDesde: rows.find((x) => x.sola) };
  };
  A.fondosTotal = () => list().reduce((s, f) => s + A.fondoCalc(f).capital, 0);

  /* ---------- Pantalla ---------- */
  const kpi = (lbl, num, sub, cls) => '<div class="fd-kpi' + (cls ? ' ' + cls : '') + '"><span>' + lbl + '</span><b>' + num + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  const proyTabla = (f) => {
    const modo = f.modo === 'retirar' ? 'retirar' : 'reinvertir', p = A.fondoProyeccion(f, modo); if (!p.rows.length) return '<p class="small muted">El gasto ya terminó.</p>';
    const seg = '<div class="seg" style="margin:8px 0"><button type="button" data-act="fd-modo" data-id="' + esc(f.id) + '" data-v="reinvertir" class="' + (modo === 'reinvertir' ? 'on' : '') + '">Reinvertir excedente</button><button type="button" data-act="fd-modo" data-id="' + esc(f.id) + '" data-v="retirar" class="' + (modo === 'retirar' ? 'on' : '') + '">Retirar excedente</button></div>';
    const resumen = '<p class="small" style="margin:4px 0 8px">' + (p.tot.sueldo > 0.5 ? 'Hasta la última cuota vas a poner del sueldo <b class="bad">' + money(p.tot.sueldo) + '</b>' : 'No vas a tener que poner nada del sueldo') + (p.tot.excedente > 0.5 ? ' y te van a sobrar <b class="good">' + money(p.tot.excedente) + '</b> (' + (modo === 'reinvertir' ? 'reinvertidos' : 'retirados') + ')' : '') + '. ' + (p.solaDesde ? 'La cuota se paga sola desde la cuota ' + p.solaDesde.i + ' (' + mesTxt(p.solaDesde.fecha) + ').' : 'Con este capital la cuota no llega a pagarse sola: sumá aportes para llegar a la meta.') + ' Capital al final: <b>' + money(p.capFinal) + '</b> (sigue siendo tuyo).</p>';
    return seg + resumen + '<div class="table-wrap"><table class="table fd-tabla"><thead><tr><th>Cuota</th><th>Mes</th><th class="num">Capital</th><th class="num">Ganancia</th><th class="num">Cuota</th><th class="num">Pone el sueldo</th><th class="num">Excedente</th></tr></thead><tbody>' +
      p.rows.map((x) => '<tr' + (x.i === p.k.cuotaN ? ' class="fd-hoy"' : '') + '><td>' + x.i + '/' + p.k.n + '</td><td>' + mesTxt(x.fecha) + '</td><td class="num">' + money(x.capital) + '</td><td class="num">' + money(x.ganancia) + '</td><td class="num">' + money(x.cuota) + '</td><td class="num' + (x.sueldo > 0.5 ? ' bad strong' : ' muted') + '">' + (x.sueldo > 0.5 ? money(x.sueldo) : '—') + '</td><td class="num' + (x.excedente > 0.5 ? ' good strong' : ' muted') + '">' + (x.excedente > 0.5 ? money(x.excedente) : '—') + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td colspan="3" class="strong">Total</td><td class="num strong">' + money(p.tot.ganancia) + '</td><td class="num strong">' + money(p.tot.cuota) + '</td><td class="num strong bad">' + money(p.tot.sueldo) + '</td><td class="num strong good">' + money(p.tot.excedente) + '</td></tr></tfoot></table></div>';
  };
  const card = (f) => {
    const k = A.fondoCalc(f), mes = MES_LARGO[new Date().getMonth()];
    const estado = k.terminado ? A.chip('Gasto terminado', 'muted') : k.empieza ? A.chip('Arranca el ' + mesTxt(fechaCuota(f, 0)), 'muted') : A.chip('Cuota ' + k.cuotaN + ' de ' + k.n, 'brand');
    let accion = '';
    if (!k.terminado && !k.empieza) {
      if (k.sueldo > 0.5) accion = '<div class="fd-alerta bad">Este mes (' + mes + ') la ganancia no alcanza: <b>poné ' + money(k.sueldo) + ' del sueldo</b> para completar la cuota.</div>';
      else if (k.excedente > 0.5) accion = k.decision ? '<div class="fd-alerta good">Excedente de ' + mes + ': <b>' + money(k.excedente) + ' ' + (k.decision === 'reinvertido' ? 'reinvertido ✓' : 'retirado ✓') + '</b> <button type="button" class="btn-sm btn-2" data-act="fd-deshacer" data-id="' + esc(f.id) + '">Deshacer</button></div>'
        : '<div class="fd-alerta good">Este mes (' + mes + ') te sobran <b>' + money(k.excedente) + '</b> después de pagar la cuota. <span class="fd-btns"><button type="button" class="btn-good btn-sm" data-act="fd-reinvertir" data-id="' + esc(f.id) + '">Reinvertir (se suma al capital)</button><button type="button" class="btn-2 btn-sm" data-act="fd-retirar" data-id="' + esc(f.id) + '">Retirar</button></span></div>';
      else accion = '<div class="fd-alerta good">Este mes la ganancia paga justo la cuota.</div>';
    }
    const ap = (f.aportes || []).slice().reverse();
    return '<div class="card fd-card"><div class="card-head"><div><h2>' + esc(f.name) + ' ' + estado + '</h2><p>Cuota de ' + money(k.base) + ' × ' + k.n + (Object.keys((f.gasto && f.gasto.montos) || {}).length ? ' (con cuotas de otro monto)' : '') + ' · desde ' + esc(mesTxt(fechaCuota(f, 0))) + ' hasta ' + esc(mesTxt(fechaCuota(f, k.n - 1))) + ' · rinde ' + (Number(f.rend) || 0) + '% mensual</p></div><div class="spacer"></div><button class="btn-good btn-sm" data-act="fd-aporte" data-id="' + esc(f.id) + '">+ Aporte</button><button class="btn-2 btn-sm" data-act="fd-editar" data-id="' + esc(f.id) + '">Editar</button></div>' +
      '<div class="fd-kpis">' + kpi('Capital del fondo', money(k.capital), 'no se toca') + kpi('Ganancia del mes', money(k.ganancia), (Number(f.rend) || 0) + '% del capital') + kpi('Cuota', money(k.cuota), k.terminado ? 'terminada' : 'cuota ' + Math.max(1, k.cuotaN) + ' de ' + k.n) + (k.dif < -0.5 ? kpi('Pone el sueldo', money(k.sueldo), 'falta para la cuota', 'bad') : kpi('Excedente', money(k.excedente), 'sobra después de la cuota', 'good')) + '</div>' + accion +
      '<div class="fd-meta"><div class="fd-meta-t"><span>Meta para que la cuota se pague sola: <b>' + money(k.meta) + '</b> <small class="muted">(cuota ÷ ' + (Number(f.rend) || 0) + '%)</small></span><span class="' + (k.faltaMeta > 0.5 ? '' : 'good') + '">' + (k.faltaMeta > 0.5 ? 'te faltan <b>' + money(k.faltaMeta) + '</b>' : '¡Meta cumplida! ✓') + '</span></div><div class="fd-bar"><i style="width:' + k.pctMeta + '%"></i></div><div class="small muted">' + k.pctMeta + '% de la meta</div></div>' +
      '<details class="fd-det"><summary>Aportes al capital (' + ap.length + ')</summary><div class="list">' + (ap.length ? ap.map((a) => '<div class="item"><div class="grow"><span class="strong">' + money(a.ars) + '</span><div class="sub-t">' + esc(a.f) + ' · ' + (a.tipo === 'reinversion' ? 'Reinversión del excedente' : esc(a.nota || 'Aporte')) + '</div></div><button class="btn-sm btn-2" data-act="fd-del-aporte" data-id="' + esc(f.id) + '" data-a="' + esc(a.id) + '" title="Borrar aporte">✕</button></div>').join('') : '<div class="empty">Sin aportes.</div>') + '</div>' + ((f.retiros || []).length ? '<p class="small muted" style="margin-top:6px">Excedentes retirados: ' + money(k.retirado) + '</p>' : '') + '</details>' +
      '<details class="fd-det" open><summary>Proyección mes a mes</summary>' + proyTabla(f) + '</details></div>';
  };
  A.extra = A.extra || {};
  A.extra.fondos = () => {
    const fs = list(), ks = fs.map(A.fondoCalc), tot = ks.reduce((s, k) => ({ cap: s.cap + k.capital, g: s.g + (k.terminado || k.empieza ? 0 : k.ganancia), c: s.c + (k.terminado || k.empieza ? 0 : k.cuota), su: s.su + (k.terminado || k.empieza ? 0 : k.sueldo) }), { cap: 0, g: 0, c: 0, su: 0 });
    const head = '<div class="page-head"><div><h1>Fondos de gastos</h1><p>Capital separado que se invierte en iCLUB: la ganancia paga un gasto fijo y el capital no se toca.</p></div><div class="spacer"></div><button class="btn btn-brand" data-act="fd-nuevo">+ Nuevo fondo</button></div>';
    if (!fs.length) return head + '<div class="card"><div class="empty" style="padding:28px 10px"><p class="strong" style="font-size:17px">Todavía no tenés fondos.</p><p class="muted">Creá uno por cada gasto grande: la ganancia de su capital paga la cuota.</p><button class="btn btn-brand" data-act="fd-nuevo" style="margin-top:12px">+ Crear mi primer fondo</button></div></div>';
    return head + '<div class="kpis" style="margin-bottom:16px">' +
      '<div class="kpi"><span class="lbl">En fondos</span><span class="num">' + money(tot.cap) + '</span><span class="sub">' + fs.length + ' fondo' + (fs.length === 1 ? '' : 's') + ' · aparte del capital de ICLUB</span></div>' +
      '<div class="kpi"><span class="lbl">Ganancia este mes</span><span class="num">' + money(tot.g) + '</span><span class="sub">de todos los fondos</span></div>' +
      '<div class="kpi"><span class="lbl">Cuotas este mes</span><span class="num">' + money(tot.c) + '</span><span class="sub">gastos fijos</span></div>' +
      '<div class="kpi"><span class="lbl">Del sueldo este mes</span><span class="num ' + (tot.su > 0.5 ? 'bad' : 'good') + '">' + money(tot.su) + '</span><span class="sub">' + (tot.su > 0.5 ? 'para completar las cuotas' : 'las cuotas se pagan solas') + '</span></div></div>' +
      fs.map(card).join('');
  };
  /* Tarjeta para la pantalla de Capital: aparte del capital de ICLUB, sumado en el total invertido. */
  A.fondosCard = (capitalTotal) => { const fs = list(); if (!fs.length) return ''; const t = A.fondosTotal();
    return '<div class="card" style="margin-top:16px"><div class="card-head"><div><h2>Fondos de gastos</h2><p>Capital aparte: su ganancia paga gastos fijos. No está en tus cuentas.</p></div><div class="spacer"></div><a class="btn-2 btn-sm" href="#fondos">Ver fondos</a></div>' +
      '<div class="cap-sum"><div><span>Capital total de ICLUB</span><b>' + money(capitalTotal) + '</b></div><span class="op">+</span>' + fs.map((f) => '<div><span>' + esc(f.name) + '</span><b>' + money(A.fondoCalc(f).capital) + '</b></div>').join('<span class="op">+</span>') + '<span class="op">=</span><div class="tot"><span>Total invertido</span><b>' + money(capitalTotal + t) + '</b></div></div></div>'; };

  /* ---------- Formularios ---------- */
  const fondoForm = (f) => { const ed = !!f, x = f || { name: '', rend: 20, gasto: { cuota: '', n: '', inicio: A.today() } }, prim = false;
    return '<form id="fdForm" class="grid"' + (ed ? ' data-id="' + esc(x.id) + '"' : '') + '><label class="f">Nombre del fondo<input name="name" required maxlength="40" value="' + esc(ed || prim ? x.name : '') + '" placeholder="Ej: Moto"></label>' +
      (ed ? '' : '<div class="grid g2"><label class="f">Capital inicial ($)<input name="capital" inputmode="decimal" placeholder="0"></label><label class="f">De dónde viene<input name="nota" maxlength="60" placeholder="Ej: venta de la moto vieja"></label></div>') +
      '<label class="f">Rendimiento mensual estimado (%)<input name="rend" inputmode="decimal" value="' + esc(x.rend) + '"></label>' +
      '<h3 class="ah-h">Gasto que paga</h3><div class="grid g3"><label class="f">Cuota ($)<input name="cuota" inputmode="decimal" required value="' + esc(ed || prim ? x.gasto.cuota : '') + '"></label><label class="f">Cantidad de cuotas<input name="n" inputmode="numeric" required value="' + esc(ed || prim ? x.gasto.n : '') + '"></label><label class="f">Fecha de la 1ª cuota<input type="date" name="inicio" required value="' + esc(ymd(x.gasto.inicio) || iso(new Date())) + '"></label></div>' +
      (ed ? '<details class="fd-montos"' + (Object.keys(x.gasto.montos || {}).length ? ' open' : '') + '><summary>Cuotas con otro monto (ej. la 1ª distinta)</summary><p class="small muted">Dejá vacío lo que es igual a la cuota normal.</p><div class="fd-montos-g">' + Array.from({ length: Math.min(120, Number(x.gasto.n) || 0) }, (_, j) => '<label class="f">Cuota ' + (j + 1) + '<input name="m' + (j + 1) + '" inputmode="decimal" placeholder="' + esc(x.gasto.cuota) + '" value="' + esc((x.gasto.montos || {})[j + 1] || '') + '"></label>').join('') + '</div></details>' : '<label class="f">1ª cuota de otro monto ($) <small class="muted">opcional</small><input name="cuota1" inputmode="decimal" placeholder="Igual que las demás"></label>') +
      '<p class="note" id="fdMeta"></p><div class="row-flex"><button class="btn-good">' + (ed ? 'Guardar' : 'Crear fondo') + '</button>' + (ed ? '<button type="button" class="btn-2 x-del" data-act="fd-borrar" data-id="' + esc(x.id) + '">Borrar fondo</button>' : '') + '</div></form>'; };
  const metaTxt = (f) => { const e = f.elements, c = A.num(e.cuota.value), r = A.num(e.rend.value), cap = e.capital ? A.num(e.capital.value) : 0; A.$('#fdMeta').innerHTML = c > 0 && r > 0 ? 'Para que la cuota se pague sola necesitás <b>' + money(c / (r / 100)) + '</b> de capital (' + money(c) + ' ÷ ' + r + '%).' + (cap > 0 ? ' Con ' + money(cap) + ' ganás ' + money(cap * r / 100) + ' por mes: ' + (cap * r / 100 >= c ? 'la cuota se paga sola ✓' : 'del sueldo ponés ' + money(c - cap * r / 100) + '.') : '') : 'Poné la cuota y el rendimiento.'; };
  A.fondoNuevo = () => { A.modal('Nuevo fondo de gastos', fondoForm(null), { noFocus: true }); const f = A.$('#fdForm'); f.addEventListener('input', () => metaTxt(f)); metaTxt(f); };
  A.fondoEditar = (id) => { const x = list().find((y) => y.id === id); if (!x) return; A.modal('Editar fondo · ' + x.name, fondoForm(x), { noFocus: true }); const f = A.$('#fdForm'); f.addEventListener('input', () => metaTxt(f)); metaTxt(f); };
  A.fondoAporte = (id) => { const x = list().find((y) => y.id === id); if (!x) return; A.modal('Aporte al capital · ' + x.name, '<form id="fdAporteForm" class="grid" data-id="' + esc(id) + '"><div class="grid g2"><label class="f">Monto ($)<input name="ars" inputmode="decimal" required></label><label class="f">Fecha<input type="date" name="f" value="' + iso(new Date()) + '"></label></div><label class="f">De dónde viene<input name="nota" maxlength="60" placeholder="Ej: pago del comprador de la moto vieja"></label><p class="small muted">El aporte se suma al capital del fondo. Ese capital no se usa para pagar el gasto: solo su ganancia.</p><button class="btn-good">Sumar al capital</button></form>'); };

  const save = (fn, msg) => A.act(async () => { const next = A.clone(A.db); next.fondos = (next.fondos || []).map((f) => ({ ...f })); const desc = fn(next); await A.saveDb(next, desc); A._keepScroll = true; A.closeModal(); A.render(); }, msg);
  const fondo = (next, id) => { const f = next.fondos.find((x) => x.id === id); if (!f) throw Error('No encontré el fondo.'); f.aportes = (f.aportes || []).slice(); f.retiros = (f.retiros || []).slice(); f.decision = { ...(f.decision || {}) }; return f; };

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act^="fd-"]'); if (!b) return; ev.preventDefault(); const act = b.dataset.act, id = b.dataset.id;
    if (act === 'fd-nuevo') A.fondoNuevo();
    else if (act === 'fd-editar') A.fondoEditar(id);
    else if (act === 'fd-aporte') A.fondoAporte(id);
    else if (act === 'fd-modo') save((next) => { const f = fondo(next, id); f.modo = b.dataset.v; return 'Fondo ' + f.name + ': proyección ' + (f.modo === 'retirar' ? 'retirando' : 'reinvirtiendo') + ' el excedente'; });
    else if (act === 'fd-reinvertir' || act === 'fd-retirar') { const k = A.fondoCalc(list().find((x) => x.id === id)); if (!(k.excedente > 0.5)) return;
      save((next) => { const f = fondo(next, id); if (f.decision[k.kHoy]) throw Error('El excedente de este mes ya está decidido.'); if (act === 'fd-reinvertir') { f.aportes.push({ id: A.uid(), f: A.today(), at: new Date().toISOString(), ars: k.excedente, tipo: 'reinversion', mes: k.kHoy }); f.decision[k.kHoy] = 'reinvertido'; } else { f.retiros.push({ id: A.uid(), f: A.today(), ars: k.excedente, mes: k.kHoy }); f.decision[k.kHoy] = 'retirado'; } return 'Fondo ' + f.name + ': excedente de ' + k.kHoy + ' ' + f.decision[k.kHoy] + ' (' + money(k.excedente) + ')'; }, act === 'fd-reinvertir' ? 'Excedente reinvertido: se sumó al capital.' : 'Excedente retirado.'); }
    else if (act === 'fd-deshacer') save((next) => { const f = fondo(next, id), kk = key(new Date()); f.aportes = f.aportes.filter((a) => !(a.tipo === 'reinversion' && a.mes === kk)); f.retiros = f.retiros.filter((r) => r.mes !== kk); delete f.decision[kk]; return 'Fondo ' + f.name + ': se deshizo la decisión del excedente de ' + kk; }, 'Listo, podés decidir de nuevo.');
    else if (act === 'fd-del-aporte') { if (!confirm('¿Borrar este aporte del capital del fondo?')) return; save((next) => { const f = fondo(next, id), a = f.aportes.find((y) => y.id === b.dataset.a); f.aportes = f.aportes.filter((y) => y.id !== b.dataset.a); if (a && a.tipo === 'reinversion') delete f.decision[a.mes]; return 'Fondo ' + f.name + ': aporte borrado ' + (a ? money(a.ars) : ''); }, 'Aporte borrado.'); }
    else if (act === 'fd-borrar') { const f0 = list().find((x) => x.id === id); if (!f0 || !confirm('¿Borrar el fondo "' + f0.name + '"? Se pierden sus aportes y su proyección.')) return; save((next) => { next.fondos = next.fondos.filter((x) => x.id !== id); return 'Fondo borrado: ' + f0.name; }, 'Fondo borrado.'); }
  });
  document.addEventListener('submit', (ev) => {
    const f = ev.target; if (f.id !== 'fdForm' && f.id !== 'fdAporteForm') return; ev.preventDefault(); const e = f.elements;
    if (f.id === 'fdAporteForm') { const ars = r2(A.num(e.ars.value)); if (!(ars > 0)) { A.toast('Poné el monto.', true); return; }
      save((next) => { const x = fondo(next, f.dataset.id); x.aportes.push({ id: A.uid(), f: dmy(e.f.value) || A.today(), at: new Date().toISOString(), ars, nota: e.nota.value.trim().slice(0, 60), tipo: 'aporte' }); return 'Fondo ' + x.name + ': aporte al capital ' + money(ars); }, 'Aporte sumado al capital.'); return; }
    const cuota = r2(A.num(e.cuota.value)), n = Math.round(A.num(e.n.value)), rend = r2(A.num(e.rend.value)), name = e.name.value.trim();
    if (!name || !(cuota > 0) || !(n >= 1) || !(rend > 0) || !e.inicio.value) { A.toast('Completá nombre, rendimiento, cuota, cantidad de cuotas y fecha.', true); return; }
    const gasto = { cuota, n: Math.min(120, n), inicio: dmy(e.inicio.value) }, montos = {};
    if (e.cuota1 && A.num(e.cuota1.value) > 0 && r2(A.num(e.cuota1.value)) !== cuota) montos[1] = r2(A.num(e.cuota1.value));
    for (let j = 1; j <= gasto.n; j++) { const el = e['m' + j]; if (el && A.num(el.value) > 0 && r2(A.num(el.value)) !== cuota) montos[j] = r2(A.num(el.value)); }
    if (Object.keys(montos).length) gasto.montos = montos;
    if (f.dataset.id) { save((next) => { const x = fondo(next, f.dataset.id); Object.assign(x, { name: name.slice(0, 40), rend, gasto }); return 'Fondo editado: ' + x.name; }, 'Fondo guardado.'); return; }
    const cap = r2(A.num(e.capital.value));
    save((next) => { const x = { id: A.uid(), at: new Date().toISOString(), name: name.slice(0, 40), rend, gasto, aportes: cap > 0 ? [{ id: A.uid(), f: A.today(), at: new Date().toISOString(), ars: cap, nota: e.nota.value.trim().slice(0, 60) || 'Capital inicial', tipo: 'aporte' }] : [], retiros: [], decision: {}, modo: 'reinvertir' }; next.fondos.push(x); return 'Fondo nuevo: ' + x.name + ' (capital ' + money(cap) + ', cuota ' + money(cuota) + ' × ' + gasto.n + ')'; }, 'Fondo creado.');
  });
})();
