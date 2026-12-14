"use client";

import { useEffect, useRef } from "react";

type Engine = {
  context: AudioContext;
  hum: GainNode;
  rain: GainNode;
  master: GainNode;
  noise: AudioBuffer;
  timer: number;
};

function noiseBuffer(context: AudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0;
  for (let index = 0; index < data.length; index += 1) {
    const white = Math.random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    data[index] = index % 2 ? white : brown * 3.5;
  }
  return buffer;
}

function loop(context: AudioContext, buffer: AudioBuffer, filter: BiquadFilterType, frequency: number, output: AudioNode) {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const shape = context.createBiquadFilter();
  shape.type = filter;
  shape.frequency.value = frequency;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(shape).connect(gain).connect(output);
  source.start();
  return gain;
}

/**
 * The office's sound, generated in the browser (no audio files): a low hum, keyboards while agents
 * work, rain when it rains, and a chime when a pull request becomes ready to merge. Off until the
 * owner turns it on.
 */
export function useHqSound({ enabled, typing, raining, ready }: { enabled: boolean; typing: number; raining: number; ready: number }) {
  const engine = useRef<Engine | null>(null);
  const settings = useRef({ typing, raining });
  const lastReady = useRef(ready);

  useEffect(() => {
    settings.current = { typing, raining };
    const current = engine.current;
    if (current) current.rain.gain.setTargetAtTime(raining * 0.12, current.context.currentTime, 0.5);
  }, [typing, raining]);

  useEffect(() => {
    if (!enabled) return;
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = 0.8;
    master.connect(context.destination);
    const noise = noiseBuffer(context);
    const hum = loop(context, noise, "lowpass", 180, master);
    hum.gain.setTargetAtTime(0.05, context.currentTime, 1);
    const rain = loop(context, noise, "bandpass", 1400, master);
    rain.gain.value = settings.current.raining * 0.12;
    // Keyboards: short clicks, more of them the more agents are typing.
    const timer = window.setInterval(() => {
      const busy = settings.current.typing;
      if (!busy || Math.random() > Math.min(0.85, 0.25 * busy)) return;
      const click = context.createBufferSource();
      click.buffer = noise;
      const shape = context.createBiquadFilter();
      shape.type = "highpass";
      shape.frequency.value = 2500;
      const gain = context.createGain();
      const start = context.currentTime;
      gain.gain.setValueAtTime(0.05, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.03);
      click.connect(shape).connect(gain).connect(master);
      click.start(start, Math.random(), 0.04);
    }, 85);
    engine.current = { context, hum, rain, master, noise, timer };
    return () => {
      window.clearInterval(timer);
      void context.close();
      engine.current = null;
    };
  }, [enabled]);

  // A soft two-note chime when another pull request is ready to merge.
  useEffect(() => {
    const current = engine.current;
    if (current && ready > lastReady.current) {
      const start = current.context.currentTime;
      [880, 1320].forEach((frequency, index) => {
        const tone = current.context.createOscillator();
        tone.frequency.value = frequency;
        const gain = current.context.createGain();
        gain.gain.setValueAtTime(0, start + index * 0.18);
        gain.gain.linearRampToValueAtTime(0.12, start + index * 0.18 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + index * 0.18 + 1.2);
        tone.connect(gain).connect(current.master);
        tone.start(start + index * 0.18);
        tone.stop(start + index * 0.18 + 1.3);
      });
    }
    lastReady.current = ready;
  }, [ready]);
}
