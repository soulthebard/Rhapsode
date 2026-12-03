/**
 * Rebuilds the README's pictures from the application itself:
 *
 *   npm run readme-media
 *
 * It builds this checkout, serves the build on a local port, restores the fictional demonstration workspace in
 * scripts/readme-media/demo-workspace.json the way a manager would, drives the application to each state, and writes
 *
 *   docs/readme/   the banner, the dashboard, announcement, casting, Pick 3, wheel and theme pictures
 *   public/social/ the two 1280 x 640 social cards (the app's own pages link them)
 *
 * It runs in the Chromium that Playwright already installs for the browser tests and adds no dependency. The only
 * change it makes to the page is a seeded stand-in for crypto.getRandomValues in the capture browser, so that the
 * wheel draws the same songs every time. The application's own randomness is untouched. Nothing is read from or written
 * to a real browser profile, and nothing leaves this machine.
 *
 * Banner and cards are drawn from the canonical lyre path in src/ui/icons.tsx, and the bundled Marcellus and IBM Plex Sans
 * files. Every picture's content is fictional: the singers are in the demonstration workspace.
 */
import { chromium } from "playwright";
import { build, preview } from "vite";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const docs = join(root, "docs", "readme");
const social = join(root, "public", "social");
const workspace = join(root, "scripts", "readme-media", "demo-workspace.json");
const PORT = Number(process.env.RHAPSODE_MEDIA_PORT ?? 4320);
const SEED = 7;
const IMAGE_LIMIT = 400 * 1024;
const TOTAL_LIMIT = 3 * 1024 * 1024;

mkdirSync(docs, { recursive: true });
mkdirSync(social, { recursive: true });

/* ------------------------------------------------------------------ identity */

const read = (path) => readFileSync(join(root, path));
const lyrePath = /LYRE_PATH = "([^"]+)"/.exec(read("src/ui/icons.tsx").toString())?.[1];
if (!lyrePath) throw new Error("The lyre path was not found in src/ui/icons.tsx.");
const font = (family, file, weight) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${read(`node_modules/@fontsource/${file}`).toString("base64")}) format('woff2')}`;
const FONTS =
  font("Marcellus", "marcellus/files/marcellus-latin-400-normal.woff2", 400) +
  font("Plex", "ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2", 400);
// Laurel, from docs/handoff-02.md: the canvas, the accent and the foreground in each appearance.
const LAUREL = {
  dark: { canvas: "#202220", accent: "#D5BF96", fg: "#EEECE5", line: "rgba(238,236,229,.16)" },
  light: { canvas: "#F4F1E9", accent: "#80643B", fg: "#302D27", line: "rgba(48,45,39,.16)" },
};
const lyre = (size, color) =>
  `<svg width="${size}" height="${size}" viewBox="16 16 88 88" aria-hidden="true"><path d="${lyrePath}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const png = (buffer) => `data:image/png;base64,${buffer.toString("base64")}`;

/* ------------------------------------------------------------------ the application */

const out = mkdtempSync(join(tmpdir(), "rhapsode-media-"));
await build({ root, logLevel: "warn", build: { outDir: join(out, "dist"), emptyOutDir: true } });
const server = await preview({ root, logLevel: "warn", build: { outDir: join(out, "dist") }, preview: { port: PORT, strictPort: true, host: "localhost" } });
const SITE = `http://localhost:${PORT}/`;

/** A small seeded generator for the capture browser only. It replaces crypto.getRandomValues for 32-bit arrays. */
const seeded = `(() => {
  let state = ${SEED} >>> 0;
  const next = () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  const original = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = (array) => {
    if (!(array instanceof Uint32Array)) return original(array);
    for (let i = 0; i < array.length; i += 1) array[i] = next();
    return array;
  };
})();`;

const written = [];
const save = (path, buffer) => { writeFileSync(path, buffer); written.push(path); };

