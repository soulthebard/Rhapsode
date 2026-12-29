import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { AddSingersDialog, EMPTY_DRAFT, unfinishedEntries } from "./add-singers";
import type { AddDraft } from "./add-singers";
import { AnnouncementDialog } from "./announcement-preview";
import type { PreviewMode } from "./announcement-preview";
import { AppHeader } from "./app-header";
import type { Screen } from "./app-header";
import { castTextOf, copyCommittedAdvance, copyCommittedText, copyText, writeClipboard } from "./clipboard";
import { CastDialog } from "./cast-dialog";
import { FinalTurnDialog } from "./final-turn-dialog";
import { CatalogScreen } from "./catalog-screen";
import type { CopyResult } from "./clipboard";
import { Dashboard } from "./dashboard";
import type { PerformanceActions } from "./dashboard";
import { DirectoryPanel } from "./directory-panel";
import { usesQueue, usesTemplate } from "./domain/announcement-import";
import type { ImportMode } from "./domain/announcement-import";
import { effectiveCatalog } from "./domain/catalog";
import type { CatalogCommand } from "./domain/catalog";
import { changeDirectory, singerLabel } from "./domain/directory";
import type { DirectoryCommand } from "./domain/directory";
import { changeExport, renderDiscordExport } from "./domain/discord-export";
import type { ExportCommand } from "./domain/discord-export";
import { applyHandoff, createHandoff, hasPerformanceData } from "./domain/handoff";
import { castSingerIds } from "./domain/performance";
import type { CastEdit } from "./domain/performance";
import { emptySession, emptySnapshot } from "./domain/model";
import type { Settings, Singer, Snapshot, ThemeSettings } from "./domain/model";
import type { AddSinger, FinalTurnDecision, QueueCommand, UndoEntry } from "./domain/queue";
import { describeAddition, describeQueueChange } from "./domain/queue-feedback";
import { parseReadinessDuration, readinessOwner } from "./domain/readiness";
import {
  addToSession, chooseSolo, chooseSong, commitCast, removeSong, resetPerformanceCounts, turnForecast, updateCatalog, updateQueue,
} from "./domain/session-actions";
import type { SessionResult } from "./domain/session-actions";
import { sessionPlace, sessionSummary } from "./domain/session-place";
import { ExportPanel } from "./export-panel";
import type { ExportNotice } from "./export-panel";
import { ImportReview, PREPARING, ShareSurface } from "./handoff-panel";
import type { ShareState } from "./handoff-panel";
import { hasImportWork, newImportDraft } from "./import-draft";
import type { ImportDraft } from "./import-draft";
import { ImportScreen } from "./import-screen";
import { ReadinessAnnouncer, ReadinessPanel } from "./readiness-panel";
import { SettingsScreen } from "./settings-screen";
import { assignedAccent } from "./domain/palette-library";
import { PresentationContext, SectionColorContext } from "./wheel/section-colors";
import type { AssignedAccent } from "./wheel/section-colors";
import { isQueueUndo } from "./shortcuts";
import { StorageConflict } from "./storage/indexed-db";
import type { Revision } from "./storage/indexed-db";
import { encodeSessionFile, encodeSessionLink } from "./storage/session-handoff";
import { BACKUP_LIMIT, decodeBackup, encodeBackup } from "./storage/snapshot";
import { commitWorkspace, loadWorkspace, readCommitted } from "./storage/workspace";
import type { Change, ReadyWorkspace, Workspace } from "./storage/workspace";
import { TemplateScreen } from "./template-screen";
import { useAppliedTheme } from "./theme-style";
import { Dialog } from "./ui/dialog";
import { Note } from "./ui/feedback";
import type { Tone } from "./ui/feedback";
import { ToastRegion } from "./ui/toast";
import type { ToastMessage } from "./ui/toast";
import { useIncomingSession } from "./use-incoming-session";
import type { Incoming } from "./use-incoming-session";
import { usePreviewPreference } from "./use-preview-preference";
import { useReadiness } from "./use-readiness";

/** Who the final-turn question names. The next singer is the one that removing this singer would actually bring up. */
function finalTurnNames(snapshot: Snapshot, history: readonly UndoEntry[]) {
  const username = (singerId: string | undefined) => snapshot.durable.directory.find(({ id }) => id === singerId)?.username;
  const after = updateQueue(snapshot, history, { type: "advance", decision: "remove" }).change?.snapshot;
  const { joining, everyoneWaiting } = turnForecast(snapshot);
  return {
    username: username(snapshot.session.queue.active[0]?.singerId) ?? "This singer",
    nextUsername: username(after?.session.queue.active[0]?.singerId),
    // When everyone waiting sang, one of them is up next, so there is no separate group moving behind.
    alsoMoving: everyoneWaiting ? [] : joining.map((id) => username(id) ?? "a singer"),
  };
}

const DATABASE = "rhapsode";
const SUCCESS_MS = 2500;

type Notice = {
  readonly tone: Tone;
  readonly text: string;
  /** Offers Undo only while this is still the history that Undo would act on. */
  readonly undoFor?: readonly UndoEntry[];
};

type Draft = {
  change: Change;
  success: string | ((saved: ReadyWorkspace) => string);
  /** A queue change, whose notice offers Undo. */
  undoable?: boolean;
  /** Controls to focus after the change is on screen; the first usable one wins. */
  focus?: readonly string[];
  onSaved?: (saved: ReadyWorkspace, message: string) => void;
  copyAfterSave?: boolean;
  /** Copies the cast announcement of what was saved, instead of the queue announcement. */
  copyCast?: boolean;
  resetTimer?: boolean;
};
type Confirmation = { title: string; text: string; button: string; draft: Draft };
type CopyRetry = { text: string; advanced: boolean; subject: "announcement" | "cast" };
type State = {
  workspace: Workspace | null;
  phase: "loading" | "idle" | "reading-backup" | "saving" | "copying" | "sharing" | "read-failed" | "save-failed" | "conflict";
  /** A failure that needs the manager before work can continue. */
  problem: string;
  pending: Confirmation | null;
  retry: Draft | null;
  copyRetry: CopyRetry | null;
  notice: Notice | null;
  exportNotice: ExportNotice | null;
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

/** Focuses the first listed target that exists and can take focus. */
function focusTarget(ids: readonly string[]) {
  for (const id of ids) {
    const element = document.querySelector<HTMLElement>(`[data-focus="${CSS.escape(id)}"]`);
    if (!element || element.matches(":disabled") || element.getClientRects().length === 0) continue;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "nearest" });
    return;
  }
}

const INITIAL: State = {
  workspace: null, phase: "loading", problem: "", pending: null,
  retry: null, copyRetry: null, notice: null, exportNotice: null,
};

