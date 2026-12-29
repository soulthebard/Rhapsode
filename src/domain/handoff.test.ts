import { describe, expect, test } from "vitest";
import { decodeSnapshot } from "../storage/snapshot";
import { applyHandoff, createHandoff, hasPerformanceData, resolveHandoff } from "./handoff";
import type { SessionHandoff, SharedSinger } from "./handoff";
import { foldLegacyNicknames } from "./legacy-nickname";
import { emptyCatalog, emptySnapshot } from "./model";
import type { Singer, Snapshot } from "./model";
import { readinessOwner } from "./readiness";

const ID_A = "998800112233445566";
const ID_B = "998800112233445567";
const CREATED = new Date("2026-11-30T20:15:00.000Z");

function handoffOf(active: readonly SharedSinger[], held: readonly SharedSinger[] = []): SessionHandoff {
  return {
    format: "rhapsode-session", version: 2, createdAt: CREATED.toISOString(), queue: { active, held },
    guests: [], performedSongIds: [], catalog: emptyCatalog(),
  };
}

/** Queue entries are listed by singer record ID. */
function snapshotOf(directory: readonly Singer[], active: string[] = [], held: string[] = []): Snapshot {
  const base = emptySnapshot();
  const entry = (singerId: string) => ({ id: `entry-${singerId}`, singerId });
  return {
    ...base,
    session: { ...base.session, queue: { active: active.map(entry), held: held.map(entry) } },
    durable: { ...base.durable, directory },
  };
}

function ids() {
  let next = 0;
  return () => `fresh-${++next}`;
}

function imported(snapshot: Snapshot, handoff: SessionHandoff, choices = {}) {
  const result = applyHandoff(snapshot, handoff, choices, ids());
  if (result.kind !== "ready") throw new Error("Import was blocked");
  return result.change;
}

function names(snapshot: Snapshot, list: "active" | "held") {
  return snapshot.session.queue[list].map(({ singerId }) =>
    snapshot.durable.directory.find(({ id }) => id === singerId)?.username);
}

function freeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

describe("creating a snapshot", () => {
  const source = snapshotOf([
    { id: "one", username: "alpha", discordUserId: ID_A, nickname: "Private nickname", aliases: ["Old#1234"] },
    { id: "two", username: "beta" },
    { id: "three", username: "gamma" },
    { id: "four", username: "delta", discordUserId: ID_B },
    { id: "other", username: "unrelated", discordUserId: "10001" },
  ], ["three", "one", "four"], ["two"]);

  test("keeps exact order and carries usernames and known IDs alone", () => {
    expect(createHandoff(source, CREATED)).toEqual(handoffOf(
      [{ username: "gamma" }, { username: "alpha", discordUserId: ID_A }, { username: "delta", discordUserId: ID_B }],
      [{ username: "beta" }],
    ));
  });

  test("leaves out other singers, personal details, record IDs, templates, and settings", () => {
    const personal: Snapshot = { ...source, durable: { ...source.durable,
      templates: [{ id: "t", name: "My template", markdown: "secret markdown" }],
      settings: { ...source.durable.settings, externalWheelUrl: "https://private.example/wheel",
        discordExport: { templateId: "t" } },
    } };
    const text = JSON.stringify(createHandoff(personal, CREATED));
    for (const excluded of ["unrelated", "10001", "Private nickname", "Old#1234", "entry-", "\"one\"",
      "secret markdown", "private.example", "readiness", "history"]) {
      expect(text).not.toContain(excluded);
    }
  });

  test("an empty session shares empty lists", () => {
    expect(createHandoff(emptySnapshot(), CREATED)).toEqual(handoffOf([]));
  });

  test("reports performance data that replacing the session would discard", () => {
    expect(hasPerformanceData(source)).toBe(false);
    const solo = { mode: "solo" as const, songId: "epic:song:monster", cast: [], customRoles: [] };
    expect(hasPerformanceData({ ...source, session: { ...source.session, performance: solo } })).toBe(true);
    expect(hasPerformanceData({ ...source, session: { ...source.session, performedSongIds: ["song"] } })).toBe(true);
  });
});

