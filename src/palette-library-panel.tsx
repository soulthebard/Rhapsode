/**
 * The palette library in Settings: the core foundations, the bundled musical palettes and the manager's own, with
 * duplicating, creating, editing and deleting, and the palette of each section. All the rules are in
 * domain/palette-library.ts. This file renders them and asks for confirmation before a delete.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { ThemeSettings } from "./domain/model";
import {
  EMPTY_DRAFT, assignSectionPalette, checkDraft, deletePalette, describeDelete, draftFrom, hasErrors, isHex, paletteLibrary,
  paletteReferences, savePalette,
} from "./domain/palette-library";
import type { Check, LibraryEntry, PaletteDraft } from "./domain/palette-library";
import { PALETTES, blendColors, deriveLight, deriveTokens, paletteColors } from "./domain/theme";
import type { Appearance, Intensity, PaletteId, ThemeColors } from "./domain/theme";
import { THEME_LIMITS } from "./domain/theme-settings";
import { Dialog } from "./ui/dialog";
import { Icon } from "./ui/icons";

export interface SectionInfo { readonly id: string; readonly title: string; readonly official: boolean }

const GROUPS: readonly { group: LibraryEntry["group"]; title: string; note: string }[] = [
  { group: "core", title: "Core foundations", note: "The base the other palettes blend with. Laurel is the default." },
  { group: "bundled", title: "Bundled musical palettes", note: "EPIC's nine saga palettes and Palimpsest. They cannot be edited, but they can be duplicated." },
  { group: "custom", title: "Your palettes", note: "Palettes you made. You can edit, duplicate and delete them." },
];

/** A palette's colors in one appearance, for its swatches. */
function coloursOf(theme: ThemeSettings, id: string, appearance: Appearance): ThemeColors | undefined {
  if (Object.hasOwn(PALETTES, id)) return paletteColors(id as PaletteId, appearance);
  const custom = theme.customPalettes.find((palette) => palette.id === id);
  if (!custom) return undefined;
  const dark: ThemeColors = custom.dark;
  return appearance === "dark" ? dark : custom.light ?? deriveLight(dark);
}

function Swatches({ colors, label }: { colors: ThemeColors | undefined; label: string }) {
  if (!colors) return null;
  const parts = [colors.canvas, colors.surface, colors.accent, colors.foreground, ...(colors.secondary ? [colors.secondary] : [])];
  return <span className="swatches" role="img" aria-label={`${label}: ${parts.join(", ")}`}>
    {parts.map((color, index) => <span key={index} className="swatches__chip" style={{ background: color }} />)}
  </span>;
}

