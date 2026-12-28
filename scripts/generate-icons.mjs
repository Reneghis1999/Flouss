// Génère toutes les images de l'application à partir du logo vectoriel.
// Utilisation : npm run icons
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const RED = "#E63946";
const WHITE = "#FFFFFF";
const CHARCOAL = "#20242C";

// Mêmes tracés que le logo affiché dans l'application.
const { wordmark, monogram } = JSON.parse(await readFile(path.join(root, "src/components/brand/logo-paths.json"), "utf8"));

const draw = ({ block, brush }, letter = WHITE) => `<g stroke-linejoin="round">
    <path fill="${letter}" stroke="${letter}" stroke-width="3" d="${block}"/>
    <path fill="${RED}" stroke="${RED}" stroke-width="1.5" d="${brush}"/>
  </g>`;

/** Le monogramme « FS » centré. `scale` : part de l'image qu'il occupe en largeur. */
function icon(size, { radius = 0, scale = 0.74 } = {}) {
  const [x, y, w, h] = monogram.viewBox.split(" ").map(Number);
  const k = (64 * scale) / w;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="${radius}" fill="${CHARCOAL}"/>
    <g transform="translate(${(32 - (x + w / 2) * k).toFixed(2)} ${(32 - (y + h / 2) * k).toFixed(2)}) scale(${k.toFixed(4)})">${draw(monogram)}</g>
  </svg>`);
}

const wordmarkFile = (letter) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${wordmark.viewBox}" role="img" aria-label="FLOUSS">${draw(wordmark, letter)}</svg>\n`;

const wordmarkImage = (width) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" viewBox="${wordmark.viewBox}">${draw(wordmark)}</svg>`)).png().toBuffer();

function shortcut(glyph) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="12" fill="${RED}"/>
    <g transform="translate(6 6) scale(.5)" fill="none" stroke="${WHITE}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>
  </svg>`);
}

const png = (svg, file) => sharp(svg).png({ compressionLevel: 9 }).toFile(path.join(root, file));

await Promise.all(["public/icons", "public/splash", "docs"].map((dir) => mkdir(path.join(root, dir), { recursive: true })));

await Promise.all([
  png(icon(192, { radius: 14 }), "public/icons/icon-192.png"),
  png(icon(512, { radius: 14 }), "public/icons/icon-512.png"),
  // Zone de sécurité « maskable » : le logo tient dans les 80 % centraux.
  png(icon(192, { scale: 0.58 }), "public/icons/maskable-192.png"),
  png(icon(512, { scale: 0.58 }), "public/icons/maskable-512.png"),
  // iOS applique lui-même ses coins arrondis.
  png(icon(180, { scale: 0.68 }), "public/icons/apple-touch-icon.png"),
  png(icon(48, { radius: 14, scale: 0.82 }), "public/icons/favicon-48.png"),
  png(shortcut('<path d="M12 5v14M5 12h14"/>'), "public/icons/shortcut-add.png"),
  png(shortcut('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'), "public/icons/shortcut-history.png"),
  // Logo du README, selon le thème de GitHub.
  writeFile(path.join(root, "docs/logo-clair.svg"), wordmarkFile(CHARCOAL)),
  writeFile(path.join(root, "docs/logo-sombre.svg"), wordmarkFile(WHITE)),
  writeFile(path.join(root, "public/favicon.svg"), icon(64, { radius: 14, scale: 0.82 }).toString().replace(/\n\s*/g, "")),
]);

const source = await readFile(path.join(root, "src/pwa/splash-screens.ts"), "utf8");
const screens = [...source.matchAll(/width: (\d+), height: (\d+), ratio: (\d)/g)].map((m) => m.slice(1).map(Number));
for (const [width, height, ratio] of screens) {
  const [w, h] = [width * ratio, height * ratio];
  const logo = await wordmarkImage(Math.round(Math.min(width * 0.62, 340) * ratio));
  await sharp({ create: { width: w, height: h, channels: 3, background: CHARCOAL } })
    .composite([{ input: logo, gravity: "centre" }])
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(root, `public/splash/${w}x${h}.png`));
}
console.log(`Icônes et ${screens.length} écrans de lancement générés.`);
