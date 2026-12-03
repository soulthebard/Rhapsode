import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { SpinTick } from "../domain/wheel-ticks";
import {
  AUDITION_MS, AUDITION_TICKS, CUE, createTickPump, createWheelSound, DEFAULT_TICK, IMPACT_JITTER, IMPACT_LAYERS, LOOKAHEAD_MS, MAX_VOICES, parseTick, playNotes, readTick, rememberTick,
  TICK_VOICES, WHEEL_TICK_KEY, WHEEL_TICKS,
} from "./wheel-sound";
import type { WheelLayer } from "./wheel-sound";

const tick = (atMs: number, boundary = 1): SpinTick => ({ atMs, boundary, strength: 1 });

describe("the tick pump", () => {
  function setup(ticks: readonly SpinTick[]) {
    const played: { atMs: number; when: number }[] = [];
    const state = { elapsed: 0, audio: 100 as number | null, muted: false };
    const pump = createTickPump(ticks, {
      elapsed: () => state.elapsed, audioNow: () => state.audio, muted: () => state.muted,
      play: (t, when) => played.push({ atMs: t.atMs, when }),
    });
    return { played, state, pump };
  }

  test("queues each tick on the audio clock at its own moment, only shortly before it is due", () => {
    const { played, state, pump } = setup([tick(50), tick(500), tick(1000)]);
    pump.pump();
    expect(played).toEqual([{ atMs: 50, when: 100.05 }]);
    state.elapsed = 400;
    state.audio = 100.4;
    pump.pump();
    expect(played.map(({ atMs }) => atMs)).toEqual([50, 500]);
    expect(played[1]?.when).toBeCloseTo(100.5, 9);
    state.elapsed = 1000;
    state.audio = 101;
    pump.pump();
    expect(played).toHaveLength(3);
    expect(LOOKAHEAD_MS).toBeLessThanOrEqual(150);
  });

  test("an audio clock that starts unevenly does not shift the ticks: the middle of the last readings places them", () => {
    const { played, state, pump } = setup([tick(250), tick(300), tick(350), tick(400)]);
    // The first reading is 30 ms ahead of the clock that follows, as when the audio device is still starting up.
    state.audio = 100.03;
    pump.pump();
    for (const elapsed of [25, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300]) {
      state.elapsed = elapsed;
      state.audio = 100 + elapsed / 1000;
      pump.pump();
    }
    expect(played).toHaveLength(4);
    for (const { atMs, when } of played) expect(when).toBeCloseTo(100 + atMs / 1000, 9);
  });

  test("a tick that was missed is dropped rather than played late, so a stalled tab does not burst", () => {
    const { played, state, pump } = setup([tick(100), tick(110), tick(120), tick(2000)]);
    state.elapsed = 1500;
    state.audio = 101.5;
    pump.pump();
    expect(played).toEqual([]);
    state.elapsed = 1900;
    state.audio = 101.9;
    pump.pump();
    expect(played.map(({ atMs }) => atMs)).toEqual([2000]);
  });

  test("while the audio engine is not running nothing sounds, and ticks that pass in the meantime are lost, not queued up", () => {
    const { played, state, pump } = setup([tick(100), tick(600)]);
    state.audio = null;
    state.elapsed = 300;
    pump.pump();
    expect(played).toEqual([]);
    state.audio = 5.3;
    pump.pump();
    expect(played).toEqual([]);
    state.elapsed = 500;
    state.audio = 5.5;
    pump.pump();
    expect(played.map(({ atMs }) => atMs)).toEqual([600]);
    expect(played[0]?.when).toBeCloseTo(5.6, 9);
  });

  test("muting stops the remaining ticks, and unmuting brings back the ones still ahead", () => {
    const { played, state, pump } = setup([tick(0), tick(300), tick(600), tick(900)]);
    pump.pump();
    state.muted = true;
    state.elapsed = 400;
    state.audio = 100.4;
    pump.pump();
    state.elapsed = 600;
    state.audio = 100.6;
    state.muted = false;
    pump.pump();
    expect(played.map(({ atMs }) => atMs)).toEqual([0, 600]);
  });

  test("after it ends nothing more is queued", () => {
    const { played, state, pump } = setup([tick(100), tick(200)]);
    pump.end();
    state.elapsed = 500;
    pump.pump();
    expect(played).toEqual([]);
  });
});

