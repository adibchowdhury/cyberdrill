"use client";

import { useState } from "react";
import { lessonButton, lessonTitle } from "./styles";

export type CrashGroup = {
  id: string;
  label: string;
  effect: "process" | "system";
};

export type CrashItem = {
  id: string;
  label: string;
  group: string;
};

export function CrashSimulator({
  groups,
  items,
  processEndedLabel,
  processMessage,
  systemMessage,
  stopTitle,
  stopText,
  restartLabel = "Restart",
}: {
  groups: CrashGroup[];
  items: CrashItem[];
  processEndedLabel: string;
  processMessage: string;
  systemMessage: string;
  stopTitle: string;
  stopText: string;
  restartLabel?: string;
}) {
  const [ended, setEnded] = useState<string[]>([]);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [systemDown, setSystemDown] = useState(false);

  function reset() {
    setEnded([]);
    setShakingId(null);
    setSystemDown(false);
  }

  function crash(item: CrashItem) {
    const group = groups.find((entry) => entry.id === item.group);
    if (!group || ended.includes(item.id) || systemDown) return;
    if (group.effect === "system") {
      setSystemDown(true);
      return;
    }
    setEnded((current) => [...current, item.id]);
    setShakingId(item.id);
  }

  if (systemDown) {
    return (
      <section className="overflow-hidden rounded-xl border border-line" aria-label="Crash simulator">
        <div className="bg-[#0078d4] px-6 py-8 text-white">
          <p className="font-sans text-5xl leading-none">{stopTitle}</p>
          <p className="mt-4 text-base">{stopText}</p>
        </div>
        <div className="bg-surface px-5 py-4">
          <p className="text-sm leading-6 text-foreground" role="status">
            {systemMessage}
          </p>
          <button type="button" className={`${lessonButton} mt-4`} onClick={reset}>
            {restartLabel}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-4 min-[760px]:p-5" aria-label="Crash simulator">
      <div className="space-y-5">
        {groups.map((group) => (
          <div key={group.id}>
            <h2 className={lessonTitle}>{group.label}</h2>
            <ul className="mt-3 grid gap-3 min-[640px]:grid-cols-2">
              {items
                .filter((item) => item.group === group.id)
                .map((item) => {
                  const dead = ended.includes(item.id);
                  return (
                    <li key={item.id}>
                      <div
                        className={`flex min-h-28 flex-col justify-between rounded-lg border border-line bg-background px-3 py-3 ${
                          shakingId === item.id ? "lesson-shake" : ""
                        } ${dead ? "opacity-60 grayscale" : ""}`}
                        onAnimationEnd={() => {
                          if (shakingId === item.id) setShakingId(null);
                        }}
                      >
                        <p className="text-sm font-medium text-foreground">{item.label}</p>
                        {dead ? (
                          <p className="text-sm text-muted">{processEndedLabel}</p>
                        ) : (
                          <button type="button" className={`${lessonButton} mt-3 w-full`} onClick={() => crash(item)}>
                            Crash
                            <span className="sr-only"> {item.label}</span>
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </div>
      {ended.length > 0 ? (
        <p className="mt-4 text-sm leading-6 text-foreground" role="status">
          {processMessage}
        </p>
      ) : null}
    </section>
  );
}
