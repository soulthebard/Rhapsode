/**
 * The song catalog: the bundled songs and the manager's own musicals, sections, and songs. A bundled song can
 * have its roles edited and be restored; custom entries can be renamed or deleted. Nothing here touches the
 * current performance except to drop what no longer exists.
 */
import { useState } from "react";
import type { Catalog, CatalogCommand } from "./domain/catalog";
import { filterSongs, isBuiltIn, isEdited, rolesOf } from "./domain/catalog";
import type { CatalogData, Song, ThemeSettings } from "./domain/model";
import { SectionPaletteSelect } from "./palette-library-panel";
import { Note } from "./ui/feedback";
import { Icon } from "./ui/icons";

type Editing = { readonly id: string; readonly isNew: boolean } | null;

function SongEditor({ catalog, stored, song, isNew, sagaId, apply, close }: {
  catalog: Catalog;
  stored: CatalogData;
  song: Song | undefined;
  isNew: boolean;
  sagaId: string;
  apply: (command: CatalogCommand) => string | undefined;
  close: () => void;
}) {
  const builtIn = song ? isBuiltIn("songs", song.id) : false;
  const existingRoles = song ? rolesOf(catalog, song) : [];
  const [title, setTitle] = useState(song?.title ?? "");
  const [saga, setSaga] = useState(song?.sagaId ?? sagaId);
  /** Each row keeps its role's ID while its name is edited, so a rename is never a different role. */
  const [roles, setRoles] = useState<readonly { id: string; name: string }[]>(existingRoles.map(({ id, name }) => ({ id, name })));
  const [newRole, setNewRole] = useState("");
  const [problem, setProblem] = useState("");
  const uses = (roleId: string) => catalog.songs.filter((other) => other.id !== song?.id && other.characterIds.includes(roleId)).length;
  const id = song?.id ?? "";

  function save() {
    const pending = newRole.trim() ? [...roles, { id: crypto.randomUUID(), name: newRole }] : roles;
    const refused = apply({
      type: "save-song", id: isNew ? crypto.randomUUID() : id, sagaId: saga, title,
      roles: pending.filter(({ name }) => name.trim()),
    });
    if (refused) setProblem(refused);
    else close();
  }

  return <section className="card song-editor" aria-labelledby="song-editor-heading">
    <h2 id="song-editor-heading" tabIndex={-1} data-focus="catalog-editor">{isNew ? "Add a song" : `Edit ${song?.title ?? "song"}`}</h2>
    <form onSubmit={(event) => { event.preventDefault(); save(); }}>
      <label className="field">Title
        <input data-autofocus value={title} maxLength={100} autoComplete="off" onChange={(event) => { setTitle(event.target.value); setProblem(""); }} />
      </label>
      <label className="field">Section
        <select value={saga} disabled={builtIn} onChange={(event) => setSaga(event.currentTarget.value)}>
          {catalog.sagas.map((option) => <option key={option.id} value={option.id}>
            {catalog.musical(option.musicalId)?.title} · {option.title}{option.official ? "" : " (unofficial)"}
          </option>)}
        </select>
      </label>
      {builtIn && <p className="muted">A built-in song stays in its section, so the official order does not change.</p>}
      {catalog.saga(saga)?.official === false && <p className="muted">This section is unofficial and provisional.</p>}
      <fieldset className="role-editor">
        <legend>Roles, in casting order</legend>
        <ul className="role-editor__list">
          {roles.map((role, index) => <li key={role.id}>
            <input aria-label={`Role ${index + 1} name`} value={role.name} maxLength={60} autoComplete="off"
              onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
              onChange={(event) => {
                const name = event.target.value;
                setRoles((previous) => previous.map((entry) => entry.id === role.id ? { ...entry, name } : entry));
                setProblem("");
              }} />
            <button type="button" className="button button--quiet button--compact" disabled={index === 0}
              aria-label={`Move ${role.name || "role"} up`} onClick={() => setRoles((previous) => swap(previous, index, index - 1))}>Up</button>
            <button type="button" className="button button--quiet button--compact" disabled={index === roles.length - 1}
              aria-label={`Move ${role.name || "role"} down`} onClick={() => setRoles((previous) => swap(previous, index, index + 1))}>Down</button>
            <button type="button" className="button button--quiet button--compact" aria-label={`Remove ${role.name || "role"} from this song`}
              onClick={() => setRoles((previous) => previous.filter((entry) => entry.id !== role.id))}>Remove</button>
            {uses(role.id) > 0 && <span className="muted role-editor__uses">
              Also in {uses(role.id)} other {uses(role.id) === 1 ? "song" : "songs"}: renaming changes it there too.</span>}
          </li>)}
        </ul>
        <div className="role-editor__add">
          <input aria-label="New role name" placeholder="Add a role" value={newRole} maxLength={60} autoComplete="off"
            onChange={(event) => { setNewRole(event.target.value); setProblem(""); }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (newRole.trim()) {
                setRoles((previous) => [...previous, { id: crypto.randomUUID(), name: newRole }]);
                setNewRole("");
              }
            }} />
          <button type="button" className="button button--compact" disabled={!newRole.trim()}
            onClick={() => { setRoles((previous) => [...previous, { id: crypto.randomUUID(), name: newRole }]); setNewRole(""); }}>
            Add role
          </button>
        </div>
      </fieldset>
      <p className="muted">These are the roles a Group cast offers. Renaming keeps a role's identity, so singers already cast in it stay cast. A new name that already exists in this musical reuses that role.</p>
      <div className="button-row">
        <button type="submit" className="button button--primary">Save song</button>
        <button type="button" className="button" onClick={close}>Cancel</button>
        {song && isEdited(stored, song.id) && <button type="button" className="button"
          onClick={() => { const refused = apply({ type: "restore-song", id: song.id }); if (refused) setProblem(refused); else close(); }}>
          Restore built-in song
        </button>}
        {song && !builtIn && <button type="button" className="button button--danger-text"
          onClick={() => { const refused = apply({ type: "delete", kind: "song", id: song.id }); if (refused) setProblem(refused); else close(); }}>
          Delete song
        </button>}
      </div>
    </form>
    <div role="status">{problem && <Note tone="error">{problem}</Note>}</div>
  </section>;
}

