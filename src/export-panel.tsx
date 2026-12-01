import { useRef } from "react";
import { AnnouncementView, PREVIEW_MODES } from "./announcement-preview";
import type { PreviewMode } from "./announcement-preview";
import { splitExportNotes } from "./domain/discord-export";
import type { MentionMode } from "./domain/model";
import { usePreviewAutoCollapse, useWholeLines } from "./use-layout-fit";
import { Note, Segmented } from "./ui/feedback";
import type { Tone } from "./ui/feedback";
import { Icon } from "./ui/icons";
import { WheelAdvisory } from "./wheel-advisory";

export type ExportNotice = { readonly tone: Tone; readonly text: string };

/** Routine progress and success stay in the preview header. Anything needing attention gets its own space. */
export const isRoutine = (notice: ExportNotice) => notice.tone === "success" || notice.tone === "info";

/** The start of the announcement, ending between lines. The full text is always one press away. */
function CompactPreview({ text, mode, hidden, expand }: {
  text: string;
  mode: PreviewMode;
  hidden: boolean;
  expand: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLDivElement>(null);
  const truncated = useWholeLines(frame, clip);
  return <div ref={frame} id="preview-body" className="export__body preview-frame" role="region"
    aria-label="Announcement preview" hidden={hidden}>
    <div ref={clip} className="export__clip">
      <div><AnnouncementView text={text} mode={mode} /></div>
    </div>
    {truncated && <button type="button" className="link-button export__more" aria-haspopup="dialog"
      aria-label="More in the full announcement preview" onClick={expand}>More…</button>}
  </div>;
}

/** The compact announcement preview, its local feedback, and the primary actions. */
export function ExportPanel({ message, mentionMode, previewMode, setPreviewMode, previewCollapsed = false,
  setPreviewCollapsed = () => undefined, notice, canRetry, dismissNotice,
  canAdvance, undoDescription, advance, copy, advanceAndCopy, retry, viewFailed, undo, editTemplate, expand }: {
  message: { readonly text: string; readonly warnings: readonly string[] };
  mentionMode: MentionMode;
  previewMode: PreviewMode;
  setPreviewMode: (mode: PreviewMode) => void;
  /** The manager's saved choice. A short window can collapse the preview without changing it. */
  previewCollapsed?: boolean;
  setPreviewCollapsed?: (collapsed: boolean) => void;
  notice: ExportNotice | null;
  canRetry: boolean;
  dismissNotice: () => void;
  canAdvance: boolean;
  /** What Undo would reverse. `undefined` means there is nothing to undo. */
  undoDescription: string | undefined;
  advance: () => void;
  copy: () => void;
  advanceAndCopy: () => void;
  retry: () => void;
  viewFailed: () => void;
  undo: () => void;
  editTemplate: () => void;
  expand: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const autoCollapsed = usePreviewAutoCollapse(panel);
  const collapsed = previewCollapsed || autoCollapsed;
  const { warnings, wheelLinkOmitted } = splitExportNotes(message.warnings);
  const [first, ...more] = warnings;
  const routine = notice && isRoutine(notice) ? notice : null;
  return <section ref={panel} id="operations" className="operations" aria-labelledby="preview-heading">
    <div className={`export${collapsed ? " export--collapsed" : ""}`}>
      <div className="export__header">
        <button type="button" className="button button--quiet button--icon export__toggle" aria-controls="preview-body"
          aria-expanded={!collapsed} aria-label={collapsed ? "Show preview" : "Hide preview"}
          aria-disabled={autoCollapsed ? true : undefined} aria-describedby={autoCollapsed ? "preview-fit" : undefined}
          title={autoCollapsed ? "Collapsed to fit this window" : collapsed ? "Show preview" : "Hide preview"}
          onClick={() => { if (!autoCollapsed) setPreviewCollapsed(!previewCollapsed); }}>
          <Icon name={collapsed ? "chevron-right" : "chevron-down"} />
        </button>
        <h2 id="preview-heading">Discord preview</h2>
        <span className={`export__format${mentionMode === "id" ? "" : " export__format--default"}`}>
          {mentionMode === "id" ? "ID mentions (experimental)" : "Plain usernames"}
        </span>
        {autoCollapsed && <span id="preview-fit" className="export__format export__fit">Collapsed to fit</span>}
        {wheelLinkOmitted && <WheelAdvisory configureLabel="Add it in Edit template" configure={editTemplate} />}
        {/* Always mounted, so changes are announced. It takes no height of its own. */}
        <div className="export__live" role="status">
          {routine && <span className="inline-note"><Icon name={routine.tone === "success" ? "check" : "info"} />{routine.text}</span>}
        </div>
        <div className="export__tools">
          {!collapsed && <Segmented legend="Preview mode" name="dashboard-preview" value={previewMode} options={PREVIEW_MODES}
            onChange={setPreviewMode} />}
          <button type="button" className="button button--quiet button--compact" title="Edit template" onClick={editTemplate}>
            <Icon name="pencil" /><span className="export__edit-label">Edit template</span>
          </button>
          <button type="button" className={`button button--quiet ${collapsed ? "button--compact" : "button--icon"}`}
            aria-label="Expand preview" title="Expand preview" aria-haspopup="dialog" data-focus="expand-preview" onClick={expand}>
            <Icon name="maximize" />{collapsed && "Full preview"}
          </button>
        </div>
      </div>
      {/* Recovery stays visible and usable whether or not the preview body is shown. */}
      <div className="export__alert" role="status" data-passing>
        {notice && !routine && <Note tone={notice.tone}>
          <span>{notice.text}</span>
          {canRetry && <span className="note__actions">
            <button type="button" className="button button--compact" data-focus="retry-copy" onClick={retry}>Retry copy</button>
            <button type="button" className="button button--compact" onClick={viewFailed}>View announcement</button>
          </span>}
          {!canRetry && <button type="button" className="link-button" onClick={dismissNotice}>Dismiss</button>}
        </Note>}
      </div>
      {first && <p className="export__warning">
        <Icon name="warning" /><span>{first}</span>
        {more.length > 0 && <button type="button" className="link-button" onClick={expand}>
          {more.length} more {more.length === 1 ? "warning" : "warnings"}
        </button>}
      </p>}
      <CompactPreview text={message.text} mode={previewMode} hidden={collapsed} expand={expand} />
    </div>
    <div className="action-bar" id="primary-actions" tabIndex={-1} role="group" aria-label="Primary actions">
      <button type="button" className="button button--large action-bar__undo" data-focus="action-undo"
        disabled={undoDescription === undefined} aria-describedby="undo-description"
        title={undoDescription ? `Undo: ${undoDescription}` : "Nothing to undo"} onClick={undo}>
        <Icon name="undo" />Undo
      </button>
      <span id="undo-description" className="visually-hidden">
        {undoDescription ? `Reverses: ${undoDescription}` : "Nothing to undo."}
      </span>
      <div className="action-bar__main">
        <button type="button" className="button button--large" data-focus="action-advance" disabled={!canAdvance}
          title={canAdvance ? undefined : "Advancing needs at least two singers in the queue."} onClick={advance}>
          <Icon name="skip-forward" />Advance
        </button>
        <button type="button" className="button button--large" data-focus="action-copy" onClick={copy}>
          <Icon name="clipboard" />Copy
        </button>
        <button type="button" className="button button--large button--primary" data-focus="action-advance-copy"
          disabled={!canAdvance} title={canAdvance ? undefined : "Advancing needs at least two singers in the queue."}
          onClick={advanceAndCopy}>
          Advance &amp; Copy
        </button>
      </div>
    </div>
  </section>;
}
