// leads.js — captura de correos "avísame cuando salga la guía PDF".
//
// Mismo patrón que el widget de boletín de guias-chile (boletin.js), reusando
// el pipeline real de leads del Worker de Panoramas: POST /api/eventos con
// type:"newsletter" (el Worker valida el correo y persiste en public.leads;
// ver app_panoramas/worker/index.js — LEAD_TYPES). El honeypot
// contact_time_x9 replica el contrato antibot del endpoint.
//
// Dos diferencias deliberadas frente al widget de guias-chile:
//  1. Content-Type "text/plain": valor CORS-safelisted, así el navegador
//     manda el POST sin preflight. Nuestro origen (GitHub Pages) NO está en
//     la allowlist CORS del Worker — guias.viajesypanoramas.cl sí — y el
//     Worker parsea el body como JSON sin mirar el Content-Type, así que el
//     lead llega igual (mismo truco que analytics.js de guias-chile).
//  2. Respuesta ilegible cross-origin: sin Access-Control-Allow-Origin para
//     nuestro origen, el fetch resuelve pero no deja leer el status. Por eso
//     el éxito es optimista tras validar el correo en cliente; solo un error
//     de red real muestra el mensaje de fallo.
(function () {
  "use strict";
  var ENDPOINT = "https://viajesypanoramas.cl/api/eventos";
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function enviar(form) {
    var estado = form.parentElement.querySelector(".boletin-estado");
    var boton = form.querySelector("button[type=submit]");
    var email = form.querySelector("input[type=email]").value.trim();
    var honeypot = form.querySelector('input[name="contact_time_x9"]').value;

    if (!EMAIL_RE.test(email)) {
      estado.hidden = false;
      estado.textContent = "Revisa el correo: parece incompleto.";
      estado.className = "boletin-estado boletin-error";
      return;
    }

    boton.disabled = true;
    var body = JSON.stringify({
      type: "newsletter",
      email: email,
      contact_time_x9: honeypot,
      path: location.pathname,
      ref: document.referrer || undefined,
      origen: "puedo-comer",
      guia: form.getAttribute("data-guia") || "guia-supermercado"
    });

    fetch(ENDPOINT, {
      method: "POST",
      mode: "cors",
      keepalive: true,
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: body
    })
      .then(function () {
        form.hidden = true;
        estado.hidden = false;
        estado.textContent = "¡Listo! Te avisaremos cuando la guía PDF esté disponible.";
        estado.className = "boletin-estado boletin-ok";
        try { localStorage.setItem("pce_lead_ok", "1"); } catch (e) {}
      })
      .catch(function () {
        boton.disabled = false;
        estado.hidden = false;
        estado.textContent = "Algo falló con la conexión. Intenta de nuevo en un momento.";
        estado.className = "boletin-estado boletin-error";
      });
  }

  document.addEventListener("submit", function (ev) {
    var form = ev.target;
    if (!form.matches("[data-lead]")) return;
    ev.preventDefault();
    enviar(form);
  });
})();
