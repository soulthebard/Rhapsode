/**
 * The wheel's sounds: a mechanical tick as each slice boundary passes the pointer, and a short two-note cue when a
 * result lands. They are synthesized with the Web Audio API, so the app ships no sound files; the final recordings are
 * still to be reviewed. A sound that cannot play never affects the draw: failures are reported and ignored.
 *
 * A third sound belongs to Pick 3: a short wood or cork thock as each dart lands. It is built from the same layers and plays
 * through the same limiter as a tick, and there is no sound while a dart is in the air.
 *
 * Which tick sounds is a choice of three: Knock, the default, Ratchet, and Classic, the original single tone. The choice
 * is remembered in this browser beside the mute setting, so the public wheel, which has no session, has it too.
 */
import { MIN_TICK_GAP_MS } from "../domain/wheel-ticks";
import type { SpinTick } from "../domain/wheel-ticks";

/** Whether the manager has muted the wheel in this browser. Not session data, and not part of a backup. */
export const WHEEL_MUTED_KEY = "rhapsode.wheel-muted";

export function readMuted(): boolean {
  try {
    return localStorage.getItem(WHEEL_MUTED_KEY) === "true";
  } catch {
    return false;
  }
}

/** Returns false when the choice could not be remembered. */
export function rememberMuted(muted: boolean): boolean {
  try {
    localStorage.setItem(WHEEL_MUTED_KEY, String(muted));
    return true;
  } catch {
    return false;
  }
}

/** The tick sounds a person can choose. The fourth voice, Detent, was auditioned and is not offered. */
export type WheelTick = "knock" | "ratchet" | "classic";

export const WHEEL_TICKS: readonly { readonly id: WheelTick; readonly label: string; readonly note: string }[] = [
  { id: "knock", label: "Knock", note: "A wooden flapper against a peg. The default." },
  { id: "ratchet", label: "Ratchet", note: "A pawl clicking over a gear tooth." },
  { id: "classic", label: "Classic", note: "The original single short tone." },
];

export const DEFAULT_TICK: WheelTick = "knock";

/** Which synthesized voice each choice plays. Classic is the original baseline, unchanged. */
const TICK_VOICE_OF: Readonly<Record<WheelTick, "baseline" | "ratchet" | "knock">> = { knock: "knock", ratchet: "ratchet", classic: "baseline" };

/** The tick choice, kept in this browser. Not session data, and not part of a backup. */
export const WHEEL_TICK_KEY = "rhapsode.wheel-tick";

/** A stored value that is missing, unreadable or not one of the choices means Knock. */
export function parseTick(value: unknown): WheelTick {
  return WHEEL_TICKS.some(({ id }) => id === value) ? (value as WheelTick) : DEFAULT_TICK;
}

export function readTick(): WheelTick {
  try {
    return parseTick(localStorage.getItem(WHEEL_TICK_KEY));
  } catch {
    return DEFAULT_TICK;
  }
}

/** Returns false when the choice could not be remembered. */
export function rememberTick(tick: WheelTick): boolean {
  try {
    localStorage.setItem(WHEEL_TICK_KEY, tick);
    return true;
  } catch {
    return false;
  }
}

export interface WheelSound {
  /** Starts the audio engine. It needs a user gesture, so it runs from the Spin button. Returns false if it cannot. */
  readonly unlock: () => boolean;
  /**
   * Sounds one spin's ticks, each at the moment the geometry puts a boundary under the pointer, counted from now. Returns
   * the function that ends them: after it runs, nothing more sounds and any tick already queued is cut off.
   */
  readonly playSpin: (ticks: readonly SpinTick[], muted: () => boolean, tick?: WheelTick) => () => void;
  /** Plays a short run of ticks that slows, so a choice can be heard before it is made. It starts the engine, so it runs from a click. */
  readonly audition: (tick: WheelTick) => void;
  /** Ends an audition that is still sounding. */
  readonly stopAudition: () => void;
  readonly cue: () => void;
  /** Ends a cue that is still sounding, or still waiting for the engine to wake. It never touches ticks or impacts. */
  readonly stopCue: () => void;
  /**
   * Sounds one dart landing. `variant` varies the pitch and texture, the same way every time for the same number. Nothing
   * sounds while the engine is not running.
   */
  readonly impact: (variant: number) => void;
  /** Ends any impact still sounding. Nothing more is queued. */
  readonly stopImpacts: () => void;
  readonly dispose: () => void;
}

