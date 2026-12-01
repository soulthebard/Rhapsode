import { DEFAULT_TEMPLATE, EXPORT_TOKENS, selectedTemplate } from "./domain/discord-export";
import type { ExportCommand, renderDiscordExport } from "./domain/discord-export";
import type { SnapshotV3 } from "./domain/model";

export function ExportPanel({ snapshot, message, apply }: {
  snapshot: SnapshotV3;
  message: ReturnType<typeof renderDiscordExport>;
  apply: (command: ExportCommand) => void;
}) {
  const { templates, settings } = snapshot.durable;
  const selected = selectedTemplate(snapshot);
  const edited = selected ?? DEFAULT_TEMPLATE;
  const { mode } = settings.discordExport;
  return <section aria-labelledby="discord-preview" className="discord-export">
    <h2 id="discord-preview">Discord message preview</h2>
    <div className="actions">
      <label>Template{" "}
        <select value={selected?.id ?? ""} onChange={(event) => apply({ type: "select", id: event.currentTarget.value })}>
          <option value="">{DEFAULT_TEMPLATE.name}</option>
          {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
      </label>
      <label>Mention format{" "}
        <select value={mode} onChange={(event) => apply({
          type: "mode", mode: event.currentTarget.value === "id" ? "id" : "username",
        })}>
          <option value="username">Plain usernames</option>
          <option value="id">Discord ID markup (experimental)</option>
        </select>
      </label>
    </div>
    <p>{mode === "id" ?
      "ID markup is experimental. Verify current and next mentions in the Discord composer before sending." :
      "Current and next are marked with plain @usernames. Select the accounts in Discord to create mentions."}</p>
    <textarea className="export-text" aria-label="Copy-ready Discord Markdown" rows={10} readOnly value={message.text} />
    <p>{message.text.length.toLocaleString()} characters</p>
    {message.warnings.length > 0 && <ul className="export-warnings">
      {message.warnings.map((warning) => <li key={warning}>{warning}</li>)}
    </ul>}
    <details>
      <summary>Export settings</summary>
      <form key={settings.externalWheelUrl ?? ""} onSubmit={(event) => {
        event.preventDefault();
        apply({ type: "wheel-url", url: String(new FormData(event.currentTarget).get("url") ?? "") });
      }}>
        <label>External song wheel URL <input name="url" type="url" defaultValue={settings.externalWheelUrl} /></label>
        <div><button type="submit">Save wheel URL</button></div>
      </form>
      <form key={JSON.stringify(edited)} onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        apply({
          type: "save-template", create: !selected,
          template: {
            id: selected?.id ?? crypto.randomUUID(),
            name: String(fields.get("name") ?? ""), markdown: String(fields.get("markdown") ?? ""),
          },
        });
      }}>
        <label>Template name <input name="name" defaultValue={selected?.name ?? ""} maxLength={80} required /></label>
        <label>Template Markdown <textarea className="export-text" name="markdown" rows={10} defaultValue={edited.markdown} required /></label>
        <p>Fields: {EXPORT_TOKENS.map((token) => `{{${token}}}`).join(", ")}. Preview and Copy use the saved template.</p>
        <div className="actions">
          <button type="submit">{selected ? "Save template" : "Save as new template"}</button>
          {selected && <button type="button" onClick={() => apply({ type: "delete-template", id: selected.id })}>Delete template</button>}
        </div>
      </form>
    </details>
  </section>;
}
