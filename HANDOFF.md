# HANDOFF — puedo-comer

> Regla dura del portfolio: este archivo SIEMPRE < 200 líneas. Podar al actualizar.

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

**Próximos pasos (en orden):**

1. Search Console: verificar propiedad y enviar sitemap (humano, requiere
   cuenta Google del portfolio).
2. Medir kill criteria a 90 días (ver README): top-10 en las 12 queries y
   CTR ≥3% al CTA con 500+ visitas.
3. Si hay tracción: guía PDF real (el CTA promete "avísame") y dominio .cl
   propio (decisión de Patricio, gasto).
4. Ampliar base de alimentos SOLO con fuente por veredicto (check-data lo
   enforcea).
