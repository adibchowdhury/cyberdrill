"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { categories, type Level } from "@/lib/learn/catalog";
import {
  activeFilterCount,
  catalogHref,
  emptyQuery,
  filterCounts,
  hasActiveFilters,
  parseCatalogQuery,
  visibleLessons,
  type CatalogQuery,
} from "@/lib/learn/query";
import { CloseIcon } from "@/components/icons";
import { LessonCard } from "@/components/learn/lesson-card";
import { LessonFilters } from "@/components/learn/lesson-filters";

const categoryNames = new Map(categories.map((category) => [category.slug, category.name]));

function subscribeReady() {
  return () => {};
}

function clientReady() {
  return true;
}

function serverReady() {
  return false;
}

const controlClass =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function orderedCategories(selected: string[]) {
  const chosen = new Set(selected);
  return categories.map((category) => category.slug).filter((slug) => chosen.has(slug));
}

function CatalogView({
  query,
  draftQ,
  onDraftQ,
  onToggleCategory,
  onToggleTrack,
  onToggleLevel,
  onSort,
  onClear,
  searchRef,
}: {
  query: CatalogQuery;
  draftQ: string;
  onDraftQ: (value: string) => void;
  onToggleCategory: (slug: string) => void;
  onToggleTrack: (track: string) => void;
  onToggleLevel: (level: Level) => void;
  onSort: (sort: CatalogQuery["sort"]) => void;
  onClear: () => void;
  searchRef?: RefObject<HTMLInputElement | null>;
}) {
  const drawerTitleId = useId();
  const searchId = "learn-search";
  const sortId = "learn-sort";
  const drawerRef = useRef<HTMLDivElement>(null);
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const results = visibleLessons(query);
  const counts = filterCounts(query);
  const filterCount = activeFilterCount(query);
  const active = hasActiveFilters(query);

  useEffect(() => {
    if (!drawerOpen) return;
    const drawer = drawerRef.current;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
        filtersButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !drawer) return;
      const items = [...drawer.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])")];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    const media = window.matchMedia("(min-width: 1024px)");
    function onMedia() {
      if (media.matches) setDrawerOpen(false);
    }
    document.addEventListener("keydown", onKey);
    media.addEventListener("change", onMedia);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      media.removeEventListener("change", onMedia);
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen]);

  function closeDrawer(restoreFocus: boolean) {
    setDrawerOpen(false);
    if (restoreFocus) filtersButtonRef.current?.focus();
  }

  const filterProps = {
    query,
    categoryCounts: counts.categories,
    levelCounts: counts.levels,
    onToggleCategory,
    onToggleTrack,
    onToggleLevel,
    onClear,
  };

  return (
    <div className="mt-8 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="hidden lg:block">
        <div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto pb-8">
          <LessonFilters idPrefix="desktop" showHeading {...filterProps} />
        </div>
      </aside>
      <div className="min-w-0">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              ref={filtersButtonRef}
              type="button"
              className="inline-flex h-11 items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background lg:hidden"
              aria-expanded={drawerOpen}
              aria-controls={drawerOpen ? "learn-filters-drawer" : undefined}
              onClick={() => setDrawerOpen(true)}
            >
              Filters
              {filterCount > 0 ? (
                <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-md bg-accent/15 px-1.5 text-xs font-semibold text-accent">
                  {filterCount}
                </span>
              ) : null}
            </button>
            <p aria-live="polite" aria-atomic="true" className="text-sm text-muted">
              Showing {results.length} lessons
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="sm:w-64">
              <label htmlFor={searchId} className="sr-only">
                Search lessons
              </label>
              <input
                ref={searchRef}
                id={searchId}
                type="search"
                value={draftQ}
                placeholder="Search lessons"
                autoComplete="off"
                onChange={(event) => onDraftQ(event.target.value)}
                className={controlClass}
              />
            </div>
            <div className="sm:w-48">
              <label htmlFor={sortId} className="sr-only">
                Sort lessons
              </label>
              <select
                id={sortId}
                value={query.sort}
                onChange={(event) => onSort(event.target.value as CatalogQuery["sort"])}
                className={controlClass}
              >
                <option value="recommended">Recommended</option>
                <option value="shortest">Shortest first</option>
                <option value="az">A-Z</option>
              </select>
            </div>
          </div>
        </div>
        {results.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-line bg-surface px-6 py-16 text-center">
            <p className="text-base text-foreground">No lessons match these filters.</p>
            <button
              type="button"
              onClick={onClear}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-foreground outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <h2 className="sr-only">Lessons</h2>
            <ul className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {results.map((lesson) => (
                <li key={lesson.slug} className="min-w-0">
                  <LessonCard lesson={lesson} categoryName={categoryNames.get(lesson.category) ?? lesson.category} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => closeDrawer(true)} />
          <div
            ref={drawerRef}
            id="learn-filters-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby={drawerTitleId}
            className="absolute inset-y-0 left-0 flex w-full max-w-sm flex-col border-r border-line bg-background shadow-md"
          >
            <div className="flex h-16 items-center justify-between gap-3 border-b border-line px-4">
              <h2 id={drawerTitleId} className="text-base font-semibold text-foreground">
                Filters
              </h2>
              <div className="flex items-center gap-3">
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
                <button
                  type="button"
                  autoFocus
                  onClick={() => closeDrawer(true)}
                  className="grid h-10 w-10 place-items-center rounded-lg outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <CloseIcon className="h-5 w-5" />
                  <span className="sr-only">Close</span>
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5">
              <LessonFilters idPrefix="drawer" showHeading={false} {...filterProps} />
            </div>
            <div className="border-t border-line p-4">
              <button
                type="button"
                onClick={() => closeDrawer(true)}
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Show {results.length} lessons
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function useCatalogController() {
  const router = useRouter();
  const params = useSearchParams();
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  const query = ready ? parseCatalogQuery(params.toString()) : emptyQuery;
  const [draft, setDraft] = useState<{ text: string; urlQ: string } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  if (draft && draft.urlQ !== query.q) setDraft(null);

  const draftQ = draft?.text ?? query.q;

  useEffect(() => {
    if (!draft || draft.text.trim() === query.q) return;
    const handle = window.setTimeout(() => {
      const trimmed = draft.text.trim();
      const current = parseCatalogQuery(window.location.search);
      const href = catalogHref({ ...current, q: trimmed });
      if (catalogHref(current) === href) return;
      router.replace(href, { scroll: false });
    }, 300);
    return () => window.clearTimeout(handle);
  }, [draft, query.q, router]);

  function commit(next: CatalogQuery) {
    const href = catalogHref(next);
    if (catalogHref(parseCatalogQuery(window.location.search)) === href) return;
    router.push(href, { scroll: false });
  }

  function baseQuery(): CatalogQuery {
    return {
      categories: query.categories,
      levels: query.levels,
      sort: query.sort,
      q: draftQ.trim(),
    };
  }

  return {
    query,
    draftQ,
    searchRef,
    onDraftQ: (value: string) => setDraft({ text: value, urlQ: query.q }),
    onToggleCategory: (slug: string) => {
      const selected = new Set(query.categories);
      if (selected.has(slug)) selected.delete(slug);
      else selected.add(slug);
      commit({ ...baseQuery(), categories: orderedCategories([...selected]) });
    },
    onToggleTrack: (track: string) => {
      const slugs = categories.filter((category) => category.track === track).map((category) => category.slug);
      const selected = new Set(query.categories);
      const allSelected = slugs.every((slug) => selected.has(slug));
      for (const slug of slugs) {
        if (allSelected) selected.delete(slug);
        else selected.add(slug);
      }
      commit({ ...baseQuery(), categories: orderedCategories([...selected]) });
    },
    onToggleLevel: (level: Level) => {
      const selected = query.levels.includes(level) ? query.levels.filter((item) => item !== level) : [...query.levels, level];
      const ordered = (["Beginner", "Intermediate", "Advanced"] as const).filter((item) => selected.includes(item));
      commit({ ...baseQuery(), levels: [...ordered] });
    },
    onSort: (sort: CatalogQuery["sort"]) => {
      commit({ ...baseQuery(), sort });
    },
    onClear: () => {
      setDraft({ text: "", urlQ: query.q });
      commit({ ...query, categories: [], levels: [], q: "" });
    },
  };
}

export function LessonCatalog() {
  const controller = useCatalogController();
  return <CatalogView {...controller} />;
}
