/* ICLUB · Comprobantes en PDF (diseño premium, vectorial, con acentos).
   Tipos: Pago (recibo), Compra (con plan de cuotas y pagos), Nota de crédito, Reintegro, Saldo anterior y Estado de cuenta. */
(function (root) {
  'use strict';
  const P = () => root.ICLUBCollectionPlan;
  const C = { navy: [11, 18, 32], navy2: [22, 33, 56], ink: [17, 24, 39], muted: [107, 114, 128], light: [156, 163, 175], line: [229, 231, 235], soft: [244, 246, 250], blue: [10, 132, 255], blueSoft: [230, 241, 255], green: [22, 163, 74], greenSoft: [220, 252, 231], red: [220, 38, 38], redSoft: [254, 226, 226], amber: [217, 119, 6], amberSoft: [254, 243, 199], white: [255, 255, 255] };
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const nf0 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }), nf2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = (n) => { const v = r2(n), neg = v < 0, a = Math.abs(v); return (neg ? '- ' : '') + '$ ' + (Math.abs(a - Math.round(a)) < 0.005 ? nf0.format(Math.round(a)) : nf2.format(a)); };
  const productOf = (m) => (m && (m.prodName || String(m.det || m.doc || '').split(' · ')[0])) || 'Compra';
  const parse = (s) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '')); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; };
  const balanceOf = (movs) => r2(movs.reduce((a, m) => a - Number(m.imp || 0), 0));
  const biz = (db) => Object.assign({ name: 'ICLUB', tagline: 'Tecnología · Financiación propia', wa: '', ig: '', dir: 'San Miguel de Tucumán', alias: 'ICLUBTUC', nota: '', promoOn: true, promoTitle: 'Recomendá ICLUB y ganá', promo: 'Si un amigo compra diciendo tu código, te bonificamos en tu próxima cuota. Consultá los detalles por WhatsApp.' }, (db.settings && db.settings.biz) || {});

  function setup(db, kind, number, date) {
    const J = root.jspdf && root.jspdf.jsPDF; if (!J) throw Error('No se pudo cargar el generador de PDF.');
    const fonts = root.ICLUBDocFonts; if (!fonts) throw Error('Falta document-fonts.js en la página publicada.');
    const doc = new J({ unit: 'mm', format: 'a4', compress: true });
    for (const st of ['normal', 'bold']) { doc.addFileToVFS('ICLUB-' + st + '.ttf', fonts[st]); doc.addFont('ICLUB-' + st + '.ttf', 'ICLUB', st); }
    const B = biz(db); doc.setProperties({ title: B.name + ' · ' + kind + ' ' + (number || ''), author: B.name, creator: B.name + ' Gestión' });
    const W = 210, M = 16, CW = W - M * 2; let y = 0;
    const fill = (c) => doc.setFillColor(c[0], c[1], c[2]), stroke = (c) => doc.setDrawColor(c[0], c[1], c[2]), color = (c) => doc.setTextColor(c[0], c[1], c[2]);
    const font = (size, bold) => { doc.setFont('ICLUB', bold ? 'bold' : 'normal'); doc.setFontSize(size); };
    const alpha = (a, fn) => { if (doc.GState) { doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: a })); fn(); doc.restoreGraphicsState(); } };
    const t = (s, x, yy, o) => doc.text(String(s == null ? '' : s), x, yy, o || {});

    function header(first) {
      fill(C.navy); doc.rect(0, 0, W, first ? 44 : 24, 'F');
      alpha(0.22, () => { fill(C.blue); doc.circle(W - 8, first ? -6 : -14, first ? 46 : 30, 'F'); });
      alpha(0.12, () => { fill(C.blue); doc.circle(W - 58, first ? 30 : 16, first ? 11 : 6, 'F'); });
      fill(C.blue); doc.rect(0, first ? 44 : 24, W, 1.4, 'F');
      color(C.white); font(first ? 30 : 17, true); t(B.name, M, first ? 22 : 15);
      if (first) { font(7.2); color([166, 180, 204]); t(B.tagline.toUpperCase(), M, 29.5, { charSpace: 0.6 }); }
      font(first ? 7.4 : 6.8, true); color([166, 180, 204]); t(kind.toUpperCase(), W - M, first ? 15 : 11, { align: 'right', charSpace: 0.8 });
      if (first) { color(C.white); font(15, true); t(number || '', W - M, 24, { align: 'right' }); font(9); color([205, 214, 230]); t(date ? 'Emitido el ' + date : '', W - M, 31, { align: 'right' }); }
      else { color(C.white); font(9.5, true); t((number || '') + (date ? '  ·  ' + date : ''), W - M, 17, { align: 'right' }); }
      y = first ? 54 : 34;
    }
    function ensure(h) { if (y + h > 274) { doc.addPage(); header(false); return true; } return false; }
    function pill(text, x, yy, tone, align) {
      const tones = { good: [C.greenSoft, C.green], bad: [C.redSoft, C.red], warn: [C.amberSoft, C.amber], info: [C.blueSoft, C.blue], muted: [C.soft, C.muted], dark: [C.navy, C.white] }; const [bg, fg] = tones[tone] || tones.muted;
      font(6.8, true); const w = doc.getTextWidth(text.toUpperCase()) + 0.35 * text.length + 6, x0 = align === 'right' ? x - w : x;
      fill(bg); doc.roundedRect(x0, yy - 3.6, w, 5.4, 2.7, 2.7, 'F'); color(fg); t(text.toUpperCase(), x0 + w / 2, yy + 0.2, { align: 'center', charSpace: 0.35 }); return w;
    }
    function hero(label, amount, sub, pillText, tone) {
      ensure(34); heroY = y; fill(C.soft); doc.roundedRect(M, y, CW, 26, 3.5, 3.5, 'F'); fill(tone === 'bad' ? C.red : tone === 'good' ? C.green : C.blue); doc.roundedRect(M, y, 2.2, 26, 1.1, 1.1, 'F');
      font(7.2, true); color(C.muted); t(label.toUpperCase(), M + 9, y + 8, { charSpace: 0.7 });
      font(24, true); color(C.ink); t(typeof amount === 'string' ? amount : money(amount), M + 9, y + 17.8);
      if (sub) { font(8.4); color(C.muted); t(sub, M + 9, y + 22.8); }
      if (pillText) pill(pillText, W - M - 8, y + 8, tone, 'right');
      y += 32;
    }
    function boxes(cols) {
      const gap = 5, w = (CW - gap * (cols.length - 1)) / cols.length; let h = 0;
      const prepared = cols.map((col) => { font(8.6); const rows = col.rows.filter((r) => r && r[1] !== '' && r[1] != null).map(([k, v]) => [k, doc.splitTextToSize(String(v), w - 36)]); const hh = 12 + rows.reduce((a, r) => a + Math.max(1, r[1].length) * 4.3 + 1.6, 0) + 1; h = Math.max(h, hh); return { col, rows }; });
      ensure(h + 4);
      prepared.forEach(({ col, rows }, i) => {
        const x = M + i * (w + gap); stroke(C.line); doc.setLineWidth(0.3); doc.roundedRect(x, y, w, h, 3, 3, 'S');
        font(7, true); color(C.blue); t(col.title.toUpperCase(), x + 6, y + 7.5, { charSpace: 0.7 });
        let yy = y + 14; rows.forEach(([k, lines]) => { font(8.2); color(C.muted); t(k, x + 6, yy); font(8.6, true); color(C.ink); lines.forEach((ln, j) => t(ln, x + w - 6, yy + j * 4.3, { align: 'right' })); yy += Math.max(1, lines.length) * 4.3 + 1.6; });
      });
      y += h + 6;
    }
    function section(title, right) { ensure(16); font(10.5, true); color(C.ink); t(title, M, y); if (right) { font(8.2); color(C.muted); t(right, W - M, y, { align: 'right' }); } y += 3; stroke(C.line); doc.setLineWidth(0.3); doc.line(M, y, W - M, y); y += 5.5; }
    function paragraph(s, size, tone) { font(size || 9); const lines = doc.splitTextToSize(String(s), CW); lines.forEach((ln) => { ensure(5.5); font(size || 9); color(tone || C.ink); t(ln, M, y); y += (size || 9) * 0.48; }); y += 2.5; }
    function table(cols, rows) {
      const total = cols.reduce((a, c) => a + c.w, 0), k = CW / total; cols.forEach((c) => { c.ww = c.w * k; });
      const head = () => { fill(C.navy); doc.roundedRect(M, y - 4.6, CW, 7.6, 1.6, 1.6, 'F'); font(6.8, true); color(C.white); let x = M; cols.forEach((c) => { /* Encabezado que entra en su columna: mayúsculas si entra; si no, texto normal y más chico. */ let lab = c.label.toUpperCase(), cs = 0.45, fs = 6.8; const room = c.ww - 5; font(fs, true); if (doc.getTextWidth(lab) + cs * lab.length > room) { lab = c.label; cs = 0; while (fs > 5.6 && (font(fs, true), doc.getTextWidth(lab)) > room) fs -= 0.2; } t(lab, c.align === 'right' ? x + c.ww - 3 : c.align === 'center' ? x + c.ww / 2 : x + 3, y, { align: c.align || 'left', charSpace: cs }); font(6.8, true); x += c.ww; }); y += 6.6; };
      head();
      rows.forEach((row, ri) => {
        font(8.4); const cells = cols.map((c, i) => (c.pill ? [row[i]] : doc.splitTextToSize(String(row[i] == null ? '' : row[i]), c.ww - 6))); const h = Math.max(...cells.map((x) => (x[0] && x[0].text ? 1 : x.length))) * 4.1 + 2.9;
        if (ensure(h + 2)) head();
        if (row.highlight) { fill(C.blueSoft); doc.rect(M, y - 4.2, CW, h, 'F'); } else if (ri % 2) { fill(C.soft); doc.rect(M, y - 4.2, CW, h, 'F'); }
        let x = M; cols.forEach((c, i) => { const v = cells[i];
          if (c.pill && v[0] && v[0].text) pill(v[0].text, c.align === 'right' ? x + c.ww - 3 : x + 3, y - 0.2, v[0].tone, c.align === 'right' ? 'right' : 'left');
          else { v.forEach((ln, j) => { if (c.sub && j > 0) { font(6.8); color(C.muted); } else { font(8.4, !!c.bold || !!row.bold); color(c.tone ? c.tone(row) : C.ink); } t(ln, c.align === 'right' ? x + c.ww - 3 : c.align === 'center' ? x + c.ww / 2 : x + 3, y + j * (c.sub ? 3.6 : 4.2), { align: c.align || 'left' }); }); }
          x += c.ww; });
        y += h;
      });
      stroke(C.line); doc.setLineWidth(0.3); doc.line(M, y - 3.6, W - M, y - 3.6); y += 5;
    }
    function progress(done, total, label) {
      ensure(14); font(8.4, true); color(C.ink); t(label, M, y); font(8.4); color(C.muted); t(done + ' de ' + total + ' cuotas', W - M, y, { align: 'right' }); y += 3;
      fill(C.line); doc.roundedRect(M, y, CW, 2.6, 1.3, 1.3, 'F'); const p = total ? Math.min(1, done / total) : 0; if (p > 0) { fill(p >= 1 ? C.green : C.blue); doc.roundedRect(M, y, Math.max(2.6, CW * p), 2.6, 1.3, 1.3, 'F'); } y += 8;
    }
    function countdown(pc) {
      if (!pc || !pc.cuotas.length) return; const pend = pc.cuotas.filter((q) => !q.done), last = pc.cuotas[pc.cuotas.length - 1]; ensure(13);
      fill(pend.length ? C.blueSoft : C.greenSoft); doc.roundedRect(M, y - 4.6, CW, 9.6, 2.4, 2.4, 'F');
      font(9.4, true); color(pend.length ? C.blue : C.green);
      const txt = pend.length ? (pend.length === 1 ? '¡Te falta 1 sola cuota!' : 'Te faltan ' + pend.length + ' cuotas') + '  ·  terminás de pagar el ' + (last.d || '') : '¡Plan terminado! Pagaste todas las cuotas.';
      t(txt, M + 5, y + 1.4); if (pend.length) { font(8.2); color(C.muted); const dl = last.dt ? Math.max(0, Math.ceil((last.dt - new Date()) / 86400000)) : null; if (dl != null) t(dl === 0 ? 'hoy' : 'en ' + dl + ' días', W - M - 5, y + 1.4, { align: 'right' }); }
      y += 10;
    }
    function promo(code) {
      if (!B.promoOn || !B.promo) return; font(8.6); const lines = doc.splitTextToSize(B.promo, CW - 62); const h = Math.max(20, 12 + lines.length * 4.2); ensure(h + 4);
      fill(C.navy); doc.roundedRect(M, y, CW, h, 3.5, 3.5, 'F'); alpha(0.22, () => { fill(C.blue); doc.circle(M + CW - 30, y + h / 2, h / 2 - 1.2, 'F'); });
      font(7, true); color([120, 180, 255]); t((B.promoTitle || 'Recomendá y ganá').toUpperCase(), M + 7, y + 7.5, { charSpace: 0.7 });
      font(8.6); color(C.white); lines.forEach((ln, k) => t(ln, M + 7, y + 13 + k * 4.2));
      if (code) { font(6.6, true); color([166, 180, 204]); t('TU CÓDIGO', W - M - 30, y + h / 2 - 3.2, { align: 'center', charSpace: 0.6 }); font(12, true); const w = doc.getTextWidth(code) + 8; fill(C.white); doc.roundedRect(W - M - 30 - w / 2, y + h / 2 - 1, w, 8, 2, 2, 'F'); color(C.navy); t(code, W - M - 30, y + h / 2 + 4.6, { align: 'center' }); }
      y += h + 6;
    }
    function totals(lines) {
      const w = 92, x = W - M - w; const h = lines.reduce((a, l) => a + (l.sub ? 10.5 : 7), 0) + 4; ensure(h + 4);
      fill(C.soft); doc.roundedRect(x, y, w, h, 3, 3, 'F'); let yy = y + 8;
      lines.forEach((l, i) => { const last = l.strong; if (last) { fill(C.navy); doc.roundedRect(x, yy - 5.2, w, l.sub ? 11.6 : 8.4, 2.2, 2.2, 'F'); } font(last ? 9.4 : 8.6, !!last); color(last ? C.white : C.muted); t(l[0], x + 5, yy); color(last ? C.white : (l.tone || C.ink)); font(last ? 10.5 : 9, true); t(l[1], x + w - 5, yy, { align: 'right' }); if (l.sub) { font(6.8); color(last ? [200, 210, 225] : C.muted); t(l.sub, x + w - 5, yy + 3.6, { align: 'right' }); yy += 3.5; } yy += 7; });
      lastTot = { y: y, h: h, page: doc.getCurrentPageInfo().pageNumber }; y += h + 5;
    }
    let lastTot = null;
    function payBox() {
      if ((!B.alias && !B.wa)) return;
      if (lastTot && lastTot.page === doc.getCurrentPageInfo().pageNumber && lastTot.h >= 20) {
        const w = CW - 92 - 6, x = M, yy = lastTot.y; stroke(C.blue); doc.setLineWidth(0.35); doc.setLineDashPattern([1.2, 1.2], 0); doc.roundedRect(x, yy, w, lastTot.h, 3, 3, 'S'); doc.setLineDashPattern([], 0);
        font(7, true); color(C.blue); t('CÓMO PAGAR', x + 6, yy + 7, { charSpace: 0.7 }); let ly = yy + 13;
        if (B.alias) { font(7.6); color(C.muted); t('Transferí al alias', x + 6, ly); font(11, true); color(C.ink); t(B.alias, x + 6, ly + 5.2); ly += 11; }
        if (B.wa) { font(7.6); color(C.muted); t('Avisanos por WhatsApp', x + 6, ly); font(9, true); color(C.ink); t(B.wa, x + 6, ly + 4.6); }
        lastTot = null; return;
      }
      ensure(22); stroke(C.blue); doc.setLineWidth(0.35); doc.setLineDashPattern([1.2, 1.2], 0); doc.roundedRect(M, y, CW, 16, 3, 3, 'S'); doc.setLineDashPattern([], 0);
      font(7, true); color(C.blue); t('CÓMO PAGAR', M + 6, y + 6.4, { charSpace: 0.7 }); font(9, true); color(C.ink);
      t([B.alias ? 'Transferencia al alias ' + B.alias : '', B.wa ? 'Avisanos por WhatsApp ' + B.wa : ''].filter(Boolean).join('   ·   '), M + 6, y + 12); y += 22;
    }
    let heroY = 54;
    function stamp(text, sub, tone) {
      const col = tone === 'muted' ? C.muted : tone === 'bad' ? C.red : C.green, ang = 8, rad = ang * Math.PI / 180, cx = W - M - 44, cy = heroY + 13.5;
      const rot = (dx, dy) => [cx + dx * Math.cos(rad) + dy * Math.sin(rad), cy - dx * Math.sin(rad) + dy * Math.cos(rad)];
      const width = (s, size, cs) => { font(size, true); return doc.getTextWidth(s) + cs * (s.length - 1); };
      const line = (s, size, cs, dy) => { const w = width(s, size, cs); const [x, yy] = rot(-w / 2, dy); t(s, x, yy, { angle: ang, charSpace: cs }); };
      const subs = sub ? String(sub).split('\n') : [];
      const pg = doc.getCurrentPageInfo ? doc.getCurrentPageInfo().pageNumber : 1; if (pg !== 1) doc.setPage(1);
      const sw = Math.max(width(text, 22, 1.4), ...subs.map((x) => width(x, 6.2, 0.45))) + 10, sh = 13 + subs.length * 3.4;
      if (doc.GState) { doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.9 })); }
      color(col); stroke(col);
      const box = (pad, lw) => { doc.setLineWidth(lw); const pts = [rot(-sw / 2 - pad, -sh / 2 - pad), rot(sw / 2 + pad, -sh / 2 - pad), rot(sw / 2 + pad, sh / 2 + pad), rot(-sw / 2 - pad, sh / 2 + pad)]; for (let k = 0; k < 4; k++) { const a = pts[k], b = pts[(k + 1) % 4]; doc.line(a[0], a[1], b[0], b[1]); } };
      box(0, 0.9); box(1.4, 0.35);
      line(text, 22, 1.4, subs.length ? -sh / 2 + 10.2 : 3.4); subs.forEach((ln, k) => line(ln, 6.2, 0.45, -sh / 2 + 14.6 + k * 3.4));
      if (doc.GState) doc.restoreGraphicsState();
      if (pg !== 1) doc.setPage(pg);
    }
    function finish(filename) {
      const n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) {
        doc.setPage(i); stroke(C.line); doc.setLineWidth(0.3); doc.line(M, 280, W - M, 280);
        font(7.6, true); color(C.ink); t(B.name, M, 285.5); const w0 = doc.getTextWidth(B.name); font(7.6); color(C.muted);
        t([B.dir, B.wa ? 'WhatsApp ' + B.wa : '', B.ig].filter(Boolean).join('  ·  '), M + w0 + 3, 285.5);
        t('Página ' + i + ' de ' + n, W - M, 285.5, { align: 'right' });
        font(6.6); color(C.light); t(B.nota || 'Comprobante interno de ' + B.name + '. No válido como factura fiscal.', M, 290);
        if (i === n && R.foot) { font(6.8); color(C.muted); t(R.foot, M, 277); }
      }
      doc.__name = String(filename).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ._-]+/g, '-'); return doc;
    }
    header(true);
    const R = { doc, B, stamp, countdown, promo, hero, boxes, section, paragraph, table, progress, totals, pill, payBox, finish, ensure, get y() { return y; }, set y(v) { y = v; } };
    return R;
  }

  /* Garantía de iPhone usado: una línea chica al pie del comprobante y del contrato. */
  const garantia = (db, m, v) => { const sn = (v && v.itemSnapshot) || {}, txt = [sn.name, sn.spec, m && m.prodName, m && m.det].filter(Boolean).join(' '); if (!/iphone/i.test(txt) || /sellad|nuevo\b|new\b/i.test(txt) && !(Number(sn.battery) > 0 && Number(sn.battery) < 100)) return ''; return (db.settings && db.settings.garantiaUsados) || 'Garantía: 1 mes desde la entrega.'; };
  const refCode = (c, phone) => (String(c.name || 'CLIENTE').split(' ')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8) || 'CLIENTE') + String(phone).replace(/\D/g, '').slice(-4);
  const clientRows = (c, phone) => [['Nombre', c.name || 'Cliente'], ['Teléfono', phone], ['DNI / CUIT', c.cuit || ''], ['Dirección', c.dir || ''], ['Email', c.mail || '']];
  const ventaOf = (db, m) => (db.ventas || []).find((v) => (m.grp && v.id === m.grp) || (v.invoice && v.invoice === m.doc)) || null;
  const qState = (q, hoy) => (q.cancelada ? { text: 'Cancelada', tone: 'muted' } : q.done ? { text: 'Pagada', tone: 'good' } : q.paid > 0.005 ? { text: q.dt && q.dt < hoy ? 'Parcial · vencida' : 'Parcial', tone: 'warn' } : q.dt && q.dt < hoy ? { text: 'Vencida', tone: 'bad' } : { text: 'Pendiente', tone: 'muted' });
