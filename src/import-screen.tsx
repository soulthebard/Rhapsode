/**
 * The dedicated screen for importing a Discord announcement: paste it, review
 * the mapping and its result, then apply. Only applying saves anything, and the
 * whole change is saved at once.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  interpret, isOpen, planImport, reviewChanges, suggestTemplateName, usesQueue, usesTemplate,
} from "./domain/announcement-import";
import type { ImportMode, Interpretation } from "./domain/announcement-import";
import { LINE_LIMIT, SOURCE_LIMIT, sourceLines } from "./domain/announcement-recognition";
import type { Recognition } from "./domain/announcement-recognition";
import { DEFAULT_TEMPLATE, selectedTemplate } from "./domain/discord-export";
import { hasLocalSession } from "./domain/handoff";
import type { Snapshot } from "./domain/model";
import type { ExportNotice } from "./export-panel";
import { recognizeDraft } from "./import-draft";
import type { ImportDraft } from "./import-draft";
import { ImportMapping } from "./import-mapping";
import { ImportPreview } from "./import-preview";
import { plural, REPLACE_TITLE, ReplacementActions, ReplacementDetails } from "./replace-session";
import type { Revision } from "./storage/indexed-db";
import type { Change } from "./storage/workspace";
import { Dialog } from "./ui/dialog";
import { Note, Segmented } from "./ui/feedback";

export const MODES: readonly { readonly value: ImportMode; readonly label: string; readonly consequence: string }[] = [
  {
    value: "template", label: "Template only",
    consequence: "Saves a new announcement template and uses it. Your queue and singers do not change.",
  },
  {
    value: "queue", label: "Queue only",
    consequence: "Replaces your session with this queue. Your templates do not change.",
  },
  {
    value: "both", label: "Both",
    consequence: "Saves the new template and replaces your session together, in one step.",
  },
];

interface Props {
  snapshot: Snapshot;
  history: Change["history"];
  revision: Revision;
  draft: ImportDraft;
  setDraft: (draft: ImportDraft) => void;
  /** True while a save is pending or another change is being made. */
  disabled: boolean;
  /** True while a failure must be resolved first. No dialog opens over it. */
  locked: boolean;
  /** True while another modal surface is open. */
  suppressed: boolean;
  /** Asks before discarding anything entered. */
  cancel: () => void;
  startOver: () => void;
  apply: (change: Change, mode: ImportMode, templateName: string) => void;
  exportCurrent: () => void;
  exportNotice: ExportNotice | null;
  clearExportNotice: () => void;
  /** The template editor holds edits that switching templates would discard. */
  templateEditsUnsaved: boolean;
  focus: (id: string) => void;
}

function SourceStage({ draft, setDraft, snapshot, cancel, focus }: Pick<Props, "draft" | "setDraft" | "snapshot" | "cancel" | "focus">) {
  const name = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const { source } = draft;
  const over = source.length > SOURCE_LIMIT;
  const blank = !source.trim();
  const long = useMemo(() => sourceLines(source).findIndex((line) => line.length > LINE_LIMIT), [source]);
  const problem = over ?
    `This is ${(source.length - SOURCE_LIMIT).toLocaleString()} characters over the ${SOURCE_LIMIT.toLocaleString()} limit. Shorten it to continue. Nothing is cut off for you.` :
    blank ? "Paste an announcement to continue." : "";
  return <section className="card" aria-labelledby="import-source-heading">
    <h2 id="import-source-heading">Paste the announcement</h2>
    <form onSubmit={(event) => {
      event.preventDefault();
      if (blank || over) return;
      setDraft(recognizeDraft(draft, snapshot));
      focus("import-summary");
    }}>
      <fieldset className="choices mode-choices">
        <legend>What to import</legend>
        {MODES.map((mode) => <label key={mode.value}>
          <input type="radio" name={name} value={mode.value} checked={draft.mode === mode.value}
            aria-describedby={`${name}-${mode.value}`} aria-labelledby={`${name}-${mode.value}-label`}
            onChange={() => setDraft({ ...draft, mode: mode.value })} />
          <span><strong id={`${name}-${mode.value}-label`}>{mode.label}</strong>
            <small id={`${name}-${mode.value}`}>{mode.consequence}</small></span>
        </label>)}
      </fieldset>
      <label className="field">Announcement text
        <textarea ref={textarea} className="exact-text" rows={14} spellCheck={false} data-focus="import-source"
          aria-describedby={`${name}-help ${name}-count`} aria-invalid={over ? true : undefined}
          value={source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} />
      </label>
      <p id={`${name}-count`} className="muted">{source.length.toLocaleString()} of {SOURCE_LIMIT.toLocaleString()} characters</p>
      <p id={`${name}-help`} className="muted">Paste the original Discord Markdown if you can. Formatting already lost before
        pasting cannot be restored. The text is read in this browser only, when you choose Recognize announcement. Nothing is
        imported until you review it and apply.</p>
      {long >= 0 && <Note tone="warning">Line {long + 1} is longer than {LINE_LIMIT} characters, so it is kept as text and
        not read for singers.</Note>}
      <p id={`${name}-problem`} className={over ? "entry__problem" : "muted"} role={over ? "alert" : undefined}>{problem}</p>
      <div className="button-row">
        <button type="submit" className="button button--primary" disabled={blank || over} aria-describedby={`${name}-problem`}>
          Recognize announcement
        </button>
        <button type="button" className="button" disabled={!source} onClick={() => {
          setDraft({ ...draft, source: "" });
          textarea.current?.focus();
        }}>Clear text</button>
        <button type="button" className="button button--quiet" onClick={cancel}>Cancel</button>
      </div>
    </form>
  </section>;
}

