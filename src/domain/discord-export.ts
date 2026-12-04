import { isDiscordUserId, normalizeUsername } from "./identity";
import { formatRow, insideCode, isTemplateLists } from "./list-style";
import { effectiveCatalog, rolesOf } from "./catalog";
import type { Catalog } from "./catalog";
import { displayName } from "./directory";
import { DEFAULT_WHEEL_URL, effectiveWheelUrl } from "./wheel-url";
import type { ExportTemplate, ListStyle, Performance, Singer, Snapshot, TemplateLists } from "./model";

const DEFAULT_MARKDOWN = [
  "# Now Playing: {{current}}",
  "## Next in line: {{next}}",
  "{{queue}}",
  "",
  "hold:",
  "{{held}}",
  "# HOW TO QUEUE",
  "### React with 🎤 to join queue! You will see your name the next time the queue is posted. *(PINGING BY DEFAULT)*",
  "### React with 🚪 to be removed!",
  "### React with ⏸️ to be put on hold!",
  "### React with ▶️ to be taken off hold!",
  "{{wheel_link}}",
].join("\n");

export const DEFAULT_TEMPLATE = { name: "Default queue format", markdown: DEFAULT_MARKDOWN };
export const EXPORT_TOKENS = ["current", "next", "queue", "held", "cast", "cast_mentions", "wheel_link"] as const;
const TOKEN = /\{\{([^{}\r\n]+)\}\}/g;
export const STANDARD_LIMIT = 2000;
/**
 * The note for a wheel link that was never set up. No saved address now means the default wheel, so the export no longer
 * raises it. The advisory that shows it stays for a message that carries it.
 */
export const WHEEL_URL_MISSING = "Add the external song wheel URL to include the link.";

/** Separates the optional wheel-link advisory from warnings that need attention. */
export function splitExportNotes(warnings: readonly string[]) {
  return {
    warnings: warnings.filter((warning) => warning !== WHEEL_URL_MISSING),
    wheelLinkOmitted: warnings.includes(WHEEL_URL_MISSING),
  };
}

/** The announcement a template would produce, without saving or selecting it. */
export function renderDraftExport(snapshot: Snapshot, markdown: string, lists?: TemplateLists) {
  const { settings } = snapshot.durable;
  const draft = { id: "unsaved-draft", name: "Unsaved draft", markdown, ...(lists ? { lists } : {}) };
  return renderDiscordExport({
    ...snapshot,
    durable: {
      ...snapshot.durable, templates: [draft],
      settings: { ...settings, discordExport: { ...settings.discordExport, templateId: draft.id } },
    },
  });
}

const ANY_FIELD = /\{\{[^{}\r\n]+\}\}/;
const HELD_FIELD = /\{\{\s*held\s*\}\}/g;
const FENCE_OPEN = /^\s*```[\w-]*\s*$/;
const FENCE_CLOSE = /^\s*```\s*$/;

