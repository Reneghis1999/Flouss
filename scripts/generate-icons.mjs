// Génère toutes les images de l'application à partir du logo vectoriel.
// Utilisation : npm run icons
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const RED = "#E63946";
const WHITE = "#FFFFFF";
const CHARCOAL = "#20242C";
const GREEN = "#0B8A5A";

// Le « F » de FLOUSS. Sa barre centrale est une pièce : chaque franc compte.
// Même tracé que `components/brand/logo.tsx`, dans un repère de 64 × 64.
const mark = (letter, coin) => `
  <path fill="${letter}" d="M22 12h22a5 5 0 0 1 0 10H28v25a5 5 0 0 1-10 0V16a4 4 0 0 1 4-4Z"/>
  <circle fill="${coin}" cx="39" cy="34.5" r="6.5"/>`;

/** `scale` : part de l'image occupée par le repère du logo. */
function icon(size, { background = RED, radius = 0, scale = 1, letter = WHITE, coin = CHARCOAL }) {
  const offset = (64 * (1 - scale)) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="${radius}" fill="${background}"/>
    <g transform="translate(${offset} ${offset}) scale(${scale})">${mark(letter, coin)}</g>
  </svg>`);
}

function shortcut(glyph, background = RED) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="12" fill="${background}"/>
    <g transform="translate(6 6) scale(.5)" fill="none" stroke="${WHITE}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>
  </svg>`);
}

const png = (svg, file) => sharp(svg).png({ compressionLevel: 9 }).toFile(path.join(root, file));

await Promise.all(["public/icons", "public/splash"].map((dir) => mkdir(path.join(root, dir), { recursive: true })));

await Promise.all([
  png(icon(192, { radius: 14 }), "public/icons/icon-192.png"),
  png(icon(512, { radius: 14 }), "public/icons/icon-512.png"),
  // Zone de sécurité « maskable » : le logo tient dans les 80 % centraux.
  png(icon(192, { scale: 0.78 }), "public/icons/maskable-192.png"),
  png(icon(512, { scale: 0.78 }), "public/icons/maskable-512.png"),
  // iOS applique lui-même ses coins arrondis.
  png(icon(180, { scale: 0.9 }), "public/icons/apple-touch-icon.png"),
  png(icon(48, { radius: 14 }), "public/icons/favicon-48.png"),
  png(shortcut('<path d="M12 5v14M5 12h14"/>'), "public/icons/shortcut-add.png"),
  png(shortcut('<path d="M12 5v14M5 12h14"/>', GREEN), "public/icons/shortcut-income.png"),
  png(shortcut('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'), "public/icons/shortcut-history.png"),
  writeFile(path.join(root, "public/favicon.svg"), icon(64, { radius: 14 }).toString().replace(/\n\s*/g, "")),
]);

const source = await readFile(path.join(root, "src/pwa/splash-screens.ts"), "utf8");
const screens = [...source.matchAll(/width: (\d+), height: (\d+), ratio: (\d)/g)].map((m) => m.slice(1).map(Number));
for (const [width, height, ratio] of screens) {
  const [w, h] = [width * ratio, height * ratio];
  const size = Math.round(132 * ratio);
  const logo = await sharp(icon(size, {})).png().toBuffer();
  await sharp({ create: { width: w, height: h, channels: 3, background: RED } })
    .composite([{ input: logo, gravity: "centre" }])
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(root, `public/splash/${w}x${h}.png`));
}
console.log(`Icônes et ${screens.length} écrans de lancement générés.`);
