/**
 * Casting a Group performance. Roles come from the song, in the song's order, and the manager may add roles for
 * this performance alone. Any singer can fill any role, many singers can share a role, and a role can stay empty.
 * The current singer's parts can also be checked off first, above the roles: an optional shortcut to the same cast.
 * Nothing is saved until Save; Cancel leaves the committed cast as it was.
 */
import { useId, useState } from "react";
import type { Catalog } from "./domain/catalog";
import { rolesOf, searchKey } from "./domain/catalog";
import { accessibleName, displayName } from "./domain/directory";
import type { CustomRole, Singer, Snapshot } from "./domain/model";
import { CUSTOM_ROLE_LIMIT } from "./domain/performance";
import type { CastEdit } from "./domain/performance";
import { parseSingerInput, resolveSinger, suggestSingers } from "./domain/singer-input";
import { Dialog } from "./ui/dialog";
import { Note } from "./ui/feedback";
import { Icon } from "./ui/icons";

const NAME_LIMIT = 60;

type Assignment = { readonly singerIds: readonly string[] };

/** Chips for the assigned singers, and a field to add another. */
function SingerField({ roleName, singerIds, lookup, directory, add, remove, first }: {
  roleName: string;
  /** The first field takes focus when the dialog opens, if there is no current singer to start with. */
  first?: boolean;
  singerIds: readonly string[];
  lookup: (id: string) => Singer | undefined;
  directory: readonly Singer[];
  /** Returns why the singer could not be added. */
  add: (text: string, singerId?: string) => string | undefined;
  remove: (singerId: string) => void;
}) {
  const listId = useId();
  const [text, setText] = useState("");
  const [active, setActive] = useState(-1);
  const [problem, setProblem] = useState("");
  const suggestions = suggestSingers(directory, text).filter(({ singer }) => !singerIds.includes(singer.id));
  const open = suggestions.length > 0;

  function submit(singerId?: string) {
    const refused = add(text, singerId);
    setProblem(refused ?? "");
    if (!refused) {
      setText("");
      setActive(-1);
    }
  }

  return <div className="cast-role__singers">
    {singerIds.length > 0 && <ul className="chips" aria-label={`Singers in ${roleName}`}>
      {singerIds.map((id) => {
        const found = lookup(id);
        const name = found ? displayName(found) : "Unknown singer";
        return <li key={id} className="chip">
          <span title={found ? accessibleName(found) : undefined}>{name}{found?.displayAlias && <small className="chip__username">@{found.username}</small>}</span>
          <button type="button" className="chip__remove" aria-label={`Remove ${found ? accessibleName(found) : name} from ${roleName}`} onClick={() => remove(id)}>
            <Icon name="close" />
          </button>
        </li>;
      })}
    </ul>}
    <div className="cast-role__add">
      <input value={text} role="combobox" aria-label={`Add singer to ${roleName}`} aria-expanded={open} aria-controls={listId}
        aria-autocomplete="list" aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        data-autofocus={first ? true : undefined} aria-invalid={problem ? true : undefined} placeholder="Add a singer" autoComplete="off" spellCheck={false}
        onChange={(event) => { setText(event.target.value); setActive(-1); setProblem(""); }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            if (open && active >= 0) submit(suggestions[active]?.singer.id);
            else if (text.trim()) submit();
          } else if (event.key === "Escape" && (open || text)) {
            event.preventDefault();
            setText("");
            setActive(-1);
          } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && open) {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((index) => index < 0 ? (step === 1 ? 0 : suggestions.length - 1) : (index + step + suggestions.length) % suggestions.length);
          }
        }} />
      <button type="button" className="button button--compact" disabled={!text.trim()} onClick={() => submit()}>Add</button>
    </div>
    <ul id={listId} className="suggestions" role="listbox" aria-label={`Saved singers for ${roleName}`} hidden={!open}>
      {suggestions.map(({ singer, matched }, index) =>
        <li key={singer.id} id={`${listId}-${index}`} role="option" aria-selected={index === active}
          onPointerDown={(event) => event.preventDefault()} onClick={() => submit(singer.id)}>
          <span className="suggestions__name">{singer.username}</span>
          <span className="suggestions__context">
            {matched ? `Matched ${matched.by === "id" ? "Discord ID" : matched.by}: ${matched.value}` : singer.nickname}
          </span>
        </li>)}
    </ul>
    {problem && <p className="entry__problem" role="alert">{problem}</p>}
  </div>;
}

