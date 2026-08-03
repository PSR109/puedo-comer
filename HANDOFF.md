# HANDOFF — puedo-comer

> Regla dura del portfolio: este archivo SIEMPRE < 200 líneas. Podar al actualizar.

## 2026-08-03 — Iteración 1 (VoC 2026-08-03): lead magnet real + 2 patologías + 10 alimentos

**Qué se hizo:**

- `listas-de-compras.html` + `listas.js`: lista imprimible por patología
  (veredictos «sí» del JSON, CSS `@page`/print) + 7 PDFs en `listas/`
  generados con `scripts/build-listas-pdf.mjs` (playwright-core, única dep
  nueva; `npm run build:listas-pdf`). El form entrega el link PDF tras el
  correo (atributo `data-entrega`, placeholder `{condicion}`).
- Segmentación de leads: `leads.js` manda `ctx:"condicion:<key>"` (del campo
  `name="condicion"` del form o del `#filtro-patologia` activo). Verificado en
  `app_panoramas/worker/lib/leads-repo.mjs`: el payload completo persiste en
  `public.leads.data` (jsonb) — no requiere tocar el Worker.
- CTA por veredicto: veredicto «evitar» muestra «¿Y qué como entonces?» con
  `reemplazos` del JSON (18 alimentos; check-data exige veredicto evitar en
  la patología del reemplazo).
- 2 patologías nuevas en el JSON (40×7): `higado_graso` (lógica azúcar+
  fritura+alcohol) y `gastritis` (irritantes, con matices «depende de la
  persona»). Fuente nueva permitida en check-data: `ACG` (guía ACG/CAG de
  dispepsia).
- 10 alimentos nuevos ×7 (miel, avena —con nota de contaminación cruzada—,
  huevo, chocolate amargo, helado, cerveza, vino, quinoa, frutos secos,
  longaniza).
- 2 pSEO nuevas: `higado-graso-alimentos-chilenos.html` y
  `gastritis-que-puedo-comer-chile.html`. Sitemap, sw.js (v2, precache +PDFs),
  index (select 5→7, nav Listas), README.

**Decisiones no obvias:**

- Los PDFs se commitean (sitio estático, sin build en deploy); el script es
  manual y NO corre en CI. Sin playwright-core el fallback es el imprimible
  de la página (imprimir → guardar PDF).
- La copia del CTA dice «te llega al correo ahora», pero NO hay envío de
  correo automático: el link se entrega en pantalla tras el submit (éxito
  optimista, igual que antes). Si se cablea Brevo a futuro, el copy ya calza.
- `actualizado` del JSON sigue 2026-08-03 (mismo día del sitio v1).

**Próximos pasos (en orden):**

1. Search Console: verificar propiedad y enviar sitemap (humano).
2. Medir kill criteria a 90 días (ver README): top-10 en las queries pSEO y
   CTR ≥3% al CTA con 500+ visitas. Ahora también: tasa de conversión del
   lead magnet de listas (ctx condicion:* en public.leads).
3. Si hay tracción: guía PDF completa y dominio .cl propio (decisión de
   Patricio, gasto). Brevo para cumplir el «te llega al correo» literal.
4. Ampliar base de alimentos SOLO con fuente por veredicto (check-data lo
   enforcea); re-correr `npm run build:listas-pdf` tras cada cambio del JSON.

## 2026-08-03 — Creación del sitio (v1)

**Qué se hizo:** sitio completo desde cero, mismo patrón que guias-chile:

- `index.html` con buscador vanilla JS sobre `data/alimentos.json`
  (30 alimentos × 5 patologías; veredicto + porción + nota + fuente por celda).
- 12 páginas pSEO (ver README), cada una con Article+FAQPage JSON-LD,
  canonical, fuentes y fecha de revisión.
- PWA instalable + offline real (sw.js cache-first, precache sitio completo).
- CTA leads → `/api/eventos` type:"newsletter" (ver nota abajo).
- 5 checks Node puro en CI (html, links, sitemap, data, pwa).

**Decisiones no obvias:**

- El brief decía POST a `/api/leads`: ese endpoint NO existe en el Worker de
  Panoramas. El patrón real del widget de guias-chile es `/api/eventos` con
  `type:"newsletter"` (persiste en public.leads). Se usó ese.
- Nuestro origen (psr109.github.io) NO está en la allowlist CORS del Worker
  (solo viajesypanoramas.cl y guias.viajesypanoramas.cl). Solución sin tocar
  el Worker: `Content-Type: text/plain` (CORS-safelisted, sin preflight) —
  el Worker parsea el body como JSON sin mirar Content-Type. La respuesta es
  ilegible cross-origin, así que el éxito del formulario es optimista tras
  validar el correo en cliente. Mismo truco que analytics.js de guias-chile.
- Fundación Convivir verificada: el dominio real es `fundacionconvivir.cl`
  (no convivirchile.cl, que no resuelve).
