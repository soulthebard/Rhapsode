import { useState } from "react";

/** A layout preference for this browser. It is not session data and is not part of a backup. */
export const PREVIEW_COLLAPSED_KEY = "rhapsode.preview-collapsed";

function read(): boolean {
  try {
    return localStorage.getItem(PREVIEW_COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

/** Compact is the default. `choose` returns false when the choice could not be remembered. */
export function usePreviewPreference() {
  const [collapsed, setCollapsed] = useState(read);
  function choose(next: boolean): boolean {
    setCollapsed(next);
    try {
      localStorage.setItem(PREVIEW_COLLAPSED_KEY, String(next));
      return true;
    } catch {
      return false;
    }
  }
  return [collapsed, choose] as const;
}
