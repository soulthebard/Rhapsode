import { useEffect, useRef, useState } from "react";
import { AnnouncementDialog, AnnouncementView, PREVIEW_MODES } from "./announcement-preview";
import type { PreviewMode } from "./announcement-preview";
import { DEFAULT_TEMPLATE, EXPORT_TOKENS, renderDraftExport, safeWheelUrl, selectedTemplate, splitExportNotes } from "./domain/discord-export";
import type { ExportCommand } from "./domain/discord-export";
import { applyStyleEdit } from "./domain/list-style";
import type { Settings, Snapshot, TemplateLists } from "./domain/model";
import { DEFAULT_WHEEL_URL, effectiveWheelUrl } from "./domain/wheel-url";
import { HOLDING_EMPTY_HINT, RowStyleFields } from "./row-style";
import { Dialog } from "./ui/dialog";
import { Note, Segmented } from "./ui/feedback";
import { WheelAdvisory } from "./wheel-advisory";

/** What each field inserts. These follow renderDiscordExport. */
export const FIELD_HELP: Record<(typeof EXPORT_TOKENS)[number], string> = {
  current: "The Now Playing singer, as a Discord mention by ID when they have one, and as @username when not. Reads (none) when the queue is empty.",
  next: "The Next in Line singer, as a Discord mention by ID when they have one, and as @username when not. Reads (none) when nobody is waiting.",
  queue: "Everyone waiting after Next in Line, one list line each. Now Playing and Next in Line are left out. Empty when nobody else is waiting.",
  held: "Everyone on hold, listed in a code block. When nobody is on hold, the whole section is left out: this field, its code block, its heading line just above, and a blank line.",
  cast: "The committed group cast, written as the cast announcement: the song as a heading, then one line per role, each singer by their chosen display name or Discord username. Nobody is mentioned. Inserts nothing unless the song is cast as a Group, and a line holding only this field is then left out.",
  cast_mentions: "The same cast announcement, with each singer written as a Discord mention by ID when they have one, and as @username when not. Use this only on a server where mentions are welcome. Left out like the cast field.",
  wheel_link: "The song wheel link line: Rhapsode's own wheel unless another address is saved. Inserts nothing when the link is left out or the saved address is not a valid web link.",
};

/** What a styled list field inserts, in place of the default description. */
const STYLED_HELP: Partial<Record<(typeof EXPORT_TOKENS)[number], string>> = {
  queue: "The waiting singers, written in this template’s row format below.",
  held: "Everyone on hold, written in this template’s row format below. No code block is added. When nobody is on hold, the whole section is left out, unless the row format says what an empty list reads.",
};

type WheelLink = "default" | "custom" | "omitted";

/**
 * The three states of the {{wheel_link}} field, each named: Rhapsode's own wheel (nothing saved), a custom address the
 * manager typed, and no link at all. Saving applies the chosen one. A custom address is checked before anything changes.
 */
function WheelLinkForm({ settings, field, run, reject }: {
  settings: Settings;
  field: React.RefObject<HTMLInputElement | null>;
  /** Applies the command, and returns why it was refused, if it was. */
  run: (command: ExportCommand) => string | undefined;
  reject: (message: string) => void;
}) {
  const saved: WheelLink = settings.wheelLinkOmitted ? "omitted" : settings.externalWheelUrl ? "custom" : "default";
  const [choice, setChoice] = useState<WheelLink>(saved);
  const choose = (next: WheelLink) => {
    setChoice(next);
    if (next === "custom") requestAnimationFrame(() => field.current?.focus());
  };
  return <form className="wheel-link" onSubmit={(event) => {
    event.preventDefault();
    if (choice === "default") run({ type: "wheel-link", choice: "default" });
    else if (choice === "omitted") run({ type: "wheel-link", choice: "omitted" });
    else {
      const url = String(new FormData(event.currentTarget).get("url") ?? "").trim();
      if (!url) reject("Enter the song wheel address, or choose the Rhapsode wheel.");
      else if (!run({ type: "wheel-url", url }) && safeWheelUrl(url) === safeWheelUrl(DEFAULT_WHEEL_URL)) {
        // Saving the default address stores nothing, so the form shows the choice that is now saved: the Rhapsode wheel.
        setChoice("default");
        if (field.current) field.current.value = "";
      }
    }
  }}>
    <fieldset className="choices">
      <legend>Song wheel link</legend>
      <label>
        <input type="radio" name="wheel-link" checked={choice === "default"} onChange={() => choose("default")} />
        <span>Rhapsode wheel<small>The default: {DEFAULT_WHEEL_URL}</small></span>
      </label>
      <label>
        <input type="radio" name="wheel-link" checked={choice === "custom"} onChange={() => choose("custom")} />
        <span>Custom address<small>Another wheel, such as an external one. It is used exactly as saved.</small></span>
      </label>
      <label>
        <input type="radio" name="wheel-link" checked={choice === "omitted"} onChange={() => choose("omitted")} />
        <span>No wheel link<small>The link line is left out of the announcement.</small></span>
      </label>
    </fieldset>
    <div className="inline-form">
      <label className="field">External song wheel URL
        <input ref={field} name="url" type="url" data-focus="wheel-url" disabled={choice !== "custom"}
          defaultValue={settings.externalWheelUrl ?? ""} placeholder={effectiveWheelUrl(undefined)} />
      </label>
      <button type="submit" className="button">Save wheel link</button>
    </div>
    <p className="muted">Where the <code>{"{{wheel_link}}"}</code> field sits, the announcement links to the choice saved here.
      It makes no difference to a template without that field.</p>
  </form>;
}

