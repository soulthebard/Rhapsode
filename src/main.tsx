import { StrictMode, useEffect, useReducer, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { copyCommittedAdvance, copyText, writeClipboard } from "./clipboard";
import type { CopyResult } from "./clipboard";
import { changeDirectory, singerLabel } from "./domain/directory";
import type { DirectoryCommand } from "./domain/directory";
import { changeExport, renderDiscordExport, STANDARD_LIMIT } from "./domain/discord-export";
import type { ExportCommand } from "./domain/discord-export";
import { applyHandoff, createHandoff, hasUnsharedSessionData } from "./domain/handoff";
import { emptySession, emptySnapshot } from "./domain/model";
import type { AddSinger, QueueCommand } from "./domain/queue";
import { parseReadinessDuration, readinessOwner } from "./domain/readiness";
import { addToSession, updateQueue } from "./domain/session-actions";
import { DirectoryPanel } from "./directory-panel";
import { ExportPanel } from "./export-panel";
import { ImportReview, SharePanel } from "./handoff-panel";
import type { SessionShare } from "./handoff-panel";
import { QueuePanel } from "./queue-panel";
import { ReadinessPanel } from "./readiness-panel";
import { StorageConflict } from "./storage/indexed-db";
import type { Revision } from "./storage/indexed-db";
import { encodeSessionFile, encodeSessionLink } from "./storage/session-handoff";
import { BACKUP_LIMIT, decodeBackup, encodeBackup } from "./storage/snapshot";
import { commitWorkspace, loadWorkspace, readCommitted } from "./storage/workspace";
import type { Change, ReadyWorkspace, Workspace } from "./storage/workspace";
import { useIncomingSession } from "./use-incoming-session";
import type { Incoming } from "./use-incoming-session";
import "./styles.css";

const DATABASE = "rhapsode";

type Draft = { change: Change; success: string; onSaved?: () => void; copyAfterSave?: boolean; resetTimer?: boolean };
type Confirmation = { text: string; button: string; draft: Draft };
type CopyRetry = { text: string; advanced: boolean };
type State = {
  workspace: Workspace | null;
  phase: "loading" | "idle" | "reading-backup" | "saving" | "copying" | "sharing" | "read-failed" | "save-failed" | "conflict";
  status: string;
  pending: Confirmation | null;
  retry: Draft | null;
  copyRetry: CopyRetry | null;
  clipboardNotice: string;
};

function describe(error: unknown) {
  if (error instanceof DOMException && error.name === "VersionError") {
    return "This browser database was created by a newer Rhapsode version. Open it with that version to access or export your data.";
  }
  return error instanceof Error ? error.message : String(error);
}

function download(name: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function App() {
  const [state, patch] = useReducer((current: State, changes: Partial<State>): State => ({ ...current, ...changes }), {
    workspace: null, phase: "loading", status: "Loading saved data…", pending: null,
    retry: null, copyRetry: null, clipboardNotice: "",
  });
  const [panel, setPanel] = useState<"queue" | "directory">("queue");
  const [clockGeneration, resetClock] = useReducer((generation: number) => generation + 1, 0);
  const busy = useRef(false);
  const handoff = useIncomingSession();
  const [shared, setShared] = useState<(SessionShare & { revision: Revision }) | null>(null);
  const { workspace, phase, pending, retry, status, copyRetry, clipboardNotice } = state;
  const ready = workspace?.kind === "ready" ? workspace : null;
  const recovery = workspace?.kind === "recovery" ? workspace : null;
  const blocked = phase !== "idle" || pending !== null;
  const announcement = ready ? renderDiscordExport(ready.snapshot) : null;
  const current = ready?.snapshot.session.queue.active[0];
  const currentName = ready?.snapshot.durable.directory.find(({ id }) => id === current?.singerId)?.username;

  function load() {
    return loadWorkspace(DATABASE).then(
      (workspace): Partial<State> => ({
        workspace, phase: "idle",
        status: workspace.kind === "recovery" ? `Saved data could not be opened. ${workspace.error}` :
          workspace.revision === undefined ? "No saved changes yet." : "Loaded saved data.",
      }),
      (error: unknown): Partial<State> => ({
        phase: "read-failed", status: `Could not open local storage. ${describe(error)} Try loading again.`,
      }),
    );
  }

  useEffect(() => {
    let active = true;
    void load().then((result) => { if (active) patch(result); });
    return () => { active = false; };
  }, []);

  async function reload() {
    if (busy.current) return;
    busy.current = true;
    patch({ phase: "loading", status: "Loading saved data…", pending: null, retry: null, copyRetry: null, clipboardNotice: "" });
    try {
      const result = await load();
      if (result.workspace?.kind === "ready") resetClock();
      patch(result);
    } finally {
      busy.current = false;
    }
  }

  function reportCopy(result: CopyResult, advanced: boolean) {
    if (result.kind === "copied") {
      const message = advanced ? "Queue advanced and saved. Discord Markdown copied." : "Discord Markdown copied.";
      patch({ phase: "idle", copyRetry: null, status: message, clipboardNotice: message });
    } else {
      const message = `${advanced ? "Queue advanced and saved. " : ""}Announcement not copied. ${result.reason}`;
      patch({
        phase: "idle", copyRetry: result.text.trim() ? { text: result.text, advanced } : null,
        clipboardNotice: message,
        status: message + (result.text.trim() ? " Retry Copy or select the text below." : " Edit the template and try again."),
      });
    }
  }

  async function save(draft: Draft) {
    if (!workspace || busy.current) return;
    busy.current = true;
    patch({ phase: "saving", status: "Saving locally…", pending: null, retry: null,
      clipboardNotice: draft.copyAfterSave ? "Saving the queue before copying…" : "" });
    try {
      const commit = () => commitWorkspace(DATABASE, workspace.revision, draft.change);
      const showCommitted = (saved: ReadyWorkspace) => {
        if (draft.resetTimer) resetClock();
        patch({
          workspace: saved, copyRetry: null, phase: draft.copyAfterSave ? "copying" : "idle",
          status: draft.copyAfterSave ? "Queue advanced and saved. Copying Discord Markdown…" : `Saved locally. ${draft.success}`,
          clipboardNotice: draft.copyAfterSave ? "Queue saved. Copying…" : "",
        });
        draft.onSaved?.();
      };
      if (draft.copyAfterSave) {
        reportCopy(await copyCommittedAdvance(commit, showCommitted, writeClipboard), true);
      } else showCommitted(await commit());
    } catch (error) {
      const clipboardNotice = draft.copyAfterSave ? "Queue save failed. Announcement not copied." : "";
      if (error instanceof StorageConflict) {
        patch({ phase: "conflict", status: `Change was not saved. ${error.message}`, clipboardNotice });
      } else {
        patch({
          phase: "save-failed", retry: draft, clipboardNotice,
          status: `Change was not saved. ${describe(error)} Retry the save or discard this change.`,
        });
      }
    } finally {
      busy.current = false;
    }
  }

  async function copy(retrying?: CopyRetry) {
    if (!announcement || blocked || busy.current) return;
    busy.current = true;
    patch({ phase: "copying", status: "Copying Discord Markdown…", clipboardNotice: "Copying Discord Markdown…" });
    try {
      reportCopy(await copyText(retrying?.text ?? announcement.text, writeClipboard), retrying?.advanced ?? false);
    } finally {
      busy.current = false;
    }
  }

  /** Runs a share action on the saved session, refusing if another tab has saved since. */
  async function withSavedSession(failure: string, action: (saved: ReturnType<typeof createHandoff>, revision: Revision) => Promise<void>) {
    if (!ready || blocked || busy.current) return;
    busy.current = true;
    setShared(null);
    patch({ phase: "sharing", status: "Reading the saved session…" });
    try {
      const snapshot = await readCommitted(DATABASE, ready.revision);
      await action(createHandoff(snapshot, new Date()), ready.revision);
    } catch (error) {
      if (error instanceof StorageConflict) patch({ phase: "conflict", status: `${failure} ${error.message}` });
      else patch({ phase: "idle", status: `${failure} ${describe(error)}` });
    } finally {
      busy.current = false;
    }
  }

  /** Called directly from a click, so the clipboard sees a fresh user gesture. */
  async function writeSessionLink(link: string, revision: Revision) {
    const result = await copyText(link, writeClipboard);
    const notice = result.kind === "copied" ? "Session link copied." :
      `Session link not copied. ${result.reason} Use Copy link again, or select the link below.`;
    setShared({
      revision, link, notice,
      ...(link.length > STANDARD_LIMIT ? {
        warning: "This link exceeds Discord’s standard 2,000-character message limit. Send a session file instead.",
      } : {}),
    });
    patch({ phase: "idle", status: notice });
  }

  function copySessionLink() {
    void withSavedSession("Session link was not created.", async (session, revision) => {
      const link = await encodeSessionLink(location.href, session);
      if (link) await writeSessionLink(link, revision);
      else {
        const notice = "This session is too long for a link. Download the session file and send that instead.";
        setShared({ revision, link: null, notice });
        patch({ phase: "idle", status: notice });
      }
    });
  }

  async function copySessionLinkAgain(link: string) {
    if (!ready || blocked || busy.current) return;
    busy.current = true;
    patch({ phase: "copying", status: "Copying session link…" });
    try {
      await writeSessionLink(link, ready.revision);
    } finally {
      busy.current = false;
    }
  }

  function downloadSession() {
    void withSavedSession("Session file was not created.", async (session) => {
      download("rhapsode-session.json", encodeSessionFile(session));
      patch({ phase: "idle", status: "Session file created. Anyone who has it can read and import its singers." });
    });
  }

  function importSession(item: Extract<Incoming, { kind: "review" }>) {
    if (!ready || blocked || busy.current) return;
    const result = applyHandoff(ready.snapshot, item.handoff, item.choices, () => crypto.randomUUID());
    if (result.kind === "blocked") {
      patch({ status: "Resolve the identity review before importing." });
      return;
    }
    void save({
      change: result.change, success: "Shared session imported.", resetTimer: true,
      onSaved: () => { handoff.close(item); setPanel("queue"); },
    });
  }

  function queueCommand(command: QueueCommand, copyAfterSave = false) {
    if (!ready || blocked || busy.current) return;
    const result = updateQueue(ready.snapshot, ready.history, command);
    if (result.change) void save({ change: result.change, success: result.message, copyAfterSave });
    else patch({ status: result.message });
  }

  function exportCommand(command: ExportCommand) {
    if (!ready || blocked || busy.current) return;
    const result = changeExport(ready.snapshot, command);
    if (result.kind === "rejected") {
      patch({ status: result.message });
      return;
    }
    const draft = { change: { snapshot: result.snapshot, history: ready.history }, success: "Export settings updated." };
    if (command.type === "delete-template") {
      const name = ready.snapshot.durable.templates.find(({ id }) => id === command.id)?.name;
      patch({ pending: { text: `Delete the template “${name}”? The default queue format will be selected.`, button: "Delete saved template", draft } });
    } else void save(draft);
  }

  function saveDuration(seconds: number) {
    if (!ready || blocked || busy.current) return;
    const readinessDurationMs = parseReadinessDuration(seconds);
    if (readinessDurationMs === undefined) {
      patch({ status: "Choose a whole timer duration between 1 and 3,600 seconds." });
      return;
    }
    const { snapshot, history } = ready;
    const durable = { ...snapshot.durable, settings: { ...snapshot.durable.settings, readinessDurationMs } };
    void save({ change: { snapshot: { ...snapshot, durable }, history }, success: "Readiness duration updated." });
  }

  function add(inputs: readonly AddSinger[], onSaved?: () => void) {
    if (!ready || blocked || busy.current) return;
    const result = addToSession(ready.snapshot, ready.history, inputs);
    if (result.change) void save({ change: result.change, success: result.message, ...(onSaved ? { onSaved } : {}) });
    else patch({ status: result.message });
  }

  function directoryCommand(command: DirectoryCommand) {
    if (!ready || blocked || busy.current) return;
    const result = changeDirectory(ready.snapshot, ready.history, command);
    if (result.kind === "rejected") {
      patch({ status: result.message });
      return;
    }
    const { directory } = ready.snapshot.durable;
    const label = (id: string) => {
      const singer = directory.find((record) => record.id === id);
      return singer ? singerLabel(singer) : id;
    };
    const draft = { change: result, success: "Directory updated." };
    if (command.type === "delete") {
      patch({ pending: { draft, button: "Delete singer", text: `Delete ${label(command.id)} from the directory and remove their queue and casting references?` } });
    } else if (command.type === "merge") {
      patch({ pending: { draft, button: "Merge singers", text: `Merge ${label(command.sourceId)} into ${label(command.targetId)}? One directory record will remain. If both are queued, the earlier active position takes precedence, then the earlier held position.` } });
    } else {
      const previous = directory.find(({ id }) => id === command.id);
      if (previous?.discordUserId && previous.discordUserId !== command.discordUserId.trim()) {
        patch({ pending: { draft, button: "Change Discord ID", text: `Change the Discord ID on ${label(command.id)}? Verify the account before confirming.` } });
      } else void save(draft);
    }
  }

  function newSession() {
    if (!ready || blocked || busy.current) return;
    patch({ pending: {
      text: "Start a new session? This clears the active queue, holding list, performance, and undo history. Your singer directory, catalog, templates, and settings stay saved.",
      button: "Start new session",
      draft: {
        change: { snapshot: { ...ready.snapshot, session: emptySession() }, history: [] },
        success: "New session started.",
        resetTimer: true,
      },
    } });
  }

  function resetRecovery() {
    if (!recovery || blocked || busy.current) return;
    patch({ pending: {
      text: "Replace the unreadable local data with an empty workspace? Export raw recovery data first if you want to keep a copy.",
      button: "Replace with empty workspace",
      draft: { change: { snapshot: emptySnapshot(), history: [] }, success: "Empty workspace created." },
    } });
  }

  async function importBackup(file: File) {
    if (!workspace || blocked || busy.current) return;
    busy.current = true;
    patch({ phase: "reading-backup", status: "Validating backup…" });
    try {
      if (file.size > BACKUP_LIMIT) throw new Error("Choose a backup no larger than 5 MiB.");
      const snapshot = decodeBackup(await file.text());
      const { active, held } = snapshot.session.queue;
      patch({ phase: "idle", status: "Backup validated.", pending: {
        button: "Replace saved data",
        text: `Replace the saved session and directory, catalog, templates, and settings with this backup? It contains ${snapshot.durable.directory.length} directory entries, ${active.length} active, and ${held.length} held.`,
        draft: { change: { snapshot, history: [] }, success: "Backup restored.", resetTimer: true },
      } });
    } catch (error) {
      patch({ phase: "idle", status: `Backup was not restored. ${describe(error)}` });
    } finally {
      busy.current = false;
    }
  }

  function backup() {
    try {
      if (ready) download("rhapsode-backup.json", encodeBackup(ready.snapshot));
      if (recovery) download("rhapsode-recovery.json", JSON.stringify(recovery.raw, null, 2));
    } catch (error) {
      patch({ status: `Could not export saved data. ${describe(error)}` });
    }
  }

  return <main>
    <header>
      <h1>Rhapsode</h1>
      <p className="status" role="status">{status}</p>
    </header>
    {phase === "conflict" || phase === "read-failed" || recovery ?
      <button type="button" disabled={phase === "loading" || phase === "saving"} onClick={() => void reload()}>
        Load latest saved data
      </button> : null}
    {phase === "save-failed" && retry && <div className="actions">
      <button type="button" onClick={() => void save(retry)}>Retry save</button>
      <button type="button" onClick={() => patch({ phase: "idle", retry: null, status: "Unsaved change discarded.", clipboardNotice: "" })}>
        Discard unsaved change
      </button>
    </div>}
    {handoff.incoming && <ImportReview incoming={handoff.incoming} snapshot={ready?.snapshot ?? null}
      disabled={blocked} cancelDisabled={phase === "saving" || phase === "save-failed"} choose={handoff.choose}
      confirm={() => { if (handoff.incoming?.kind === "review") importSession(handoff.incoming); }}
      cancel={() => {
        if (!handoff.incoming) return;
        handoff.close(handoff.incoming);
        if (phase === "idle") patch({ status: "Import closed. Your saved data is unchanged." });
      }} />}
    {copyRetry && <section id="clipboard-recovery" aria-label="Clipboard recovery">
      <textarea aria-label="Announcement to copy manually" className="export-text" readOnly rows={5} value={copyRetry.text} />
    </section>}
    {pending && <section className="confirmation" aria-label="Confirm change">
      <p>{pending.text}</p>
      <div className="actions">
        <button type="button" onClick={() => patch({ pending: null, status: "Change canceled." })}>Cancel</button>
        <button type="button" onClick={() => void save(pending.draft)}>{pending.button}</button>
      </div>
    </section>}
    {workspace && <section className="actions" aria-label="Session and backup">
      {ready && <button type="button" disabled={blocked} onClick={newSession}>New Session</button>}
      {recovery && <button type="button" disabled={blocked} onClick={resetRecovery}>Reset unreadable data</button>}
      <button type="button" onClick={backup}>{recovery ? "Export raw recovery data" : "Export saved backup"}</button>
      <label>Restore JSON backup
        <input type="file" accept=".json,application/json" disabled={blocked}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void importBackup(file);
          }} />
      </label>
    </section>}
    {ready && <SharePanel disabled={blocked} omitsData={hasUnsharedSessionData(ready.snapshot)}
      share={shared && shared.revision === ready.revision ? shared : null}
      copyLink={copySessionLink} copyAgain={(link) => void copySessionLinkAgain(link)}
      downloadFile={downloadSession} importFile={handoff.openFile} />}
    {ready && <>
      <nav className="actions" aria-label="Workspace">
        <button type="button" aria-pressed={panel === "queue"} onClick={() => setPanel("queue")}>Queue</button>
        <button type="button" aria-pressed={panel === "directory"} onClick={() => setPanel("directory")}>Directory</button>
      </nav>
      <fieldset disabled={blocked} className="workspace">
        <div hidden={panel !== "queue"}>
          <QueuePanel snapshot={ready.snapshot} canUndo={ready.history.length > 0}
            add={add} apply={queueCommand} copy={() => void copy()} advanceAndCopy={() => queueCommand({ type: "advance" }, true)}
            clipboardNotice={clipboardNotice} retryCopy={copyRetry ? () => void copy(copyRetry) : undefined}
            preview={announcement && <ExportPanel snapshot={ready.snapshot} message={announcement} apply={exportCommand} />}
            readiness={<ReadinessPanel key={`${clockGeneration}:${readinessOwner(current)}`} current={currentName}
              duration={ready.snapshot.durable.settings.readinessDurationMs} saveDuration={saveDuration} />} />
        </div>
        {panel === "directory" && <DirectoryPanel singers={ready.snapshot.durable.directory} apply={directoryCommand} />}
      </fieldset>
    </>}
  </main>;
}

const root = document.getElementById("root");
if (!root) throw new Error("Rhapsode could not find its app root.");
createRoot(root).render(<StrictMode><App /></StrictMode>);
