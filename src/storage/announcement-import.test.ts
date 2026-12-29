/** Snapshot version 4 compatibility, and what an import actually writes. */
import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { interpret, isOpen, NO_CORRECTIONS, planImport, recognizeAnnouncement } from "../domain/announcement-import";
import type { ImportMode } from "../domain/announcement-import";
import { changeExport, renderDiscordExport } from "../domain/discord-export";
import { emptySnapshot } from "../domain/model";
import type { Snapshot } from "../domain/model";
import { addToSession, updateQueue } from "../domain/session-actions";
import { readSnapshot, StorageConflict, writeSnapshot } from "./indexed-db";
import { legacySession, legacySettings, withMigratedTheme } from "./legacy-fixtures";
import { decodeBackup, decodeSnapshot, encodeBackup } from "./snapshot";
import { commitWorkspace, loadWorkspace } from "./workspace";

function populated(): Snapshot {
  const added = addToSession(emptySnapshot(), [], ["ann_one", "ben", "cat_three", "dan"].map((username) =>
    ({ entryId: `e-${username}`, newSingerId: `s-${username}`, username }))).change!;
  const held = updateQueue(added.snapshot, added.history, { type: "hold", entryId: "e-dan" }).change!.snapshot;
  const custom = changeExport(held, { type: "save-template", create: true,
    template: { id: "mine", name: "Mine", markdown: "Now {{current}}\n{{queue}}\n```\n{{held}}\n```" } });
  if (custom.kind !== "changed") throw new Error(custom.message);
  return custom.snapshot;
}

/** The same data as an earlier version wrote it. Versions 3 and 4 saved a mention format. */
function asVersion(snapshot: Snapshot, version: 3 | 4, mode: "username" | "id" = "username") {
  const { discordExport } = snapshot.durable.settings;
  // Earlier versions had a first-generation session and an empty reserved catalog, and no held positions.
  return { ...snapshot, version, session: { ...legacySession(snapshot.session), version: 1, queue: withoutHeldFrom(snapshot) },
    durable: { ...snapshot.durable, version, catalog: [],
      settings: { ...legacySettings(snapshot.durable.settings), discordExport: { ...discordExport, mode } } } };
}

function withoutHeldFrom({ session }: Snapshot) {
  return { active: session.queue.active, held: session.queue.held.map(({ heldFrom: _heldFrom, ...entry }) => entry) };
}

/** What a migration of that earlier data must produce. */
function migratedFrom(snapshot: Snapshot): Snapshot {
  return withMigratedTheme({ ...snapshot, session: { ...snapshot.session, queue: withoutHeldFrom(snapshot) } });
}