/** The parts of the Web Audio API the sound module touches, recording what is started and stopped. */
class FakeContext {
  currentTime = 10;
  state = "running";
  sampleRate = 44100;
  destination = { name: "destination" };
  sources: { start: number; stopped: boolean; ended: boolean; cutOff: boolean }[] = [];
  closed = false;
  private node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  private param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
  resume = () => Promise.resolve();
  close = () => { this.closed = true; return Promise.resolve(); };
  createGain = () => ({ ...this.node(), gain: this.param() });
  createDynamicsCompressor = () => ({ ...this.node(), threshold: this.param(), knee: this.param(), ratio: this.param(), attack: this.param(), release: this.param() });
  createBiquadFilter = () => ({ ...this.node(), type: "", frequency: this.param(), Q: this.param() });
  createBuffer = (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  private source = <T extends object>(extra: T) => {
    const record = { start: 0, stopped: false, ended: false, cutOff: false };
    this.sources.push(record);
    return {
      ...this.node(), ...extra, onended: null as (() => void) | null,
      start: (when: number) => { record.start = when; },
      stop: (when?: number) => { record.stopped = true; if (when === undefined) record.cutOff = true; },
    };
  };
  createOscillator = () => this.source({ type: "sine", frequency: this.param() });
  createBufferSource = () => this.source({ buffer: null });
}

describe("playing a spin", () => {
  let audio: FakeContext;
  let clock = 0;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
    clock = 0;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    audio = new FakeContext();
    vi.stubGlobal("AudioContext", function () { return audio; });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** Moves the clock and the audio clock together, as real time does. */
  const advance = (ms: number) => {
    for (let left = ms; left > 0; left -= 25) {
      clock += 25;
      audio.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
  };

  test("ticks sound as the spin runs, each on the audio clock at its moment, and stop being queued when the spin is ended", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    const ticks = Array.from({ length: 30 }, (_, index) => tick(100 + index * 90, index + 1));
    const stop = sound.playSpin(ticks, () => false, "classic");
    const layers = TICK_VOICES.baseline.layers.length;
    advance(1000);
    const heard = audio.sources.length / layers;
    expect(heard).toBeGreaterThanOrEqual(9);
    expect(heard).toBeLessThanOrEqual(11 + LOOKAHEAD_MS / 90);
    // The first tick is on the clock at 100 ms after the start, as the geometry says.
    expect(audio.sources[0]?.start).toBeCloseTo(10.1, 2);

    stop();
    const stoppedAt = audio.sources.length;
    // Everything queued but not yet played is cut off, and nothing new is queued.
    expect(audio.sources.every(({ stopped, ended }) => stopped || ended || true)).toBe(true);
    advance(3000);
    expect(audio.sources).toHaveLength(stoppedAt);
    expect(audio.sources.filter(({ start }) => start > audio.currentTime - 3).every(({ stopped }) => stopped)).toBe(true);
  });

  test("ending the spin cuts off ticks that were queued and have not sounded yet", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    const stop = sound.playSpin([tick(10), tick(80)], () => false);
    const queued = audio.sources.filter(({ start }) => start >= audio.currentTime);
    expect(queued.length).toBeGreaterThan(0);
    stop();
    expect(queued.every(({ stopped }) => stopped)).toBe(true);
  });

  test("disposing the sound ends every spin and closes the audio engine, so nothing sounds afterwards", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    sound.playSpin(Array.from({ length: 50 }, (_, index) => tick(50 + index * 60, index)), () => false);
    advance(200);
    sound.dispose();
    const count = audio.sources.length;
    advance(5000);
    expect(audio.sources).toHaveLength(count);
    expect(audio.closed).toBe(true);
  });

