/**
 * The unfinished announcement import. It lives only in memory, so it survives
 * moving around the app and a failed save, and a page reload discards it.
 */
import type { Screen } from "./app-header";
import { carryCorrections, NO_CORRECTIONS, recognizeAnnouncement } from "./domain/announcement-import";
import type { ImportCorrections, ImportMode } from "./domain/announcement-import";
import type { Recognition } from "./domain/announcement-recognition";
import type { Snapshot } from "./domain/model";

export interface ImportDraft {
  readonly stage: "source" | "review";
  readonly mode: ImportMode;
  /** Exactly as pasted. */
  readonly source: string;
  readonly recognized?: Recognition;
  readonly corrections: ImportCorrections;
  /** Left out until the manager types one, so a free name is suggested. */
  readonly templateName?: string;
  /** The saved data the review was last checked against. */
  readonly reviewed?: Snapshot;
  /** Where Cancel returns to. */
  readonly origin: Screen;
  /** Something to say about how the draft got into its present state. */
  readonly note?: string;
}

export const newImportDraft = (mode: ImportMode, origin: Screen): ImportDraft =>
  ({ stage: "source", mode, source: "", corrections: NO_CORRECTIONS, origin });

/** True once leaving would lose something the manager entered. */
export const hasImportWork = (draft: ImportDraft | null): draft is ImportDraft => Boolean(draft?.source.trim());

/** Reads the source and opens the review, keeping corrections whose lines are unchanged. */
export function recognizeDraft(draft: ImportDraft, snapshot: Snapshot): ImportDraft {
  const { directory } = snapshot.durable;
  const recognized = recognizeAnnouncement(draft.source, directory);
  const carried = draft.recognized ?
    carryCorrections(draft.recognized, recognized, draft.corrections, directory) :
    { corrections: draft.corrections, dropped: 0 };
  const { note: _previous, ...rest } = draft;
  const note = carried.dropped === 0 ? undefined :
    `${carried.dropped} earlier ${carried.dropped === 1 ? "correction no longer matches" : "corrections no longer match"} the edited text and ${carried.dropped === 1 ? "was" : "were"} reset. The rest were kept.`;
  return {
    ...rest, stage: "review", recognized, corrections: carried.corrections, reviewed: snapshot,
    ...(note ? { note } : {}),
  };
}