export function CastDialog({ snapshot, catalog, songId, committed, save, onClose }: {
  snapshot: Snapshot;
  catalog: Catalog;
  songId: string;
  /** The committed cast and custom roles, or nothing the first time. */
  committed: { readonly cast: readonly { characterId: string; singerIds: readonly string[] }[]; readonly customRoles: readonly CustomRole[] };
  /** Saves the cast. Returns why it could not be saved, and otherwise the dialog is closed by the caller. */
  save: (edit: CastEdit, newSingers: readonly Singer[]) => string | undefined;
  onClose: () => void;
}) {
  const song = catalog.song(songId);
  const roles = song ? rolesOf(catalog, song) : [];
  const saved = new Map(committed.cast.map(({ characterId, singerIds }) => [characterId, singerIds]));
  const [assigned, setAssigned] = useState<Readonly<Record<string, Assignment>>>(() =>
    Object.fromEntries(roles.map(({ id }) => [id, { singerIds: saved.get(id) ?? [] }])));
  const [custom, setCustom] = useState<readonly CustomRole[]>(committed.customRoles);
  const [guests, setGuests] = useState<readonly Singer[]>([]);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [problem, setProblem] = useState("");
  const [formProblem, setFormProblem] = useState("");
  const formId = useId();

  const everyone = [...snapshot.durable.directory, ...guests];
  const lookup = (id: string) => everyone.find((singer) => singer.id === id);
  const taken = (name: string, except?: string) => [...roles.map((role) => role.name), ...custom.filter(({ id }) => id !== except).map((role) => role.name)]
    .some((other) => searchKey(other) === searchKey(name));

  /** Finds or creates the singer for typed text, with the same identity rules as adding singers. */
  function resolve(text: string, singerId?: string): { singer: Singer; fresh: boolean } | string {
    if (singerId) {
      const known = lookup(singerId);
      return known ? { singer: known, fresh: false } : "This singer is no longer in the directory.";
    }
    const tokens = parseSingerInput(text, everyone);
    const [token] = tokens;
    if (tokens.length !== 1 || !token) return "Enter one singer at a time.";
    const resolution = resolveSinger(everyone, token, {});
    switch (resolution.kind) {
      case "known": return { singer: resolution.singer, fresh: false };
      case "new": return { singer: { id: crypto.randomUUID(), username: resolution.username,
        ...(resolution.discordUserId ? { discordUserId: resolution.discordUserId } : {}) }, fresh: true };
      case "invalid": return resolution.message;
      case "needs-record": return "Several saved singers match. Choose one from the list.";
      case "needs-reading": return "This could be one handle with a comma, or several singers. Enter them one at a time.";
      case "needs-username": return "That Discord ID is not saved. Add the singer from the Singers screen first, or type their username.";
    }
  }

  function assign(update: (ids: readonly string[]) => readonly string[], role: { builtIn: string } | { custom: string }) {
    if ("builtIn" in role) {
      setAssigned((previous) => ({ ...previous, [role.builtIn]: { singerIds: update(previous[role.builtIn]?.singerIds ?? []) } }));
    } else setCustom((previous) => previous.map((entry) => entry.id === role.custom ? { ...entry, singerIds: update(entry.singerIds) } : entry));
    setFormProblem("");
  }

  function addSinger(role: Parameters<typeof assign>[1], current: readonly string[], text: string, singerId?: string) {
    const found = resolve(text, singerId);
    if (typeof found === "string") return found;
    if (current.includes(found.singer.id)) return `${found.singer.username} is already in this role.`;
    if (found.fresh) setGuests((previous) => [...previous, found.singer]);
    assign((ids) => [...ids, found.singer.id], role);
    return undefined;
  }

  // Whoever is Now Playing, so the manager need not look for them. Their boxes and the role list are one draft.
  const entry = snapshot.session.queue.active[0];
  const current = entry ? lookup(entry.singerId) : undefined;
  const parts = [
    ...roles.map(({ id, name }) => ({ key: id, name, target: { builtIn: id }, singerIds: assigned[id]?.singerIds ?? [] })),
    ...custom.map(({ id, name, singerIds }) => ({ key: id, name: name || "Role without a name", target: { custom: id }, singerIds })),
  ];

  /** Puts the current singer in one role, or takes them out of it. Everyone else in the role stays. */
  function setPart(target: Parameters<typeof assign>[1], singerId: string, performs: boolean) {
    assign((ids) => {
      const others = ids.filter((id) => id !== singerId);
      return performs ? [...others, singerId] : others;
    }, target);
  }

  function addCustomRole() {
    const name = newName.replace(/\s+/g, " ").trim();
    if (!name) return setProblem("Enter a name for the role.");
    if (name.length > NAME_LIMIT || /\p{C}/u.test(name)) return setProblem(`Use up to ${NAME_LIMIT} printable characters.`);
    if (taken(name)) return setProblem(`${name} is already a role in this cast.`);
    if (custom.length >= CUSTOM_ROLE_LIMIT) return setProblem(`A cast can have up to ${CUSTOM_ROLE_LIMIT} custom roles.`);
    setCustom((previous) => [...previous, { id: crypto.randomUUID(), name, singerIds: [] }]);
    setNewName("");
    setProblem("");
    return undefined;
  }

  function submit() {
    const problems = custom.flatMap((role) => {
      const name = role.name.replace(/\s+/g, " ").trim();
      return !name ? ["Every custom role needs a name."] : taken(name, role.id) ? [`${name} is already a role in this cast.`] : [];
    });
    if (problems[0]) return setFormProblem(problems[0]);
    const used = new Set([...Object.values(assigned), ...custom].flatMap(({ singerIds }) => singerIds));
    const refused = save({
      roles: roles.map(({ id }) => ({ characterId: id, singerIds: assigned[id]?.singerIds ?? [] })),
      customRoles: custom,
    }, guests.filter(({ id }) => used.has(id)));
    if (refused) setFormProblem(refused);
    return undefined;
  }

  if (!song) return null;
  return <Dialog title={`Cast “${song.title}”`} size="review" className="dialog--cast" onDismiss={onClose} footer={<>
    <p className="dialog__summary muted">Any singer can fill any role. Empty roles are announced as Unassigned.</p>
    <button type="button" className="button" onClick={onClose}>Cancel</button>
    <button type="submit" form={formId} className="button button--primary">Save and copy cast</button>
  </>}>
    <form id={formId} onSubmit={(event) => { event.preventDefault(); submit(); }}>
      {current && <fieldset className="cast-mine">
        <legend>Parts for {displayName(current)}{current.displayAlias && <small> @{current.username}</small>}</legend>
        <p className="muted">Now playing. Check any characters they sing, or skip this. The roles below follow.</p>
        <div className="cast-mine__parts">
          {parts.map(({ key, name, target, singerIds }, index) => <label key={key} className="cast-mine__part">
            <input type="checkbox" data-autofocus={index === 0 ? true : undefined} checked={singerIds.includes(current.id)}
              // Enter in a form saves it: on a box, that would save and copy a cast still being made.
              onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
              onChange={(event) => setPart(target, current.id, event.target.checked)} />
            <span>{name}</span>
          </label>)}
        </div>
      </fieldset>}
      <ul className="cast-roles" aria-label="Roles">
        {roles.map(({ id, name }, index) => <li key={id} className="cast-role">
          <p className="cast-role__name">{name}</p>
          <SingerField roleName={name} singerIds={assigned[id]?.singerIds ?? []} lookup={lookup} directory={everyone} first={!current && index === 0}
            add={(text, singerId) => addSinger({ builtIn: id }, assigned[id]?.singerIds ?? [], text, singerId)}
            remove={(singerId) => assign((ids) => ids.filter((other) => other !== singerId), { builtIn: id })} />
        </li>)}
        {custom.map((role) => <li key={role.id} className="cast-role cast-role--custom">
          <div className="cast-role__name cast-role__name--custom">
            <input aria-label="Custom role name" value={role.name} maxLength={NAME_LIMIT} autoComplete="off"
              onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
              onChange={(event) => { const value = event.target.value; setCustom((previous) => previous.map((entry) => entry.id === role.id ? { ...entry, name: value } : entry)); setFormProblem(""); }} />
            <button type="button" className="button button--quiet button--compact" aria-label={`Remove role ${role.name || "without a name"}`}
              onClick={() => setCustom((previous) => previous.filter((entry) => entry.id !== role.id))}>Remove role</button>
          </div>
          <SingerField roleName={role.name || "this role"} singerIds={role.singerIds} lookup={lookup} directory={everyone}
            add={(text, singerId) => addSinger({ custom: role.id }, role.singerIds, text, singerId)}
            remove={(singerId) => assign((ids) => ids.filter((other) => other !== singerId), { custom: role.id })} />
        </li>)}
      </ul>
      {adding ? <div className="cast-custom">
        <label className="field">New role for this performance
          <input data-autofocus value={newName} maxLength={NAME_LIMIT} autoComplete="off" aria-invalid={problem ? true : undefined}
            onChange={(event) => { setNewName(event.target.value); setProblem(""); }}
            onKeyDown={(event) => {
              if (event.key === "Enter") { event.preventDefault(); addCustomRole(); }
              else if (event.key === "Escape") { event.preventDefault(); setAdding(false); setNewName(""); setProblem(""); }
            }} />
        </label>
        <button type="button" className="button" onClick={addCustomRole}>Add role</button>
        <button type="button" className="button button--quiet" onClick={() => { setAdding(false); setNewName(""); setProblem(""); }}>Done</button>
        {problem && <p className="entry__problem" role="alert">{problem}</p>}
        <p className="muted">This role belongs to this performance only. It is not added to the song catalog.</p>
      </div> : <button type="button" className="button" onClick={() => setAdding(true)}>
        <Icon name="plus" />Add custom role
      </button>}
    </form>
    <div role="status">{formProblem && <Note tone="error">{formProblem}</Note>}</div>
  </Dialog>;
}
