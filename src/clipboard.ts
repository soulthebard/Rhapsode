import { effectiveCatalog } from "./domain/catalog";
import { renderCastAnnouncement, renderDiscordExport } from "./domain/discord-export";
import type { ReadyWorkspace } from "./storage/workspace";

type ClipboardWriter = (text: string) => Promise<void>;
export type CopyResult =
  | { kind: "copied" }
  | { kind: "failed"; text: string; reason: string };

export async function copyText(text: string, write: ClipboardWriter): Promise<CopyResult> {
  try {
    if (!text.trim()) return { kind: "failed", text, reason: "The selected template produced an empty message." };
    await write(text);
    return { kind: "copied" };
  } catch {
    return { kind: "failed", text, reason: "Clipboard access was blocked or unavailable." };
  }
}

/** Saves first, shows what was saved, and only then copies text made from the saved data. */
export async function copyCommittedText(
  commit: () => Promise<ReadyWorkspace>,
  showCommitted: (saved: ReadyWorkspace) => void,
  textOf: (saved: ReadyWorkspace) => string,
  write: ClipboardWriter,
): Promise<CopyResult> {
  const saved = await commit();
  showCommitted(saved);
  return copyText(textOf(saved), write);
}

export function copyCommittedAdvance(
  commit: () => Promise<ReadyWorkspace>,
  showCommitted: (saved: ReadyWorkspace) => void,
  write: ClipboardWriter,
): Promise<CopyResult> {
  return copyCommittedText(commit, showCommitted, (saved) => renderDiscordExport(saved.snapshot).text, write);
}

/** The cast announcement of the saved performance. */
export function castTextOf(saved: ReadyWorkspace): string {
  const { session, durable } = saved.snapshot;
  return renderCastAnnouncement(session.performance, effectiveCatalog(durable.catalog), durable.directory).text;
}

export function writeClipboard(text: string): Promise<void> {
  if (!navigator.clipboard?.writeText) return Promise.reject(new Error("Clipboard unavailable."));
  return navigator.clipboard.writeText(text);
}
