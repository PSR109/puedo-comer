// Resuelve la ruta del Chromium de Playwright en la caché por-OS.
// Portado desde guias-chile/trip-kits/lib/chromium.mjs (mismo portfolio):
// prueba las combinaciones conocidas de carpeta/binario, arm64 primero.
import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

const CACHE_BASE_PARTS = {
  win32: ["AppData", "Local", "ms-playwright"],
  darwin: ["Library", "Caches", "ms-playwright"],
  linux: [".cache", "ms-playwright"],
};
const BIN_CANDIDATES = {
  win32: [["chrome-win64", "chrome.exe"], ["chrome-win", "chrome.exe"]],
  darwin: [
    ["chrome-mac-arm64", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"],
    ["chrome-mac-arm64", "Chromium.app", "Contents", "MacOS", "Chromium"],
    ["chrome-mac-x64", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"],
    ["chrome-mac-x64", "Chromium.app", "Contents", "MacOS", "Chromium"],
    ["chrome-mac", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"],
    ["chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium"],
  ],
  linux: [["chrome-linux", "chrome"]],
};

export function chromiumPath() {
  const platform = process.platform;
  const baseParts = CACHE_BASE_PARTS[platform] ?? CACHE_BASE_PARTS.linux;
  const candidates = BIN_CANDIDATES[platform] ?? BIN_CANDIDATES.linux;
  const base = join(homedir(), ...baseParts);
  const dirs = readdirSync(base)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]));
  for (const d of dirs) {
    for (const sub of candidates) {
      const exe = join(base, d, ...sub);
      if (existsSync(exe)) return exe;
    }
  }
  throw new Error(
    "Playwright Chromium no encontrado en " + base +
    " — instálalo con: npx playwright install chromium"
  );
}
