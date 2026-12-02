/**
 * A small outlined icon set with rounded strokes, drawn for Rhapsode so no icon
 * library is needed. Icons are decorative: the control supplies the name.
 */
const PATHS = {
  "user-plus": "M15 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1 M8.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7 M19 8v6 M22 11h-6",
  users: "M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1 M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7 M22 20v-1a4 4 0 0 0-3-3.9 M16 4.2a3.5 3.5 0 0 1 0 6.6",
  grip: "M9 6h.01 M9 12h.01 M9 18h.01 M15 6h.01 M15 12h.01 M15 18h.01",
  ellipsis: "M5 12h.01 M12 12h.01 M19 12h.01",
  "skip-forward": "M5 5l10 7-10 7z M19 5v14",
  clipboard: "M9 4h6v3H9z M9 5.5H6a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-3",
  "pause-circle": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M10 9v6 M14 9v6",
  "user-x": "M15 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1 M8.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7 M17 8l5 5 M22 8l-5 5",
  undo: "M9 14L4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  play: "M7 4l13 8-13 8z",
  pause: "M8 5v14 M16 5v14",
  stop: "M6 6h12v12H6z",
  reset: "M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5",
  share: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M8.6 13.5l6.8 4 M15.4 6.5l-6.8 4",
  settings: "M4 7h10 M18 7h2 M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M4 17h2 M10 17h10 M8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  maximize: "M8 3H3v5 M16 3h5v5 M8 21H3v-5 M16 21h5v-5",
  minimize: "M3 8h5V3 M21 8h-5V3 M3 16h5v5 M21 16h-5v5",
  sound: "M4 9v6h4l5 4V5L8 9z M16.5 9.2a4 4 0 0 1 0 5.6 M19 6.7a7.5 7.5 0 0 1 0 10.6",
  "sound-off": "M4 9v6h4l5 4V5L8 9z M17 9.5l5 5 M22 9.5l-5 5",
  shuffle: "M3 7h3.5a5 5 0 0 1 4 2l4 6a5 5 0 0 0 4 2H21 M3 17h3.5a5 5 0 0 0 4-2 M14.5 9a5 5 0 0 1 4-2H21 M18.5 4l2.5 3-2.5 3 M18.5 14l2.5 3-2.5 3",
  wheel: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 3v18 M3 12h18 M5.6 5.6l12.8 12.8 M18.4 5.6L5.6 18.4",
  copy: "M9 9h11v11H9z M5 15H4V4h11v1",
  pencil: "M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z M14.5 6.5l3 3",
  "chevron-down": "M6 9l6 6 6-6",
  "chevron-right": "M9 6l6 6-6 6",
  warning: "M12 4L2.5 20h19z M12 10v4 M12 17h.01",
  danger: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 8v5 M12 16h.01",
  check: "M5 12.5l4.5 4.5L19 7.5",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18 M12 11v5 M12 8h.01",
  close: "M6 6l12 12 M18 6L6 18",
  menu: "M4 7h16 M4 12h16 M4 17h16",
  plus: "M12 5v14 M5 12h14",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M12 2.5v2 M12 19.5v2 M4.6 4.6l1.4 1.4 M18 18l1.4 1.4 M2.5 12h2 M19.5 12h2 M4.6 19.4L6 18 M18 6l1.4-1.4",
  moon: "M20.5 14A8.5 8.5 0 1 1 10 3.5 6.5 6.5 0 0 0 20.5 14z",
  monitor: "M3 5h18v11H3z M9 20h6 M12 16v4",
  music: "M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = "inline" }: { name: IconName; size?: "inline" | "prominent" }) {
  // Dot icons need a heavier stroke to read at the same weight as the outlines.
  const dots = name === "ellipsis" || name === "grip" ? " icon--dots" : "";
  return <svg className={`icon icon--${size}${dots}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d={PATHS[name]} />
  </svg>;
}

/**
 * The geometric lyre, in the approved full, balanced geometry (Refinement A). The path is the
 * canonical reference in docs/ui-ux.md, section 2.1, and the stroke is set in CSS. The view box
 * trims the empty margin of the 120-unit design square so the mark fills its box and the stroke
 * stays legible at header size. It crops the drawing and does not change it.
 */
export const LYRE_PATH = "M29 23 L23 48 Q23 77 60 95 Q97 77 97 48 L91 23 M26 40 H94 M46 41 V76 M60 41 V84 M74 41 V76";

export function LyreMark() {
  return <svg className="lyre" viewBox="16 16 88 88" aria-hidden="true" focusable="false">
    <path d={LYRE_PATH} />
  </svg>;
}
