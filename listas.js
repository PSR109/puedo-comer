// listas.js — generador de la lista de compras por patología.
//
// Lee data/alimentos.json (misma base del buscador, cacheada por el service
// worker) y arma la lista imprimible de los alimentos con veredicto "sí" para
// la condición elegida, agrupados por categoría con su porción concreta.
// También sincroniza el copy del CTA (data-condicion-nombre) con la condición
// elegida. Sin frameworks; la impresión es window.print() con el CSS @media
// print de estilo.css, y el PDF se genera aparte (scripts/build-listas-pdf.mjs).
(function () {
  "use strict";

  var select = document.getElementById("filtro-patologia");
  var contenedor = document.getElementById("lista");
  var vacio = document.getElementById("lista-vacia");
  var botonImprimir = document.getElementById("imprimir");
  if (!select || !contenedor) return;

  var datos = null;

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function render() {
    var pat = select.value;
    // Sincroniza el copy del CTA con la condición elegida.
    var nombre = pat ? datos.patologias[pat] : "tu condición";
    var destinos = document.querySelectorAll("[data-condicion-nombre]");
    for (var i = 0; i < destinos.length; i++) destinos[i].textContent = nombre;

    if (!pat) {
      contenedor.innerHTML = "";
      if (vacio) vacio.hidden = false;
      if (botonImprimir) botonImprimir.disabled = true;
      return;
    }

    var grupos = []; // [{ categoria, items: [{nombre, porcion}] }]
    var porCategoria = {};
    var total = 0;
    for (var j = 0; j < datos.alimentos.length; j++) {
      var a = datos.alimentos[j];
      var info = a.patologias[pat];
      if (!info || info.v !== "si") continue;
      if (!porCategoria[a.categoria]) {
        porCategoria[a.categoria] = { categoria: a.categoria, items: [] };
        grupos.push(porCategoria[a.categoria]);
      }
      porCategoria[a.categoria].items.push({ nombre: a.nombre, porcion: info.porcion });
      total++;
    }

    var html =
      '<h2 class="lista-titulo">Lista de compras — ' + escapeHtml(nombre) + "</h2>" +
      '<p class="lista-sub">' + total + " alimentos con veredicto <strong>sí</strong>, con la porción de referencia. " +
      "Generada el " + escapeHtml(datos.actualizado) + " · contenido educativo, no consejo médico.</p>";
    for (var g = 0; g < grupos.length; g++) {
      html += '<section class="lista-grupo"><h3>' + escapeHtml(grupos[g].categoria) + "</h3><ul>";
      for (var k = 0; k < grupos[g].items.length; k++) {
        var it = grupos[g].items[k];
        html += "<li><span class=\"item-nombre\">" + escapeHtml(it.nombre) + '</span> <span class="item-porcion">— ' + escapeHtml(it.porcion) + "</span></li>";
      }
      html += "</ul></section>";
    }
    html += '<p class="lista-pie">Los alimentos «con moderación» y «evitar» no van en la lista: revisa los veredictos completos en el <a href="./">buscador</a>. Tu pauta personal la define tu nutricionista o médico tratante.</p>';
    contenedor.innerHTML = html;
    if (vacio) vacio.hidden = true;
    if (botonImprimir) botonImprimir.disabled = false;
  }

  select.addEventListener("change", render);
  if (botonImprimir) {
    botonImprimir.addEventListener("click", function () { window.print(); });
  }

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
