/**
 * Reading saved data drops a wheel address that an earlier build supplied as the default, so it follows the new default, and
 * keeps every other address and every template. The retired list is replaced here, so the rule is tested with a known address.
 */
import { describe, expect, test, vi } from "vitest";

vi.mock("../domain/wheel-url", async (original) => ({
  ...(await original<typeof import("../domain/wheel-url")>()),
  isRetiredDefaultWheelUrl: (saved: string) => saved === "https://retired.example.test/wheel",
}));

const { decodeBackup, decodeSnapshot, encodeBackup } = await import("./snapshot");
const { emptySnapshot } = await import("../domain/model");

const template = { id: "t1", name: "Announcements", markdown: "Up: {{current}}\n{{wheel_link}}" };
const saved = (externalWheelUrl: string | undefined) => {
  const base = emptySnapshot();
  const { externalWheelUrl: _unused, ...settings } = base.durable.settings;
  return { ...base, durable: { ...base.durable, templates: [template],
    settings: { ...settings, discordExport: { templateId: "t1" }, ...(externalWheelUrl ? { externalWheelUrl } : {}) } } };
};

describe("reading a saved wheel address", () => {
  test("the retired default is dropped, and the saved template is exactly as it was", () => {
    const read = decodeSnapshot(JSON.parse(JSON.stringify(saved("https://retired.example.test/wheel"))));
    expect(read.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(read.durable.templates).toEqual([template]);
    expect(read.durable.settings.discordExport).toEqual({ templateId: "t1" });
  });

  test("a custom address, even a near miss of the retired one, is kept exactly", () => {
    for (const url of ["https://wheel.example.test/mine", "https://retired.example.test/wheel/", "https://retired.example.test/wheel?x=1"]) {
      expect(decodeSnapshot(JSON.parse(JSON.stringify(saved(url)))).durable.settings.externalWheelUrl, url).toBe(url);
    }
  });

  test("a backup made before the change restores the same way, and one made after it round-trips", () => {
    const restored = decodeBackup(encodeBackup(saved("https://retired.example.test/wheel")));
    expect(restored.durable.settings).not.toHaveProperty("externalWheelUrl");
    const custom = saved("https://wheel.example.test/mine");
    expect(decodeBackup(encodeBackup(custom))).toEqual(custom);
    const none = saved(undefined);
    expect(decodeBackup(encodeBackup(none))).toEqual(none);
  });
});