/** The palette choices as grouped options, for a select. */
export function PaletteOptions({ theme }: { theme: ThemeSettings }) {
  const library = paletteLibrary(theme);
  return <>
    {GROUPS.map(({ group, title }) => {
      const entries = library.filter((entry) => entry.group === group);
      return entries.length === 0 ? null : <optgroup key={group} label={title}>
        {entries.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
      </optgroup>;
    })}
  </>;
}

/** One section's palette. Its first option goes back to what the section had before: the built-in pairing or the foundation. */
export function SectionPaletteSelect({ theme, section, save }: { theme: ThemeSettings; section: SectionInfo; save: (theme: ThemeSettings) => void }) {
  const assigned = Object.hasOwn(theme.sectionPalettes, section.id) ? theme.sectionPalettes[section.id] : undefined;
  const value = assigned !== undefined && paletteLibrary(theme).some((entry) => entry.id === assigned) ? assigned : "";
  return <label className="field">{section.title} palette
    <select value={value} onChange={(event) => save(assignSectionPalette(theme, section.id, event.target.value || undefined))}>
      <option value="">Built in, or the foundation</option>
      <PaletteOptions theme={theme} />
    </select>
  </label>;
}

export function PaletteLibraryPanel({ theme, sections, saveTheme }: {
  theme: ThemeSettings;
  sections: readonly SectionInfo[];
  saveTheme: (theme: ThemeSettings) => void;
}) {
  const [editor, setEditor] = useState<{ id: string | undefined; draft: PaletteDraft } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  // What the last save or delete did, said in words for everyone, and where focus goes once a deleted palette's own button is gone.
  const [notice, setNotice] = useState("");
  const [refocus, setRefocus] = useState(false);
  const newButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!refocus || removing) return;
    newButton.current?.focus();
    setRefocus(false);
  }, [refocus, removing]);
  const library = paletteLibrary(theme);
  const titleOf = (sectionId: string) => sections.find((section) => section.id === sectionId)?.title ?? sectionId;

  function duplicate(entry: LibraryEntry) {
    const start = draftFrom(theme, entry.id);
    if (start) setEditor({ id: undefined, draft: { ...start, name: `${entry.name} copy` } });
  }
  const removingName = removing ? library.find((entry) => entry.id === removing)?.name : undefined;

  return <section className="card" aria-labelledby="library-heading">
    <h2 id="library-heading">Palette library</h2>
    <p className="muted">Every palette has a dark and a light appearance. Choose one for Fixed mode above, give one to a section below, or make your own.</p>
    {GROUPS.map(({ group, title, note }) => {
      const entries = library.filter((entry) => entry.group === group);
      return <div key={group} className="library-group" role="group" aria-labelledby={`library-${group}`}>
        <h3 id={`library-${group}`}>{title}</h3>
        <p className="muted">{entries.length === 0 ? "You have not made any palettes yet." : note}</p>
        {entries.length > 0 && <ul className="library-list">
          {entries.map((entry) => <li key={entry.id} className="library-item">
            <span className="library-item__name">{entry.name}</span>
            <span className="library-item__swatches">
              <Swatches colors={coloursOf(theme, entry.id, "dark")} label={`${entry.name}, dark`} />
              <Swatches colors={coloursOf(theme, entry.id, "light")} label={`${entry.name}, light`} />
            </span>
            <span className="library-item__actions">
              <button type="button" className="button button--compact" aria-label={`Duplicate ${entry.name}`} onClick={() => duplicate(entry)}>
                <Icon name="copy" />Duplicate
              </button>
              {entry.group === "custom" && <>
                <button type="button" className="button button--compact" aria-label={`Edit ${entry.name}`}
                  onClick={() => { const draft = draftFrom(theme, entry.id); if (draft) setEditor({ id: entry.id, draft }); }}>
                  <Icon name="pencil" />Edit
                </button>
                <button type="button" className="button button--compact" aria-label={`Delete ${entry.name}`} onClick={() => setRemoving(entry.id)}>
                  <Icon name="close" />Delete
                </button>
              </>}
            </span>
          </li>)}
        </ul>}
      </div>;
    })}
    <div className="library-actions">
      <button type="button" ref={newButton} className="button" disabled={theme.customPalettes.length >= THEME_LIMITS.customPalettes}
        onClick={() => setEditor({ id: undefined, draft: EMPTY_DRAFT })}>
        <Icon name="plus" />New palette
      </button>
      <p className="muted" role="status">{notice}</p>
    </div>

    <h3>Section palettes</h3>
    <p className="muted">A section with a palette uses it for the theme while one of its songs is being performed, and its accent colors the section
      on the wheel. A section with none keeps its built-in palette, or the foundation. You can also set this from Songs.</p>
    <div className="section-palettes">
      {sections.map((section) => <SectionPaletteSelect key={section.id} theme={theme} section={section} save={saveTheme} />)}
    </div>

    {editor && <PaletteEditor theme={theme} editingId={editor.id} initial={editor.draft} onCancel={() => setEditor(null)}
      onSave={(draft) => {
        const saved = savePalette(theme, editor.id, draft);
        if (!saved) return;
        saveTheme(saved.theme);
        setNotice(`Saved ${draft.name.trim()}.`);
        setEditor(null);
      }} />}

    {removing && removingName && <Dialog title={`Delete ${removingName}?`} size="small" onDismiss={() => setRemoving(null)}
      footer={<>
        <button type="button" className="button" data-autofocus onClick={() => setRemoving(null)}>Keep palette</button>
        <button type="button" className="button button--danger" onClick={() => { saveTheme(deletePalette(theme, removing)); setNotice(`Deleted ${removingName}.`); setRefocus(true); setRemoving(null); }}>Delete palette</button>
      </>}>
      <ul className="plain-list">
        {describeDelete(theme, removing, titleOf).map((line) => <li key={line}>{line}</li>)}
      </ul>
      <p className="muted">{paletteReferences(theme, removing).sections.length + (paletteReferences(theme, removing).fixed ? 1 : 0) > 0 ?
        "Nothing is left pointing at a palette that is gone." : "This cannot be undone."} Your songs, queue and other settings are not touched.</p>
    </Dialog>}
  </section>;
}

// ---------------------------------------------------------------------------------------------------------------------

type Role = "canvas" | "surface" | "accent" | "foreground" | "secondary";
const ROLES: readonly { role: Role; label: string; optional?: true }[] = [
  { role: "canvas", label: "Canvas" }, { role: "surface", label: "Surface" }, { role: "accent", label: "Accent" },
  { role: "foreground", label: "Text" }, { role: "secondary", label: "Secondary accent (optional)", optional: true },
];

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const invalid = value !== "" && !isHex(value);
  return <div className="color-field">
    <label className="field">{label}
      <input type="text" value={value} spellCheck={false} autoComplete="off" maxLength={7} aria-invalid={invalid || undefined}
        onChange={(event) => onChange(event.target.value.startsWith("#") || event.target.value === "" ? event.target.value : `#${event.target.value}`)} />
    </label>
    <input type="color" className="color-field__picker" aria-label={`Pick ${label.toLowerCase()}`} value={isHex(value) ? value.toLowerCase() : "#000000"}
      onChange={(event) => onChange(event.target.value.toUpperCase())} />
  </div>;
}