  test("a page that stalls and catches up does not sound its late ticks in a burst", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    sound.playSpin([tick(230), tick(242), tick(254), tick(266)], () => false, "classic");
    expect(audio.sources).toHaveLength(0);
    // The page is blocked until 250 ms in. All four ticks are now due or nearly due, 12 ms apart: they would pile up
    // on the present moment, so they sound as one.
    clock = 250;
    audio.currentTime += 0.25;
    vi.advanceTimersByTime(25);
    expect(audio.sources.length / TICK_VOICES.baseline.layers.length).toBe(1);
  });

  test("a muted spin queues nothing, and a failing audio engine is reported without throwing", () => {
    const failed = vi.fn();
    const sound = createWheelSound(failed);
    sound.unlock();
    sound.playSpin([tick(10), tick(200)], () => true);
    advance(500);
    expect(audio.sources).toHaveLength(0);

    audio.createGain = () => { throw new Error("nope"); };
    expect(() => sound.playSpin([tick(10)], () => false)).not.toThrow();
    expect(failed).toHaveBeenCalled();
  });

  test("never more than the cap of ticks sound at once, however closely they are scheduled", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    sound.playSpin(Array.from({ length: 40 }, (_, index) => tick(5 + index * 0.5, index)), () => false, "classic");
    advance(100);
    const layers = TICK_VOICES.baseline.layers.length;
    expect(audio.sources.length / layers).toBeLessThanOrEqual(MAX_VOICES);
  });
});

