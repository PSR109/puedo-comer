// sw.js — service worker de "¿Puedo comer esto?" (cache-first real).
//
// Precarga el sitio completo (17 páginas + datos + assets + las 7 listas de
// compras en PDF) en install, así el buscador, las guías y las listas
// funcionan sin conexión — requisito de apps para teléfonos: la consulta
// "¿puedo comer esto?" ocurre en el súper o en la picada, no necesariamente
// con señal.
//
// Estrategia:
//   - Navegaciones (mode "navigate"): red primero; si falla, caché; si no
//     hay caché, offline.html. Así el contenido nuevo llega cuando hay red.
//   - Resto de GET same-origin (CSS/JS/JSON/PDF/íconos): cache-first, con
//     actualización en segundo plano (stale-while-revalidate casero).
//   - Todo lo cross-origin (beacons a viajesypanoramas.cl): pasa directo,
//     nunca se cachea ni se intercepta.
//
// Las rutas se resuelven relativas al scope de registro, así funciona igual
// en GitHub Pages (…/puedo-comer/) que en un dominio propio a futuro.
var VERSION = "pce-v2-2026-08-03";
var SCOPE = self.registration.scope;

var PRE_CACHE = [
  "./",
  "./index.html",
  "./offline.html",
  "./estilo.css",
  "./app.js",
  "./listas.js",
  "./leads.js",
  "./analytics.js",
  "./favicon.svg",
  "./manifest.webmanifest",
  "./data/alimentos.json",
  "./img/icon-192.png",
  "./img/icon-512.png",
  "./marraqueta-y-diabetes.html",
  "./pan-y-hipertension.html",
  "./porotos-y-enfermedad-renal.html",
  "./completo-y-celiaquia.html",
  "./comer-fuera-celiaco-chile.html",
  "./sellos-alto-en-por-patologia.html",
  "./pauta-cesfam-al-carrito.html",
  "./once-saludable-diabetes.html",
  "./bebidas-y-jugos-diabetes.html",
  "./guia-supermercado-diabetico-chile.html",
  "./comer-sano-barato-chile.html",
  "./potasio-y-renal-alimentos-chilenos.html",
  "./higado-graso-alimentos-chilenos.html",
  "./gastritis-que-puedo-comer-chile.html",
  "./listas-de-compras.html",
  "./listas/lista-compras-diabetes.pdf",
  "./listas/lista-compras-hipertension.pdf",
  "./listas/lista-compras-renal.pdf",
  "./listas/lista-compras-celiaquia.pdf",
  "./listas/lista-compras-dislipidemia.pdf",
  "./listas/lista-compras-higado_graso.pdf",
  "./listas/lista-compras-gastritis.pdf"
].map(function (p) { return new URL(p, SCOPE).href; });

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(VERSION).then(function (cache) {
      return cache.addAll(PRE_CACHE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== VERSION; })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function cacheFirst(request) {
  return caches.match(request, { ignoreSearch: true }).then(function (hit) {
    var red = fetch(request).then(function (res) {
      if (res.ok) {
        var copia = res.clone();
        caches.open(VERSION).then(function (cache) { cache.put(request, copia); });
      }
      return res;
    }).catch(function () { return hit; });
    return hit || red;
  });
}

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(function (res) {
          if (res.ok) {
            var copia = res.clone();
            caches.open(VERSION).then(function (cache) { cache.put(request, copia); });
          }
          return res;
        })
        .catch(function () {
          return caches.match(request, { ignoreSearch: true }).then(function (hit) {
            return hit || caches.match(new URL("./offline.html", SCOPE).href);
          });
        })
    );
    return;
  }

  event.respondWith(cacheFirst(request));
});
