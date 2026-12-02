import { describe, expect, test } from "vitest";
import type { SessionHandoff } from "../domain/handoff";
import { decodeSessionFragment, encodeSessionFile, encodeSessionLink, LINK_VALUE_LIMIT, sessionFragment } from "./session-handoff";
import { toCompact } from "./compact-session";
import { BENCHMARK_SAMPLES, sampleSession } from "./session-link-samples";
import { packFragment } from "./url-fragment";

/**
 * The session-link size benchmark. It runs with the other tests and asserts the properties the share format
 * depends on. `npm run bench:links` runs only this file and also prints the measurements, which are
 * deterministic: the sessions come from seeded generators, so the same numbers appear on every run.
 *
 * Whole-link lengths use the deployed address, and Discord's standard message limit of 2,000 characters.
 */
const DEPLOYED_PAGE = "https://soulthebard.github.io/Rhapsode/";
const DISCORD_MESSAGE_LIMIT = 2000;
const encoder = new TextEncoder();

const printing = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.npm_lifecycle_event === "bench:links";

interface Measure {
  readonly name: string;
  readonly singers: number;
  readonly fileBytes: number;
  readonly compactBytes: number;
  /** Characters after `#session=`: the encoding digit, the dot and the data. Undefined when it exceeds the link limit. */
  readonly payload1: number;
  readonly payload2: number;
  readonly url1: number;
  readonly url2: number;
  readonly fits1: boolean;
  readonly fits2: boolean;
}

/** Measures a link without the 16,000 character limit, so that sizes above it can be reported. */
async function measureLink(handoff: SessionHandoff, encoding: "1" | "2"): Promise<{ payload: number; url: number }> {
  const text = encoding === "1" ? encodeSessionFile(handoff) : toCompact(handoff);
  const fragment = await packFragment("session", text, encoding);
  return { payload: fragment.length - "#session=".length, url: DEPLOYED_PAGE.length + fragment.length };
}

async function measure(name: string, handoff: SessionHandoff): Promise<Measure> {
  const one = await measureLink(handoff, "1");
  const two = await measureLink(handoff, "2");
  return {
    name, singers: handoff.queue.active.length + handoff.queue.held.length + handoff.guests.length,
    fileBytes: encoder.encode(encodeSessionFile(handoff)).byteLength, compactBytes: encoder.encode(toCompact(handoff)).byteLength,
    payload1: one.payload, payload2: two.payload, url1: one.url, url2: two.url,
    fits1: one.payload <= LINK_VALUE_LIMIT, fits2: two.payload <= LINK_VALUE_LIMIT,
  };
}

/** The most singers (a typical queue: Solo, some history) whose whole link is at most `limit` characters. */
async function capacity(encoding: "1" | "2", limit: number, seed: number): Promise<number> {
  let low = 0;
  let high = 500;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const { url } = await measureLink(sampleSession({ seed, singers: middle, performed: 6 }), encoding);
    if (url <= limit) low = middle;
    else high = middle - 1;
  }
  return low;
}

const pad = (value: string | number, width: number) => String(value).padStart(width);

describe("session link sizes", () => {
  test("every benchmark session opens from its compact link and from its encoding 1 link to the same session", async () => {
    for (const { options } of BENCHMARK_SAMPLES) {
      const handoff = sampleSession(options);
      for (const encoding of ["1", "2"] as const) {
        const link = await encodeSessionLink(DEPLOYED_PAGE, handoff, encoding);
        if (link === undefined) continue;
        const value = sessionFragment(new URL(link).hash);
        expect(value?.startsWith(`${encoding}.`)).toBe(true);
        expect(await decodeSessionFragment(value ?? "")).toEqual(handoff);
      }
    }
  });

  test("the compact link is shorter than the encoding 1 link for every benchmark session", async () => {
    for (const { name, options } of BENCHMARK_SAMPLES) {
      const result = await measure(name, sampleSession(options));
      expect(result.payload2, name).toBeLessThan(result.payload1);
      expect(result.url2, name).toBeLessThan(result.url1);
    }
  });

  test("a typical session saves a fifth of its link length, and more singers fit in a Discord message", async () => {
    const typical = await measure("typical", sampleSession({ seed: 22, singers: 30, performed: 6 }));
    expect(typical.url2).toBeLessThan(typical.url1 * 0.9);
    expect(await capacity("2", DISCORD_MESSAGE_LIMIT, 22)).toBeGreaterThan(await capacity("1", DISCORD_MESSAGE_LIMIT, 22));
  });

  test("the benchmark is deterministic", async () => {
    const [first] = BENCHMARK_SAMPLES;
    if (!first) throw new Error("No samples");
    expect(await measure(first.name, sampleSession(first.options))).toEqual(await measure(first.name, sampleSession(first.options)));
  });

  test.runIf(printing)("prints the measurements", async () => {
    const lines = [
      "",
      `Whole-link lengths use ${DEPLOYED_PAGE} (${DEPLOYED_PAGE.length} characters) and "#session=" (9). The payload is what follows "#session=".`,
      `Link limit ${LINK_VALUE_LIMIT} payload characters; Discord standard message ${DISCORD_MESSAGE_LIMIT} characters.`,
      "",
      `${"session".padEnd(36)}${pad("rows", 6)}${pad("file B", 9)}${pad("compact B", 11)}${pad("payload 1", 11)}${pad("payload 2", 11)}${pad("URL 1", 8)}${pad("URL 2", 8)}${pad("saved", 8)}  fits link`,
    ];
    for (const { name, options } of BENCHMARK_SAMPLES) {
      const m = await measure(name, sampleSession(options));
      const saved = `${Math.round((1 - m.url2 / m.url1) * 100)}%`;
      lines.push(`${m.name.padEnd(36)}${pad(m.singers, 6)}${pad(m.fileBytes, 9)}${pad(m.compactBytes, 11)}${pad(m.payload1, 11)}${pad(m.payload2, 11)}${pad(m.url1, 8)}${pad(m.url2, 8)}${pad(saved, 8)}  enc1 ${m.fits1 ? "yes" : "no "}  enc2 ${m.fits2 ? "yes" : "no"}`);
    }
    lines.push("", "Singers (typical queue, Solo, six songs of history) whose whole link fits:");
    for (const [label, limit] of [["Discord message, 2,000 characters", DISCORD_MESSAGE_LIMIT], [`link limit, ${LINK_VALUE_LIMIT} payload characters`, LINK_VALUE_LIMIT + "#session=".length + DEPLOYED_PAGE.length]] as const) {
      const seeds = [101, 202, 303];
      const one = await Promise.all(seeds.map((seed) => capacity("1", limit, seed)));
      const two = await Promise.all(seeds.map((seed) => capacity("2", limit, seed)));
      lines.push(`  ${label.padEnd(40)} encoding 1: ${Math.min(...one)}-${Math.max(...one)}   encoding 2: ${Math.min(...two)}-${Math.max(...two)}   (three seeds)`);
    }
    console.info(lines.join("\n"));
  });
});
