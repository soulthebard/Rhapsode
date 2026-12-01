import { emptySnapshot } from "../domain/model";
import type { SnapshotV3 } from "../domain/model";
import type { UndoEntry } from "../domain/queue";
import { readSnapshot, StorageConflict, writeSnapshot } from "./indexed-db";
import type { Revision } from "./indexed-db";
import { BACKUP_LIMIT, decodeSnapshot, encodeBackup } from "./snapshot";

export type ReadyWorkspace = { kind: "ready"; revision: Revision; snapshot: SnapshotV3; history: readonly UndoEntry[] };

export type Workspace =
  | ReadyWorkspace
  | { kind: "recovery"; revision: Revision; raw: unknown; error: string };

export type Change = { readonly snapshot: SnapshotV3; readonly history: readonly UndoEntry[] };

export async function loadWorkspace(name: string): Promise<Workspace> {
  const { revision, raw } = await readSnapshot(name);
  if (revision === undefined) return { kind: "ready", revision, snapshot: emptySnapshot(), history: [] };
  try {
    return { kind: "ready", revision, snapshot: decodeSnapshot(raw), history: [] };
  } catch (error) {
    return { kind: "recovery", revision, raw, error: error instanceof Error ? error.message : String(error) };
  }
}

/** The saved snapshot, provided it is still the revision this tab is showing. */
export async function readCommitted(name: string, revision: Revision): Promise<SnapshotV3> {
  const stored = await readSnapshot(name);
  if (stored.revision !== revision) throw new StorageConflict();
  return revision === undefined ? emptySnapshot() : decodeSnapshot(stored.raw);
}

export async function commitWorkspace(name: string, revision: Revision, change: Change): Promise<ReadyWorkspace> {
  const snapshot = decodeSnapshot(change.snapshot);
  if (new TextEncoder().encode(encodeBackup(snapshot)).byteLength > BACKUP_LIMIT) {
    throw new Error("Saved data would exceed the 5 MiB backup limit. Export a backup and reduce the data before trying again.");
  }
  const saved = await writeSnapshot(name, revision, snapshot);
  return { kind: "ready", revision: saved, snapshot, history: change.history };
}
