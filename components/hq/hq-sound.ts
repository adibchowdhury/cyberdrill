"use client";

import { useCallback, useEffect, useRef } from "react";

/** Every sound the office can make, each with its own switch in the sound panel. */
export type SoundId =
  | "typing"
  | "printer"
  | "phone"
  | "grinder"
  | "snoring"
  | "chime"
  | "photocopier"
  | "fax"
  | "water"
  | "elevator"
  | "microwave"
  | "clock"
  | "rain"
  | "crickets"
  | "owl"
  | "birds"
  | "frogs";

export type SoundGroup = "In the office" | "Outside";

/** The sound panel's list. `on` is the default: the sounds the office always had are on, the newer ones off. */
export const SOUNDS: { id: SoundId; label: string; when: string; group: SoundGroup; on: boolean }[] = [
  { id: "typing", label: "Keyboards and mice", when: "Whoever is working", group: "In the office", on: true },
  { id: "printer", label: "Printer", when: "Daily report, and now and then by day", group: "In the office", on: true },
  { id: "phone", label: "Phones ringing", when: "Daytime", group: "In the office", on: true },
  { id: "grinder", label: "Coffee grinder", when: "Daytime", group: "In the office", on: true },
  { id: "snoring", label: "Snoring", when: "Night, agents asleep", group: "In the office", on: true },
  { id: "chime", label: "Ready-to-merge chime", when: "A pull request is ready", group: "In the office", on: true },
  { id: "photocopier", label: "Photocopier", when: "Daytime", group: "In the office", on: false },
  { id: "fax", label: "Fax machine", when: "Daytime", group: "In the office", on: false },
  { id: "water", label: "Water cooler", when: "Daytime", group: "In the office", on: false },
  { id: "elevator", label: "Elevator ding", when: "Daytime", group: "In the office", on: false },
  { id: "microwave", label: "Microwave", when: "Daytime", group: "In the office", on: false },
  { id: "clock", label: "Wall clock ticking", when: "Always", group: "In the office", on: false },
  { id: "rain", label: "Rain", when: "When it rains in Arlington", group: "Outside", on: true },
  { id: "crickets", label: "Crickets", when: "Night", group: "Outside", on: true },
  { id: "owl", label: "Owl", when: "Night", group: "Outside", on: true },
  { id: "birds", label: "Birds", when: "Daytime", group: "Outside", on: false },
  { id: "frogs", label: "Frogs", when: "Night", group: "Outside", on: false },
];

export type SoundChoices = Record<SoundId, boolean>;

export const DEFAULT_SOUNDS = Object.fromEntries(SOUNDS.map((sound) => [sound.id, sound.on])) as SoundChoices;

const CHOICES_KEY = "hq-sound-choices";

/** The owner's saved switches and volume, falling back to the defaults for anything not saved. */
export function loadSoundChoices(): { choices: SoundChoices; volume: number } {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CHOICES_KEY) ?? "{}") as { choices?: Partial<SoundChoices>; volume?: number };
    const choices = { ...DEFAULT_SOUNDS };
    for (const sound of SOUNDS) if (typeof saved.choices?.[sound.id] === "boolean") choices[sound.id] = saved.choices[sound.id]!;
    const volume = typeof saved.volume === "number" ? Math.min(1, Math.max(0, saved.volume)) : 1;
    return { choices, volume };
  } catch {
    return { choices: { ...DEFAULT_SOUNDS }, volume: 1 };
  }
}

export function saveSoundChoices(choices: SoundChoices, volume: number) {
  try {
    window.localStorage.setItem(CHOICES_KEY, JSON.stringify({ choices, volume }));
  } catch {
    // Private browsing or full storage: the switches still work for this visit.
  }
}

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
  /** Which sounds are switched on. */
  choices: SoundChoices;
  /** 0 to 1. */
  volume: number;
};

