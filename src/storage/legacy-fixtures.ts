/** Helpers for tests that write data as versions before 7 did: the theme held only a mode and, for Fixed, a palette. */
import { defaultTheme } from "../domain/model";
import type { Snapshot, ThemeSettings } from "../domain/model";

/** A settings record as versions before 7 saved its theme. */
export function legacySettings<T extends { readonly theme: ThemeSettings }>(settings: T) {
  const { theme } = settings;
  return { ...settings, theme: theme.mode === "fixed" ? { mode: "fixed", themeId: theme.themeId } : { mode: theme.mode } };
}

/**
 * What migrating such a theme produces. Saved data keeps the dark appearance it was always shown in, and every
 * other choice takes its default.
 */
export function migratedTheme(mode: ThemeSettings["mode"] = "adaptive", themeId = ""): ThemeSettings {
  return mode === "fixed" ? { ...defaultTheme(), appearance: "dark", mode, themeId } : { ...defaultTheme(), appearance: "dark", mode };
}

/** The snapshot as migration leaves it: the same data, with the theme as migrated. */
export function withMigratedTheme(snapshot: Snapshot): Snapshot {
  const { theme } = snapshot.durable.settings;
  return { ...snapshot, durable: { ...snapshot.durable, settings: { ...snapshot.durable.settings,
    theme: migratedTheme(theme.mode, theme.mode === "fixed" ? theme.themeId : "") } } };
}
