/**
 * Which songs are on the wheel, chosen by musical, section, or song. Every checkbox shows all, some, or none of its
 * songs, in words as well as in the box. Searching changes which controls are listed and never what is eligible, and
 * a change takes effect at once.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Catalog } from "../domain/catalog";
import { filterSongs } from "../domain/catalog";
import type { Song } from "../domain/model";
import type { CheckState, WheelPool, WheelScope } from "../domain/wheel";
import { checkState, clearAll, selectAll, setScope, setSkipPerformed, setSongs, tally } from "../domain/wheel";
import { useSectionColor } from "./section-colors";
import { Icon } from "../ui/icons";
import { WheelLinkRow } from "./wheel-link-row";

function Check({ state, disabled, onToggle, children, detail }: {
  state: CheckState;
  disabled: boolean;
  onToggle: (on: boolean) => void;
  children: string;
  detail?: string;
}) {
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { if (box.current) box.current.indeterminate = state === "some"; }, [state]);
  return <label className="wheel-check">
    <input ref={box} type="checkbox" checked={state === "all"} disabled={disabled} onChange={() => onToggle(state !== "all")} />
    <span className="wheel-check__label">{children}</span>
    {detail && <span className="wheel-check__detail">{detail}</span>}
  </label>;
}

/** The sentence a collapsed Filters region shows. */
export function eligibilitySummary(catalog: Catalog, entries: readonly Song[]): string {
  const total = catalog.songs.length;
  return `${entries.length} of ${total} ${total === 1 ? "song" : "songs"} on the wheel`;
}