const proxTxt = (q) => { const hoy = new Date(); hoy.setHours(0, 0, 0, 0); const resta = Math.max(0, q.req - q.paid); return q.dt && q.dt < hoy ? 'Cuota ' + q.n + ' vencida el ' + q.d + ': resta ' + money(resta) + '. Regularizala para evitar recargos.' : 'Próxima cuota: N° ' + q.n + ' · vence el ' + q.d + ' · ' + money(resta); };
  function cuotasTable(d, pc, highlightN) {
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    d.table([{ label: 'Cuota', w: 13, align: 'center', bold: true }, { label: 'Vencimiento', w: 25 }, { label: 'Importe', w: 26, align: 'right' }, { label: 'Pagado', w: 25, align: 'right' }, { label: 'Resta', w: 25, align: 'right' }, { label: 'Estado', w: 40, align: 'right', pill: true }],
      pc.cuotas.map((q) => { const row = [q.n + '/' + pc.n, q.d || '', money(q.req), money(q.paid), money(Math.max(0, q.req - q.paid)), qState(q, hoy)]; if (highlightN && highlightN.includes(q.n)) row.highlight = true; return row; }));
  }
  /* Historial de pagos reales: cada pago con su fecha y monto exacto, y a qué cuotas se aplicó. */
  function pagosTable(d, pc, thisPay) {
    const ap = (pc.aplic || []).filter((a) => a.pago && Number(a.pago.imp) > 0); if (!ap.length) return;
    const txt = (a) => { const it = a.items.map((x) => x.completa ? 'Cuota ' + x.n + ' completa' : 'Cuota ' + x.n + ': ' + money(x.monto) + ' a cuenta'); if (a.aCuenta > 0.004) it.push('A favor: ' + money(a.aCuenta)); return it.join(' · ') || '—'; };
    d.section('Tus pagos', ap.length + (ap.length === 1 ? ' pago' : ' pagos') + ' · ' + money(ap.reduce((t, a) => t + Number(a.pago.imp || 0), 0)) + ' en total');
    d.table([{ label: 'Fecha', w: 24 }, { label: 'Recibo', w: 34 }, { label: 'Pagó', w: 26, align: 'right', bold: true }, { label: 'Se aplicó a', w: 70 }],
      ap.map((a) => { const row = [a.pago.f || '', a.pago.doc || a.pago.rc || '', money(a.pago.imp), txt(a)]; if (thisPay && a.pago === thisPay) row.highlight = true; return row; }));
  }
  function plan(c, pm, upto) { const movs = upto == null ? c.movs : c.movs.slice(0, upto + 1); return P()._planCalc(Object.assign({}, c, { movs }), pm); }

  /* ---------- Comisiones del referidor (si el cliente también vende para ICLUB) ---------- */
  let REFS = null; const setRefs = (data) => { REFS = data || null; };
  function refInfo(db, phone, upto) {
    if (!REFS || !REFS.members || !REFS.members[phone]) return null; /* solo clientes cargados como referidores */
    const sales = (REFS.sales || []).filter((s) => s.referrer === phone && !s.cancelled && !s.devolucion); if (!sales.length) return null;
    const rate = Number(db.settings && db.settings.rate) || 1520, ars = (n, s) => r2(Number(n || 0) * (s.commissionCurrency === 'USD' ? rate : 1));
    const c = db.clients[phone] || {}, movs = upto == null ? (c.movs || []) : (c.movs || []).slice(0, upto + 1);
    const aplicadas = movs.filter((m) => m.tipo === 'Nota de Crédito' && m.auto === 'comision');
    const rows = sales.map((s) => { const tot = Number(s.total) || 0, col = Math.min(tot, Number(s.collected) || 0), pct = tot ? col / tot : 0;
      const com = ars(s.commission, s), desb = s.delivered ? r2(com * pct) : 0, usado = Math.min(desb, ars(s.paid, s)), apl = r2(aplicadas.filter((m) => m.refSale === s.id).reduce((a, m) => a + Number(m.imp || 0), 0));
      return { s, tot, col, pct, com, desb, usado, apl, efectivo: r2(Math.max(0, usado - apl)), disp: r2(Math.max(0, desb - usado)), falta: r2(Math.max(0, com - desb)) }; });
    const sum = (k) => r2(rows.reduce((a, x) => a + x[k], 0));
    return { rows, aplicadas, com: sum('com'), desb: sum('desb'), apl: r2(aplicadas.reduce((a, m) => a + Number(m.imp || 0), 0)), efectivo: sum('efectivo'), disp: sum('disp'), falta: sum('falta') };
  }
  function comisiones(d, db, phone, upto, thisMov) {
    const R = refInfo(db, phone, upto); if (!R) return;
    d.section('Tus comisiones por referidos', 'al ' + new Date().toLocaleDateString('es-AR'));
    d.table([{ label: 'Venta', w: 48 }, { label: 'Total', w: 28, align: 'right' }, { label: 'Tu comisión', w: 26, align: 'right' }, { label: 'Ya pagó', w: 36, align: 'right' }, { label: 'Descontado', w: 26, align: 'right' }, { label: 'Falta', w: 24, align: 'right', bold: true }],
      R.rows.map((x) => [(x.s.client || 'Cliente') + ' · ' + (x.s.label || ''), money(x.tot), money(x.com), money(x.col) + ' (' + Math.round(x.pct * 100) + '%)', money(x.apl + x.efectivo), money(Math.max(0, x.com - x.usado))]));
    d.paragraph('Ya pagó: lo que pagó tu referido de su equipo.  Descontado: lo que se restó de tu última cuota.  Falta: la comisión que todavía se te va a descontar.', 7.8, C.muted);
    const ult = R.aplicadas.slice(-6);
    if (ult.length) { d.ensure(24); d.table([{ label: 'Fecha', w: 25 }, { label: 'Nota de crédito', w: 34 }, { label: 'Por la venta', w: 52 }, { label: 'Aplicado a', w: 36 }, { label: 'Descontado', w: 25, align: 'right', bold: true }],
      ult.map((m) => { const x = R.rows.find((r) => r.s.id === m.refSale); const row = [m.f, m.doc || '', x ? (x.s.client || '') + ' · ' + (x.s.label || '') : String(m.det || '').replace(/^.*· /, ''), m.plan || '', money(m.imp)]; if (m === thisMov) row.highlight = true; return row; })); }
    const partes = [];
    if (R.apl > 0.005) partes.push('Gracias a tus ventas ya se descontaron ' + money(R.apl) + ' de tu última cuota.');
    if (R.efectivo > 0.005) partes.push('Además cobraste ' + money(R.efectivo) + ' en efectivo.');
    const falta = r2(R.com - R.apl - R.efectivo);
    if (falta > 0.005) partes.push('Te quedan ' + money(falta) + ' de comisión: a medida que tus referidos pagan, se te va descontando de tu última cuota.');
    if (partes.length) d.paragraph(partes.join(' '), 8.8, C.ink);
  }

  /* ---------- Recibo de pago ---------- */
  function pago(db, phone, idx) {
    const c = db.clients[phone], m = c.movs[idx], pm = c.movs.find((x) => x.tipo === 'Compra' && ((m.plan && x.doc === m.plan) || (m.grp && x.grp === m.grp))) || null;
    const d = setup(db, 'Comprobante de pago', m.doc || 'Recibo', m.f);
    const after = c.movs.slice(0, idx + 1), saldoCuenta = balanceOf(after);
    const pcB = pm && pm.finan ? plan(c, pm, idx - 1) : null, pcA = pm && pm.finan ? plan(c, pm, idx) : null;
    const saldoCompra = pm ? r2(-Number(pm.imp) - after.filter((x) => x !== pm && (x.plan === pm.doc || (pm.grp && x.grp === pm.grp)) && x.tipo !== 'Compra').reduce((a, x) => a + Number(x.imp || 0), 0)) : saldoCuenta;
    d.hero('Recibimos', m.imp, 'Gracias por tu pago, ' + (String(c.name || '').split(' ')[0] || 'cliente') + '.', null, 'good');
    const medio = m.efec != null ? 'Efectivo ' + money(m.efec) + ' + transferencia ' + money(m.transf) : (m.met || 'Sin especificar');
    const hora = m.at ? new Date(m.at).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires' }) + ' h' : '';
    d.boxes([{ title: 'Cliente', rows: clientRows(c, phone) }, { title: 'Pago', rows: [['Recibo', m.doc || ''], ['Fecha', m.f + (hora ? ' · ' + hora : '')], ['Medio', medio], ['Cobró', m.by || ''], ['Aplicado a', pm ? productOf(pm) + ' · ' + pm.doc : 'Cuenta corriente']] }]);
    if (m.det) d.paragraph('Detalle: ' + m.det, 9, C.muted);
    const paidNow = pcA && pcB ? pcA.cuotas.filter((q) => q.paid - (pcB.cuotas[q.i] ? pcB.cuotas[q.i].paid : 0) > 0.005).map((q) => q.n) : [];
    if (pcA) { d.section('Plan de cuotas', pcA.n + ' cuotas ' + (pcA.freq === 'Semanal' ? 'semanales' : 'mensuales')); d.progress(pcA.pagadas, pcA.n, 'Avance del plan después de este pago'); cuotasTable(d, pcA, paidNow); pagosTable(d, pcA, m); { const sob = pcA.cuotas.reduce((t, q) => t + (q.porSobrante || 0), 0); if (sob > 0.5) d.paragraph('Pagaste ' + money(sob) + ' de más en total: se descontó de las últimas cuotas.', 8.6, C.muted); } d.countdown(pcA); }
    const prox = pcA && pcA.prox;
    if (prox) d.paragraph(proxTxt(prox), 9.4, C.ink);
    comisiones(d, db, phone, idx);
    { /* Total - lo pagado antes - este pago = saldo de la compra: que la cuenta cierre a la vista. */
      const tl = [];
      if (pm && pm.finan) { tl.push(['Este pago', money(m.imp)]); if (Number(m.mora) > 0) tl.push(['Interés por atraso' + (m.moraDias ? ' (' + m.moraDias + ' días)' : ''), money(m.mora)], ['Total recibido', money(Number(m.imp) + Number(m.mora))]); }
      else if (pm) { const antes = r2(-Number(pm.imp) - Number(m.imp) - saldoCompra); tl.push(['Total de la compra', money(-pm.imp)]); if (antes > 0.5) tl.push(['Ya pagado antes', '- ' + money(antes)]); tl.push(['Este pago', '- ' + money(m.imp)]); }
      if (pm) { tl.push(Object.assign(['Saldo de esta compra', money(Math.max(0, saldoCompra))], { strong: true })); if (Math.abs(saldoCuenta - saldoCompra) > 0.5) tl.push(['Saldo total de tu cuenta (todas tus compras)', money(Math.max(0, saldoCuenta))]); }
      else tl.push(['Este pago', money(m.imp)], Object.assign(['Saldo total de tu cuenta', money(Math.max(0, saldoCuenta))], { strong: true }));
      d.totals(tl); }
    if (prox) { /* ya indicada arriba */ }
    else if (saldoCompra <= 0.005 && pm) d.paragraph('¡Esta compra quedó totalmente pagada! Gracias por confiar en nosotros.', 9.4, C.green);
    if (pm && pm.finan && saldoCompra > 0.005 && reglas(db)) d.paragraph(reglas(db), 8.8, C.muted);
    if (saldoCuenta > 0.005) d.payBox();
    d.promo(refCode(c, phone));
    d.stamp('PAGADO', m.f + (hora ? ' · ' + hora : '') + (m.by ? '\nCOBRÓ: ' + String(m.by).toUpperCase() : ''));
    return d.finish(d.B.name + ' Comprobante de pago ' + (m.doc || '') + '.pdf');
  }

  /* ---------- Comprobante de compra ---------- */
  function compra(db, phone, idx) {
    const c = db.clients[phone], m = c.movs[idx], v = ventaOf(db, m), pc = m.finan ? plan(c, m) : null;
    const pagos = c.movs.filter((x) => x.tipo === 'Pago' && (x.plan === m.doc || (m.grp && x.grp === m.grp)));
    const creditos = c.movs.filter((x) => x.tipo === 'Nota de Crédito' && (x.plan === m.doc || (m.grp && x.grp === m.grp)));
    const reint = c.movs.filter((x) => x.tipo === 'Reintegro' && x.plan === m.doc);
    const total = -Number(m.imp), pagado = r2(pagos.reduce((a, x) => a + Number(x.imp), 0)), nc = r2(creditos.reduce((a, x) => a + Number(x.imp), 0)), ri = r2(reint.reduce((a, x) => a - Number(x.imp), 0));
    const saldo = Math.max(0, r2(total - pagado - nc + ri));
    const d = setup(db, m.tipo === 'Saldo anterior' ? 'Saldo anterior' : 'Comprobante de compra', m.doc, m.f);
    const devuelta = (v && v.devolucion) || (m.finan && m.finan.cancelada);
    const snap0 = v && v.itemSnapshot || {};
    d.hero('Tu compra', String(snap0.name || productOf(m) || 'Compra').slice(0, 28), pc && !pc.esContado ? pc.n + ' cuotas ' + (pc.freq === 'Semanal' ? 'semanales' : 'mensuales') + ' de ' + money(pc.cuotaImp) : (m.finan ? 'Precio de contado' : saldo <= 0.005 ? 'Pagada de contado' : 'Cuenta corriente'), devuelta ? null : saldo <= 0.005 ? null : pc && pc.vencidoAhora > 0.005 ? 'Con atraso' : m.finan ? 'Financiada' : 'Saldo pendiente', devuelta ? 'muted' : saldo <= 0.005 ? 'good' : pc && pc.vencidoAhora > 0.005 ? 'bad' : 'info');
    const snap = v && v.itemSnapshot || {};
    d.boxes([{ title: 'Cliente', rows: clientRows(c, phone) }, { title: 'Equipo', rows: [['Producto', snap.name || productOf(m)], ['Detalle', snap.spec || ''], ['IMEI / serie', snap.imei || '']].concat(snap.cargador ? [['Cargador', snap.cargador]] : []).concat(snap.chequeo ? [['Chequeo', snap.chequeo]] : []).concat(snap.regalos ? [['Regalos', snap.regalos]] : []).concat([['Entrega', v ? (v.delivered ? 'Entregado' : 'Pendiente de entrega') : ''], ['Comprobante', m.doc]]) }]);
    if ((m.prods || []).length > 1) { d.section('Productos'); d.table([{ label: 'Producto', w: 120 }, { label: 'Cantidad', w: 30, align: 'right' }], m.prods.map((p) => [p.name, p.qty])); }
    /* Lo que entregó el día de la compra: el equipo en parte de pago y la plata del adelanto (efectivo o transferencia). */
    const adelMovs = m.grp ? c.movs.filter((x) => x.tipo === 'Pago' && x.adel && x.grp === m.grp) : [];
    const tradeV = r2((v && Number(v.tradeValue)) || adelMovs.filter((x) => /plan canje/i.test(x.met || '')).reduce((a, x) => a + Number(x.imp), 0));
    const adelV = r2((m.finan && Number(m.finan.adel)) || adelMovs.filter((x) => !/plan canje/i.test(x.met || '')).reduce((a, x) => a + Number(x.imp), 0));
    const adelMed = [...new Set(adelMovs.filter((x) => !/plan canje/i.test(x.met || '')).map((x) => (x.efec != null ? 'efectivo y transferencia' : String(x.met || 'efectivo').toLowerCase())))].join(' y ') || 'efectivo';
    const tradeNom = v && v.tradeSnapshot && v.tradeSnapshot.name ? ' (' + v.tradeSnapshot.name + ')' : '';
    const cashV = v && Number(v.cashArs) > 0 ? Number(v.cashArs) : total, aFin = r2(cashV - tradeV - adelV), finTot = pc && !pc.esContado ? r2(pc.n * pc.cuotaImp) : 0, recargo = finTot ? r2(finTot - aFin) : 0;
    /* En cuotas NO se muestran el precio de contado, el recargo ni el total: el cliente ve lo que entregó y sus cuotas (pedido de Leo). */
    const enCuotas = !!(pc && !pc.esContado), cond = [];
    if (!enCuotas && v && Number(v.cashArs) && Number(v.cashArs) !== total) cond.push(['Precio de contado', money(v.cashArs)]);
    if (tradeV) cond.push(['Equipo entregado en parte de pago' + tradeNom, money(tradeV)]);
    if (adelV) cond.push(['Entregó en ' + adelMed, money(adelV)]);
    if (enCuotas) cond.push([pc.n + ' cuotas ' + (pc.freq === 'Semanal' ? 'semanales' : 'mensuales'), money(pc.cuotaImp) + ' c/u']);
    if (cond.length) { d.section('Condiciones de la compra'); d.table([{ label: 'Concepto', w: 95 }, { label: 'Importe', w: 75, align: 'right', bold: true }], cond); }
    if (pc) { d.section('Plan de cuotas'); d.progress(pc.pagadas, pc.n, 'Avance del plan'); cuotasTable(d, pc); pagosTable(d, pc); if (!devuelta) d.countdown(pc); }
    const movRows = pagos.map((x) => [x.f, x.doc || '', x.efec != null ? 'Combinado' : (x.met || ''), x.det || '', money(x.imp)]).concat(creditos.map((x) => [x.f, x.doc || '', 'Nota de crédito', x.det || '', money(x.imp)])).concat(reint.map((x) => [x.f, x.doc || '', 'Reintegro', x.det || '', money(x.imp)]));
    if (movRows.length) { d.section('Pagos y créditos registrados'); movRows.sort((a, b) => (parse(a[0]) || 0) - (parse(b[0]) || 0)); d.table([{ label: 'Fecha', w: 24 }, { label: 'Número', w: 36 }, { label: 'Medio', w: 28 }, { label: 'Detalle', w: 54 }, { label: 'Importe', w: 28, align: 'right', bold: true }], movRows); }
    /* Total de la compra al final, detallado: contado, parte de pago, adelanto, financiado, recargo y total. */
    /* La cuenta paso a paso: contado - equipo - adelanto = saldo a financiar; + recargo = cuotas; y el total. */
    const lines = [], pagCuotas = r2(pagado - tradeV - adelV);
    if (enCuotas) {
      if (tradeV) lines.push(['Entregó su equipo' + tradeNom, money(tradeV)]);
      if (adelV) lines.push(['Entregó en ' + adelMed, money(adelV)]);
      lines.push(['Plan: ' + pc.n + ' cuotas ' + (pc.freq === 'Semanal' ? 'semanales' : 'mensuales') + ' de', money(pc.cuotaImp)], ['Cuotas pagadas', pc.pagadas + ' de ' + pc.n]);
      if (pagCuotas > 0.5) lines.push(['Pagado en cuotas', money(pagCuotas)]);
      if (nc) lines.push(['Notas de crédito', money(nc)]); if (ri) lines.push(['Reintegrado', money(-ri)]);
    } else {
      if (Math.abs(cashV - total) > 0.5) { lines.push(['Precio de contado', money(cashV)]); if (tradeV) lines.push(['Entregó su equipo' + tradeNom, '- ' + money(tradeV)]); if (adelV) lines.push(['Entregó en ' + adelMed, '- ' + money(adelV)]); }
      lines.push(Object.assign(['Total de la compra', money(total)], { strong: true }), ['Ya pagó' + ((tradeV || adelV) && pagCuotas > 0.5 ? ' (entrega + ' + money(pagCuotas) + ')' : (tradeV || adelV) ? ' (lo que entregó)' : ''), money(pagado)]); if (nc) lines.push(['Notas de crédito', money(nc)]); if (ri) lines.push(['Reintegrado', money(-ri)]);
    }
    if (pc && pc.prox && !devuelta) d.paragraph(proxTxt(pc.prox), 9.4, C.ink);
    lines.push(Object.assign(['Saldo pendiente', money(saldo)], { strong: true })); d.totals(lines);
    if (enCuotas && saldo > 0.005 && !devuelta && reglas(db)) d.paragraph(reglas(db), 8.8, C.muted);
    if (saldo > 0.005 && !devuelta) d.payBox();
    if (!devuelta) d.promo(refCode(c, phone));
    if (devuelta) d.stamp('DEVUELTA', '', 'muted'); else if (saldo <= 0.005) d.stamp('PAGADO', 'COMPRA CANCELADA');
    if (!devuelta) d.foot = garantia(db, m, v);
    return d.finish(d.B.name + ' Comprobante ' + (m.doc || '') + '.pdf');
  }

  /* ---------- Nota de crédito / Reintegro / otros ---------- */
  function simple(db, phone, idx) {
    const c = db.clients[phone], m = c.movs[idx], pm = c.movs.find((x) => x.tipo === 'Compra' && x.doc === m.plan) || null; const nc = m.tipo === 'Nota de Crédito';
    const d = setup(db, nc ? 'Nota de crédito' : m.tipo, m.doc || '', m.f); const saldo = balanceOf(c.movs.slice(0, idx + 1));
    d.hero(nc ? 'Crédito a tu favor' : m.tipo === 'Reintegro' ? 'Te devolvimos' : 'Importe', Math.abs(Number(m.imp)), m.det || '', nc ? 'Crédito' : m.tipo, nc ? 'info' : 'warn');
    d.boxes([{ title: 'Cliente', rows: clientRows(c, phone) }, { title: 'Comprobante', rows: [['Número', m.doc || ''], ['Fecha', m.f], ['Medio', m.met || ''], ['Compra', pm ? productOf(pm) + ' · ' + pm.doc : '']] }]);
    if (m.det) { d.section('Motivo'); d.paragraph(m.det, 9.6); }
    if (m.auto === 'comision') comisiones(d, db, phone, idx, m);
    d.totals([Object.assign(['Saldo de tu cuenta', money(Math.max(0, saldo))], { strong: true })]);
    return d.finish(d.B.name + ' ' + (nc ? 'Nota de credito' : m.tipo) + ' ' + (m.doc || '') + '.pdf');
  }

  /* ---------- Informe de chequeo de un iPhone ---------- */
  function chequeo(db, it) {
    const ch = it.chequeo || {}, L = (root.ICLUBChequeoItems || []), res = ch.items || {};
    const hechas = L.filter((x) => res[x.k] && res[x.k].st && res[x.k].st !== 'na'), ok = hechas.filter((x) => res[x.k].st === 'ok'), fallas = hechas.filter((x) => res[x.k].st === 'falla');
    const d = setup(db, 'Informe de chequeo', it.imeis && it.imeis[0] ? 'IMEI ' + it.imeis[0] : '', ch.f || '');
    d.hero('Pruebas aprobadas', ok.length + ' de ' + hechas.length, fallas.length ? fallas.length + ' con observaciones' : 'Todo funciona correctamente', fallas.length ? 'Con observaciones' : 'Verificado', fallas.length ? 'warn' : 'good');
    d.boxes([{ title: 'Equipo', rows: [['Modelo', it.name || ''], ['Detalle', it.spec || ''], ['IMEI', (it.imeis || []).join(', ')], ['Batería', ch.bateria ? ch.bateria + '%' : '']] }, { title: 'Revisión', rows: [['Fecha', ch.f || ''], ['Revisó', ch.by || ''], ['Herramientas', '3uTools y pruebas manuales'], ['Resultado', fallas.length ? 'Con observaciones' : 'Aprobado']] }]);
    d.section('Pruebas');
    d.table([{ label: 'Área', w: 28 }, { label: 'Prueba', w: 60 }, { label: 'Resultado', w: 28 }, { label: 'Nota', w: 66 }], L.filter((x) => res[x.k] && res[x.k].st).map((x) => [x.g, x.t, res[x.k].st === 'ok' ? 'OK' : res[x.k].st === 'falla' ? 'Falla' : 'No aplica', (res[x.k].nota || '') + (x.k === 'bateria' && ch.bateria ? (res[x.k].nota ? ' · ' : '') + ch.bateria + '%' : '')]));
    if (!fallas.length && hechas.length) d.stamp('VERIFICADO', (ch.f || '') + (ch.by ? '\nREVISÓ: ' + String(ch.by).toUpperCase() : ''), 'good');
    d.foot = garantia(db, {}, { itemSnapshot: { name: it.name, spec: it.spec, battery: ch.bateria } });
    return d.finish(d.B.name + ' Chequeo ' + (it.name || '') + '.pdf');
  }

  /* ---------- Estado de cuenta ---------- */
  function cuenta(db, phone) {
    const c = db.clients[phone], hoy = new Date(); const fecha = hoy.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const d = setup(db, 'Estado de cuenta', c.name || phone, fecha); const saldo = Math.max(0, balanceOf(c.movs || []));
    const planes = (c.movs || []).filter((m) => m.tipo === 'Compra' && m.finan).map((pm) => ({ pm, pc: plan(c, pm) })); const venc = r2(planes.reduce((a, x) => a + x.pc.vencidoAhora, 0));
    d.hero('Saldo total', saldo, venc > 0.005 ? 'Tenés ' + money(venc) + ' vencido. Regularizalo para evitar recargos.' : saldo > 0.005 ? 'Estás al día con tus cuotas.' : 'No tenés deuda pendiente.', venc > 0.005 ? 'Con atraso' : 'Al día', venc > 0.005 ? 'bad' : 'good');
    const compras = (c.movs || []).filter((m) => m.tipo === 'Compra' || m.tipo === 'Saldo anterior');
    d.boxes([{ title: 'Cliente', rows: clientRows(c, phone) }, { title: 'Resumen', rows: [['Compras', String(compras.length)], ['Planes activos', String(planes.filter((x) => x.pc.pendiente > 0.005).length)], ['Vencido', money(venc)], ['Fecha', fecha]] }]);
    planes.filter((x) => x.pc.pendiente > 0.005).forEach(({ pm, pc }) => { d.section(productOf(pm), pm.doc + ' · resta ' + money(pc.pendiente)); d.progress(pc.pagadas, pc.n, 'Avance'); cuotasTable(d, Object.assign({}, pc, { cuotas: pc.cuotas.filter((q) => !q.done) })); pagosTable(d, pc); });
    const movs = (c.movs || []).slice(-40);
    if (movs.length) { d.section('Últimos movimientos', movs.length < (c.movs || []).length ? 'últimos ' + movs.length : ''); d.table([{ label: 'Fecha', w: 24 }, { label: 'Tipo', w: 28 }, { label: 'Número', w: 36 }, { label: 'Detalle', w: 54 }, { label: 'Importe', w: 28, align: 'right', bold: true, tone: (r) => (r.neg ? C.red : C.green) }], movs.map((m) => { let imp = money(-Number(m.imp)); if (m.tipo === 'Compra' && m.finan) { try { const pq = plan(c, m); if (pq && !pq.esContado) imp = pq.n + ' x ' + money(pq.cuotaImp); } catch (_) { /* queda el importe */ } } const r = [m.f, m.tipo, m.doc || '', m.tipo === 'Compra' ? productOf(m) : (m.det || m.met || ''), imp]; r.neg = -Number(m.imp) > 0; return r; })); }
    comisiones(d, db, phone);
    d.totals([Object.assign(['Saldo total', money(saldo)], { strong: true })]);
    if (saldo > 0.005) d.payBox();
    d.promo(refCode(c, phone));
    return d.finish(d.B.name + ' Estado de cuenta ' + (c.name || phone) + '.pdf');
  }


  /* ---------- Cierre de caja ---------- */
  function cierre(db, data) {
    const { r, k, cierre: x } = data, f = (d) => d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const d = setup(db, 'Cierre de caja', f(r.from) + (+r.from !== +r.to ? ' al ' + f(r.to) : ''), x ? new Date(x.at).toLocaleDateString('es-AR') : f(new Date()));
    d.hero('Total cobrado', k.cobros, k.n + ' pagos registrados en el período', x ? (Math.abs(x.diferencia) < 1 ? 'Sin diferencia' : 'Con diferencia') : 'Sin cerrar', x ? (Math.abs(x.diferencia) < 1 ? 'good' : 'bad') : 'muted');
    d.boxes([{ title: 'Efectivo', rows: [['Al inicio', money(x ? x.efectivoInicial : 0)], ['Cobros', money(k.efectivo)], ['Gastos', money(-k.gastos.efectivo)], ['Reintegros', money(-k.reintegros.efectivo)], ['Retiros / ingresos', k.ajustes.efectivo ? money(k.ajustes.efectivo) : ''], ['Debería haber', money(x ? x.efectivoEsperado : k.netoEfectivo)], ['Contado', x ? money(x.efectivoContado) : ''], ['Diferencia', x ? money(x.diferencia) : '']] },
      { title: 'Otros medios', rows: [['Transferencias', money(k.transferencia)], ['Gastos por transferencia', money(-k.gastos.transferencia)], ['Neto en banco', money(k.netoTransferencia)], ['Mercado Pago', k.mp ? money(k.mp) : ''], ['Tarjeta', k.tarjeta ? money(k.tarjeta) : ''], ['Cerró', x && x.by ? x.by : '']] }]);
    const pc = Object.entries(k.porCobrador || {}); if (pc.length) { d.section('Por quién cobró'); d.table([{ label: 'Cobrador', w: 120 }, { label: 'Importe', w: 50, align: 'right', bold: true }], pc.sort((a, b) => b[1] - a[1]).map(([w, v]) => [w, money(v)])); }
    if (k.detalle.length) { d.section('Detalle de cobros', k.detalle.length + ' pagos'); d.table([{ label: 'Fecha', w: 22 }, { label: 'Cliente', w: 46 }, { label: 'Recibo', w: 34 }, { label: 'Medio', w: 26 }, { label: 'Cobró', w: 20 }, { label: 'Importe', w: 26, align: 'right', bold: true }], k.detalle.map((y) => [y.f, y.cliente, y.doc, y.medio, y.by, money(y.imp)])); }
    if (k.gastos.lista.length) { d.section('Gastos'); d.table([{ label: 'Fecha', w: 22 }, { label: 'Concepto', w: 80 }, { label: 'Categoría', w: 36 }, { label: 'Importe', w: 30, align: 'right', bold: true }], k.gastos.lista.map((g) => [g.f, g.concepto, g.cat, money(g.monto)])); }
    if (x && x.nota) { d.section('Nota'); d.paragraph(x.nota); }
    return d.finish(d.B.name + ' Cierre de caja ' + f(r.from) + '.pdf');
  }
  function forMov(db, phone, idx) { const m = db.clients[phone].movs[idx]; if (!m) throw Error('Comprobante inexistente.'); if (m.tipo === 'Pago') return pago(db, phone, idx); if (m.tipo === 'Compra' || m.tipo === 'Saldo anterior') return compra(db, phone, idx); return simple(db, phone, idx); }

  /* ---------- Plan de ahorro (mismo estilo que los comprobantes de pago) ----------
     Todo en pesos y, en chico, su valor en dólares. El precio del plan es fijo en USD:
     lo pagado se muestra con los pesos que realmente entraron y lo que falta, al dólar de hoy. */
  /* Plan en pesos (p.moneda === 'ARS'): los montos del plan ya están en pesos y no se muestra nada en dólares. */
  let ARSP = false; const par = (u, pre) => (ARSP ? '' : ' (' + (pre || '') + usdF(u) + ')'), sb = (t) => (ARSP ? undefined : t);
  /* Programa de puntualidad (Ajustes): premio por pagar a tiempo e interés por atraso, en una frase para el cliente. */
  const reglas = (db) => { const st = (db && db.settings) || {}, pr = Object.assign({ on: true, texto: 'un accesorio de regalo en tu próxima compra' }, st.premio || {}), mo = Number(String(st.mora || 0).replace(',', '.')) || 0, g = Number(st.moraGracia ?? 3) || 0, tope = st.moraTope ?? 20, L = [];
    if (pr.on) L.push('Pagando tus cuotas a tiempo ganás ' + pr.texto + '.');
    if (mo > 0) L.push('Si te atrasás, se suma un interés del ' + String(st.mora).replace('.', ',') + '% por día' + (g ? ' a partir del día ' + (g + 1) + ' de atraso' : '') + (Number(tope) ? ' (tope ' + tope + '%)' : '') + '.');
    return L.join(' '); };
  const usdF = (n) => { if (ARSP) return ''; const v = r2(n); return 'USD ' + (Math.abs(v - Math.round(v)) > 0.004 ? nf2.format(v) : nf0.format(Math.round(v))); };
  const equipoTxt = (p) => [p.equipo, p.color, p.estadoEq].filter(Boolean).join(' · ');
  /* Reparte los aportes (hasta el N°) en las cuotas del plan, en dólares, guardando los pesos que entraron. */
  function ahorroCuotas(x, upto) {
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0); const R = x.rate || 1;
    const cs = x.plan.map((q) => ({ n: q.n, d: q.f, dt: parseDMY(q.f), usd: q.usd, pu: 0, pa: 0, por: [] }));
    x.aportes.slice(0, upto == null ? x.aportes.length : upto).forEach((a, ai) => { let rest = a.usd; const tasa = a.usd > 0 ? a.ars / a.usd : R;
      for (const q of cs) { if (rest <= 0.004) break; const f = r2(q.usd - q.pu); if (f <= 0.004) continue; const m = Math.min(f, rest); q.pu = r2(q.pu + m); q.pa = r2(q.pa + m * tasa); q.por.push(ai + 1); rest = r2(rest - m); } });
    return cs.map((q) => { const done = q.usd - q.pu <= 0.009, falta = r2(Math.max(0, q.usd - q.pu)); return Object.assign(q, { done, faltaUsd: falta, req: r2(q.pa + falta * R), paid: q.pa, resta: r2(falta * R), st: done ? { text: 'Pagada', tone: 'good' } : q.pu > 0.009 ? { text: q.dt && q.dt < hoy ? 'Parcial · atrasada' : 'Parcial', tone: 'warn' } : q.dt && q.dt < hoy ? { text: 'Atrasada', tone: 'bad' } : { text: 'Pendiente', tone: 'muted' } }); });
  }
  function parseDMY(s) { const m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; }
  const conUsd = (ars, usd) => (ARSP ? money(ars) : money(ars) + '\n' + usdF(usd));
  function ahorroTabla(d, x, cs, highlight) {
    d.table([{ label: 'Cuota', w: 13, align: 'center', bold: true }, { label: 'Vencimiento', w: 25 }, { label: 'Importe', w: 27, align: 'right', sub: true }, { label: 'Pagado', w: 27, align: 'right', sub: true }, { label: 'Resta', w: 27, align: 'right', sub: true }, { label: 'Estado', w: 37, align: 'right', pill: true }],
      cs.map((q) => { const row = [q.n + '/' + cs.length, q.d, conUsd(q.req, q.usd), q.paid > 0.004 ? conUsd(q.paid, q.pu) : money(0), q.resta > 0.004 ? conUsd(q.resta, q.faltaUsd) : money(0), q.st]; if (highlight && q.por.some((n) => highlight.includes(n))) row.highlight = true; return row; }));
  }
  function ahorroRows(x) { return [['Nombre', x.p.name || ''], ['Teléfono', x.p.phone || '']].concat(x.p.dni ? [['DNI', x.p.dni]] : []); }
  function ahorroAporte(db, x, n) {
    const a = x.aportes[n - 1]; if (!a) throw Error('Aporte inexistente.');
    ARSP = x.p && x.p.moneda === 'ARS'; const p = x.p, R = x.rate || 1, d = setup(db, 'Comprobante de aporte', 'Plan de ahorro · N° ' + n, a.f);
    const cs = ahorroCuotas(x, n), hechas = cs.filter((q) => q.done).length, apUsd = r2(cs.reduce((s, q) => s + q.pu, 0)), apArs = r2(x.aportes.slice(0, n).reduce((s, y) => s + y.ars, 0)), faltaUsd = r2(Math.max(0, p.usd - apUsd)), prox = cs.find((q) => !q.done);
    d.hero(a.canje ? 'Recibimos un equipo' : 'Recibimos', a.ars, a.canje ? 'Equipo: ' + a.equipo + (ARSP ? '' : ' · ' + usdF(a.usd)) : ARSP ? 'Aporte a tu plan de ahorro' : 'Equivale a ' + usdF(a.usd) + ' (dólar ' + money(a.rate) + ')', null, 'good');
    d.boxes([{ title: 'Cliente', rows: ahorroRows(x) }, { title: 'Aporte', rows: [['Comprobante', 'N° ' + n + ' de ' + x.aportes.length], ['Fecha', a.f + (a.hora ? ' · ' + a.hora : '')], ['Forma', a.canje ? 'Equipo (plan canje)' : 'Pesos'], ['Dólar del día', a.canje || ARSP ? '' : money(a.rate)], ['Recibió', a.by || ''], ['Plan', equipoTxt(p)]] }]);
    d.section('Plan de ahorro', cs.length + ' cuotas ' + x.freqTxt);
    d.progress(hechas, cs.length, 'Avance del plan después de este aporte');
    ahorroTabla(d, x, cs, [n]);
    if (prox) d.paragraph('Tu próxima cuota es la ' + prox.n + ' de ' + cs.length + ', el ' + prox.d + ': ' + money(prox.resta) + (ARSP ? '' : ' (' + usdF(prox.faltaUsd) + ' al dólar de hoy, ' + money(R) + ')') + '.', 9.4, C.ink);
    else d.paragraph('¡Completaste el plan! ' + (x.cond.entrega || 'Coordinemos la entrega de tu equipo.'), 9.4, C.green);
    d.totals([Object.assign(['Precio del plan', money(p.usd * R)], { sub: sb(usdF(p.usd) + ' fijos') }), Object.assign(['Este aporte', money(a.ars)], { sub: sb(usdF(a.usd)) }), Object.assign(['Aportado en total', money(apArs)], { sub: sb(usdF(apUsd)) }), Object.assign(['Te falta', money(faltaUsd * R)], { strong: true, sub: sb(usdF(faltaUsd) + ' al dólar de hoy') })]);
    if (faltaUsd > 0.009) d.payBox();
    d.stamp('PAGADO', a.f + (a.hora ? ' · ' + a.hora : '') + (a.by ? '\nRECIBIÓ: ' + String(a.by).toUpperCase() : ''));
    d.foot = ARSP ? 'Plan de ahorro en pesos.' : 'El plan es en dólares: cada pago en pesos se toma al dólar del día en que pagás. Lo que falta se muestra al dólar de hoy.';
    return d.finish(d.B.name + ' Comprobante aporte ' + n + ' plan de ahorro ' + (p.name || '') + '.pdf');
  }
  function ahorroPlan(db, x) {
    ARSP = x.p && x.p.moneda === 'ARS'; const p = x.p, k = x.k, R = x.rate || 1, hoy = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const d = setup(db, 'Plan de ahorro', p.name || '', hoy);
    const cs = ahorroCuotas(x), hechas = cs.filter((q) => q.done).length, apArs = r2(x.aportes.reduce((s, y) => s + y.ars, 0)), atr = cs.filter((q) => !q.done && q.st.tone !== 'muted' && q.st.text !== 'Parcial');
    const est = p.estado === 'entregado' ? ['Entregado', 'good'] : p.estado === 'retirado' ? ['Retirado', 'info'] : p.estado === 'cancelado' ? ['Cancelado', 'muted'] : k.falta <= 0.009 ? ['Completo', 'good'] : atr.length ? ['Con atraso', 'bad'] : ['Al día', 'good'];
    d.hero(k.falta > 0.009 ? 'Te falta' : 'Plan completo', k.falta > 0.009 ? k.falta * R : apArs, k.falta > 0.009 ? (ARSP ? 'Llevás ' + money(apArs) + ' de ' + money(p.usd) : usdF(k.falta) + ' al dólar de hoy (' + money(R) + ') · llevás ' + money(apArs) + ' (' + usdF(k.aportado) + ')') : 'Aportaste ' + money(apArs) + par(k.aportado) + '.', est[0], est[1]);
    d.boxes([{ title: 'Cliente', rows: ahorroRows(x).concat([['Inicio del plan', p.f || '']]) },
      { title: 'Equipo', rows: [['Modelo', p.equipo || ''], ['Color', p.color || 'A elegir'], ['Estado', p.estadoEq || ''], ['Incluye', p.incluye || ''], ['Precio', money(p.usd * R) + (ARSP ? '' : ' (' + usdF(p.usd) + ' fijos)')]] }]);
    d.boxes([{ title: 'Cómo pagás', rows: [['Cuotas', cs.length + ' ' + x.freqTxt], ['Cada cuota', money(k.cuota * R) + par(k.cuota)], ['Primera', x.primero], ['Última', x.ultimo], ['Medio', p.medio || '']] },
      { title: 'Cómo vas', rows: [['Aportado', money(apArs) + par(k.aportado)], ['Falta', money(k.falta * R) + par(k.falta)], ['Cuotas pagas', hechas + ' de ' + cs.length], ['Atrasadas', atr.length ? String(atr.length) : 'Ninguna'], ['Próxima', k.falta > 0.009 && x.prox ? x.prox : '—']] }]);
    d.section('Plan de cuotas', cs.length + ' cuotas ' + x.freqTxt);
    d.progress(hechas, cs.length, 'Avance del plan');
    ahorroTabla(d, x, cs);
    if (x.aportes.length) { d.section('Aportes realizados', x.aportes.length + (x.aportes.length === 1 ? ' aporte' : ' aportes'));
      d.table([{ label: 'N°', w: 10, align: 'center', bold: true }, { label: 'Fecha', w: 26 }, { label: 'Forma', w: 62 }, { label: ARSP ? '' : 'Dólar', w: 26, align: 'right' }, { label: 'Importe', w: 30, align: 'right', bold: true, sub: true }],
        x.aportes.map((a, i) => [String(i + 1), a.f, a.canje ? 'Equipo: ' + a.equipo : 'Pesos' + (a.by ? ' · recibió ' + a.by : ''), a.canje || ARSP ? '' : money(a.rate), conUsd(a.ars, a.usd)])); }
    d.totals([Object.assign(['Precio del plan', money(p.usd * R)], { sub: sb(usdF(p.usd) + ' fijos') }), Object.assign(['Aportado', money(apArs)], { sub: sb(usdF(k.aportado)) }), Object.assign(['Te falta', money(k.falta * R)], { strong: true, sub: sb(usdF(k.falta) + ' al dólar de hoy') })]);
    if (p.estado === 'activo' && k.falta > 0.009) d.payBox();
    d.section('Condiciones del plan');
    const cs2 = (ARSP ? ['El precio del plan es de ' + money(p.usd) + ', en pesos.', 'Cada cuota es de ' + money(k.cuota) + '. Cada pago tiene su comprobante.'] : ['El precio queda fijo en dólares: ' + usdF(p.usd) + '. No cambia aunque suba el dólar.', 'Cada cuota se paga en pesos al dólar del día en que pagás (hoy ' + money(R) + ', o sea ' + money(k.cuota * R) + ' por cuota). Cada pago tiene su comprobante.']).concat([ 'Podés pagar más de una cuota o adelantar cuando quieras: se descuenta de lo que falta.', 'Con el ' + x.minPct + '% aportado podés retirar el equipo antes: lo que falta se financia en cuotas con el recargo vigente' + (p.estado === 'activo' && k.falta > 0.009 ? ' (hoy: ' + k.restantes + ' cuota' + (k.restantes === 1 ? '' : 's') + ' de ' + money(k.cuotaRetiro * R) + ', ' + k.rec + '% de recargo)' : '') + '.', x.cond.entrega, x.cond.atraso, x.cond.cancela]).filter(Boolean).map((t) => (ARSP ? String(t).replace(/ en d[óo]lares/gi, '').replace(/ al d[óo]lar del d[íi]a/gi, '') : t));
    cs2.forEach((c, i) => d.paragraph((i + 1) + '. ' + c, 8.8, C.ink));
    if (p.notas) { d.section('Acuerdos especiales'); d.paragraph(p.notas, 9, C.ink); }
    d.ensure(30); d.y += 14; const doc = d.doc, L = 16, Wd = 210; doc.setDrawColor(150, 160, 175); doc.setLineWidth(0.3); doc.line(L, d.y, L + 70, d.y); doc.line(Wd - L - 70, d.y, Wd - L, d.y);
    doc.setFont('ICLUB', 'normal'); doc.setFontSize(8); doc.setTextColor(110, 120, 135); doc.text('Firma del cliente · ' + (p.name || ''), L, d.y + 5); doc.text('Por ' + d.B.name, Wd - L, d.y + 5, { align: 'right' }); d.y += 10;
    d.foot = ARSP ? 'Plan de ahorro sin interés, en pesos.' : 'Plan sin interés en dólares. Lo pagado figura con los pesos que entraron; lo que falta, al dólar de hoy.';
    return d.finish(d.B.name + ' Plan de ahorro ' + (p.name || '') + '.pdf');
  }

  /* Constancia de entrega del plan de ahorro: unidad, lo que pagó con el plan, el saldo y la garantía. */
  function ahorroEntrega(db, x) {
    ARSP = x.p && x.p.moneda === 'ARS'; const p = x.p, e = p.entrega || {}, u = e.unidad || {}, d = setup(db, 'Entrega · Plan de ahorro', e.invoice || p.name || '', e.f || '');
    const apArs = r2((x.aportes || []).reduce((s, y) => s + y.ars, 0));
    d.hero('Entregamos tu ' + (u.name || p.equipo || 'equipo'), e.precioArs || apArs, 'Pagaste ' + money(apArs) + ' con el plan' + par(e.aportadoUsd || 0) + (e.saldoArs > 0.5 ? ' · saldo ' + money(e.saldoArs) : ''), 'Entregado', 'good');
    const det = [['Modelo', u.name || p.equipo || ''], ['Detalle', u.spec || ''], ['Color', u.color || p.color || ''], ['IMEI / serie', u.imei || u.serie || ''], ['N° de motor', u.motor || ''], ['N° de chasis', u.chasis || ''], ['Dominio', u.dominio || '']];
    d.boxes([{ title: 'Cliente', rows: ahorroRows(x) }, { title: 'Unidad entregada', rows: det }]);
    d.boxes([{ title: 'Cómo se pagó', rows: [['Aportes en pesos', money(e.planArs || 0)], ['Equipos en canje', e.canjeArs ? money(e.canjeArs) : ''], ['Bonificación', e.bonif ? '- ' + money(e.bonif) : ''], ['Gastos de entrega', e.gastos ? money(e.gastos) + (e.gastosDet ? ' (' + e.gastosDet + ')' : '') : ''], ['Saldo', e.saldoArs > 0.5 ? money(e.saldoArs) + (e.fin ? ' en ' + e.fin.n + ' cuotas de ' + money(e.fin.cuota) : ' · ' + (e.metodo || 'pagado')) : 'Sin saldo']] },
      { title: 'Entrega', rows: [['Fecha', e.f || ''], ['Comprobante', e.invoice || ''], ['Entregó', e.by || ''], ['Plan', (ARSP ? money(p.usd) : usdF(p.usd)) + ' en ' + (p.pagos || p.meses || '') + ' pagos']] }]);
    d.totals([Object.assign(['Precio final', money(e.precioArs || 0)], { strong: true }), ['Pagado con el plan', money(apArs + (e.canjeArs ? 0 : 0))], ['Saldo', money(e.saldoArs || 0)]]);
    if (x.cond && x.cond.entrega) d.paragraph(x.cond.entrega, 8.8, C.ink);
    d.paragraph('La garantía corre desde la fecha de entrega. Guardá este comprobante.', 8.8, C.muted);
    d.ensure(30); d.y += 14; const doc = d.doc, L = 16, Wd = 210; doc.setDrawColor(150, 160, 175); doc.setLineWidth(0.3); doc.line(L, d.y, L + 70, d.y); doc.line(Wd - L - 70, d.y, Wd - L, d.y);
    doc.setFont('ICLUB', 'normal'); doc.setFontSize(8); doc.setTextColor(110, 120, 135); doc.text('Recibí conforme · ' + (p.name || ''), L, d.y + 5); doc.text('Por ' + d.B.name, Wd - L, d.y + 5, { align: 'right' }); d.y += 10;
    d.stamp('ENTREGADO', (e.f || '') + (e.by ? '\nENTREGÓ: ' + String(e.by).toUpperCase() : ''));
    d.foot = ARSP ? 'Plan de ahorro en pesos.' : 'Plan de ahorro en dólares. Los aportes figuran con los pesos que entraron.';
    return d.finish(d.B.name + ' Entrega plan de ahorro ' + (p.name || '') + '.pdf');
  }
  /* Constancia de cancelación: lo aportado, la penalidad (si hubo) y cuánto se devolvió o quedó a favor. */
  function ahorroCancelacion(db, x) {
    ARSP = x.p && x.p.moneda === 'ARS'; const p = x.p, c = p.cancel || {}, d = setup(db, 'Cancelación · Plan de ahorro', p.name || '', c.f || '');
    const apArs = r2((x.aportes || []).reduce((s, y) => s + y.ars, 0)), saldo = c.modo === 'saldo';
    d.hero(saldo ? 'Te queda a favor' : 'Te devolvimos', c.devArs || 0, (c.devUsd && !ARSP ? usdF(c.devUsd) + ' · ' : '') + 'aportaste ' + money(apArs) + par(x.k.aportado), saldo ? 'Saldo a favor' : 'Devuelto', saldo ? 'warn' : 'good');
    d.boxes([{ title: 'Cliente', rows: ahorroRows(x) }, { title: 'Cancelación', rows: [['Fecha', c.f || ''], ['Plan', (p.equipo || '') + ' · ' + (ARSP ? money(p.usd) : usdF(p.usd))], ['Aportado', money(apArs) + par(x.k.aportado)], ['Penalidad', c.penPct ? c.penPct + '%' : 'Sin penalidad'], [saldo ? 'Queda a favor' : 'Devuelto', money(c.devArs || 0)], ['Forma', saldo ? 'Para usar en otra compra' : (c.medio || '')], ['Registró', c.by || '']] }]);
    if (c.nota) { d.section('Notas'); d.paragraph(c.nota, 9, C.ink); }
    if (saldo) d.paragraph('El saldo a favor se usa en cualquier compra en ' + d.B.name + '. Presentá este comprobante.', 9, C.ink);
    d.ensure(30); d.y += 14; const doc = d.doc, L = 16, Wd = 210; doc.setDrawColor(150, 160, 175); doc.setLineWidth(0.3); doc.line(L, d.y, L + 70, d.y); doc.line(Wd - L - 70, d.y, Wd - L, d.y);
    doc.setFont('ICLUB', 'normal'); doc.setFontSize(8); doc.setTextColor(110, 120, 135); doc.text('Conforme · ' + (p.name || ''), L, d.y + 5); doc.text('Por ' + d.B.name, Wd - L, d.y + 5, { align: 'right' }); d.y += 10;
    d.foot = 'Plan de ahorro cancelado.';
    return d.finish(d.B.name + ' Cancelacion plan de ahorro ' + (p.name || '') + '.pdf');
  }
  root.ICLUBDocs = { ahorroEntrega, ahorroCancelacion, ahorroAporte, ahorroPlan, chequeo, garantia, setRefs, refInfo, cierre, refCode, forMov, cuenta, pago, compra, simple, money };
})(typeof window !== 'undefined' ? window : globalThis);
