import { useRef, useState } from "react";
import { AnnouncementDialog, AnnouncementView, PREVIEW_MODES } from "./announcement-preview";
import type { PreviewMode } from "./announcement-preview";
import { DEFAULT_TEMPLATE, EXPORT_TOKENS, renderDraftExport, selectedTemplate, splitExportNotes } from "./domain/discord-export";
import type { ExportCommand } from "./domain/discord-export";
import type { SnapshotV3 } from "./domain/model";
import { Dialog } from "./ui/dialog";
import { Note, Segmented } from "./ui/feedback";
import { WheelAdvisory } from "./wheel-advisory";

/** What each field inserts. These follow renderDiscordExport. */
export const FIELD_HELP: Record<(typeof EXPORT_TOKENS)[number], string> = {
  current: "The Now Playing singer, marked for mention. Reads (none) when the queue is empty.",
  next: "The Next in Line singer, marked for mention. Reads (none) when nobody is waiting.",
  queue: "Everyone waiting after Next in Line, one list line each. Now Playing and Next in Line are left out. Empty when nobody else is waiting.",
  held: "Everyone on hold, listed in a code block. Reads (none) when Holding is empty.",
  wheel_link: "The saved external song wheel URL as a link line. Inserts nothing when no valid URL is saved.",
};

type Draft = {
  readonly id: string;
  /** The saved text this edit started from. A different saved text retires the edit. */
  readonly baseName: string;
  readonly baseMarkdown: string;
  readonly name: string;
  readonly markdown: string;
};

