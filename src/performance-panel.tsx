/** The song and performance mode for the current singer: choose a song, then Solo or a cast for a Group. */
import { useId, useMemo, useState } from "react";
import type { Catalog } from "./domain/catalog";
import { filterSongs, rolesOf } from "./domain/catalog";
import { displayName } from "./domain/directory";
import type { Performance, Singer } from "./domain/model";
import { Note } from "./ui/feedback";
import { Icon } from "./ui/icons";
import { Menu } from "./ui/menu";
import type { MenuItem } from "./ui/menu";
import { WheelLauncher } from "./wheel/wheel-launcher";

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

/** What the committed song is, and what choosing a different one would discard. */
export type CommittedSong = NonNullable<Parameters<typeof SongPicker>[0]["committed"]>;

export function committedSong(catalog: Catalog, performance: Performance): CommittedSong | undefined {
  if (performance.mode === "unspecified") return undefined;
  const song = catalog.song(performance.songId);
  if (!song) return undefined;
  return {
    songId: song.id, title: song.title, mode: performance.mode,
    assignedRoles: performance.cast.filter(({ singerIds }) => singerIds.length > 0).length,
    customRoles: performance.customRoles.length,
  };
}

/** The warning shown before a different song replaces a cast. The song browser and the wheel share it. */
export function discardWarning(committed: CommittedSong | undefined) {
  if (!committed || (committed.assignedRoles === 0 && committed.customRoles === 0)) return null;
  return <Note tone="warning"><strong>Choosing a different song discards this cast.</strong> {discards(committed)}</Note>;
}

type Source = { readonly musicalId?: string; readonly sagaId?: string };

/** The one button that narrows the list: a musical, or a section within it. */
function SourceMenu({ catalog, source, choose }: { catalog: Catalog; source: Source; choose: (source: Source) => void }) {
  const several = catalog.musicals.length > 1;
  const name = source.sagaId ? catalog.saga(source.sagaId)?.title ?? "" :
    source.musicalId ? catalog.musical(source.musicalId)?.title ?? "" : several ? "All musicals" : catalog.musicals[0]?.title ?? "All songs";
  const selected = (candidate: Source) => (candidate.sagaId ?? "") === (source.sagaId ?? "") && (candidate.musicalId ?? "") === (source.musicalId ?? "");
  const item = (label: string, candidate: Source): MenuItem =>
    ({ label, ...(selected(candidate) ? { icon: "check" as const } : {}), onSelect: () => choose(candidate) });
  const items: MenuItem[] = [];
  if (several) items.push(item("All musicals", {}), "separator");
  catalog.musicals.forEach((musical, index) => {
    if (index > 0) items.push("separator");
    items.push(item(several ? musical.title : `${musical.title}, all sections`, several || index > 0 ? { musicalId: musical.id } : {}));
    for (const saga of catalog.sagas.filter(({ musicalId }) => musicalId === musical.id)) {
      items.push(item(`${several ? "  " : ""}${sagaLabel(catalog, saga.id)}`, { musicalId: musical.id, sagaId: saga.id }));
    }
  });
  return <Menu label={`Song source: ${name}`} items={items} className="button button--compact picker__source" focusId="performance-source">
    <span className="picker__source-name">{name}</span><Icon name="chevron-down" />
  </Menu>;
}

/**
 * A searchable list of songs, narrowed by a source button. Browsing, searching, and filtering only look: nothing is
 * committed until the manager presses Choose, which is in the highlighted song's own row, as the wheel's result action is.
 * Enter marks the highlighted song, and Enter again chooses it. Choosing a different song starts it as Solo and clears the
 * previous cast, and the row says so before it is pressed. Escape puts the browser away without a change.
 */