/** Adds a musical or a section. Both are plain titles. */
function AddGroupings({ catalog, apply }: { catalog: Catalog; apply: (command: CatalogCommand) => string | undefined }) {
  const [musicalTitle, setMusicalTitle] = useState("");
  const [sagaTitle, setSagaTitle] = useState("");
  const [musicalId, setMusicalId] = useState(catalog.musicals[0]?.id ?? "");
  const [problem, setProblem] = useState("");
  const run = (command: CatalogCommand, done: () => void) => {
    const refused = apply(command);
    setProblem(refused ?? "");
    if (!refused) done();
  };
  return <section className="card" aria-labelledby="groupings-heading">
    <h2 id="groupings-heading">Musicals and sections</h2>
    <form className="inline-form" onSubmit={(event) => {
      event.preventDefault();
      run({ type: "add-musical", id: crypto.randomUUID(), title: musicalTitle }, () => setMusicalTitle(""));
    }}>
      <label className="field">New musical
        <input value={musicalTitle} maxLength={100} autoComplete="off" onChange={(event) => setMusicalTitle(event.target.value)} />
      </label>
      <button type="submit" className="button" disabled={!musicalTitle.trim()}><Icon name="plus" />Add musical</button>
    </form>
    <form className="inline-form" onSubmit={(event) => {
      event.preventDefault();
      run({ type: "add-saga", id: crypto.randomUUID(), musicalId, title: sagaTitle }, () => setSagaTitle(""));
    }}>
      <label className="field">Musical
        <select value={musicalId} onChange={(event) => setMusicalId(event.currentTarget.value)}>
          {catalog.musicals.map((musical) => <option key={musical.id} value={musical.id}>{musical.title}</option>)}
        </select>
      </label>
      <label className="field">New section
        <input value={sagaTitle} maxLength={100} autoComplete="off" onChange={(event) => setSagaTitle(event.target.value)} />
      </label>
      <button type="submit" className="button" disabled={!sagaTitle.trim() || !musicalId}><Icon name="plus" />Add section</button>
    </form>
    <div role="status">{problem && <Note tone="error">{problem}</Note>}</div>
  </section>;
}

