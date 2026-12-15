"use client";

import { useEffect, useRef } from "react";

/** What the office sounds like right now. */
type Settings = {
  /** Agents working at their desks: each is a keyboard and a mouse. */
  typing: number;
  /** After dark: crickets and the odd owl instead of office noise. */
  night: boolean;
  /** Agents asleep in the office: now and then one of them snores. */
  sleeping: number;
  /** 0 to 1. */
  raining: number;
  /** The manager's printer is printing the daily report. */
  printing: boolean;
};

type Engine = {
  context: AudioContext;
  master: GainNode;
  white: AudioBuffer;
  rain: GainNode;
};

type Base = Pick<Engine, "context" | "master" | "white">;

function buffers(context: AudioContext) {
  const length = context.sampleRate * 2;
  const white = context.createBuffer(1, length, context.sampleRate);
  const w = white.getChannelData(0);
  for (let index = 0; index < length; index += 1) w[index] = Math.random() * 2 - 1;
  return { white };
}

const random = (low: number, high: number) => low + Math.random() * (high - low);

/** Every level below is relative; this lifts the whole office to a normal listening volume. */
const LOUD = 10;

/** The only steady sound is rain, when it rains: no hum or hiss under everything else. */
function bedLevels({ raining }: Settings) {
  return { rain: raining * 0.06 };
}

/** A looping filtered noise bed, silent until its gain is raised. */
function bed(base: Base, buffer: AudioBuffer, type: BiquadFilterType, frequency: number, q = 1) {
  const { context, master } = base;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(master);
  source.start(0, Math.random() * 1.5);
  return gain;
}

/** A short burst of filtered noise: a key, a mouse click, a line of print. */
function burst(base: Base, at: number, options: { frequency: number; type?: BiquadFilterType; q?: number; gain: number; length: number; pan?: number }) {
  const { context, master, white } = base;
  const source = context.createBufferSource();
  source.buffer = white;
  const filter = context.createBiquadFilter();
  filter.type = options.type ?? "bandpass";
  filter.frequency.value = options.frequency;
  filter.Q.value = options.q ?? 1.2;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.min(1, options.gain * LOUD), at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + options.length);
  const pan = context.createStereoPanner();
  pan.pan.value = options.pan ?? 0;
  source.connect(filter).connect(gain).connect(pan).connect(master);
  source.start(at, Math.random() * 1.5, options.length + 0.02);
}

/** One snore: a slow, low breath in that swells and fades, and a softer breath out. */
function snore(base: Base, at: number, pan: number) {
  const { context, master, white } = base;
  const breath = (start: number, length: number, frequency: number, level: number) => {
    const source = context.createBufferSource();
    source.buffer = white;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    filter.Q.value = 4;
    // The rattle of a snore: the filter flutters about 30 times a second.
    const flutter = context.createOscillator();
    flutter.frequency.value = random(24, 34);
    const depth = context.createGain();
    depth.gain.value = frequency * 0.35;
    flutter.connect(depth).connect(filter.frequency);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level * LOUD, start + length * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    source.connect(filter).connect(gain).connect(panner).connect(master);
    source.start(start, Math.random() * 0.5, length + 0.05);
    flutter.start(start);
    flutter.stop(start + length + 0.05);
  };
  breath(at, random(1.1, 1.5), random(160, 220), 0.004);
  breath(at + random(1.9, 2.4), random(0.9, 1.2), random(260, 340), 0.0015);
}

/**
 * Real typing: 30 seconds of a mechanical keyboard (Cherry MX Browns), from "Mechanical Keyboard
 * Typing (Treble Version)" by stu556 on Freesound, CC0 (https://freesound.org/s/450282/).
 */
const TYPING_URL = "/sounds/typing.mp3";

type Typing = { buffer: AudioBuffer; onsets: number[] };

/**
 * Loads the recording and cleans it up once: mixed to mono, lifted to a normal level, and gated so
 * the room noise between keystrokes drops out (boosted, it would hiss). Also finds where each
 * keystroke starts, so every burst begins on a key.
 */
