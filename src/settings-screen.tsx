import type { HoldReturn, Settings } from "./domain/model";
import { PALETTES } from "./domain/theme";
import { WheelSoundSettings } from "./wheel/tick-choice";

const HOLD_RETURN: readonly { value: HoldReturn; label: string; note: string }[] = [
  { value: "end", label: "End of queue", note: "The default" },
  { value: "previous", label: "Previous position", note: "Where they were when held" },
  { value: "next", label: "Next in Line", note: "Ahead of everyone waiting" },
];

export function SettingsScreen({ settings, saveDuration, saveTheme, saveHoldReturn, exportBackup, restoreBackup }: {
  saveHoldReturn: (choice: HoldReturn) => void;
  settings: Settings;
  saveDuration: (seconds: number) => void;
  saveTheme: (theme: Settings["theme"]) => void;
  exportBackup: () => void;
  restoreBackup: (file: File) => void;
}) {
  const duration = settings.readinessDurationMs / 1000;
  const { mode } = settings.theme;
  return <div className="screen">
    <h1 tabIndex={-1} data-focus="screen-heading">Settings</h1>

    <section className="card" aria-labelledby="appearance-heading">
      <h2 id="appearance-heading">Appearance</h2>
      <fieldset className="choices">
        <legend>Color theme</legend>
        <label>
          <input type="radio" name="theme" checked={mode === "adaptive"} onChange={() => saveTheme({ mode: "adaptive" })} />
          <span>Laurel<small>The Rhapsode signature palette</small></span>
        </label>
        <label>
          <input type="radio" name="theme" checked={mode === "neutral"} onChange={() => saveTheme({ mode: "neutral" })} />
          <span>Neutral<small>{PALETTES.graphite.name}</small></span>
        </label>
        {settings.theme.mode === "fixed" && <label>
          <input type="radio" name="theme" checked readOnly />
          <span>Saved fixed theme<small>{settings.theme.themeId}</small></span>
        </label>}
      </fieldset>
    </section>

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

    <section className="card" id="application-data" aria-labelledby="data-heading">
      <h2 id="data-heading" tabIndex={-1} data-focus="application-data">Application data</h2>
      <p>A backup holds everything saved in this browser: the session, singer directory, templates, and settings.
        It can contain usernames, Discord IDs, and nicknames. To hand over only the current queue, use Share session instead.</p>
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
      <h2 id="about-heading">About</h2>
      <p>Rhapsode stores your session and application data locally in this browser, for this address. It does not
        automatically upload your saved session data or post announcements to Discord. Sharing a session link or file
        transfers the included information to its recipient.</p>
      <p className="muted">Fonts: Marcellus and IBM Plex Sans, under the SIL Open Font License 1.1.{" "}
        <a href="licenses/Marcellus-OFL.txt" target="_blank" rel="noreferrer">Marcellus license</a>{" · "}
        <a href="licenses/IBM-Plex-Sans-OFL.txt" target="_blank" rel="noreferrer">IBM Plex Sans license</a></p>
    </section>
  </div>;
}
