/**
 * Renders the application icons' PNG files from their two SVG sources in public/icons. It runs in the
 * Chromium that Playwright already installs for the browser tests, so it adds no dependency.
 *
 *   npm run icons
 *
 * favicon.svg: the small-size mark, with the strings spread so they stay apart at 16 px.
 * app-icon.svg: the canonical stroke and string spacing, for the larger application icons.
 * Both are fixed Laurel, and neither follows the theme.
 */
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const icons = fileURLToPath(new URL("../public/icons/", import.meta.url));
const read = (name) => readFileSync(icons + name, "utf8");

// A name, the source, the pixel size, and whether the tile is a full-bleed square (iOS rounds its own corners).
const targets = [
  ["favicon-32.png", read("favicon.svg"), 32, false],
  ["apple-touch-icon.png", read("app-icon.svg"), 180, true],
  ["icon-192.png", read("app-icon.svg"), 192, false],
  ["icon-512.png", read("app-icon.svg"), 512, false],
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, source, size, square] of targets) {
  const svg = (square ? source.replace(/rx="\d+"/, 'rx="0"') : source).replace("<svg ", `<svg width="${size}" height="${size}" `);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
  writeFileSync(icons + name, await page.screenshot({ clip: { x: 0, y: 0, width: size, height: size }, omitBackground: true }));
  console.log(`${name} ${size}x${size}`);
}
await browser.close();
