/**
 * The bounded row format a template may give its Waiting and Holding lists.
 * It is literal text around each username. Nothing in it is read as a field or
 * an expression.
 */
import type { ListStyle, QueueListStyle, TemplateLists } from "./model";

export const STYLE_TEXT_LIMIT = 200;
export const SEPARATOR_LIMIT = 20;

/** One line of literal text, without control characters. */
function oneLine(value: unknown, limit = STYLE_TEXT_LIMIT): value is string {
  return typeof value === "string" && value.length <= limit && !/\p{Cc}/u.test(value.replace(/\t/g, ""));
}

const count = (value: unknown, limit: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= limit;

function record(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    Object.keys(value).every((key) => keys.includes(key));
}

const STYLE_KEYS = ["prefix", "suffix", "separator", "empty", "numbering"];

export function isListStyle(value: unknown, queue: boolean): boolean {
  if (!record(value, queue ? [...STYLE_KEYS, "includesNext"] : STYLE_KEYS)) return false;
  const { prefix, suffix, separator, empty, numbering, includesNext } = value;
  return oneLine(prefix) && oneLine(suffix) && typeof separator === "string" && separator.length > 0 &&
    separator.length <= SEPARATOR_LIMIT && oneLine(separator.replace(/\n/g, "")) &&
    (empty === undefined || oneLine(empty)) &&
    (numbering === undefined || (record(numbering, ["start", "pad", "after"]) && count(numbering.start, 9999) &&
      count(numbering.pad, 6) && oneLine(numbering.after, SEPARATOR_LIMIT))) &&
    (queue ? typeof includesNext === "boolean" : true);
}

export function isTemplateLists(value: unknown): value is TemplateLists {
  return record(value, ["queue", "held"]) &&
    (value.queue === undefined || isListStyle(value.queue, true)) &&
    (value.held === undefined || isListStyle(value.held, false));
}

export const ROW_STYLE: ListStyle = { prefix: "- ", suffix: "", separator: "\n" };

/** One row. `name` is already escaped for where the list sits. */
export function formatRow(style: ListStyle, name: string, index: number): string {
  const { numbering } = style;
  const number = numbering ? `${String(numbering.start + index).padStart(numbering.pad, "0")}${numbering.after}` : "";
  return `${style.prefix}${number}${name}${style.suffix}`;
}

/** True when the position sits inside a code block or inline code, where underscores are not formatting. */
export function insideCode(markdown: string, position: number): boolean {
  const before = markdown.slice(0, position);
  if (before.split("```").length % 2 === 0) return true;
  const line = before.slice(before.lastIndexOf("\n") + 1).replace(/```/g, "");
  return line.split("`").length % 2 === 0;
}

/** The compact changes a manager can make to a row style. */
export interface StyleEdit {
  readonly prefix?: string;
  readonly suffix?: string;
  readonly numbered?: boolean;
  readonly empty?: string;
}

export function applyStyleEdit(style: ListStyle, edit: StyleEdit | undefined): ListStyle {
  if (!edit) return style;
  const { numbering, ...plain } = style;
  const numbered = edit.numbered ?? numbering !== undefined;
  return {
    ...plain,
    prefix: edit.prefix ?? style.prefix, suffix: edit.suffix ?? style.suffix,
    ...(edit.empty === undefined ? {} : { empty: edit.empty }),
    ...(numbered ? { numbering: numbering ?? { start: 1, pad: 0, after: ". " } } : {}),
  };
}

/** A short description such as `• name` for showing a style. */
export function describeStyle(style: ListStyle | QueueListStyle): string {
  const sample = formatRow(style, "name", 0);
  return style.separator.includes("\n") ? sample : `${sample}${style.separator}${formatRow(style, "name", 1)}`;
}