async function loadTyping(context: AudioContext): Promise<Typing | null> {
  try {
    const response = await fetch(TYPING_URL);
    if (!response.ok) return null;
    const decoded = await context.decodeAudioData(await response.arrayBuffer());
    const rate = decoded.sampleRate;
    // The cut's first frames can click; start a little in.
    const skip = Math.floor(rate * 0.15);
    const length = decoded.length - skip;
    const mono = new Float32Array(length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
      const data = decoded.getChannelData(channel);
      for (let index = 0; index < length; index += 1) mono[index] += data[index + skip] / decoded.numberOfChannels;
    }
    // Loudness in 5 ms windows; the quietest tenth is the room.
    const size = Math.floor(rate * 0.005);
    const levels = new Float32Array(Math.floor(length / size));
    for (let block = 0; block < levels.length; block += 1) {
      let sum = 0;
      for (let index = block * size; index < (block + 1) * size; index += 1) sum += mono[index] * mono[index];
      levels[block] = Math.sqrt(sum / size);
    }
    const floor = [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.1)];
    const threshold = floor * 3.5;
    // The gate opens fast on a key and closes over about 60 ms, so keys keep their tails.
    const onsets: number[] = [];
    let open = 0;
    let lastOnset = -1;
    let peak = 0;
    for (let block = 0; block < levels.length; block += 1) {
      const loud = levels[block] > threshold;
      if (loud && (block === 0 || levels[block - 1] <= threshold) && block - lastOnset > 12) {
        onsets.push(Math.max(0, block * size - rate * 0.01) / rate);
        lastOnset = block;
      }
      const target = loud ? 1 : 0.03;
      for (let index = block * size; index < (block + 1) * size; index += 1) {
        open = target > open ? open + (target - open) * 0.2 : open + (target - open) * 0.0004;
        mono[index] *= open;
        peak = Math.max(peak, Math.abs(mono[index]));
      }
    }
    const lift = peak > 0 ? 0.9 / peak : 1;
    for (let index = 0; index < length; index += 1) mono[index] *= lift;
    const buffer = context.createBuffer(1, length, rate);
    buffer.copyToChannel(mono, 0);
    return { buffer, onsets: onsets.filter((at) => at < buffer.duration - 4) };
  } catch {
    return null;
  }
}

/** A burst of real typing, from a random keystroke, slightly faster or slower each time. Returns its length. */
function typeBurst(base: Base, typing: Typing, at: number, pan: number, gain: number) {
  const { context, master } = base;
  const source = context.createBufferSource();
  source.buffer = typing.buffer;
  source.playbackRate.value = random(0.94, 1.06);
  const length = random(0.9, 3.6);
  const from = typing.onsets[Math.floor(Math.random() * typing.onsets.length)] ?? 0;
  const filter = context.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 140;
  const level = context.createGain();
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(gain, at + 0.004);
  level.gain.setValueAtTime(gain, at + length - 0.12);
  level.gain.linearRampToValueAtTime(0, at + length);
  const panner = context.createStereoPanner();
  panner.pan.value = pan;
  source.connect(filter).connect(level).connect(panner).connect(master);
  source.start(at, from, length * source.playbackRate.value + 0.05);
  return length;
}

/** A soft tone: chirps, rings, hoots, chimes. */
function tone(
  base: Base,
  at: number,
  options: { frequency: number; end?: number; gain: number; length: number; attack?: number; type?: OscillatorType; pan?: number; lowpass?: number },
) {
  const { context, master } = base;
  const oscillator = context.createOscillator();
  oscillator.type = options.type ?? "sine";
  oscillator.frequency.setValueAtTime(options.frequency, at);
  if (options.end) oscillator.frequency.linearRampToValueAtTime(options.end, at + options.length);
  const gain = context.createGain();
  const attack = options.attack ?? 0.005;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.min(1, options.gain * LOUD), at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + options.length);
  const pan = context.createStereoPanner();
  pan.pan.value = options.pan ?? 0;
  let node: AudioNode = oscillator.connect(gain);
  if (options.lowpass) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = options.lowpass;
    node = node.connect(filter);
  }
  node.connect(pan).connect(master);
  oscillator.start(at);
  oscillator.stop(at + options.length + 0.05);
}

/**
 * The office's sound, generated in the browser (no audio files). By day: phones ringing now and
 * then, the printer and the coffee grinder. At night: crickets, the odd owl and agents snoring at
 * their desks. Whoever is working is heard typing and clicking. Rain when it rains, and a
 * chime when a pull request becomes ready to merge. Off until the owner turns it on.
 */