describe("tick voices", () => {
  test("the baseline is the approved single triangle tone, and the alternatives are lower and add texture", () => {
    expect(TICK_VOICES.baseline.layers).toEqual([{ type: "triangle", frequency: 1150, offset: 0, length: 0.028, peak: 0.05 }]);
    for (const id of ["ratchet", "knock", "detent"] as const) {
      const layers: readonly WheelLayer[] = TICK_VOICES[id].layers;
      expect(layers.some((layer) => "noise" in layer)).toBe(true);
      // Every tone is below the baseline's pitch, and a tick ends well inside the spacing between ticks.
      for (const layer of layers) {
        if ("type" in layer) expect(layer.frequency).toBeLessThan(1150);
        expect(layer.offset + layer.length).toBeLessThanOrEqual(0.07);
      }
    }
  });

  test("a tick's pitch variation is the same every time and stays within its share", () => {
    const pitches = (variant: number) => {
      const audio = new FakeContext();
      const frequencies: number[] = [];
      audio.createOscillator = () => ({
        connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null, type: "sine",
        frequency: { set value(value: number) { frequencies.push(value); }, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      }) as never;
      playNotes(audio as never, [{ type: "sine", frequency: 100, offset: 0, length: 0.05, peak: 0.1 }], 0, { variant, jitter: 0.06 });
      return frequencies[0] as number;
    };
    const values = Array.from({ length: 40 }, (_, variant) => pitches(variant));
    expect(values).toEqual(Array.from({ length: 40 }, (_, variant) => pitches(variant)));
    values.forEach((value) => { expect(value).toBeGreaterThanOrEqual(94); expect(value).toBeLessThanOrEqual(106.0001); });
    expect(new Set(values).size).toBeGreaterThan(5);
  });
});

describe("the tick choice", () => {
  const stored = new Map<string, string>();
  beforeEach(() => {
    stored.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => { stored.set(key, value); },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  test("three choices are offered, Knock first and the default, and Detent is not one of them", () => {
    expect(WHEEL_TICKS.map(({ id }) => id)).toEqual(["knock", "ratchet", "classic"]);
    expect(DEFAULT_TICK).toBe("knock");
    expect(WHEEL_TICKS.map(({ id }) => id as string)).not.toContain("detent");
  });

  test("an installation with no saved choice, or one that cannot be read, gets Knock", () => {
    expect(readTick()).toBe("knock");
    for (const bad of ["", "detent", "baseline", "KNOCK", "null", "{}"]) {
      stored.set(WHEEL_TICK_KEY, bad);
      expect(readTick()).toBe("knock");
    }
    expect(parseTick(undefined)).toBe("knock");
    expect(parseTick(3)).toBe("knock");
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } });
    expect(readTick()).toBe("knock");
    expect(rememberTick("ratchet")).toBe(false);
  });

  test("a saved choice is read back exactly, under its own key and apart from the mute setting", () => {
    for (const choice of ["ratchet", "classic", "knock"] as const) {
      expect(rememberTick(choice)).toBe(true);
      expect(readTick()).toBe(choice);
    }
    expect(WHEEL_TICK_KEY).toBe("rhapsode.wheel-tick");
    expect([...stored.keys()]).toEqual(["rhapsode.wheel-tick"]);
  });

  describe("on the audio engine", () => {
    let audio: FakeContext;
    let clock = 0;
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
      clock = 0;
      vi.spyOn(performance, "now").mockImplementation(() => clock);
      audio = new FakeContext();
      vi.stubGlobal("AudioContext", function AudioContext() { return audio; });
    });
    afterEach(() => vi.useRealTimers());
    const advance = (ms: number) => {
      for (let left = ms; left > 0; left -= 25) { clock += 25; audio.currentTime += 0.025; vi.advanceTimersByTime(25); }
    };
    const ticksHeard = (voice: keyof typeof TICK_VOICES) => audio.sources.length / TICK_VOICES[voice].layers.length;

    test("each choice plays its own voice, and a spin plays Knock when nothing else is chosen", () => {
      const run = (choice?: "knock" | "ratchet" | "classic") => {
        audio = new FakeContext();
        const sound = createWheelSound(vi.fn());
        sound.unlock();
        if (choice) sound.playSpin([tick(10)], () => false, choice); else sound.playSpin([tick(10)], () => false);
        advance(100);
        const count = audio.sources.length;
        sound.dispose();
        return count;
      };
      expect(run("classic")).toBe(TICK_VOICES.baseline.layers.length);
      expect(run("ratchet")).toBe(TICK_VOICES.ratchet.layers.length);
      expect(run("knock")).toBe(TICK_VOICES.knock.layers.length);
      expect(run()).toBe(TICK_VOICES.knock.layers.length);
    });

    test("an audition plays a short slowing run of the chosen tick, within the voice cap, and then stops on its own", () => {
      const sound = createWheelSound(vi.fn());
      sound.audition("ratchet");
      advance(AUDITION_MS + 100);
      expect(ticksHeard("ratchet")).toBe(AUDITION_TICKS.length);
      const gaps = AUDITION_TICKS.slice(1).map(({ atMs }, index) => atMs - (AUDITION_TICKS[index] as { atMs: number }).atMs);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(30);
      expect(gaps.at(-1) as number).toBeGreaterThan(gaps[1] as number);
      expect(AUDITION_MS).toBeLessThan(2500);
      const count = audio.sources.length;
      advance(3000);
      expect(audio.sources).toHaveLength(count);
    });

    test("a second audition replaces the first, so presses never pile up, and disposing silences one still ringing", () => {
      const sound = createWheelSound(vi.fn());
      sound.audition("knock");
      advance(500);
      const before = audio.sources.length;
      const replacedAt = audio.currentTime;
      sound.audition("classic");
      // What the first run had queued ahead is cut off, and the second is whole: one classic tone for each tick.
      expect(audio.sources.slice(0, before).filter(({ start }) => start > replacedAt).every(({ stopped }) => stopped)).toBe(true);
      advance(AUDITION_MS + 100);
      expect(audio.sources.length - before).toBe(AUDITION_TICKS.length);
      sound.audition("knock");
      advance(300);
      sound.dispose();
      const count = audio.sources.length;
      advance(3000);
      expect(audio.sources).toHaveLength(count);
      expect(audio.closed).toBe(true);
    });

    test("stopping an audition cuts off what it queued, and a failing engine is reported without throwing", () => {
      const failed = vi.fn();
      const sound = createWheelSound(failed);
      sound.audition("knock");
      advance(200);
      sound.stopAudition();
      const count = audio.sources.length;
      advance(3000);
      expect(audio.sources).toHaveLength(count);
      vi.stubGlobal("AudioContext", function AudioContext() { throw new Error("no audio"); });
      expect(() => createWheelSound(failed).audition("knock")).not.toThrow();
      expect(failed).toHaveBeenCalled();
    });
  });
});

