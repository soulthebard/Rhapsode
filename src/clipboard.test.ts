import "fake-indexeddb/auto";
import { expect, test, vi } from "vitest";
import { copyCommittedAdvance, copyText } from "./clipboard";
import { renderDiscordExport } from "./domain/discord-export";
import { emptySnapshot } from "./domain/model";
import { addToSession, updateQueue } from "./domain/session-actions";
import type { SessionResult } from "./domain/session-actions";
import { commitWorkspace, loadWorkspace } from "./storage/workspace";

function change(result: SessionResult) {
  if (!result.change) throw new Error(result.message);
  return result.change;
}

async function fixture() {
  const name = crypto.randomUUID();
  const first = await commitWorkspace(name, undefined, change(addToSession(emptySnapshot(), [], [
    { entryId: "a", newSingerId: "one", username: "first" },
    { entryId: "b", newSingerId: "two", username: "second" },
    { entryId: "c", newSingerId: "three", username: "third" },
  ])));
  const advanced = change(updateQueue(first.snapshot, first.history, { type: "advance" }));
  return { name, first, advanced };
}

test("Advance & Copy waits for persistence and copies the same text as the resulting preview", async () => {
  const { name, first, advanced } = await fixture();
  const saved = await commitWorkspace(name, first.revision, advanced);
  let finish!: (value: typeof saved) => void;
  const commit = vi.fn(() => new Promise<typeof saved>((resolve) => { finish = resolve; }));
  const show = vi.fn();
  const clipboard = vi.fn(async (text: string) => {
    expect(show).toHaveBeenCalledWith(saved);
    expect(text).toBe(renderDiscordExport(saved.snapshot).text);
    expect(text).toContain("# Now Playing: @second");
    expect(text).toContain("## Next in line: @third");
  });
  const task = copyCommittedAdvance(commit, show, clipboard);
  expect(commit).toHaveBeenCalledTimes(1);
  expect(clipboard).not.toHaveBeenCalled();
  finish(saved);
  expect(await task).toEqual({ kind: "copied" });
  expect(clipboard).toHaveBeenCalledTimes(1);
});

test("a stale save never writes to the clipboard or updates the visible state", async () => {
  const { name, first, advanced } = await fixture();
  await commitWorkspace(name, first.revision, advanced);
  const show = vi.fn();
  const clipboard = vi.fn();
  await expect(copyCommittedAdvance(
    () => commitWorkspace(name, first.revision, advanced), show, clipboard,
  )).rejects.toThrow(/Another tab/);
  expect(show).not.toHaveBeenCalled();
  expect(clipboard).not.toHaveBeenCalled();
});

test("clipboard rejection after commit retains the exact message for a copy-only retry", async () => {
  const { name, first, advanced } = await fixture();
  const commit = vi.fn(() => commitWorkspace(name, first.revision, advanced));
  const deny = vi.fn().mockRejectedValue(new DOMException("Blocked", "NotAllowedError"));
  const failed = await copyCommittedAdvance(commit, vi.fn(), deny);
  expect(failed.kind).toBe("failed");
  if (failed.kind !== "failed") throw new Error("Clipboard unexpectedly succeeded");
  const saved = await loadWorkspace(name);
  expect(saved).toMatchObject({ snapshot: advanced.snapshot });
  const clipboard = vi.fn().mockResolvedValue(undefined);
  expect(await copyText(failed.text, clipboard)).toEqual({ kind: "copied" });
  expect(clipboard).toHaveBeenCalledWith(deny.mock.calls[0]?.[0]);
  expect(commit).toHaveBeenCalledTimes(1);
  expect(await loadWorkspace(name)).toEqual(saved);
});

test("empty output never overwrites the clipboard", async () => {
  const clipboard = vi.fn();
  expect(await copyText(" \n", clipboard)).toMatchObject({ kind: "failed", reason: expect.stringContaining("empty") });
  expect(clipboard).not.toHaveBeenCalled();
});