export function App() {
  const [state, patch] = useReducer((current: State, changes: Partial<State>): State => ({ ...current, ...changes }), INITIAL);
  const { workspace, phase, problem, pending, retry, copyRetry, notice, exportNotice } = state;
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [visited, setVisited] = useState<ReadonlySet<Screen>>(new Set(["dashboard"]));
  const [clockGeneration, resetClock] = useReducer((generation: number) => generation + 1, 0);
  const [focusRequest, setFocusRequest] = useState<{ ids: readonly string[] } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [castOpen, setCastOpen] = useState(false);
  /** Asking what to do with a marked singer, for Advance or for Advance & Copy. */
  const [finalPrompt, setFinalPrompt] = useState<{ readonly copy: boolean } | null>(null);
  const [holdingOpen, setHoldingOpen] = useState(true);
  const [addDraft, setAddDraft] = useState<AddDraft>(EMPTY_DRAFT);
  const [addResult, setAddResult] = useState("");
  const [previewMode, setPreviewMode] = useState<PreviewMode>("rendered");
  const [previewCollapsed, choosePreviewCollapsed] = usePreviewPreference();
  const [expanded, setExpanded] = useState<"live" | "failed" | null>(null);
  /** The failed-copy view has its own view switch, opening on the exact text. */
  const [failedMode, setFailedMode] = useState<PreviewMode>("exact");
  const [share, setShare] = useState<(ShareState & { anchor: HTMLElement }) | null>(null);
  const [reviewPaused, setReviewPaused] = useState<number | null>(null);
  const [importNotice, setImportNotice] = useState<ExportNotice | null>(null);
  const [reveal, setReveal] = useState<{ singerId: string; key: number } | null>(null);
  /** Kept outside the screens, so leaving the importer or reloading saved data does not lose it. */
  const [importDraft, setImportDraft] = useState<ImportDraft | null>(null);
  const [discardingImport, setDiscardingImport] = useState(false);
  const [templateDirty, setTemplateDirty] = useState(false);
  /** Remounts the template editor when an import deliberately discards its unsaved edits. */
  const [templateEpoch, renewTemplateEditor] = useReducer((epoch: number) => epoch + 1, 0);
  const busy = useRef(false);
  /** What each undo step did, for the Undo button's description. */
  const undoLabels = useRef(new WeakMap<UndoEntry, string>());
  const sessionFile = useRef<HTMLInputElement>(null);
  const handoff = useIncomingSession();

  const ready = workspace?.kind === "ready" ? workspace : null;
  const recovery = workspace?.kind === "recovery" ? workspace : null;
  const blocked = phase !== "idle" || pending !== null;
  /** Stopped until the manager resolves a problem. A save in progress is only guarded, so focus is kept. */
  const locked = phase === "conflict" || phase === "save-failed" || phase === "read-failed" || phase === "reading-backup";
  const announcement = ready ? renderDiscordExport(ready.snapshot) : null;
  const current = ready?.snapshot.session.queue.active[0];
  const currentSinger = ready?.snapshot.durable.directory.find(({ id }) => id === current?.singerId);
  const readiness = useReadiness(`${clockGeneration}:${readinessOwner(current)}`,
    ready?.snapshot.durable.settings.readinessDurationMs ?? 120_000, currentSinger !== undefined);

  // Adaptive follows the committed performance only. A browsed, filtered or hovered song and an unconfirmed wheel
  // result are not in the saved session, so they cannot change the theme.
  const performance = ready?.snapshot.session.performance;
  const performedSongId = performance && performance.mode !== "unspecified" ? performance.songId : undefined;
  const durableCatalog = ready?.snapshot.durable.catalog;
  const themeSections = useMemo(
    () => effectiveCatalog(durableCatalog).sagas.map(({ id, title, official }) => ({ id, title, official })),
    [durableCatalog],
  );
  const themeSection = useMemo(
    () => performedSongId ? effectiveCatalog(durableCatalog).song(performedSongId)?.sagaId : undefined,
    [performedSongId, durableCatalog],
  );
  const [wheelFullscreen, setWheelFullscreen] = useState(false);
  const savedTheme = ready?.snapshot.durable.settings.theme;
  const effectiveTheme = useAppliedTheme(savedTheme, themeSection, wheelFullscreen ? "fullscreen" : "normal");
  const assignedColor = useCallback<AssignedAccent>((sectionId) => savedTheme ? assignedAccent(savedTheme, sectionId) : undefined, [savedTheme]);

  function load() {
    return loadWorkspace(DATABASE).then(
      (workspace): Partial<State> => ({
        workspace, phase: "idle",
        problem: workspace.kind === "recovery" ? `Saved data could not be opened. ${workspace.error}` : "",
      }),
      (error: unknown): Partial<State> => ({
        phase: "read-failed", problem: `Could not open local storage. ${describe(error)} Try loading again.`,
      }),
    );
  }

  useEffect(() => {
    let active = true;
    void load().then((result) => { if (active) patch(result); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (focusRequest) focusTarget(focusRequest.ids);
  }, [focusRequest]);

  // Ordinary success messages in the announcement panel clear themselves. Failures stay. The queue's confirmations are
  // toasts, which run their own countdown.
  useEffect(() => {
    if (exportNotice?.tone !== "success") return;
    const timeout = window.setTimeout(() => patch({ exportNotice: null }), SUCCESS_MS);
    return () => window.clearTimeout(timeout);
  }, [exportNotice]);

  async function reload() {
    if (busy.current) return;
    busy.current = true;
    patch({ phase: "loading", problem: "", pending: null, retry: null, copyRetry: null, notice: null, exportNotice: null });
    setShare(null);
    setAddOpen(false);
    setExpanded(null);
    try {
      const result = await load();
      if (result.workspace?.kind === "ready") resetClock();
      patch(result);
    } finally {
      busy.current = false;
    }
  }

  function reportCopy(result: CopyResult, advanced: boolean, retried: boolean, keepFocus = false, subject: CopyRetry["subject"] = "announcement") {
    const cast = subject === "cast";
    if (result.kind === "copied") {
      const text = cast ? (retried ? "Saved cast copied." : advanced ? "Cast saved and copied." : "Cast copied.") :
        retried ? "Saved announcement copied. Queue unchanged." :
        advanced ? "Queue advanced and announcement copied." : "Announcement copied.";
      patch({ phase: "idle", copyRetry: null, exportNotice: { tone: "success", text } });
      // The retry button leaves with the failure, so focus moves to the ordinary Copy button.
      if (retried && !keepFocus) setFocusRequest({ ids: [cast ? "performance-group" : "action-copy"] });
      return;
    }
    const retryable = Boolean(result.text.trim());
    const headline = cast ? (advanced ? "Cast saved. Clipboard copy failed." : "Clipboard copy failed.") :
      advanced ? "Queue advanced. Clipboard copy failed." : "Clipboard copy failed. Queue unchanged.";
    patch({
      phase: "idle", copyRetry: retryable ? { text: result.text, advanced, subject } : null,
      exportNotice: {
        tone: "error",
        text: `${headline} ${result.reason}${retryable ? "" : " Edit the template and try again."}`,
      },
    });
  }

  async function save(draft: Draft) {
    if (!workspace || busy.current) return;
    busy.current = true;
    const hadRetry = copyRetry !== null;
    const copying = draft.copyAfterSave === true || draft.copyCast === true;
    patch({
      phase: "saving", problem: "", pending: null, retry: null,
      exportNotice: copying ? { tone: "info", text: draft.copyCast ? "Saving the cast before copying…" : "Saving the queue before copying…" } : exportNotice,
    });
    try {
      const commit = () => commitWorkspace(DATABASE, workspace.revision, draft.change);
      const showCommitted = (saved: ReadyWorkspace) => {
        if (draft.resetTimer) resetClock();
        const message = typeof draft.success === "string" ? draft.success : draft.success(saved);
        const step = saved.history.at(-1);
        if (draft.undoable && step && !undoLabels.current.has(step)) undoLabels.current.set(step, message);
        patch({
          workspace: saved, copyRetry: null, phase: copying ? "copying" : "idle",
          notice: { tone: "success", text: message, ...(draft.undoable ? { undoFor: saved.history } : {}) },
          // Any saved change retires an earlier failed copy, so say that it can no longer be retried.
          exportNotice: copying ? { tone: "info", text: draft.copyCast ? "Cast saved. Copying…" : "Queue saved. Copying…" } : hadRetry ? {
            tone: "warning",
            text: "The saved session changed, so the earlier failed copy can no longer be retried. Copy now copies the current announcement.",
          } : null,
        });
        if (draft.focus) setFocusRequest({ ids: draft.focus });
        draft.onSaved?.(saved, message);
      };
      if (draft.copyCast) {
        reportCopy(await copyCommittedText(commit, showCommitted, castTextOf, writeClipboard), true, false, false, "cast");
      } else if (draft.copyAfterSave) {
        reportCopy(await copyCommittedAdvance(commit, showCommitted, writeClipboard), true, false);
      } else showCommitted(await commit());
    } catch (error) {
      const exportFailure: ExportNotice | null = copying ?
        { tone: "error", text: draft.copyCast ? "Cast could not be saved. Nothing was copied." : "Queue could not be saved. Nothing was copied." } : exportNotice;
      setAddOpen(false);
      setCastOpen(false);
      // An earlier success message would read as though this change had worked.
      if (error instanceof StorageConflict) {
        patch({ phase: "conflict", problem: `Change was not saved. ${error.message}`, exportNotice: exportFailure, notice: null });
      } else {
        patch({
          phase: "save-failed", retry: draft, exportNotice: exportFailure, notice: null,
          problem: `Change was not saved. ${describe(error)} Retry the save or discard this change.`,
        });
      }
    } finally {
      busy.current = false;
    }
  }

  async function copy(retrying?: CopyRetry, keepFocus = false) {
    if (!announcement || blocked || busy.current) return;
    busy.current = true;
    patch({ phase: "copying", exportNotice: { tone: "info", text: "Copying…" } });
    try {
      reportCopy(await copyText(retrying?.text ?? announcement.text, writeClipboard),
        retrying?.advanced ?? false, retrying !== undefined, keepFocus, retrying?.subject);
    } finally {
      busy.current = false;
    }
  }

  const report = (tone: Tone, text: string) => patch({ notice: { tone, text } });

  function queueCommand(command: QueueCommand, focus?: readonly string[], copyAfterSave = false): string | undefined {
    if (!ready || blocked || busy.current) return "Wait for the current change to finish.";
    const result = updateQueue(ready.snapshot, ready.history, command);
    if (!result.change) {
      report(command.type === "advance" || result.message === "Queue order is unchanged." ? "info" : "error", result.message);
      return result.message === "Queue order is unchanged." ? undefined : result.message;
    }
    const { snapshot } = result.change;
    // Finishing a song for the only singer keeps them Now Playing, so the timer would otherwise carry on.
    const finishedSong = command.type === "advance" &&
      snapshot.session.queue.active[0]?.id === ready.snapshot.session.queue.active[0]?.id;
    void save({
      change: result.change, success: describeQueueChange(ready.snapshot, snapshot, command, ready.history.at(-1)), copyAfterSave,
      ...(finishedSong ? { resetTimer: true } : {}),
      undoable: command.type !== "undo", ...(focus ? { focus } : {}),
    });
    return undefined;
  }

  /** Advance and Advance & Copy ask first when the current singer is marked for removal. */
  function requestAdvance(copy: boolean) {
    if (!ready || blocked || busy.current) return;
    if (ready.snapshot.session.queue.active[0]?.finalTurn) {
      setFinalPrompt({ copy });
      return;
    }
    queueCommand({ type: "advance" }, [copy ? "action-advance-copy" : "action-advance"], copy);
  }

  function confirmAdvance(decision: FinalTurnDecision) {
    const copy = finalPrompt?.copy ?? false;
    setFinalPrompt(null);
    queueCommand({ type: "advance", decision }, [copy ? "action-advance-copy" : "action-advance", "add-singer"], copy);
  }

  function undo(focus?: readonly string[]) {
    if (ready?.history.length) queueCommand({ type: "undo" }, focus);
  }

  function add(inputs: readonly AddSinger[], after: (saved: Snapshot) => AddDraft) {
    if (!ready || blocked || busy.current) return;
    const result = addToSession(ready.snapshot, ready.history, inputs);
    if (!result.change) {
      setAddResult(result.message);
      return;
    }
    const before = ready.snapshot;
    setAddResult("");
    void save({
      change: result.change, undoable: true,
      success: (saved) => describeAddition(before, saved.snapshot),
      onSaved: (saved, message) => {
        const remaining = after(saved.snapshot);
        setAddDraft(remaining);
        setAddResult(message);
        // A finished list closes the surface; single entry stays open for the next name.
        if (remaining.mode === "several" && !remaining.text) {
          setAddOpen(false);
          setFocusRequest({ ids: ["add-singer"] });
        }
      },
    });
  }

  function exportCommand(command: ExportCommand): string | undefined {
    if (!ready || blocked || busy.current) return "Wait for the current change to finish.";
    const result = changeExport(ready.snapshot, command);
    if (result.kind === "rejected") return result.message;
    const draft = { change: { snapshot: result.snapshot, history: ready.history }, success: "Export settings saved." };
    if (command.type === "delete-template") {
      const name = ready.snapshot.durable.templates.find(({ id }) => id === command.id)?.name;
      patch({ pending: {
        title: "Delete this template?", button: "Delete saved template", draft,
        text: `Delete the template “${name}”? The default queue format will be selected. This cannot be undone.`,
      } });
    } else void save(draft);
    return undefined;
  }

  function saveSettings(settings: Partial<Pick<Settings, "readinessDurationMs" | "theme" | "holdReturn" | "groupRotation" | "wheelSkip">>, success: string) {
    if (!ready || blocked || busy.current) return;
    const { snapshot, history } = ready;
    const durable = { ...snapshot.durable, settings: { ...snapshot.durable.settings, ...settings } };
    void save({ change: { snapshot: { ...snapshot, durable }, history }, success });
  }

  const saveTheme = (theme: ThemeSettings) => saveSettings({ theme }, "Color theme saved.");

  /** The header's sun and moon: the opposite of what shows now, saved as an explicit choice. System returns in Settings. */
  function toggleAppearance() {
    if (!ready) return;
    const next = effectiveTheme.appearance === "dark" ? "light" : "dark";
    saveSettings({ theme: { ...ready.snapshot.durable.settings.theme, appearance: next } }, `${next === "dark" ? "Dark" : "Light"} appearance saved.`);
  }

  function saveDuration(seconds: number) {
    const readinessDurationMs = parseReadinessDuration(seconds);
    if (readinessDurationMs === undefined) report("error", "Choose a whole timer duration between 1 and 3,600 seconds.");
    else saveSettings({ readinessDurationMs }, "Readiness duration saved.");
  }

  /** Returns why a change was refused, for the directory to show beside its form. */
  function directoryCommand(command: DirectoryCommand): string | undefined {
    if (!ready || blocked || busy.current) return "Wait for the current change to finish.";
    const result = changeDirectory(ready.snapshot, ready.history, command);
    if (result.kind === "rejected") return result.message;
    const { directory } = ready.snapshot.durable;
    const label = (id: string) => {
      const singer = directory.find((record) => record.id === id);
      return singer ? singerLabel(singer) : id;
    };
    const draft = { change: result, success: command.type === "edit" && command.confirmed ? "Singer updated." : "Directory updated." };
    const confirm = (title: string, button: string, text: string) => patch({ pending: { title, button, text, draft } });
    if (command.type === "delete") {
      const { queue, performance } = ready.snapshot.session;
      const place = sessionPlace(queue, command.id);
      // Name only what deleting this record actually changes.
      const effects = [
        place?.where === "current" ? "They are Now Playing and will be removed from this session." :
          place?.where === "waiting" ? "They are waiting and will be removed from the queue." :
          place?.where === "held" ? "They are on hold and will be removed from Holding." : "They are not in the current session.",
        castSingerIds(performance).includes(command.id) ? "They are removed from the cast." : "",
      ].filter(Boolean).join(" ");
      confirm("Delete this singer?", "Delete singer",
        `Delete ${label(command.id)} from the directory? ${effects} Undo cannot restore the record.`);
    } else if (command.type === "merge") {
      confirm("Merge these singers?", "Merge singers",
        `Merge ${label(command.sourceId)} into ${label(command.targetId)}? One directory record will remain. If both are queued, the earlier active position takes precedence, then the earlier held position. A merge cannot be undone.`);
    } else if (command.type === "register") {
      const added = result.snapshot.durable.directory.at(-1);
      void save({ ...draft, success: `${added?.username ?? "The singer"} is saved in the directory. The queue is unchanged.` });
    } else {
      const previous = directory.find(({ id }) => id === command.id);
      if (previous?.discordUserId && previous.discordUserId !== command.discordUserId.trim() && !command.confirmed) {
        confirm("Change this Discord ID?", "Change Discord ID",
          `Change the Discord ID on ${label(command.id)}? Verify the account before confirming.`);
      } else void save(draft);
    }
    return undefined;
  }

  /** Song, mode, and catalog changes save on their own. They are not queue steps, so Undo does not offer them. */
  function runSession(result: SessionResult, focus?: readonly string[]): string | undefined {
    if (!ready || blocked || busy.current) return "Wait for the current change to finish.";
    if (!result.change) {
      report("info", result.message);
      return result.message;
    }
    void save({ change: result.change, success: result.message, ...(focus ? { focus } : {}) });
    return undefined;
  }

  function saveCastFromDialog(edit: CastEdit, newSingers: readonly Singer[]): string | undefined {
    if (!ready || blocked || busy.current) return "Wait for the current change to finish.";
    const result = commitCast(ready.snapshot, ready.history, edit, newSingers);
    if (!result.change) return result.message;
    void save({
      change: result.change, success: "Cast saved.", copyCast: true, focus: ["performance-group", "performance-title"],
      onSaved: () => setCastOpen(false),
    });
    return undefined;
  }

  const catalog = useMemo(() => effectiveCatalog(ready?.snapshot.durable.catalog), [ready?.snapshot.durable.catalog]);
  const performanceActions: PerformanceActions = {
    catalog, disabled: blocked, locked,
    saveWheelSkip: (wheelSkip) => saveSettings({ wheelSkip }, "Wheel skip choice saved."),
    choose: (songId) => { if (ready) runSession(chooseSong(ready.snapshot, ready.history, songId), ["performance-title", "performance"]); },
    clearSong: () => { if (ready) runSession(removeSong(ready.snapshot, ready.history), ["performance-song", "performance"]); },
    selectSolo: () => { if (ready) runSession(chooseSolo(ready.snapshot, ready.history), ["performance-solo"]); },
    openCast: () => { if (!blocked) setCastOpen(true); },
  };

  function catalogCommand(command: CatalogCommand): string | undefined {
    if (!ready) return "Wait for the current change to finish.";
    const result = updateCatalog(ready.snapshot, ready.history, command);
    if (!result.change) return result.message;
    return runSession(result);
  }

  function newSession() {
    if (!ready || blocked || busy.current) return;
    const extra = hasPerformanceData(ready.snapshot) ? " The selected song, its cast, and the completed-song history are cleared too." : "";
    patch({ pending: {
      title: "Start a new session?", button: "Start new session",
      text: `This clears Now Playing, the waiting list, Holding, and Undo history.${extra} Your singer directory, catalog, templates, and settings stay saved.`,
      draft: {
        change: { snapshot: { ...ready.snapshot, session: emptySession() }, history: [] },
        success: "New session started.", resetTimer: true, focus: ["add-singer"],
        onSaved: () => { setAddDraft(EMPTY_DRAFT); setAddResult(""); setScreen("dashboard"); },
      },
    } });
  }

  /**
   * Removes everyone from this session in one change. The confirmation says how many singers that is, and the change
   * is built before asking, so what is confirmed is exactly what is saved, with the same revision and failure rules as
   * any other save. Undo restores it as one step.
   */
  function clearQueue() {
    if (!ready || blocked || busy.current) return;
    const { active, held } = ready.snapshot.session.queue;
    const count = active.length + held.length;
    if (count === 0) return;
    const result = updateQueue(ready.snapshot, ready.history, { type: "clear-queue" });
    if (!result.change) return;
    const parts = [
      active.length > 0 ? "Now Playing" : "", active.length > 1 ? `${active.length - 1} waiting` : "", held.length > 0 ? `${held.length} on hold` : "",
    ].filter(Boolean);
    const extra = ready.snapshot.session.performance.mode === "unspecified" ? "" : " The selected song and its cast are cleared, and the readiness timer stops.";
    patch({ pending: {
      title: "Clear the queue?", button: "Clear queue",
      text: `This removes ${count} ${count === 1 ? "singer" : "singers"} from this session (${parts.join(", ")}).${extra} ` +
        "Your singer directory, with its aliases and Discord IDs, the completed-song history, templates, catalog, and settings stay saved. You can undo this until the page is reloaded or closed, under the usual Undo rules.",
      draft: {
        change: result.change, success: describeQueueChange(ready.snapshot, result.change.snapshot, { type: "clear-queue" }),
        undoable: true, resetTimer: true, focus: ["add-singer"],
      },
    } });
  }

  /** Starts the songs-performed count again. Like Clear queue, what is confirmed is exactly what is saved. */
  function resetCounts() {
    if (!ready || blocked || busy.current) return;
    const result = resetPerformanceCounts(ready.snapshot, ready.history);
    if (!result.change) return;
    const count = ready.snapshot.session.performedSongIds.length;
    patch({ pending: {
      title: "Reset performance counts?", button: "Reset counts",
      text: `This sets the songs performed this session from ${count} back to 0, so the wheel no longer treats them as already performed. ` +
        "The queue, Holding, the selected song and cast, your singer directory, catalog, templates, and settings are not changed. " +
        "The completed songs stay in your saved data. You can undo this until the page is reloaded or closed, under the usual Undo rules.",
      draft: { change: result.change, success: result.message, undoable: true, focus: ["queue-options"] },
    } });
  }

  function resetRecovery() {
    if (!recovery || blocked || busy.current) return;
    patch({ pending: {
      title: "Replace the unreadable data?", button: "Replace with empty workspace",
      text: "Replace the unreadable local data with an empty workspace? Export raw recovery data first if you want to keep a copy.",
      draft: { change: { snapshot: emptySnapshot(), history: [] }, success: "Empty workspace created." },
    } });
  }

  async function importBackup(file: File) {
    if (!workspace || blocked || busy.current) return;
    busy.current = true;
    patch({ phase: "reading-backup", notice: { tone: "info", text: "Validating backup…" } });
    try {
      if (file.size > BACKUP_LIMIT) throw new Error("Choose a backup no larger than 5 MiB.");
      const snapshot = decodeBackup(await file.text());
      const { current: restored, waiting, held } = sessionSummary(snapshot);
      patch({ phase: "idle", notice: { tone: "info", text: "Backup validated." }, pending: {
        title: "Restore this backup?", button: "Replace saved data",
        text: `Replace the saved session and directory, catalog, templates, and settings with this backup? It contains ${snapshot.durable.directory.length} directory entries. Its session has ${restored ? `${restored} Now Playing` : "no current singer"}, ${waiting} waiting, and ${held} on hold.`,
        draft: {
          change: { snapshot, history: [] }, success: "Backup restored.", resetTimer: true,
          onSaved: () => { setAddDraft(EMPTY_DRAFT); setAddResult(""); },
        },
      } });
    } catch (error) {
      patch({ phase: "idle", notice: { tone: "error", text: `Backup was not restored. ${describe(error)}` } });
    } finally {
      busy.current = false;
    }
  }

  function backup() {
    try {
      if (ready) download("rhapsode-backup.json", encodeBackup(ready.snapshot));
      if (recovery) download("rhapsode-recovery.json", JSON.stringify(recovery.raw, null, 2));
    } catch (error) {
      report("error", `Could not export saved data. ${describe(error)}`);
    }
  }

  /** Runs a share action on the saved session, refusing if another tab has saved since. */
  async function withSavedSession(
    failure: string, fail: (message: string) => void,
    action: (session: ReturnType<typeof createHandoff>, snapshot: Snapshot, revision: Revision) => Promise<void> | void,
  ) {
    if (!ready || blocked || busy.current) return;
    busy.current = true;
    patch({ phase: "sharing" });
    try {
      const snapshot = await readCommitted(DATABASE, ready.revision);
      await action(createHandoff(snapshot, new Date()), snapshot, ready.revision);
      patch({ phase: "idle" });
    } catch (error) {
      if (error instanceof StorageConflict) {
        setShare(null);
        patch({ phase: "conflict", problem: `${failure} ${error.message}` });
      } else {
        patch({ phase: "idle" });
        fail(`${failure} ${describe(error)}`);
      }
    } finally {
      busy.current = false;
    }
  }

  const updateShare = (changes: Partial<ShareState>) => setShare((open) => open && { ...open, ...changes });

  /** Generates the snapshot once. It stays unchanged until the manager asks for a new one. */
  function prepareShare() {
    updateShare(PREPARING);
    void withSavedSession("Session link was not created.", (message) => updateShare({ problem: message }),
      async (session, snapshot, revision) => {
        const link = await encodeSessionLink(location.href, session);
        const [first] = session.queue.active;
        updateShare({ data: {
          revision, link: link ?? null, createdAt: session.createdAt, current: first?.username,
          waiting: Math.max(0, snapshot.session.queue.active.length - 1), held: snapshot.session.queue.held.length,
        } });
      });
  }

  function openShare(anchor: HTMLElement) {
    if (share) {
      setShare(null);
      return;
    }
    if (!ready || blocked || busy.current) return;
    setShare({ ...PREPARING, anchor });
    prepareShare();
  }

  /** Called directly from a click, so the clipboard sees a fresh user gesture. */
  async function copySessionLink(link: string) {
    const result = await copyText(link, writeClipboard);
    updateShare({ notice: result.kind === "copied" ?
      { tone: "success", text: "Session link copied." } :
      { tone: "error", text: `Session link not copied. ${result.reason} Try again, or select the link and copy it.` } });
  }

  function downloadSession(from: "share" | "menu" | "import") {
    const say = (tone: Tone, text: string) => {
      if (from === "share") updateShare({ notice: { tone, text } });
      else if (from === "import") setImportNotice({ tone, text });
      else report(tone, text);
    };
    void withSavedSession("Session file was not created.", (message) => say("error", message), (session) => {
      download("rhapsode-session.json", encodeSessionFile(session));
      say("success", "Session file download started. Anyone who has the file can read and import its singers.");
    });
  }

  function importSession(item: Extract<Incoming, { kind: "review" }>) {
    if (!ready || blocked || busy.current) return;
    const result = applyHandoff(ready.snapshot, item.handoff, item.choices, () => crypto.randomUUID());
    if (result.kind === "blocked") {
      report("error", "Resolve the identity review before importing.");
      return;
    }
    if (result.kind === "catalog-conflict") {
      report("error", "The shared song or its roles conflict with your catalog, so nothing was imported. Ask for a fresh session file.");
      return;
    }
    void save({
      change: result.change, resetTimer: true,
      success: "Shared session imported. The readiness timer is inactive and Undo history is empty.",
      focus: ["now-playing"],
      onSaved: () => {
        handoff.close(item);
        setScreen("dashboard");
        setAddDraft(EMPTY_DRAFT);
        setAddResult("");
      },
    });
  }

  function cancelImport() {
    const item = handoff.incoming;
    if (!item) return;
    handoff.close(item);
    setReviewPaused(null);
    if (phase === "idle") report("info", "Import canceled. Your saved data is unchanged.");
    // A link has no control to return to, so focus goes to the dashboard.
    if (item.hash !== undefined) setFocusRequest({ ids: ["now-playing", "screen-heading"] });
  }

  function navigate(next: Screen, target?: string) {
    setShare(null);
    setScreen(next);
    setVisited((seen) => seen.has(next) ? seen : new Set([...seen, next]));
    if (next !== screen) patch({ notice: null });
    setFocusRequest({ ids: [target ?? (next === "dashboard" ? "now-playing" : "screen-heading")] });
  }

  /** Every entry point opens the same importer. It only chooses the starting mode, and never replaces entered work. */
  function openImporter(mode: ImportMode) {
    if (!ready || locked) return;
    const origin = screen === "import" ? importDraft?.origin ?? "dashboard" : screen;
    setImportDraft(hasImportWork(importDraft) ?
      { ...importDraft, note: "This is your unfinished import, in the mode you left it." } : newImportDraft(mode, origin));
    navigate("import");
  }

  /** Nothing entered is thrown away without asking. */
  function cancelAnnouncementImport() {
    if (hasImportWork(importDraft)) setDiscardingImport(true);
    else discardAnnouncementImport();
  }

  function discardAnnouncementImport() {
    const origin = importDraft?.origin ?? "dashboard";
    setDiscardingImport(false);
    setImportDraft(null);
    if (screen === "import") navigate(origin);
    if (phase === "idle") report("info", "Import canceled. Your saved data is unchanged.");
  }

  /** Saves the reviewed import as one change. A failure keeps the draft. */
  function applyAnnouncementImport(change: Change, mode: ImportMode, templateName: string) {
    if (!ready || blocked || busy.current) return;
    const template = `Template “${templateName}” saved and now in use.`;
    const queue = "The readiness timer is inactive and Undo history is empty.";
    void save({
      change, resetTimer: usesQueue(mode),
      success: mode === "template" ? template : mode === "queue" ? `Queue imported. ${queue}` :
        `Queue imported. ${template} ${queue}`,
      focus: usesQueue(mode) ? ["now-playing", "screen-heading"] : ["screen-heading"],
      onSaved: () => {
        const next: Screen = usesQueue(mode) ? "dashboard" : "template";
        setImportDraft(null);
        if (usesTemplate(mode)) renewTemplateEditor();
        // Not navigate(), which would clear the success message.
        setScreen(next);
        setVisited((seen) => seen.has(next) ? seen : new Set([...seen, next]));
        if (usesQueue(mode)) {
          setAddDraft(EMPTY_DRAFT);
          setAddResult("");
        }
      },
    });
  }

  const incomingKey = handoff.incoming?.key;
  // A new link or file replaces whatever transient surface was open.
  useEffect(() => {
    if (incomingKey === undefined) return;
    setShare(null);
    setAddOpen(false);
    setExpanded(null);
    setImportNotice(null);
  }, [incomingKey]);

  const shortcut = useRef<(event: KeyboardEvent) => void>(() => undefined);
  shortcut.current = (event) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    const operational = screen === "dashboard" && !document.querySelector("dialog[open], .popover");
    if (!isQueueUndo(event, target as (HTMLElement & { type?: string }) | null, operational) || !ready?.history.length) return;
    event.preventDefault();
    undo();
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => shortcut.current(event);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const importShown = handoff.incoming !== null && pending === null && reviewPaused !== handoff.incoming.key;
  const modalOpen = pending !== null || importShown || discardingImport;
  const lastStep = ready?.history.at(-1);
  const undoDescription = lastStep ? undoLabels.current.get(lastStep) ?? "The last queue change." : undefined;

  const problemPanel = problem && <div className="banner" role="alert">
    <Note tone="error">
      <span>{problem}</span>
      <span className="note__actions">
        {phase === "save-failed" && retry && <>
          <button type="button" className="button button--compact" onClick={() => void save(retry)}>Retry save</button>
          <button type="button" className="button button--compact" onClick={() => patch({
            phase: "idle", retry: null, problem: "", exportNotice: null,
            notice: { tone: "info", text: "Unsaved change discarded." },
          })}>Discard unsaved change</button>
        </>}
        {(phase === "conflict" || phase === "read-failed" || recovery) &&
          <button type="button" className="button button--compact" disabled={phase === "loading" || phase === "saving"}
            onClick={() => void reload()}>Load latest saved data</button>}
      </span>
    </Note>
  </div>;

  // A confirmation (success, or information such as a canceled change) is a toast. A refusal, failure or warning stays
  // where it is, because it can need the manager.
  const persistent = notice !== null && (notice.tone === "error" || notice.tone === "warning");
  const toastMessage: ToastMessage | null = notice && !persistent ? {
    token: notice, tone: notice.tone, children: <>
      <span>{notice.text}</span>
      {/* Undo is offered only while this is still the history it would act on. Dismissing the toast never touches it. */}
      {notice.undoFor && ready && notice.undoFor === ready.history && ready.history.length > 0 &&
        <button type="button" className="link-button" onClick={() => undo(["action-undo", "add-singer"])}>Undo</button>}
    </>,
  } : null;
  // A refusal or failure gets its own line in the queue. The layout ignores its height when judging what fits.
  const noticeContent = notice && persistent ?
    <div className="queue__problem" data-passing><Note tone={notice.tone}><span>{notice.text}</span></Note></div> : null;

  const skip = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    const target = document.getElementById(id);
    target?.focus();
    target?.scrollIntoView({ block: "nearest" });
  };

  const dashboardShown = screen === "dashboard";

  return <SectionColorContext.Provider value={assignedColor}><PresentationContext.Provider value={setWheelFullscreen}>
  <div className={`app${dashboardShown && ready ? " app--dashboard" : ""}`}>
    <nav className="skip-links" aria-label="Skip links">
      {dashboardShown && ready ? <>
        <a href="#now-playing" onClick={(event) => skip(event, "now-playing")}>Skip to Now Playing</a>
        <a href="#queue" onClick={(event) => skip(event, "queue")}>Skip to queue</a>
        <a href="#primary-actions" onClick={(event) => skip(event, "primary-actions")}>Skip to primary actions</a>
      </> : <a href="#content" onClick={(event) => skip(event, "content")}>Skip to content</a>}
    </nav>

    <AppHeader screen={screen} navigate={navigate} ready={ready !== null} appearance={effectiveTheme.appearance} toggleAppearance={toggleAppearance}
      readiness={readiness.view} showTimer={!dashboardShown}
      sessionItems={[
        // The same sharing panel as before, opened from the menu button, which is where focus returns.
        { label: "Share session…", icon: "share", onSelect: (trigger) => openShare(trigger), unavailable: !ready && "Saved data is not available." },
        "separator",
        { label: "Import session file…", onSelect: () => sessionFile.current?.click(),
          unavailable: (!ready || locked) && "Saved data is not available." },
        { label: "Export session file", onSelect: () => downloadSession("menu"),
          unavailable: (!ready || locked) && "Saved data is not available." },
        { label: "Import Discord announcement…", onSelect: () => openImporter("queue"),
          unavailable: (!ready || locked) && "Saved data is not available." },
        "separator",
        { label: "New session…", onSelect: newSession, unavailable: (!ready || locked) && "Saved data is not available." },
      ]} />
    <input ref={sessionFile} type="file" accept=".json,application/json" hidden aria-label="Import session file"
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file) {
          setReviewPaused(null);
          handoff.openFile(file);
        }
      }} />

    {!importShown && problemPanel}
    {handoff.incoming && reviewPaused === handoff.incoming.key && <div className="banner">
      <Note tone="info" role="status">
        <span>A session import is waiting for review. Nothing has been replaced.</span>
        <span className="note__actions">
          <button type="button" className="button button--compact" onClick={() => setReviewPaused(null)}>Return to review</button>
          <button type="button" className="button button--compact" onClick={cancelImport}>Cancel import</button>
        </span>
      </Note>
    </div>}
    {hasImportWork(importDraft) && screen !== "import" && <div className="banner">
      <Note tone="info" role="status">
        <span>A Discord announcement import is unfinished. Nothing from it has been saved, and reloading the page discards it.</span>
        <span className="note__actions">
          <button type="button" className="button button--compact" onClick={() => openImporter(importDraft.mode)}>
            Return to import
          </button>
          <button type="button" className="button button--compact" onClick={cancelAnnouncementImport}>Discard import…</button>
        </span>
      </Note>
    </div>}

    <main id="content" tabIndex={-1} aria-busy={phase === "loading" || phase === "saving"}>
      {!ready && <div className="screen">
        {phase === "loading" && <p role="status">Loading saved data…</p>}
        {recovery && <section className="card" aria-labelledby="recovery-heading">
          <h1 id="recovery-heading">Recover saved data</h1>
          <p>The saved data in this browser could not be read, and it has not been changed. Export a raw copy before replacing it.</p>
          <div className="button-row">
            <button type="button" className="button" onClick={backup}>Export raw recovery data</button>
            <label className="button file-button">Restore JSON backup
              <input type="file" accept=".json,application/json" className="visually-hidden" disabled={blocked}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void importBackup(file);
                }} />
            </label>
            <button type="button" className="button" disabled={blocked} onClick={resetRecovery}>Reset unreadable data</button>
          </div>
          <div role="status">{noticeContent}</div>
        </section>}
      </div>}

      {ready && announcement && <fieldset className="workspace" disabled={locked}>
        <div className="dashboard" hidden={!dashboardShown}>
          <h1 className="visually-hidden">Queue dashboard</h1>
          <Dashboard snapshot={ready.snapshot} run={queueCommand} openDirectory={(singerId) => {
            setReveal((previous) => ({ singerId, key: (previous?.key ?? 0) + 1 }));
            navigate("singers");
            setFocusRequest(null);
          }}
            readiness={<ReadinessPanel control={readiness} />}
            feedback={dashboardShown && noticeContent}
            openAdd={() => { setAddResult(""); setAddOpen(true); }}
            addDraftCount={addDraft.text ? unfinishedEntries(ready.snapshot, addDraft) : 0}
            suppressSurfaces={!dashboardShown || modalOpen} holdingOpen={holdingOpen} setHoldingOpen={setHoldingOpen}
            importQueue={() => openImporter("queue")} clearQueue={clearQueue}
            clearUnavailable={locked ? "Saved data is not available." : ready.snapshot.session.queue.active.length + ready.snapshot.session.queue.held.length === 0 && "There are no singers to clear."}
            resetCounts={resetCounts}
            resetUnavailable={locked ? "Saved data is not available." : ready.snapshot.session.performedSongIds.length === 0 && "No performances are counted yet."}
            performance={performanceActions} editSinger={directoryCommand} />
          <ExportPanel message={announcement}
            previewMode={previewMode} setPreviewMode={setPreviewMode} notice={exportNotice} canRetry={copyRetry !== null}
            previewCollapsed={previewCollapsed} setPreviewCollapsed={(collapsed) => {
              if (!choosePreviewCollapsed(collapsed)) {
                patch({ exportNotice: { tone: "warning", text: "This browser could not remember the preview setting." } });
              }
            }}
            dismissNotice={() => patch({ exportNotice: null })}
            canAdvance={ready.snapshot.session.queue.active.length > 1 ||
              (ready.snapshot.session.queue.active.length === 1 &&
                (ready.snapshot.session.performance.mode !== "unspecified" || ready.snapshot.session.queue.active[0]?.finalTurn === true))} undoDescription={undoDescription}
            advance={() => requestAdvance(false)}
            copy={() => void copy()}
            advanceAndCopy={() => requestAdvance(true)}
            retry={() => { if (copyRetry) void copy(copyRetry); }}
            viewFailed={() => { setFailedMode("exact"); setExpanded("failed"); }}
            undo={() => undo(["action-undo", "action-advance", "add-singer"])}
            editTemplate={() => navigate("template")} expand={() => setExpanded("live")} />
        </div>
        {!dashboardShown && <div className="screen-notice" role="status">{noticeContent}</div>}
        {visited.has("singers") && <div hidden={screen !== "singers"}>
          <DirectoryPanel singers={ready.snapshot.durable.directory} apply={directoryCommand} reveal={reveal}
            suppressed={screen !== "singers" || modalOpen} />
        </div>}
        {visited.has("catalog") && <div hidden={screen !== "catalog"}>
          <CatalogScreen catalog={catalog} stored={ready.snapshot.durable.catalog} apply={catalogCommand}
            theme={ready.snapshot.durable.settings.theme} saveTheme={saveTheme} />
        </div>}
        {visited.has("template") && <div hidden={screen !== "template"}>
          <TemplateScreen key={templateEpoch} snapshot={ready.snapshot} message={announcement} previewMode={previewMode}
            setPreviewMode={setPreviewMode} apply={exportCommand} suppressed={screen !== "template" || modalOpen}
            importDesign={() => openImporter("template")} onDirtyChange={setTemplateDirty} />
        </div>}
        {screen === "import" && importDraft && <ImportScreen snapshot={ready.snapshot} history={ready.history}
          revision={ready.revision} draft={importDraft} setDraft={setImportDraft} disabled={blocked} locked={locked}
          suppressed={modalOpen} cancel={cancelAnnouncementImport}
          startOver={() => setImportDraft(newImportDraft(importDraft.mode, importDraft.origin))}
          apply={applyAnnouncementImport} exportCurrent={() => downloadSession("import")} exportNotice={importNotice}
          clearExportNotice={() => setImportNotice(null)} templateEditsUnsaved={templateDirty}
          focus={(id) => setFocusRequest({ ids: [id] })} />}
        {screen === "settings" && <SettingsScreen settings={ready.snapshot.durable.settings} saveDuration={saveDuration}
          sections={themeSections} saveTheme={saveTheme}
          saveHoldReturn={(holdReturn) => saveSettings({ holdReturn }, "Return from hold preference saved.")}
          saveGroupRotation={(groupRotation) => saveSettings({ groupRotation }, "Group performance rotation saved.")}
          exportBackup={backup} restoreBackup={(file) => void importBackup(file)} />}
      </fieldset>}
    </main>

    <ReadinessAnnouncer control={readiness} />

    {share && ready && !modalOpen && <ShareSurface anchor={share.anchor} share={share}
      stale={share.data !== null && share.data.revision !== ready.revision}
      busy={blocked}
      copy={(link) => void copySessionLink(link)} refresh={prepareShare} downloadFile={() => downloadSession("share")}
      onClose={(restore) => {
        const { anchor } = share;
        setShare(null);
        if (restore) anchor.focus();
      }} />}

    {finalPrompt && ready && !modalOpen && ready.snapshot.session.queue.active[0]?.finalTurn && <FinalTurnDialog
      {...finalTurnNames(ready.snapshot, ready.history)}
      copy={finalPrompt.copy} choose={confirmAdvance} onCancel={() => setFinalPrompt(null)} />}

    {castOpen && ready && !modalOpen && ready.snapshot.session.performance.mode !== "unspecified" && <CastDialog
      key={ready.snapshot.session.performance.songId} snapshot={ready.snapshot} catalog={catalog}
      songId={ready.snapshot.session.performance.songId} committed={ready.snapshot.session.performance}
      save={saveCastFromDialog} onClose={() => setCastOpen(false)} />}

    {addOpen && ready && !modalOpen && <AddSingersDialog snapshot={ready.snapshot} draft={addDraft} setDraft={setAddDraft}
      add={add} result={addResult}
      onClose={() => {
        setAddOpen(false);
        if (!unfinishedEntries(ready.snapshot, addDraft)) setAddDraft({ ...EMPTY_DRAFT, mode: addDraft.mode });
      }}
      goToHeld={(entryId) => {
        setAddOpen(false);
        setHoldingOpen(true);
        setFocusRequest({ ids: [`held:${entryId}`] });
      }} />}

    {expanded && announcement && !modalOpen && <AnnouncementDialog
      title={expanded === "failed" && copyRetry ? (copyRetry.subject === "cast" ? "Cast that was not copied" : "Announcement that was not copied") : "Announcement preview"}
      explanation={expanded === "failed" && copyRetry ?
        (copyRetry.subject === "cast" ? "This is the saved cast announcement that Retry copy writes. Your cast is already saved." :
          "This is the saved announcement that Retry copy writes. It does not advance the queue.") :
        "This is the current announcement. Copying writes all of the exact text, whichever view is shown, and does not advance the queue."}
      text={expanded === "failed" && copyRetry ? copyRetry.text : announcement.text}
      warnings={expanded === "failed" && copyRetry ? [] : announcement.warnings}
      mode={expanded === "failed" ? failedMode : previewMode}
      setMode={expanded === "failed" ? setFailedMode : setPreviewMode}
      copy={expanded === "failed" && copyRetry ?
        { label: "Retry copy", run: () => void copy(copyRetry, true) } :
        { label: "Copy announcement", run: () => void copy(undefined, true) }}
      notice={exportNotice}
      configureWheel={() => { setExpanded(null); navigate("template", "wheel-url"); }}
      onClose={() => setExpanded(null)} />}

    {pending && <Dialog title={pending.title} size="small" onDismiss={() => patch({
      pending: null, notice: { tone: "info", text: "Change canceled." },
    })} footer={<>
      <button type="button" className="button" data-autofocus
        onClick={() => patch({ pending: null, notice: { tone: "info", text: "Change canceled." } })}>Cancel</button>
      <button type="button" className="button button--danger" onClick={() => void save(pending.draft)}>{pending.button}</button>
    </>}>
      <p>{pending.text}</p>
    </Dialog>}

    {discardingImport && importDraft && !pending && !importShown && <Dialog title="Discard this import?" size="small"
      onDismiss={() => setDiscardingImport(false)} footer={<>
        <button type="button" className="button" data-autofocus onClick={() => setDiscardingImport(false)}>Keep import</button>
        <button type="button" className="button button--danger" onClick={discardAnnouncementImport}>Discard import</button>
      </>}>
      <p>The pasted announcement and your corrections are not saved anywhere, so they will be lost. Your saved data is not
        affected.</p>
    </Dialog>}

    {handoff.incoming && importShown && <ImportReview key={handoff.incoming.key} incoming={handoff.incoming}
      snapshot={ready?.snapshot ?? null} revision={ready?.revision} disabled={blocked}
      cancelDisabled={phase === "saving" || phase === "save-failed"} problem={problemPanel} choose={handoff.choose}
      confirm={() => { if (handoff.incoming?.kind === "review") importSession(handoff.incoming); }}
      cancel={cancelImport} exportCurrent={() => downloadSession("import")}
      exportNotice={importNotice}
      editSingers={() => {
        if (!handoff.incoming) return;
        setReviewPaused(handoff.incoming.key);
        navigate("singers");
      }} />}

    {/* Last in the page, so keyboard users reach it after everything else and nothing is pushed down. */}
    <ToastRegion message={toastMessage} onDismiss={() => patch({ notice: null })}
      clearOfActions={dashboardShown && ready !== null} />
  </div>
  </PresentationContext.Provider></SectionColorContext.Provider>;
}