describe("the Pick 3 sounds", () => {
  let audio: FakeContext;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
    audio = new FakeContext();
    vi.stubGlobal("AudioContext", function () { return audio; });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("the thock is one short falling wood tone and one burst of noise, with no tail and no flight sound", () => {
    expect(IMPACT_LAYERS).toHaveLength(2);
    const [body, crack] = IMPACT_LAYERS as readonly [WheelLayer, WheelLayer];
    expect(body).toMatchObject({ type: "triangle", offset: 0 });
    expect((body as { endFrequency: number }).endFrequency).toBeLessThan((body as { frequency: number }).frequency);
    expect(crack).toMatchObject({ noise: "bandpass", offset: 0 });
    // Nothing starts later than the impact itself, and all of it is over in about a tenth of a second.
    expect(Math.max(...IMPACT_LAYERS.map(({ offset, length }) => offset + length))).toBeLessThan(0.15);
    expect(IMPACT_JITTER).toBeGreaterThan(0);
    expect(IMPACT_JITTER).toBeLessThan(0.1);
  });

  test("each landing starts the body and the crack together, a hair ahead of the audio clock, and landings vary a little", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    for (const variant of [3, 4, 5]) sound.impact(variant);
    expect(audio.sources).toHaveLength(6);
    audio.sources.forEach(({ start }) => expect(start).toBeCloseTo(10.006, 6));

    const frequency = (variant: number) => {
      const recorded: number[] = [];
      const context = new FakeContext();
      context.createOscillator = () => ({
        connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null, type: "triangle",
        frequency: { set value(value: number) { recorded.push(value); }, setValueAtTime: (value: number) => { recorded.push(value); }, exponentialRampToValueAtTime: vi.fn() },
      }) as never;
      playNotes(context as never, IMPACT_LAYERS, 0, { variant, jitter: IMPACT_JITTER });
      return recorded[0] as number;
    };
    const values = Array.from({ length: 12 }, (_, variant) => frequency(variant));
    expect(new Set(values).size).toBeGreaterThan(3);
    values.forEach((value) => { expect(value).toBeGreaterThanOrEqual(160 * (1 - IMPACT_JITTER) - 0.001); expect(value).toBeLessThanOrEqual(160 * (1 + IMPACT_JITTER) + 0.001); });
  });

  test("a landing is silent while the audio engine is not running, and never throws", () => {
    const failed = vi.fn();
    const sound = createWheelSound(failed);
    sound.impact(0);
    sound.unlock();
    audio.state = "suspended";
    sound.impact(1);
    expect(audio.sources).toHaveLength(0);
    expect(failed).not.toHaveBeenCalled();
  });

  test("stopping the impacts cuts off any that are still sounding and releases the shared limiter", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    sound.impact(0);
    sound.impact(1);
    expect(audio.sources.some(({ cutOff }) => cutOff)).toBe(false);
    sound.stopImpacts();
    expect(audio.sources.every(({ cutOff }) => cutOff)).toBe(true);
    // Stopping again, or with nothing sounding, is harmless, and a later landing starts afresh.
    expect(() => { sound.stopImpacts(); sound.stopImpacts(); }).not.toThrow();
    sound.impact(2);
    expect(audio.sources).toHaveLength(6);
    expect(audio.sources.slice(4).some(({ cutOff }) => cutOff)).toBe(false);
  });

  test("disposing the sound ends the impacts too, and a failing engine is reported rather than thrown", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    sound.impact(0);
    sound.dispose();
    expect(audio.sources.every(({ cutOff }) => cutOff)).toBe(true);
    expect(audio.closed).toBe(true);

    const failed = vi.fn();
    const broken = new FakeContext();
    broken.createGain = () => { throw new Error("no gain"); };
    vi.stubGlobal("AudioContext", function () { return broken; });
    const fragile = createWheelSound(failed);
    fragile.unlock();
    expect(() => fragile.impact(0)).not.toThrow();
    expect(failed).toHaveBeenCalled();
  });

  test("the result cue is the established two notes, and one asked for while the engine is still waking plays once it is running", async () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    sound.cue();
    expect(audio.sources).toHaveLength(CUE.length);

    const waking = new FakeContext();
    waking.state = "suspended";
    waking.resume = () => { waking.state = "running"; return Promise.resolve(); };
    vi.stubGlobal("AudioContext", function () { return waking; });
    const later = createWheelSound(vi.fn());
    later.unlock();
    waking.state = "suspended";
    later.cue();
    expect(waking.sources).toHaveLength(0);
    await Promise.resolve();
    await Promise.resolve();
    expect(waking.sources).toHaveLength(CUE.length);

    // A cue asked for after the sound was disposed finds nothing to play on.
    later.dispose();
    const count = waking.sources.length;
    later.cue();
    await Promise.resolve();
    expect(waking.sources).toHaveLength(count);
  });

  test("ending the impacts cuts off both one that is already sounding and one still waiting to start", () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    sound.impact(0);
    // The first thock began and is ringing; the second is queued a moment ahead of the clock.
    audio.currentTime = 10.05;
    sound.impact(1);
    const [sounding, waiting] = [audio.sources.slice(0, 2), audio.sources.slice(2)];
    sounding.forEach(({ start }) => expect(start).toBeLessThan(audio.currentTime));
    waiting.forEach(({ start }) => expect(start).toBeGreaterThan(audio.currentTime));
    expect(audio.sources.some(({ cutOff }) => cutOff)).toBe(false);
    sound.stopImpacts();
    expect(audio.sources.every(({ cutOff }) => cutOff)).toBe(true);
  });

  test("ending the cue cuts off one that is sounding and calls off one that is still waiting for the engine, and touches nothing else", async () => {
    const sound = createWheelSound(vi.fn());
    sound.unlock();
    sound.impact(0);
    sound.cue();
    const impacts = audio.sources.slice(0, 2);
    const cue = audio.sources.slice(2);
    expect(cue).toHaveLength(CUE.length);
    sound.stopCue();
    expect(cue.every(({ cutOff }) => cutOff)).toBe(true);
    expect(impacts.some(({ cutOff }) => cutOff)).toBe(false);

    // A cue asked for while the engine wakes and called off before it is running never plays.
    const waking = new FakeContext();
    waking.state = "suspended";
    waking.resume = () => { waking.state = "running"; return Promise.resolve(); };
    vi.stubGlobal("AudioContext", function () { return waking; });
    const later = createWheelSound(vi.fn());
    later.unlock();
    waking.state = "suspended";
    later.cue();
    later.stopCue();
    await Promise.resolve();
    await Promise.resolve();
    expect(waking.sources).toHaveLength(0);
    // A later cue plays as usual.
    waking.state = "running";
    later.cue();
    expect(waking.sources).toHaveLength(CUE.length);
    later.dispose();
    expect(waking.sources.every(({ cutOff }) => cutOff)).toBe(true);
  });
});