/** A sounded tone, with its start counted from the moment the sound is played. It may glide to `endFrequency`. */
export interface WheelNote {
  readonly type: OscillatorType;
  readonly frequency: number;
  readonly endFrequency?: number;
  readonly offset: number;
  readonly length: number;
  readonly peak: number;
}

/** A burst of filtered noise, which gives a tick its texture: the scrape and snap that a pure tone lacks. */
export interface NoiseNote {
  readonly noise: BiquadFilterType;
  readonly frequency: number;
  readonly q: number;
  readonly offset: number;
  readonly length: number;
  readonly peak: number;
}

export type WheelLayer = WheelNote | NoiseNote;

/** One way a boundary can sound. Each tick is these layers together. */
export interface TickVoice {
  readonly label: string;
  readonly layers: readonly WheelLayer[];
  /** How far, as a share, each tick's pitch may differ from the last, so a run of ticks is not a machine gun. */
  readonly jitter: number;
}

export type TickVoiceId = "baseline" | "ratchet" | "knock" | "detent";

/**
 * The baseline is a single short triangle tone, offered as Classic. The alternatives are lower and add noise for
 * texture. They are level-matched to sit near the baseline's loudness, so the comparison is of character and not of
 * volume. Knock is the default, Ratchet is the other alternative, and Detent is kept for the audition renders only.
 */
export const TICK_VOICES: Readonly<Record<TickVoiceId, TickVoice>> = {
  baseline: {
    label: "Baseline tick",
    jitter: 0,
    layers: [{ type: "triangle", frequency: 1150, offset: 0, length: 0.028, peak: 0.05 }],
  },
  ratchet: {
    label: "Ratchet: a pawl clicking over a gear tooth",
    jitter: 0.05,
    layers: [
      { noise: "bandpass", frequency: 1050, q: 0.9, offset: 0, length: 0.012, peak: 0.2 },
      { noise: "lowpass", frequency: 700, q: 0.7, offset: 0, length: 0.024, peak: 0.15 },
      { type: "sine", frequency: 200, endFrequency: 120, offset: 0.001, length: 0.045, peak: 0.07 },
    ],
  },
  knock: {
    label: "Knock: a wooden flapper against a peg",
    jitter: 0.06,
    layers: [
      { type: "triangle", frequency: 430, endFrequency: 250, offset: 0, length: 0.055, peak: 0.056 },
      { noise: "bandpass", frequency: 900, q: 3, offset: 0, length: 0.022, peak: 0.09 },
      { type: "sine", frequency: 95, offset: 0, length: 0.045, peak: 0.038 },
    ],
  },
  detent: {
    label: "Detent: a double click of a spring latch",
    jitter: 0.04,
    layers: [
      { noise: "bandpass", frequency: 2100, q: 1.4, offset: 0, length: 0.006, peak: 0.16 },
      { noise: "bandpass", frequency: 1100, q: 2, offset: 0.011, length: 0.009, peak: 0.135 },
      { type: "sine", frequency: 125, endFrequency: 78, offset: 0.002, length: 0.055, peak: 0.095 },
    ],
  },
};

/**
 * A short run that slows like the end of a spin, for hearing a choice. It starts a little late, because the audio engine
 * may still be waking when the click that started it arrives. It is in the same form as a real spin's ticks, so it goes
 * through the same player, limiter and voice cap.
 */
export const AUDITION_TICKS: readonly SpinTick[] = (() => {
  const gaps = [0, 45, 50, 58, 68, 82, 98, 118, 142, 172, 210, 260, 330];
  let at = 150;
  return gaps.map((gap, index) => {
    at += gap;
    return { atMs: at, boundary: index, strength: Math.min(1, Math.max(0.5, (gap || 40) / 80)) };
  });
})();
/** How long an audition lasts, counted from its click: the last tick, and a moment for it to ring out. */
export const AUDITION_MS = (AUDITION_TICKS.at(-1)?.atMs ?? 0) + 250;

