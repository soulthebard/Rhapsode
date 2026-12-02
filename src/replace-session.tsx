/**
 * The one confirmation for replacing the current session. A session link or file
 * and a Discord announcement import both show it inside their own dialog.
 */
import { hasPerformanceData } from "./domain/handoff";
import type { Snapshot } from "./domain/model";
import { sessionSummary } from "./domain/session-place";
import type { ExportNotice } from "./export-panel";
import { Note } from "./ui/feedback";

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export const REPLACE_TITLE = "Replace your current session?";

type Summary = ReturnType<typeof sessionSummary>;

/** Set when the replacement also changes which announcement template is in use. */
export interface TemplateChange {
  readonly current: string;
  readonly incoming: string;
}

/** The two sessions side by side, in the dashboard's own terms. */
function Comparison({ current, incoming, template }: {
  current: Summary;
  incoming: Summary;
  template: TemplateChange | undefined;
}) {
  const rows = [
    ["Now Playing", current.current ?? "No current singer", incoming.current ?? "No current singer"],
    ["Waiting", String(current.waiting), String(incoming.waiting)],
    ["Holding", String(current.held), String(incoming.held)],
    ...(template ? [["Template in use", template.current, `${template.incoming} (new)`] as const] : []),
  ] as const;
  return <table className="comparison">
    <caption className="visually-hidden">The session being replaced and the one replacing it</caption>
    <thead><tr><td /><th scope="col">Current session</th><th scope="col">Incoming session</th></tr></thead>
    <tbody>{rows.map(([term, mine, theirs]) => <tr key={term}><th scope="row">{term}</th><td>{mine}</td><td>{theirs}</td></tr>)}</tbody>
  </table>;
}

/** What is replaced, what is kept, and the optional copy of the current session. */
export function ReplacementDetails({ snapshot, incoming, newSingers, template, alsoDiscarded, disabled, exportCurrent, exportNotice }: {
  /** The saved data that would be replaced. */
  snapshot: Snapshot;
  incoming: Summary;
  newSingers: number;
  template?: TemplateChange | undefined;
  /** Anything else this change discards, as a full sentence. */
  alsoDiscarded?: string | undefined;
  disabled: boolean;
  exportCurrent: () => void;
  /** The outcome of exporting the current session from this dialog. */
  exportNotice: ExportNotice | null;
}) {
  return <>
    <Comparison current={sessionSummary(snapshot)} incoming={incoming} template={template} />
    <p><strong>Your current Now Playing, waiting list, and Holding will be replaced.</strong> Undo history will be cleared,
      and the readiness timer will be inactive.
      {hasPerformanceData(snapshot) && " Your current song, cast, and completed-song history will be replaced too."}</p>
    {template ?
      <p>The new template “{template.incoming}” is saved and becomes the template in use. Your existing directory records,
        catalog, saved templates, and other settings stay saved.
        {newSingers > 0 && ` ${plural(newSingers, "new singer")} will be added to your directory.`}</p> :
      <p>Your existing directory records, catalog, templates, and settings stay saved.
        {newSingers > 0 && ` ${plural(newSingers, "new singer")} will be added to your directory.`}</p>}
    {alsoDiscarded && <Note tone="warning">{alsoDiscarded}</Note>}
    <section className="safeguard" aria-labelledby="safeguard-heading">
      <h3 id="safeguard-heading">Keep a copy first (optional)</h3>
      <p className="muted">A session file holds Now Playing, Waiting, and Holding with their return positions, the selected song and its
        cast, the completed songs, and any custom catalog entries they use, with usernames and known IDs. It does not preserve the timer or Undo history.</p>
      <button type="button" className="button" aria-disabled={disabled ? true : undefined}
        onClick={() => { if (!disabled) exportCurrent(); }}>
        Export current session file
      </button>
      <div role="status">{exportNotice && <Note tone={exportNotice.tone}>{exportNotice.text}</Note>}</div>
    </section>
  </>;
}

/** Focus starts on Back, the safe choice. */
export function ReplacementActions({ back, cancel, confirm, confirmLabel, cancelDisabled, confirmDisabled }: {
  back: () => void;
  cancel: () => void;
  confirm: () => void;
  confirmLabel: string;
  cancelDisabled: boolean;
  confirmDisabled: boolean;
}) {
  return <>
    <button type="button" className="button" data-autofocus disabled={cancelDisabled} onClick={back}>Back</button>
    <button type="button" className="button" disabled={cancelDisabled} onClick={cancel}>Cancel import</button>
    <button type="button" className="button button--danger" disabled={confirmDisabled} onClick={confirm}>{confirmLabel}</button>
  </>;
}