export function CatalogScreen({ catalog, stored, apply, theme, saveTheme }: {
  catalog: Catalog;
  stored: CatalogData;
  theme: ThemeSettings;
  /** Saves a change to the section's palette, which is part of the theme setting. */
  saveTheme: (theme: ThemeSettings) => void;
  /** Returns why the change was refused. */
  apply: (command: CatalogCommand) => string | undefined;
}) {
  const [text, setText] = useState("");
  const [sagaId, setSagaId] = useState("");
  const [editing, setEditing] = useState<Editing>(null);
  const songs = filterSongs(catalog, { text, ...(sagaId ? { sagaId } : {}) });
  const editedSong = editing && !editing.isNew ? catalog.song(editing.id) : undefined;
  const sagaTitle = (id: string) => {
    const section = catalog.saga(id);
    return section ? `${section.title}${section.official ? "" : " (unofficial)"}` : "";
  };

  return <div className="screen catalog">
    <h1 tabIndex={-1} data-focus="screen-heading">Song catalog</h1>
    <div className="catalog__layout">
      <section className="card" aria-labelledby="songs-heading">
        <h2 id="songs-heading">Songs</h2>
        <div className="picker__filters">
          <label className="field">Search
            <input type="search" value={text} autoComplete="off" onChange={(event) => setText(event.target.value)} />
          </label>
          <label className="field">Section
            <select value={sagaId} onChange={(event) => setSagaId(event.currentTarget.value)}>
              <option value="">All sections</option>
              {catalog.sagas.map((saga) => <option key={saga.id} value={saga.id}>{saga.title}{saga.official ? "" : " (unofficial)"}</option>)}
            </select>
          </label>
        </div>
        {sagaId && catalog.saga(sagaId) && <div className="catalog__palette">
          <SectionPaletteSelect theme={theme} section={{ id: sagaId, title: catalog.saga(sagaId)?.title ?? "", official: catalog.saga(sagaId)?.official ?? true }} save={saveTheme} />
          <p className="muted">The palette this section gives the theme while one of its songs is performed, and its color on the wheel. The palette library is in Settings.</p>
        </div>}
        <button type="button" className="button" onClick={() => setEditing({ id: "", isNew: true })}><Icon name="plus" />Add a song</button>
        <ul className="catalog__songs" aria-label="Songs">
          {songs.map((song) => <li key={song.id}>
            <button type="button" className="catalog__song" aria-current={editing?.id === song.id ? "true" : undefined}
              onClick={() => setEditing({ id: song.id, isNew: false })}>
              <span className="picker__title">{song.title}</span>
              <span className="picker__context">
                {sagaTitle(song.sagaId)}{song.track !== undefined && ` · track ${song.track}`} · {song.characterIds.length} roles
                {isEdited(stored, song.id) ? " · edited" : !isBuiltIn("songs", song.id) ? " · custom" : ""}
              </span>
            </button>
          </li>)}
          {songs.length === 0 && <li className="muted">No songs match.</li>}
        </ul>
      </section>
      <div className="catalog__side">
        {editing && (editing.isNew || editedSong) && <SongEditor key={editing.id || "new"} catalog={catalog} stored={stored}
          song={editedSong} isNew={editing.isNew} sagaId={sagaId || catalog.sagas.at(-1)?.id || ""}
          apply={apply} close={() => setEditing(null)} />}
        <AddGroupings catalog={catalog} apply={apply} />
      </div>
    </div>
  </div>;
}

function swap<T>(items: readonly T[], from: number, to: number): readonly T[] {
  const next = [...items];
  [next[from], next[to]] = [next[to] as T, next[from] as T];
  return next;
}