/** A short rising two-note cue when a result lands: E5, then B5. The approved cue. */
export const CUE: readonly WheelNote[] = [
  { type: "sine", frequency: 659.25, offset: 0, length: 0.22, peak: 0.12 },
  { type: "sine", frequency: 987.77, offset: 0.09, length: 0.3, peak: 0.1 },
];

/**
 * The thock of a dart striking wood or cork: a short falling triangle tone for the body and a burst of band-passed noise
 * for the crack. It is the approved audition, synthesized here, and it is played once per landing with a small change of
 * pitch and texture each time.
 */
export const IMPACT_LAYERS: readonly WheelLayer[] = [
  { type: "triangle", frequency: 160, endFrequency: 82, offset: 0, length: 0.095, peak: 0.075 },
  { noise: "bandpass", frequency: 680, q: 0.8, offset: 0, length: 0.038, peak: 0.08 },
];
/** How far, as a share, one landing's pitch may differ from another's. */
export const IMPACT_JITTER = 0.06;
/** An impact is queued this far ahead of the audio clock, so that it starts cleanly. */
const IMPACT_LEAD = 0.006;

/** How a set of layers is played: where it goes, how hard, and which of a run of ticks it is. */
export interface PlayOptions {
  readonly destination?: AudioNode;
  /** 0 to 1 of the layers' own peaks. */
  readonly strength?: number;
  /** Varies the noise and the pitch from one tick to the next, the same way every time. */
  readonly variant?: number;
  readonly jitter?: number;
}

/** A sound that has been queued. `end` is on the audio clock, and `stop` cuts it off. */
export interface Voice {
  readonly end: number;
  readonly stop: () => void;
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** A quarter second of white noise from a fixed seed, so every render of a tick has the same texture. */
function noiseBuffer(context: BaseAudioContext): AudioBuffer {
  const cached = noiseBuffers.get(context);
  if (cached) return cached;
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.25), context.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 0x2545f491;
  for (let index = 0; index < samples.length; index += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[index] = (seed / 2147483648) - 1;
  }
  noiseBuffers.set(context, buffer);
  return buffer;
}

/** Plays layers on any audio context, a live one or an offline one that renders them to a file. */
export function playNotes(context: BaseAudioContext, layers: readonly WheelLayer[], at: number, options: PlayOptions = {}): Voice {
  const { destination = context.destination, strength = 1, variant = 0, jitter = 0 } = options;
  // Between 1 - jitter and 1 + jitter, in an order that does not repeat for many ticks.
  const pitch = 1 + jitter * (((variant * 7) % 11) / 5 - 1);
  const stops: (() => void)[] = [];
  let end = at;
  for (const layer of layers) {
    const start = at + layer.offset;
    const gain = context.createGain();
    const attack = "noise" in layer ? 0.001 : 0.004;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, layer.peak * strength), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + layer.length);
    gain.connect(destination);
    let source: AudioScheduledSourceNode;
    if ("noise" in layer) {
      const noise = noiseSource(context, layer, gain, start, pitch);
      noise.start(start, (variant * 0.0173) % 0.15);
      source = noise;
    } else {
      source = tone(context, layer, gain, start, pitch);
      source.start(start);
    }
    source.stop(start + layer.length + 0.02);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    stops.push(() => { try { source.stop(); } catch { /* it had already ended */ } });
    end = Math.max(end, start + layer.length + 0.02);
  }
  return { end, stop: () => stops.forEach((stop) => stop()) };
}

function tone(context: BaseAudioContext, layer: WheelNote, out: AudioNode, start: number, pitch: number): OscillatorNode {
  const oscillator = context.createOscillator();
  oscillator.type = layer.type;
  if (layer.endFrequency) {
    oscillator.frequency.setValueAtTime(layer.frequency * pitch, start);
    oscillator.frequency.exponentialRampToValueAtTime(layer.endFrequency * pitch, start + layer.length);
  } else {
    oscillator.frequency.value = layer.frequency * pitch;
  }
  oscillator.connect(out);
  return oscillator;
}

function noiseSource(context: BaseAudioContext, layer: NoiseNote, out: AudioNode, start: number, pitch: number): AudioBufferSourceNode {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const filter = context.createBiquadFilter();
  filter.type = layer.noise;
  filter.frequency.setValueAtTime(layer.frequency * pitch, start);
  filter.Q.value = layer.q;
  source.connect(filter);
  filter.connect(out);
  return source;
}

