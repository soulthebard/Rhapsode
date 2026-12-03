/**
 * The on-demand Add Singer surface. "One singer" keeps quick entry with
 * autocomplete. "Several" reviews a pasted list before adding it as one step.
 */
import { useId, useRef, useState } from "react";
import { singerLabel } from "./domain/directory";
import { normalizeAlias } from "./domain/identity";
import type { Snapshot } from "./domain/model";
import type { AddSinger } from "./domain/queue";
import { describePlace, sessionPlace } from "./domain/session-place";
import { ALIAS_RULE, parseSingerInput, planAdditions, singleTarget, suggestSingers, toAddSinger } from "./domain/singer-input";
import type { PlanEntry, PlanRow, SingerChoice, SingerToken } from "./domain/singer-input";
import { Dialog } from "./ui/dialog";
import { Note, Segmented } from "./ui/feedback";
import { Icon } from "./ui/icons";

export interface AddDraft {
  readonly mode: "single" | "several";
  readonly name: string;
  /** Optional. Saved as the new singer's first alias. */
  readonly nickname: string;
  readonly discordId: string;
  readonly text: string;
  /** Decisions keyed by the entry's own text, so they survive edits elsewhere. */
  readonly choices: Readonly<Record<string, SingerChoice>>;
}

export const EMPTY_DRAFT: AddDraft = { mode: "single", name: "", nickname: "", discordId: "", text: "", choices: {} };

function entriesFor(tokens: readonly SingerToken[], choices: AddDraft["choices"], explicitId?: string, explicitAlias?: string): PlanEntry[] {
  return tokens.map((token) => {
    const choice = choices[token.raw];
    return { token, ...(choice ? { choice } : {}), ...(explicitId ? { explicitId } : {}), ...(explicitAlias ? { explicitAlias } : {}) };
  });
}

/** Bulk entries still waiting for a decision. Skipped duplicates are not unfinished work. */
export function unfinishedEntries(snapshot: Snapshot, draft: AddDraft): number {
  const tokens = parseSingerInput(draft.text, snapshot.durable.directory);
  return planAdditions(snapshot, entriesFor(tokens, draft.choices)).filter(({ status }) => status === "attention").length;
}

const BASIS = {
  "discord-id": "Matched by Discord ID",
  username: "Saved singer",
  alias: "Matched by alias",
  chosen: "Your selection",
} as const;

function readySummary(row: PlanRow) {
  const { resolution, token } = row;
  if (resolution.kind === "known") {
    const alias = resolution.basis === "alias" && token.kind === "name" ? ` “${token.text}”` : "";
    return { name: resolution.singer.username, detail: `${BASIS[resolution.basis]}${alias}` };
  }
  if (resolution.kind === "new") {
    return { name: resolution.username, detail: resolution.discordUserId ? `New singer · ID ${resolution.discordUserId}` : "New singer" };
  }
  return { name: token.raw, detail: "" };
}

