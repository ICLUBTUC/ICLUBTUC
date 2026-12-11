/* ICLUB · Tema visual: marca la entrada a una pantalla nueva para animarla. Solo agrega y saca una clase; no cambia nada más. */
(function () {
  'use strict';
  const v = () => document.getElementById('view');
  let last = null, t = null;
  const enter = () => { const el = v(); if (!el) return; const r = (location.hash || '').split('/')[0]; if (r === last) return; last = r;
    el.classList.remove('v-enter'); void el.offsetWidth; el.classList.add('v-enter'); clearTimeout(t); t = setTimeout(() => el.classList.remove('v-enter'), 900); };
  window.addEventListener('hashchange', () => requestAnimationFrame(enter));
  /* Primera pantalla: cuando el panel termina de cargar. */
  const mo = new MutationObserver(() => { const el = v(); if (el && el.querySelector('.page-head')) { mo.disconnect(); enter(); } });
  document.addEventListener('DOMContentLoaded', () => { const el = v(); if (el) mo.observe(el, { childList: true }); });
})();
