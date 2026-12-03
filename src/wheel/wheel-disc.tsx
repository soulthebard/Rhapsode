/**
 * The wheel itself. The disc turns for a Spin and stays put for Pick 3, whose darts are drawn over it; the pointer and the hub with the lyre stay still. Every eligible song fills an equal
 * segment, colored by its section, with its title along the radius. The segments carry no weight but their size, so
 * nothing on the disc suggests one song is likelier than another.
 */
import { useEffect, useRef, useState } from "react";
import type { Catalog } from "../domain/catalog";
import type { Song } from "../domain/model";
import { segmentSize } from "../domain/wheel";
import { WHEEL_HUB, WHEEL_RADIUS } from "../domain/wheel-darts";
import { segmentPaint } from "../domain/wheel-palette";
import { LYRE_PATH } from "../ui/icons";
import { DartLayer } from "./dart-layer";
import { useSectionColor } from "./section-colors";
import type { DartScene } from "./use-wheel";

const RADIUS = WHEEL_RADIUS;
const HUB = WHEEL_HUB;
const LABEL_INSET = 12;
const MIN_LABEL_PIXELS = 8.5;
const MAX_LABEL_UNITS = 17;
const DIVIDER = "#14161A";

const point = (degrees: number, radius: number): [number, number] => {
  const radians = (degrees * Math.PI) / 180;
  return [radius * Math.sin(radians), -radius * Math.cos(radians)];
};
const fixed = (value: number) => value.toFixed(2);

function wedge(from: number, to: number): string {
  const [x0, y0] = point(from, RADIUS);
  const [x1, y1] = point(to, RADIUS);
  return `M0 0 L${fixed(x0)} ${fixed(y0)} A${RADIUS} ${RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${fixed(x1)} ${fixed(y1)} Z`;
}

/** The label's size in disc units, and how many characters fit along the radius at that size. */
export function labelFit(count: number): { size: number; characters: number } {
  const room = RADIUS - LABEL_INSET - (HUB + 12);
  const arc = RADIUS * 0.55 * ((segmentSize(count) * Math.PI) / 180);
  const size = Math.min(MAX_LABEL_UNITS, arc * 0.5);
  return { size, characters: Math.max(1, Math.floor(room / (size * 0.56))) };
}

const clip = (title: string, characters: number) =>
  title.length <= characters ? title : `${title.slice(0, Math.max(1, characters - 1)).trimEnd()}…`;

export function WheelDisc({ catalog, songs, attachDisc, landedIds, darts, canSpin, onSpin, label }: {
  catalog: Catalog;
  songs: readonly Song[];
  attachDisc: (element: SVGGElement | null) => void;
  /** The songs a draw has landed on: the Spin's winner, or the Pick 3 darts so far. They are outlined. */
  landedIds: readonly string[];
  /** The darts of the latest Pick 3, drawn over the disc. */
  darts: DartScene | null;
  canSpin: boolean;
  onSpin: () => void;
  label: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [pixels, setPixels] = useState(0);

  // Label sizes depend on how large the wheel is drawn. A resize only re-measures; it never changes what is drawn.
  useEffect(() => {
    const element = stage.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setPixels(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const colorOf = useSectionColor();
  const count = songs.length;
  const size = segmentSize(Math.max(1, count));
  const fit = labelFit(Math.max(1, count));
  const showLabels = count > 0 && (pixels === 0 || (fit.size * pixels) / 500 >= MIN_LABEL_PIXELS);

  // Songs of one section alternate in depth, so neighbors stay apart without another hue.
  const depth = new Map<string, number>();
  const segments = songs.map((song, index) => {
    const section = catalog.saga(song.sagaId);
    const place = depth.get(song.sagaId) ?? 0;
    depth.set(song.sagaId, place + 1);
    const paint = segmentPaint(colorOf(song.sagaId, section?.official ?? true), place % 2 === 1);
    const from = index * size;
    const middle = from + size / 2;
    const rightHalf = middle < 180;
    return { song, index, from, to: from + size, middle, rightHalf, paint, startsSection: index > 0 && songs[index - 1]?.sagaId !== song.sagaId };
  });
  const landed = segments.filter(({ song }) => landedIds.includes(song.id));

  return <div className="wheel__stage" ref={stage}>
    <svg className="wheel__svg" viewBox="-250 -250 500 500" role="img" aria-label={label} focusable="false">
      <circle r={RADIUS + 12} className="wheel__rim" />
      <g ref={attachDisc} className="wheel__disc">
        {count === 0 && <circle r={RADIUS} className="wheel__empty" />}
        {count === 1 && segments[0] && <circle r={RADIUS} fill={segments[0].paint.fill} />}
        {count > 1 && segments.map(({ song, from, to, paint }) =>
          <path key={song.id} d={wedge(from, to)} fill={paint.fill} stroke={DIVIDER} strokeWidth={1} />)}
        {count > 1 && segments.filter(({ startsSection }) => startsSection).map(({ song, from }) => {
          const [x, y] = point(from, RADIUS);
          return <line key={`edge-${song.id}`} x1={0} y1={0} x2={fixed(x)} y2={fixed(y)} stroke={DIVIDER} strokeWidth={3.5} />;
        })}
        {showLabels && segments.map(({ song, middle, rightHalf, paint }) => {
          // Rim-aligned, and never upside down: the right half reads outward, the left half inward.
          const transform = rightHalf ? `rotate(${fixed(middle - 90)})` : `rotate(${fixed(middle + 90)})`;
          const x = rightHalf ? RADIUS - LABEL_INSET : -(RADIUS - LABEL_INSET);
          return <text key={`label-${song.id}`} className="wheel__label" transform={transform} x={x} y={0} fill={paint.text}
            fontSize={fixed(fit.size)} textAnchor={rightHalf ? "end" : "start"} dominantBaseline="central">
            {clip(song.title, fit.characters)}
          </text>;
        })}
        {count > 1 && landed.map(({ song, from, to }) => <g key={`landed-${song.id}`}>
          <path d={wedge(from, to)} fill="none" stroke={DIVIDER} strokeWidth={9} strokeLinejoin="round" />
          <path d={wedge(from, to)} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
        </g>)}
      </g>
      <circle r={HUB + 6} className="wheel__hub-ring" />
      <circle r={HUB} className="wheel__hub-face" />
      <path className="wheel__lyre" d={LYRE_PATH} transform="translate(-36 -35.4) scale(0.6)" />
      <path className="wheel__pointer" d="M-17 -250 L17 -250 L0 -204 Z" />
      {darts && <DartLayer scene={darts} pixels={pixels} />}
    </svg>
    <button type="button" className="wheel__hub" tabIndex={-1} aria-label="Spin the wheel" disabled={!canSpin} onClick={onSpin} />
  </div>;
}