/** Controls for the one decision an entry still needs. The announcement import uses them too. */
export function Resolve({ row, choice, change, split }: {
  row: Pick<PlanRow, "resolution" | "token">;
  choice: SingerChoice;
  change: (choice: SingerChoice) => void;
  /** Left out where the text cannot be split in place. */
  split?: (parts: readonly string[]) => void;
}) {
  const { resolution, token } = row;
  const probable = resolution.kind === "needs-username" && resolution.probable;
  const askedUsername = choice.username !== undefined || resolution.kind === "needs-username";
  return <div className="entry__resolve">
    {resolution.kind === "invalid" && <p className="entry__problem">{resolution.message}</p>}
    {resolution.kind === "needs-reading" && <>
      <p>This could be one legacy handle containing a comma, or several singers.</p>
      <div className="entry__options">
        <button type="button" className="button button--compact" onClick={() => change({ ...choice, as: "whole" })}>
          One singer: {resolution.whole}
        </button>
        {split && <button type="button" className="button button--compact" onClick={() => split(resolution.parts)}>
          Separate: {resolution.parts.join(" and ")}
        </button>}
      </div>
    </>}
    {askedUsername && resolution.kind !== "known" && resolution.kind !== "new" && <>
      <label className="field">
        {probable ? "Unknown Discord ID. Enter this account’s username" : "Username for this Discord ID"}
        <input value={choice.username ?? ""} autoComplete="off" spellCheck={false} data-entry-username
          aria-label={`Username for Discord ID ${resolution.kind === "needs-username" ? resolution.discordUserId : token.raw}`}
          onChange={(event) => change({ ...(choice.as ? { as: choice.as } : {}), username: event.target.value })}
          onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
      </label>
      {resolution.kind === "needs-username" && resolution.problem && <p className="entry__problem">{resolution.problem}</p>}
    </>}
    {resolution.kind === "needs-username" && resolution.probable && <div className="entry__options">
      {resolution.usernameMatches.map((singer) =>
        <button key={singer.id} type="button" className="button button--compact" onClick={() => change({ singerId: singer.id })}>
          Use saved singer {singerLabel(singer)}
        </button>)}
      {resolution.usernameMatches.length === 0 && token.kind === "digits" && token.digits.length <= 32 &&
        <button type="button" className="button button--compact" onClick={() => change({ as: "username" })}>
          It is a username, not an ID
        </button>}
    </div>}
    {resolution.kind === "needs-record" && <>
      <label className="field">Which saved singer is this?
        <select value="" onChange={(event) => change({ ...choice, singerId: event.currentTarget.value })}>
          <option value="" disabled>Choose a record</option>
          {resolution.candidates.map((singer) => <option key={singer.id} value={singer.id}>{singerLabel(singer)}</option>)}
        </select>
      </label>
      <p className="muted">Choose a record only if it is the same account.
        {resolution.discordUserId && ` The ID ${resolution.discordUserId} is not saved to that record. Add it in Singers first to keep it.`}</p>
    </>}
  </div>;
}

function Entry({ row, choice, change, split, remove, goToHeld }: {
  row: PlanRow;
  choice: SingerChoice;
  change: (choice: SingerChoice) => void;
  split: (parts: readonly string[]) => void;
  remove: (() => void) | undefined;
  goToHeld: (entryId: string) => void;
}) {
  const ready = row.status === "ready" ? readySummary(row) : undefined;
  const decided = choice.as !== undefined || choice.singerId !== undefined || choice.username !== undefined;
  return <li className={`entry entry--${row.status}`}>
    <div className="entry__summary">
      <Icon name={row.status === "ready" ? "check" : row.status === "attention" ? "warning" : "info"} />
      <span className="entry__name">{ready?.name ?? row.token.raw}</span>
      <span className="entry__status">
        {row.status === "ready" ? ready?.detail : row.status === "attention" ? "Needs attention" : `Skipped · ${row.reason}`}
      </span>
      {row.status === "duplicate" && row.place?.where === "held" &&
        <button type="button" className="button button--compact" onClick={() => goToHeld(row.place?.entryId ?? "")}>
          Return from holding
        </button>}
      {decided && row.status !== "attention" &&
        <button type="button" className="button button--quiet button--compact" aria-label={`Change the decision for ${row.token.raw}`}
          onClick={() => change({})}>Change</button>}
      {remove && <button type="button" className="button button--quiet button--icon" aria-label={`Remove ${row.token.raw}`}
        title="Remove this entry" onClick={remove}><Icon name="close" /></button>}
    </div>
    {/* The username field stays mounted while typing turns the entry ready. */}
    {(row.status === "attention" || (row.status === "ready" && choice.username !== undefined)) &&
      <Resolve row={row.status === "ready" ? { ...row, resolution: {
        kind: "needs-username", discordUserId: row.resolution.kind === "new" ? row.resolution.discordUserId ?? "" : "",
        probable: false, usernameMatches: [],
      } } : row} choice={choice} change={change} split={split} />}
  </li>;
}