/** The two parts of a tick bus: where ticks go in, and how it is let go. Ticks share it so that a crowd of them cannot clip. */
export interface TickBus {
  readonly input: AudioNode;
  /** Fades the bus out and disconnects it. Anything still playing through it falls silent within a few milliseconds. */
  readonly close: () => void;
}

/** A gentle limiter ahead of the output, so ticks that overlap cannot exceed full scale. */
export function createTickBus(context: BaseAudioContext): TickBus {
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.05;
  const master = context.createGain();
  master.gain.value = 0.9;
  limiter.connect(master);
  master.connect(context.destination);
  return {
    input: limiter,
    close() {
      const now = context.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.01);
      setTimeout(() => { limiter.disconnect(); master.disconnect(); }, 60);
    },
  };
}

/** How far ahead of the audio clock ticks are queued. Short, so ending a spin leaves almost nothing to cancel. */
export const LOOKAHEAD_MS = 120;
/** How many recent readings of the audio clock decide where a tick is placed. */
const OFFSET_READINGS = 9;
/** A tick this far behind the clock when it is reached is dropped, not played late, so a stalled tab never bursts. */
const LATE_MS = 25;
/** The most ticks that may sound at once. The spacing in the schedule keeps this from being reached. */
export const MAX_VOICES = 4;

/**
 * Sounds ticks one at a time on a context and keeps count of those still ringing, so a crowd of them is held to
 * `MAX_VOICES`. The live wheel and the offline renders of its sound both play through this.
 */
export function createTickPlayer(context: BaseAudioContext, destination: AudioNode, voice: TickVoice) {
  const live = new Set<Voice>();
  let lastWhen = -Infinity;
  return {
    play(tick: SpinTick, when: number) {
      // However late the page ran, ticks that would land on top of one another are not all sounded.
      if (when - lastWhen < (MIN_TICK_GAP_MS - 2) / 1000) return;
      for (const old of live) if (old.end <= when) live.delete(old);
      if (live.size >= MAX_VOICES) return;
      lastWhen = when;
      live.add(playNotes(context, voice.layers, when, { destination, strength: tick.strength, variant: tick.boundary, jitter: voice.jitter }));
    },
    stopAll() {
      live.forEach((sounding) => sounding.stop());
      live.clear();
    },
  };
}

export interface PumpDeps {
  /** Milliseconds since the spin began. */
  readonly elapsed: () => number;
  /** The audio clock in seconds, or null while the audio engine is not running. */
  readonly audioNow: () => number | null;
  readonly muted: () => boolean;
  readonly play: (tick: SpinTick, when: number) => void;
}

/**
 * Hands each tick to the audio clock shortly before it is due. It queues only what falls within the next
 * `LOOKAHEAD_MS`, so ending the spin leaves at most a few queued ticks, and it drops any tick whose moment has passed.
 */
export function createTickPump(ticks: readonly SpinTick[], deps: PumpDeps) {
  let next = 0;
  let ended = false;
  const offsets: number[] = [];
  return {
    pump() {
      if (ended) return;
      const now = deps.audioNow();
      // Not running yet: the ticks stay due, and each one that has passed by the time it runs is dropped.
      if (now === null) return;
      const elapsed = deps.elapsed();
      // Where the audio clock stands against the spin's own clock. The audio clock advances in blocks and can start
      // unevenly, so the middle of the last few readings is used, which a single early or late one cannot move.
      offsets.push(now - elapsed / 1000);
      if (offsets.length > OFFSET_READINGS) offsets.shift();
      const anchor = [...offsets].sort((a, b) => a - b)[offsets.length >> 1] as number;
      while (next < ticks.length && (ticks[next] as SpinTick).atMs <= elapsed + LOOKAHEAD_MS) {
        const tick = ticks[next] as SpinTick;
        next += 1;
        const when = anchor + tick.atMs / 1000;
        if (when < now - LATE_MS / 1000 || deps.muted()) continue;
        deps.play(tick, Math.max(when, now));
      }
    },
    end() { ended = true; },
    get remaining() { return ticks.length - next; },
  };
}

