// app.js — buscador de "¿Puedo comer esto?".
//
// Carga data/alimentos.json (base local, cacheada por el service worker) y
// filtra por texto y/o patología. Al hacer clic en un alimento se despliega
// el detalle con el veredicto para las 7 patologías: sí / con moderación /
// evitar, con porción concreta y razón de una línea con su fuente. Cuando el
// veredicto para la patología elegida es "evitar", la tarjeta muestra el
// bloque "¿Y qué como entonces?" con los reemplazos del alimento.
// Sin frameworks, sin red salvo el fetch del JSON local.
(function () {
  "use strict";

  var ETIQUETA_V = { si: "Sí", moderacion: "Con moderación", evitar: "Evitar" };
  var ORDEN_PATO = ["diabetes", "hipertension", "renal", "celiaquia", "dislipidemia", "higado_graso", "gastritis"];

  var contenedor = document.getElementById("resultados");
  var input = document.getElementById("buscador");
  var filtro = document.getElementById("filtro-patologia");
  var avisoVacio = document.getElementById("sin-resultados");
  if (!contenedor || !input || !filtro) return;

  var datos = null; // { patologias, alimentos }
  var abierto = null; // id del alimento con detalle desplegado

  function normalizar(s) {
    return s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function coincide(alimento, q) {
    if (!q) return true;
    var texto = normalizar(alimento.nombre + " " + alimento.categoria);
    return texto.indexOf(q) !== -1;
  }

  function pildora(patologiaKey, info) {
    return (
      '<span class="veredicto ' + info.v + '" title="' + escapeHtml(datos.patologias[patologiaKey]) + '">' +
      escapeHtml(datos.patologias[patologiaKey].split(" ")[0]) + ": " + ETIQUETA_V[info.v] +
      "</span>"
    );
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function tarjetaHtml(a, patologiaFiltro) {
    var pildoras;
    if (patologiaFiltro && a.patologias[patologiaFiltro]) {
      pildoras = pildora(patologiaFiltro, a.patologias[patologiaFiltro]);
    } else {
      pildoras = ORDEN_PATO.map(function (k) { return pildora(k, a.patologias[k]); }).join("");
    }
    return (
      '<article class="tarjeta" data-id="' + a.id + '" tabindex="0" role="button" aria-expanded="false">' +
      "<h3>" + escapeHtml(a.nombre) + "</h3>" +
      "<div>" + pildoras + "</div>" +
      reemplazosHtml(a, patologiaFiltro) +
      '<span class="categoria">' + escapeHtml(a.categoria) + " · toca para ver porción y razón</span>" +
      "</article>"
    );
  }

  // CTA por veredicto: si para la patología elegida el veredicto es "evitar",
  // ofrece los reemplazos concretos del alimento (data: campo reemplazos).
  function reemplazosHtml(a, patologiaKey) {
    if (!patologiaKey || !a.patologias[patologiaKey]) return "";
    if (a.patologias[patologiaKey].v !== "evitar") return "";
    var lista = a.reemplazos && a.reemplazos[patologiaKey];
    if (!lista || !lista.length) return "";
    var items = lista.map(function (r) { return "<li>" + escapeHtml(r) + "</li>"; }).join("");
    return (
      '<div class="reemplazos"><strong>¿Y qué como entonces?</strong>' +
      "<ul>" + items + "</ul></div>"
    );
  }

  function detalleHtml(a) {
    var filas = ORDEN_PATO.map(function (k) {
      var p = a.patologias[k];
      return (
        "<tr>" +
        "<th>" + escapeHtml(datos.patologias[k]) + "</th>" +
        '<td><span class="veredicto ' + p.v + '">' + ETIQUETA_V[p.v] + "</span></td>" +
        "<td>" + escapeHtml(p.porcion) + "</td>" +
        "<td>" + escapeHtml(p.nota) + reemplazosHtml(a, k) + '<br><span class="fuente">Fuente: ' + escapeHtml(p.fuente) + "</span></td>" +
        "</tr>"
      );
    }).join("");
    return (
      '<div class="detalle" data-detalle="' + a.id + '">' +
      "<h3>" + escapeHtml(a.nombre) + "</h3>" +
      "<table><thead><tr><th>Condición</th><th>Veredicto</th><th>Porción</th><th>Por qué</th></tr></thead>" +
      "<tbody>" + filas + "</tbody></table>" +
      '<p class="fuente">Contenido educativo, no consejo médico. Tu pauta personal la define tu nutricionista.</p>' +
      "</div>"
    );
  }

  function render() {
    var q = normalizar(input.value.trim());
    var pat = filtro.value;
    var vistos = datos.alimentos.filter(function (a) { return coincide(a, q); });
    if (vistos.length === 0) {
      contenedor.innerHTML = "";
      avisoVacio.hidden = false;
      return;
    }
    avisoVacio.hidden = true;
    var html = "";
    for (var i = 0; i < vistos.length; i++) {
      html += tarjetaHtml(vistos[i], pat);
      if (abierto === vistos[i].id) html += detalleHtml(vistos[i]);
    }
    contenedor.innerHTML = html;
  }

  function alternarDetalle(tarjeta) {
    var id = tarjeta.getAttribute("data-id");
    abierto = abierto === id ? null : id;
    render();
    if (abierto) {
      var det = contenedor.querySelector('[data-detalle="' + abierto + '"]');
      if (det) det.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  contenedor.addEventListener("click", function (ev) {
    var tarjeta = ev.target.closest(".tarjeta");
    if (tarjeta) alternarDetalle(tarjeta);
  });
  contenedor.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var tarjeta = ev.target.closest(".tarjeta");
    if (tarjeta) {
      ev.preventDefault();
      alternarDetalle(tarjeta);
    }
  });
  input.addEventListener("input", render);
  filtro.addEventListener("change", render);

  fetch("data/alimentos.json")
    .then(function (res) {
      if (!res.ok) throw new Error("http " + res.status);
      return res.json();
    })
    .then(function (json) {
      datos = json;
      render();
    })
    .catch(function () {
      contenedor.innerHTML =
        '<p class="sin-resultados">No pudimos cargar la base de alimentos. ' +
        "Si estás sin conexión y ya habías visitado el sitio, debería estar disponible offline; " +
        "intenta recargar.</p>";
    });
})();
