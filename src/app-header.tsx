import type { ReadinessView } from "./domain/readiness";
import { Icon, LyreMark } from "./ui/icons";
import type { IconName } from "./ui/icons";
import { Menu } from "./ui/menu";
import type { MenuItem } from "./ui/menu";

/** "import" is a temporary screen, reached from an entry point rather than the header. */
export type Screen = "dashboard" | "singers" | "catalog" | "template" | "settings" | "import";

const DESTINATIONS: readonly { screen: "singers" | "catalog" | "settings"; label: string; icon: IconName }[] = [
  { screen: "singers", label: "Singers", icon: "users" },
  { screen: "catalog", label: "Songs", icon: "music" },
  { screen: "settings", label: "Settings", icon: "settings" },
];

export function AppHeader({ screen, navigate, ready, shareOpen, share, sessionItems, readiness, showTimer, appearance, toggleAppearance }: {
  screen: Screen;
  navigate: (screen: Screen) => void;
  /** False until saved data has loaded. */
  ready: boolean;
  shareOpen: boolean;
  share: (anchor: HTMLButtonElement) => void;
  sessionItems: readonly MenuItem[];
  readiness: ReadinessView;
  showTimer: boolean;
  /** The appearance showing now, whether chosen or following the system. */
  appearance: "light" | "dark";
  /** Saves the opposite appearance as the manager's explicit choice. */
  toggleAppearance: () => void;
}) {
  const timing = showTimer && !["inactive", "unavailable"].includes(readiness.phase);
  return <header className="app-header">
    <button type="button" className="brand" aria-current={screen === "dashboard" ? "page" : undefined}
      aria-label="Rhapsode, dashboard" onClick={() => navigate("dashboard")}>
      <LyreMark /><span className="brand__name">Rhapsode</span>
    </button>
    {timing && <button type="button" className={`timer-chip timer-chip--${readiness.phase}`}
      aria-label={`Readiness ${readiness.label}, ${readiness.display} remaining. Return to Now Playing.`}
      onClick={() => navigate("dashboard")}>
      <span className="timer-chip__time">{readiness.display}</span><span>{readiness.label}</span>
    </button>}
    <div className="app-header__actions">
      <div className="split">
        <button type="button" className="button" data-focus="share-session" disabled={!ready}
          aria-haspopup="dialog" aria-expanded={shareOpen} onClick={(event) => share(event.currentTarget)}>
          <Icon name="share" />Share session
        </button>
        <Menu label="Session options" className="button button--icon" focusId="session-options" items={sessionItems}>
          <Icon name="chevron-down" />
        </Menu>
      </div>
      <nav aria-label="Sections" className="app-nav">
        {DESTINATIONS.map((destination) => <button key={destination.screen} type="button"
          className="button button--quiet app-nav__item" disabled={!ready} aria-label={destination.label}
          title={destination.label} aria-current={screen === destination.screen ? "page" : undefined}
          onClick={() => navigate(destination.screen)}>
          <Icon name={destination.icon} /><span className="app-nav__label">{destination.label}</span>
        </button>)}
      </nav>
      <span className="app-nav-grouped">
        <Menu label="Sections" disabled={!ready} items={DESTINATIONS.map((destination) =>
          ({ label: destination.label, icon: destination.icon, onSelect: () => navigate(destination.screen) }))}>
          <Icon name="menu" />
        </Menu>
      </span>
      <button type="button" className="button button--quiet button--icon" disabled={!ready} data-focus="appearance-toggle"
        aria-label={`Switch to ${appearance === "dark" ? "light" : "dark"} appearance`}
        title={`Switch to ${appearance === "dark" ? "light" : "dark"} appearance`} onClick={toggleAppearance}>
        <Icon name={appearance === "dark" ? "sun" : "moon"} size="prominent" />
      </button>
    </div>
  </header>;
}