/** Whether a line is shaped like a label: it ends with a colon, is a Markdown heading or bold, or names Holding. */
function looksLikeLabel(text: string): boolean {
  const bare = text.replace(/[*_~|`\s]+$/, "");
  return bare.endsWith(":") || /^#{1,6}\s/.test(text) || /^(\*\*|__|\*)[^*_]+(\*\*|__|\*)$/.test(text) ||
    /\b(?:hold|holding|held|paused|resting|break|afk|away)\b/i.test(text);
}

/**
 * Whether the line above the Holding field is its heading. It must be one short line that is not a
 * sentence and holds no field. It must also either start a paragraph, with a blank line or the start
 * of the message above it, or look like a label. Static text that is neither stays where it is.
 */
function isHeading(lines: readonly string[], index: number): boolean {
  const text = (lines[index] ?? "").trim();
  if (text === "" || text.length > 80 || /[.!?]$/.test(text) || ANY_FIELD.test(text)) return false;
  return index === 0 || (lines[index - 1] ?? "").trim() === "" || looksLikeLabel(text);
}

/**
 * Takes the Holding section out of a template, for when nobody is held. The section is the line with
 * the held field, or the lines around it: an enclosing code fence, and a heading directly above it
 * that starts a paragraph or looks like a label. One blank line of the section's own spacing goes with it, the one before
 * it if there is one. Static text before and after, such as the queue instructions, is left alone, and
 * so is a held field that shares its line with another field. This is not a template language. It is
 * one fixed rule for one field.
 */
export function withoutHoldingSection(markdown: string): string {
  const lines = markdown.split("\n");
  for (let at = lines.length - 1; at >= 0; at -= 1) {
    const line = lines[at] as string;
    const rest = line.replace(HELD_FIELD, "");
    if (rest === line || ANY_FIELD.test(rest)) continue;
    let start = at;
    let end = at;
    if (rest.trim() === "") {
      if (FENCE_OPEN.test(lines[at - 1] ?? "") && FENCE_CLOSE.test(lines[at + 1] ?? "")) {
        start = at - 1;
        end = at + 1;
      }
      if (start > 0 && isHeading(lines, start - 1)) start -= 1;
    }
    if (start > 0 && (lines[start - 1] as string).trim() === "") start -= 1;
    else if (end + 1 < lines.length && (lines[end + 1] as string).trim() === "") end += 1;
    lines.splice(start, end - start + 1);
    // Earlier lines are unchanged, so the search carries on above the removed section.
    at = start;
  }
  return lines.join("\n");
}

function unknownTokens(markdown: string) {
  return [...new Set([...markdown.matchAll(TOKEN)].map(([, token]) => token?.trim() ?? "")
    .filter((token) => !EXPORT_TOKENS.some((known) => known === token)))];
}

export function safeWheelUrl(input: string): string | undefined {
  const candidate = input.trim();
  if (!/^https?:\/\/\S+$/i.test(candidate)) return undefined;
  try {
    const url = new URL(candidate);
    if (url.username || url.password) return undefined;
    return url.href.replace(/[<>]/g, (character) => encodeURIComponent(character));
  } catch {
    return undefined;
  }
}

/**
 * How a singer is written where they are pinged. A valid Discord ID is always an ID mention. Without one
 * the username follows an @ exactly as it is saved, so it is not escaped the way names in the lists are.
 */
export function mentionSinger(singer: Singer | undefined, warnings: string[]): string | undefined {
  const name = singer?.username;
  if (!singer || !name || normalizeUsername(name) !== name) {
    warnings.push("A queue entry has no usable username. It is shown as Unknown singer.");
    return undefined;
  }
  if (singer.discordUserId && isDiscordUserId(singer.discordUserId)) return `<@${singer.discordUserId}>`;
  // These two plain labels could otherwise create a mass mention in Discord.
  if (name === "everyone" || name === "here") {
    warnings.push(`The @ sign was omitted for the reserved name ${name}.`);
    return name;
  }
  return `@${name}`;
}

/** Catalog text is the manager's own, so anything Markdown or Discord could act on is written literally. */
export function escapeCatalogText(text: string): string {
  return text.replace(/[\\*_~|`<>[\]@]/g, "\\$&");
}

/**
 * How a cast member is written when the cast announcement does not mention anyone: the name the manager chose
 * to show for them, or the Discord username when none is chosen, in the capitalization it was saved in. It is
 * escaped like any text the manager typed, so a name can never become a mention or Markdown. The Discord ID is
 * not used at all.
 */
export function nameSinger(singer: Singer | undefined, warnings: string[]): string | undefined {
  const username = singer?.username;
  if (!singer || !username || normalizeUsername(username) !== username) {
    warnings.push("A queue entry has no usable username. It is shown as Unknown singer.");
    return undefined;
  }
  return escapeCatalogText(displayName(singer));
}

/**
 * A preferred name as a queue or Holding row. Outside code it is escaped like any text the manager typed, and a
 * character that would start a heading, list or small text at the head of a line is escaped too. Inside code a
 * backslash would show, and only a backtick can end the code, so a backtick is replaced by a look-alike.
 */
