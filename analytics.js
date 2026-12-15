/* ICLUB · WhatsApp sin mensajes rotos.
   Algunos navegadores dentro de apps (Instagram, Facebook, TikTok) mandan el texto con "%20" en vez de espacios.
   Todos los botones y enlaces de WhatsApp de la página pasan por acá: se limpia el texto (se decodifica si vino
   codificado de más), se vuelve a armar una sola vez y, dentro de esas apps, se abre con el enlace más compatible. */
(function () {
  'use strict';
  var IN_APP = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Line\/|TikTok|musical_ly|Snapchat/i.test(navigator.userAgent || '');
  var limpiar = function (t) { t = String(t == null ? '' : t); for (var i = 0; i < 3 && /%[0-9A-Fa-f]{2}/.test(t); i++) { try { var d = decodeURIComponent(t.replace(/\+/g, ' ')); if (d === t) break; t = d; } catch (e) { break; } } /* Símbolos que algunos teléfonos muestran como "?": se pasan a texto simple y se sacan los emojis. */
    t = t.replace(/\u00a0/g, ' ').replace(/[\u2014\u2013\u2212]/g, '-').replace(/[\u2022\u25aa\u25ab\u25cf]/g, '-').replace(/\u2192/g, '->').replace(/\u2190/g, '<-').replace(/\u2248/g, 'aprox. ').replace(/\u2605/g, '*').replace(/[\u2713\u2714]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
    try { t = t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ''); } catch (e) {}
    return t.replace(/[ \t]{2,}/g, ' ').trim(); };
  var armar = function (phone, text) { phone = String(phone || '').replace(/\D/g, ''); var q = text ? encodeURIComponent(limpiar(text)) : '';
    return IN_APP ? 'https://api.whatsapp.com/send?phone=' + phone + (q ? '&text=' + q : '') : 'https://wa.me/' + phone + (q ? '?text=' + q : ''); };
  var leer = function (href) { try { var u = new URL(href, location.href); if (!/(^|\.)wa\.me$|api\.whatsapp\.com$|web\.whatsapp\.com$/i.test(u.hostname)) return null;
    var phone = u.searchParams.get('phone') || u.pathname.replace(/\D/g, ''), text = u.searchParams.get('text'); return { phone: phone, text: text }; } catch (e) { return null; } };
  var abrir = function (url, win) { if (IN_APP) { location.href = url; return null; } /* Con "noopener" window.open devuelve null aunque abra: no se usa para decidir. */ return (win || window.open).call(window, url, '_blank', 'noopener'); };
  /* Botón flotante de WhatsApp en todas las páginas públicas que no lo tienen (antes estaba solo en el Inicio). */
  var flotante = function () { if (document.getElementById('zt-wsp') || document.getElementById('iclub-wa-fab')) return; if (/\/(portal|comprar|gestion|referidos|inversores)|Portal|Finalizar/i.test(location.pathname)) return;
    var t = (document.title || '').split('·')[0].trim(), a = document.createElement('a'); a.id = 'iclub-wa-fab'; a.setAttribute('aria-label', 'Escribinos por WhatsApp');
    a.href = 'https://wa.me/5493814680653?text=' + encodeURIComponent('Hola ICLUB! Vengo de la página' + (t ? ' (' + t + ')' : '') + ' y quiero hacer una consulta.');
    a.style.cssText = 'position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:9990;width:58px;height:58px;border-radius:50%;background:#25D366;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 30px -8px rgba(0,0,0,.35);transition:transform .25s;-webkit-tap-highlight-color:transparent;';
    a.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2zm5.8 14.06c-.24.68-1.42 1.3-1.95 1.34-.5.05-.97.23-3.27-.68-2.77-1.09-4.52-3.93-4.66-4.11-.13-.18-1.11-1.48-1.11-2.83s.7-2.01.96-2.29c.24-.27.53-.34.71-.34l.51.01c.16.01.38-.06.6.46.24.55.79 1.9.86 2.04.07.13.11.3.02.48-.09.18-.13.29-.27.45l-.4.47c-.13.13-.27.28-.12.55.16.27.7 1.15 1.5 1.86 1.03.92 1.9 1.2 2.17 1.34.27.13.43.11.58-.07.16-.18.67-.78.85-1.05.18-.27.36-.22.6-.13.25.09 1.58.75 1.85.88.27.14.45.2.52.32.07.11.07.66-.17 1.34z"/></svg>';
    document.body.appendChild(a); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(flotante, 1200); }); else setTimeout(flotante, 1200);
  window.ICLUBWa = { url: armar, open: function (phone, text) { return abrir(armar(phone, text)); }, limpiar: limpiar };
  /* window.open('https://wa.me/...') de cualquier parte de la página. */
  var orig = window.open; window.open = function (url) { var x = typeof url === 'string' && leer(url); if (x && x.phone) return abrir(armar(x.phone, x.text), orig); return orig.apply(window, arguments); };
  /* Enlaces <a href="https://wa.me/..."> (también los que se agregan después). */
  document.addEventListener('click', function (e) { var a = e.target && e.target.closest && e.target.closest('a[href*="wa.me"],a[href*="whatsapp.com"]'); if (!a || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey) return;
    var x = leer(a.getAttribute('href')); if (!x || !x.phone) return; e.preventDefault(); abrir(armar(x.phone, x.text), orig); }, false);
})();

