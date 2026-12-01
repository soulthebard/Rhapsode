/**
 * The mapping side of the import review: what each part of the source was read
 * as, what still needs a decision, and every way to correct it. All changes are
 * made by pure functions on the corrections.
 */
import { useEffect, useId, useRef, useState } from "react";
import { Resolve } from "./add-singers";
import {
  editStyle, joinLines, overridesOn, restoreLines, setAccepted, setChoice, setEntryRole, setListMeaning,
  setRegionRole, setSingerText,
} from "./domain/announcement-corrections";
import { choiceKey, isOpen, ROLE_LABELS, usesTemplate } from "./domain/announcement-import";
import type {
  ImportChoice, ImportCorrections, ImportMode, Interpretation, Issue, IssueKind, MappedEntry, MappedLine, QueueRow, Region,
} from "./domain/announcement-import";
import type { Recognition, Role } from "./domain/announcement-recognition";
import { singerLabel } from "./domain/directory";
import type { Singer } from "./domain/model";
import type { PlanRow } from "./domain/singer-input";
import { HOLDING_EMPTY_HINT, RowStyleFields } from "./row-style";
import { Note } from "./ui/feedback";
import type { Tone } from "./ui/feedback";
import { Icon } from "./ui/icons";
import type { IconName } from "./ui/icons";

const ROLES: readonly Role[] = ["current", "next", "waiting", "held", "static", "exclude"];

const KIND_NAME: Record<IssueKind, string> = {
  mapping: "Mapping", identity: "Identity", conflict: "Conflict", formatting: "Formatting", template: "Static name",
};

const KIND_COUNT: Record<IssueKind, readonly [string, string]> = {
  mapping: ["mapping question", "mapping questions"],
  identity: ["identity", "identities"],
  conflict: ["conflict", "conflicts"],
  formatting: ["formatting change", "formatting changes"],
  template: ["static name", "static names"],
};

export function countByKind(issues: readonly Issue[]): string {
  return (Object.keys(KIND_COUNT) as IssueKind[]).flatMap((kind) => {
    const count = issues.filter((issue) => issue.kind === kind).length;
    return count ? [`${count} ${KIND_COUNT[kind][count === 1 ? 0 : 1]}`] : [];
  }).join(" · ");
}

const lineRange = (from: number, to: number) => from === to ? `line ${from + 1}` : `lines ${from + 1}–${to + 1}`;
const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

interface Editing {
  readonly recognition: Recognition;
  readonly corrections: ImportCorrections;
  readonly interpretation: Interpretation;
  readonly directory: readonly Singer[];
  readonly mode: ImportMode;
  readonly change: (corrections: ImportCorrections) => void;
}

/** Picks out the singer within a line, such as the name inside a longer label. */
function SingerTextField({ line, editing }: { line: MappedLine; editing: Editing }) {
  const picked = editing.corrections.lines[line.key]?.singer;
  const found = line.analysis.singers.length === 1 ? line.analysis.singers[0]?.token.raw : undefined;
  const [text, setText] = useState(picked ?? found ?? "");
  const [problem, setProblem] = useState("");
  const help = useId();
  function use() {
    if (text.trim() && !line.text.includes(text)) {
      setProblem(`That text is not on line ${line.index + 1} exactly as written.`);
      return;
    }
    setProblem("");
    editing.change(setSingerText(editing.corrections, line, editing.recognition.suggestions, text));
  }
  return <div className="singer-text">
    <label className="field">Singer text on line {line.index + 1}
      <input value={text} autoComplete="off" spellCheck={false} aria-describedby={problem ? help : undefined}
        aria-invalid={problem ? true : undefined} onChange={(event) => { setText(event.target.value); setProblem(""); }}
        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); use(); } }} />
    </label>
    <button type="button" className="button button--compact" onClick={use}>Use this text</button>
    {problem && <p id={help} className="entry__problem" role="alert">{problem}</p>}
  </div>;
}

