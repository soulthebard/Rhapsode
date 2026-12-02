import { useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { defaultTheme } from "./domain/model";
import type { ThemeSettings } from "./domain/model";
import { deriveTokens, paletteColors } from "./domain/theme";
import { themeCss } from "./domain/theme-css";
import type { Appearance, Tokens } from "./domain/theme";
import { resolveTheme, transitionLegible } from "./domain/theme-settings";
import type { EffectiveTheme } from "./domain/theme-settings";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function systemPrefersDark(): boolean {
  return typeof window.matchMedia !== "function" || window.matchMedia(DARK_QUERY).matches;
}

let installed = false;

/** Adds the stylesheet that fades the colors. It is built from the token names, so it follows the theme. */
function installThemeStyles(): void {
  if (installed) return;
  installed = true;
  const style = document.createElement("style");
  style.id = "rhapsode-theme";
  style.textContent = themeCss(Object.keys(deriveTokens(paletteColors("laurel", "dark"))));
  document.head.append(style);
}

/** Publishes the resolved tokens as `--color-*` custom properties for the stylesheets. */
export function applyTheme(tokens: Tokens, appearance: Appearance, fade: boolean): void {
  installThemeStyles();
  const root = document.documentElement;
  // A change that is not faded turns the root's transition off for the frame in which the colors change.
  if (!fade) root.setAttribute("data-theme-instant", "");
  root.dataset.appearance = appearance;
  for (const [role, value] of Object.entries(tokens)) root.style.setProperty(`--color-${role}`, value);
  if (!fade) {
    void root.offsetWidth;
    root.removeAttribute("data-theme-instant");
  }
}

/** The theme before the saved setting has loaded, and the one the public wheel always uses: Laurel, following the system. */
export function applyDefaultTheme(followSystem = false): void {
  const apply = () => {
    const effective = resolveTheme(defaultTheme(), { systemDark: systemPrefersDark() });
    applyTheme(deriveTokens(effective.colors, effective.appearance), effective.appearance, false);
  };
  apply();
  // The manager app follows the system through its saved theme. A page with no saved theme asks here.
  if (followSystem) subscribeSystem(apply);
}

function subscribeSystem(notify: () => void): () => void {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

/**
 * Keeps the page's colors equal to the saved theme, the system appearance and the committed song's section.
 * Only a committed palette change fades, and only when no moment of the fade would be unreadable. A change of
 * appearance, which includes the system one, is immediate. Reduced motion is handled in theme-css.ts.
 */
export function useAppliedTheme(theme: ThemeSettings | undefined, sectionId: string | undefined, presentation: "normal" | "fullscreen" = "normal"): EffectiveTheme {
  const systemDark = useSyncExternalStore(subscribeSystem, systemPrefersDark, () => true);
  const effective = useMemo(
    () => resolveTheme(theme ?? defaultTheme(), { systemDark, presentation, ...(sectionId ? { sectionId } : {}) }),
    // The setting is compared by value, so a save that did not change it does not recompute.
    [JSON.stringify(theme), systemDark, sectionId, presentation],
  );
  const previous = useRef<EffectiveTheme | undefined>(undefined);
  useLayoutEffect(() => {
    const before = previous.current;
    const fade = before !== undefined && before.appearance === effective.appearance && transitionLegible(before.colors, effective.colors);
    previous.current = effective;
    applyTheme(deriveTokens(effective.colors, effective.appearance), effective.appearance, fade);
  }, [effective]);
  return effective;
}