export function TemplateScreen({ snapshot, message, previewMode, setPreviewMode, apply, suppressed = false }: {
  /** True while the screen is hidden or another modal surface is open. */
  suppressed?: boolean;
  snapshot: SnapshotV3;
  message: { readonly text: string; readonly warnings: readonly string[] };
  previewMode: PreviewMode;
  setPreviewMode: (mode: PreviewMode) => void;
  /** Returns why the change was refused. */
  apply: (command: ExportCommand) => string | undefined;
}) {
  const { templates, settings } = snapshot.durable;
  const selected = selectedTemplate(snapshot);
  const { mode } = settings.discordExport;
  const id = selected?.id ?? "";
  const baseName = selected?.name ?? "";
  const baseMarkdown = (selected ?? DEFAULT_TEMPLATE).markdown;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [problem, setProblem] = useState("");
  const [switching, setSwitching] = useState<string | null>(null);
  const [draftView, setDraftView] = useState<PreviewMode | null>(null);
  const markdownField = useRef<HTMLTextAreaElement>(null);
  const wheelField = useRef<HTMLInputElement>(null);
  const saved = splitExportNotes(message.warnings);
  const showWheelField = () => requestAnimationFrame(() => wheelField.current?.focus());

  const live = draft && draft.id === id && draft.baseName === baseName && draft.baseMarkdown === baseMarkdown ? draft : null;
  const name = live?.name ?? baseName;
  const markdown = live?.markdown ?? baseMarkdown;
  const dirty = name !== baseName || markdown !== baseMarkdown;
  const edit = (changes: Partial<Draft>) => {
    setProblem("");
    setDraft({ id, baseName, baseMarkdown, name, markdown, ...changes });
  };
  const run = (command: ExportCommand) => setProblem(apply(command) ?? "");

  function select(next: string) {
    if (dirty) setSwitching(next);
    else run({ type: "select", id: next });
  }

  function insert(token: string) {
    const field = markdownField.current;
    const start = field?.selectionStart ?? markdown.length;
    const end = field?.selectionEnd ?? start;
    const text = `{{${token}}}`;
    edit({ markdown: markdown.slice(0, start) + text + markdown.slice(end) });
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + text.length, start + text.length);
    });
  }

  return <div className="screen">
    <h1 tabIndex={-1} data-focus="screen-heading">Announcement template</h1>
    <section className="card" aria-labelledby="format-heading">
      <h2 id="format-heading">Template and format</h2>
      <label className="field">Template in use
        <select value={id} onChange={(event) => select(event.currentTarget.value)}>
          <option value="">{DEFAULT_TEMPLATE.name}</option>
          {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
      </label>
      <label className="field">Mention format
        <select value={mode} onChange={(event) => run({ type: "mode", mode: event.currentTarget.value === "id" ? "id" : "username" })}>
          <option value="username">Plain usernames</option>
          <option value="id">Discord ID markup (experimental)</option>
        </select>
      </label>
      <p className="muted">{mode === "id" ?
        "ID markup is experimental. Verify current and next mentions in the Discord composer before sending." :
        "Current and next are marked with plain @usernames. Select the accounts in Discord to create mentions."}</p>
      <form key={settings.externalWheelUrl ?? ""} className="inline-form" onSubmit={(event) => {
        event.preventDefault();
        run({ type: "wheel-url", url: String(new FormData(event.currentTarget).get("url") ?? "") });
      }}>
        <label className="field">External song wheel URL
          <input ref={wheelField} name="url" type="url" data-focus="wheel-url" defaultValue={settings.externalWheelUrl} />
        </label>
        <button type="submit" className="button">Save wheel URL</button>
      </form>
    </section>

    <section className="card" aria-labelledby="editor-heading">
      <h2 id="editor-heading">{selected ? "Edit saved template" : "Customize the default format"}</h2>
      {!selected && <p className="muted">The default format cannot be changed. Save your version as a named template.</p>}
      <form onSubmit={(event) => {
        event.preventDefault();
        run({ type: "save-template", create: !selected, template: { id: selected?.id ?? crypto.randomUUID(), name, markdown } });
      }}>
        <label className="field">Template name
          <input value={name} maxLength={80} required onChange={(event) => edit({ name: event.target.value })} />
        </label>
        <label className="field">Template Markdown
          <textarea ref={markdownField} className="exact-text" rows={14} required spellCheck={false} value={markdown}
            onChange={(event) => edit({ markdown: event.target.value })} />
        </label>
        <div className="button-row" role="group" aria-label="Insert a field">
          <span className="muted">Insert:</span>
          {EXPORT_TOKENS.map((token) => <button key={token} type="button" className="button button--compact"
            title={FIELD_HELP[token]} aria-describedby={`field-help-${token}`}
            onClick={() => insert(token)}>{`{{${token}}}`}</button>)}
        </div>
        <details className="field-help">
          <summary>What the fields insert</summary>
          <dl>
            {EXPORT_TOKENS.map((token) => <div key={token}>
              <dt><code>{`{{${token}}}`}</code></dt><dd id={`field-help-${token}`}>{FIELD_HELP[token]}</dd>
            </div>)}
          </dl>
        </details>
        <div role="status">
          {problem ? <Note tone="error">{problem}</Note> :
            dirty && <Note tone="warning">Unsaved changes. The preview and Copy use the saved template.</Note>}
        </div>
        <div className="button-row">
          <button type="submit" className="button button--primary">{selected ? "Save template" : "Save as new template"}</button>
          <button type="button" className="button" disabled={!dirty} onClick={() => { setDraft(null); setProblem(""); }}>
            Discard changes
          </button>
          <button type="button" className="button" disabled={!dirty} aria-haspopup="dialog"
            title={dirty ? "See your unsaved edits with the current queue" : "There are no unsaved edits to preview"}
            onClick={() => setDraftView("rendered")}>Preview draft</button>
          {selected && <button type="button" className="button" onClick={() => run({ type: "delete-template", id: selected.id })}>
            Delete template
          </button>}
        </div>
      </form>
    </section>

    <section className="card" aria-labelledby="saved-preview-heading">
      <div className="card__heading">
        <h2 id="saved-preview-heading">Preview of the saved announcement</h2>
        <Segmented legend="Preview mode" name="template-preview" value={previewMode} options={PREVIEW_MODES}
          onChange={setPreviewMode} />
      </div>
      <div className="preview-frame preview-frame--tall" role="region" aria-label="Saved announcement preview" tabIndex={0}>
        <AnnouncementView text={message.text} mode={previewMode} />
      </div>
      <div className="preview-meta">
        <p className="muted">{message.text.length.toLocaleString()} characters</p>
        {saved.wheelLinkOmitted && <WheelAdvisory configureLabel="Go to the wheel URL field" configure={showWheelField} />}
      </div>
      {saved.warnings.map((warning) => <Note key={warning} tone="warning">{warning}</Note>)}
    </section>

    {draftView && dirty && !suppressed && <AnnouncementDialog title="Unsaved draft preview"
      explanation={`Your unsaved edits to ${selected?.name ?? "the default format"}, shown with the current queue. Nothing is saved or selected, and Copy still uses the saved template.`}
      text={renderDraftExport(snapshot, markdown).text} warnings={renderDraftExport(snapshot, markdown).warnings}
      mode={draftView} setMode={setDraftView} onClose={() => setDraftView(null)}
      configureWheel={() => { setDraftView(null); showWheelField(); }} />}

    {switching !== null && !suppressed && <Dialog title="Discard unsaved template changes?" size="small" onDismiss={() => setSwitching(null)}
      footer={<>
        <button type="button" className="button" data-autofocus onClick={() => setSwitching(null)}>Keep editing</button>
        <button type="button" className="button button--danger" onClick={() => {
          setDraft(null);
          setSwitching(null);
          run({ type: "select", id: switching });
        }}>Discard and switch</button>
      </>}>
      <p>Your edits to {selected?.name ?? "the default format"} have not been saved. Switching templates discards them.</p>
    </Dialog>}
  </div>;
}
