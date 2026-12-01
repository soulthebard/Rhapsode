/**
 * A local approximation of the Discord Markdown used in announcements. It only
 * produces data for the preview, never changes the export text, never builds
 * HTML, and never fetches anything. Unsupported syntax stays readable text.
 */
export type Inline =
  | { readonly kind: "text" | "code"; readonly text: string }
  | { readonly kind: "mention"; readonly sigil: "@" | "@&" | "#"; readonly id: string }
  | { readonly kind: "link"; readonly url: string; readonly content: readonly Inline[] }
  | { readonly kind: "bold" | "italic" | "underline" | "strike" | "spoiler"; readonly content: readonly Inline[] };

export type Block =
  | { readonly kind: "heading"; readonly level: 1 | 2 | 3; readonly content: readonly Inline[] }
  | { readonly kind: "line" | "subtext" | "quote"; readonly content: readonly Inline[] }
  | { readonly kind: "list"; readonly ordered: boolean; readonly items: readonly (readonly Inline[])[] }
  | { readonly kind: "code"; readonly text: string }
  | { readonly kind: "blank" };

/** Longer lines are shown as plain text, which bounds the delimiter search. */
const LINE_LIMIT = 4000;
const DEPTH_LIMIT = 6;

const DELIMITERS = [
  ["**", "bold"], ["__", "underline"], ["~~", "strike"], ["||", "spoiler"], ["*", "italic"], ["_", "italic"],
] as const;

const WORD = /[\p{L}\p{N}]/u;
const ESCAPABLE = /[!-/:-@[-`{-~]/;

function closing(text: string, from: number, delimiter: string): number {
  for (let index = from; index < text.length; index += 1) {
    if (text[index] === "\\") index += 1;
    else if (text.startsWith(delimiter, index) && index > from) {
      if (delimiter === "_" && WORD.test(text[index + 1] ?? "")) continue;
      return index;
    }
  }
  return -1;
}

export function parseInline(text: string, depth = 0): readonly Inline[] {
  if (text.length > LINE_LIMIT || depth > DEPTH_LIMIT) return text ? [{ kind: "text", text }] : [];
  const result: Inline[] = [];
  let plain = "";
  const flush = () => {
    if (plain) result.push({ kind: "text", text: plain });
    plain = "";
  };
  const push = (node: Inline) => { flush(); result.push(node); };

  for (let index = 0; index < text.length;) {
    const rest = text.slice(index);
    const character = text[index] as string;
    const escaped = text[index + 1];
    if (character === "\\" && escaped !== undefined && ESCAPABLE.test(escaped)) {
      plain += escaped;
      index += 2;
      continue;
    }
    if (character === "`") {
      const end = text.indexOf("`", index + 1);
      if (end > index + 1) {
        push({ kind: "code", text: text.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
    }
    if (character === "<") {
      const mention = /^<(@!?|@&|#)([0-9]{1,20})>/.exec(rest);
      if (mention) {
        const sigil = mention[1] === "@!" ? "@" : mention[1] as "@" | "@&" | "#";
        push({ kind: "mention", sigil, id: mention[2] as string });
        index += mention[0].length;
        continue;
      }
    }
    if (character === "[") {
      const link = /^\[([^\]\n]+)\]\((?:<(https?:\/\/[^\s<>]+)>|(https?:\/\/[^\s()<>]+))\)/.exec(rest);
      if (link) {
        push({ kind: "link", url: (link[2] ?? link[3]) as string, content: parseInline(link[1] as string, depth + 1) });
        index += link[0].length;
        continue;
      }
    }
    const styled = DELIMITERS.find(([delimiter]) => rest.startsWith(delimiter));
    if (styled) {
      const [delimiter, kind] = styled;
      const from = index + delimiter.length;
      // Underscores inside a word belong to a username.
      const opens = delimiter !== "_" || !WORD.test(text[index - 1] ?? "");
      const end = opens ? closing(text, from, delimiter) : -1;
      const inner = end === -1 ? "" : text.slice(from, end);
      if (inner && !/^\s|\s$/.test(inner)) {
        push({ kind, content: parseInline(inner, depth + 1) });
        index = end + delimiter.length;
        continue;
      }
      plain += delimiter;
      index = from;
      continue;
    }
    plain += character;
    index += 1;
  }
  flush();
  return result;
}

export function parseAnnouncement(source: string): readonly Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] as string;
    if (line.startsWith("```")) {
      const end = lines.findIndex((candidate, at) => at > index && candidate.trimEnd() === "```");
      if (end !== -1) {
        blocks.push({ kind: "code", text: lines.slice(index + 1, end).join("\n") });
        index = end;
        continue;
      }
    }
    const heading = /^(#{1,3}) +(.+)$/.exec(line);
    if (heading) {
      blocks.push({ kind: "heading", level: (heading[1] as string).length as 1 | 2 | 3, content: parseInline(heading[2] as string) });
      continue;
    }
    const prefixed = /^(-#|>) +(.*)$/.exec(line);
    if (prefixed) {
      blocks.push({ kind: prefixed[1] === ">" ? "quote" : "subtext", content: parseInline(prefixed[2] as string) });
      continue;
    }
    const item = /^ *(?:([-*])|[0-9]{1,9}\.) +(.*)$/.exec(line);
    if (item) {
      const ordered = item[1] === undefined;
      const content = parseInline(item[2] as string);
      const previous = blocks.at(-1);
      if (previous?.kind === "list" && previous.ordered === ordered) {
        blocks[blocks.length - 1] = { ...previous, items: [...previous.items, content] };
      } else blocks.push({ kind: "list", ordered, items: [content] });
      continue;
    }
    blocks.push(line.trim() ? { kind: "line", content: parseInline(line) } : { kind: "blank" });
  }
  return blocks;
}