describe("snapshot version 5", () => {
  test("migrates version 3 data and backups, and existing templates render as before", async () => {
    const current = populated();
    const old = asVersion(current, 3);
    const migrated = decodeSnapshot(old);
    expect(migrated).toEqual(migratedFrom(current));
    expect(migrated.durable.templates[0]).not.toHaveProperty("lists");
    // The same template and queue as the version 3 renderer wrote them. Only the current singer's
    // plain @username is no longer escaped, which is how mentions are written now.
    expect(renderDiscordExport(migrated).text)
      .toBe("Now @ann_one\n- cat\\_three\n```\n```\n- dan\n```\n```");
    expect(decodeBackup(JSON.stringify({ format: "rhapsode-backup", version: 1, snapshot: old }))).toEqual(migratedFrom(current));
    const name = crypto.randomUUID();
    await writeSnapshot(name, undefined, old as unknown as Snapshot);
    const loaded = await loadWorkspace(name);
    expect(loaded).toMatchObject({ kind: "ready", snapshot: migratedFrom(current) });
    // Reading alone does not rewrite the stored data.
    expect((await readSnapshot(name)).raw).toEqual(old);
  });

  const styled = {
    queue: { prefix: "• ", suffix: "", separator: "\n", includesNext: true, numbering: { start: 1, pad: 2, after: ") " } },
    held: { prefix: "", suffix: " 🎶", separator: ", ", empty: "nobody" },
  };

  test("round-trips list styles through storage and backups", async () => {
    const base = populated();
    const saved = changeExport(base, { type: "save-template", create: true,
      template: { id: "styled", name: "Styled", markdown: "{{queue}}\n{{held}}", lists: styled } });
    if (saved.kind !== "changed") throw new Error(saved.message);
    expect(decodeBackup(encodeBackup(saved.snapshot))).toEqual(saved.snapshot);
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, { snapshot: saved.snapshot, history: [] });
    expect(await loadWorkspace(name)).toMatchObject({ snapshot: saved.snapshot });
    expect(renderDiscordExport(saved.snapshot).text).toBe("• 01) ben\n• 02) cat\\_three\ndan 🎶");
  });

  test.each([
    ["styles on version 3 data", (snapshot: Snapshot) => ({ ...asVersion(snapshot, 3) })],
    ["a style with an unknown property", (snapshot: Snapshot) => ({ ...snapshot, durable: { ...snapshot.durable,
      templates: [{ ...snapshot.durable.templates[0], lists: { queue: { ...styled.queue, loop: "x" } } }] } })],
    ["a queue style without the Next convention", (snapshot: Snapshot) => ({ ...snapshot, durable: { ...snapshot.durable,
      templates: [{ ...snapshot.durable.templates[0], lists: { queue: styled.held } }] } })],
    ["a prefix with a line break", (snapshot: Snapshot) => ({ ...snapshot, durable: { ...snapshot.durable,
      templates: [{ ...snapshot.durable.templates[0], lists: { held: { ...styled.held, prefix: "a\nb" } } }] } })],
    ["an oversized suffix", (snapshot: Snapshot) => ({ ...snapshot, durable: { ...snapshot.durable,
      templates: [{ ...snapshot.durable.templates[0], lists: { held: { ...styled.held, suffix: "x".repeat(201) } } }] } })],
  ])("rejects %s", (label, change) => {
    const base = populated();
    const withStyle = { ...base, durable: { ...base.durable,
      templates: [{ ...base.durable.templates[0]!, lists: { held: styled.held } }] } };
    expect(() => decodeSnapshot(change(label === "styles on version 3 data" ? withStyle : base))).toThrow(/invalid values/);
  });

  test.each([[3, "username"], [3, "id"], [4, "username"], [4, "id"]] as const)(
    "version %i data that saved the %s mention format migrates, drops the format, and keeps the template in use",
    async (version, mode) => {
      const current = populated();
      const withTemplate = { ...current, durable: { ...current.durable,
        settings: { ...current.durable.settings, discordExport: { templateId: "mine" } } } };
      const old = asVersion(withTemplate, version, mode);
      const migrated = decodeSnapshot(old);
      expect(migrated.version).toBe(10);
      expect(migrated.durable.settings.discordExport).toEqual({ templateId: "mine" });
      expect(migrated).toEqual(migratedFrom(withTemplate));
      expect(decodeBackup(JSON.stringify({ format: "rhapsode-backup", version: 1, snapshot: old }))).toEqual(migratedFrom(withTemplate));
      const name = crypto.randomUUID();
      await writeSnapshot(name, undefined, old as unknown as Snapshot);
      expect(await loadWorkspace(name)).toMatchObject({ kind: "ready", snapshot: migratedFrom(withTemplate) });
      expect((await readSnapshot(name)).raw).toEqual(old);
    },
  );

  test("the current version has no mention format, and refuses a saved one", () => {
    const current = populated();
    // Only the template in use is saved.
    expect(current.durable.settings.discordExport).toEqual({ templateId: "mine" });
    const withFormat = { ...current, durable: { ...current.durable,
      settings: { ...current.durable.settings, discordExport: { mode: "id" } } } };
    expect(() => decodeSnapshot(withFormat)).toThrow(/invalid values/);
    // A saved format in version 3 or 4 data must still be a known one.
    const broken = asVersion(current, 4);
    expect(() => decodeSnapshot({ ...broken, durable: { ...broken.durable,
      settings: { ...broken.durable.settings, discordExport: { mode: "loud" } } } })).toThrow(/invalid values/);
  });

  test("keeps styles when the template is edited and saved again", () => {
    const base = populated();
    const saved = changeExport(base, { type: "save-template", create: true,
      template: { id: "styled", name: "Styled", markdown: "{{queue}}", lists: { queue: styled.queue } } });
    if (saved.kind !== "changed") throw new Error(saved.message);
    const edited = changeExport(saved.snapshot, { type: "save-template", create: false,
      template: { id: "styled", name: "Styled", markdown: "Up: {{queue}}", lists: { queue: styled.queue } } });
    if (edited.kind !== "changed") throw new Error(edited.message);
    expect(edited.snapshot.durable.templates.at(-1)?.lists).toEqual({ queue: styled.queue });
  });
});

