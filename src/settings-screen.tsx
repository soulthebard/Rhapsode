import type { GroupRotation, HoldReturn, Settings, ThemeSettings } from "./domain/model";
import { CORE_PALETTE_IDS, PALETTES } from "./domain/theme";
import type { CorePaletteId } from "./domain/theme";
import { isKnownPalette, withMode } from "./domain/theme-settings";
import { PaletteLibraryPanel, PaletteOptions } from "./palette-library-panel";
import {
  PROJECT_DISCORD_PROFILE_URL, PROJECT_DISCORD_USERNAME, PROJECT_ISSUES_URL, PROJECT_REPOSITORY_URL,
} from "./project-links";
import type { SectionInfo } from "./palette-library-panel";
import { Icon } from "./ui/icons";
import type { IconName } from "./ui/icons";
import { PickSettings } from "./wheel/pick-choice";
import { WheelSoundSettings } from "./wheel/tick-choice";

const HOLD_RETURN: readonly { value: HoldReturn; label: string; note: string }[] = [
  { value: "end", label: "End of queue", note: "The default" },
  { value: "previous", label: "Previous position", note: "Where they were when held" },
  { value: "next", label: "Next in Line", note: "Ahead of everyone waiting" },
];

const GROUP_ROTATION: readonly { value: GroupRotation; label: string; note: string }[] = [
  { value: "all", label: "Rotate all participating singers", note: "Everyone in the cast goes to the end. The default" },
  { value: "current", label: "Rotate only the current singer", note: "The other cast singers keep their places" },
];

const APPEARANCES: readonly { value: ThemeSettings["appearance"]; label: string; note: string; icon: IconName }[] = [
  { value: "system", label: "System", note: "Follows this device. The default for new installations", icon: "monitor" },
  { value: "light", label: "Light", note: "", icon: "sun" },
  { value: "dark", label: "Dark", note: "", icon: "moon" },
];
const FOUNDATION_NOTE: Record<CorePaletteId, string> = {
  laurel: "The Rhapsode signature palette. The default",
  graphite: "A cool neutral, and what Neutral mode always uses",
  "discord-inspired": "A Discord-inspired interpretation, not Discord's own branding",
};
const MODES: readonly { value: ThemeSettings["mode"]; label: string; note: string }[] = [
  { value: "adaptive", label: "Adaptive", note: "Follows the section of the song being performed" },
  { value: "fixed", label: "Fixed", note: "One palette, whatever the song" },
  { value: "neutral", label: "Neutral", note: "Always Graphite" },
];
const INTENSITIES: readonly { value: ThemeSettings["intensity"]; label: string; note: string }[] = [
  { value: "subtle", label: "Subtle", note: "The foundation's surfaces with the song's accent" },
  { value: "tinted", label: "Tinted", note: "Surfaces half way to the song's palette. The default" },
  { value: "immersive", label: "Immersive", note: "The whole palette" },
];

