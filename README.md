# ¿Puedo comer esto?

Mini-sitio pSEO + PWA: veredicto educativo de alimentos y platos chilenos
(marraqueta, porotos, mote con huesillo, completo…) según condición de salud
— diabetes, hipertensión, enfermedad renal crónica, celiaquía y dislipidemia —
con porción concreta y la razón de una línea con su fuente (MINSAL/INTA/OMS).

**Producción:** https://psr109.github.io/puedo-comer/

## Contexto (validación VoC 2026-08-03)

Nadie responde «¿puedo comer X con MI enfermedad?» en términos chilenos
(Fitia y similares dan calorías, no veredicto por patología). Datos duros:

- 51,5% de celíacos chilenos tuvo una reacción comiendo fuera (Frontiers in
  Nutrition 2024, n=377).
- ~68% de pacientes en consulta nutricional chilena son no-adherentes a la
  pauta.
- Pan chileno: hasta ~830 mg de sodio/100 g; ~95 kg/año per cápita.
- Diabetes: 12,2% de adultos (~1,86 M); hipertensión: 27,6% (ENS, MINSAL).

## Kill criteria (archivar si)

- **90 días sin top-10** en las keywords objetivo (las 12 queries pSEO), **o**
- **<3% de CTR a la guía PDF** (CTA de captura de correo) con 500+ visitas.

Medición: beacons propios a `/api/eventos` (`type:"pageview"` y `type:"click"`
con `ctx:"cta-guia-pdf"`, campo `origen:"puedo-comer"`) + Search Console.

## Stack

HTML estático a mano (sin framework, sin build), CSS simple, JS vanilla.
Mismo patrón que el repo hermano `guias-chile`.

- `index.html` — buscador que filtra `data/alimentos.json` (30 alimentos ×
  5 patologías: veredicto + porción + nota + fuente por celda).
- 12 páginas pSEO (`*.html` en raíz) — title/meta por query, JSON-LD
  Article + FAQPage, canonical, fuentes citadas, fecha de revisión.
- PWA: `manifest.webmanifest`, íconos 192/512 (`scripts/make-icons.mjs`,
  Node puro), `sw.js` cache-first con precache del sitio completo +
  `offline.html`.
- CTA leads: `leads.js` → POST `viajesypanoramas.cl/api/eventos`
  (`type:"newsletter"` → `public.leads`), patrón del widget de guias-chile
  con `Content-Type: text/plain` (CORS-safelisted; nuestro origen no está en
  la allowlist del Worker y este parsea el body sin mirar Content-Type).
- `analytics.js` — beacons pageview/click al mismo endpoint (mide los kill
  criteria). Sin cookies.

## Checks (CI y pre-push)

```bash
node scripts/check-html.mjs     # estructura, balance de tags, canonical, fechas JSON-LD
node scripts/check-links.mjs    # enlaces internos vivos
node scripts/check-sitemap.mjs  # XML válido, sin DTD, URLs existentes
node scripts/check-data.mjs     # 30×5 veredictos con porción, nota y fuente
node scripts/check-pwa.mjs      # manifest, íconos, PRE_CACHE sin rutas muertas
```

CI: `.github/workflows/ci.yml` (GitHub Actions, Node 24) corre los 5 gates en
push/PR a `main`. Deploy: GitHub Pages desde `main` (raíz).

## Reglas editoriales (duras)

- Todo contenido es **educativo, no consejo médico**: disclaimer visible en
  todas las páginas + «consulta a tu nutricionista o médico tratante».
- Ninguna afirmación clínica sin su lógica de nutriente (CHO, sodio, potasio,
  gluten, grasa) y su fuente (MINSAL/INTA/OMS/Ley/Convivir) — lo enforcea
  `check-data.mjs`.
- Español Chile. Precios en CLP si algún día aparecen.

## Convenciones de repo

- Commits en español. Nunca `git add -A` (paths explícitos). Nunca push --force.
- Un cambio por ciclo si lo toca el runner.
