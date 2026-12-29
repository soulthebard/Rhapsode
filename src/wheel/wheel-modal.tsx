/**
 * The dashboard's wheel opens in a large modal. Fullscreen enlarges this same wheel rather than making another: the
 * browser's fullscreen when it is available, and otherwise the dialog fills the window. Exiting returns to the modal.
 * Fullscreen is for room, not for hiding the manager's tools, so nothing is removed from view.
 *
 * A browser will not make a `<dialog>` fullscreen, so the element that goes fullscreen is the screen inside it, which holds
 * the whole wheel. The dialog stays open around it, which keeps its focus handling and its place in the page.
 */
import { useContext, useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import type { Catalog } from "../domain/catalog";
import { containTab, Dialog } from "../ui/dialog";
import { Icon } from "../ui/icons";
import { PresentationContext } from "./section-colors";
import { useFullscreen } from "./use-fullscreen";
import type { Wheel } from "./use-wheel";
import { WheelView } from "./wheel-view";
import type { PerformedRule } from "./wheel-skip";
import type { ChooseAction } from "./wheel-results";

export function WheelModal({ wheel, catalog, action, performed, onClose }: {
  wheel: Wheel;
  catalog: Catalog;
  action: ChooseAction;
  performed: PerformedRule;
  onClose: () => void;
}) {
  const screenRef = useRef<HTMLDivElement | null>(null);
  const toggle = useRef<HTMLButtonElement | null>(null);
  const exit = useRef<HTMLButtonElement | null>(null);
  const screen = useFullscreen(screenRef);
  // The application uses the saved fullscreen intensity while the wheel is fullscreen, native or window-filling.
  const reportFullscreen = useContext(PresentationContext);
  useEffect(() => {
    reportFullscreen(screen.full);
    return () => reportFullscreen(false);
  }, [screen.full, reportFullscreen]);

  // Focus follows the screen. Going fullscreen hides the dialog's own controls, so it moves to the one that is showing,
  // and leaving it, by the button or by Escape, returns focus to the control that went in.
  const wasNative = useRef(false);
  useEffect(() => {
    if (screen.native) exit.current?.focus();
    else if (wasNative.current) toggle.current?.focus();
    wasNative.current = screen.native;
  }, [screen.native]);

  // Only the screen is on display in fullscreen, so Tab must not wander to the dialog's controls behind it.
  function keepTabInScreen(event: KeyboardEvent<HTMLDivElement>) {
    if (!screen.native || !screenRef.current) return;
    containTab(event, screenRef.current);
    if (event.key === "Tab") event.stopPropagation();
  }

  // A second Escape that arrives while fullscreen is still closing makes the browser close the dialog itself. Nothing is
  // left to leave then, and the wheel has to follow, or it would stay open in the app with no dialog showing.
  const dialogElement = useRef<HTMLDialogElement | null>(null);

  return <Dialog title="Song wheel" size="wheel" className="dialog--wheel" data-expanded={screen.filled ? "true" : undefined}
    elementRef={(element) => { dialogElement.current = element; }}
    // Escape first leaves fullscreen or a window-filling view, and then closes the wheel.
    onDismiss={() => { if (!dialogElement.current?.open || !screen.leave()) onClose(); }}
    headerActions={<button type="button" ref={toggle} className="button button--quiet" inert={screen.native} aria-hidden={screen.native || undefined} aria-pressed={screen.full} onClick={() => void screen.toggle()}>
      <Icon name={screen.full ? "minimize" : "maximize"} />{screen.full ? "Exit fullscreen" : "Fullscreen"}
    </button>}
    footer={<>
      {screen.note && <span className="dialog__summary" role="status">{screen.note}</span>}
      <button type="button" className="button" onClick={onClose}>Close wheel</button>
    </>}>
    <div className="wheel-screen" ref={screenRef} data-fullscreen={screen.native ? "true" : undefined} onKeyDown={keepTabInScreen}>
      {screen.native && <button type="button" ref={exit} className="button button--compact wheel-screen__exit" onClick={() => void screen.toggle()}>
        <Icon name="minimize" />Exit fullscreen
      </button>}
      <WheelView wheel={wheel} catalog={catalog} action={action} performed={performed} spinFirst />
    </div>
  </Dialog>;
}
