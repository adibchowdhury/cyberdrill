"use client";

import { Check } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import type { NoticePrefs } from "@/lib/notices/notices";
import { readPrefs, savePrefs, subscribeNotices } from "@/lib/notices/store";
import { whenProgressReady } from "@/lib/progress/account";
import { readTheme, setTheme, subscribeTheme, type ThemeChoice } from "@/lib/theme";

const themes: { id: ThemeChoice; label: string; back: string; bar: string }[] = [
  { id: "dark", label: "Dark", back: "#080d18", bar: "#263145" },
  { id: "light", label: "Light", back: "#f2f5fa", bar: "#cbd5e3" },
  { id: "system", label: "Match device", back: "linear-gradient(90deg, #080d18 50%, #f2f5fa 50%)", bar: "#7b8798" },
];

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => null);
  const name = useId();
  return (
    <fieldset>
      <legend className="sr-only">Appearance</legend>
      <div className="grid grid-cols-3 gap-3">
        {themes.map((option) => (
          <label key={option.id} className={`cursor-pointer overflow-hidden rounded-xl border-2 has-focus-visible:ring-2 has-focus-visible:ring-accent has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-surface ${theme === option.id ? "border-primary" : "border-edge hover:border-edge-strong"}`}>
            <input type="radio" name={name} value={option.id} checked={theme === option.id} onChange={() => setTheme(option.id)} className="sr-only" />
            <span className="flex h-13 gap-1.5 p-2.5" style={{ background: option.back }} aria-hidden="true">
              <span className="w-1/4 rounded bg-primary" />
              <span className="flex-1 rounded" style={{ background: option.bar }} />
            </span>
            <span className="flex min-h-11 items-center justify-between gap-1 border-t border-edge px-3 py-1.5 text-sm leading-tight font-semibold">
              {option.label}
              {theme === option.id ? <Check className="h-4 w-4 shrink-0 text-accent max-sm:hidden" aria-hidden="true" /> : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Switch({ label, detail, on, onChange }: { label: string; detail: string; on: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-5 border-line py-3.5 not-last:border-b last:pb-0">
      <div>
        <p id={id} className="text-sm font-semibold">
          {label}
        </p>
        <p id={`${id}-detail`} className="mt-0.5 text-sm text-muted">
          {detail}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        aria-describedby={`${id}-detail`}
        onClick={() => onChange(!on)}
        className={`relative h-7 w-12 shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface motion-safe:transition-colors ${on ? "bg-primary shadow-[inset_0_2px_0_#163e9c]" : "bg-edge-strong"}`}
      >
        <span className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow-[0_2px_0_rgb(15_23_42/35%)] motion-safe:transition-transform ${on ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}

/** What the bell in the top bar shows. The site sends no emails about these. */
export function NoticeSettings() {
  const [prefs, setPrefs] = useState<NoticePrefs>({ progress: true, news: true });

  useEffect(() => {
    const load = () => setPrefs(readPrefs());
    load();
    void whenProgressReady().then(load);
    return subscribeNotices(load);
  }, []);

  return (
    <div className="mt-1.5">
      <Switch label="Your progress" detail="What you finish, and projects you left open" on={prefs.progress} onChange={(progress) => savePrefs({ ...prefs, progress })} />
      <Switch label="New on HackLynx" detail="New lessons, projects and features" on={prefs.news} onChange={(news) => savePrefs({ ...prefs, news })} />
    </div>
  );
}