export function SettingsScreen({ settings, sections, saveDuration, saveTheme, saveHoldReturn, saveGroupRotation, exportBackup, restoreBackup }: {
  saveHoldReturn: (choice: HoldReturn) => void;
  saveGroupRotation: (choice: GroupRotation) => void;
  settings: Settings;
  /** Every section of the catalog. The manager may give each a palette. */
  sections: readonly SectionInfo[];
  saveDuration: (seconds: number) => void;
  saveTheme: (theme: ThemeSettings) => void;
  exportBackup: () => void;
  restoreBackup: (file: File) => void;
}) {
  const duration = settings.readinessDurationMs / 1000;
  const { theme } = settings;
  const change = (next: Partial<ThemeSettings>) => saveTheme({ ...theme, ...next } as ThemeSettings);
  const fixedId = theme.mode === "fixed" && isKnownPalette(theme, theme.themeId) ? theme.themeId : theme.base;
  return <div className="screen">
    <h1 tabIndex={-1} data-focus="screen-heading">Settings</h1>

    <section className="card" aria-labelledby="appearance-heading">
      <h2 id="appearance-heading">Appearance</h2>
      <fieldset className="choices">
        <legend>Light or dark</legend>
        {APPEARANCES.map(({ value, label, note, icon }) => <label key={value}>
          <input type="radio" name="appearance" checked={theme.appearance === value} onChange={() => change({ appearance: value })} />
          <span><Icon name={icon} />{label}<small>{note}</small></span>
        </label>)}
      </fieldset>
      <fieldset className="choices">
        <legend>Color theme</legend>
        {MODES.map(({ value, label, note }) => <label key={value}>
          <input type="radio" name="theme" checked={theme.mode === value}
            onChange={() => saveTheme(withMode(theme, value, fixedId))} />
          <span>{label}<small>{note}</small></span>
        </label>)}
      </fieldset>
      {theme.mode === "fixed" && <label className="field">Fixed palette
        <select value={fixedId} onChange={(event) => saveTheme(withMode(theme, "fixed", event.target.value))}>
          <PaletteOptions theme={theme} />
        </select>
      </label>}
      <fieldset className="choices">
        <legend>Intensity</legend>
        {INTENSITIES.map(({ value, label, note }) => <label key={value}>
          <input type="radio" name="intensity" checked={theme.intensity === value} onChange={() => change({ intensity: value })} />
          <span>{label}<small>{note}</small></span>
        </label>)}
      </fieldset>
      <label className="field">Fullscreen intensity
        <select value={theme.fullscreenIntensity} onChange={(event) => change({ fullscreenIntensity: event.target.value as ThemeSettings["fullscreenIntensity"] })}>
          <option value="inherit">Inherit: same as above</option>
          {INTENSITIES.map(({ value, label }) => <option key={value} value={value}>{label}{value === "immersive" ? " (default)" : ""}</option>)}
        </select>
      </label>
      <fieldset className="choices">
        <legend>Foundation</legend>
        {CORE_PALETTE_IDS.map((value) => <label key={value}>
          <input type="radio" name="foundation" checked={theme.base === value} onChange={() => change({ base: value })} />
          <span>{PALETTES[value].name}<small>{FOUNDATION_NOTE[value]}</small></span>
        </label>)}
      </fieldset>
      <p className="muted">The sun and moon in the header switch between Light and Dark and keep that choice. System returns here. Adaptive changes only when a song is chosen for the singer now playing, never while browsing songs, filtering or
        previewing a wheel result. The song wheel keeps its section colors in every theme. Neutral is always Graphite. The public wheel page
        has its own appearance choices and never reads these.</p>
    </section>

    <PaletteLibraryPanel theme={theme} sections={sections} saveTheme={saveTheme} />

    <section className="card" aria-labelledby="holding-heading">
      <h2 id="holding-heading">Holding</h2>
      <fieldset className="choices">
        <legend>Return from hold goes to</legend>
        {HOLD_RETURN.map(({ value, label, note }) => <label key={value}>
          <input type="radio" name="hold-return" checked={(settings.holdReturn ?? "end") === value}
            onChange={() => saveHoldReturn(value)} />
          <span>{label}<small>{note}</small></span>
        </label>)}
      </fieldset>
      <p className="muted">This chooses what Return selects first. You can still pick Front, Bottom, or any position each time.
        Positions are recorded for everyone placed on hold, whichever is chosen. A singer held from Now Playing returns as Next in Line,
        and a position beyond the end of the queue joins the end. This preference is kept in backups and is not part of shared sessions.</p>
    </section>

    <section className="card" aria-labelledby="preferences-heading">
      <h2 id="preferences-heading">Preferences</h2>
      <fieldset className="choices">
        <legend>Group performance rotation</legend>
        {GROUP_ROTATION.map(({ value, label, note }) => <label key={value}>
          <input type="radio" name="group-rotation" checked={(settings.groupRotation ?? "all") === value}
            onChange={() => saveGroupRotation(value)} />
          <span>{label}<small>{note}</small></span>
        </label>)}
      </fieldset>
      <p className="muted">This applies when Advance completes a group song. The saved cast is the record of who sang, so correct it
        before advancing if it differs. A cast singer on hold returns to the end by default. Solo songs move only the current singer.
        This preference is kept in backups and is not part of shared sessions.</p>
      <form key={duration} className="duration-form" noValidate onSubmit={(event) => {
        event.preventDefault();
        saveDuration(Number(new FormData(event.currentTarget).get("seconds")));
      }}>
        <label className="field">Readiness timer duration
          <span className="duration-form__value">
            <input name="seconds" type="number" min="1" max="3600" step="1" required defaultValue={duration}
              aria-describedby="duration-unit" />
            <span id="duration-unit">seconds</span>
          </span>
        </label>
        <button type="submit" className="button">Save duration</button>
      </form>
      <p className="muted">The default is 120 seconds. A change applies from the next Start or Reset.
        Mention format and the song wheel link are under Edit template.</p>
    </section>

    <WheelSoundSettings />
    <PickSettings />

    <section className="card" id="application-data" aria-labelledby="data-heading">
      <h2 id="data-heading" tabIndex={-1} data-focus="application-data">Data &amp; storage</h2>
      <p><strong>A full backup</strong> holds everything saved in this browser: the session, singer directory, templates, catalog,
        and settings. It can contain usernames, Discord IDs, and aliases. Restoring one replaces what is saved here, after you
        confirm. Use it to keep a safe copy or to move to another browser.</p>
      <p className="muted"><strong>A session export</strong> is different: it holds only the current session, and none of your
        directory, templates, or settings. To hand over just the queue, use <strong>Session</strong> in the header: Share session
        or Export session file.</p>
      <div className="button-row">
        <button type="button" className="button" onClick={exportBackup}>Export saved backup</button>
        <label className="button file-button">Restore JSON backup
          <input type="file" accept=".json,application/json" className="visually-hidden"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) restoreBackup(file);
            }} />
        </label>
      </div>
    </section>

    <section className="card" aria-labelledby="about-heading">
      <h2 id="about-heading">About &amp; support</h2>
      <p>Rhapsode stores your session and application data locally in this browser, for this address. It does not
        automatically upload your saved session data or post announcements to Discord. Sharing a session link or file
        transfers the included information to its recipient.</p>
      <p>Found a problem or have a suggestion? Use GitHub or Discord, whichever you prefer. Please do not send a backup,
        a session file or real usernames and IDs.{" "}
        <a href={PROJECT_REPOSITORY_URL} target="_blank" rel="noreferrer">GitHub repository</a>{" · "}
        <a href={PROJECT_ISSUES_URL} target="_blank" rel="noreferrer">Report an issue</a>{" · "}
        Discord: <a href={PROJECT_DISCORD_PROFILE_URL} target="_blank" rel="noreferrer">{PROJECT_DISCORD_USERNAME}</a></p>
      <p className="muted">Fonts: Marcellus and IBM Plex Sans, under the SIL Open Font License 1.1.{" "}
        <a href="licenses/Marcellus-OFL.txt" target="_blank" rel="noreferrer">Marcellus license</a>{" · "}
        <a href="licenses/IBM-Plex-Sans-OFL.txt" target="_blank" rel="noreferrer">IBM Plex Sans license</a>{" · "}
        <a href="licenses/THIRD-PARTY-NOTICES.txt" target="_blank" rel="noreferrer">Third-party notices</a></p>
    </section>
  </div>;
}
