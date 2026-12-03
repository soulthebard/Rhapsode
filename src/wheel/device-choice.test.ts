import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createDeviceChoice } from "./device-choice";

type Mode = "a" | "b";
const parse = (stored: unknown): Mode => (stored === "b" ? "b" : "a");

describe("a device choice", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => { stored.set(key, value); },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  test("reads the default when nothing, or something unusable, is saved, and a saved choice back exactly", () => {
    const choice = createDeviceChoice<Mode>({ key: "k", parse, fallback: "a" });
    expect(choice.read()).toBe("a");
    stored.set("k", "nonsense");
    expect(choice.read()).toBe("a");
    expect(choice.choose("b")).toBe(true);
    expect(stored.get("k")).toBe("b");
    expect(choice.read()).toBe("b");
  });

  test("a browser that cannot read storage gives the default, and one that cannot write says so", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => { throw new DOMException("Denied.", "SecurityError"); },
      setItem: () => { throw new DOMException("Full.", "QuotaExceededError"); },
    });
    const choice = createDeviceChoice<Mode>({ key: "k", parse, fallback: "a" });
    expect(choice.read()).toBe("a");
    expect(choice.choose("b")).toBe(false);
  });
});
