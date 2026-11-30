/* ICLUB · Espacios separados: iCLUB, León y los que crees.
   Tocás el nombre arriba del menú ("ICLUB GESTIÓN") y cambiás de espacio. Cada espacio tiene sus propios clientes, ventas,
   inventario, capital, fondos, caja, cotizaciones e inicio, y empieza en cero. Vos elegís qué secciones (módulos) usa cada uno.
   Lo que se comparte: dólar, recargos, datos del negocio y el historial de cambios.
   Cómo se guarda (sin tocar Supabase): todo sigue en el mismo estado. iCLUB es el de siempre (la página web lo lee igual);
   los otros espacios van dentro de data.espacios.data[id]. Esta capa traduce al leer y al guardar, así el resto del panel no cambia.
   Solo el administrador cambia de espacio; los vendedores siempre trabajan en iCLUB. */
(function () {
  'use strict';
  const A = window.ICA; const { esc } = A; const KEY = 'iclub-espacio';
  const MODS = [['plata', 'Mi plata (sueldo y gastos)'], ['cotizador', 'Cotizador'], ['vender', 'Registrar venta'], ['ventas', 'Registro de ventas'], ['clientes', 'Clientes'], ['seguimiento', 'Seguimiento'], ['ahorro', 'Plan de ahorro'], ['inventario', 'Inventario'], ['capital', 'Capital disponible'], ['fondos', 'Fondos de gastos'], ['finanzas', 'Finanzas'], ['caja', 'Cierre de caja'], ['catalogo', 'Catálogo de la página'], ['estadisticas', 'Estadísticas'], ['referidos', 'Referidos'], ['inversores', 'Inversores']];
  /* La página web, los referidos y los inversores son de iCLUB: los otros espacios no los tienen. */
  const SOLO_ICLUB = ['catalogo', 'estadisticas', 'referidos', 'inversores'];
  const DEF_NUEVO = ['plata', 'cotizador', 'vender', 'ventas', 'clientes', 'seguimiento', 'inventario', 'capital', 'fondos', 'finanzas', 'caja'];
  const SHARED = ['settings', 'bitacora', 'espacios'];
  const RUTA = { cliente: 'clientes' };
  const W2R = { kpis: 'clientes', calendario: 'clientes', atrasados: 'clientes', proximos: 'clientes', clientesW: 'clientes', ventasMes: 'ventas', tortaTipos: 'ventas', topRef: 'referidos', actividad: 'referidos', stock: 'inventario', stockValor: 'inventario', interesados: 'estadisticas', visitas: 'estadisticas', consultas: 'catalogo', inversoresW: 'inversores', caja: 'caja', flujo: 'finanzas', equipos: 'finanzas', flujoMes: 'finanzas', graficoMeses: 'finanzas', ahorros: 'ahorro', capital: 'capital', recordatorios: 'seguimiento', oportunidades: 'seguimiento', seguimientoHoy: 'seguimiento', plataMes: 'plata' };

  let root = null, esAdmin = false;
  const meta = (r) => { const e = (r && r.espacios) || {}, list = (Array.isArray(e.list) ? e.list : []).filter((x) => x && x.id); if (!list.some((x) => x.id === 'iclub')) list.unshift({ id: 'iclub', name: 'iCLUB', mods: null }); return { list, data: e.data || {} }; };
  const idGuardado = () => { try { return localStorage.getItem(KEY) || 'iclub'; } catch (_) { return 'iclub'; } };
  const cur = () => { if (!esAdmin) return 'iclub'; const id = idGuardado(); return meta(root).list.some((x) => x.id === id) ? id : 'iclub'; };
  A.espacios = () => meta(root || A.db).list;
  A.espacio = () => { const id = cur(); return A.espacios().find((x) => x.id === id) || A.espacios()[0]; };
  A.espacioId = cur;

  /* ---------- Traducción al leer y al guardar ---------- */
  const vista = (r) => { const id = cur(); if (id === 'iclub' || !r) return r; const sub = meta(r).data[id] || {}, v = {}; Object.keys(sub).forEach((k) => { if (!SHARED.includes(k)) v[k] = sub[k]; }); v.settings = r.settings || {}; v.bitacora = r.bitacora || []; return v; };
  const empaquetar = (db) => { const id = cur(); if (id === 'iclub') { if (root && root.espacios && !db.espacios) db.espacios = A.clone(root.espacios); return db; }
    const r = A.clone(root || {}), e = r.espacios = r.espacios || {}; e.list = meta(r).list; e.data = e.data || {}; const sub = {}; Object.keys(db).forEach((k) => { if (!SHARED.includes(k)) sub[k] = db[k]; }); e.data[id] = sub; r.settings = db.settings || r.settings; r.bitacora = db.bitacora || r.bitacora; return r; };
  const esEstado = (d) => d && typeof d === 'object' && !Array.isArray(d) && 'clients' in d;
  const api = A.api, read0 = api.read.bind(api), write0 = api.write.bind(api), rpc0 = A.rpc;
  api.read = async function (commit) { const res = await read0(commit); if (res && esEstado(res.data)) { if (commit !== false) { esAdmin = res.user === 'admin' && res.role !== 'staff'; root = res.data; } res.data = vista(res.data); } return res; };
  api.write = async function (db) { const res = await write0(empaquetar(db)); if (res && esEstado(res.data)) { root = res.data; res.data = vista(res.data); } return res; };
  A.rpc = async (name, args) => { let a = args;
    if (a && esEstado(a.p_data)) { if (cur() !== 'iclub' && name === 'iclub_checkout_ref') throw Error('En este espacio no hay referidos: sacá el referidor de la venta.'); a = Object.assign({}, a, { p_data: empaquetar(a.p_data) }); }
    const res = await rpc0(name, a); if (res && esEstado(res.data) && res.version) { root = res.data; res.data = vista(res.data); } return res; };
  const ac0 = A.autoComisionTodas; if (ac0) A.autoComisionTodas = () => (cur() === 'iclub' ? ac0() : Promise.resolve());

  /* ---------- Módulos: qué secciones usa cada espacio ---------- */
  /* "Mi plata" es nueva: los espacios creados antes la tienen activada; en iCLUB solo si la tildás en Módulos. */
  const modsDe = (e) => { if (!e) return null; if (e.id === 'iclub') return Array.isArray(e.mods) ? e.mods : MODS.map((m) => m[0]).filter((m) => m !== 'plata'); const l = (Array.isArray(e.mods) ? e.mods : DEF_NUEVO).filter((m) => !SOLO_ICLUB.includes(m)); return !e.modsV && !l.includes('plata') ? ['plata'].concat(l) : l; };
  A.moduloOk = (route) => { const r = RUTA[route] || route; if (!MODS.some((m) => m[0] === r)) return true; const e = A.espacio(), mods = modsDe(e); if (e && e.id !== 'iclub' && SOLO_ICLUB.includes(r)) return false; return !mods || mods.includes(r); };
  const ra0 = A.routeAllowed; if (ra0) A.routeAllowed = (route) => ra0(route) && A.moduloOk(route);
  const wa0 = A.widgetAllowed; A.widgetAllowed = (k) => (!wa0 || wa0(k)) && (!W2R[k] || A.moduloOk(W2R[k]));

  /* ---------- Marca visual del espacio activo ---------- */
  const pintar = () => { const e = A.espacio() || { id: 'iclub', name: 'iCLUB' }; document.querySelectorAll('.esp-name').forEach((n) => { n.textContent = String(e.name || 'iCLUB').toUpperCase(); });
    document.body.classList.toggle('esp-alt', e.id !== 'iclub'); document.body.classList.toggle('esp-multi', esAdmin); document.title = 'Mi negocio · ' + (e.name || 'iCLUB');
    const v = document.querySelector('.topbar .btn-brand[href="#vender"]'); if (v) v.hidden = !A.moduloOk('vender'); };
  const r0 = A.render; A.render = function () { pintar(); return r0.apply(this, arguments); };

  /* ---------- Cambiar de espacio ---------- */
  A.espacioIr = (id) => { if (!root) return; try { localStorage.setItem(KEY, id); } catch (_) { /* nada */ } A.db = A.normalize(A.clone(vista(root)));
    const ui = A.ui; ui.cot = null; ui.dashEditing = false; ui.dashDraft = null; if (A.pos && A.pos.reset) A.pos.reset(); A.closeModal && A.closeModal();
    A.applyPerms && A.applyPerms(); pintar(); if ((location.hash || '#inicio') !== '#inicio') location.hash = 'inicio'; else A.render(); A.toast('Estás en ' + A.espacio().name + '.'); };
  /* Cambios en la lista de espacios: se escribe el estado completo. */
  const guardarMeta = (fn, desc, okMsg) => A.act(async () => { const st = await read0(); root = st.data; const r = A.clone(root), e = r.espacios = r.espacios || {}; e.list = meta(r).list; e.data = e.data || {}; const ir = fn(e); A.stamp(r, desc);
    const res = await write0(r); root = res.data; if (ir) { try { localStorage.setItem(KEY, ir); } catch (_) { /* nada */ } } A.db = A.normalize(A.clone(vista(root))); A.applyPerms && A.applyPerms(); A.closeModal && A.closeModal(); pintar(); if (ir) { location.hash = 'inicio'; } A._keepScroll = true; A.render(); }, okMsg);
  const contar = (e) => { const d = e.id === 'iclub' ? root || {} : meta(root).data[e.id] || {}; const c = Object.keys(d.clients || {}).length, v = (d.ventas || []).length, i = (d.inventory || []).length; return c + ' clientes · ' + v + ' ventas · ' + i + ' equipos'; };
  A.espaciosModal = () => { const list = A.espacios(), act = cur();
    A.modal('Tus espacios', '<p class="small muted">Cada espacio tiene sus datos por separado y empieza en cero. Tocá uno para entrar.</p><div class="esp-list">' + list.map((e) => '<div class="esp-it' + (e.id === act ? ' on' : '') + '"><button type="button" class="esp-go" data-act="esp-go" data-id="' + esc(e.id) + '"><b>' + esc(e.name) + '</b><small>' + esc(contar(e)) + '</small>' + (e.id === act ? '<span class="chip good">Estás acá</span>' : '') + '</button><button type="button" class="btn-2 btn-sm" data-act="esp-edit" data-id="' + esc(e.id) + '">Módulos</button></div>').join('') + '</div>' +
      '<button type="button" class="btn-brand" data-act="esp-new" style="width:100%;margin-top:12px">+ Nuevo espacio' + (list.length === 1 ? ' (ej. León)' : '') + '</button>', { noFocus: true }); };
  const modsForm = (e, nuevo) => { const sel = nuevo ? DEF_NUEVO : modsDe(e), solo = !nuevo && e.id === 'iclub';
    return '<form id="espForm" data-id="' + esc(nuevo ? '' : e.id) + '"><label class="f">Nombre<input name="name" value="' + esc(nuevo ? (A.espacios().some((x) => /le[oó]n/i.test(x.name)) ? '' : 'León') : e.name) + '" required maxlength="30" placeholder="Ej: León"></label>' +
      '<p class="small strong" style="margin:12px 0 6px">Qué secciones usa</p><div class="esp-mods">' + MODS.filter((m) => solo || !SOLO_ICLUB.includes(m[0])).map((m) => '<label class="check"><input type="checkbox" name="m" value="' + m[0] + '"' + (sel.includes(m[0]) ? ' checked' : '') + '> ' + esc(m[1]) + '</label>').join('') + '</div>' +
      '<p class="small muted">Inicio, Ajustes y Respaldo están siempre.' + (solo ? '' : ' Página web, referidos e inversores son solo de iCLUB.') + '</p><div class="row-flex" style="margin-top:12px"><button class="btn-good">' + (nuevo ? 'Crear y entrar' : 'Guardar') + '</button>' + (!nuevo && e.id !== 'iclub' ? '<button type="button" class="btn-2 bad" data-act="esp-del" data-id="' + esc(e.id) + '">Borrar espacio</button>' : '') + '</div></form>'; };
  document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('[data-act^="esp-"]'); if (!b) return; ev.preventDefault(); const act = b.dataset.act, id = b.dataset.id;
    if (act === 'esp-switch') { if (!esAdmin) { A.toast('Solo el administrador cambia de espacio.', true); return; } A.espaciosModal(); }
    else if (act === 'esp-go') { if (id !== cur()) A.espacioIr(id); else A.closeModal(); }
    else if (act === 'esp-new') A.modal('Nuevo espacio', modsForm(null, true));
    else if (act === 'esp-edit') { const e = A.espacios().find((x) => x.id === id); if (e) A.modal('Módulos de ' + e.name, modsForm(e, false)); }
    else if (act === 'esp-del') { const e = A.espacios().find((x) => x.id === id); if (!e) return; const t = prompt('Se borran TODOS los datos de "' + e.name + '" (' + contar(e) + ') y no se pueden recuperar. Para confirmar escribí el nombre del espacio:'); if (t === null) return; if (t.trim().toLowerCase() !== String(e.name).trim().toLowerCase()) { A.toast('El nombre no coincide. No se borró nada.', true); return; }
      guardarMeta((m) => { m.list = m.list.filter((x) => x.id !== id); delete m.data[id]; return cur() === id ? 'iclub' : null; }, 'Espacio borrado: ' + e.name, 'Espacio borrado.'); } });
  document.addEventListener('submit', (ev) => { const f = ev.target; if (f.id !== 'espForm') return; ev.preventDefault(); const name = f.elements.name.value.trim(), mods = [...f.querySelectorAll('input[name=m]:checked')].map((x) => x.value), id = f.dataset.id;
    if (!name) return; if (!mods.length) { A.toast('Elegí al menos una sección.', true); return; }
    if (!id) { const nid = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'espacio', taken = new Set(A.espacios().map((x) => x.id)); let fin = nid, n = 2; while (taken.has(fin)) fin = nid + '-' + n++;
      guardarMeta((m) => { m.list.push({ id: fin, name, mods, modsV: 2, creado: new Date().toISOString() }); m.data[fin] = { clients: {}, ventas: [], inventory: [] }; return fin; }, 'Espacio creado: ' + name, 'Listo: estás en ' + name + '.'); }
    else guardarMeta((m) => { const e = m.list.find((x) => x.id === id); if (e) { e.name = name; e.mods = id === 'iclub' && mods.length === MODS.length - 1 && !mods.includes('plata') ? null : mods; e.modsV = 2; } return null; }, 'Módulos de ' + name + ' actualizados', 'Guardado.'); });
})();