describe("saving an import", () => {
  const SOURCE = "Now: ann_one\nNext: zed\nWaiting:\n• cat_three\n• new_voice\nHolding:\n• dan";

  function plan(snapshot: Snapshot, mode: ImportMode) {
    const recognition = recognizeAnnouncement(SOURCE, snapshot.durable.directory);
    const first = interpret(recognition, NO_CORRECTIONS, snapshot, mode);
    const accepted = first.issues.filter(({ acceptable }) => acceptable).map(({ key }) => key);
    const result = interpret(recognition, { ...NO_CORRECTIONS, accepted }, snapshot, mode);
    expect(result.issues.filter(isOpen)).toEqual([]);
    let id = 0;
    const planned = planImport(snapshot, [{ queue: snapshot.session.queue }], result, mode, "Imported", () => `i-${id += 1}`);
    if (planned.kind !== "ready") throw new Error(planned.message);
    return planned.change;
  }

  async function stored() {
    const name = crypto.randomUUID();
    const first = await commitWorkspace(name, undefined, { snapshot: populated(), history: [] });
    return { name, first };
  }

  test.each(["template", "queue", "both"] as const)("%s commits as one record that reloads exactly", async (mode) => {
    const { name, first } = await stored();
    const change = plan(first.snapshot, mode);
    const saved = await commitWorkspace(name, first.revision, change);
    expect(await loadWorkspace(name)).toMatchObject({ revision: saved.revision, snapshot: change.snapshot });
    const { session, durable } = change.snapshot;
    expect(session === first.snapshot.session).toBe(mode === "template");
    expect(durable.templates.length).toBe(mode === "queue" ? 1 : 2);
    expect(durable.directory.length).toBe(mode === "template" ? 4 : 6);
    expect(change.history.length).toBe(mode === "template" ? 1 : 0);
  });

  test("a stale Both import saves neither the template nor the queue", async () => {
    const { name, first } = await stored();
    const change = plan(first.snapshot, "both");
    const other = await commitWorkspace(name, first.revision, updateQueue(first.snapshot, [], { type: "advance" }).change!);
    await expect(commitWorkspace(name, first.revision, change)).rejects.toBeInstanceOf(StorageConflict);
    expect(await readSnapshot(name)).toEqual({ revision: other.revision, raw: other.snapshot });
  });

  test("a Both import that cannot be written leaves nothing behind", async () => {
    const { name, first } = await stored();
    const change = plan(first.snapshot, "both");
    // Fails inside the write transaction, after the revision check.
    const unwritable = { ...change.snapshot, extra: () => {} };
    await expect(writeSnapshot(name, first.revision, unwritable)).rejects.toMatchObject({ name: "DataCloneError" });
    expect(await readSnapshot(name)).toEqual({ revision: first.revision, raw: first.snapshot });
    // Fails validation before any write.
    const invalid = { ...change.snapshot, session: { ...change.snapshot.session,
      queue: { active: [{ id: "x", singerId: "missing" }], held: [] } } };
    await expect(commitWorkspace(name, first.revision, { snapshot: invalid, history: [] })).rejects.toThrow(/missing singers/);
    expect(await readSnapshot(name)).toEqual({ revision: first.revision, raw: first.snapshot });
  });
});
