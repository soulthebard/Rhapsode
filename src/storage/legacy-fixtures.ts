/** Helpers for tests that write data as versions before 7 did: the theme held only a mode and, for Fixed, a palette. */
import { defaultTheme } from "../domain/model";
import type { Snapshot, ThemeSettings } from "../domain/model";

/** A settings record as versions before 7 saved its theme. */
export function legacySettings<T extends { readonly theme: ThemeSettings }>(settings: T) {
  const { theme } = settings;
  return { ...settings, theme: theme.mode === "fixed" ? { mode: "fixed", themeId: theme.themeId } : { mode: theme.mode } };
}

/** A session as versions before 10 wrote it, without the songs set aside by a count reset. The caller sets its version. */
export function legacySession<T extends { readonly earlierPerformedSongIds: readonly string[] }>(session: T) {
  const { earlierPerformedSongIds: _earlier, ...older } = session;
  return older;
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

/** The GiraWheel address the owner saved as the wheel link, exactly as supplied. Kept apart from the code that matches it. */
export const LEGACY_GIRAWHEEL_URL =
  "https://girawheel.com/#w=zeJw1kk1v2zAMhv8KwUsvvuyaWz6WpJvTBHUGYxh2UCLaFiqTBiWlM4b994Fed5NE8uFLvvqND1x9qpBw9QOvA8FRNBE49pAHgmfuHGes8EtJGRycHGOF-xIjNBORh_VAzmOF54kY1jomrLB1qkEUpFsYp8CWcZE4TwONxVKaoo_wIKzwlUYab6RwHWjECk8zHET8bbZgk0XtsS73N3gtnOBcTM1Xogm-S1HYayD2CbZR0oIreYiUElOyPpcyTZSJ1GRJiZ6fshVCHd4sfSdMsBcLXwdSgrUSnPNACq2bjWA7-cae9F002hwvArVwT2ocEyyc8tKgKV1HGrg3cLAzcYYNuWSam_sco7OCkgPPC7oYGDZWsxBq6om9U4vWIedI0ErsTDw9xQgbgn1gE17LgyAwXJw6H5bRD-Lh4EYy1S-SoRHVGTpRqOURuP_Qu3PWTBYbtoPT-eaDnQ-UDWiOte5joPALjoW9kocm67-V2UK2g4uRuLf7UaJfzIOdvNvvOPs5JVr4z7B1tvEjxQk2JUMrNvF_MxYn9i5GeGYTSdCGPMCJYN27wPizwowr_DyFO7QDUcQKJ1zh5FKmiH_-Ai515DI";
