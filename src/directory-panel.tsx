import { useEffect, useRef, useState } from "react";
import { singerLabel } from "./domain/directory";
import type { DirectoryCommand } from "./domain/directory";
import { editValues, matchSummary, sameValues, visibleRecords } from "./domain/directory-view";
import type { EditValues } from "./domain/directory-view";
import type { Singer } from "./domain/model";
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
    singer.nickname,
    aliases.length > 0 ? `${aliases.length === 1 ? "Alias" : "Aliases"}: ${aliases.join("; ")}` : undefined,
    singer.displayAlias ? `Shown on the dashboard: ${singer.displayAlias}` : undefined,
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

  return <div ref={root} className="screen">
    <h1 tabIndex={-1} data-focus="screen-heading">Singer directory</h1>
    <div className="directory__search">
      <label className="field">Search usernames, aliases, or IDs
        <input ref={search} type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <p className="muted" role="status">{matchSummary(matches, singers.length, query)}</p>
    </div>
    {singers.length === 0 ? <p>Add singers to the queue to start the directory.</p> :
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
              submit({ type: "edit", id: singer.id, username, discordUserId: discordId, nickname, aliases: aliases.split(/\r?\n/) },
                [singer.id]);
            }}>
            <label className="field">Current username
              <input value={mine.values.username} required onChange={(event) => change({ username: event.target.value })} />
            </label>
            <label className="field">Discord ID (optional)
              <input value={mine.values.discordId} inputMode="numeric" onChange={(event) => change({ discordId: event.target.value })} />
            </label>
            <label className="field">Nickname (optional)
              <input value={mine.values.nickname} maxLength={32} onChange={(event) => change({ nickname: event.target.value })} />
            </label>
            <label className="field">Aliases, one per line
              <textarea rows={2} value={mine.values.aliases} onChange={(event) => change({ aliases: event.target.value })} />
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