export function useHqSound({ enabled, ready, typing, night, sleeping, raining, printing }: Settings & { enabled: boolean; ready: number }) {
  const engine = useRef<Engine | null>(null);
  const latest = useRef<Settings>({ typing, night, sleeping, raining, printing });
  const lastReady = useRef(ready);

  useEffect(() => {
    latest.current = { typing, night, sleeping, raining, printing };
    const current = engine.current;
    if (!current) return;
    current.rain.gain.setTargetAtTime(bedLevels(latest.current).rain, current.context.currentTime, 1);
  }, [typing, night, sleeping, raining, printing]);

  useEffect(() => {
    if (!enabled) return;
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = 0.9;
    // A gentle limiter, so a phone ring over typing over rain never gets harsh.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 8;
    limiter.ratio.value = 6;
    master.connect(limiter).connect(context.destination);
    // Started by a click, but some browsers still start audio paused.
    void context.resume();
    const base: Base = { context, master, ...buffers(context) };
    const start = latest.current;
    const sound: Engine = {
      ...base,
      rain: bed(base, base.white, "bandpass", 1300, 0.6),
    };
    sound.rain.gain.value = bedLevels(start).rain;
    engine.current = sound;
    // A soft blip so it is clear the sound came on.
    tone(sound, context.currentTime + 0.05, { frequency: 660, gain: 0.006, length: 0.25, attack: 0.01 });

    const timers = new Set<number>();
    let alive = true;
    const later = (seconds: number, run: () => void) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        if (alive) run();
      }, seconds * 1000);
      timers.add(timer);
    };
    const now = () => latest.current;

    // The real keyboard recording, once it has loaded. Until then (or if it cannot load), keys are synthesized.
    let typing: Typing | null = null;
    void loadTyping(context).then((loaded) => {
      typing = loaded;
    });

    // Keyboards: up to four people typing in bursts, each from its own side, with pauses between.
    const PANS = [-0.6, 0.5, -0.2, 0.8];
    const typist = (index: number) => {
      if (index >= Math.min(4, now().typing)) return later(1.5, () => typist(index));
      if (typing) {
        const at = context.currentTime + 0.05;
        // Further from the middle is further away, so a little quieter.
        const length = typeBurst(sound, typing, at, PANS[index], random(0.22, 0.32) * (1 - Math.abs(PANS[index]) * 0.3));
        return later(length + random(0.4, 2.8), () => typist(index));
      }
      let at = context.currentTime + 0.05;
      const keys = Math.round(random(3, 14));
      for (let key = 0; key < keys; key += 1) {
        const space = Math.random() < 0.15;
        burst(sound, at, {
          frequency: space ? random(1300, 1700) : random(2600, 4200),
          gain: space ? 0.05 : random(0.025, 0.045),
          length: space ? 0.05 : 0.03,
          pan: PANS[index],
          q: 1.5,
        });
        at += random(0.07, 0.16);
      }
      if (Math.random() < 0.45) {
        // A mouse click: button down, button up, sometimes a double click.
        const click = at + random(0.3, 0.9);
        burst(sound, click, { frequency: 5200, type: "highpass", gain: 0.05, length: 0.012, pan: PANS[index] });
        burst(sound, click + 0.09, { frequency: 4800, type: "highpass", gain: 0.035, length: 0.01, pan: PANS[index] });
        if (Math.random() < 0.3) burst(sound, click + 0.25, { frequency: 5200, type: "highpass", gain: 0.05, length: 0.012, pan: PANS[index] });
      }
      later(at - context.currentTime + random(0.5, 2.6), () => typist(index));
    };
    PANS.forEach((_, index) => later(random(0, 1.5), () => typist(index)));

    // Crickets at night, far off outside: two of them, faint and soft-edged, with long quiet gaps.
    const cricket = (pitch: number, pan: number) => {
      if (!now().night) return later(3, () => cricket(pitch, pan));
      let at = context.currentTime + 0.05;
      const chirps = Math.round(random(3, 7));
      for (let chirp = 0; chirp < chirps; chirp += 1) {
        for (let pulse = 0; pulse < 3; pulse += 1) {
          tone(sound, at + pulse * 0.045, { frequency: pitch, gain: random(0.0012, 0.0024), length: 0.035, attack: 0.012, pan });
        }
        at += random(0.55, 0.85);
      }
      later(at - context.currentTime + random(4, 14), () => cricket(pitch, pan));
    };
    later(2, () => cricket(4100, -0.8));
    later(7, () => cricket(4600, 0.75));

    // At night, whoever is asleep in the office snores now and then: more sleepers, more often.
    const snorer = () => {
      const { night: dark, sleeping: asleep } = now();
      if (dark && asleep > 0) {
        const at = context.currentTime + 0.1;
        const pan = random(-0.7, 0.7);
        const run = Math.round(random(2, 4));
        for (let breath = 0; breath < run; breath += 1) snore(sound, at + breath * random(3.6, 4.4), pan);
      }
      later(asleep > 0 ? random(18, 45) / Math.min(3, 1 + asleep / 6) : 6, snorer);
    };
    later(random(4, 12), snorer);

    // Now and then an owl, far off.
    const owl = () => {
      if (now().night && Math.random() < 0.6) {
        const at = context.currentTime + 0.1;
        const pan = random(-0.8, 0.8);
        tone(sound, at, { frequency: 410, end: 380, gain: 0.03, length: 0.35, attack: 0.08, pan, lowpass: 900 });
        tone(sound, at + 0.55, { frequency: 400, end: 360, gain: 0.025, length: 0.5, attack: 0.1, pan, lowpass: 900 });
      }
      later(random(40, 100), owl);
    };
    later(random(15, 40), owl);

    // By day, a phone rings somewhere: the classic double ring, twice.
    const phone = () => {
      if (!now().night) {
        const pan = random(-0.9, 0.9);
        let at = context.currentTime + 0.1;
        for (let ring = 0; ring < 2; ring += 1) {
          for (const offset of [0, 0.6]) {
            tone(sound, at + offset, { frequency: 440, gain: 0.012, length: 0.4, attack: 0.01, pan, lowpass: 2500 });
            tone(sound, at + offset, { frequency: 480, gain: 0.012, length: 0.4, attack: 0.01, pan, lowpass: 2500 });
          }
          at += 3;
        }
      }
      later(random(45, 120), phone);
    };
    later(random(10, 40), phone);

    // The printer: a whir and the rhythm of lines, when the report prints and now and then by day.
    const printJob = () => {
      const at = context.currentTime + 0.1;
      const pages = Math.round(random(2, 5));
      for (let page = 0; page < pages; page += 1) {
        const pageStart = at + page * 1.6;
        tone(sound, pageStart, { frequency: 95, gain: 0.015, length: 1.3, attack: 0.1, type: "sawtooth", pan: -0.8, lowpass: 400 });
        for (let line = 0; line < 8; line += 1) burst(sound, pageStart + 0.1 + line * 0.14, { frequency: 1800, gain: 0.02, length: 0.08, pan: -0.8 });
      }
    };
    const printer = () => {
      const { printing: busy, night: dark } = now();
      if (busy || (!dark && Math.random() < 0.35)) printJob();
      later(busy ? random(12, 20) : random(60, 150), printer);
    };
    later(random(5, 20), printer);

    // The coffee grinder, by day.
    const grinder = () => {
      if (!now().night) {
        const at = context.currentTime + 0.1;
        for (let step = 0; step < 14; step += 1) burst(sound, at + step * 0.18, { frequency: random(900, 1400), gain: 0.015, length: 0.2, pan: 0.4, q: 0.8 });
      }
      later(random(90, 200), grinder);
    };
    later(random(30, 90), grinder);

    return () => {
      alive = false;
      timers.forEach((timer) => window.clearTimeout(timer));
      void context.close();
      engine.current = null;
    };
  }, [enabled]);

  // A soft two-note chime when another pull request is ready to merge.
  useEffect(() => {
    const current = engine.current;
    if (current && ready > lastReady.current) {
      const at = current.context.currentTime;
      tone(current, at, { frequency: 880, gain: 0.012, length: 1.2, attack: 0.02 });
      tone(current, at + 0.18, { frequency: 1320, gain: 0.012, length: 1.2, attack: 0.02 });
    }
    lastReady.current = ready;
  }, [ready]);
}
