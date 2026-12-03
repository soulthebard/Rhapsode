/**
 * Branding (Phase 7, Batch C): the favicon and application icons are served, the wordmark is Marcellus, the interface is
 * IBM Plex Sans, no bundled weight is missing, and none of it changes with the theme.
 */
import type { Page } from "@playwright/test";
import { expect, goToDashboard, goToSettings, openApp, openSeededApp, test } from "./support/app";

/** The font families and weights of every visible element that has text of its own. */
const typeInUse = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready;
  const used = new Set<string>();
  for (const element of document.querySelectorAll("body *")) {
    if (!(element as HTMLElement).checkVisibility()) continue;
    if (![...element.childNodes].some((node) => node.nodeType === 3 && (node.textContent ?? "").trim())) continue;
    const style = getComputedStyle(element);
    used.add(`${style.fontFamily.split(",")[0]?.replaceAll('"', "")} ${style.fontWeight}${style.textTransform === "uppercase" ? " uppercase" : ""}`);
  }
  return [...used].sort();
});
const loadedFaces = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready;
  return [...document.fonts].filter((face) => face.status === "loaded").map((face) => `${face.family} ${face.weight}`).sort();
});
const iconLinks = (page: Page) => page.evaluate(() => [...document.head.querySelectorAll<HTMLLinkElement>("link[rel~=icon], link[rel=apple-touch-icon], link[rel=manifest]")]
  .map((link) => ({ rel: link.rel, href: new URL(link.href).pathname, type: link.type, sizes: link.sizes.toString() })));

/** The dashboard waits for Now playing and the public wheel for its own page title. */
async function open(page: Page, path: string) {
  if (path === "/") return openApp(page);
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Song wheel" })).toBeVisible();
}

/** A PNG's pixel size, read from its header. */
const pngSize = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { signature: String.fromCharCode(...bytes.subarray(1, 4)), width: view.getUint32(16), height: view.getUint32(20) };
};

const APPROVED = ["IBM Plex Sans 400", "IBM Plex Sans 500", "IBM Plex Sans 600", "Marcellus 400"];

test("the dashboard and the public wheel link icons and a manifest that are served as images and JSON", async ({ page }) => {
  for (const path of ["/", "/wheel/"]) {
    await open(page, path);
    const links = await iconLinks(page);
    expect(links.map((link) => link.href).sort(), path).toEqual(["/icons/apple-touch-icon.png", "/icons/favicon-32.png", "/icons/favicon.svg", "/manifest.webmanifest"]);
    for (const link of links) {
      const response = await page.request.get(link.href);
      expect(response.status(), link.href).toBe(200);
      const kind = response.headers()["content-type"] ?? "";
      expect(kind, link.href).toMatch(link.href.endsWith(".svg") ? /image\/svg\+xml/ : link.href.endsWith(".png") ? /image\/png/ : /json|manifest/);
    }
  }
});

test("the icon files are the sizes their names say, and the manifest lists the same icons", async ({ page }) => {
  await open(page, "/");
  const sizes: Record<string, number> = { "favicon-32.png": 32, "apple-touch-icon.png": 180, "icon-192.png": 192, "icon-512.png": 512 };
  for (const [name, size] of Object.entries(sizes)) {
    const body = await (await page.request.get(`/icons/${name}`)).body();
    expect(pngSize(body), name).toEqual({ signature: "PNG", width: size, height: size });
  }
  const manifest = await (await page.request.get("/manifest.webmanifest")).json() as { icons: { src: string; sizes: string }[] };
  for (const icon of manifest.icons) expect(sizes[icon.src.replace("icons/", "")], icon.src).toBe(Number(icon.sizes.split("x")[0]));
});

