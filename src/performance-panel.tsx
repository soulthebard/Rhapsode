/** The song and performance mode for the current singer: choose a song, then Solo or a cast for a Group. */
import { useId, useMemo, useState } from "react";
import type { Catalog } from "./domain/catalog";
import { filterSongs, rolesOf } from "./domain/catalog";
import type { Performance, Singer } from "./domain/model";
import { Note } from "./ui/feedback";
import { Icon } from "./ui/icons";

const sagaLabel = (catalog: Catalog, sagaId: string) => {
  const saga = catalog.saga(sagaId);
  return saga ? `${saga.title}${saga.official ? "" : " (unofficial)"}` : "";
};

/** What a different song would throw away, in the manager's terms. */
function discards({ title, assignedRoles, customRoles, mode }: NonNullable<Parameters<typeof SongPicker>[0]["committed"]>) {
  const parts = [
    assignedRoles > 0 ? `${assignedRoles} ${assignedRoles === 1 ? "role" : "roles"} with singers assigned` : "",
    customRoles > 0 ? `${customRoles} performance-specific ${customRoles === 1 ? "role" : "roles"}` : "",
  ].filter(Boolean).join(" and ");
  return `“${title}” has ${parts}${mode === "solo" ? ", kept while you are in Solo" : ""}, and they are cleared when the new song is chosen.`;
}

/**
 * A searchable list of songs, narrowed by musical and saga. Browsing, searching, and filtering only look: nothing is
 * committed until the manager confirms a song with Choose song. A song picked in the list is a candidate, and
 * Cancel drops it. Confirming a different song starts it as Solo and clears the previous cast.
 */
export function SongPicker({ catalog, choose, onClose, autoFocus, committed }: {
  catalog: Catalog;
  choose: (songId: string) => void;
  /** Present when the picker replaces a selected song, so it can be put away again. */
  onClose?: () => void;
  autoFocus?: boolean;
  /** The song that is committed now, and what choosing a different song would discard. */
  committed?: {
    readonly songId: string;
    readonly title: string;
    /** Roles with singers assigned, in the group cast, whether it is in use (Group) or kept unused (Solo). */
    readonly assignedRoles: number;
    /** Roles added for this performance only. */
    readonly customRoles: number;
    readonly mode: "solo" | "group";
  };
}) {
  const listId = useId();
  const [text, setText] = useState("");
  const [musicalId, setMusicalId] = useState("");
  const [sagaId, setSagaId] = useState("");
  const [active, setActive] = useState(0);
  const [candidateId, setCandidateId] = useState<string | undefined>(undefined);
  const songs = useMemo(() => filterSongs(catalog, {
    text, ...(musicalId ? { musicalId } : {}), ...(sagaId ? { sagaId } : {}),
  }), [catalog, text, musicalId, sagaId]);
  const sagas = catalog.sagas.filter((saga) => !musicalId || saga.musicalId === musicalId);
  const showMusicals = catalog.musicals.length > 1;
  const current = songs[Math.min(active, songs.length - 1)];
  const candidate = candidateId ? catalog.song(candidateId) : undefined;
  const alreadyChosen = candidate !== undefined && candidate.id === committed?.songId;

  function cancel() {
    setCandidateId(undefined);
    if (onClose) onClose();
    else setText("");
  }

  return <div className="picker">
    <label className="field picker__search">Search songs
      <input type="search" role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={current ? `${listId}-${current.id}` : undefined} data-focus="performance-song"
        data-autofocus={autoFocus ? true : undefined} autoComplete="off" spellCheck={false} value={text}
        placeholder="Title, saga, or role"
        onChange={(event) => { setText(event.target.value); setActive(0); }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((index) => songs.length ? (Math.min(index, songs.length - 1) + step + songs.length) % songs.length : 0);
          } else if (event.key === "Enter") {
            event.preventDefault();
            // Enter picks the highlighted song, and Enter again confirms it. Nothing is committed by browsing.
            if (current && candidate?.id === current.id && !alreadyChosen) choose(current.id);
            else if (current) setCandidateId(current.id);
          } else if (event.key === "Escape" && (onClose || candidateId)) {
            event.preventDefault();
            cancel();
          }
        }} />
    </label>
    <div className="picker__confirm">
      <p className="picker__pick" role="status">
        {candidate ? (alreadyChosen ? `“${candidate.title}” is already the selected song.` : `Picked: “${candidate.title}”`) :
          "Pick a song, then choose it. Browsing does not change the selected song."}
      </p>
      {committed && (committed.assignedRoles > 0 || committed.customRoles > 0) && <Note tone="warning">
        <strong>Choosing a different song discards this cast.</strong> {discards(committed)} Cancel keeps everything as it is.
      </Note>}
      {candidate && !alreadyChosen && committed && <p className="muted">
        The song you picked starts as Solo.
      </p>}
      <div className="picker__buttons">
        <button type="button" className="button button--primary" disabled={!candidate || alreadyChosen}
          onClick={() => { if (candidate) choose(candidate.id); }}>Choose song</button>
        <button type="button" className="button" disabled={!candidate && !onClose} onClick={cancel}>Cancel</button>
      </div>
    </div>
    <div className="picker__filters">
      {showMusicals && <label className="field">Musical
        <select value={musicalId} onChange={(event) => { setMusicalId(event.currentTarget.value); setSagaId(""); setActive(0); }}>
          <option value="">All musicals</option>
          {catalog.musicals.map((musical) => <option key={musical.id} value={musical.id}>{musical.title}</option>)}
        </select>
      </label>}
      <label className="field">Saga
        <select value={sagaId} onChange={(event) => { setSagaId(event.currentTarget.value); setActive(0); }}>
          <option value="">All sagas</option>
          {sagas.map((saga) => <option key={saga.id} value={saga.id}>{sagaLabel(catalog, saga.id)}</option>)}
        </select>
      </label>
    </div>
    <ul id={listId} className="picker__list" role="listbox" aria-label="Songs">
      {songs.map((song, index) => <li key={song.id} id={`${listId}-${song.id}`} role="option"
        aria-selected={song === current} data-candidate={song.id === candidateId ? "true" : undefined}
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => { setCandidateId(song.id); setActive(index); }}
        ref={(element) => { if (element && song === current && document.activeElement?.closest(".picker")) element.scrollIntoView({ block: "nearest" }); }}>
        <span className="picker__title">{song.id === candidateId && <Icon name="check" />}{song.title}</span>
        <span className="picker__context">{sagaLabel(catalog, song.sagaId)}{song.track !== undefined && ` · track ${song.track}`}</span>
        <span className="visually-hidden">{`${index + 1} of ${songs.length}${song.id === candidateId ? ", picked" : ""}`}</span>
      </li>)}
      {songs.length === 0 && <li className="picker__none" role="presentation">No songs match.</li>}
    </ul>
    <p className="visually-hidden" role="status">{songs.length === 1 ? "1 song" : `${songs.length} songs`}</p>
  </div>;
}