export function WheelFilters({ catalog, pool, disabled, change, performedCount }: {
  catalog: Catalog;
  pool: WheelPool;
  disabled: boolean;
  change: (update: (pool: WheelPool) => WheelPool) => void;
  /** Songs already performed this session, when there is a session. The skip option is offered only then. */
  performedCount: number | undefined;
}) {
  const colorOf = useSectionColor();
  const [text, setText] = useState("");
  const [charactersOpen, setCharactersOpen] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(catalog.musicals.map(({ id }) => id)));
  const searchId = useId();
  const searching = text.trim() !== "";
  const shown = useMemo(() => filterSongs(catalog, { text }), [catalog, text]);
  const shownIds = useMemo(() => new Set(shown.map(({ id }) => id)), [shown]);
  // A character is listed if they sing in at least one song, and a search lists those whose name matches.
  const characters = useMemo(() => catalog.characters
    .filter(({ id, name }) => catalog.songs.some(({ characterIds }) => characterIds.includes(id))
      && (!searching || name.toLowerCase().includes(text.trim().toLowerCase())))
    .sort((a, b) => a.name.localeCompare(b.name)), [catalog, searching, text]);
  const showCharacters = searching || charactersOpen;
  const toggleOpen = (id: string) => setOpen((previous) => {
    const next = new Set(previous);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const scopeCheck = (scope: WheelScope, label: string, detail?: string) => {
    const { included, total } = tally(catalog, pool, scope);
    return <Check state={checkState(catalog, pool, scope)} disabled={disabled || total === 0} detail={detail ?? `${included} of ${total}`}
      onToggle={(on) => change((previous) => setScope(catalog, previous, scope, on))}>{label}</Check>;
  };

  return <div className="wheel-filters">
    <div className="wheel-filters__tools">
      <input id={searchId} type="search" aria-label="Search filters" placeholder="Search musicals, sections, songs" autoComplete="off"
        spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />
      <div className="wheel-filters__actions">
        <button type="button" className="button button--compact" disabled={disabled}
          onClick={() => change((previous) => selectAll(catalog, previous))}>Select all</button>
        <button type="button" className="button button--compact" disabled={disabled}
          onClick={() => change((previous) => clearAll(catalog, previous))}>Clear all</button>
        {searching && <>
          <button type="button" className="button button--compact" disabled={disabled || shown.length === 0}
            onClick={() => change((previous) => setSongs(catalog, previous, shown, true))}>Include shown</button>
          <button type="button" className="button button--compact" disabled={disabled || shown.length === 0}
            onClick={() => change((previous) => setSongs(catalog, previous, shown, false))}>Exclude shown</button>
        </>}
      </div>
      {performedCount !== undefined && <label className="wheel-check wheel-filters__performed">
        <input type="checkbox" checked={pool.skipPerformed} disabled={disabled}
          onChange={(event) => change((previous) => setSkipPerformed(previous, event.target.checked))} />
        <span className="wheel-check__label">Skip songs already performed</span>
        <span className="wheel-check__detail">{performedCount} this session</span>
      </label>}
    </div>
    {searching && <p className="muted" role="status">
      {shown.length === 0 ? "No songs match. Nothing was changed." : `${shown.length} ${shown.length === 1 ? "song matches" : "songs match"}. Matching only changes what is listed.`}
    </p>}
    <ul className="wheel-tree">
      {catalog.musicals.map((musical) => {
        const sections = catalog.sagas.filter(({ musicalId }) => musicalId === musical.id)
          .filter((section) => !searching || shown.some(({ sagaId }) => sagaId === section.id));
        if (searching && sections.length === 0) return null;
        const musicalOpen = searching || open.has(musical.id);
        return <li key={musical.id}>
          <div className="wheel-tree__row">
            <button type="button" className="button button--quiet button--icon wheel-tree__toggle" aria-expanded={musicalOpen}
              aria-label={`${musicalOpen ? "Hide" : "Show"} sections of ${musical.title}`} onClick={() => toggleOpen(musical.id)}>
              <Icon name={musicalOpen ? "chevron-down" : "chevron-right"} />
            </button>
            {scopeCheck({ kind: "musical", id: musical.id }, musical.title)}
          </div>
          {musicalOpen && <ul>
            {sections.map((section) => {
              const songs = catalog.songs.filter(({ sagaId }) => sagaId === section.id).filter(({ id }) => !searching || shownIds.has(id));
              const sectionOpen = searching || open.has(section.id);
              return <li key={section.id}>
                <div className="wheel-tree__row">
                  <button type="button" className="button button--quiet button--icon wheel-tree__toggle" aria-expanded={sectionOpen}
                    aria-label={`${sectionOpen ? "Hide" : "Show"} songs in ${section.title}`} onClick={() => toggleOpen(section.id)}>
                    <Icon name={sectionOpen ? "chevron-down" : "chevron-right"} />
                  </button>
                  <span className="wheel-swatch" style={{ background: colorOf(section.id, section.official) }} aria-hidden="true" />
                  {scopeCheck({ kind: "section", id: section.id }, section.official ? section.title : `${section.title} (unofficial)`)}
                </div>
                {sectionOpen && <ul>
                  {songs.map((song) => <li key={song.id} className="wheel-tree__song">
                    {scopeCheck({ kind: "song", id: song.id }, song.title, song.track !== undefined ? `track ${song.track}` : "")}
                  </li>)}
                </ul>}
              </li>;
            })}
          </ul>}
        </li>;
      })}
    </ul>
    <WheelLinkRow catalog={catalog} pool={pool} />
    {(characters.length > 0 || !searching) && <div className="wheel-characters">
      <div className="wheel-tree__row">
        <button type="button" className="button button--quiet button--icon wheel-tree__toggle" aria-expanded={showCharacters}
          aria-label={`${showCharacters ? "Hide" : "Show"} characters`} onClick={() => setCharactersOpen(!charactersOpen)}>
          <Icon name={showCharacters ? "chevron-down" : "chevron-right"} />
        </button>
        <span className="wheel-characters__title">Characters</span>
        <span className="wheel-check__detail">{characters.length} {characters.length === 1 ? "character" : "characters"}</span>
      </div>
      {showCharacters && <>
        <p className="muted wheel-characters__hint">Checking a character includes every song they sing, in any section. Unchecking removes them all.</p>
        <ul aria-label="Characters">
          {characters.map((character) => <li key={character.id} className="wheel-tree__song">
            {scopeCheck({ kind: "character", id: character.id }, character.name,
              (({ included, total }) => `${included} of ${total} ${total === 1 ? "song" : "songs"}`)(tally(catalog, pool, { kind: "character", id: character.id })))}
          </li>)}
        </ul>
      </>}
    </div>}
  </div>;
}
