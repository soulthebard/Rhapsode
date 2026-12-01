import type { Tokens } from "./domain/theme";

/** Publishes the resolved tokens as `--color-*` custom properties for the stylesheets. */
export function applyTheme(tokens: Tokens): void {
  for (const [role, value] of Object.entries(tokens)) {
    document.documentElement.style.setProperty(`--color-${role}`, value);
  }
}