/** Whether the waiting list repeats Next in line, which decides both the queue and the template. */
function ListMeaning({ editing }: { editing: Editing }) {
  const name = useId();
  const { relation, entries } = editing.interpretation;
  const hasNext = entries.some((entry) => entry.role === "next" && entry.span);
  if (!hasNext) return null;
  if (relation.kind === "repeat") {
    return <p className="muted">The list repeats Next in line as its first singer. That is one queue entry, and a template
      lists it the same way.</p>;
  }
  if (relation.kind === "later" || (relation.kind === "none" && !usesTemplate(editing.mode))) return null;
  const value = relation.kind === "after-next" ? "after-next" : relation.kind === "whole-mismatch" ? "whole" :
    relation.kind === "none" ? editing.corrections.listMeaning ?? "after-next" : "";
  return <fieldset className="choices">
    <legend>What does the waiting list show?</legend>
    {([["after-next", "The singers after Next in line"], ["whole", "The whole waiting list, starting with Next in line"]] as const)
      .map(([option, label]) => <label key={option}>
        <input type="radio" name={name} value={option} checked={value === option}
          onChange={() => editing.change(setListMeaning(editing.corrections, option))} />
        {label}
      </label>)}
  </fieldset>;
}

function IssueItem({ issue, editing }: { issue: Issue; editing: Editing }) {
  const { corrections, interpretation, change } = editing;
  const open = isOpen(issue);
  const accepted = issue.acceptable === true && issue.accepted === true;
  const tone: Tone = accepted ? "success" : !open ? "info" : issue.kind === "conflict" ? "error" : "warning";
  const label = accepted ? "Accepted. " : open ? `${KIND_NAME[issue.kind]}: ` : "";
  const line = issue.line === undefined ? undefined : interpretation.lines[issue.line];
  const setLine = (role: Role) => {
    if (line) change(setRegionRole(corrections, [line], editing.recognition.suggestions, role));
  };
  const exclude = (key: string) => change(setEntryRole(corrections, key, "exclude"));
  const button = (text: string, act: () => void, name?: string) =>
    <button type="button" className="button button--compact" aria-label={name} onClick={act}>{text}</button>;
  const { entry } = issue;
  const repeats = issue.key.startsWith("duplicate:") ?
    interpretation.queue?.rows.find((row) => row.entry.key === entry)?.repeats : undefined;

  return <div className={`issue${open ? " issue--open" : ""}`} data-issue={issue.key} tabIndex={-1}>
    <Note tone={tone}><span>{label && <strong>{label}</strong>}{issue.message}</span></Note>
    <div className="issue__actions">
      {accepted && corrections.accepted.includes(issue.key) &&
        button("Withdraw acceptance", () => change(setAccepted(corrections, issue.key, false)))}
      {issue.acceptable && !accepted && button(issue.key.startsWith("static:") ? "Keep as written" : "Accept this change",
        () => change(setAccepted(corrections, issue.key, true)))}
      {open && issue.key.startsWith("static:") && line &&
        button("Exclude this line", () => setLine("exclude"), `Exclude line ${line.index + 1}`)}
      {issue.key.startsWith("unreadable:") && line && <>
        <SingerTextField line={line} editing={editing} />
        {button("Keep as static text", () => setLine("static"), `Keep line ${line.index + 1} as static text`)}
        {button("Exclude this line", () => setLine("exclude"), `Exclude line ${line.index + 1}`)}
      </>}
      {entry && (issue.key.startsWith("duplicate:") || issue.key.startsWith("conflict:") ||
        issue.key === "next:later" || issue.key.startsWith("several:")) &&
        button("Exclude this mention", () => exclude(entry), `Exclude the mention on line ${(issue.line ?? 0) + 1}`)}
      {repeats && button(`Exclude the mention on line ${repeats.line + 1}`, () => exclude(repeats.key))}
    </div>
  </div>;
}

