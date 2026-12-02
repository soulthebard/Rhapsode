/**
 * Branding assets (Phase 7, Batch C): the favicon and the application icons are the approved lyre in fixed Laurel,
 * and both pages and the manifest point at them. The files' rendered sizes and the bundled type are checked in the
 * browser tests, which can read the built output.
 */
import { describe, expect, test } from "vitest";
import appIcon from "../public/icons/app-icon.svg?raw";
import favicon from "../public/icons/favicon.svg?raw";
import manifestSource from "../public/manifest.webmanifest?raw";
import dashboardPage from "../index.html?raw";
import wheelPage from "../wheel/index.html?raw";
import { PALETTES } from "./domain/theme";
import { LYRE_PATH } from "./ui/icons";

const attribute = (svg: string, name: string) => svg.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
const lyre = (svg: string) => svg.slice(svg.indexOf("<path"));
/** The path's subpaths: the frame, the crossbar and the three strings. */
const subpaths = (svg: string) => (attribute(lyre(svg), "d") ?? "").split(/(?=M)/).map((part) => part.trim());

describe("the application icons", () => {
  const laurel = PALETTES.laurel;

  test("both sources are fixed Laurel: its canvas for the tile and its accent for the lyre, and neither follows the theme", () => {
    for (const svg of [favicon, appIcon]) {
      expect(svg).toContain(`fill="${laurel.canvas}"`);
      expect(svg).toContain(`stroke="${laurel.accent}"`);
      expect(svg).not.toMatch(/currentColor|var\(|<style|<script/);
    }
  });

  test("the application icon draws the canonical lyre with the canonical 6-unit stroke", () => {
    expect(attribute(lyre(appIcon), "d")).toBe(LYRE_PATH);
    expect(attribute(lyre(appIcon), "stroke-width")).toBe("6");
  });

  test("the favicon keeps the canonical frame and crossbar and only moves the strings apart and thickens the stroke for small sizes", () => {
    const small = subpaths(favicon);
    const canonical = subpaths(appIcon);
    expect(small).toHaveLength(5);
    // The frame (the arms and the curve) and the crossbar are the canonical subpaths, unchanged.
    expect(small.slice(0, 2)).toEqual(canonical.slice(0, 2));
    // Three strings with the center one longest and on the axis, the outer two level and equally far out, and further out than canonical.
    const strings = small.slice(2).map((part) => ({ x: Number(part.match(/M(\d+)/)?.[1]), end: Number(part.match(/V(\d+)/)?.[1]) }));
    const [left, middle, right] = strings;
    expect(middle?.x).toBe(60);
    expect(middle?.end).toBeGreaterThan(left?.end ?? Infinity);
    expect(left?.end).toBe(right?.end);
    expect(60 - (left?.x ?? 60)).toBe((right?.x ?? 60) - 60);
    expect(60 - (left?.x ?? 60)).toBeGreaterThan(14);
    expect(Number(attribute(lyre(favicon), "stroke-width"))).toBeGreaterThan(6);
  });

  test("both pages link the icons and the manifest, and the manifest is named, not installable, and carries no theme color", () => {
    for (const html of [dashboardPage, wheelPage]) {
      for (const link of ['href="/icons/favicon.svg"', 'href="/icons/favicon-32.png"', 'href="/icons/apple-touch-icon.png"', 'href="/manifest.webmanifest"']) {
        expect(html).toContain(link);
      }
    }
    const manifest = JSON.parse(manifestSource) as { name: string; display: string; icons: { src: string; sizes: string; type: string }[]; theme_color?: unknown; background_color?: unknown };
    expect(manifest.name).toBe("Rhapsode");
    // Browser display keeps the application from being offered as an installed app, which was never requested.
    expect(manifest.display).toBe("browser");
    expect(manifest.theme_color).toBeUndefined();
    expect(manifest.background_color).toBeUndefined();
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512"]);
  });
});