type Draft = {
  readonly id: string;
  /** The saved text this edit started from. A different saved text retires the edit. */
  readonly baseName: string;
  readonly baseMarkdown: string;
  readonly baseLists: string;
  readonly name: string;
  readonly markdown: string;
  /** Row formats saved with this template. Editing the Markdown keeps them. */
  readonly lists: TemplateLists | undefined;
};

export function TemplateScreen({
  snapshot, message, previewMode, setPreviewMode, apply, suppressed = false, importDesign, onDirtyChange,
}: {
  /** True while the screen is hidden or another modal surface is open. */
  suppressed?: boolean;
  /** Opens the announcement importer. Unsaved edits stay here. */
  importDesign: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  snapshot: Snapshot;
  message: { readonly text: string; readonly warnings: readonly string[] };
  previewMode: PreviewMode;
  setPreviewMode: (mode: PreviewMode) => void;
  /** Returns why the change was refused. */
  apply: (command: ExportCommand) => string | undefined;
}) {
  const { templates, settings } = snapshot.durable;
  const selected = selectedTemplate(snapshot);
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

  const baseLists = JSON.stringify(selected?.lists ?? null);
  const live = draft && draft.id === id && draft.baseName === baseName && draft.baseMarkdown === baseMarkdown &&
    draft.baseLists === baseLists ? draft : null;
  const name = live?.name ?? baseName;
  const markdown = live?.markdown ?? baseMarkdown;
  const lists = live ? live.lists : selected?.lists;
  const dirty = name !== baseName || markdown !== baseMarkdown || JSON.stringify(lists ?? null) !== baseLists;
  const edit = (changes: Partial<Draft>) => {
    setProblem("");
    setDraft({ id, baseName, baseMarkdown, baseLists, name, markdown, lists, ...changes });
  };
  /** A list without a row format of its own returns to the default rows. */
  const editLists = (next: TemplateLists) => edit({ lists: next.queue || next.held ? next : undefined });
  const run = (command: ExportCommand) => setProblem(apply(command) ?? "");
  const runWheel = (command: ExportCommand) => {
    const refused = apply(command);
    setProblem(refused ?? "");
    return refused;
  };
  const help = (token: (typeof EXPORT_TOKENS)[number]) =>
    (token === "queue" && lists?.queue) || (token === "held" && lists?.held) ? STYLED_HELP[token] as string : FIELD_HELP[token];

  const dirtyListener = useRef(onDirtyChange);
  dirtyListener.current = onDirtyChange;
  useEffect(() => { dirtyListener.current?.(dirty); }, [dirty]);
  useEffect(() => () => dirtyListener.current?.(false), []);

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
      <p className="muted">Now Playing and Next in line are written as Discord mentions when the singer has a saved
        Discord ID, and as @username when they do not. Everyone else is listed by name, without a mention.</p>
      <WheelLinkForm key={settings.wheelLinkOmitted ? "omitted" : settings.externalWheelUrl ?? ""} settings={settings}
        field={wheelField} run={runWheel} reject={setProblem} />
    </section>

    <section className="card" aria-labelledby="editor-heading">
      <h2 id="editor-heading">{selected ? "Edit saved template" : "Customize the default format"}</h2>
      {!selected && <p className="muted">The default format cannot be changed. Save your version as a named template.</p>}
      <form onSubmit={(event) => {
        event.preventDefault();
        run({ type: "save-template", create: !selected,
          template: { id: selected?.id ?? crypto.randomUUID(), name, markdown, ...(lists ? { lists } : {}) } });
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
            title={help(token)} aria-describedby={`field-help-${token}`}
            onClick={() => insert(token)}>{`{{${token}}}`}</button>)}
        </div>
        <details className="field-help">
          <summary>What the fields insert</summary>
          <dl>
            {EXPORT_TOKENS.map((token) => <div key={token}>
              <dt><code>{`{{${token}}}`}</code></dt><dd id={`field-help-${token}`}>{help(token)}</dd>
            </div>)}
          </dl>
        </details>
        {lists && <div className="row-formats">
          {lists.queue && <RowStyleFields legend="Row format for {{queue}}" style={lists.queue}
            change={(change) => editLists({ ...lists, queue: {
              ...applyStyleEdit(lists.queue as NonNullable<TemplateLists["queue"]>, change),
              includesNext: (lists.queue as NonNullable<TemplateLists["queue"]>).includesNext,
            } })}>
            <label className="check">
              <input type="checkbox" checked={lists.queue.includesNext} onChange={(event) => editLists({
                ...lists, queue: { ...(lists.queue as NonNullable<TemplateLists["queue"]>), includesNext: event.currentTarget.checked },
              })} />
              The list starts with Next in line
            </label>
            <button type="button" className="button button--compact" onClick={() => {
              const { queue: _removed, ...rest } = lists;
              editLists(rest);
            }}>Use the default waiting rows</button>
          </RowStyleFields>}
          {lists.held && <RowStyleFields legend="Row format for {{held}}" style={lists.held} emptyHint={HOLDING_EMPTY_HINT}
            change={(change) => editLists({ ...lists, held: applyStyleEdit(lists.held as NonNullable<TemplateLists["held"]>, change) })}>
            <button type="button" className="button button--compact" onClick={() => {
              const { held: _removed, ...rest } = lists;
              editLists(rest);
            }}>Use the default Holding block</button>
          </RowStyleFields>}
        </div>}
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
          <button type="button" className="button" data-focus="import-design" onClick={importDesign}>
            Import Existing Design
          </button>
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
      text={renderDraftExport(snapshot, markdown, lists).text}
      warnings={renderDraftExport(snapshot, markdown, lists).warnings}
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
