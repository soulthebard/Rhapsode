/**
 * How the Song panel offers the wheel. Two treatments were built and compared on the revised dashboard. Both only
 * open the wheel: a launcher never spins, draws, or shows a result, and neither changes the panel's height.
 *
 * - "thumbnail": a small wheel and its name in the panel header, which has free space on the desktop, and a larger
 *   thumbnail in whatever room the panel has left when no song browser is showing.
 * - "card": a dedicated card with a slowly turning wheel, at the foot of the panel.
 */
import { SAGA_COLORS } from "../domain/wheel-palette";
import { LYRE_PATH } from "../ui/icons";

/** Which treatment the dashboard uses. */
export type LauncherTreatment = "thumbnail" | "card";

const SEGMENTS = SAGA_COLORS.length;

const polar = (degrees: number, radius: number): string => {
  const radians = (degrees * Math.PI) / 180;
  return `${(50 + radius * Math.sin(radians)).toFixed(2)} ${(50 - radius * Math.cos(radians)).toFixed(2)}`;
};

/** A drawing of the wheel, with one segment for each EPIC section. It is an image, not a working wheel. */
export function MiniWheel({ turning = false }: { turning?: boolean }) {
  const size = 360 / SEGMENTS;
  return <svg className={`mini-wheel${turning ? " mini-wheel--turning" : ""}`} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <g className="mini-wheel__disc">
      {SAGA_COLORS.map((color, index) => <path key={color} fill={color} stroke="#14161A" strokeWidth={0.8}
        d={`M50 50 L${polar(index * size, 46)} A46 46 0 0 1 ${polar((index + 1) * size, 46)} Z`} />)}
    </g>
    <circle cx={50} cy={50} r={15} className="mini-wheel__hub" />
    <path className="mini-wheel__lyre" d={LYRE_PATH} transform="translate(38 38.2) scale(0.2)" />
    <path className="mini-wheel__pointer" d="M45 1.5 L55 1.5 L50 13 Z" />
  </svg>;
}

export function WheelLauncherButton({ treatment, open, spare }: {
  treatment: LauncherTreatment;
  open: (trigger: HTMLElement) => void;
  /** True when the panel has room to show the larger form. */
  spare: boolean;
}) {
  if (treatment === "card") {
    return <button type="button" className="wheel-launcher wheel-launcher--card" data-focus="wheel-launcher" aria-haspopup="dialog" onClick={(event) => open(event.currentTarget)}>
      <MiniWheel turning />
      <span className="wheel-launcher__text">
        <span className="wheel-launcher__title">Song wheel</span>
        <span className="wheel-launcher__hint">Let the wheel pick a song</span>
      </span>
    </button>;
  }
  return spare ?
    <button type="button" className="wheel-launcher wheel-launcher--tile" data-focus="wheel-launcher" aria-haspopup="dialog" onClick={(event) => open(event.currentTarget)}>
      <MiniWheel />
      <span className="wheel-launcher__title">Song wheel</span>
      <span className="wheel-launcher__hint">Let the wheel pick a song</span>
    </button> :
    null;
}

/** The thumbnail treatment's header button. */
export function WheelHeaderButton({ open }: { open: (trigger: HTMLElement) => void }) {
  return <button type="button" className="button button--quiet button--compact wheel-launcher wheel-launcher--header" data-focus="wheel-launcher-header"
    aria-haspopup="dialog" onClick={(event) => open(event.currentTarget)}>
    <MiniWheel /><span>Song wheel</span>
  </button>;
}
