/**
 * Which color a section has on the wheel, in the filters and on result cards. A palette the manager assigned to a section
 * gives it that palette's own dark accent, whatever appearance or intensity is showing, and a section with none keeps its
 * built-in color or deterministic fallback. The standalone wheel provides nothing, so it never reads the manager's choices.
 */
import { createContext, useContext } from "react";
import { sectionColor } from "../domain/wheel-palette";

/** A section's assigned accent, or nothing. */
export type AssignedAccent = (sectionId: string) => string | undefined;

export const SectionColorContext = createContext<AssignedAccent>(() => undefined);

export function useSectionColor(): (sectionId: string, official: boolean) => string {
  const assigned = useContext(SectionColorContext);
  return (sectionId, official) => sectionColor(sectionId, official, assigned(sectionId));
}

/**
 * The wheel reports when it is fullscreen, native or the window-filling view, so the application can use the fullscreen
 * intensity while it shows. The dashboard provides this. The public wheel applies its own theme and does not.
 */
export const PresentationContext = createContext<(fullscreen: boolean) => void>(() => undefined);