function AppearanceFields({ title, colors, set }: { title: string; colors: PaletteDraft["dark"]; set: (role: Role, value: string) => void }) {
  return <fieldset className="color-fields">
    <legend>{title}</legend>
    {ROLES.map(({ role, label }) => <ColorField key={role} label={`${title} ${label.toLowerCase()}`} value={colors[role]} onChange={(value) => set(role, value)} />)}
  </fieldset>;
}

const PREVIEW_INTENSITIES: readonly Intensity[] = ["subtle", "tinted", "immersive"];

/** The palette as the app would show it, in each appearance and intensity, with the app's own derived text colors. */
function Preview({ theme, draft }: { theme: ThemeSettings; draft: PaletteDraft }) {
  const valid = (colors: PaletteDraft["dark"]): ThemeColors | undefined => isHex(colors.canvas) && isHex(colors.surface) && isHex(colors.accent) && isHex(colors.foreground) ?
    { canvas: colors.canvas, surface: colors.surface, accent: colors.accent, foreground: colors.foreground, ...(isHex(colors.secondary) ? { secondary: colors.secondary } : {}) } : undefined;
  const dark = valid(draft.dark);
  const light = draft.explicitLight ? valid(draft.light) : dark ? deriveLight(dark) : undefined;
  return <div className="preview" role="group" aria-label="Preview">
    {(["dark", "light"] as const).flatMap((appearance) => PREVIEW_INTENSITIES.map((intensity) => {
      const chosen = appearance === "dark" ? dark : light;
      if (!chosen) return <div key={`${appearance}-${intensity}`} className="preview__cell preview__cell--empty">Fix the colors to preview</div>;
      const blended = blendColors(chosen, paletteColors(theme.base, appearance), false, intensity);
      const tokens = deriveTokens(blended, appearance);
      return <div key={`${appearance}-${intensity}`} className="preview__cell" style={{ background: tokens.canvas, color: tokens.foreground }}>
        <span className="preview__label" style={{ color: tokens["secondary-foreground"] }}>{appearance === "dark" ? "Dark" : "Light"}, {intensity}</span>
        <span className="preview__surface" style={{ background: tokens.surface, borderColor: tokens.divider }}>
          <span style={{ color: tokens["accent-text"] }}>Accent text</span>
          <span className="preview__button" style={{ background: tokens.accent, color: tokens["on-accent"] }}>Action</span>
          {blended.secondary && <span className="preview__mark" style={{ background: tokens.expressive }} aria-hidden="true" />}
        </span>
      </div>;
    }))}
  </div>;
}

const LEVEL_WORD: Record<Check["level"], string> = { ok: "Pass", warning: "Check", error: "Fix" };

function PaletteEditor({ theme, editingId, initial, onSave, onCancel }: {
  theme: ThemeSettings;
  editingId: string | undefined;
  initial: PaletteDraft;
  onSave: (draft: PaletteDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const nameId = useId();
  const checks = checkDraft(theme, draft, editingId);
  const blocked = hasErrors(checks);
  const setColor = (appearance: "dark" | "light") => (role: Role, value: string) =>
    setDraft((previous) => ({ ...previous, [appearance]: { ...previous[appearance], [role]: value } }));
  return <Dialog title={editingId ? "Edit palette" : "New palette"} size="review" onDismiss={onCancel}
    footer={<>
      <button type="button" className="button" onClick={onCancel}>Cancel</button>
      <button type="submit" form="palette-form" className="button button--primary" disabled={blocked}>Save palette</button>
    </>}>
    <form id="palette-form" className="palette-form" noValidate onSubmit={(event) => { event.preventDefault(); if (!blocked) onSave(draft); }}>
      <p className="muted">Colors are six-digit hex values such as #1A2B3C. Text and accent colors that are too faint are adjusted when the app uses
        them, and the checks below say so. Bundled palettes are never changed.</p>
      <label className="field" htmlFor={nameId}>Name
        <input id={nameId} type="text" data-autofocus value={draft.name} maxLength={THEME_LIMITS.nameLength + 10} autoComplete="off"
          onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
      </label>
      <div className="palette-form__columns">
        <AppearanceFields title="Dark" colors={draft.dark} set={setColor("dark")} />
        <div>
          <label className="check"><input type="checkbox" checked={draft.explicitLight}
            onChange={(event) => setDraft({ ...draft, explicitLight: event.target.checked })} />
            <span>Choose the light colors myself<small>Otherwise they are derived from the dark ones</small></span></label>
          {draft.explicitLight ? <AppearanceFields title="Light" colors={draft.light} set={setColor("light")} /> :
            <p className="muted">The light appearance is derived from the dark colors. The preview shows it.</p>}
        </div>
      </div>
      <Preview theme={theme} draft={draft} />
      <h3>Checks</h3>
      <ul className="checks" aria-live="polite">
        {checks.map((check) => <li key={check.message} data-level={check.level}><strong>{LEVEL_WORD[check.level]}.</strong> {check.message}</li>)}
      </ul>
    </form>
  </Dialog>;
}