type Engine = {
  context: AudioContext;
  master: GainNode;
  white: AudioBuffer;
  rain: GainNode;
  /** Plays one of each sound now, for the panel's preview buttons. */
  play: Record<SoundId, () => void>;
};

/** Full volume on the panel's slider. */
const MASTER = 0.9;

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
function bedLevels({ raining, choices }: Settings) {
  return { rain: choices.rain ? raining * 0.06 : 0 };
}

/** Noise through a filter that slides from one pitch to another: a scan bar, a modem's hiss. */
function sweep(base: Base, at: number, options: { from: number; to: number; length: number; gain: number; q?: number; pan?: number }) {
  const { context, master, white } = base;
  const source = context.createBufferSource();
  source.buffer = white;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = options.q ?? 2;
  filter.frequency.setValueAtTime(options.from, at);
  filter.frequency.exponentialRampToValueAtTime(options.to, at + options.length);
  const gain = context.createGain();
  const level = Math.min(1, options.gain * LOUD);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.05);
  gain.gain.setValueAtTime(level, at + options.length - 0.1);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + options.length);
  const pan = context.createStereoPanner();
  pan.pan.value = options.pan ?? 0;
  source.connect(filter).connect(gain).connect(pan).connect(master);
  source.start(at, Math.random() * 1.5);
  source.stop(at + options.length + 0.05);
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
  options: {
    frequency: number;
    end?: number;
    gain: number;
    length: number;
    attack?: number;
    type?: OscillatorType;
    pan?: number;
    lowpass?: number;
    /** Stay at full level until just before the end (a motor's hum), instead of fading the whole way. */
    hold?: boolean;
  },
) {
  const { context, master } = base;
  const oscillator = context.createOscillator();
  oscillator.type = options.type ?? "sine";
  oscillator.frequency.setValueAtTime(options.frequency, at);
  if (options.end) oscillator.frequency.linearRampToValueAtTime(options.end, at + options.length);
  const gain = context.createGain();
  const attack = options.attack ?? 0.005;
  const level = Math.min(1, options.gain * LOUD);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + attack);
  if (options.hold) gain.gain.setValueAtTime(level, Math.max(at + attack, at + options.length - 0.25));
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
 * The office's sound, generated in the browser (only the typing is a recording). By day: phones
 * ringing now and then, the printer and the coffee grinder. At night: crickets, the odd owl and
 * agents snoring at their desks. Whoever is working is heard typing and clicking. Rain when it
 * rains, and a chime when a pull request becomes ready to merge. Each sound has its own switch in
 * the sound panel. Off until the owner turns it on. Returns a function that plays one of a sound
 * now, for the panel's preview buttons.
 */