describe("importing a snapshot", () => {
  const local: Snapshot = (() => {
    const base = snapshotOf([
      { id: "a", username: "alpha_local", discordUserId: ID_A, nickname: "Lead", aliases: ["alpha"] },
      { id: "b", username: "beta" },
      { id: "z", username: "bystander" },
    ], ["z", "b"], ["a"]);
    return {
      session: { ...base.session, performance: { mode: "solo", songId: "epic:song:monster", cast: [], customRoles: [] } },
      version: 10,
      durable: { ...base.durable,
        templates: [{ id: "t", name: "Mine", markdown: "{{current}}" }],
        settings: { ...base.durable.settings, readinessDurationMs: 45_000, discordExport: { templateId: "t" } },
      },
    };
  })();
  const incoming = handoffOf(
    [{ username: "newcomer", discordUserId: ID_B }, { username: "alpha", discordUserId: ID_A }],
    [{ username: "beta" }, { username: "stranger" }],
  );

  test("replaces the session in shared order and clears performance and undo history", () => {
    const { snapshot, history } = imported(local, incoming);
    expect(names(snapshot, "active")).toEqual(["newcomer", "alpha_local"]);
    expect(names(snapshot, "held")).toEqual(["beta", "stranger"]);
    expect(snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(snapshot.session.performedSongIds).toEqual([]);
    expect(history).toEqual([]);
    // Reading it back is the same snapshot, except that a saved nickname joins its singer's aliases.
    expect(decodeSnapshot(snapshot)).toEqual({ ...snapshot, durable: { ...snapshot.durable, directory: foldLegacyNicknames(snapshot.durable.directory) } });
  });

  test("preserves existing records and durable preferences, appending unknown singers", () => {
    const { snapshot } = imported(local, incoming);
    expect(snapshot.durable.directory.slice(0, 3)).toEqual(local.durable.directory);
    expect(snapshot.durable.directory.slice(3)).toEqual([
      { id: "fresh-1", username: "newcomer", discordUserId: ID_B },
      { id: "fresh-5", username: "stranger" },
    ]);
    expect(snapshot.durable.templates).toBe(local.durable.templates);
    expect(snapshot.durable.settings).toBe(local.durable.settings);
    expect(snapshot.durable.catalog).toBe(local.durable.catalog);
  });

  test("previewing and applying never mutate the saved snapshot or payload", () => {
    const before = structuredClone(local);
    const frozen = freeze(structuredClone(local));
    const payload = freeze(structuredClone(incoming));
    resolveHandoff(frozen.durable.directory, payload);
    imported(frozen, payload);
    expect(frozen).toEqual(before);
    expect(payload).toEqual(incoming);
  });

  test("new queue entries give Now Playing a new timer owner, even for the same singer", () => {
    const same = createHandoff(local, CREATED);
    const { snapshot } = imported(local, same);
    const [before] = local.session.queue.active;
    const [after] = snapshot.session.queue.active;
    expect(after?.singerId).toBe(before?.singerId);
    expect(readinessOwner(after)).not.toBe(readinessOwner(before));
  });

  test("an empty snapshot empties the queue and keeps the directory", () => {
    const { snapshot } = imported(local, handoffOf([]));
    expect(snapshot.session.queue).toEqual({ active: [], held: [] });
    expect(snapshot.durable.directory).toEqual(local.durable.directory);
  });

  test("a Discord ID match wins over a different shared username", () => {
    const [, row] = resolveHandoff(local.durable.directory, incoming).rows;
    expect(row).toMatchObject({ status: "matched", basis: "discord-id", singer: { id: "a" } });
  });

  test("a single username or alias match reuses the record without adding a shared ID", () => {
    const { rows, ready } = resolveHandoff(local.durable.directory, handoffOf([{ username: "alpha" }]));
    expect(ready).toBe(true);
    expect(rows[0]).toMatchObject({ status: "matched", basis: "username", singer: { id: "a" } });
  });

  test("a different known ID is a different account even when the username matches", () => {
    const { snapshot } = imported(local, handoffOf([{ username: "alpha_local", discordUserId: ID_B }]));
    expect(snapshot.session.queue.active[0]?.singerId).toBe("fresh-1");
    expect(snapshot.durable.directory).toHaveLength(4);
  });
});

describe("identity conflicts", () => {
  const shared = [
    { id: "x", username: "twin", discordUserId: ID_A },
    { id: "y", username: "twin", discordUserId: ID_B },
  ];

  test("an ambiguous username blocks the import until the manager chooses a candidate", () => {
    const snapshot = snapshotOf(shared);
    const handoff = handoffOf([{ username: "twin" }]);
    const blocked = resolveHandoff(snapshot.durable.directory, handoff);
    expect(blocked.ready).toBe(false);
    expect(blocked.rows[0]).toMatchObject({ status: "needs-choice", candidates: [{ id: "x" }, { id: "y" }] });
    expect(applyHandoff(snapshot, handoff, {}, ids())).toEqual({ kind: "blocked" });
    const { snapshot: result } = imported(snapshot, handoff, { 0: "y" });
    expect(result.session.queue.active[0]?.singerId).toBe("y");
    expect(result.durable.directory).toEqual(shared);
  });

  test("a new ID against a name-only record needs review and never writes the ID by itself", () => {
    const snapshot = snapshotOf([{ id: "n", username: "beta" }]);
    const handoff = handoffOf([{ username: "beta", discordUserId: ID_B }]);
    expect(resolveHandoff(snapshot.durable.directory, handoff).rows[0]).toMatchObject({ status: "needs-choice" });
    expect(applyHandoff(snapshot, handoff, {}, ids()).kind).toBe("blocked");
    expect(imported(snapshot, handoff, { 0: "n" }).snapshot.durable.directory).toEqual([{ id: "n", username: "beta" }]);
  });

  test("adding the ID to the directory resolves the review", () => {
    const handoff = handoffOf([{ username: "beta", discordUserId: ID_B }]);
    const corrected = [{ id: "n", username: "beta", discordUserId: ID_B }];
    expect(resolveHandoff(corrected, handoff).rows[0]).toMatchObject({ status: "matched", basis: "discord-id" });
  });

  test("a choice outside the candidates is ignored", () => {
    const snapshot = snapshotOf([...shared, { id: "z", username: "other" }]);
    expect(applyHandoff(snapshot, handoffOf([{ username: "twin" }]), { 0: "z" }, ids()).kind).toBe("blocked");
  });

  test("two shared singers cannot collapse into one record", () => {
    const snapshot = snapshotOf([{ id: "b", username: "bob", aliases: ["robert"] }]);
    const handoff = handoffOf([{ username: "bob" }], [{ username: "robert" }]);
    const { rows, ready } = resolveHandoff(snapshot.durable.directory, handoff);
    expect(ready).toBe(false);
    expect(rows.map(({ status }) => status)).toEqual(["collision", "collision"]);
    expect(applyHandoff(snapshot, handoff, {}, ids()).kind).toBe("blocked");
  });

  test("choosing the same record twice is a collision and keeps both choices editable", () => {
    const aliased = shared.map((singer) => ({ ...singer, aliases: ["second"] }));
    const both = handoffOf([{ username: "twin" }], [{ username: "second" }]);
    const { rows } = resolveHandoff(aliased, both, { 0: "x", 1: "x" });
    expect(rows.map(({ status, candidates }) => [status, candidates.length])).toEqual([["collision", 2], ["collision", 2]]);
    expect(resolveHandoff(aliased, both, { 0: "x", 1: "y" }).ready).toBe(true);
  });
});
