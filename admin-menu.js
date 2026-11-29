/* ICLUB · Menú lateral agrupado (acordeón): Ventas, Clientes, Finanzas, Página web, Red comercial y Ajustes.
   Se abre solo el grupo de la sección en la que estás; los demás quedan como los dejaste (se recuerda en este dispositivo).
   Si un grupo cerrado tiene avisos (ej. Seguimiento), el número se ve en el título del grupo. */
(function () {
  'use strict';
  const A = window.ICA, KEY = 'iclub-nav-open';
  const leer = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } };
  const guardar = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) { /* nada */ } };
  const badges = () => document.querySelectorAll('.side details.nav-g').forEach((g) => {
    const n = [...g.querySelectorAll('a.nav:not([hidden]) .nav-badge')].filter((b) => !b.hidden).reduce((a, b) => a + (Number(b.textContent) || 0), 0), gb = g.querySelector('.nav-gb');
    if (gb) { gb.textContent = n; gb.hidden = !n || g.open; } });
  /* render = true: abre el grupo de la sección activa. */
  A.navSync = (render) => { const st = leer();
    document.querySelectorAll('.side details.nav-g').forEach((g) => { const links = [...g.querySelectorAll('a.nav')], on = links.some((a) => a.classList.contains('on'));
      g.hidden = !links.some((a) => !a.hidden); g.classList.toggle('has-on', on);
      if (render && on) g.open = true; else if (!g.dataset.init && st[g.dataset.g] != null) g.open = !!st[g.dataset.g]; g.dataset.init = '1'; });
    badges(); };
  document.addEventListener('click', (ev) => { const s = ev.target.closest && ev.target.closest('.side summary.nav-gh'); if (!s) return; const g = s.parentElement; setTimeout(() => { const st = leer(); st[g.dataset.g] = g.open; guardar(st); badges(); }, 0); });
  document.addEventListener('toggle', (ev) => { if (ev.target.classList && ev.target.classList.contains('nav-g')) badges(); }, true);
  const r0 = A.render; A.render = function () { const out = r0.apply(this, arguments); A.navSync(true); setTimeout(badges, 0); return out; };
  const p0 = A.applyPerms; if (p0) A.applyPerms = function () { const out = p0.apply(this, arguments); A.navSync(); return out; };
  /* El contador de Seguimiento se actualiza después de dibujar: se copia al grupo cuando cambia. */
  const seg = document.getElementById('navSeg'); if (seg && window.MutationObserver) new MutationObserver(badges).observe(seg, { attributes: true, childList: true, characterData: true, subtree: true });
})();