export function useHqSound({ enabled, ready, typing, night, sleeping, raining, printing, choices, volume }: Settings & { enabled: boolean; ready: number }) {
  const engine = useRef<Engine | null>(null);
  const latest = useRef<Settings>({ typing, night, sleeping, raining, printing, choices, volume });
  const lastReady = useRef(ready);
  /** A preview asked for while the sound was still off: played as soon as it is on. */
  const pending = useRef<SoundId | null>(null);

  useEffect(() => {
    latest.current = { typing, night, sleeping, raining, printing, choices, volume };
    const current = engine.current;
    if (!current) return;
    current.rain.gain.setTargetAtTime(bedLevels(latest.current).rain, current.context.currentTime, 1);
    current.master.gain.setTargetAtTime(MASTER * volume, current.context.currentTime, 0.05);
  }, [typing, night, sleeping, raining, printing, choices, volume]);

  useEffect(() => {
    if (!enabled) return;
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = MASTER * latest.current.volume;
    // A gentle limiter, so a phone ring over typing over rain never gets harsh.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 8;
    limiter.ratio.value = 6;
    master.connect(limiter).connect(context.destination);
    // Started by a click, but some browsers still start audio paused.
    void context.resume();
    const base: Base = { context, master, ...buffers(context) };
    const rain = bed(base, base.white, "bandpass", 1300, 0.6);
    rain.gain.value = bedLevels(latest.current).rain;
    // A soft blip so it is clear the sound came on.
    tone(base, context.currentTime + 0.05, { frequency: 660, gain: 0.006, length: 0.25, attack: 0.01 });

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
    const on = (id: SoundId) => latest.current.choices[id];
    const soon = (delay = 0.1) => context.currentTime + delay;

    // The real keyboard recording, once it has loaded. Until then (or if it cannot load), keys are synthesized.
    let recording: Typing | null = null;
    void loadTyping(context).then((loaded) => {
      recording = loaded;
    });

    /** One burst of typing from one desk; returns when it ends. */
    const typeOnce = (pan: number) => {
      if (recording) {
        const at = soon(0.05);
        // Further from the middle is further away, so a little quieter.
        return at + typeBurst(base, recording, at, pan, random(0.22, 0.32) * (1 - Math.abs(pan) * 0.3));
      }
      let at = soon(0.05);
      const keys = Math.round(random(3, 14));
      for (let key = 0; key < keys; key += 1) {
        const space = Math.random() < 0.15;
        burst(base, at, {
          frequency: space ? random(1300, 1700) : random(2600, 4200),
          gain: space ? 0.05 : random(0.025, 0.045),
          length: space ? 0.05 : 0.03,
          pan,
          q: 1.5,
        });
        at += random(0.07, 0.16);
      }
      if (Math.random() < 0.45) {
        // A mouse click: button down, button up, sometimes a double click.
        const click = at + random(0.3, 0.9);
        burst(base, click, { frequency: 5200, type: "highpass", gain: 0.05, length: 0.012, pan });
        burst(base, click + 0.09, { frequency: 4800, type: "highpass", gain: 0.035, length: 0.01, pan });
        if (Math.random() < 0.3) burst(base, click + 0.25, { frequency: 5200, type: "highpass", gain: 0.05, length: 0.012, pan });
      }
      return at;
    };

    /** A train of chirps from one far-off cricket; returns when it ends. */
    const chirpTrain = (pitch: number, pan: number) => {
      let at = soon(0.05);
      const chirps = Math.round(random(3, 7));
      for (let chirp = 0; chirp < chirps; chirp += 1) {
        for (let pulse = 0; pulse < 3; pulse += 1) {
          tone(base, at + pulse * 0.045, { frequency: pitch, gain: random(0.0012, 0.0024), length: 0.035, attack: 0.012, pan });
        }
        at += random(0.55, 0.85);
      }
      return at;
    };

    const snoreRun = () => {
      const at = soon();
      const pan = random(-0.7, 0.7);
      const run = Math.round(random(2, 4));
      for (let breath = 0; breath < run; breath += 1) snore(base, at + breath * random(3.6, 4.4), pan);
    };

    const hoot = () => {
      const at = soon();
      const pan = random(-0.8, 0.8);
      tone(base, at, { frequency: 410, end: 380, gain: 0.03, length: 0.35, attack: 0.08, pan, lowpass: 900 });
      tone(base, at + 0.55, { frequency: 400, end: 360, gain: 0.025, length: 0.5, attack: 0.1, pan, lowpass: 900 });
    };

    // The classic double ring, twice.
    const ring = () => {
      const pan = random(-0.9, 0.9);
      let at = soon();
      for (let round = 0; round < 2; round += 1) {
        for (const offset of [0, 0.6]) {
          tone(base, at + offset, { frequency: 440, gain: 0.012, length: 0.4, attack: 0.01, pan, lowpass: 2500 });
          tone(base, at + offset, { frequency: 480, gain: 0.012, length: 0.4, attack: 0.01, pan, lowpass: 2500 });
        }
        at += 3;
      }
    };

    // A whir and the rhythm of lines, a few pages.
    const printJob = () => {
      const at = soon();
      const pages = Math.round(random(2, 5));
      for (let page = 0; page < pages; page += 1) {
        const pageStart = at + page * 1.6;
        tone(base, pageStart, { frequency: 95, gain: 0.015, length: 1.3, attack: 0.1, type: "sawtooth", pan: -0.8, lowpass: 400 });
        for (let line = 0; line < 8; line += 1) burst(base, pageStart + 0.1 + line * 0.14, { frequency: 1800, gain: 0.02, length: 0.08, pan: -0.8 });
      }
    };

    const grind = () => {
      const at = soon();
      for (let step = 0; step < 14; step += 1) burst(base, at + step * 0.18, { frequency: random(900, 1400), gain: 0.015, length: 0.2, pan: 0.4, q: 0.8 });
    };

    const chime = () => {
      const at = soon(0);
      tone(base, at, { frequency: 880, gain: 0.012, length: 1.2, attack: 0.02 });
      tone(base, at + 0.18, { frequency: 1320, gain: 0.012, length: 1.2, attack: 0.02 });
    };

    // The photocopier: the motor spins up, the scan bar sweeps across and back for each copy, and the page drops out.
    const copy = () => {
      const at = soon();
      const copies = Math.round(random(2, 5));
      const pan = 0.7;
      tone(base, at, { frequency: 110, gain: 0.01, length: copies * 2.2 + 0.8, attack: 0.4, type: "sawtooth", pan, lowpass: 320, hold: true });
      for (let page = 0; page < copies; page += 1) {
        const start = at + 0.4 + page * 2.2;
        sweep(base, start, { from: 600, to: 2200, length: 1.1, gain: 0.01, q: 3, pan });
        sweep(base, start + 1.15, { from: 2200, to: 700, length: 0.45, gain: 0.005, q: 3, pan });
        burst(base, start + 1.8, { frequency: 260, type: "lowpass", gain: 0.03, length: 0.12, pan });
      }
    };

    // The fax machine: the calling beep, the answering tone, the modem's warble, then the page feeding out.
    const fax = () => {
      const at = soon();
      const pan = -0.5;
      tone(base, at, { frequency: 1100, gain: 0.005, length: 0.5, attack: 0.01, pan, lowpass: 3000, hold: true });
      tone(base, at + 1.3, { frequency: 2100, gain: 0.004, length: 1.6, attack: 0.01, pan, lowpass: 3000, hold: true });
      const PITCHES = [1200, 1650, 1850, 2100, 2400];
      for (let step = 0; step < 36; step += 1) {
        tone(base, at + 3.2 + step * 0.065, { frequency: PITCHES[Math.floor(Math.random() * PITCHES.length)], gain: 0.0025, length: 0.06, attack: 0.003, type: "square", pan, lowpass: 2600 });
      }
      sweep(base, at + 3.2, { from: 1600, to: 2000, length: 2.4, gain: 0.003, q: 1.5, pan });
      tone(base, at + 6, { frequency: 140, gain: 0.01, length: 3, attack: 0.2, type: "sawtooth", pan, lowpass: 400, hold: true });
      for (let line = 0; line < 16; line += 1) burst(base, at + 6.1 + line * 0.18, { frequency: 1500, gain: 0.012, length: 0.07, pan });
    };

    // The water cooler: the tap clicks and the bottle glugs.
    const glug = () => {
      let at = soon();
      const pan = 0.3;
      burst(base, at, { frequency: 3000, type: "highpass", gain: 0.02, length: 0.015, pan });
      at += 0.2;
      const glugs = Math.round(random(4, 8));
      for (let bubble = 0; bubble < glugs; bubble += 1) {
        tone(base, at, { frequency: random(140, 200), end: random(320, 480), gain: 0.02, length: 0.09, attack: 0.01, pan, lowpass: 900 });
        at += random(0.12, 0.22);
      }
    };

    // The elevator arriving: one ding going up, two notes going down.
    const ding = () => {
      const at = soon();
      const pan = random(-0.6, 0.6);
      tone(base, at, { frequency: 1046, gain: 0.008, length: 1.8, attack: 0.005, pan });
      tone(base, at, { frequency: 2093, gain: 0.002, length: 1, attack: 0.005, pan });
      if (Math.random() < 0.5) tone(base, at + 0.45, { frequency: 880, gain: 0.008, length: 1.8, attack: 0.005, pan });
    };

    // The microwave: a hum while it heats, then three beeps.
    const microwave = () => {
      const at = soon();
      const pan = -0.3;
      const heat = random(5, 9);
      tone(base, at, { frequency: 120, gain: 0.006, length: heat, attack: 0.2, type: "sawtooth", pan, lowpass: 300, hold: true });
      for (let beep = 0; beep < 3; beep += 1) {
        tone(base, at + heat + 0.3 + beep * 0.35, { frequency: 2000, gain: 0.003, length: 0.18, attack: 0.005, type: "square", pan, lowpass: 3500, hold: true });
      }
    };

    // The wall clock: ten seconds of tick-tock at a time, scheduled ahead so it stays even.
    let nextTick = 0;
    const tickTen = (from: number) => {
      for (let second = 0; second < 10; second += 1) {
        const tock = second % 2 === 1;
        burst(base, from + second, { frequency: tock ? 2600 : 3200, type: "highpass", gain: 0.006, length: 0.015, pan: -0.2 });
      }
      return from + 10;
    };

    // Birds outside: a trill, a two-note whistle or a run of chirps, from somewhere in the trees.
    const birdsong = () => {
      let at = soon();
      const pan = random(-0.9, 0.9);
      const gain = random(0.003, 0.006);
      const kind = Math.floor(random(0, 3));
      if (kind === 0) {
        const notes = Math.round(random(6, 12));
        const pitch = random(3800, 4500);
        for (let note = 0; note < notes; note += 1) {
          tone(base, at, { frequency: pitch, end: pitch + random(-300, 300), gain, length: 0.05, attack: 0.008, pan, lowpass: 7000 });
          at += 0.07;
        }
      } else if (kind === 1) {
        tone(base, at, { frequency: 2600, end: 3400, gain, length: 0.25, attack: 0.02, pan, lowpass: 7000 });
        tone(base, at + 0.32, { frequency: 3400, end: 2400, gain, length: 0.3, attack: 0.02, pan, lowpass: 7000 });
      } else {
        const chirps = Math.round(random(3, 5));
        for (let chirp = 0; chirp < chirps; chirp += 1) {
          tone(base, at, { frequency: 3000, end: 5500, gain, length: 0.08, attack: 0.006, pan, lowpass: 7000 });
          at += 0.25;
        }
      }
    };

    // Frogs at night: a few ribbits, each a quick buzz of tiny pulses.
    const ribbits = () => {
      let at = soon();
      const pan = random(-0.85, 0.85);
      const count = Math.round(random(2, 5));
      for (let ribbit = 0; ribbit < count; ribbit += 1) {
        for (const offset of [0, 0.25]) {
          for (let pulse = 0; pulse < 6; pulse += 1) {
            tone(base, at + offset + pulse * 0.025, { frequency: random(180, 220), gain: 0.004, length: 0.03, attack: 0.003, type: "sawtooth", pan, lowpass: 800 });
          }
        }
        at += random(0.6, 1.1);
      }
    };

    const play: Record<SoundId, () => void> = {
      typing: () => void typeOnce(0),
      printer: printJob,
      phone: ring,
      grinder: grind,
      snoring: snoreRun,
      chime,
      photocopier: copy,
      fax,
      water: glug,
      elevator: ding,
      microwave,
      clock: () => void tickTen(soon(0.05)),
      // Four seconds of steady rain, whatever the weather.
      rain: () => {
        const at = context.currentTime;
        rain.gain.cancelScheduledValues(at);
        rain.gain.setTargetAtTime(0.06, at, 0.4);
        rain.gain.setTargetAtTime(bedLevels(latest.current).rain, at + 4, 0.6);
      },
      crickets: () => void chirpTrain(4300, 0),
      owl: hoot,
      birds: birdsong,
      frogs: ribbits,
    };
    engine.current = { ...base, rain, play };
    if (pending.current) {
      const id = pending.current;
      pending.current = null;
      later(0.3, play[id]);
    }

    // Keyboards: up to four people typing in bursts, each from its own side, with pauses between.
    const PANS = [-0.6, 0.5, -0.2, 0.8];
    const typist = (index: number) => {
      if (!on("typing") || index >= Math.min(4, now().typing)) return later(1.5, () => typist(index));
      const end = typeOnce(PANS[index]);
      later(end - context.currentTime + random(recording ? 0.4 : 0.5, recording ? 2.8 : 2.6), () => typist(index));
    };
    PANS.forEach((_, index) => later(random(0, 1.5), () => typist(index)));

    // Crickets at night, far off outside: two of them, faint and soft-edged, with long quiet gaps.
    const cricket = (pitch: number, pan: number) => {
      if (!now().night || !on("crickets")) return later(3, () => cricket(pitch, pan));
      const end = chirpTrain(pitch, pan);
      later(end - context.currentTime + random(4, 14), () => cricket(pitch, pan));
    };
    later(2, () => cricket(4100, -0.8));
    later(7, () => cricket(4600, 0.75));

    // At night, whoever is asleep in the office snores now and then: more sleepers, more often.
    const snorer = () => {
      const { night: isNight, sleeping: asleep } = now();
      if (isNight && asleep > 0 && on("snoring")) snoreRun();
      later(asleep > 0 ? random(18, 45) / Math.min(3, 1 + asleep / 6) : 6, snorer);
    };
    later(random(4, 12), snorer);

    /** A sound that plays now and then, when its switch is on and it is the right time of day. */
    const every = (id: SoundId, when: () => boolean, low: number, high: number, first: [number, number], chance = 1) => {
      const loop = () => {
        if (on(id) && when() && Math.random() < chance) play[id]();
        later(random(low, high), loop);
      };
      later(random(first[0], first[1]), loop);
    };
    const day = () => !now().night;
    const dark = () => now().night;

    every("owl", dark, 40, 100, [15, 40], 0.6);
    every("phone", day, 45, 120, [10, 40]);
    every("grinder", day, 90, 200, [30, 90]);
    every("photocopier", day, 70, 180, [8, 30]);
    every("fax", day, 150, 360, [20, 60]);
    every("water", day, 90, 240, [15, 50]);
    every("elevator", day, 60, 200, [10, 40]);
    every("microwave", day, 240, 480, [30, 90]);
    every("birds", day, 6, 25, [2, 8]);
    every("frogs", dark, 6, 20, [3, 10]);

    // The printer: when the report prints, and now and then by day.
    const printer = () => {
      const { printing: busy, night: isNight } = now();
      if (on("printer") && (busy || (!isNight && Math.random() < 0.35))) printJob();
      later(busy ? random(12, 20) : random(60, 150), printer);
    };
    later(random(5, 20), printer);

    // The wall clock keeps ten seconds scheduled ahead while it is on.
    const clock = () => {
      if (on("clock")) nextTick = tickTen(Math.max(nextTick, soon(0.05)));
      else nextTick = 0;
      later(nextTick ? nextTick - context.currentTime - 2 : 1, clock);
    };
    later(0.5, clock);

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
    if (current && ready > lastReady.current && latest.current.choices.chime) current.play.chime();
    lastReady.current = ready;
  }, [ready]);

  return useCallback((id: SoundId) => {
    if (engine.current) engine.current.play[id]();
    else pending.current = id;
  }, []);
}
