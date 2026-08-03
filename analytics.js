// analytics.js — beacon mínimo, copia del patrón de guias-chile (mismo
// endpoint, mismo contrato { type, path, ctx? }, mismo truco text/plain
// CORS-safelisted para esquivar el preflight cross-origin). Sirve para medir
// los kill criteria del proyecto: visitas (pageview) y clics al CTA de la
// guía PDF (click con ctx="cta-guia-pdf"). Sin cookies ni identificadores.
(function () {
  "use strict";
  var ENDPOINT = "https://viajesypanoramas.cl/api/eventos";
  var PATH = location.pathname || "/";

  function enviar(payload) {
    var body;
    try {
      body = JSON.stringify(payload);
    } catch (e) {
      return;
    }
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
        if (navigator.sendBeacon(ENDPOINT, blob)) return;
      }
    } catch (e) { /* sigue al fallback de fetch */ }
    try {
      fetch(ENDPOINT, {
        method: "POST",
        mode: "cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: body
      }).catch(function () { /* red o CORS: no-op */ });
    } catch (e) { /* no-op */ }
  }

  function init() {
    enviar({ type: "pageview", path: PATH, origen: "puedo-comer" });

    var botones = document.querySelectorAll("[data-cta]");
    for (var i = 0; i < botones.length; i++) {
      botones[i].addEventListener("click", (function (el) {
        return function () {
          enviar({ type: "click", path: PATH, ctx: el.getAttribute("data-cta"), origen: "puedo-comer" });
        };
      })(botones[i]), { passive: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
