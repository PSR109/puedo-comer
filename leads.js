// leads.js — captura de correos (guía PDF "avísame" y listas de compras).
//
// Mismo patrón que el widget de boletín de guias-chile (boletin.js), reusando
// el pipeline real de leads del Worker de Panoramas: POST /api/eventos con
// type:"newsletter" (el Worker valida el correo y persiste en public.leads;
// ver app_panoramas/worker/index.js — LEAD_TYPES, y lib/leads-repo.mjs: el
// payload completo queda en la columna jsonb `data`, así que campos extra
// como ctx/guia persisten sin tocar el Worker). El honeypot contact_time_x9
// replica el contrato antibot del endpoint.
//
// Segmentación: la condición del lead viaja en ctx como "condicion:<key>".
// Se toma del campo name="condicion" del propio formulario (select o hidden;
// páginas pSEO de una patología) o, si no existe, del select #filtro-patologia
// activo en la página (index y listas-de-compras.html).
//
// Entrega del lead magnet: si el formulario trae data-entrega con una URL
// (admite el placeholder {condicion}), el mensaje de éxito incluye el link de
// descarga — es la lista de compras que se entrega "tras el correo".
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

  function condicionDe(form) {
    var propio = form.querySelector("[name=condicion]");
    if (propio && propio.value) return propio.value;
    var filtro = document.getElementById("filtro-patologia");
    if (filtro && filtro.value) return filtro.value;
    return "";
  }

  function enviar(form) {
    var estado = form.parentElement.querySelector(".boletin-estado");
    var boton = form.querySelector("button[type=submit]");
    var email = form.querySelector("input[type=email]").value.trim();
    var honeypot = form.querySelector('input[name="contact_time_x9"]').value;
    var condicion = condicionDe(form);
    var entrega = form.getAttribute("data-entrega") || "";

    if (!EMAIL_RE.test(email)) {
      estado.hidden = false;
      estado.textContent = "Revisa el correo: parece incompleto.";
      estado.className = "boletin-estado boletin-error";
      return;
    }
    // Si la entrega depende de la condición y no hay ninguna elegida, pedirla.
    if (entrega.indexOf("{condicion}") !== -1 && !condicion) {
      estado.hidden = false;
      estado.textContent = "Primero elige tu condición en el selector de arriba.";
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
      guia: form.getAttribute("data-guia") || "guia-supermercado",
      ctx: condicion ? "condicion:" + condicion : undefined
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
        estado.className = "boletin-estado boletin-ok";
        if (entrega) {
          var url = entrega.replace("{condicion}", condicion);
          var a = document.createElement("a");
          a.href = url;
          a.textContent = "Descargar la lista de compras (PDF)";
          estado.textContent = "¡Listo! Aquí está tu lista: ";
          estado.appendChild(a);
          estado.appendChild(document.createTextNode(". Guarda el enlace; te avisaremos cuando salga la guía completa."));
        } else {
          estado.textContent = "¡Listo! Te avisaremos cuando la guía PDF esté disponible.";
        }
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
