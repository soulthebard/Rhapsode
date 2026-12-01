/**
 * The compact controls for a list row format: the literal text around each
 * singer, optional numbering, and what an empty list reads. The template editor
 * and the announcement import share them.
 */
import type { ReactNode } from "react";
import { describeStyle, SEPARATOR_LIMIT, STYLE_TEXT_LIMIT } from "./domain/list-style";
import type { StyleEdit } from "./domain/list-style";
import type { ListStyle } from "./domain/model";

/** What the empty-list text does for Holding, where an empty list otherwise hides the whole section. */
export const HOLDING_EMPTY_HINT = "Leave this blank to hide the whole Holding section while nobody is held. Text here is shown instead.";

const separatorName = (separator: string) =>
  separator === "\n" ? "One singer per line." :
    `Singers share a line, separated by “${separator.slice(0, SEPARATOR_LIMIT).replace(/\n/g, "↵")}”.`;

export function RowStyleFields({ legend, style, change, emptyHint, children }: {
  legend: string;
  style: ListStyle;
  change: (edit: StyleEdit) => void;
  /** Explains what the empty-list text does for this list. */
  emptyHint?: string;
  /** Extra controls or a reset action for this list. */
  children?: ReactNode;
}) {
  return <fieldset className="row-style">
    <legend>{legend}</legend>
    <p className="row-style__sample">Looks like <code>{describeStyle(style)}</code></p>
    <p className="muted">{separatorName(style.separator)} Spaces count.</p>
    <div className="row-style__fields">
      <label className="field">Text before each singer
        <input value={style.prefix} maxLength={STYLE_TEXT_LIMIT} autoComplete="off" spellCheck={false}
          onChange={(event) => change({ prefix: event.target.value })} />
      </label>
      <label className="field">Text after each singer
        <input value={style.suffix} maxLength={STYLE_TEXT_LIMIT} autoComplete="off" spellCheck={false}
          onChange={(event) => change({ suffix: event.target.value })} />
      </label>
      <label className="field">Text when the list is empty
        <input value={style.empty ?? ""} maxLength={STYLE_TEXT_LIMIT} autoComplete="off" spellCheck={false}
          onChange={(event) => change({ empty: event.target.value })} />
      </label>
    </div>
    {emptyHint && <p className="muted">{emptyHint}</p>}
    <label className="check">
      <input type="checkbox" checked={style.numbering !== undefined}
        onChange={(event) => change({ numbered: event.currentTarget.checked })} />
      Number the rows
    </label>
    {children}
  </fieldset>;
}
