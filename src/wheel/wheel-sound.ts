/**
 * The wheel's sounds: a restrained mechanical tick as each segment passes the pointer, and a short two-note cue when a
 * result lands. They are synthesized with the Web Audio API, so the app ships no sound files; the final recordings are
 * still to be reviewed. A sound that cannot play never affects the draw: failures are reported and ignored.
 */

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

export interface WheelSound {
  /** Starts the audio engine. It needs a user gesture, so it runs from the Spin button. Returns false if it cannot. */
  readonly unlock: () => boolean;
  readonly tick: () => void;
  readonly cue: () => void;
  readonly dispose: () => void;
}

function note(context: AudioContext, type: OscillatorType, frequency: number, start: number, length: number, peak: number) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length + 0.02);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
}

export function createWheelSound(failed: () => void): WheelSound {
  let context: AudioContext | null = null;

  const running = (): AudioContext | null => (context?.state === "running" ? context : null);
  const guarded = (play: (audio: AudioContext) => void) => {
    try {
      const audio = running();
      if (audio) play(audio);
    } catch {
      failed();
    }
  };

  return {
    unlock() {
      try {
        context ??= new AudioContext();
        void context.resume().catch(failed);
        return true;
      } catch {
        failed();
        return false;
      }
    },
    tick: () => guarded((audio) => note(audio, "triangle", 1150, audio.currentTime, 0.028, 0.05)),
    cue: () => guarded((audio) => {
      const at = audio.currentTime;
      note(audio, "sine", 659.25, at, 0.22, 0.12);
      note(audio, "sine", 987.77, at + 0.09, 0.3, 0.1);
    }),
    dispose() {
      const audio = context;
      context = null;
      if (audio) void audio.close().catch(() => undefined);
    },
  };
}
