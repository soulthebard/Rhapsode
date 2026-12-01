import { isDiscordUserId, normalizeUsername } from "./identity";
import { formatRow, insideCode, isTemplateLists } from "./list-style";
import type { ExportTemplate, ListStyle, MentionMode, Snapshot, TemplateLists } from "./model";

const DEFAULT_MARKDOWN = [
  "# Now Playing: {{current}}",
  "## Next in line: {{next}}",
  "{{queue}}",
  "",
  "hold:",
  "{{held}}",
  "# HOW TO QUEUE",
  "### React with any emoji to join queue! You will see your name the next time the queue is posted. *(CURRENT AND NEXT MARKED FOR MENTION)*",
  "### React with :broken_heart: to be removed!",
  "### React with :clown: to be put on hold!",
  "### React with :nail_care: to be taken off hold!",
  "{{wheel_link}}",
].join("\n");

export const DEFAULT_TEMPLATE = { name: "Default queue format", markdown: DEFAULT_MARKDOWN };
export const EXPORT_TOKENS = ["current", "next", "queue", "held", "wheel_link"] as const;
const TOKEN = /\{\{([^{}\r\n]+)\}\}/g;
export const STANDARD_LIMIT = 2000;
/** An optional link that was never set up. The announcement is complete without it and copies normally. */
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
  const markdown = (template?.markdown ?? DEFAULT_MARKDOWN).replace(/\r\n?/g, "\n");
  const lists = template?.lists;
  const tokens = unknownTokens(markdown);
  if (tokens.length) warnings.push("Unknown template fields will be copied verbatim.");
  const wheelUrl = settings.externalWheelUrl ? safeWheelUrl(settings.externalWheelUrl) : undefined;
  const used = new Set<string>();

  function username(singerId: string) {
    const name = singers.get(singerId)?.username;
    if (name && normalizeUsername(name) === name) return name;
    warnings.push("A queue entry has no usable username. It is shown as Unknown singer.");
    return undefined;
  }

  function plain(name: string) {
    return name.replace(/_/g, "\\_");
  }

  function mention(position: 0 | 1) {
    const entry = active[position];
    if (!entry) return "(none)";
    const name = username(entry.singerId);
    if (!name) return "(Unknown singer)";
    const id = singers.get(entry.singerId)?.discordUserId;
    if (settings.discordExport.mode === "id") {
      if (id && isDiscordUserId(id)) return `<@${id}>`;
      warnings.push(`${position === 0 ? "Now Playing" : "Next in Line"} has no usable Discord ID. The export uses a plain username.`);
    }
    // These two plain labels could otherwise create a mass mention in Discord.
    if (name === "everyone" || name === "here") {
      warnings.push(`The @ sign was omitted for the reserved name ${name}.`);
      return name;
    }
    return `@${plain(name)}`;
  }

  /** A template's own rows. Used only when it has a list style, so other templates are unaffected. */
  function styledList(entries: typeof active, style: ListStyle, position: number) {
    if (!entries.length) return style.empty ?? "";
    const code = insideCode(markdown, position);
    return entries.map(({ singerId }, index) => {
      const name = username(singerId) ?? "(Unknown singer)";
      // An "@" written before the name must not turn these two into a mass mention.
      const mass = style.prefix.endsWith("@") && !style.numbering && (name === "everyone" || name === "here");
      if (mass) warnings.push(`The @ sign was omitted for the reserved name ${name}.`);
      const row = mass ? { ...style, prefix: style.prefix.slice(0, -1) } : style;
      return formatRow(row, code ? name : plain(name), index);
    }).join(style.separator);
  }

  const text = markdown.replace(TOKEN, (original: string, key: string, position: number) => {
    const token = key.trim();
    used.add(token);
    switch (token) {
      case "current": return mention(0);
      case "next": return mention(1);
      case "queue":
        if (lists?.queue) return styledList(active.slice(lists.queue.includesNext ? 1 : 2), lists.queue, position);
        return active.slice(2).map(({ singerId }) => `- ${plain(username(singerId) ?? "(Unknown singer)")}`).join("\n");
      case "held": {
        // A styled list writes only its rows, so the template's own text decides any code block.
        if (lists?.held) return styledList(held, lists.held, position);
        const rows = held.map(({ singerId }) => `- ${username(singerId) ?? "(Unknown singer)"}`).join("\n");
        return ["```", rows || "(none)", "```"].join("\n");
      }
      case "wheel_link":
        return wheelUrl ? `-# [Click here to access a randomized wheel containing every song in Epic for your convenience.](<${wheelUrl}>)` : "";
      default: return original;
    }
  }).trimEnd();

  if (used.has("wheel_link") && !wheelUrl) {
    warnings.push(settings.externalWheelUrl ? "The saved wheel URL is invalid. The link is omitted." : WHEEL_URL_MISSING);
  }
  if (!text.trim()) warnings.push("The selected template produces an empty message.");
  if (text.length > STANDARD_LIMIT) warnings.push("This exceeds Discord’s standard 2,000-character message limit. You may need to split the message.");
  return { text, warnings: [...new Set(warnings)] };
}

export type ExportCommand =
  | { type: "select"; id: string }
  | { type: "mode"; mode: MentionMode }
  | { type: "wheel-url"; url: string }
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
      return withConfig({ mode: config.mode, ...(command.id ? { templateId: command.id } : {}) });
    case "mode":
      return withConfig({ ...config, mode: command.mode });
    case "wheel-url": {
      const url = safeWheelUrl(command.url);
      if (!url && command.url.trim()) return reject("Enter a valid HTTP or HTTPS song wheel URL.");
      const { externalWheelUrl: _previous, ...other } = settings;
      return changed(url ? { ...other, externalWheelUrl: url } : other);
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
      return withConfig(config.templateId === command.id ? { mode: config.mode } : config,
        templates.filter(({ id }) => id !== command.id));
  }
}
