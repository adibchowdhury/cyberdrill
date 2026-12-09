"use client";

import { useEffect, useRef } from "react";
import { categories, levels, tracks, type Level } from "@/lib/learn/catalog";
import type { CatalogQuery } from "@/lib/learn/query";

const checkboxClass =
  "size-4 shrink-0 accent-primary outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function TrackCheckbox({
  id,
  checked,
  indeterminate,
  onChange,
  label,
}: {
  id: string;
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
      <input
        ref={ref}
        id={id}
        type="checkbox"
        className={checkboxClass}
        checked={checked}
        onChange={onChange}
      />
      {label}
    </label>
  );
}

export function LessonFilters({
  idPrefix,
  query,
  categoryCounts,
  levelCounts,
  onToggleCategory,
  onToggleTrack,
  onToggleLevel,
  onClear,
  showHeading = true,
}: {
  idPrefix: string;
  query: CatalogQuery;
  categoryCounts: Record<string, number>;
  levelCounts: Record<Level, number>;
  onToggleCategory: (slug: string) => void;
  onToggleTrack: (track: string) => void;
  onToggleLevel: (level: Level) => void;
  onClear: () => void;
  showHeading?: boolean;
}) {
  const active = query.categories.length > 0 || query.levels.length > 0 || query.q.trim().length > 0;

  return (
    <div>
      {showHeading ? (
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">Filters</h2>
          {active ? (
            <a
              href="/learn"
              onClick={(event) => {
                event.preventDefault();
                onClear();
              }}
              className="text-sm font-medium text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent"
            >
              Clear all
            </a>
          ) : null}
        </div>
      ) : null}
      <div className={showHeading ? "mt-5 space-y-6" : "space-y-6"}>
        {tracks.map((track) => {
          const trackCategories = categories.filter((category) => category.track === track.slug);
          const selected = trackCategories.filter((category) => query.categories.includes(category.slug)).length;
          const allSelected = selected === trackCategories.length;
          return (
            <fieldset key={track.slug}>
              <legend className="w-full">
                <TrackCheckbox
                  id={`${idPrefix}-track-${track.slug}`}
                  checked={allSelected}
                  indeterminate={selected > 0 && !allSelected}
                  onChange={() => onToggleTrack(track.slug)}
                  label={track.name}
                />
              </legend>
              <ul className="mt-2 space-y-1 ps-6">
                {trackCategories.map((category) => {
                  const count = categoryCounts[category.slug] ?? 0;
                  const inputId = `${idPrefix}-category-${category.slug}`;
                  return (
                    <li key={category.slug}>
                      <label htmlFor={inputId} className="flex cursor-pointer items-center gap-2 py-1 text-sm text-foreground">
                        <input
                          id={inputId}
                          type="checkbox"
                          className={checkboxClass}
                          checked={query.categories.includes(category.slug)}
                          onChange={() => onToggleCategory(category.slug)}
                        />
                        <span className="min-w-0 flex-1">{category.name}</span>
                        <span className="text-muted tabular-nums">{count}</span>
                        <span className="sr-only"> lessons</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          );
        })}
        <fieldset>
          <legend className="text-sm font-semibold text-foreground">Level</legend>
          <ul className="mt-2 space-y-1">
            {levels.map((level) => {
              const count = levelCounts[level] ?? 0;
              const inputId = `${idPrefix}-level-${level.toLowerCase()}`;
              return (
                <li key={level}>
                  <label htmlFor={inputId} className="flex cursor-pointer items-center gap-2 py-1 text-sm text-foreground">
                    <input
                      id={inputId}
                      type="checkbox"
                      className={checkboxClass}
                      checked={query.levels.includes(level)}
                      onChange={() => onToggleLevel(level)}
                    />
                    <span className="min-w-0 flex-1">{level}</span>
                    <span className="text-muted tabular-nums">{count}</span>
                    <span className="sr-only"> lessons</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </div>
    </div>
  );
}