export function SongPicker({ catalog, choose, onClose, autoFocus, committed }: {
  catalog: Catalog;
  choose: (songId: string) => void;
  /** Present when the browser replaces a selected song, so it can be put away again. */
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
  const [source, setSource] = useState<Source>({});
  const [active, setActive] = useState(0);
  const [candidateId, setCandidateId] = useState<string | undefined>(undefined);
  const songs = useMemo(() => filterSongs(catalog, {
    text, ...(source.musicalId ? { musicalId: source.musicalId } : {}), ...(source.sagaId ? { sagaId: source.sagaId } : {}),
  }), [catalog, text, source]);
  const current = songs[Math.min(active, songs.length - 1)];
  const candidate = candidateId ? catalog.song(candidateId) : undefined;
  const alreadyChosen = current !== undefined && current.id === committed?.songId;
  const discarding = committed !== undefined && (committed.assignedRoles > 0 || committed.customRoles > 0);

  return <div className="picker">
    <div className="picker__bar">
      <input type="search" role="combobox" aria-label="Search songs" aria-expanded="true" aria-haspopup="grid" aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={current ? `${listId}-${current.id}` : undefined} data-focus="performance-song"
        data-autofocus={autoFocus ? true : undefined} autoComplete="off" spellCheck={false} value={text}
        placeholder="Search songs"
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
            setCandidateId(undefined);
            if (onClose) onClose();
            else setText("");
          }
        }} />
      <SourceMenu catalog={catalog} source={source} choose={(next) => { setSource(next); setActive(0); }} />
    </div>
    {/*
      * A grid, not a listbox: each row holds the song and, in the highlighted row, its Choose button and notes, and a listbox may
      * own only options. Focus stays in the search field and the highlighted row is its active descendant, as before. The
      * button is reached with Tab. The row is named by the song alone, and described by its notes.
      */}
    <div id={listId} className="picker__list" role="grid" aria-label="Songs" aria-rowcount={songs.length || 1}>
      {songs.map((song, index) => {
        const highlighted = song === current;
        const noted = highlighted && (alreadyChosen || discarding);
        const context = `${sagaLabel(catalog, song.sagaId)}${song.track !== undefined ? ` · track ${song.track}` : ""}`;
        const rowId = `${listId}-${song.id}`;
        return <div key={song.id} id={rowId} role="row" aria-rowindex={index + 1} aria-selected={highlighted}
          aria-label={`${song.title}, ${context}${song.id === candidateId ? ", picked" : ""}`}
          aria-describedby={noted ? `${rowId}-notes` : undefined}
          className="picker__row" data-current={highlighted ? "true" : undefined}
          data-candidate={song.id === candidateId ? "true" : undefined}
          ref={(element) => { if (element && highlighted && document.activeElement?.closest(".picker")) element.scrollIntoView({ block: "nearest" }); }}>
          <div role="gridcell" className="picker__option"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => { setCandidateId(song.id); setActive(index); }}>
            <span className="picker__title">{song.id === candidateId && <Icon name="check" />}{song.title}</span>
            <span className="picker__context">{context}</span>
          </div>
          {highlighted && <div role="gridcell" className="picker__action">
            <button type="button" className="button button--primary button--compact" disabled={alreadyChosen}
              aria-label={`Choose “${song.title}”`} onClick={() => choose(song.id)}>Choose</button>
          </div>}
          {noted && <div role="gridcell" id={`${rowId}-notes`} className="picker__notes">
            {alreadyChosen ? <p className="muted">{song.title} is already the selected song.</p> : discardWarning(committed)}
          </div>}
        </div>;
      })}
      {songs.length === 0 && <div role="row" aria-rowindex={1}><div role="gridcell" className="picker__none">No songs match.</div></div>}
    </div>
    <p className="visually-hidden" role="status">
      {candidate ? (candidate.id === committed?.songId ? `${candidate.title} is already the selected song.` : `Picked ${candidate.title}.`) :
        songs.length === 1 ? "1 song" : `${songs.length} songs`}
    </p>
  </div>;
}

