import { Fragment, useId, useMemo, useRef } from "react";
import { parseAnnouncement } from "./domain/discord-markdown";
import type { Block, Inline } from "./domain/discord-markdown";
import { splitExportNotes } from "./domain/discord-export";
import type { ExportNotice } from "./export-panel";
import { Dialog } from "./ui/dialog";
import { Note, Segmented } from "./ui/feedback";
import { Icon } from "./ui/icons";
import { WheelAdvisory } from "./wheel-advisory";

export type PreviewMode = "rendered" | "exact";

export const PREVIEW_MODES = [
  { value: "rendered", label: "Rendered" },
  { value: "exact", label: "Exact text" },
] as const;

function inline(nodes: readonly Inline[]) {
  return nodes.map((node, index) => {
    switch (node.kind) {
      case "text": return <Fragment key={index}>{node.text}</Fragment>;
      case "code": return <code key={index}>{node.text}</code>;
      // A mention is only a label here. Nothing is resolved and nobody is notified.
      case "mention": return <span key={index} className="md-mention">{node.sigil}ID {node.id}</span>;
      // Links are shown, not followed, so previewing never loads anything.
      case "link": return <span key={index} className="md-link" title={node.url}>{inline(node.content)}</span>;
      case "bold": return <strong key={index}>{inline(node.content)}</strong>;
      case "italic": return <em key={index}>{inline(node.content)}</em>;
      case "underline": return <u key={index}>{inline(node.content)}</u>;
      case "strike": return <s key={index}>{inline(node.content)}</s>;
      case "spoiler": return <span key={index} className="md-spoiler" title="Spoiler">{inline(node.content)}</span>;
    }
  });
}

function block(node: Block, index: number) {
  switch (node.kind) {
    case "heading":
      // Styled as headings without adding to the page's own heading outline.
      return <p key={index} className={`md-heading md-heading--${node.level}`}>{inline(node.content)}</p>;
    case "line": return <p key={index}>{inline(node.content)}</p>;
    case "subtext": return <p key={index} className="md-subtext">{inline(node.content)}</p>;
    case "quote": return <blockquote key={index}>{inline(node.content)}</blockquote>;
    case "code": return <pre key={index} className="md-code">{node.text}</pre>;
    case "blank": return <p key={index} className="md-blank" aria-hidden="true">{" "}</p>;
    case "list": {
      const items = node.items.map((item, at) => <li key={at}>{inline(item)}</li>);
      return node.ordered ? <ol key={index}>{items}</ol> : <ul key={index}>{items}</ul>;
    }
  }
}

export function RenderedAnnouncement({ text }: { text: string }) {
  const blocks = useMemo(() => parseAnnouncement(text), [text]);
  return <div className="markdown">{blocks.map(block)}</div>;
}

/** One view of the same generated text. Exact shows every character of it. */
export function AnnouncementView({ text, mode }: { text: string; mode: PreviewMode }) {
  if (!text) return <p className="muted">The selected template produced an empty message.</p>;
  return mode === "exact" ? <pre className="exact-text">{text}</pre> : <RenderedAnnouncement text={text} />;
}

/**
 * The complete announcement in either view. Both views share one stage sized for
 * the taller of the two, so switching never moves the title, switch, or footer.
 */
export function AnnouncementDialog({ title, explanation, text, warnings, mode, setMode, onClose, copy, notice, configureWheel }: {
  title: string;
  explanation: string;
  text: string;
  warnings: readonly string[];
  mode: PreviewMode;
  setMode: (mode: PreviewMode) => void;
  onClose: () => void;
  /** Copies exactly `text` and never advances the queue. Left out for an unsaved draft. */
  copy?: { readonly label: string; readonly run: () => void };
  /** The outcome of the latest copy, shown inside the dialog. */
  notice?: ExportNotice | null;
  configureWheel: () => void;
}) {
  const name = useId();
  const exact = useRef<HTMLTextAreaElement>(null);
  const notes = splitExportNotes(warnings);
  const selectAll = () => { exact.current?.focus(); exact.current?.select(); };
  const routine = notice && (notice.tone === "success" || notice.tone === "info") ? notice : null;
  return <Dialog title={title} size="review" className="dialog--preview" onDismiss={onClose} footer={<>
    <p className="dialog__summary" role="status">
      {routine && <span className="inline-note"><Icon name={routine.tone === "success" ? "check" : "info"} />{routine.text}</span>}
    </p>
    {/* Kept in place when unused, so the footer is the same in both views. */}
    <button type="button" className={`button${mode === "exact" ? "" : " is-reserved"}`} onClick={selectAll}>
      Select all text
    </button>
    <button type="button" className={copy ? "button" : "button button--primary"} onClick={onClose}>Close</button>
    {copy && <button type="button" className="button button--primary" onClick={copy.run}>
      <Icon name="clipboard" />{copy.label}
    </button>}
  </>}>
    <p>{explanation}</p>
    <Segmented legend="Preview mode" name={name} value={mode} options={PREVIEW_MODES} onChange={setMode} />
    <div className="preview-stage">
      <div className="preview-stage__pane preview-frame" role="region" aria-label="Rendered announcement"
        tabIndex={0} data-shown={mode === "rendered"}>
        <AnnouncementView text={text} mode="rendered" />
      </div>
      <div className="preview-stage__pane preview-stage__exact" data-shown={mode === "exact"}>
        {/* An unseen copy that gives the stage the exact view's height. */}
        <pre className="exact-text preview-stage__sizer" aria-hidden="true">{`${text}\n`}</pre>
        <textarea ref={exact} className="exact-text preview-stage__text" aria-label="Complete announcement text" readOnly
          value={text} />
      </div>
    </div>
    <div className="preview-meta">
      <p className="muted">{text.length.toLocaleString()} characters. Rendered is a local approximation; Discord may display
        it differently.</p>
      {notes.wheelLinkOmitted && <WheelAdvisory configureLabel="Open the wheel URL setting" configure={configureWheel} />}
    </div>
    {notes.warnings.map((warning) => <Note key={warning} tone="warning">{warning}</Note>)}
    <div role="status">
      {notice && !routine && <Note tone={notice.tone}>
        <span>{notice.text}{notice.tone === "error" && " To copy it yourself, use Exact text and Select all text."}</span>
      </Note>}
    </div>
  </Dialog>;
}
