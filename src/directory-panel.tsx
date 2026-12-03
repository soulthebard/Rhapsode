import { useEffect, useRef, useState } from "react";
import { singerLabel } from "./domain/directory";
import type { DirectoryCommand } from "./domain/directory";
import { chosenAlias, editValues, matchSummary, sameValues, typedAliases, visibleRecords } from "./domain/directory-view";
import type { EditValues } from "./domain/directory-view";
import type { Singer } from "./domain/model";
import { EditSingerDialog } from "./singer-surfaces";
import { Dialog } from "./ui/dialog";
import { Note } from "./ui/feedback";
import { Icon } from "./ui/icons";
import { Menu } from "./ui/menu";

/** The one record that is open, and what has been typed into it. */
type Open =
  | { readonly kind: "edit"; readonly id: string; readonly base: EditValues; readonly values: EditValues }
  | { readonly kind: "merge"; readonly id: string; readonly targetId: string };
type Request = { readonly kind: "edit" | "merge" | "close"; readonly id: string };

const openRecord = (singer: Singer): Open =>
  ({ kind: "edit", id: singer.id, base: editValues(singer), values: editValues(singer) });

const unsaved = (open: Open | null) => open?.kind === "edit" && !sameValues(open.base, open.values);

/** Username first, then what else helps recognize the account. Long values wrap in full. */
function Identity({ singer }: { singer: Singer }) {
  const aliases = singer.aliases ?? [];
  const details = [
    singer.displayAlias ? `Preferred name: ${singer.displayAlias}` : undefined,
    aliases.length > 0 ? `${aliases.length === 1 ? "Alias" : "Aliases"}: ${aliases.join("; ")}` : undefined,
    // An old nickname that could not be added to the aliases without a conflict. It waits here until it is resolved.
    singer.nickname ? `Nickname to review: ${singer.nickname}` : undefined,
    singer.discordUserId ? `ID ${singer.discordUserId}` : undefined,
  ].filter(Boolean);
  return <div className="directory__identity">
    <h2 className="directory__name">{singer.username}</h2>
    {details.length > 0 && <p className="directory__meta" id={`record-meta-${singer.id}`}>{details.join(" · ")}</p>}
  </div>;
}

