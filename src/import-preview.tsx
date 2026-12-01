/**
 * The result side of the import review. It shows the staged queue and the
 * announcement the staged template would produce. Nothing shown here is saved.
 */
import { useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AnnouncementDialog, AnnouncementView, PREVIEW_MODES } from "./announcement-preview";
import type { PreviewMode } from "./announcement-preview";
import { isOpen, previewSnapshot, usesQueue, usesTemplate } from "./domain/announcement-import";
import type { ImportMode, Interpretation, QueuePlan, QueueRow } from "./domain/announcement-import";
import { renderDiscordExport } from "./domain/discord-export";
import { describeStyle } from "./domain/list-style";
import type { Snapshot } from "./domain/model";
import { plural } from "./replace-session";
import { Note, Segmented } from "./ui/feedback";

const ROW_BADGE = { attention: "Needs a decision", duplicate: "Listed twice", conflict: "Conflict" } as const;

function Name({ row }: { row: QueueRow }) {
  return <>
    <span className="singer-name">{row.display}</span>
    {row.status !== "ready" && <span className="badge badge--review">{ROW_BADGE[row.status]}</span>}
  </>;
}

function List({ title, rows, numbered, empty }: {
  title: string; rows: readonly QueueRow[]; numbered: boolean; empty: string;
}) {
  return <section className="review__section">
    <h4>{title} <span className="count">{rows.length}</span></h4>
    {rows.length === 0 ? <p className="muted">{empty}</p> :
      <ol className="rows rows--static" aria-label={`Incoming ${title.toLowerCase()}`}>
        {rows.map((row, index) => <li key={row.entry.key} className="row row--static">
          {numbered && <span className="row__position" aria-hidden="true">{index + 1}</span>}
          <span className="row__name"><Name row={row} /></span>
        </li>)}
      </ol>}
  </section>;
}

function QueuePreview({ plan }: { plan: QueuePlan }) {
  const active = plan.rows.filter(({ list }) => list === "active");
  const [current, ...waiting] = active;
  const next = waiting[0];
  return <>
    <h3>Incoming session</h3>
    <dl className="facts">
      <div><dt>Now Playing</dt><dd>{current ? <Name row={current} /> : "No current singer"}</dd></div>
      <div><dt>Next in line</dt><dd>{next ? <Name row={next} /> : "No waiting singer"}</dd></div>
    </dl>
    <List title="Waiting" rows={waiting} numbered empty="No one is waiting." />
    <List title="Holding" rows={plan.rows.filter(({ list }) => list === "held")} numbered={false} empty="No one is on hold." />
    <section className="impact" aria-label="Directory impact">
      <h4>Directory impact</h4>
      <p className="impact__counts">{plan.matched.length} matched · {plural(plan.added.length, "new singer")}</p>
      {plan.added.length > 0 && <p>New to your directory: {plan.added.map(({ username, discordUserId }) =>
        discordUserId ? `${username} (ID ${discordUserId})` : username).join(", ")}.</p>}
      <p className="muted">Saved records are never edited, and nothing is saved until you apply.</p>
    </section>
  </>;
}

function TemplatePreview({ snapshot, interpretation, mode, suppressed }: {
  snapshot: Snapshot; interpretation: Interpretation; mode: ImportMode; suppressed: boolean;
}) {
  const [view, setView] = useState<PreviewMode>("rendered");
  const [expanded, setExpanded] = useState(false);
  const name = useId();
  const rendered = useMemo(() => renderDiscordExport(previewSnapshot(snapshot, interpretation, mode)),
    [snapshot, interpretation, mode]);
  const draft = interpretation.template;
  if (!draft) return null;
  const context = mode === "both" ? "Shown with the incoming queue." :
    "Shown with made-up sample singers, which are not saved. Real singers with a saved Discord ID will appear as mentions.";
  return <>
    <div className="card__heading">
      <h3>Announcement</h3>
      <Segmented legend="Import preview mode" name={name} value={view} options={PREVIEW_MODES} onChange={setView} />
    </div>
    <p className="muted">{context}</p>
    <div className="preview-frame preview-frame--tall" role="region" aria-label="Imported announcement preview" tabIndex={0}>
      <AnnouncementView text={rendered.text} mode={view} />
    </div>
    <div className="preview-meta">
      <p className="muted">{rendered.text.length.toLocaleString()} characters</p>
      <button type="button" className="button button--compact" aria-haspopup="dialog" onClick={() => setExpanded(true)}>
        Expand preview
      </button>
    </div>
    {rendered.warnings.map((warning) => <Note key={warning} tone="warning">{warning}</Note>)}
    <details className="template-source">
      <summary>Reusable template source</summary>
      <p className="muted">This is what is saved. The fields in double braces are filled from your queue each time.</p>
      <pre className="exact-text preview-frame" tabIndex={0} aria-label="Template source">{draft.markdown}</pre>
      {draft.lists?.queue && <p>Waiting rows: <code>{describeStyle(draft.lists.queue)}</code>,
        {draft.lists.queue.includesNext ? " starting with Next in line" : " after Next in line"}.</p>}
      {draft.lists?.held && <p>Holding rows: <code>{describeStyle(draft.lists.held)}</code>.</p>}
    </details>
    {expanded && !suppressed && <AnnouncementDialog title="Import preview, not saved"
      explanation={`${context} Nothing is saved or copied, and your queue does not advance.`}
      text={rendered.text} warnings={rendered.warnings} mode={view} setMode={setView}
      configureWheel={() => setExpanded(false)} onClose={() => setExpanded(false)} />}
  </>;
}

export function ImportPreview({ snapshot, interpretation, mode, suppressed, children }: {
  snapshot: Snapshot;
  interpretation: Interpretation;
  mode: ImportMode;
  suppressed: boolean;
  /** The template name field and what applying will do. */
  children: ReactNode;
}) {
  const pending = interpretation.issues.filter(isOpen).length;
  return <section className="card importer__preview" aria-labelledby="import-preview-heading">
    <h2 id="import-preview-heading" tabIndex={-1} data-focus="import-preview">Preview</h2>
    {pending > 0 && <Note tone="warning">Not final. {pending} {pending === 1 ? "item still needs" : "items still need"} a
      decision, so this result may change.</Note>}
    {usesQueue(mode) && interpretation.queue && <QueuePreview plan={interpretation.queue} />}
    {usesTemplate(mode) &&
      <TemplatePreview snapshot={snapshot} interpretation={interpretation} mode={mode} suppressed={suppressed} />}
    {children}
  </section>;
}
