#!/usr/bin/env node
// Valida el PWA — requisito "instalable + offline real":
//   1. manifest.webmanifest parsea, tiene name/short_name, start_url, scope,
//      display standalone e íconos 192 y 512 que EXISTEN en disco.
//   2. sw.js existe y toda ruta de su PRE_CACHE apunta a un archivo real.
//   3. Toda página HTML linkea el manifest (sin eso no es instalable).
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
import { findHtmlFiles } from "./lib/walk-html.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const errors = [];

// 1) Manifest
let manifest;
try {
  manifest = JSON.parse(readFileSync(join(ROOT, "manifest.webmanifest"), "utf8"));
} catch (e) {
  errors.push(`manifest.webmanifest no es JSON válido: ${e.message}`);
}
if (manifest) {
  for (const campo of ["name", "short_name", "start_url", "scope", "display"]) {
    if (!manifest[campo]) errors.push(`manifest: falta "${campo}"`);
  }
  if (manifest.display && manifest.display !== "standalone" && manifest.display !== "fullscreen") {
    errors.push(`manifest: display debe ser "standalone" (es "${manifest.display}")`);
  }
  const tamanios = new Set();
  for (const icono of manifest.icons || []) {
    if (!existsSync(join(ROOT, icono.src))) {
      errors.push(`manifest: el ícono "${icono.src}" no existe en disco`);
    }
    tamanios.add(icono.sizes);
  }
  for (const req of ["192x192", "512x512"]) {
    if (!tamanios.has(req)) errors.push(`manifest: falta ícono de ${req} (requisito instalabilidad)`);
  }
}

// 2) Service worker + PRE_CACHE
const swPath = join(ROOT, "sw.js");
if (!existsSync(swPath)) {
  errors.push("sw.js no existe");
} else {
  const sw = readFileSync(swPath, "utf8");
  if (!/caches\.open/.test(sw) || !/addEventListener\("fetch"/.test(sw)) {
    errors.push("sw.js no parece un service worker real (falta caches.open o listener fetch)");
  }
  const preCacheMatch = sw.match(/PRE_CACHE = \[([\s\S]*?)\]/);
  if (!preCacheMatch) {
    errors.push("sw.js: no se encontró la lista PRE_CACHE");
  } else {
    const rutas = [...preCacheMatch[1].matchAll(/"(\.\/?[^"]*)"/g)].map((m) => m[1]);
    if (rutas.length < 10) errors.push(`sw.js: PRE_CACHE tiene solo ${rutas.length} rutas (sitio casi sin cobertura offline)`);
    for (const r of rutas) {
      const rel = r === "./" ? "index.html" : r.replace(/^\.\//, "");
      if (!existsSync(join(ROOT, rel))) {
        errors.push(`sw.js: PRE_CACHE incluye "${r}" pero no existe ${rel}`);
      }
    }
  }
}

// 3) Manifest linkeado en todas las páginas (offline.html incluida: debe ser instalable desde cualquier entrada)
for (const abs of findHtmlFiles(ROOT)) {
  const rel = relative(ROOT, abs).replace(/\\/g, "/");
  const html = readFileSync(abs, "utf8");
  if (!/<link[^>]*rel="manifest"/i.test(html)) {
    errors.push(`${rel}: no linkea manifest.webmanifest`);
  }
}

if (errors.length) {
  console.error(`check-pwa: ${errors.length} problema(s):\n`);
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}
console.log("check-pwa: OK (manifest válido, íconos 192/512, PRE_CACHE completo, manifest linkeado en todas las páginas)");
