/**
 * The public song wheel. It runs the same wheel as the dashboard with state of its own, on the bundled catalog only. It has
 * no queue, no session, and no access to anything a manager saved, and choosing a song here only keeps it on screen,
 * where its title can be copied. Nothing is sent anywhere.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { effectiveCatalog } from "../domain/catalog";
import { DEFAULT_POOL } from "../domain/wheel";
import { parseWheelHash, selectionPool } from "../domain/wheel-link";
import { useAppliedTheme } from "../theme-style";
import { Icon, LyreMark } from "../ui/icons";
import { useFullscreen } from "./use-fullscreen";
import { useWheel } from "./use-wheel";
import { WheelAppearance } from "./wheel-appearance";
import { readWheelTheme, rememberWheelTheme, wheelThemeSettings } from "./wheel-theme";
import { WheelView } from "./wheel-view";

export function StandaloneWheel() {
  const catalog = useMemo(() => effectiveCatalog(), []);
  // A link opens with the songs it was made from. One that cannot be read opens the default songs and says so.
  const opened = useMemo(() => parseWheelHash(window.location.hash), []);
  const initialPool = useMemo(() => opened.kind === "selection" ? selectionPool(catalog, opened.songIds) : DEFAULT_POOL, [catalog, opened]);
  const wheel = useWheel({ catalog, initialPool });
  // Following another link in this tab changes only the fragment, so the page starts over to read it.
  useEffect(() => {
    const reread = () => window.location.reload();
    window.addEventListener("hashchange", reread);
    return () => window.removeEventListener("hashchange", reread);
  }, []);
  const page = useRef<HTMLDivElement>(null);
  const screen = useFullscreen(page);
  // The page's own appearance, from this device. The fullscreen presentation uses the same theme.
  const [themePrefs, setThemePrefs] = useState(readWheelTheme);
  const [themeNote, setThemeNote] = useState("");
  useAppliedTheme(useMemo(() => wheelThemeSettings(themePrefs), [themePrefs]), undefined, screen.full ? "fullscreen" : "normal");
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const [copyNote, setCopyNote] = useState("");
  const song = chosen ? catalog.song(chosen) : undefined;

  async function copyTitle() {
    if (!song) return;
    try {
      await navigator.clipboard.writeText(song.title);
      setCopyNote("Title copied.");
    } catch {
      setCopyNote("The title could not be copied. Select it and copy it by hand.");
    }
  }

  return <div className="wheel-page" ref={page} data-expanded={screen.full ? "true" : undefined}>
    <header className="wheel-page__bar">
      <span className="brand" role="img" aria-label="Rhapsode"><LyreMark /><span className="brand__name">Rhapsode</span></span>
      <h1 className="wheel-page__title">Song wheel</h1>
      <div className="wheel-page__tools">
        <WheelAppearance prefs={themePrefs} note={themeNote} choose={(next) => {
          setThemePrefs(next);
          setThemeNote(rememberWheelTheme(next) ? "" : "This browser could not remember the choice. It holds until this page is closed.");
        }} />
        <button type="button" className="button" aria-pressed={screen.full} onClick={() => void screen.toggle()}>
          <Icon name={screen.full ? "minimize" : "maximize"} />{screen.full ? "Exit fullscreen" : "Fullscreen"}
        </button>
      </div>
    </header>
    {screen.full && <button type="button" className="button button--compact wheel-page__exit" onClick={() => void screen.toggle()}>
      <Icon name="minimize" />Exit fullscreen
    </button>}
    <main className="wheel-page__body">
      {opened.kind === "selection" && <p className="muted wheel-page__link-note" role="status">
        Opened from a link with {opened.songIds.size} {opened.songIds.size === 1 ? "song" : "songs"} on the wheel. Reset wheel goes back to the default songs.
      </p>}
      {opened.kind === "invalid" && <p className="wheel-page__link-note" role="alert">
        The selection in this link could not be read, so the wheel has the default songs.
      </p>}
      <WheelView wheel={wheel} catalog={catalog}
        action={{
          verb: "Select", currentSongId: chosen,
          run: (songId) => { setChosen(songId); setCopyNote(""); },
        }}
        onReset={() => { wheel.reset(); setChosen(undefined); setCopyNote(""); }} />
      {song && <section className="wheel-chosen" aria-label="Chosen song">
        <span className="muted">Chosen</span>
        <span className="wheel-chosen__title">{song.title}</span>
        <button type="button" className="button button--compact" onClick={() => void copyTitle()}><Icon name="copy" />Copy title</button>
        {copyNote && <span className="muted" role="status">{copyNote}</span>}
      </section>}
    </main>
  </div>;
}
