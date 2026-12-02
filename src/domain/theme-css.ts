/**
 * The stylesheet that lets a change of palette fade. The theme colors are registered as <color> custom properties,
 * so transitioning them on the root fades every element that uses them, and nothing else moves: no geometry, timer,
 * scroll or focus. It is built from the token names, so it can never list a token the theme does not derive.
 * theme-style.ts turns the root's transition off for a change of appearance and for a pair of palettes that cannot
 * stay legible midway, and the reduced-motion rule turns it off for everyone who asks.
 */
export const THEME_FADE_MS = 300;

export function themeCss(roles: readonly string[]): string {
  const registrations = roles.map((role) =>
    `@property --color-${role} { syntax: "<color>"; inherits: true; initial-value: #202220; }`).join("\n");
  const transitions = roles.map((role) => `--color-${role} ${THEME_FADE_MS}ms`).join(", ");
  return `${registrations}
:root { transition: ${transitions}; }
:root[data-theme-instant] { transition: none; }
:root[data-appearance="light"] { color-scheme: light; }
:root[data-appearance="dark"] { color-scheme: dark; }
@media (prefers-reduced-motion: reduce) { :root { transition: none; } }
`;
}