/** Who is assigned to each role, for a glance at the committed cast. */
function CastSummary({ performance, catalog, directory }: { performance: Extract<Performance, { mode: "solo" | "group" }>; catalog: Catalog; directory: readonly Singer[] }) {
  const song = catalog.song(performance.songId);
  if (!song) return null;
  const names = (ids: readonly string[]) => ids.map((id) => directory.find((singer) => singer.id === id)?.username ?? "Unknown singer");
  const assigned = new Map(performance.cast.map(({ characterId, singerIds }) => [characterId, singerIds]));
  const rows = [
    ...rolesOf(catalog, song).map(({ id, name }) => ({ key: id, name, who: names(assigned.get(id) ?? []) })),
    ...performance.customRoles.map(({ id, name, singerIds }) => ({ key: id, name, who: names(singerIds) })),
  ];
  return <dl className="cast-summary" aria-label="Cast">
    {rows.map(({ key, name, who }) => <div key={key}>
      <dt>{name}</dt>
      <dd>{who.length ? who.join(", ") : <span className="muted">Unassigned</span>}</dd>
    </div>)}
  </dl>;
}

/**
 * Stacked under the queue in the pinned shell (640 to 839 px), the open panel would take rows from a queue that
 * used to have the whole height, so it starts collapsed there. Its header still shows the state, and one press
 * opens it. Everywhere else it starts open. The choice is the manager's from then on.
 */
const STACKED_IN_PINNED_SHELL = "(min-width: 40em) and (max-width: 52.49em) and (min-height: 37.5em)";
function startsCollapsed(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(STACKED_IN_PINNED_SHELL).matches;
}

