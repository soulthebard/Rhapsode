/**
 * The dashboard's wheel opens in a large modal. Fullscreen enlarges this same wheel rather than making another: the
 * browser's fullscreen when it is available, and otherwise the dialog fills the window. Exiting returns to the modal.
 * Fullscreen is for room, not for hiding the manager's tools, so nothing is removed from view.
 */
import { useRef } from "react";
import type { Catalog } from "../domain/catalog";
import { Dialog } from "../ui/dialog";
import { Icon } from "../ui/icons";
import { useFullscreen } from "./use-fullscreen";
import type { Wheel } from "./use-wheel";
import { WheelView } from "./wheel-view";
import type { ChooseAction } from "./wheel-results";

export function WheelModal({ wheel, catalog, action, performedCount, onClose }: {
  wheel: Wheel;
  catalog: Catalog;
  action: ChooseAction;
  performedCount: number;
  onClose: () => void;
}) {
  const element = useRef<HTMLDialogElement | null>(null);
  const screen = useFullscreen(element);

  return <Dialog title="Song wheel" size="wheel" className="dialog--wheel" data-expanded={screen.full ? "true" : undefined}
    elementRef={(next) => { element.current = next; }}
    // Escape first leaves a window-filling view, and then closes the wheel.
    onDismiss={() => { if (screen.filled) screen.setFilled(false); else onClose(); }}
    headerActions={<button type="button" className="button button--quiet" aria-pressed={screen.full} onClick={() => void screen.toggle()}>
      <Icon name={screen.full ? "minimize" : "maximize"} />{screen.full ? "Exit fullscreen" : "Fullscreen"}
    </button>}
    footer={<>
      {screen.note && <span className="dialog__summary" role="status">{screen.note}</span>}
      <button type="button" className="button" onClick={onClose}>Close wheel</button>
    </>}>
    <WheelView wheel={wheel} catalog={catalog} action={action} performedCount={performedCount} spinFirst />
  </Dialog>;
}
