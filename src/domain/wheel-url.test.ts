/**
 * The default song wheel link. Rhapsode's own wheel is the default, a saved address is the manager's own choice and is kept
 * exactly, and an address that an earlier build supplied as the default is not treated as a choice.
 */
import { describe, expect, test } from "vitest";
import { changeExport, renderDiscordExport } from "./discord-export";
import { emptySnapshot } from "./model";
import type { Snapshot } from "./model";
import { DEFAULT_WHEEL_URL, effectiveWheelUrl, isRetiredDefaultWheelUrl, RETIRED_DEFAULT_WHEEL_URLS } from "./wheel-url";

const withUrl = (url: string | undefined): Snapshot => {
  const base = emptySnapshot();
  const { externalWheelUrl: _unused, ...settings } = base.durable.settings;
  return { ...base, durable: { ...base.durable, settings: url === undefined ? settings : { ...settings, externalWheelUrl: url } } };
};
const line = (snapshot: Snapshot) => renderDiscordExport({ ...snapshot, durable: { ...snapshot.durable, templates: [
  { id: "t", name: "T", markdown: "{{wheel_link}}" }], settings: { ...snapshot.durable.settings, discordExport: { templateId: "t" } } } });

describe("the default wheel link", () => {
  test("is the hosted Rhapsode wheel, and nothing about it is saved", () => {
    expect(DEFAULT_WHEEL_URL).toBe("https://soulthebard.github.io/Rhapsode/wheel/");
    expect(emptySnapshot().durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(effectiveWheelUrl(undefined)).toBe(DEFAULT_WHEEL_URL);
    expect(effectiveWheelUrl("")).toBe(DEFAULT_WHEEL_URL);
  });

  test("{{wheel_link}} writes the default when nothing is saved, and keeps its wording and the template field", () => {
    const { text, warnings } = line(withUrl(undefined));
    expect(text).toBe(`-# [Click here to access a randomized wheel containing every song in Epic for your convenience.](<${DEFAULT_WHEEL_URL}>)`);
    expect(warnings).toEqual([]);
  });

  test("a saved address, including GiraWheel's or any other external wheel, is used exactly as saved", () => {
    expect(line(withUrl("https://wheel.example.test/pick?x=1")).text).toContain("](<https://wheel.example.test/pick?x=1>)");
    expect(line(withUrl("https://wheel.example.test/pick?x=1")).text).not.toContain("soulthebard");
  });

  test("a saved address that cannot be a link is left out with a warning, not replaced by the default", () => {
    const { text, warnings } = line(withUrl("ftp://nope"));
    expect(text).toBe("");
    // The template here holds only the link, so an empty message is also reported.
    expect(warnings).toContain("The saved wheel URL is invalid. The link is omitted.");
  });

  test("saving an address keeps it, and clearing the field or saving the default stores nothing, so the link follows the default", () => {
    const saved = changeExport(withUrl(undefined), { type: "wheel-url", url: " https://wheel.example.test/ " });
    expect(saved.kind === "changed" && saved.snapshot.durable.settings.externalWheelUrl).toBe("https://wheel.example.test/");
    for (const url of ["", "  ", DEFAULT_WHEEL_URL]) {
      const next = changeExport(withUrl("https://wheel.example.test/"), { type: "wheel-url", url });
      expect(next.kind === "changed" && next.snapshot.durable.settings).not.toHaveProperty("externalWheelUrl");
    }
    expect(changeExport(withUrl(undefined), { type: "wheel-url", url: "javascript:alert(1)" }).kind).toBe("rejected");
  });
});

describe("a retired default address", () => {
  test("matches only exactly, and the default itself is never retired", () => {
    const retired = ["https://retired.example.test/wheel"];
    expect(isRetiredDefaultWheelUrl("https://retired.example.test/wheel", retired)).toBe(true);
    for (const near of ["https://retired.example.test/wheel/", "HTTPS://retired.example.test/wheel", " https://retired.example.test/wheel", ""]) {
      expect(isRetiredDefaultWheelUrl(near, retired), near).toBe(false);
    }
    expect(RETIRED_DEFAULT_WHEEL_URLS).not.toContain(DEFAULT_WHEEL_URL);
  });
});

describe("leaving the wheel link out is a choice of its own", () => {
  const omitted = (snapshot: Snapshot) => {
    const result = changeExport(snapshot, { type: "wheel-link", choice: "omitted" });
    if (result.kind !== "changed") throw new Error("rejected");
    return result.snapshot;
  };

  test("writes no link and raises no warning, where the default writes one and a bad saved address warns", () => {
    const left = line(omitted(withUrl(undefined)));
    expect(left.text).toBe("");
    expect(left.warnings).not.toContain("The saved wheel URL is invalid. The link is omitted.");
    expect(left.warnings).toEqual(["The selected template produces an empty message."]);
    expect(line(withUrl(undefined)).text).toContain(DEFAULT_WHEEL_URL);
    expect(line(withUrl("ftp://nope")).warnings).toContain("The saved wheel URL is invalid. The link is omitted.");
  });

  test("the rest of the template is untouched: only the link line goes", () => {
    const base = omitted(withUrl(undefined));
    const template = { id: "t", name: "T", markdown: "Up: {{current}}\n{{wheel_link}}" };
    const text = renderDiscordExport({ ...base, durable: { ...base.durable, templates: [template],
      settings: { ...base.durable.settings, discordExport: { templateId: "t" } } } }).text;
    expect(text).toBe("Up: (none)");
  });

  test("the three states replace one another: a custom address, the default and no link", () => {
    const state = (snapshot: Snapshot) => {
      const { externalWheelUrl, wheelLinkOmitted } = snapshot.durable.settings;
      return { externalWheelUrl, wheelLinkOmitted };
    };
    const custom = changeExport(withUrl(undefined), { type: "wheel-url", url: "https://wheel.example.test/" });
    if (custom.kind !== "changed") throw new Error("rejected");
    expect(state(custom.snapshot)).toEqual({ externalWheelUrl: "https://wheel.example.test/", wheelLinkOmitted: undefined });
    // Omitting drops the address, and saving an address, or choosing the default, makes a link wanted again.
    const left = omitted(custom.snapshot);
    expect(state(left)).toEqual({ externalWheelUrl: undefined, wheelLinkOmitted: true });
    const again = changeExport(left, { type: "wheel-url", url: "https://other.example.test/" });
    expect(again.kind === "changed" && state(again.snapshot)).toEqual({ externalWheelUrl: "https://other.example.test/", wheelLinkOmitted: undefined });
    const back = changeExport(left, { type: "wheel-link", choice: "default" });
    expect(back.kind === "changed" && state(back.snapshot)).toEqual({ externalWheelUrl: undefined, wheelLinkOmitted: undefined });
    const blank = changeExport(left, { type: "wheel-url", url: "" });
    expect(blank.kind === "changed" && state(blank.snapshot)).toEqual({ externalWheelUrl: undefined, wheelLinkOmitted: undefined });
  });
});