function listAlias(alias: string, code: boolean): string {
  if (code) return alias.replace(/`/g, "\u02CB");
  return escapeCatalogText(alias).replace(/^([#+-])/, "\\$1").replace(/^([0-9]+)\.(?= |$)/, "$1\\.");
}

export const AT_SIGN_OMITTED = "The @ sign before a preferred name was omitted, so the name cannot become a mention.";

export interface CastAnnouncementOptions {
  /** Write each cast member as a Discord mention, as Now Playing and Next in Line are. Off unless a template asks for it. */
  readonly mentions?: boolean;
}

/**
 * The announcement of a group cast: the song as a heading, then one line per role in the song's order.
 * A role nobody has is shown as Unassigned, so nothing is hidden. By default each member is written by name
 * and nobody is mentioned, because a server may limit mentions. A template can ask for mentions with the
 * cast_mentions field. Nothing here is delivered by Discord until the manager posts it.
 */
export function renderCastAnnouncement(
  performance: Performance, catalog: Catalog, directory: readonly Singer[], options: CastAnnouncementOptions = {},
) {
  const warnings: string[] = [];
  if (performance.mode !== "group") return { text: "", warnings };
  const song = catalog.song(performance.songId);
  if (!song) return { text: "", warnings };
  const singers = new Map(directory.map((singer) => [singer.id, singer]));
  const cast = new Map(performance.cast.map((role) => [role.characterId, role.singerIds]));
  const write = options.mentions ? mentionSinger : nameSinger;
  const line = (name: string, singerIds: readonly string[]) => {
    const written = singerIds.map((singerId) => write(singers.get(singerId), warnings) ?? "(Unknown singer)");
    return `**${escapeCatalogText(name)}:** ${written.length ? written.join(", ") : "Unassigned"}`;
  };
  // Roles added for this performance follow the song's own roles.
  const lines = [
    ...rolesOf(catalog, song).map(({ id, name }) => line(name, cast.get(id) ?? [])),
    ...performance.customRoles.map(({ name, singerIds }) => line(name, singerIds)),
  ];
  const text = [`# ${escapeCatalogText(song.title)}`, ...lines].join("\n");
  if (text.length > STANDARD_LIMIT) warnings.push("This exceeds Discord’s standard 2,000-character message limit. You may need to split the message.");
  return { text, warnings: [...new Set(warnings)] };
}

export function selectedTemplate(snapshot: Snapshot): ExportTemplate | undefined {
  const { templates, settings } = snapshot.durable;
  return templates.find(({ id }) => id === settings.discordExport.templateId);
}

export function renderDiscordExport(snapshot: Snapshot) {
  const { settings, directory } = snapshot.durable;
  const { active, held } = snapshot.session.queue;
  const singers = new Map(directory.map((singer) => [singer.id, singer]));
  const warnings: string[] = [];
  const template = selectedTemplate(snapshot);
  const source = (template?.markdown ?? DEFAULT_MARKDOWN).replace(/\r\n?/g, "\n");
  const lists = template?.lists;
  const tokens = unknownTokens(source);
  const catalog = effectiveCatalog(snapshot.durable.catalog);
  const castText = renderCastAnnouncement(snapshot.session.performance, catalog, directory).text;
  // Only a template that asks for it mentions the cast. Both versions are empty without a group cast.
  const castMentionsText = source.includes("cast_mentions") ?
    renderCastAnnouncement(snapshot.session.performance, catalog, directory, { mentions: true }).text : castText;
  // With nobody held the whole section goes, unless the template says what an empty Holding reads.
  const withHolding = held.length === 0 && !lists?.held?.empty ? withoutHoldingSection(source) : source;
  // Without a group cast, a line that holds only a cast field leaves no gap.
  const markdown = castText ? withHolding : withHolding.replace(/^[ \t]*\{\{\s*cast(?:_mentions)?\s*\}\}[ \t]*(?:\n|$)/gm, "");
  if (tokens.length) warnings.push("Unknown template fields will be copied verbatim.");
  // Three states: Rhapsode's own wheel when nothing is saved, a saved address used as it is, and no link when the manager chose
  // that. A saved address is left out, with a warning, only if it cannot be a link.
  const linkOmitted = settings.wheelLinkOmitted === true;
  const wheelUrl = linkOmitted ? "" : safeWheelUrl(effectiveWheelUrl(settings.externalWheelUrl));
  const used = new Set<string>();

  /**
   * Who a queue or Holding row names: the preferred name when the manager chose one, and the username otherwise.
   * Only `current`, `next` and `cast_mentions` ever mention anyone.
   */
  function listed(singerId: string) {
    const singer = singers.get(singerId);
    const username = singer?.username;
    if (singer && username && normalizeUsername(username) === username) {
      return { name: displayName(singer), preferred: singer.displayAlias !== undefined };
    }
    warnings.push("A queue entry has no usable username. It is shown as Unknown singer.");
    return { name: "(Unknown singer)", preferred: false };
  }

  function plain(name: string) {
    return name.replace(/_/g, "\\_");
  }

  /**
   * Now Playing and Next in Line. A singer with a valid Discord ID is always written as an ID mention.
   * Without one, the username follows an @ exactly as it is saved, so it is not escaped the way names in
   * the lists are. An ID is optional, so no warning is raised for a singer who has none.
   */
  function mention(position: 0 | 1) {
    const entry = active[position];
    if (!entry) return "(none)";
    return mentionSinger(singers.get(entry.singerId), warnings) ?? "(Unknown singer)";
  }

  /** A template's own rows. Used only when it has a list style, so other templates are unaffected. */
  function styledList(entries: typeof active, style: ListStyle, position: number) {
    if (!entries.length) return style.empty ?? "";
    const code = insideCode(markdown, position);
    return entries.map(({ singerId }, index) => {
      const { name, preferred } = listed(singerId);
      if (preferred) return aliasRow(style, name, index, position);
      // An "@" written before the name must not turn these two into a mass mention.
      const mass = style.prefix.endsWith("@") && !style.numbering && (name === "everyone" || name === "here");
      if (mass) warnings.push(`The @ sign was omitted for the reserved name ${name}.`);
      const row = mass ? { ...style, prefix: style.prefix.slice(0, -1) } : style;
      return formatRow(row, code ? name : plain(name), index);
    }).join(style.separator);
  }

  /**
   * A styled row for a preferred name. A free-form name after a template's "@" could name a person, a role or
   * everyone, so that "@" is left out unless the row is inside code, where nothing is mentioned. The row's own
   * prefix counts when deciding what is code.
   */
  function aliasRow(style: ListStyle, alias: string, index: number, position: number) {
    const before = markdown.slice(0, position);
    const lead = formatRow({ ...style, suffix: "" }, "", index);
    const code = insideCode(before + lead, before.length + lead.length);
    const written = listAlias(alias, code);
    const preceding = (index === 0 ? before : style.separator) + lead;
    if (code || !/@[!&]?$/.test(preceding)) return `${lead}${written}${style.suffix}`;
    warnings.push(AT_SIGN_OMITTED);
    // An "@" from the template's own text cannot be removed from here, so a space keeps it apart from the name.
    return /@[!&]?$/.test(lead) ? `${lead.replace(/@[!&]?$/, "")}${written}${style.suffix}` : `${lead} ${written}${style.suffix}`;
  }

  /** A row of the standard lists, which write "- " before the name. */
  function standardRow(singerId: string, code: boolean, username: (name: string) => string) {
    const { name, preferred } = listed(singerId);
    return `- ${preferred ? listAlias(name, code) : username(name)}`;
  }

  const text = markdown.replace(TOKEN, (original: string, key: string, position: number) => {
    const token = key.trim();
    used.add(token);
    switch (token) {
      case "current": return mention(0);
      case "next": return mention(1);
      case "queue":
        if (lists?.queue) return styledList(active.slice(lists.queue.includesNext ? 1 : 2), lists.queue, position);
        return active.slice(2).map(({ singerId }) => standardRow(singerId, insideCode(markdown, position), plain)).join("\n");
      case "held": {
        // A styled list writes only its rows, so the template's own text decides any code block.
        if (lists?.held) return styledList(held, lists.held, position);
        // These rows get their own code block. A template that already put the field inside a code block has that
        // block closed by this one's opening fence, which leaves the rows outside code.
        const code = !insideCode(markdown, position);
        const rows = held.map(({ singerId }) => standardRow(singerId, code, (username) => username)).join("\n");
        return ["```", rows || "(none)", "```"].join("\n");
      }
      case "cast": return castText;
      case "cast_mentions": return castMentionsText;
      case "wheel_link":
        return wheelUrl ? `-# [Click here to access a randomized wheel containing every song in Epic for your convenience.](<${wheelUrl}>)` : "";
      default: return original;
    }
  }).trimEnd();

  if (used.has("wheel_link") && !wheelUrl && !linkOmitted) {
    warnings.push("The saved wheel URL is invalid. The link is omitted.");
  }
  if (!text.trim()) warnings.push("The selected template produces an empty message.");
  if (text.length > STANDARD_LIMIT) warnings.push("This exceeds Discord’s standard 2,000-character message limit. You may need to split the message.");
  return { text, warnings: [...new Set(warnings)] };
}

export type ExportCommand =
  | { type: "select"; id: string }
  | { type: "wheel-url"; url: string }
  /** Back to Rhapsode's own wheel, or leave the link out. A custom address is saved with `wheel-url`. */
  | { type: "wheel-link"; choice: "default" | "omitted" }
  | { type: "save-template"; template: ExportTemplate; create: boolean }
  | { type: "delete-template"; id: string };

type ExportChange = { kind: "changed"; snapshot: Snapshot } | { kind: "rejected"; message: string };

export function changeExport(snapshot: Snapshot, command: ExportCommand): ExportChange {
  const { settings, templates } = snapshot.durable;
  const config = settings.discordExport;
  const changed = (next: typeof settings, nextTemplates = templates): ExportChange => ({
    kind: "changed", snapshot: { ...snapshot, durable: { ...snapshot.durable, settings: next, templates: nextTemplates } },
  });
  const reject = (message: string): ExportChange => ({ kind: "rejected", message });
  const withConfig = (discordExport: typeof config, nextTemplates = templates) =>
    changed({ ...settings, discordExport }, nextTemplates);
  const exists = (id: string) => templates.some((template) => template.id === id);
  switch (command.type) {
    case "select":
      if (command.id && !exists(command.id)) return reject("Select a saved template.");
      return withConfig(command.id ? { templateId: command.id } : {});
    case "wheel-url": {
      const url = safeWheelUrl(command.url);
      if (!url && command.url.trim()) return reject("Enter a valid HTTP or HTTPS song wheel URL.");
      const { externalWheelUrl: _previous, wheelLinkOmitted: _omitted, ...other } = settings;
      // Empty, or the default itself, saves nothing: the wheel link then follows the default. Either way a link is wanted again.
      return changed(url && url !== safeWheelUrl(DEFAULT_WHEEL_URL) ? { ...other, externalWheelUrl: url } : other);
    }
    case "wheel-link": {
      const { externalWheelUrl: _previous, wheelLinkOmitted: _omitted, ...other } = settings;
      return changed(command.choice === "omitted" ? { ...other, wheelLinkOmitted: true } : other);
    }
    case "save-template": {
      const { id, markdown, lists } = command.template;
      const name = command.template.name.trim();
      if (lists !== undefined && !isTemplateLists(lists)) {
        return reject("A list row format is too long or holds characters it cannot use.");
      }
      if (!name || name.length > 80 || !markdown.trim()) return reject("Enter a template name of up to 80 characters and some Markdown.");
      if (!id || command.create === exists(id)) return reject("The template list changed. Select the template again.");
      const tokens = unknownTokens(markdown);
      if (tokens.length) return reject(`Unknown template fields. Use only ${EXPORT_TOKENS.join(", ")}.`);
      if ([DEFAULT_TEMPLATE, ...templates.filter((template) => template.id !== id)].some(
        (template) => template.name.toLowerCase() === name.toLowerCase(),
      )) return reject("Choose a different template name.");
      const template = { id, name, markdown, ...(lists?.queue || lists?.held ? { lists } : {}) };
      return withConfig({ ...config, templateId: id }, command.create ? [...templates, template] :
        templates.map((old) => old.id === id ? template : old));
    }
    case "delete-template":
      if (!exists(command.id)) return reject("Select a saved template to delete.");
      return withConfig(config.templateId === command.id ? {} : config,
        templates.filter(({ id }) => id !== command.id));
  }
}