export function AddSingersDialog({ snapshot, draft, setDraft, add, onClose, goToHeld, result }: {
  snapshot: Snapshot;
  draft: AddDraft;
  setDraft: (draft: AddDraft) => void;
  /** Saves one addition as a single undo step, then reports what to keep in the draft. */
  add: (inputs: readonly AddSinger[], after: (saved: Snapshot) => AddDraft) => void;
  onClose: () => void;
  goToHeld: (entryId: string) => void;
  /** What the last saved addition did. */
  result: string;
}) {
  const { directory } = snapshot.durable;
  const listId = useId();
  const [active, setActive] = useState(-1);
  const [listOpen, setListOpen] = useState(true);
  const [attempted, setAttempted] = useState(false);
  const [problem, setProblem] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);

  const single = draft.mode === "single";
  const suggestions = single && listOpen ? suggestSingers(directory, draft.name) : [];
  const singleTokens = single ? parseSingerInput(draft.name, directory) : [];
  const singlePlan = singleTokens.length === 1 ?
    planAdditions(snapshot, entriesFor(singleTokens, draft.choices, draft.discordId.trim() || undefined, draft.nickname.trim() || undefined)) : [];
  const [singleRow] = singlePlan;
  const tokens = single ? [] : parseSingerInput(draft.text, directory);
  const rows = single ? [] : planAdditions(snapshot, entriesFor(tokens, draft.choices));
  const ready = rows.filter((row) => row.status === "ready");
  const attention = rows.filter((row) => row.status === "attention").length;
  const skipped = rows.length - ready.length - attention;
  const expanded = suggestions.length > 0;
  const highlighted = expanded && active >= 0 ? suggestions[active]?.singer : undefined;
  const target = single ? singleTarget(snapshot, highlighted, singleRow) : undefined;
  const hintId = `${listId}-target`;
  // Said as soon as the nickname is typed, with the rule the directory uses for aliases.
  const nicknameProblem = single && !attempted && draft.nickname.trim() && normalizeAlias(draft.nickname) === undefined ? ALIAS_RULE : "";
  // Says whether Enter would use the highlighted suggestion or the typed text, and why it may not add.
  let hint = "";
  if (target?.kind === "present") {
    hint = `${target.highlighted ? "Highlighted: " : ""}${target.name} is already in this session (${describePlace(target.place)}).`;
  } else if (target?.kind === "held") {
    hint = target.highlighted ? `Highlighted: ${target.name} is on hold. Enter shows their Return button.` :
      `${target.name} is on hold. Return them instead of adding them again.`;
  } else if (target?.highlighted) hint = `Enter adds the highlighted singer, ${target.highlighted}.`;
  else if (expanded) hint = "Nothing is highlighted. Enter uses the text as typed.";
  const notAddable = target?.kind === "present" || (target?.kind === "held" && !target.highlighted);
  const showsHeld = target?.kind === "held" && target.highlighted;

  const choose = (raw: string, choice: SingerChoice) => {
    setDraft({ ...draft, choices: { ...draft.choices, [raw]: choice } });
  };
  const clearedSingle = (): AddDraft => ({ ...draft, name: "", nickname: "", discordId: "", choices: {} });

  function addOne(additions: readonly AddSinger[]) {
    setProblem("");
    setAttempted(false);
    setActive(-1);
    add(additions, clearedSingle);
    input.current?.focus();
  }

  function pickSuggestion(index: number) {
    const suggestion = suggestions[index];
    if (!suggestion) return;
    const place = sessionPlace(snapshot.session.queue, suggestion.singer.id);
    if (place?.where === "held") goToHeld(place.entryId);
    else if (place) setProblem(`${suggestion.singer.username} is already in the session: ${describePlace(place)}.`);
    else if (draft.nickname.trim()) {
      setProblem(`${suggestion.singer.username} is already saved, so an alias cannot be added here. Clear it, or add it to this singer in Singers.`);
    } else addOne([toAddSinger({ singerId: suggestion.singer.id }, () => crypto.randomUUID())]);
  }

  function submitSingle() {
    if (expanded && active >= 0) {
      pickSuggestion(active);
      return;
    }
    if (singleTokens.length > 1) {
      setDraft({ ...draft, mode: "several", text: draft.name, name: "" });
      return;
    }
    if (!singleRow) {
      setProblem("Enter a username or a Discord ID.");
      return;
    }
    setProblem("");
    setAttempted(true);
    setListOpen(false);
    if (singleRow.status === "ready") addOne([toAddSinger(singleRow.addition, () => crypto.randomUUID())]);
  }

  function submitSeveral() {
    const inputs = ready.flatMap((row) => row.status === "ready" ? [toAddSinger(row.addition, () => crypto.randomUUID())] : []);
    if (!inputs.length) return;
    const remaining = rows.filter((row) => row.status !== "ready").map(({ token }) => token.raw);
    add(inputs, () => ({ ...draft, text: remaining.join("\n") }));
    textarea.current?.focus();
  }

  const rewrite = (index: number, replacement: readonly string[]) => setDraft({
    ...draft, text: tokens.flatMap((token, at) => at === index ? replacement : [token.raw]).join("\n"),
  });

  const form = `${listId}-form`;
  const counts = rows.length === 0 ? "" : [
    `${ready.length} ready`,
    attention > 0 ? `${attention} need${attention === 1 ? "s" : ""} attention` : "",
    skipped > 0 ? `${skipped} skipped` : "",
  ].filter(Boolean).join(" · ");
  return <Dialog title="Add singers" size="add" onDismiss={onClose} focusKey={draft.mode} footer={<>
    {/* The totals stay in view beside the actions while a long list scrolls. */}
    {!single && <p className="dialog__summary" role="status">{counts}</p>}
    <button type="button" className="button" onClick={onClose}>Close</button>
    {!single && rows.length > 0 && <button type="button" className="button button--quiet"
      onClick={() => { setDraft({ ...draft, text: "", choices: {} }); textarea.current?.focus(); }}>Clear list</button>}
    {/* Marked unavailable rather than disabled, so Enter still explains why nothing was added. */}
    <button type="submit" form={form} className="button button--primary" disabled={!single && ready.length === 0}
      aria-disabled={notAddable ? true : undefined} aria-describedby={hint ? hintId : undefined}>
      {showsHeld ? "Show in holding" : single || ready.length === 0 ? (single ? "Add singer" : "Add singers") :
        `Add ${ready.length} ${ready.length === 1 ? "singer" : "singers"}`}
    </button>
  </>}>
    <Segmented legend="How many singers" name={`${listId}-mode`} value={draft.mode}
      options={[{ value: "single", label: "One singer" }, { value: "several", label: "Several" }]}
      onChange={(mode) => {
        setProblem("");
        setDraft(mode === "several" && !draft.text.trim() ? { ...draft, mode, text: draft.name, name: "" } : { ...draft, mode });
      }} />

    <form id={form} onSubmit={(event) => { event.preventDefault(); if (single) submitSingle(); else submitSeveral(); }}>
      {single ? <>
        <label className="field">Username (the @)
          <input ref={input} data-autofocus value={draft.name} autoComplete="off" spellCheck={false} role="combobox"
            aria-expanded={expanded} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
            aria-invalid={problem ? true : undefined}
            onChange={(event) => {
              setDraft({ ...draft, name: event.target.value, choices: {} });
              setActive(-1);
              setListOpen(true);
              setAttempted(false);
              setProblem("");
            }}
            onPaste={(event) => {
              const pasted = event.clipboardData.getData("text");
              if (!/[\r\n]/.test(pasted.trim())) return;
              // A single-line field would merge the lines, so a pasted list opens in Several.
              event.preventDefault();
              setDraft({ ...draft, mode: "several", name: "", text: [draft.name, pasted].filter((part) => part.trim()).join("\n") });
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape" && expanded) {
                event.preventDefault();
                setListOpen(false);
                setActive(-1);
              } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                if (!listOpen) {
                  event.preventDefault();
                  setListOpen(true);
                  return;
                }
                if (!expanded) return;
                event.preventDefault();
                const step = event.key === "ArrowDown" ? 1 : -1;
                setActive((index) => index < 0 ? (step === 1 ? 0 : suggestions.length - 1) :
                  (index + step + suggestions.length) % suggestions.length);
              }
            }} />
        </label>
        <ul id={listId} className="suggestions" role="listbox" aria-label="Saved singers" hidden={!expanded}>
          {suggestions.map(({ singer, matched }, index) => {
            const place = sessionPlace(snapshot.session.queue, singer.id);
            return <li key={singer.id} id={`${listId}-${index}`} role="option" aria-selected={index === active}
              aria-disabled={place && place.where !== "held" ? true : undefined}
              onPointerDown={(event) => event.preventDefault()} onClick={() => pickSuggestion(index)}>
              <span className="suggestions__name">{singer.username}</span>
              <span className="suggestions__context">
                {matched ? `Matched ${matched.by === "id" ? "Discord ID" : matched.by}: ${matched.value}` : singer.nickname}
              </span>
              {place && <span className="badge">{place.where === "held" ? "On hold · choose to return" : describePlace(place)}</span>}
            </li>;
          })}
        </ul>
        {hint && <p id={hintId} className={`target-hint target-hint--${target?.kind}`}>
          <span>{hint}</span>
          {target?.kind === "held" && !target.highlighted && <button type="button" className="button button--compact"
            onClick={() => goToHeld(target.entryId)}>Return from holding</button>}
        </p>}
        <div className="field-pair">
          <label className="field"><span>Alias <span className="muted">(optional, shown by default)</span></span>
            <input value={draft.nickname} autoComplete="off" spellCheck={false} aria-invalid={nicknameProblem ? true : undefined}
              aria-describedby={nicknameProblem ? `${listId}-nickname-problem` : undefined}
              onChange={(event) => { setDraft({ ...draft, nickname: event.target.value }); setProblem(""); setAttempted(false); }} />
          </label>
          <label className="field"><span>Discord ID <span className="muted">(optional)</span></span>
            <input value={draft.discordId} inputMode="numeric" autoComplete="off"
              onChange={(event) => { setDraft({ ...draft, discordId: event.target.value }); setProblem(""); }} />
          </label>
        </div>
        {nicknameProblem && <p id={`${listId}-nickname-problem`} className="entry__problem" role="status">{nicknameProblem}</p>}
        {attempted && singleRow && (singleRow.status !== "ready" || draft.choices[singleRow.token.raw]?.username !== undefined) &&
          <ul className="entry-list" aria-label="Entry to resolve">
          <Entry row={singleRow} choice={draft.choices[singleRow.token.raw] ?? {}} remove={undefined}
            change={(choice) => choose(singleRow.token.raw, choice)} goToHeld={goToHeld}
            split={(parts) => setDraft({ ...draft, mode: "several", text: parts.join("\n"), name: "" })} />
        </ul>}
        {attempted && singleRow?.status === "ready" && <Note tone="info">
          Ready to add {readySummary(singleRow).name}. Press Add singer.
        </Note>}
      </> : <>
        <label className="field">Usernames or Discord IDs
          <textarea ref={textarea} data-autofocus rows={5} maxLength={32_000} spellCheck={false} value={draft.text}
            aria-describedby={`${listId}-help`}
            onChange={(event) => setDraft({ ...draft, text: event.target.value })} />
        </label>
        <p id={`${listId}-help`} className="muted">
          Separate entries with commas or new lines. IDs and mentions work too. Put quotes around a handle that contains a comma.
        </p>
        {rows.length > 0 && <ol className="entry-list" aria-label="Entries to add">
          {rows.map((row, index) => <Entry key={`${index}:${row.token.raw}`} row={row}
            choice={draft.choices[row.token.raw] ?? {}} change={(choice) => choose(row.token.raw, choice)}
            split={(parts) => rewrite(index, parts)} remove={() => { rewrite(index, []); textarea.current?.focus(); }}
            goToHeld={goToHeld} />)}
        </ol>}
      </>}
    </form>
    <div role="status">
      {problem ? <Note tone="error">{problem}</Note> : result && <Note tone="success">{result}</Note>}
    </div>
  </Dialog>;
}
