/**
 * The darts of a Pick 3, drawn over the stationary wheel: procedural SVG in the wheel's own coordinates, so they follow its
 * size, its fullscreen and its resizes without any transform of their own. A flying dart is placed by the pure `dartPose`
 * from the time since the draw, written straight to the element each frame, like the disc's rotation, so React renders
 * nothing 60 times a second. Reduced motion and No animation draw no dart at all, only the numbered markers.
 *
 * Nothing here chooses or moves a result. The impact points come from `planLandings`, in the middle of each winner's
 * segment, and the materials are fixed neutral colors, the same in every theme and palette.
 */
import { useEffect, useId, useRef } from "react";
import { dartPose, dartScale, markerScale, SETTLE_MS } from "../domain/wheel-darts";
import type { DartPose } from "../domain/wheel-darts";
import type { DartScene } from "./use-wheel";

const HALF_VIEW = 250;
const fixed = (value: number) => value.toFixed(2);

/** A conventional dart: a metal point, a knurled barrel, a thin shaft and a dark flight, drawn pointing along +x with its tip at the origin. */
function DartShape({ shaft, shadow }: { shaft: string; shadow: string }) {
  return <g filter={`url(#${shadow})`}>
    <path d="M0 0 L-12 -2 L-12 2 Z" fill="#F4EEE2" stroke="#242725" strokeWidth={0.9} />
    <rect x={-38} y={-5} width={26} height={10} rx={3} fill={`url(#${shaft})`} stroke="#292B28" strokeWidth={1.1} />
    {[-33, -29, -25, -21, -17].map((x) => <path key={x} d={`M${x} -3.7 V3.7`} stroke="#51493E" strokeWidth={0.9} />)}
    <path d="M-38 0 H-53" stroke="#DEDFD8" strokeWidth={3.1} />
    <path d="M-38 0 H-53" stroke="#444B49" strokeWidth={0.8} />
    <path d="M-50 0 L-66 -10 L-63 0 L-66 10 Z" fill="#344A50" stroke="#F0E5CC" strokeWidth={1.15} />
    <path d="M-51 0 L-63 -4 L-63 4 Z" fill="#A9B2B0" />
  </g>;
}

export function DartLayer({ scene, pixels }: { scene: DartScene; pixels: number }) {
  const id = useId();
  const clip = `${id}-clip`;
  const shaft = `${id}-shaft`;
  const shadow = `${id}-shadow`;
  const darts = useRef<(SVGGElement | null)[]>([]);
  const trails = useRef<(SVGPathElement | null)[]>([]);
  const rings = useRef<(SVGCircleElement | null)[]>([]);
  const dart = dartScale(pixels);
  const marker = markerScale(pixels);
  const flying = scene.motion === "full";
  const { key, playing, landings, profile, startedAt } = scene;

  useEffect(() => {
    if (!flying) return;
    const paint = (elapsed: number) => landings.forEach((landing, place) => {
      const pose: DartPose = dartPose(landing, elapsed - (profile.startsMs[place] as number), profile.flightMs);
      darts.current[place]?.setAttribute("opacity", pose.visible ? "1" : "0");
      darts.current[place]?.setAttribute("transform", `translate(${fixed(pose.x)} ${fixed(pose.y)}) rotate(${fixed(pose.degrees)}) scale(${dart})`);
      trails.current[place]?.setAttribute("d", pose.trail ? `M${fixed(pose.trail.x1)} ${fixed(pose.trail.y1)} L${fixed(pose.trail.x2)} ${fixed(pose.trail.y2)}` : "");
      const ring = rings.current[place];
      ring?.setAttribute("r", fixed(pose.ring?.radius ?? 5));
      ring?.setAttribute("opacity", fixed(pose.ring?.opacity ?? 0));
    });
    if (!playing) {
      // The sequence is over, or this layer was mounted after it: every dart is where it landed, and the wobble is done.
      paint(profile.totalMs + SETTLE_MS + 1000);
      return;
    }
    let frame = 0;
    const tick = () => {
      paint(performance.now() - startedAt);
      frame = window.requestAnimationFrame(tick);
    };
    tick();
    return () => window.cancelAnimationFrame(frame);
  }, [flying, playing, key, landings, profile, startedAt, dart]);

  return <g className="wheel__darts" aria-hidden="true">
    <defs>
      <clipPath id={clip}><rect x={-HALF_VIEW} y={-HALF_VIEW} width={2 * HALF_VIEW} height={2 * HALF_VIEW} /></clipPath>
      <linearGradient id={shaft} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#F1E6C9" /><stop offset="0.5" stopColor="#9B907C" /><stop offset="1" stopColor="#534D43" />
      </linearGradient>
      <filter id={shadow} x="-40%" y="-80%" width="200%" height="260%"><feDropShadow dx="1" dy="2" stdDeviation="1.3" floodOpacity="0.4" /></filter>
    </defs>
    {flying && <g clipPath={`url(#${clip})`}>
      {landings.map(({ place, x, y }) => <g key={place}>
        <path ref={(element) => { trails.current[place] = element; }} fill="none" stroke="#C8BDA4" strokeOpacity={0.27} strokeWidth={2} strokeLinecap="round" />
        <circle ref={(element) => { rings.current[place] = element; }} cx={fixed(x)} cy={fixed(y)} r={5} fill="none" stroke="#FFF5DC" strokeWidth={2} opacity={0} />
      </g>)}
      {landings.map(({ place }) => <g key={`dart-${place}`} ref={(element) => { darts.current[place] = element; }} data-dart={place + 1} opacity={0}>
        <DartShape shaft={shaft} shadow={shadow} />
      </g>)}
    </g>}
    {landings.slice(0, scene.landed).map(({ place, x, y }) =>
      <g key={`marker-${place}`} className="wheel__marker" data-marker={place + 1} transform={`translate(${fixed(x)} ${fixed(y)}) scale(${marker})`}>
        <circle r={13} fill="#202522" stroke="#F7EFDD" strokeWidth={2.2} />
        <text x={0} y={4.3} textAnchor="middle" fill="#FFF5DF" fontSize={12} fontWeight={600}>{place + 1}</text>
      </g>)}
  </g>;
}