const BASIS = {
  "discord-id": "Matched by Discord ID", username: "Saved singer", alias: "Matched by alias", chosen: "Your selection",
} as const;

function entryState(entry: MappedEntry, row: QueueRow | undefined, editing: Editing): {
  readonly icon: IconName; readonly name: string; readonly detail: string; readonly state: "ready" | "attention" | "quiet";
} {
  const raw = entry.span?.token.raw ?? "Empty list";
  if (entry.role === "exclude") return { icon: "info", name: raw, detail: "Excluded", state: "quiet" };
  if (entry.role === "static") return { icon: "info", name: raw, detail: "Kept as text", state: "quiet" };
  if (!entry.span) return { icon: "info", name: raw, detail: "Written as having no singers", state: "quiet" };
  const { relation, queue } = editing.interpretation;
  if (relation.kind === "repeat" && relation.merged.key === entry.key) {
    return { icon: "check", name: row?.display ?? raw, detail: "Same queue entry as Next in line", state: "ready" };
  }
  if (!queue) return { icon: "check", name: raw, detail: "Sample name, replaced by a field", state: "ready" };
  if (!row) return { icon: "info", name: raw, detail: "", state: "quiet" };
  if (row.status === "duplicate") return { icon: "warning", name: row.display, detail: "Listed twice", state: "attention" };
  if (row.status === "conflict") return { icon: "warning", name: row.display, detail: "Identity conflict", state: "attention" };
  const { resolution } = row;
  if (resolution.kind === "known") {
    return { icon: "check", name: row.display, detail: BASIS[resolution.basis], state: "ready" };
  }
  if (resolution.kind === "new") {
    return {
      icon: "check", name: row.display, state: "ready",
      detail: resolution.discordUserId ? `New singer · ID ${resolution.discordUserId}` : "New singer",
    };
  }
  return { icon: "warning", name: raw, detail: "Identity unresolved", state: "attention" };
}

/** The decision one singer still needs, using the same controls as adding singers. */
function Identity({ row, editing }: { row: QueueRow; editing: Editing }) {
  const raw = choiceKey(row.entry);
  const token = row.entry.span?.token;
  const choice: ImportChoice = editing.corrections.choices[raw] ?? {};
  const set = (next: ImportChoice) => editing.change(setChoice(editing.corrections, raw, next));
  const { resolution } = row;
  const waiting = resolution.kind !== "known" && resolution.kind !== "new";
  // Inputs stay mounted while typing turns the entry ready.
  const typingUsername = !waiting && choice.username !== undefined;
  const typingReplacement = choice.replacement !== undefined && (!waiting || resolution.kind === "invalid");
  if (!token || (!waiting && !typingUsername && !typingReplacement)) return null;
  const keepReplacement = (next: ImportChoice): ImportChoice =>
    choice.replacement === undefined ? next : { ...next, replacement: choice.replacement };
  const shared = resolution.kind === "needs-reading" || resolution.kind === "needs-record" ||
    resolution.kind === "needs-username" || typingUsername;
  const asRow: Pick<PlanRow, "resolution" | "token"> | undefined = !shared ? undefined : {
    token,
    resolution: typingUsername ? {
      kind: "needs-username", discordUserId: resolution.kind === "new" ? resolution.discordUserId ?? "" : "",
      probable: false, usernameMatches: [],
    } : resolution,
  };
  return <div className="identity">
    {asRow && <Resolve row={asRow} choice={choice} change={(next) => set(keepReplacement(next))} />}
    {resolution.kind === "needs-nickname" && <div className="entry__resolve">
      <p>“{resolution.name}” matches only a saved nickname, which never confirms who someone is.</p>
      <label className="field">Which saved singer is this?
        <select value="" onChange={(event) => set(keepReplacement({ singerId: event.currentTarget.value }))}>
          <option value="" disabled>Choose a record</option>
          {resolution.candidates.map((singer) => <option key={singer.id} value={singer.id}>{singerLabel(singer)}</option>)}
        </select>
      </label>
      <div className="entry__options">
        <button type="button" className="button button--compact" onClick={() => set(keepReplacement({ as: "username" }))}>
          It is the username {resolution.name}
        </button>
      </div>
    </div>}
    {(resolution.kind === "invalid" || typingReplacement) && <div className="entry__resolve">
      {resolution.kind === "invalid" && <p className="entry__problem">{resolution.message}</p>}
      <label className="field">Username or Discord ID to use instead of {raw}
        <input value={choice.replacement ?? ""} autoComplete="off" spellCheck={false}
          onChange={(event) => set({ replacement: event.target.value })} />
      </label>
    </div>}
    {waiting && resolution.kind !== "needs-record" && resolution.kind !== "needs-reading" && editing.directory.length > 0 &&
      <label className="field identity__assign">Or assign a saved singer to {raw}
        <select value="" onChange={(event) => set({ assignId: event.currentTarget.value })}>
          <option value="" disabled>Choose a saved singer</option>
          {[...editing.directory].sort((a, b) => a.username.localeCompare(b.username))
            .map((singer) => <option key={singer.id} value={singer.id}>{singerLabel(singer)}</option>)}
        </select>
      </label>}
    {waiting && <div className="entry__options">
      <button type="button" className="button button--compact" aria-label={`Exclude ${raw} on line ${row.entry.line + 1}`}
        onClick={() => editing.change(setEntryRole(editing.corrections, row.entry.key, "exclude"))}>Exclude this mention</button>
    </div>}
  </div>;
}

