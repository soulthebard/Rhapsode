/**
 * The link to the public wheel with this selection: the exact text is shown before it is copied, and it says what the
 * link holds and what it cannot. The link is the app's own address, so on a development address it is flagged as not
 * shareable. Nothing is sent anywhere.
 */
import { useId, useState } from "react";
import type { Catalog } from "../domain/catalog";
import type { WheelPool } from "../domain/wheel";
import { isLocalAddress, linkedSelection, wheelLink } from "../domain/wheel-link";
import { Icon } from "../ui/icons";

const appBase = () => new URL(import.meta.env.BASE_URL, window.location.origin).href;

export function WheelLinkRow({ catalog, pool }: { catalog: Catalog; pool: WheelPool }) {
  const [note, setNote] = useState("");
  const id = useId();
  const { songIds, customLeftOut } = linkedSelection(catalog, pool);
  const base = appBase();
  const link = songIds.size > 0 ? wheelLink(base, songIds) : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Link copied.");
    } catch {
      setNote("The link could not be copied. Select it and copy it by hand.");
    }
  }

  return <div className="wheel-link">
    <label className="wheel-link__label" htmlFor={id}>Link to this selection</label>
    {link === "" ? <p className="muted">Include at least one bundled song to make a link.</p> : <>
      <div className="wheel-link__row">
        <input id={id} type="text" readOnly value={link} spellCheck={false} onFocus={(event) => event.currentTarget.select()} />
        <button type="button" className="button button--compact" onClick={() => { void copy(); }}><Icon name="copy" />Copy link</button>
      </div>
      <p className="muted wheel-link__note">
        Opens the public wheel with these {songIds.size} bundled {songIds.size === 1 ? "song" : "songs"} on it. It does not carry the order, any results, or the performed-songs rule.
        {customLeftOut > 0 && ` ${customLeftOut} custom ${customLeftOut === 1 ? "song is" : "songs are"} on this wheel but cannot be in a public link.`}
        {isLocalAddress(base) && " This address only works on this computer, so the link will not open for anyone else."}
      </p>
      {note && <p className="muted" role="status">{note}</p>}
    </>}
  </div>;
}