export function DirectoryPanel({ singers, apply, reveal, suppressed = false }: {
  singers: readonly Singer[];
  /** Returns why a change was refused. Otherwise it is saved, or waits for confirmation. */
  apply: (command: DirectoryCommand) => string | undefined;
  /** Opens one record, for a link from queue details. A new request has a new `key`. */
  reveal: { readonly singerId: string; readonly key: number } | null;
  /** True while the screen is hidden or another modal surface is open. */
  suppressed?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Open | null>(null);
  const [problem, setProblem] = useState("");
  const [switching, setSwitching] = useState<Request | null>(null);
  /** The empty record being registered. It has its internal ID from the start, so focus can return to it once it is saved. */
  const [adding, setAdding] = useState<Singer | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  /** Set once a change is accepted, so the next saved directory closes the form and restores focus. */
  const awaiting = useRef<{ readonly focus: readonly string[] } | null>(null);
  const { shown, matches } = visibleRecords(singers, query, open?.id);

  const control = (id: string) => root.current?.querySelector<HTMLElement>(`[data-edit="${CSS.escape(id)}"]`);
  const focusRecord = (ids: readonly string[]) => requestAnimationFrame(() => {
    const target = ids.map(control).find(Boolean) ?? search.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  });

  const previous = useRef(singers);
  useEffect(() => {
    const changed = previous.current !== singers;
    previous.current = singers;
    if (!changed) return;
    const record = open && singers.find(({ id }) => id === open.id);
    const saved = awaiting.current;
    // The open record was saved or removed, or changed somewhere else.
    if (open && (!record || saved || (open.kind === "edit" && !sameValues(open.base, editValues(record))))) {
      setOpen(null);
      setProblem("");
    }
    awaiting.current = null;
    if (saved) focusRecord(saved.focus);
  }, [singers]);

  useEffect(() => {
    if (!reveal) return;
    setQuery("");
    const singer = singers.find(({ id }) => id === reveal.singerId);
    // Another record's unsaved edits stay where they are.
    if (singer && !unsaved(open)) {
      setOpen(openRecord(singer));
      setProblem("");
    }
    const frame = requestAnimationFrame(() => {
      const target = control(reveal.singerId);
      target?.focus({ preventScroll: true });
      target?.closest("li")?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [reveal]);

  function perform({ kind, id }: Request) {
    const singer = singers.find((record) => record.id === id);
    setProblem("");
    awaiting.current = null;
    if (kind === "close" || !singer) {
      setOpen(null);
      focusRecord([id]);
    } else if (kind === "edit") {
      setOpen(openRecord(singer));
    } else {
      setOpen({ kind: "merge", id, targetId: "" });
    }
  }

  /** Moving away from unsaved edits asks first. */
  function request(next: Request) {
    if (unsaved(open) && !(next.kind === "edit" && next.id === open?.id)) setSwitching(next);
    else perform(next);
  }

  /** Submits a change, keeping the form and explaining when it is refused. */
  function submit(command: DirectoryCommand, focus: readonly string[]) {
    const refused = apply(command);
    setProblem(refused ?? "");
    if (!refused) awaiting.current = { focus };
  }

  function remove(singer: Singer) {
    const index = shown.findIndex(({ id }) => id === singer.id);
    const neighbors = [shown[index + 1]?.id, shown[index - 1]?.id].filter((id): id is string => id !== undefined);
    const refused = apply({ type: "delete", id: singer.id });
    if (refused) setProblem(refused);
    else awaiting.current = { focus: neighbors };
  }

  const change = (values: Partial<EditValues>) => {
    awaiting.current = null;
    setProblem("");
    setOpen((now) => now?.kind === "edit" ? { ...now, values: { ...now.values, ...values } } : now);
  };

  /** Registers a singer in the directory only. Once saved, the list shows them and focus goes to their Edit button. */
  function register(command: DirectoryCommand): string | undefined {
    const refused = apply(command);
    if (!refused && command.type === "register") {
      setQuery("");
      awaiting.current = { focus: [command.id] };
    }
    return refused;
  }

  return <div ref={root} className="screen">
    <div className="directory__heading">
      <h1 tabIndex={-1} data-focus="screen-heading">Singer directory</h1>
      <button type="button" className="button" data-focus="directory-add"
        onClick={() => setAdding({ id: crypto.randomUUID(), username: "" })}>
        <Icon name="user-plus" />Add singer
      </button>
    </div>
    <div className="directory__search">
      <label className="field">Search usernames, aliases, or IDs
        <input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <p className="muted" role="status">{matchSummary(matches, singers.length, query)}</p>
    </div>
    {singers.length === 0 ? <p>No singers are saved yet. Use Add singer to register one, or add singers to the queue.</p> :
      matches === 0 && <p>No singers match “{query.trim()}”. Search covers usernames, aliases, and Discord IDs.</p>}
    {shown.length > 0 && <ul className="directory">
      {shown.map((singer) => {
        const mine = open?.id === singer.id ? open : null;
        const described = singer.nickname || singer.aliases?.length || singer.discordUserId ? `record-meta-${singer.id}` : undefined;
        return <li key={singer.id} className={`directory__row${mine ? " directory__row--open" : ""}`} data-singer={singer.id}>
          <div className="directory__summary">
            <Identity singer={singer} />
            <button type="button" className="button button--compact directory__edit" data-edit={singer.id}
              aria-label={`Edit ${singer.username}`} aria-describedby={described} aria-expanded={mine?.kind === "edit"}
              onClick={() => request({ kind: mine?.kind === "edit" ? "close" : "edit", id: singer.id })}>
              Edit
            </button>
            <Menu label={`More actions for ${singerLabel(singer)}`} items={[
              { label: "Merge identity…", onSelect: () => request({ kind: "merge", id: singer.id }),
                unavailable: singers.length < 2 && "There is no other record to keep." },
              "separator",
              { label: "Delete singer…", danger: true, onSelect: () => remove(singer) },
            ]}>
              <Icon name="ellipsis" />
            </Menu>
          </div>
          {mine?.kind === "edit" && <form className="directory__form" aria-label={`Edit ${singer.username}`}
            onSubmit={(event) => {
              event.preventDefault();
              const { username, discordId, nickname, aliases } = mine.values;
              // An alias that is just the username adds nothing, so it cannot be the shown name. The username shows instead.
              const shownAlias = chosenAlias(mine.values);
              const displayAlias = shownAlias.toLowerCase() === username.trim().replace(/^@/, "").toLowerCase() ? "" : shownAlias;
              submit({ type: "edit", id: singer.id, username, discordUserId: discordId, nickname, aliases: aliases.split(/\r?\n/), displayAlias },
                [singer.id]);
            }}>
            <label className="field">Current username
              <input value={mine.values.username} required onChange={(event) => change({ username: event.target.value })} />
            </label>
            <label className="field">Discord ID (optional)
              <input value={mine.values.discordId} inputMode="numeric" onChange={(event) => change({ discordId: event.target.value })} />
            </label>
            {/* An old nickname is shown only while it waits for a decision. It was not added to the aliases because another
                singer already uses the name, or because it cannot be an alias. */}
            {mine.base.nickname && <div className="directory__legacy">
              {mine.values.nickname ? <>
                <p>Nickname to review: <strong>{mine.values.nickname}</strong>. It was not added to the aliases automatically: it matches
                  another singer’s name, or is not a valid alias. Add it to this singer’s aliases to keep it, or remove it.</p>
                <div className="button-row">
                  <button type="button" className="button button--compact"
                    onClick={() => change({ aliases: [mine.values.aliases.trimEnd(), mine.values.nickname].filter(Boolean).join("\n"), nickname: "" })}>
                    Add to aliases
                  </button>
                  <button type="button" className="button button--compact" onClick={() => change({ nickname: "" })}>Remove nickname</button>
                </div>
              </> : <p className="muted">The old nickname will be {typedAliases(mine.values.aliases).some((alias) => alias.toLowerCase() === mine.base.nickname.toLowerCase()) ? "kept as an alias" : "removed"} when you save.</p>}
            </div>}
            <label className="field">Aliases, one per line
              <textarea rows={3} value={mine.values.aliases} onChange={(event) => {
                const aliases = event.target.value;
                // The first alias a singer gets is the preferred name. Later ones do not change the choice.
                const first = typedAliases(mine.values.aliases).length === 0 && mine.values.displayAlias === "" ? typedAliases(aliases)[0] : undefined;
                change({ aliases, ...(first ? { displayAlias: first } : {}) });
              }} />
            </label>
            <label className="field">Preferred name
              <select value={chosenAlias(mine.values)} onChange={(event) => change({ displayAlias: event.target.value })}>
                <option value="">Discord username ({mine.values.username.trim().replace(/^@/, "") || singer.username})</option>
                {typedAliases(mine.values.aliases).map((alias) => <option key={alias.toLowerCase()} value={alias}>{alias}</option>)}
              </select>
              <small className="muted">Shown in the queue, Holding, the cast and the cast announcement, with the username beside it. Every alias still finds this singer. Now Playing and Next in line are still mentioned by Discord ID, or by username without one.</small>
            </label>
            <div role="status">{problem ? <Note tone="error">{problem}</Note> :
              unsaved(mine) && <p className="muted">Unsaved changes.</p>}</div>
            <div className="button-row">
              <button type="submit" className="button button--primary">Save singer</button>
              <button type="button" className="button" onClick={() => perform({ kind: "close", id: singer.id })}>
                {unsaved(mine) ? "Discard changes" : "Close"}
              </button>
            </div>
          </form>}
          {mine?.kind === "merge" && <form className="directory__form" aria-label={`Merge ${singer.username}`}
            onSubmit={(event) => {
              event.preventDefault();
              if (mine.targetId) submit({ type: "merge", sourceId: singer.id, targetId: mine.targetId }, [mine.targetId]);
            }}>
            <label className="field">Record to keep when merging {singer.username}
              <select autoFocus value={mine.targetId} required onChange={(event) => {
                awaiting.current = null;
                setProblem("");
                setOpen({ ...mine, targetId: event.currentTarget.value });
              }}>
                <option value="" disabled>Choose a singer</option>
                {singers.filter(({ id }) => id !== singer.id).map((target) =>
                  <option key={target.id} value={target.id}>{singerLabel(target)}</option>)}
              </select>
            </label>
            <div role="status">{problem && <Note tone="error">{problem}</Note>}</div>
            <div className="button-row">
              <button type="submit" className="button button--primary">Review merge</button>
              <button type="button" className="button" onClick={() => perform({ kind: "close", id: singer.id })}>Cancel</button>
            </div>
          </form>}
        </li>;
      })}
    </ul>}
    {!open && problem && <Note tone="error" role="alert">{problem}</Note>}

    {adding && !suppressed && <EditSingerDialog adding key={adding.id} singer={adding} apply={register} onClose={() => setAdding(null)} />}

    {switching && !suppressed && <Dialog title="Discard unsaved changes?" size="small" onDismiss={() => setSwitching(null)}
      footer={<>
        <button type="button" className="button" data-autofocus onClick={() => setSwitching(null)}>Keep editing</button>
        <button type="button" className="button button--danger" onClick={() => {
          const next = switching;
          setSwitching(null);
          // Wait for the dialog to hand focus back before moving it.
          requestAnimationFrame(() => perform(next));
        }}>Discard changes</button>
      </>}>
      <p>Your edits to {singers.find(({ id }) => id === open?.id)?.username ?? "this singer"} have not been saved.</p>
    </Dialog>}
  </div>;
}
