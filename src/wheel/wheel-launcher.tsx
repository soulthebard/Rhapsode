/**
 * How the Song panel offers the wheel: one launcher, at the foot of the panel in every state. It only opens the wheel. It
 * never spins, draws or shows a result, holds no wheel state, and the panel's height does not depend on it.
 *
 * Its size is the layout's to decide, not a second component's. Beside a song browser it is a compact bar. When the panel is
 * showing a committed song it is "roomy", and in the pinned two-column layout it takes a bounded share of the room that
 * is left (see wheel.css); in every other layout, where the page scrolls, it is the same compact bar.
 */
import { SAGA_COLORS } from "../domain/wheel-palette";
import { LYRE_PATH } from "../ui/icons";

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

export function WheelLauncher({ open, size }: {
  open: (trigger: HTMLElement) => void;
  /** "compact" beside a song browser or an editor. "roomy" when nothing else is competing for the panel's space. */
  size: "compact" | "roomy";
}) {
  return <button type="button" className={`wheel-launcher wheel-launcher--${size}`} data-focus="wheel-launcher" aria-haspopup="dialog"
    onClick={(event) => open(event.currentTarget)}>
    <MiniWheel />
    <span className="wheel-launcher__title">Song wheel</span>
  </button>;
}
