import { expect, test } from "vitest";
import { emptySnapshot } from "./model";
import type { QueueCommand } from "./queue";
import { describeAddition, describeQueueChange, survivorAfterRemoval } from "./queue-feedback";
import { addToSession, updateQueue } from "./session-actions";

const rows = (names: string[]) => names.map((username) => ({ entryId: username, newSingerId: `s-${username}`, username }));

test.each<[QueueCommand, string]>([
  [{ type: "advance" }, "Queue advanced. bb is now playing."],
  [{ type: "skip", entryId: "aa" }, "aa moved to the bottom of the queue."],
  [{ type: "hold", entryId: "bb" }, "bb is on hold."],
  [{ type: "boot", entryId: "cc" }, "cc removed from this session. Their directory record is kept."],
  [{ type: "reorder", entryId: "cc", index: 0 }, "cc moved to Now Playing."],
  [{ type: "reorder", entryId: "cc", index: 1 }, "cc moved to queue position 1."],
  [{ type: "correct-username", entryId: "bb", username: "bee" }, "bb corrected to bee."],
])("describes a committed %o", (command, message) => {
  const start = addToSession(emptySnapshot(), [], rows(["aa", "bb", "cc"])).change!;
  const change = updateQueue(start.snapshot, start.history, command).change!;
  expect(describeQueueChange(start.snapshot, change.snapshot, command)).toBe(message);
});

test("describes a return and additions", () => {
  const first = addToSession(emptySnapshot(), [], rows(["aa"])).change!;
  expect(describeAddition(emptySnapshot(), first.snapshot)).toBe("aa added as Now Playing.");
  const second = addToSession(first.snapshot, first.history, rows(["bb"])).change!;
  expect(describeAddition(first.snapshot, second.snapshot)).toBe("bb added at queue position 1.");
  const more = addToSession(second.snapshot, second.history, rows(["cc", "dd"])).change!;
  expect(describeAddition(second.snapshot, more.snapshot)).toBe("2 singers added to the queue.");

  const held = updateQueue(more.snapshot, more.history, { type: "hold", entryId: "bb" }).change!;
  const command: QueueCommand = { type: "return", entryId: "bb", index: 2 };
  const returned = updateQueue(held.snapshot, held.history, command).change!;
  expect(describeQueueChange(held.snapshot, returned.snapshot, command)).toBe("bb returned from hold to queue position 2.");
});

test("chooses the next surviving row, then the previous one", () => {
  expect(survivorAfterRemoval(["a", "b", "c"], "b")).toBe("c");
  expect(survivorAfterRemoval(["a", "b", "c"], "c")).toBe("b");
  expect(survivorAfterRemoval(["a"], "a")).toBeUndefined();
  expect(survivorAfterRemoval(["a"], "z")).toBeUndefined();
});