/** What applying will save and what it leaves alone. */
function effects(mode: ImportMode, interpretation: Interpretation, snapshot: Snapshot, name: string): readonly string[] {
  const added = interpretation.queue?.added.length ?? 0;
  const template = `Saves “${name.trim() || "(unnamed)"}” as a new template and uses it. Your other templates are kept.`;
  const queue = [
    hasLocalSession(snapshot) ? "Replaces your current session with the incoming queue." : "Fills your empty session with the incoming queue.",
    added ? `Adds ${plural(added, "new singer")} to your directory.` : "Adds no new singers to your directory.",
    "Clears Undo history and leaves the readiness timer inactive.",
  ];
  if (mode === "template") {
    return [template, "Your queue, singer directory, readiness timer, and Undo history do not change."];
  }
  return mode === "queue" ? [...queue, "Your templates and settings do not change."] :
    [template, ...queue, "All of this is saved together. If saving fails, none of it is saved."];
}

function ReviewStage(props: Props & { recognized: Recognition }) {
  const { snapshot, history, revision, draft, setDraft, recognized, disabled, locked, suppressed, focus } = props;
  const { mode, corrections } = draft;
  const ids = useId();
  const interpretation = useMemo(() => interpret(recognized, corrections, snapshot, mode),
    [recognized, corrections, snapshot, mode]);
  const templateName = draft.templateName ?? suggestTemplateName(snapshot);
  const open = interpretation.issues.filter(isOpen).length;
  const changes = draft.reviewed ? reviewChanges(draft.reviewed, snapshot, mode) : [];
  const stale = changes.length > 0;
  // A trial plan that is never saved shows whether anything else, such as the name, would be refused.
  const refusal = useMemo(() => {
    if (open) return "";
    let count = 0;
    const trial = planImport(snapshot, history, interpretation, mode, templateName, () => `trial-${count += 1}`);
    return trial.kind === "blocked" ? trial.message : "";
  }, [snapshot, history, interpretation, mode, templateName, open]);
  const ready = open === 0 && !stale && !refusal;
  const replacing = usesQueue(mode) && hasLocalSession(snapshot);
  const dropsEdits = usesTemplate(mode) && props.templateEditsUnsaved;

  const [confirming, setConfirming] = useState<{ revision: Revision } | null>(null);
  const [askingDiscard, setAskingDiscard] = useState(false);
  const confirmShown = confirming !== null && confirming.revision === revision && ready && replacing && !locked && !suppressed;
  const renewed = confirming !== null && confirming.revision !== revision;
  // A failure takes over the screen, so no confirmation waits behind it.
  useEffect(() => { if (locked) { setConfirming(null); setAskingDiscard(false); } }, [locked]);

  function commit() {
    if (disabled || !ready) return;
    const plan = planImport(snapshot, history, interpretation, mode, templateName, () => crypto.randomUUID());
    if (plan.kind !== "ready") return;
    setConfirming(null);
    setAskingDiscard(false);
    props.apply(plan.change, mode, templateName.trim());
  }

  function proceed() {
    if (disabled || !ready) return;
    if (replacing) {
      props.clearExportNotice();
      setConfirming({ revision });
    } else if (dropsEdits) setAskingDiscard(true);
    else commit();
  }

  const action = replacing ? "Continue to replace…" : mode === "template" ? "Save and use template" :
    mode === "queue" ? "Import session" : "Import session and use template";
  const readiness = open ? `${open} ${open === 1 ? "item needs" : "items need"} a decision before you can apply.` :
    stale ? "Check the updated review before you apply." : refusal || (replacing ?
      "Ready. Replacing your session asks for confirmation first." : "Ready to apply.");
  const active = interpretation.queue?.rows.filter(({ list }) => list === "active") ?? [];

  return <>
    <section className="importer__toolbar" aria-label="Import options">
      <Segmented legend="What to import" name={`${ids}-mode`} value={mode} options={MODES}
        onChange={(next) => setDraft({ ...draft, mode: next })} />
      <button type="button" className="button button--compact" onClick={() => {
        const { note: _read, ...rest } = draft;
        setDraft({ ...rest, stage: "source" });
        focus("import-source");
      }}>Edit source</button>
      <button type="button" className="button button--compact importer__to-preview" onClick={() => focus("import-preview")}>
        Go to preview
      </button>
      <p className="muted importer__consequence">{MODES.find(({ value }) => value === mode)?.consequence}</p>
    </section>
    {draft.note && <Note tone="info" role="status">{draft.note}</Note>}
    {stale && <Note tone="warning" role="status">
      <span>Your saved data changed since you checked this review: {changes.join(", ")}. Everything below now uses the
        latest data. Check it before you apply.</span>
      <span className="note__actions">
        <button type="button" className="button button--compact" onClick={() => {
          setConfirming(null);
          setDraft({ ...draft, reviewed: snapshot });
          focus("import-summary");
        }}>I have checked the updated review</button>
      </span>
    </Note>}
    {renewed && !stale && <Note tone="warning" role="status">Your saved data changed. Review this import again before replacing
      your session.</Note>}

    <div className="importer__columns">
      <ImportMapping recognition={recognized} corrections={corrections} interpretation={interpretation}
        directory={snapshot.durable.directory} mode={mode}
        change={(next) => setDraft({ ...draft, corrections: next })} />
      <ImportPreview snapshot={snapshot} interpretation={interpretation} mode={mode} suppressed={suppressed}>
        {usesTemplate(mode) && <>
          <label className="field">New template name
            <input value={templateName} maxLength={80} autoComplete="off" aria-invalid={refusal ? true : undefined}
              aria-describedby={refusal ? `${ids}-refusal` : undefined}
              onChange={(event) => setDraft({ ...draft, templateName: event.target.value })} />
          </label>
          {refusal && <p id={`${ids}-refusal`} className="entry__problem" role="alert">{refusal}</p>}
        </>}
        <section aria-labelledby={`${ids}-effects`} className="review__section">
          <h3 id={`${ids}-effects`}>When you apply</h3>
          <ul className="effects">
            {effects(mode, interpretation, snapshot, templateName).map((effect) => <li key={effect}>{effect}</li>)}
          </ul>
        </section>
      </ImportPreview>
    </div>

    <div className="importer__footer">
      <p id={`${ids}-readiness`} className="importer__readiness" role="status">{readiness}</p>
      <div className="button-row">
        <button type="button" className="button" onClick={props.cancel}>Cancel</button>
        <button type="button" className="button button--primary" disabled={disabled || !ready}
          aria-describedby={`${ids}-readiness`} onClick={proceed}>{action}</button>
      </div>
    </div>

    {confirmShown && <Dialog size="review" title={REPLACE_TITLE} onDismiss={() => setConfirming(null)}
      footer={<ReplacementActions back={() => setConfirming(null)} cancel={() => { setConfirming(null); props.cancel(); }}
        confirm={commit} confirmLabel={mode === "both" ? "Replace session and use template" : "Replace session"}
        cancelDisabled={false} confirmDisabled={disabled} />}>
      <ReplacementDetails snapshot={snapshot} newSingers={interpretation.queue?.added.length ?? 0}
        incoming={{
          current: active[0]?.display, waiting: Math.max(0, active.length - 1),
          held: interpretation.queue?.rows.filter(({ list }) => list === "held").length ?? 0,
        }}
        template={mode === "both" ? {
          current: selectedTemplate(snapshot)?.name ?? DEFAULT_TEMPLATE.name, incoming: templateName.trim(),
        } : undefined}
        alsoDiscarded={dropsEdits ? "Your unsaved edits in the template editor will be discarded." : undefined}
        disabled={disabled} exportCurrent={props.exportCurrent} exportNotice={props.exportNotice} />
    </Dialog>}

    {askingDiscard && !locked && !suppressed && <Dialog title="Discard unsaved template changes?" size="small"
      onDismiss={() => setAskingDiscard(false)} footer={<>
        <button type="button" className="button" data-autofocus onClick={() => setAskingDiscard(false)}>Back</button>
        <button type="button" className="button button--danger" disabled={disabled} onClick={commit}>Discard edits and apply</button>
      </>}>
      <p>Applying switches the template in use, so the unsaved edits in the template editor are discarded. To keep them, go
        back, then save them in the template editor first. This import stays here.</p>
    </Dialog>}
  </>;
}

export function ImportScreen(props: Props) {
  const { draft } = props;
  const review = draft.stage === "review" && draft.recognized;
  return <div className={`screen importer${review ? " importer--review" : ""}`}>
    <h1 tabIndex={-1} data-focus="screen-heading">Import Discord announcement</h1>
    <p className="muted">Bring over a queue announcement you already post in Discord. It can become your announcement
      template, your singing session, or both.</p>
    {review ? <ReviewStage {...props} recognized={review} /> : <>
      {draft.note && <Note tone="info" role="status">
        <span>{draft.note}</span>
        <span className="note__actions">
          <button type="button" className="button button--compact" onClick={props.startOver}>Start over</button>
        </span>
      </Note>}
      <SourceStage draft={draft} setDraft={props.setDraft} snapshot={props.snapshot} cancel={props.cancel}
        focus={props.focus} />
    </>}
  </div>;
}
