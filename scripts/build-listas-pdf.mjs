#!/usr/bin/env node
// build-listas-pdf.mjs — regenera listas/lista-compras-<patologia>.pdf desde
// data/alimentos.json (un PDF por patología: los alimentos con veredicto "sí",
// agrupados por categoría, con porción). Es el descargable que el formulario
// de listas-de-compras.html entrega tras el correo (data-entrega).
//
// ÚNICO script del repo con dependencias: playwright-core (devDependency,
// `npm install`) + un Chromium de Playwright en la caché del sistema
// (scripts/lib/chromium.mjs lo resuelve; `npx playwright install chromium`
// si falta). NO corre en CI — es manual y se re-corre cada vez que cambie
// data/alimentos.json. Si playwright-core no está disponible, el fallback
// del sitio es el imprimible de listas-de-compras.html (imprimir → guardar
// como PDF del navegador).
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { chromiumPath } from "./lib/chromium.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const OUT = join(ROOT, "listas");

let chromium;
try {
  ({ chromium } = await import("playwright-core"));
} catch {
  console.error(
    "build-listas-pdf: falta playwright-core. Instálalo con `npm install` " +
    "(única dependencia del repo). Mientras tanto, el imprimible de " +
    "listas-de-compras.html cubre el caso (imprimir → guardar como PDF)."
  );
  process.exit(1);
}

const data = JSON.parse(readFileSync(join(ROOT, "data", "alimentos.json"), "utf8"));
const PATOLOGIAS = Object.keys(data.patologias);

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function htmlLista(pat) {
  const nombre = data.patologias[pat];
  const grupos = [];
  const porCategoria = {};
  let total = 0;
  for (const a of data.alimentos) {
    const info = a.patologias[pat];
    if (!info || info.v !== "si") continue;
    if (!porCategoria[a.categoria]) {
      porCategoria[a.categoria] = { categoria: a.categoria, items: [] };
      grupos.push(porCategoria[a.categoria]);
    }
    porCategoria[a.categoria].items.push({ nombre: a.nombre, porcion: info.porcion });
    total++;
  }
  const secciones = grupos.map((g) => `
    <section>
      <h2>${esc(g.categoria)}</h2>
      <ul>
        ${g.items.map((it) => `<li><span class="n">${esc(it.nombre)}</span><span class="p">${esc(it.porcion)}</span></li>`).join("\n        ")}
      </ul>
    </section>`).join("\n");
  return `<!doctype html>
<html lang="es-CL">
<head>
<meta charset="utf-8">
<title>Lista de compras — ${esc(nombre)}</title>
<style>
  body { font: 13px/1.55 -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #1f2933; margin: 0; }
  h1 { font-size: 22px; margin: 0 0 4px; color: #0d7a5f; }
  .sub { color: #5c6b7a; font-size: 11.5px; margin: 0 0 16px; }
  section { break-inside: avoid; margin: 0 0 14px; }
  h2 { font-size: 14px; margin: 0 0 4px; border-bottom: 2px solid #0d7a5f; padding-bottom: 3px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; justify-content: space-between; gap: 12px; padding: 3.5px 0; border-bottom: 1px dotted #e4e0d8; }
  .p { color: #5c6b7a; font-size: 11.5px; text-align: right; }
  .aviso { background: #fdf3dc; border-left: 3px solid #9a6200; padding: 8px 10px; font-size: 11px; margin: 0 0 14px; }
  .pie { color: #5c6b7a; font-size: 10.5px; margin-top: 16px; }
</style>
</head>
<body>
  <h1>Lista de compras — ${esc(nombre)}</h1>
  <p class="sub">${total} alimentos con veredicto «sí», con la porción de referencia · Generada el ${esc(data.actualizado)} · psr109.github.io/puedo-comer</p>
  <div class="aviso"><strong>Contenido educativo, no consejo médico.</strong> Los veredictos «con moderación» y «evitar» no van en la lista: revísalos en el buscador del sitio. Tu pauta personal la define tu nutricionista o médico tratante.</div>
  ${secciones}
  <p class="pie">Fuentes: MINSAL (Guías alimentarias para la población chilena, guías clínicas), INTA (composición de alimentos chilenos), OMS (sodio, azúcares libres, alcohol), ACG/CAG (guía de dispepsia). Última revisión: ${esc(data.actualizado)}.</p>
</body>
</html>`;
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: chromiumPath() });
const page = await browser.newPage();
for (const pat of PATOLOGIAS) {
  const out = join(OUT, `lista-compras-${pat}.pdf`);
  await page.setContent(htmlLista(pat), { waitUntil: "load" });
  await page.pdf({
    path: out,
    format: "A4",
    printBackground: true,
    margin: { top: "14mm", bottom: "16mm", left: "14mm", right: "14mm" },
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;text-align:center;font-size:8px;color:#5b6b7b;font-family:Arial;">
      ¿Puedo comer esto? — lista de compras educativa, no consejo médico · página <span class="pageNumber"></span>/<span class="totalPages"></span></div>`,
  });
  const kb = (statSync(out).size / 1024).toFixed(0);
  console.log(`pdf: listas/lista-compras-${pat}.pdf (${kb} KB)`);
}
await browser.close();
console.log(`listo: ${PATOLOGIAS.length} PDFs regenerados desde data/alimentos.json`);