export function createWheelSound(failed: () => void): WheelSound {
  let context: AudioContext | null = null;
  const cancels = new Set<() => void>();
  let stopAudition: () => void = () => undefined;

  const running = (): AudioContext | null => (context?.state === "running" ? context : null);

  // Landings share one limiter, so three of them close together cannot clip. It is let go when they are ended.
  let impactBus: TickBus | null = null;
  const impacts = new Set<Voice>();

  function impact(variant: number) {
    const audio = running();
    if (!audio) return;
    try {
      impactBus ??= createTickBus(audio);
      for (const old of impacts) if (old.end <= audio.currentTime) impacts.delete(old);
      impacts.add(playNotes(audio, IMPACT_LAYERS, audio.currentTime + IMPACT_LEAD, { destination: impactBus.input, variant, jitter: IMPACT_JITTER }));
    } catch {
      failed();
    }
  }

  function stopImpacts() {
    impacts.forEach((voice) => voice.stop());
    impacts.clear();
    try { impactBus?.close(); } catch { /* the context was already closed */ }
    impactBus = null;
  }

  // The result cue is remembered while it sounds, so a dismissal or a mute can end it, and a cue still waiting for the
  // engine can be called off. Nothing else is held, and a cue that has finished leaves no trace.
  const cues = new Set<Voice>();
  let cueEpoch = 0;

  function rememberCue(voice: Voice) {
    for (const old of cues) if (old.end <= (context?.currentTime ?? 0)) cues.delete(old);
    cues.add(voice);
  }

  function stopCue() {
    cueEpoch += 1;
    cues.forEach((voice) => voice.stop());
    cues.clear();
  }

  function unlock(): boolean {
    try {
      context ??= new AudioContext();
      void context.resume().catch(failed);
      return true;
    } catch {
      failed();
      return false;
    }
  }

  function playSpin(ticks: readonly SpinTick[], muted: () => boolean, tick: WheelTick = DEFAULT_TICK): () => void {
    const audio = context;
    if (!audio) return () => undefined;
    const voice = TICK_VOICES[TICK_VOICE_OF[tick]];
    let bus: TickBus;
    try {
      bus = createTickBus(audio);
    } catch {
      failed();
      return () => undefined;
    }
    const player = createTickPlayer(audio, bus.input, voice);
    const started = performance.now();
    const pump = createTickPump(ticks, {
      elapsed: () => performance.now() - started,
      audioNow: () => (running() ? audio.currentTime : null),
      muted,
      play: player.play,
    });
    const run = () => {
      try {
        pump.pump();
      } catch {
        failed();
        cancel();
      }
    };
    const timer = setInterval(run, 25);
    function cancel() {
      if (!cancels.delete(cancel)) return;
      clearInterval(timer);
      pump.end();
      player.stopAll();
      try { bus.close(); } catch { /* the context was already closed */ }
    }
    cancels.add(cancel);
    run();
    return cancel;
  }

  function audition(tick: WheelTick) {
    if (!unlock()) return;
    // A new audition replaces one still ringing, so presses never pile up.
    stopAudition();
    const cancel = playSpin(AUDITION_TICKS, () => false, tick);
    const timer = setTimeout(() => stopAudition(), AUDITION_MS);
    const stop = () => {
      clearTimeout(timer);
      cancel();
      cancels.delete(stop);
      if (stopAudition === stop) stopAudition = () => undefined;
    };
    stopAudition = stop;
    cancels.add(stop);
  }

  return {
    unlock,
    playSpin,
    audition,
    stopAudition: () => stopAudition(),
    impact,
    stopImpacts,
    cue() {
      try {
        const audio = running();
        if (audio) {
          rememberCue(playNotes(audio, CUE, audio.currentTime));
          return;
        }
        // A cue that comes the moment a draw is made, as with No animation, may find the engine still waking.
        const waking = context;
        if (!waking || waking.state === "closed") return;
        const asked = cueEpoch;
        void waking.resume().then(() => {
          // Stopped, or the sound let go, while the engine was waking: nothing is played.
          if (asked === cueEpoch && context === waking && waking.state === "running") rememberCue(playNotes(waking, CUE, waking.currentTime));
        }).catch(() => undefined);
      } catch {
        failed();
      }
    },
    stopCue,
    dispose() {
      [...cancels].forEach((cancel) => cancel());
      stopImpacts();
      stopCue();
      const audio = context;
      context = null;
      if (audio) void audio.close().catch(() => undefined);
    },
  };
}
