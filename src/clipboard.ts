import { renderDiscordExport } from "./domain/discord-export";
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

export async function copyCommittedAdvance(
  commit: () => Promise<ReadyWorkspace>,
  showCommitted: (saved: ReadyWorkspace) => void,
  write: ClipboardWriter,
): Promise<CopyResult> {
  const saved = await commit();
  showCommitted(saved);
  return copyText(renderDiscordExport(saved.snapshot).text, write);
}

export function writeClipboard(text: string): Promise<void> {
  if (!navigator.clipboard?.writeText) return Promise.reject(new Error("Clipboard unavailable."));
  return navigator.clipboard.writeText(text);
}
