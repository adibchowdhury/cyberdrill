"use client";

import { Play } from "lucide-react";
import { DEFAULT_SOUNDS, SOUNDS, type SoundChoices, type SoundGroup, type SoundId } from "@/components/hq/hq-sound";

const GROUPS: SoundGroup[] = ["In the office", "Outside"];

/** A switch for every sound the office makes, a play button to hear each one, and the volume. */
export function SoundPanel({
  enabled,
  choices,
  volume,
  onToggle,
  onChoose,
  onVolume,
  onPreview,
  onReset,
}: {
  enabled: boolean;
  choices: SoundChoices;
  volume: number;
  onToggle: () => void;
  onChoose: (id: SoundId, on: boolean) => void;
  onVolume: (volume: number) => void;
  onPreview: (id: SoundId) => void;
  onReset: () => void;
}) {
  const defaults = SOUNDS.every((sound) => choices[sound.id] === DEFAULT_SOUNDS[sound.id]) && volume === 1;
  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div className="flex items-center gap-2">
        <span className="font-semibold">Sounds</span>
        <Switch on={enabled} onChange={onToggle} label="All office sound" />
        <span className="text-muted">{enabled ? "On" : "Off"}</span>
        <button
          type="button"
          onClick={onReset}
          disabled={defaults}
          className="ml-auto rounded-md border border-line px-2 py-0.5 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40"
        >
          Reset
        </button>
      </div>
      <label className="flex items-center gap-2">
        <span className="w-12 text-muted">Volume</span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(volume * 100)}
          onChange={(event) => onVolume(Number(event.target.value) / 100)}
          className="min-w-0 flex-1 accent-amber-400"
        />
        <span className="w-8 text-right tabular-nums text-muted">{Math.round(volume * 100)}%</span>
      </label>
      <div className="max-h-[45vh] space-y-3 overflow-y-auto pr-1">
        {GROUPS.map((group) => (
          <div key={group}>
            <p className="mb-1 text-[10px] font-semibold tracking-wide text-muted uppercase">{group}</p>
            <ul className="space-y-1">
              {SOUNDS.filter((sound) => sound.group === group).map((sound) => (
                <li key={sound.id} className="flex items-center gap-2">
                  <Switch on={choices[sound.id]} onChange={() => onChoose(sound.id, !choices[sound.id])} label={sound.label} />
                  <span className="min-w-0 flex-1">
                    <span className={choices[sound.id] ? "" : "text-muted"}>{sound.label}</span>
                    <span className="block truncate text-[10px] text-muted">{sound.when}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onPreview(sound.id)}
                    aria-label={`Play the ${sound.label.toLowerCase()} sound once`}
                    title="Play once"
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Play className="h-3 w-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onChange}
      className={`relative h-4 w-7 shrink-0 rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 ${
        on ? "bg-accent" : "bg-line"
      }`}
    >
      <span className={`absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform ${on ? "translate-x-3" : ""}`} />
    </button>
  );
}