/* Google Analytics 4 — ICLUB
   Para activarlo: pegá tu ID de medición (empieza con G-) entre las comillas.
   Mientras esté vacío el sitio no carga nada y no envía datos. */
var ICLUB_GA_ID = 'G-6P3V965ER2';

(function () {
  if (!ICLUB_GA_ID || ICLUB_GA_ID.indexOf('G-') !== 0) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ICLUB_GA_ID;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', ICLUB_GA_ID, { anonymize_ip: true });
  /* Clics en WhatsApp: el evento que de verdad importa medir acá. */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href*="wa.me"]');
    if (a) gtag('event', 'contacto_whatsapp', { link_url: a.href });
  }, true);
})();

/* Estadísticas propias de ICLUB (panel → Estadísticas): conteos diarios sin datos personales.
   Visitas por página, productos vistos, clics a WhatsApp y compras iniciadas. */
(function () {
  var URL_RPC = 'https://pbmsymvvemvbwhxmgddg.supabase.co/rest/v1/rpc/iclub_page_track';
  var KEY = 'sb_publishable_dt4zRwkE4_NbZrXvbpZjIw_1Uhe7pFn';
  function send(kind, key) {
    try {
      var once = 'iclub-st-' + kind + '-' + key;
      if (kind !== 'whatsapp' && sessionStorage.getItem(once)) return; /* una vez por visita */
      if (kind !== 'whatsapp') sessionStorage.setItem(once, '1');
      fetch(URL_RPC, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ p_kind: kind, p_key: String(key || '-').slice(0, 120) }) }).catch(function () {});
    } catch (e) {}
  }
  var path = location.pathname.replace(/\.dc\.html$/, '').replace(/%20/g, ' ') || '/';
  send('view', path);
  if (/^\/(comprar|Finalizar)/i.test(path)) send('checkout', path);
  if (/^\/producto/i.test(path)) {
    /* El nombre se toma del título visible cuando la ficha termina de cargar. */
    setTimeout(function () { var h = document.querySelector('h1'); var p = new URLSearchParams(location.search).get('p'); send('product', (h && h.textContent.trim()) || p || path); }, 2500);
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href*="wa.me"],a[href*="whatsapp"]');
    if (a) send('whatsapp', path);
    var f = e.target && e.target.closest && e.target.closest('a[href*="/comprar"],a[href*="Finalizar"]');
    if (f) send('finance', path);
  }, true);
})();