const browser = await chromium.launch();
try {
  /* ---------------------------------------------------------------- helpers */

  async function open(scheme, { width = 1280, height = 800, scale = 1.5 } = {}) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, deviceScaleFactor: scale });
    await context.addInitScript(seeded);
    const page = await context.newPage();
    await page.goto(SITE);
    await page.getByRole("region", { name: "Now playing" }).waitFor();
    return { context, page };
  }

  const dashboard = (page) => page.getByRole("button", { name: "Rhapsode, dashboard" }).click();

  async function restoreDemo(page) {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByLabel("Restore JSON backup").setInputFiles(workspace);
    await page.getByRole("dialog", { name: "Restore this backup?" }).getByRole("button", { name: "Replace saved data" }).click();
    await page.getByText("Backup restored.").waitFor();
    await dashboard(page);
    await page.getByRole("region", { name: "Now playing" }).waitFor();
  }

  /** A Settings radio, chosen by its group and the first words of its label. */
  async function setting(page, group, label) {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.locator(`label:has(input[name="${group}"])`).filter({ hasText: label }).click();
    await page.waitForTimeout(500);
    await dashboard(page);
    await page.getByRole("region", { name: "Now playing" }).waitFor();
  }

  const songPanel = (page) => page.getByRole("region", { name: "Song" });

  async function chooseSong(page, search, title) {
    await songPanel(page).getByRole("combobox", { name: "Search songs" }).fill(search);
    await songPanel(page).getByRole("button", { name: new RegExp(`^Choose “${title}`) }).click();
    await songPanel(page).getByText(title, { exact: true }).waitFor();
  }

  /** No toast, no focus ring, no hover: what a public picture should not carry. A toast still showing is an error. */
  async function calm(page) {
    // A queue or song action confirms with a toast a moment after it. Give it the chance to appear, then dismiss it.
    await page.locator(".toast").first().waitFor({ state: "attached", timeout: 1500 }).catch(() => {});
    for (let i = 0; i < 6; i += 1) {
      const dismiss = page.locator(".toast__dismiss").first();
      if (!(await dismiss.isVisible().catch(() => false))) break;
      await dismiss.click().catch(() => {});
      await page.waitForTimeout(400);
    }
    await page.locator(".toast").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    await page.mouse.move(700, 2);
    await page.waitForTimeout(1000);
    if (await page.locator(".toast").count()) throw new Error("A toast is still showing, so the picture would carry it.");
  }

  /** The dialog's own box with a margin, so the picture has no empty page around it. */
  async function dialogClip(dialog, margin = 1) {
    const box = await dialog.boundingBox();
    return { x: Math.max(0, box.x - margin), y: Math.max(0, box.y - margin), width: box.width + 2 * margin, height: box.height + 2 * margin };
  }

  const shot = async (page, name, options = {}) => { const buffer = await page.screenshot(options); save(join(docs, `${name}.png`), buffer); return buffer; };

  /* ---------------------------------------------------------------- dashboard, dark */

  let { context, page } = await open("dark");
  await restoreDemo(page);
  await chooseSong(page, "thunder bringer", "Thunder Bringer");
  await calm(page);
  const heroDark = await shot(page, "dashboard-dark");
  console.log("dashboard dark");

  await page.getByRole("button", { name: "Expand preview" }).click();
  let dialog = page.getByRole("dialog", { name: "Announcement preview" });
  await dialog.waitFor();
  await calm(page);
  await shot(page, "announcement", { clip: await dialogClip(dialog) });
  await dialog.getByRole("button", { name: "Close" }).click();
  console.log("announcement");

  // Pick 3: three songs are drawn from the seeded generator, and the second is the one selected.
  await songPanel(page).getByRole("button", { name: /Song wheel/ }).click();
  const wheel = page.getByRole("dialog", { name: "Song wheel" });
  await wheel.waitFor();
  await wheel.getByRole("button", { name: /^Pick 3(?!:)/ }).click();
  await wheel.getByRole("button", { name: /^Pick 3(?!:)/ }).filter({ hasText: /^Pick 3$/ }).waitFor({ timeout: 20000 });
  await wheel.getByRole("region", { name: "Latest: Pick 3" }).getByRole("radio").nth(1).check();
  await calm(page);
  await shot(page, "pick-3");
  await wheel.getByRole("button", { name: "Close wheel" }).click();
  console.log("pick 3");

  // Partial casting: the current singer as Odysseus, Polites left unassigned.
  await songPanel(page).getByRole("button", { name: "Change song" }).click();
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await calm(page);
  await songPanel(page).getByRole("button", { name: "Group" }).click();
  dialog = page.getByRole("dialog", { name: /^Cast / });
  await dialog.waitFor();
  for (const [role, who] of [["Odysseus", "marrow.lark"], ["Eurylochus", "tidewright"], ["Soldiers", "quill_ember"], ["Soldiers", "novaharp"]]) {
    const field = page.getByRole("combobox", { name: `Add singer to ${role}`, exact: true });
    await field.fill(who);
    await field.press("Enter");
    await page.waitForTimeout(250);
  }
  await dialog.getByRole("heading").first().click();
  await calm(page);
  await shot(page, "group-cast", { clip: await dialogClip(dialog) });
  console.log("group cast");
  await context.close();

  /* ---------------------------------------------------------------- dashboard, light */

  ({ context, page } = await open("light"));
  await restoreDemo(page);
  await chooseSong(page, "thunder bringer", "Thunder Bringer");
  await calm(page);
  await shot(page, "dashboard-light");
  console.log("dashboard light");
  await context.close();

  /* ---------------------------------------------------------------- the public wheel */

  const discs = {};
  for (const scheme of ["dark", "light"]) {
    // The disc has to be about 443 px wide for its titles to show, which this window gives it.
    const session = await open(scheme);
    await session.page.goto(`${SITE}wheel/`);
    const disc = session.page.getByRole("img", { name: /^Song wheel with / });
    await disc.waitFor();
    await session.page.waitForTimeout(600);
    if (scheme === "dark") {
      // The whole disc at three times the density, for the wheel's social card.
      const big = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "dark", deviceScaleFactor: 3 });
      const bigPage = await big.newPage();
      await bigPage.goto(`${SITE}wheel/`);
      const bigDisc = bigPage.getByRole("img", { name: /^Song wheel with / });
      await bigDisc.waitFor(); await bigPage.waitForTimeout(600);
      discs.dark = await bigDisc.screenshot();
      await big.close();
    }
    await session.page.getByRole("button", { name: "Spin", exact: true }).click();
    await session.page.getByRole("button", { name: "Spin", exact: true }).waitFor({ timeout: 20000 });
    const results = session.page.getByRole("button", { name: /^Results/ });
    if ((await results.getAttribute("aria-expanded")) !== "true") await results.click();
    await calm(session.page);
    await shot(session.page, `wheel-${scheme}`, { clip: { x: 0, y: 0, width: 1280, height: 700 } });
    console.log("wheel", scheme);
    await session.context.close();
  }

  /* ---------------------------------------------------------------- one view in three treatments */

  ({ context, page } = await open("dark"));
  await restoreDemo(page);
  await chooseSong(page, "storm", "Storm");
  await calm(page);
  const subtle = await page.screenshot();
  await setting(page, "intensity", /^Immersive/);
  await calm(page);
  const immersive = await page.screenshot();
  await setting(page, "intensity", /^Subtle/);
  await setting(page, "theme", /^Neutral/);
  await page.emulateMedia({ colorScheme: "light" });
  await calm(page);
  const neutral = await page.screenshot();
  await context.close();

  // Three unaltered captures side by side, each cropped to the same region. This is the one composed picture.
  const CROP = { width: 640, height: 900 };
  const strip = await browser.newContext({ viewport: { width: CROP.width * 3 + 4, height: CROP.height }, deviceScaleFactor: 1 });
  const stripPage = await strip.newPage();
  const pane = (buffer) => `<div style="width:${CROP.width}px;height:${CROP.height}px;background:url(${png(buffer)}) 0 0 no-repeat;background-size:1920px 1200px"></div>`;
  await stripPage.setContent(`<style>body{margin:0;display:flex;gap:2px;background:#808080}</style>${[subtle, immersive, neutral].map(pane).join("")}`);
  await stripPage.waitForTimeout(500);
  save(join(docs, "themes.png"), await stripPage.screenshot());
  await strip.close();
  console.log("themes");

  /* ---------------------------------------------------------------- banner and cards */

  const draw = async (width, height, scale, html, background, path) => {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale });
    const p = await ctx.newPage();
    await p.setContent(`<style>${FONTS}*{box-sizing:border-box;margin:0}body{width:${width}px;height:${height}px;background:${background}}</style>${html}`);
    await p.evaluate(() => document.fonts.ready);
    save(path, await p.screenshot({ clip: { x: 0, y: 0, width, height } }));
    await ctx.close();
  };

  for (const scheme of ["dark", "light"]) {
    const t = LAUREL[scheme];
    await draw(1280, 200, 2,
      `<div style="height:200px;display:flex;align-items:center;justify-content:center;gap:22px">${lyre(84, t.accent)}<span style="font:400 72px/1 Marcellus;color:${t.fg}">Rhapsode</span></div>`,
      t.canvas, join(docs, `banner-${scheme}.png`));
  }
  console.log("banners");

  const t = LAUREL.dark;
  const wordmark = `<div style="display:flex;align-items:center;gap:22px">${lyre(96, t.accent)}<span style="font:400 92px/1 Marcellus;color:${t.fg}">Rhapsode</span></div>`;
  await draw(1280, 640, 1,
    `<div style="width:1280px;height:640px;position:relative;overflow:hidden">
       <div style="position:absolute;left:80px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;justify-content:center;gap:34px">${wordmark}
         <div style="font:400 34px/1.3 Plex;color:${t.fg}">A local-first singing queue manager for Discord voice channels.</div></div>
       <img src="${png(heroDark)}" style="position:absolute;left:690px;top:120px;width:820px;border-radius:12px;border:1px solid ${t.line}"/></div>`,
    t.canvas, join(social, "rhapsode-manager.png"));
  await draw(1280, 640, 1,
    `<div style="width:1280px;height:640px;position:relative;overflow:hidden">
       <div style="position:absolute;left:80px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;gap:34px">${wordmark}
         <div style="font:400 34px/1.3 Plex;color:${t.fg}">A song wheel for singing sessions.</div></div>
       <img src="${png(discs.dark)}" style="position:absolute;left:720px;top:60px;width:520px;height:520px;border-radius:50%"/></div>`,
    t.canvas, join(social, "rhapsode-wheel.png"));
  console.log("social cards");
} finally {
  await browser.close();
  await server.close();
  rmSync(out, { recursive: true, force: true });
}

/* ------------------------------------------------------------------ budget */

let total = 0;
const readmeFiles = written.filter((path) => path.startsWith(docs));
for (const path of written) {
  const bytes = statSync(path).size;
  if (path.startsWith(docs)) total += bytes;
  console.log(`${path.slice(root.length)}  ${(bytes / 1024).toFixed(0)} KB`);
  if (bytes > IMAGE_LIMIT) console.warn(`  over the ${IMAGE_LIMIT / 1024} KB per-image limit`);
}
console.log(`README pictures: ${readmeFiles.length} files, ${(total / 1024 / 1024).toFixed(2)} MB`);
if (total > TOTAL_LIMIT) { console.error("Over the 3 MB budget."); process.exitCode = 1; }
