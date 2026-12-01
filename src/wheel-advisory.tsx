import { useState } from "react";
import { Icon } from "./ui/icons";
import { Popover } from "./ui/popover";

/**
 * The song wheel link was never configured, so the announcement leaves it out.
 * That is information, not a warning: copying works. The full explanation and
 * the way to configure the link are one press away.
 */
export function WheelAdvisory({ configureLabel, configure }: { configureLabel: string; configure: () => void }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return <>
    <button type="button" className="button button--quiet button--compact advisory" aria-haspopup="dialog"
      aria-expanded={anchor !== null} onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}>
      <Icon name="info" />Wheel link omitted
    </button>
    {anchor && <Popover anchor={anchor} label="About the omitted wheel link" onDismiss={(restore) => {
      setAnchor(null);
      if (restore) anchor.focus();
    }}>
      <p>This template has a <code>{"{{wheel_link}}"}</code> field, and no external song wheel URL is saved,
        so the announcement leaves the link out. Copying works normally.</p>
      <div className="popover__actions">
        <button type="button" className="button" onClick={() => { setAnchor(null); anchor.focus(); }}>Close</button>
        <button type="button" className="button" onClick={() => { setAnchor(null); configure(); }}>{configureLabel}</button>
      </div>
    </Popover>}
  </>;
}