function EntryItem({ entry, issues, editing }: { entry: MappedEntry; issues: readonly Issue[]; editing: Editing }) {
  const row = editing.interpretation.queue?.rows.find((candidate) => candidate.entry.key === entry.key);
  const state = entryState(entry, row, editing);
  const raw = entry.span?.token.raw ?? "the empty list";
  const decided = editing.corrections.choices[choiceKey(entry)] !== undefined && row !== undefined;
  const written = entry.span && state.name !== raw ? ` · written ${raw}` : "";
  return <li className={`entry entry--${state.state}`}>
    <div className="entry__summary">
      <Icon name={state.icon} />
      <span className="entry__name">{state.name}</span>
      <span className="entry__status">Line {entry.line + 1}{state.detail && ` · ${state.detail}`}{written}</span>
      {decided && row.status !== "attention" && <button type="button" className="button button--quiet button--compact"
        aria-label={`Change the decision for ${raw}`}
        onClick={() => editing.change(setChoice(editing.corrections, choiceKey(entry), {}))}>Change</button>}
      {entry.span && <select className="entry__role" aria-label={`Role for ${raw} on line ${entry.line + 1}`}
        value={entry.overridden ? entry.role : ""} onChange={(event) => editing.change(setEntryRole(editing.corrections,
          entry.key, event.currentTarget.value === "" ? undefined : event.currentTarget.value as Role))}>
        <option value="">Follows section: {ROLE_LABELS[entry.inherited]}</option>
        {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
      </select>}
    </div>
    {entry.overridden && <p className="entry__note"><span className="badge">Own role</span> Changing the section keeps this choice.</p>}
    {issues.map((issue) => <IssueItem key={issue.key} issue={issue} editing={editing} />)}
    {row && <Identity row={row} editing={editing} />}
  </li>;
}

/** Splits or combines neighboring lines, and picks singer text, without dragging. */
function AdjustSection({ region, editing }: { region: Region; editing: Editing }) {
  const { lines } = editing.interpretation;
  const [from, setFrom] = useState(region.from);
  const [to, setTo] = useState(region.to);
  const [role, setRole] = useState<Role>(region.role);
  const first = Math.min(from, lines.length - 1);
  const last = Math.max(first, Math.min(to, lines.length - 1));
  const option = (line: MappedLine) => {
    const text = line.text.trim() || "(blank line)";
    return `${line.index + 1} · ${text.length > 40 ? `${text.slice(0, 39)}…` : text}`;
  };
  const singerRole = region.role !== "static" && region.role !== "exclude";
  return <details className="adjust">
    <summary>Adjust section</summary>
    <div className="adjust__body">
      <p className="muted">Choose any run of lines and give it one role. Choosing fewer lines splits this section; reaching
        into the lines around it combines them.</p>
      <div className="adjust__range">
        <label className="field">From line
          <select value={first} onChange={(event) => {
            const next = Number(event.currentTarget.value);
            setFrom(next);
            if (next > last) setTo(next);
          }}>
            {lines.map((line) => <option key={line.index} value={line.index}>{option(line)}</option>)}
          </select>
        </label>
        <label className="field">To line
          <select value={last} onChange={(event) => setTo(Number(event.currentTarget.value))}>
            {lines.slice(first).map((line) => <option key={line.index} value={line.index}>{option(line)}</option>)}
          </select>
        </label>
        <label className="field">Role for these lines
          <select value={role} onChange={(event) => setRole(event.currentTarget.value as Role)}>
            {ROLES.map((value) => <option key={value} value={value}>{ROLE_LABELS[value]}</option>)}
          </select>
        </label>
      </div>
      <button type="button" className="button button--compact" onClick={() => editing.change(joinLines(
        editing.corrections, lines.slice(first, last + 1), editing.recognition.suggestions, role))}>
        Make {lineRange(first, last)} one section
      </button>
      {singerRole && lines.slice(region.from, region.to + 1)
        .filter((line) => !line.analysis.blank && !line.analysis.fence && line.analysis.singers.length <= 1)
        .map((line) => <div key={line.key}>
          <code className="source-lines__single">{line.text}</code>
          <SingerTextField line={line} editing={editing} />
        </div>)}
    </div>
  </details>;
}

interface RegionStatus {
  readonly icon: IconName;
  readonly label: string;
  readonly tone: "quiet" | "ready" | "attention" | "blocked";
}

function regionStatus(region: Region, issues: readonly Issue[]): RegionStatus {
  const open = issues.filter(isOpen);
  const has = (kind: IssueKind) => open.some((issue) => issue.kind === kind);
  if (has("conflict")) return { icon: "danger", label: "Blocking conflict", tone: "blocked" };
  if (has("identity")) return { icon: "warning", label: "Identity unresolved", tone: "attention" };
  if (has("mapping") || has("template")) return { icon: "warning", label: "Needs review", tone: "attention" };
  if (has("formatting")) return { icon: "warning", label: "Formatting limitation", tone: "attention" };
  if (region.role === "exclude") return { icon: "info", label: "Excluded", tone: "quiet" };
  if (region.role === "static") return { icon: "info", label: "Static", tone: "quiet" };
  return { icon: "check", label: region.changed ? "Set by you" : "Recognized", tone: "ready" };
}

/** The lists whose row format and meaning are shown on this region. */
function hostedLists(region: Region, editing: Editing): readonly ("waiting" | "held")[] {
  return (["waiting", "held"] as const).filter((role) => {
    const first = editing.interpretation.entries.find((entry) => entry.role === role);
    return first !== undefined && first.line >= region.from && first.line <= region.to;
  });
}

function RegionCard({ region, open, toggle, editing }: {
  region: Region;
  open: boolean;
  toggle: (open: boolean) => void;
  editing: Editing;
}) {
  const { interpretation, corrections } = editing;
  const lines = interpretation.lines.slice(region.from, region.to + 1);
  const issues = interpretation.issues.filter(({ line }) => line !== undefined && line >= region.from && line <= region.to);
  const entryKeys = new Set(region.entries.map(({ key }) => key));
  const sectionIssues = issues.filter(({ entry }) => entry === undefined || !entryKeys.has(entry));
  const status = regionStatus(region, issues);
  const singers = region.entries.filter((entry) => entry.span).length;
  const written = lines.filter((line) => !line.analysis.blank);
  const overrides = overridesOn(corrections, lines).length;
  const range = lineRange(region.from, region.to);
  const heading = useId();
  const hosted = hostedLists(region, editing);

  return <li className={`region region--${status.tone}`} aria-labelledby={heading}>
    <div className="region__head">
      <h3 id={heading}>{ROLE_LABELS[region.role]}
        <span className="region__where"> {capital(range)}{singers > 0 && ` · ${singers} ${singers === 1 ? "singer" : "singers"}`}</span>
      </h3>
      <span className="region__status"><Icon name={status.icon} />{status.label}</span>
    </div>
    <div className="region__controls">
      <label className="region__role">Role
        <select value={region.role} aria-label={`Role for ${range}`} onChange={(event) => {
          toggle(open);
          editing.change(setRegionRole(corrections, lines, editing.recognition.suggestions, event.currentTarget.value as Role));
        }}>
          {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
        </select>
      </label>
      <button type="button" className="button button--compact" aria-expanded={open}
        aria-label={`${open ? "Hide" : "Show"} details for ${range}`} onClick={() => toggle(!open)}>
        {open ? "Hide details" : "Details"}
      </button>
      {region.changed && <button type="button" className="button button--quiet button--compact"
        aria-label={`Restore the suggested mapping for ${range}`}
        onClick={() => editing.change(restoreLines(corrections, lines))}>
        Restore suggestion{overrides > 0 && ` and reset ${overrides} own ${overrides === 1 ? "role" : "roles"}`}
      </button>}
    </div>
    {!open && <div className="source-sample">
      {written.slice(0, 3).map((line) => <code key={line.index}>{line.text}</code>)}
      {written.length > 3 && <span className="muted">and {written.length - 3} more {written.length === 4 ? "line" : "lines"}</span>}
    </div>}
    {hosted.includes("waiting") && <ListMeaning editing={editing} />}
    {sectionIssues.map((issue) => <IssueItem key={issue.key} issue={issue} editing={editing} />)}
    {open && <>
      <ol className="source-lines" start={region.from + 1} aria-label={`Source ${range}`}>
        {lines.map((line) => <li key={line.index} value={line.index + 1}><code>{line.text || " "}</code></li>)}
      </ol>
      {region.entries.length > 0 && <ul className="entry-list" aria-label={`Singers on ${range}`}>
        {region.entries.map((entry) => <EntryItem key={entry.key} entry={entry} editing={editing}
          issues={issues.filter((issue) => issue.entry === entry.key)} />)}
      </ul>}
      <AdjustSection key={`${region.from}:${region.to}:${region.role}`} region={region} editing={editing} />
    </>}
    {usesTemplate(editing.mode) && hosted.map((role) => {
      const style = interpretation.template?.styles[role];
      const list = role === "waiting" ? "queue" : "held";
      return style && <RowStyleFields key={role} style={style} {...(role === "held" ? { emptyHint: HOLDING_EMPTY_HINT } : {})}
        legend={`${role === "waiting" ? "Waiting" : "Holding"} row format`}
        change={(edit) => editing.change(editStyle(corrections, list, edit))}>
        {corrections.styles[list] && <button type="button" className="button button--compact"
          onClick={() => editing.change(editStyle(corrections, list, undefined))}>Use the detected format</button>}
      </RowStyleFields>;
    })}
  </li>;
}

export function ImportMapping(editing: Editing) {
  const { interpretation } = editing;
  const [openRegions, setOpenRegions] = useState<Readonly<Record<string, boolean>>>({});
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [jump, setJump] = useState<{ key: string; count: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);
  const changed = useRef(false);

  // Blank space between sections is not a section of its own.
  const visible = interpretation.regions.filter((region) => region.changed ||
    interpretation.lines.slice(region.from, region.to + 1).some((line) => !line.analysis.blank));
  const within = (region: Region, issue: Issue) =>
    issue.line !== undefined && issue.line >= region.from && issue.line <= region.to;
  const open = interpretation.issues.filter(isOpen);
  const shown = onlyOpen ? visible.filter((region) => open.some((issue) => within(region, issue))) : visible;
  const general = interpretation.issues.filter((issue) => issue.line === undefined);
  const notes = interpretation.issues.filter((issue) => !issue.blocking).length;
  /** A section that needed a decision starts open, and stays as it was once answered. */
  const needsEntry = (region: Region) => open.some((issue) => issue.entry !== undefined && within(region, issue));
  const isRegionOpen = (region: Region) => openRegions[region.id] ?? needsEntry(region);

  useEffect(() => {
    const found = visible.filter(needsEntry).filter((region) => openRegions[region.id] === undefined);
    if (found.length) {
      setOpenRegions((current) => ({ ...current, ...Object.fromEntries(found.map((region) => [region.id, true])) }));
    }
  });

  const target = (key: string) => root.current?.querySelector<HTMLElement>(`[data-issue="${CSS.escape(key)}"]`);
  const reveal = (element: HTMLElement) => {
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "center" });
  };

  useEffect(() => {
    const element = jump && target(jump.key);
    if (element) reveal(element);
  }, [jump]);

  // A correction can remove the control that made it. Focus then moves to what is left to do.
  useEffect(() => {
    if (!changed.current) return;
    changed.current = false;
    if (document.activeElement && document.activeElement !== document.body) return;
    const next = open.map((issue) => target(issue.key)).find((element) => element);
    if (next) reveal(next);
    else if (summary.current) reveal(summary.current);
  }, [editing.corrections]);

  const tracked: Editing = { ...editing, change: (next) => { changed.current = true; editing.change(next); } };

  function goToNext() {
    const position = jump ? open.findIndex(({ key }) => key === jump.key) : -1;
    const issue = open[(position + 1) % open.length];
    if (!issue) return;
    const region = visible.find((candidate) => within(candidate, issue));
    if (region) setOpenRegions((current) => ({ ...current, [region.id]: true }));
    setJump({ key: issue.key, count: (jump?.count ?? 0) + 1 });
  }

  const singers = interpretation.entries.filter((entry) => entry.span && entry.role !== "static" && entry.role !== "exclude");
  return <div ref={root} className="importer__mapping">
    <section className="card" aria-labelledby="import-mapping-heading">
      <h2 id="import-mapping-heading" ref={summary} tabIndex={-1} data-focus="import-summary">Review the mapping</h2>
      <p className="importer__totals" role="status">
        {open.length === 0 ? "Nothing here blocks the import." : `To resolve: ${countByKind(open)}`}
      </p>
      <p className="muted">{singers.length} singer {singers.length === 1 ? "entry" : "entries"} mapped
        {notes > 0 && ` · ${notes} ${notes === 1 ? "note" : "notes"} for your information`}.
        Recognized sections need no line-by-line confirmation.</p>
      <div className="button-row">
        <button type="button" className="button button--compact" disabled={open.length === 0} onClick={goToNext}>
          Next item to resolve
        </button>
        <label className="check">
          <input type="checkbox" checked={onlyOpen} onChange={(event) => setOnlyOpen(event.currentTarget.checked)} />
          Show only sections with items to resolve
        </label>
      </div>
      {general.map((issue) => <IssueItem key={issue.key} issue={issue} editing={tracked} />)}
    </section>
    {shown.length === 0 ? <p className="muted">No section has anything left to resolve.</p> :
      <ol className="region-list" aria-label="Sections of the announcement">
        {shown.map((region) => <RegionCard key={region.id} region={region} editing={tracked} open={isRegionOpen(region)}
          toggle={(next) => setOpenRegions((current) => ({ ...current, [region.id]: next }))} />)}
      </ol>}
  </div>;
}
