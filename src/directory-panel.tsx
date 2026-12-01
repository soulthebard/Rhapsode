import { useState } from "react";
import type { FormEvent } from "react";
import { singerLabel } from "./domain/directory";
import type { DirectoryCommand } from "./domain/directory";
import { searchDirectory } from "./domain/identity";
import type { Singer } from "./domain/model";

function EditSinger({ singer, apply }: { singer: Singer; apply: (command: DirectoryCommand) => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const read = (name: string) => String(values.get(name) ?? "");
    apply({
      type: "edit", id: singer.id, username: read("username"),
      discordUserId: read("discordId"), nickname: read("nickname"), aliases: read("aliases").split(/\r?\n/),
    });
  }

  return <form onSubmit={submit}>
    <label>Current username <input name="username" defaultValue={singer.username} required /></label>
    <label>Discord ID (optional) <input name="discordId" defaultValue={singer.discordUserId} inputMode="numeric" /></label>
    <label>Nickname (optional) <input name="nickname" defaultValue={singer.nickname} maxLength={32} /></label>
    <label>Aliases, one per line <textarea name="aliases" rows={2} defaultValue={singer.aliases?.join("\n")} /></label>
    <div><button type="submit">Save singer</button></div>
  </form>;
}

export function DirectoryPanel({ singers, apply }: {
  singers: readonly Singer[]; apply: (command: DirectoryCommand) => void;
}) {
  const [query, setQuery] = useState("");
  const shown = query.trim() ? searchDirectory(singers, query) : singers;
  return <section aria-labelledby="directory-heading">
    <h2 id="directory-heading">Singer directory</h2>
    <label>Search usernames, aliases, or IDs <input value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    {shown.length === 0 && <p>{singers.length ? "No matching singers." : "Add singers to the queue to start the directory."}</p>}
    <ul className="entries">
      {shown.map((singer) => <li key={singer.id}>
        <strong>{singerLabel(singer)}</strong>
        {(singer.aliases?.length ?? 0) > 0 && <p>Aliases: {singer.aliases?.join(", ")}</p>}
        <details>
          <summary>Edit {singer.username}</summary>
          <EditSinger key={JSON.stringify(singer)} singer={singer} apply={apply} />
        </details>
        {singers.length > 1 && <details>
          <summary>Merge {singer.username}</summary>
          <form onSubmit={(event) => {
            event.preventDefault();
            const targetId = String(new FormData(event.currentTarget).get("target") ?? "");
            if (targetId) apply({ type: "merge", sourceId: singer.id, targetId });
          }}>
            <label>Record to keep <select name="target" defaultValue="" required>
              <option value="" disabled>Choose a singer</option>
              {singers.filter(({ id }) => id !== singer.id).map((target) =>
                <option key={target.id} value={target.id}>{singerLabel(target)}</option>)}
            </select></label>
            <div><button type="submit">Review merge</button></div>
          </form>
        </details>}
        <div><button type="button" onClick={() => apply({ type: "delete", id: singer.id })}>Delete {singer.username}</button></div>
      </li>)}
    </ul>
  </section>;
}