test("the built stylesheets ask for no weight the bundle lacks, no all-caps labels, and no font from the network", async ({ page }) => {
  await open(page, "/");
  const sheets = await page.evaluate(() => [...document.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet]")].map((link) => new URL(link.href).pathname));
  expect(sheets.length).toBeGreaterThan(0);
  for (const href of sheets) {
    const css = await (await page.request.get(href)).text();
    expect(css, href).not.toMatch(/font-weight:\s*(700|800|900|bold)/);
    expect(css, href).not.toMatch(/text-transform:\s*uppercase/);
    expect(css, href).not.toMatch(/url\(["']?https?:/);
  }
});

test("the wordmark is Marcellus and the interface is Plex at the approved weights, on every screen and on the public wheel", async ({ page }) => {
  await openSeededApp(page);
  expect(await loadedFaces(page)).toEqual(APPROVED);
  const dashboard = await typeInUse(page);
  expect(dashboard).toContain("Marcellus 400");
  await goToSettings(page);
  const settings = await typeInUse(page);
  await goToDashboard(page);
  for (const used of [dashboard, settings]) {
    // Only the wordmark is Marcellus, and every other face and weight is approved and never uppercase.
    expect(used.filter((face) => face.startsWith("Marcellus"))).toEqual(["Marcellus 400"]);
    expect(used.filter((face) => !APPROVED.includes(face)), "faces outside the approved set").toEqual([]);
  }
  await open(page, "/wheel/");
  const wheel = await typeInUse(page);
  expect(wheel).toContain("Marcellus 400");
  expect(wheel.filter((face) => !APPROVED.includes(face))).toEqual([]);
});

test("the mark stays the same lyre across light and dark, and the icon links do not change with the theme", async ({ page }) => {
  await openSeededApp(page);
  const lyre = page.getByRole("button", { name: "Rhapsode, dashboard" }).locator("svg path");
  const before = { d: await lyre.getAttribute("d"), links: await iconLinks(page) };
  await goToSettings(page);
  await page.getByRole("group", { name: "Light or dark" }).getByRole("radio", { name: "Light" }).click();
  await goToDashboard(page);
  expect(await page.evaluate(() => document.documentElement.dataset.appearance)).toBe("light");
  expect({ d: await lyre.getAttribute("d"), links: await iconLinks(page) }).toEqual(before);
});

test("Settings links the font licenses and the third-party notices, and every linked file is served", async ({ page }) => {
  await openApp(page);
  await goToSettings(page);
  const about = page.getByRole("region", { name: "About & support" });
  const all = await about.getByRole("link").evaluateAll((all) => all.map((a) => ({ text: a.textContent, href: (a as HTMLAnchorElement).href })));
  const links = all.filter(({ href }) => new URL(href).origin === new URL(page.url()).origin);
  expect(links.map(({ text }) => text)).toEqual(["Marcellus license", "IBM Plex Sans license", "Third-party notices"]);
  for (const { href } of links) {
    const response = await page.request.get(href);
    expect(response.status(), href).toBe(200);
    expect(await response.text(), href).toMatch(/SIL OPEN FONT LICENSE|Open Font License|MIT License/i);
  }
  const notices = await (await page.request.get(links[2]!.href)).text();
  for (const name of ["react 19", "react-dom 19", "scheduler 0", "IBM Plex Sans", "Marcellus"]) expect(notices).toContain(name);
  expect(notices).toMatch(/not\s+affiliated/);
});

test("Settings offers About & support: the repository, the issue tracker and the Discord contact, as ordinary links that fetch nothing", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await openApp(page);
  await goToSettings(page);
  requests.length = 0;
  const about = page.getByRole("region", { name: "About & support" });
  await expect(about.getByRole("heading", { name: "About & support" })).toBeVisible();
  const expected: [string, string][] = [
    ["GitHub repository", "https://github.com/soulthebard/Rhapsode"],
    ["Report an issue", "https://github.com/soulthebard/Rhapsode/issues"],
    ["soulbrother_a", "https://discord.com/users/281928630643326987"],
  ];
  for (const [name, href] of expected) {
    const link = about.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
    expect(await link.getAttribute("rel")).toMatch(/noreferrer/);
  }
  // Keyboard: the support links come before the license links in tab order and each takes focus.
  await about.getByRole("link", { name: "GitHub repository" }).focus();
  const focusOrder: string[] = [];
  for (let step = 0; step < 6; step += 1) {
    focusOrder.push(await page.evaluate(() => document.activeElement?.textContent ?? ""));
    await page.keyboard.press("Tab");
  }
  expect(focusOrder).toEqual(["GitHub repository", "Report an issue", "soulbrother_a", "Marcellus license", "IBM Plex Sans license", "Third-party notices"]);
  // Merely showing the section made no request, to GitHub, Discord or anywhere else.
  expect(requests.filter((url) => !url.startsWith(new URL(page.url()).origin))).toEqual([]);
});

for (const appearance of ["Light", "Dark"] as const) {
  for (const width of [1280, 360]) {
    test(`About & support reads in ${appearance.toLowerCase()} at ${width} px wide: links are distinguishable and nothing overflows`, async ({ page }) => {
      await openApp(page);
      await goToSettings(page);
      await page.setViewportSize({ width, height: 800 });
      await page.getByRole("group", { name: "Light or dark" }).getByRole("radio", { name: appearance }).click();
      const about = page.getByRole("region", { name: "About & support" });
      await about.scrollIntoViewIfNeeded();
      const report = await about.evaluate((section) => {
        const box = section.getBoundingClientRect();
        const links = [...section.querySelectorAll("a")].map((a) => {
          const style = getComputedStyle(a);
          const around = getComputedStyle(a.parentElement!);
          return { underlined: style.textDecorationLine.includes("underline"), colored: style.color !== around.color };
        });
        return {
          fits: box.right <= document.documentElement.clientWidth && section.scrollWidth <= section.clientWidth,
          pageFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
          links,
        };
      });
      expect(report.fits).toBe(true);
      expect(report.pageFits).toBe(true);
      expect(report.links).toHaveLength(6);
      for (const link of report.links) expect(link.underlined || link.colored).toBe(true);
    });
  }
}
