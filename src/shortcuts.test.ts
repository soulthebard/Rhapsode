import { expect, test } from "vitest";
import { isQueueUndo } from "./shortcuts";
import type { ShortcutEvent, ShortcutTarget } from "./shortcuts";

const press: ShortcutEvent = {
  key: "z", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false,
  repeat: false, isComposing: false, defaultPrevented: false,
};
const element = (tagName: string, type?: string): ShortcutTarget =>
  ({ tagName, isContentEditable: false, ...(type ? { type } : {}) });

test("Ctrl+Z and Cmd+Z undo from ordinary dashboard controls", () => {
  expect(isQueueUndo(press, element("BUTTON"), true)).toBe(true);
  expect(isQueueUndo({ ...press, ctrlKey: false, metaKey: true, key: "Z" }, element("BODY"), true)).toBe(true);
  expect(isQueueUndo(press, element("INPUT", "radio"), true)).toBe(true);
  expect(isQueueUndo(press, null, true)).toBe(true);
});

test("fields with native Undo keep it", () => {
  for (const target of [
    element("INPUT"), element("INPUT", "text"), element("INPUT", "number"), element("INPUT", "search"),
    element("TEXTAREA"), element("SELECT"), { tagName: "DIV", isContentEditable: true },
  ]) expect(isQueueUndo(press, target, true)).toBe(false);
});

test("other combinations, composition, repeats, and non-operational contexts are ignored", () => {
  const body = element("BODY");
  for (const changed of [
    { ctrlKey: false }, { shiftKey: true }, { altKey: true }, { key: "c" },
    { isComposing: true }, { repeat: true }, { defaultPrevented: true },
  ]) expect(isQueueUndo({ ...press, ...changed }, body, true)).toBe(false);
  expect(isQueueUndo(press, body, false)).toBe(false);
});
