#!/usr/bin/env node
// Valida data/alimentos.json — la base del buscador. Reglas duras:
//   - ≥25 alimentos, ids únicos, nombre y categoría no vacíos.
//   - Cada alimento tiene exactamente las 5 patologías definidas arriba.
//   - Veredicto ∈ {si, moderacion, evitar}; porción, nota y fuente no vacías.
//   - La fuente debe mencionar una referencia conocida (MINSAL, INTA, OMS,
//     Ley o Convivir) — es la regla anti "afirmaciones clínicas inventadas".
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const FILE = join(ROOT, "data", "alimentos.json");

const VEREDICTOS = new Set(["si", "moderacion", "evitar"]);
const PATOLOGIAS = ["diabetes", "hipertension", "renal", "celiaquia", "dislipidemia"];
const FUENTE_RE = /(MINSAL|INTA|OMS|Ley|Convivir|DASH|Frontiers)/i;

let data;
try {
  data = JSON.parse(readFileSync(FILE, "utf8"));
} catch (e) {
  console.error(`check-data: data/alimentos.json no es JSON válido: ${e.message}`);
  process.exit(1);
}

const errors = [];

for (const p of PATOLOGIAS) {
  if (!data.patologias || !data.patologias[p]) errors.push(`falta la patología "${p}" en data.patologias`);
  if (!data.veredictos || !data.veredictos[p]) {
    // veredictos se chequean abajo por entrada; acá solo las 5 patologías
  }
}
for (const v of ["si", "moderacion", "evitar"]) {
  if (!data.veredictos || !data.veredictos[v]) errors.push(`falta el veredicto "${v}" en data.veredictos`);
}

const alimentos = data.alimentos || [];
if (alimentos.length < 25) {
  errors.push(`solo ${alimentos.length} alimentos: la base debe tener al menos 25`);
}

const ids = new Set();
for (const a of alimentos) {
  const donde = `alimento "${a && a.id ? a.id : "(sin id)"}"`;
  if (!a.id || typeof a.id !== "string") errors.push(`${donde}: id vacío o inválido`);
  if (ids.has(a.id)) errors.push(`${donde}: id duplicado`);
  ids.add(a.id);
  if (!a.nombre) errors.push(`${donde}: falta nombre`);
  if (!a.categoria) errors.push(`${donde}: falta categoría`);
  const pats = a.patologias ? Object.keys(a.patologias).sort() : [];
  if (pats.join(",") !== [...PATOLOGIAS].sort().join(",")) {
    errors.push(`${donde}: debe tener exactamente las 5 patologías (${PATOLOGIAS.join(", ")}); tiene: ${pats.join(", ") || "ninguna"}`);
    continue;
  }
  for (const p of PATOLOGIAS) {
    const info = a.patologias[p];
    const dondeP = `${donde} → ${p}`;
    if (!VEREDICTOS.has(info.v)) errors.push(`${dondeP}: veredicto "${info.v}" inválido (si|moderacion|evitar)`);
    if (!info.porcion || !String(info.porcion).trim()) errors.push(`${dondeP}: porción vacía`);
    if (!info.nota || String(info.nota).trim().length < 20) errors.push(`${dondeP}: nota vacía o demasiado corta (mínimo 20 caracteres)`);
    if (!info.fuente || !FUENTE_RE.test(info.fuente)) {
      errors.push(`${dondeP}: fuente vacía o sin referencia conocida (MINSAL/INTA/OMS/Ley/Convivir): "${info.fuente}"`);
    }
  }
}

if (errors.length) {
  console.error(`check-data: ${errors.length} problema(s) en data/alimentos.json:\n`);
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}
console.log(`check-data: OK (${alimentos.length} alimentos × ${PATOLOGIAS.length} patologías, con porción, nota y fuente)`);