export function PerformancePanel({ catalog, performance, directory, current, disabled, choose, clearSong, selectSolo, openCast, copyCast }: {
  catalog: Catalog;
  performance: Performance;
  directory: readonly Singer[];
  current: Singer | undefined;
  /** A save is in progress. */
  disabled: boolean;
  choose: (songId: string) => void;
  clearSong: () => void;
  selectSolo: () => void;
  openCast: (trigger: HTMLElement) => void;
  copyCast: () => void;
}) {
  const [collapsed, setCollapsed] = useState(startsCollapsed);
  const [changing, setChanging] = useState(false);
  const bodyId = useId();
  const song = performance.mode === "unspecified" ? undefined : catalog.song(performance.songId);
  const state = performance.mode === "unspecified" || !song ? "Unspecified" : performance.mode === "solo" ? "Solo" : "Group";
  const retained = performance.mode === "solo" ?
    performance.cast.filter(({ singerIds }) => singerIds.length).length + performance.customRoles.length : 0;
  const hasRetainedCast = performance.mode === "solo" && (performance.cast.length > 0 || performance.customRoles.length > 0);

  return <section className={`performance${collapsed ? " performance--collapsed" : ""}`} aria-labelledby="performance-heading"
    data-focus="performance">
    <header className="performance__header">
      <h2 id="performance-heading">Song</h2>
      {/* Shown only when the panel is collapsed, so the committed song is still identified. */}
      {song && collapsed && <span className="performance__current" title={song.title}>{song.title}</span>}
      <span className={`badge performance__state performance__state--${state.toLowerCase()}`}
        aria-label={`Performance: ${state}`}>{state}</span>
      <button type="button" className="button button--quiet button--icon performance__toggle"
        aria-expanded={!collapsed} aria-controls={bodyId} aria-label={collapsed ? "Show song panel" : "Hide song panel"}
        onClick={() => setCollapsed(!collapsed)}>
        <Icon name={collapsed ? "chevron-right" : "chevron-down"} />
      </button>
    </header>
    <div id={bodyId} className="performance__body">
      {!current && <p className="muted">Add a singer to choose a song.</p>}
      {current && !song && <>
        <p className="muted">Unspecified. Choose a song for {current.username}; they sing it solo unless you cast a group.</p>
        <SongPicker catalog={catalog} choose={choose} />
      </>}
      {current && song && <>
        <div className="performance__song">
          <p className="performance__title" data-focus="performance-title" tabIndex={-1}>{song.title}</p>
          <p className="muted">{sagaLabel(catalog, song.sagaId)}{song.track !== undefined && ` · track ${song.track}`}</p>
        </div>
        <div className="performance__mode" role="group" aria-label="Performance mode">
          <button type="button" className="button" aria-pressed={performance.mode === "solo"} disabled={disabled}
            data-focus="performance-solo" onClick={selectSolo}>Solo</button>
          <button type="button" className="button" aria-pressed={performance.mode === "group"} disabled={disabled}
            data-focus="performance-group" aria-haspopup="dialog"
            onClick={(event) => openCast(event.currentTarget)}>Group</button>
        </div>
        {performance.mode === "solo" && <p className="muted performance__hint">
          {current.username} sings every role.
          {hasRetainedCast && ` The group cast is kept (${retained} assigned). Choose Group to use it again.`}
        </p>}
        {performance.mode === "group" && <>
          <CastSummary performance={performance} catalog={catalog} directory={directory} />
          <div className="performance__actions">
            <button type="button" className="button" disabled={disabled} onClick={(event) => openCast(event.currentTarget)}>Edit cast</button>
            <button type="button" className="button" disabled={disabled} data-focus="performance-copy" onClick={copyCast}>
              <Icon name="clipboard" />Copy cast
            </button>
          </div>
        </>}
        <div className="performance__actions">
          <button type="button" className="button button--quiet" aria-expanded={changing} disabled={disabled}
            onClick={() => setChanging(!changing)}>Change song</button>
          <button type="button" className="button button--quiet" disabled={disabled}
            onClick={() => { setChanging(false); clearSong(); }}>Clear song</button>
        </div>
        {changing && <SongPicker catalog={catalog} autoFocus onClose={() => setChanging(false)}
          committed={{
            songId: song.id, title: song.title, mode: performance.mode === "group" ? "group" : "solo",
            assignedRoles: performance.mode === "unspecified" ? 0 : performance.cast.filter(({ singerIds }) => singerIds.length > 0).length,
            customRoles: performance.mode === "unspecified" ? 0 : performance.customRoles.length,
          }}
          choose={(songId) => { setChanging(false); choose(songId); }} />}
      </>}
    </div>
  </section>;
}