/** Who is assigned to each role, for a glance at the committed cast. */
function CastSummary({ performance, catalog, directory }: { performance: Extract<Performance, { mode: "solo" | "group" }>; catalog: Catalog; directory: readonly Singer[] }) {
  const song = catalog.song(performance.songId);
  if (!song) return null;
  const names = (ids: readonly string[]) => ids.map((id) => directory.find((singer) => singer.id === id)).map((singer) => singer ? displayName(singer) : "Unknown singer");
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
 * used to have the whole height, so it starts collapsed there. Its header still shows the song and the mode, and one
 * press opens it. Everywhere else it starts open. The choice is the manager's from then on.
 */
const STACKED_IN_PINNED_SHELL = "(min-width: 40em) and (max-width: 52.49em) and (min-height: 37.5em)";
function startsCollapsed(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(STACKED_IN_PINNED_SHELL).matches;
}

export function PerformancePanel({ catalog, performance, directory, current, rotationNote, disabled, choose, clearSong, selectSolo, openCast, openWheel }: {
  catalog: Catalog;
  /** What completing this group song will do to the other cast singers. */
  rotationNote: string | undefined;
  /** Opens the song wheel. The panel only offers it: the wheel itself lives beside the dashboard. */
  openWheel: (trigger: HTMLElement) => void;
  performance: Performance;
  directory: readonly Singer[];
  current: Singer | undefined;
  /** A save is in progress. */
  disabled: boolean;
  choose: (songId: string) => void;
  clearSong: () => void;
  selectSolo: () => void;
  /** Group always opens the casting dialog, also when Group is already the mode. */
  openCast: (trigger: HTMLElement) => void;
}) {
  const [collapsed, setCollapsed] = useState(startsCollapsed);
  const [changing, setChanging] = useState(false);
  const bodyId = useId();
  const song = performance.mode === "unspecified" ? undefined : catalog.song(performance.songId);
  const mode = performance.mode === "group" ? "Group" : "Solo";
  // While the song browser is showing it takes the whole panel. The title row stays, and the mode and cast wait.
  const browsing = current !== undefined && (!song || changing);
  const retained = performance.mode === "solo" ?
    performance.cast.filter(({ singerIds }) => singerIds.length).length + performance.customRoles.length : 0;

  return <section className={`performance${collapsed ? " performance--collapsed" : ""}`} aria-labelledby="performance-heading"
    data-focus="performance">
    <header className="performance__header">
      <h2 id="performance-heading">Song</h2>
      {/* The collapsed panel still says which song is committed and in which mode. */}
      {song && collapsed && <span className="performance__current" title={song.title}>{song.title}</span>}
      {song && collapsed && <span className="badge performance__state" aria-label={`Performance: ${mode}`}>{mode}</span>}
      <button type="button" className="button button--quiet button--icon performance__toggle"
        aria-expanded={!collapsed} aria-controls={bodyId} aria-label={collapsed ? "Show song panel" : "Hide song panel"}
        title={collapsed ? "Show song panel" : "Hide song panel"} onClick={() => setCollapsed(!collapsed)}>
        <Icon name={collapsed ? "chevron-right" : "chevron-down"} />
      </button>
    </header>
    <div id={bodyId} className="performance__body">
      {!current && <p className="muted">Add a singer to choose a song.</p>}
      {current && !song && <SongPicker catalog={catalog} choose={choose} />}
      {current && song && <>
        <div className="performance__song">
          <div className="performance__heading">
            <p className="performance__title" data-focus="performance-title" tabIndex={-1}>{song.title}</p>
            <div className="performance__icons">
              <button type="button" className="button button--quiet button--icon" aria-expanded={changing} disabled={disabled}
                aria-label={changing ? "Cancel changing song" : "Change song"} title={changing ? "Cancel changing song" : "Change song"}
                data-focus="performance-change" onClick={() => setChanging(!changing)}>
                <Icon name={changing ? "undo" : "pencil"} />
              </button>
              <button type="button" className="button button--quiet button--icon" disabled={disabled}
                aria-label="Clear song" title="Clear song" onClick={() => { setChanging(false); clearSong(); }}>
                <Icon name="close" />
              </button>
            </div>
          </div>
          <p className="muted">{sagaLabel(catalog, song.sagaId)}{song.track !== undefined && ` · track ${song.track}`}</p>
        </div>
        {!changing && <div className="performance__mode" role="group" aria-label="Performance mode">
          <button type="button" className="button" aria-pressed={performance.mode === "solo"} disabled={disabled}
            data-focus="performance-solo" onClick={selectSolo}>Solo</button>
          <button type="button" className="button" aria-pressed={performance.mode === "group"} disabled={disabled}
            data-focus="performance-group" aria-haspopup="dialog" title="Cast a group"
            onClick={(event) => openCast(event.currentTarget)}>Group</button>
        </div>}
        {!changing && performance.mode === "solo" && retained > 0 && <p className="muted performance__hint">
          The group cast is kept ({retained} assigned). Group uses it again.
        </p>}
        {!changing && performance.mode === "group" && <CastSummary performance={performance} catalog={catalog} directory={directory} />}
        {!changing && rotationNote && <p className="muted performance__hint">{rotationNote}</p>}
        {changing && <SongPicker catalog={catalog} autoFocus onClose={() => setChanging(false)}
          committed={{
            songId: song.id, title: song.title, mode: performance.mode === "group" ? "group" : "solo",
            assignedRoles: performance.mode === "unspecified" ? 0 : performance.cast.filter(({ singerIds }) => singerIds.length > 0).length,
            customRoles: performance.mode === "unspecified" ? 0 : performance.customRoles.length,
          }}
          choose={(songId) => { setChanging(false); choose(songId); }} />}
      </>}
      <WheelLauncher open={openWheel} size={browsing || changing ? "compact" : "roomy"} />
    </div>
  </section>;
}
