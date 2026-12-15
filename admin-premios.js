/* ICLUB · Programa de puntualidad: premiar al que paga a tiempo y que el interés por atraso quede claro.
   - Puntualidad del cliente: % de sus cuotas vencidas que pagó a tiempo (sale del mismo cálculo que el puntaje).
   - Premio: si su puntualidad llega al mínimo de Ajustes (80% por defecto) y no debe nada vencido, le corresponde el premio
     (por defecto "un accesorio de regalo en tu próxima compra"). Al entregarlo se marca; vuelve a ganarlo con nuevas cuotas a tiempo.
   - Interés por atraso: es el de Ajustes → Mora. Se cobra al registrar el pago (aparte de la cuota) y sale en el recibo.
   - Todo esto se le explica al cliente: en el portal, en los comprobantes y en los mensajes. */
(function () {
  'use strict';
  const A = window.ICA, M = window.ICLUBMetrics, P = window.ICLUBCollectionPlan; const { esc } = A;
  const DAY = 86400000, sod = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

  A.premioCfg = () => Object.assign({ on: true, pct: 80, min: 3, texto: 'un accesorio de regalo en tu próxima compra' }, (A.db.settings && A.db.settings.premio) || {});

  /* Cuotas vencidas y cómo se pagaron. desde: solo cuenta cuotas pagadas después de esa fecha (para volver a ganar el premio). */
  const cuotas = (phone, desde) => { const c = A.db.clients[phone], out = []; if (!c) return out; const hoy = sod(new Date()), g = Number((A.db.settings && A.db.settings.moraGracia) ?? 3) || 0;
    (c.movs || []).filter((m) => m.tipo === 'Compra' && m.finan).forEach((pm) => { let pc; try { pc = P._planCalc(c, pm); } catch (_) { return; }
      pc.cuotas.forEach((q) => { if (!q.dt || q.cancelada) return; const due = sod(q.dt); if (due > hoy && !q.done) return;
        const pd = q.done ? sod((q.pay && P._parseDate(q.pay.f)) || due) : hoy, late = Math.round((pd - due) / DAY);
        if (!q.done && late <= g) return; if (desde && q.done && pd <= sod(desde)) return;
        out.push({ ok: q.done && late <= g, late, done: q.done }); }); });
    return out; };
  A.puntualidad = (phone, desde) => { const L = cuotas(phone, desde), n = L.length, ok = L.filter((x) => x.ok).length, venc = L.filter((x) => !x.done).length; return { n, ok, venc, pct: n ? Math.round(ok / n * 100) : null }; };
  A.premioEstado = (phone) => { const cfg = A.premioCfg(), c = A.db.clients[phone]; if (!cfg.on || !c) return null; const ult = (c.premios || []).slice(-1)[0];
    const t = A.puntualidad(phone), d = ult ? A.puntualidad(phone, ult.at) : t, gana = d.n >= cfg.min && d.pct >= cfg.pct && t.venc === 0;
    return { cfg, total: t, desde: d, gana, ult, falta: Math.max(0, cfg.min - d.n) }; };
  /* Reglas en una frase, para comprobantes y mensajes. */
  A.reglasTexto = () => { const st = A.db.settings || {}, cfg = A.premioCfg(), mo = A.pct(st.mora), L = [];
    if (cfg.on) L.push('Pagando tus cuotas a tiempo ganás ' + cfg.texto + '.');
    if (mo > 0) L.push('Si te atrasás, se suma un interés del ' + st.mora + '% por día' + (Number(st.moraGracia ?? 3) ? ' a partir del día ' + (Number(st.moraGracia ?? 3) + 1) + ' de atraso' : '') + (A.pct(st.moraTope ?? 20) ? ' (tope ' + (st.moraTope ?? 20) + '%)' : '') + '.');
    return L.join(' '); };

  /* ---------- Ajustes ---------- */
  const aj = A.extra && A.extra.ajustes;
  if (aj) A.extra.ajustes = () => { const h = aj(), cfg = A.premioCfg(), st = A.db.settings || {};
    const card = '<div class="card"><h2>Programa de puntualidad</h2><p class="small muted" style="margin:4px 0 12px">Al que paga a tiempo le corresponde un premio; al que se atrasa, el interés de la mora. El cliente lo ve en el portal, en los comprobantes y en los recordatorios.</p>' +
      '<form id="premioForm" class="grid"><label class="check"><input type="checkbox" name="on"' + (cfg.on ? ' checked' : '') + '> Activar el premio por pagar a tiempo</label>' +
      '<div class="grid g3"><label class="f">Premio<input name="texto" maxlength="80" value="' + esc(cfg.texto) + '"><small>Se lee: "ganás …".</small></label><label class="f">Puntualidad mínima (%)<input name="pct" inputmode="numeric" value="' + cfg.pct + '"><small>% de cuotas pagadas a tiempo.</small></label><label class="f">Cuotas mínimas<input name="min" inputmode="numeric" value="' + cfg.min + '"><small>Pagadas a tiempo para ganarlo.</small></label></div>' +
      '<div class="note">' + (A.pct(st.mora) > 0 ? 'Interés por atraso activo: ' + esc(st.mora) + '% por día (≈ ' + Math.round(A.pct(st.mora) * 30) + '% por mes), desde el día ' + (Number(st.moraGracia ?? 3) + 1) + ', tope ' + esc(st.moraTope ?? 20) + '%. Se cambia en <b>Recargo por mora</b>.' : 'El interés por atraso está apagado: activalo en <b>Recargo por mora</b> (más arriba).') + '<br>Así lo lee el cliente: <i>' + esc(A.reglasTexto() || '—') + '</i></div>' +
      '<button class="btn-good">Guardar</button></form></div>';
    const i = h.lastIndexOf('</div>'); return i > 0 ? h + card : h + card; };
  document.addEventListener('submit', (ev) => { const f = ev.target; if (f.id !== 'premioForm') return; ev.preventDefault(); const e = f.elements;
    const v = { on: e.on.checked, texto: e.texto.value.trim().slice(0, 80) || 'un accesorio de regalo en tu próxima compra', pct: Math.min(100, Math.max(1, Math.round(A.num(e.pct.value)) || 80)), min: Math.min(24, Math.max(1, Math.round(A.num(e.min.value)) || 3)) };
    A.saveSettings({ premio: v }, 'Programa de puntualidad guardado.'); });

  /* ---------- Registrar venta: aviso de premio ---------- */
  const banner = A.posCotBanner;
  A.posCotBanner = (pos) => { let h = banner ? banner(pos) : ''; const ph = pos && pos.client, x = ph && A.premioEstado(ph); if (!x) return h;
    if (x.gana) h = '<div class="note good" style="margin:4px 0 14px"><b>🎁 ' + esc(A.first(A.db.clients[ph].name)) + ' pagó a tiempo (' + x.desde.pct + '% de ' + x.desde.n + ' cuotas): le corresponde ' + esc(x.cfg.texto) + '.</b><br><button type="button" class="btn-2 btn-sm" data-act="prem-dar" data-ph="' + esc(ph) + '" style="margin-top:8px">Marcar premio entregado</button></div>' + h;
    return h; };
  /* ---------- Ficha del cliente: junto al puntaje ---------- */
  const sc = A.scoreCard;
  if (sc) A.scoreCard = (phone) => { const h = sc(phone), x = A.premioEstado(phone); if (!x) return h; const t = x.total;
    const linea = '<div class="note ' + (x.gana ? 'good' : 'info') + '" style="margin:0 0 14px">' + (t.pct == null ? 'Todavía no tiene cuotas vencidas: la puntualidad se mide desde la primera.' : 'Puntualidad: <b>' + t.pct + '%</b> (' + t.ok + ' de ' + t.n + ' cuotas a tiempo). ') + (x.gana ? '<b>Le corresponde ' + esc(x.cfg.texto) + '.</b> <button type="button" class="btn-link" data-act="prem-dar" data-ph="' + esc(phone) + '">Marcar entregado</button>' : t.venc ? 'Tiene cuotas vencidas: no suma para el premio hasta ponerse al día.' : x.falta ? 'Le faltan ' + x.falta + ' cuota' + (x.falta === 1 ? '' : 's') + ' a tiempo para el premio.' : 'Necesita ' + x.cfg.pct + '% de puntualidad para el premio.') + (x.ult ? '<div class="tiny muted">Último premio entregado: ' + esc(x.ult.f) + '</div>' : '') + '</div>';
    return h.replace('</div></div>', '</div></div>' + linea); };
  document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('[data-act="prem-dar"]'); if (!b) return; ev.preventDefault(); const ph = b.dataset.ph, x = A.premioEstado(ph); if (!x || !x.gana) return;
    A.act(async () => { const next = A.clone(A.db), c = next.clients[ph]; c.premios = (c.premios || []).concat([{ at: new Date().toISOString(), f: A.today(), que: x.cfg.texto, pct: x.desde.pct, by: (A.me && A.me.name) || '' }]); await A.saveDb(next, 'Premio por puntualidad entregado a ' + (c.name || ph)); A._keepScroll = true; A.render(); }, 'Premio marcado como entregado.'); });

  /* ---------- Recibo por WhatsApp: interés cobrado y cómo viene su puntualidad ---------- */
  const rec = A.paymentReceipt;
  if (rec) A.paymentReceipt = (phone, doc, amount, rc) => { rec(phone, doc, amount, rc); const ta = A.$('#rcText'); if (!ta) return; const c = A.db.clients[phone], pay = (c.movs || []).find((m) => m.tipo === 'Pago' && m.doc === rc), x = A.premioEstado(phone), L = [];
    if (pay && pay.mora) L.push('Interés por atraso: ' + A.ars(pay.mora) + (pay.moraDias ? ' (' + pay.moraDias + ' días)' : ''));
    if (x && x.total.pct != null) L.push(x.gana ? '¡Pagaste a tiempo! Ganaste ' + x.cfg.texto + '.' : 'Tu puntualidad: ' + x.total.pct + '%. ' + (A.reglasTexto() || ''));
    if (!L.length) return; ta.value = /Gracias por confiar en ICLUB\./.test(ta.value) ? ta.value.replace(/\n+Gracias por confiar en ICLUB\./, '\n' + L.join('\n') + '\n\nGracias por confiar en ICLUB.') : ta.value + '\n' + L.join('\n'); const wa = ta.parentElement && ta.parentElement.querySelector('a.btn-wa'); if (wa) wa.href = A.waLink(phone, ta.value); };

  /* ---------- Recordatorio del día anterior: suma la regla ---------- */
  if (A.remText) { const rt = A.remText; A.remText = function () { const t = rt.apply(this, arguments), r = A.reglasTexto(); return r && t.indexOf(r) < 0 ? t + '\n' + r : t; }; }
})();
