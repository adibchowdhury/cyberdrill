import { categories, lessons, levels, type Lesson, type Level } from "@/lib/learn/catalog";

export type SortKey = "recommended" | "shortest" | "az";

export type CatalogQuery = {
  categories: string[];
  levels: Level[];
  q: string;
  sort: SortKey;
};

export const emptyQuery: CatalogQuery = {
  categories: [],
  levels: [],
  q: "",
  sort: "recommended",
};

const levelSlug: Record<Level, string> = {
  Beginner: "beginner",
  Intermediate: "intermediate",
  Advanced: "advanced",
};

const categoryOrder = categories.map((category) => category.slug);
const lessonOrder = new Map(lessons.map((lesson, index) => [lesson.slug, index]));

export function parseCatalogQuery(search: string): CatalogQuery {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const selectedCategories = new Set(
    params
      .getAll("category")
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter(Boolean),
  );
  const selectedLevels = new Set(
    params
      .getAll("level")
      .flatMap((value) => value.split(","))
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  );
  const sortRaw = params.get("sort");
  const sort: SortKey = sortRaw === "shortest" || sortRaw === "az" ? sortRaw : "recommended";

  return {
    categories: categoryOrder.filter((slug) => selectedCategories.has(slug)),
    levels: levels.filter((level) => selectedLevels.has(levelSlug[level])),
    q: (params.get("q") ?? "").trim(),
    sort,
  };
}

export function catalogHref(query: CatalogQuery) {
  const params = new URLSearchParams();
  if (query.categories.length > 0) params.set("category", query.categories.join(","));
  if (query.levels.length > 0) params.set("level", query.levels.map((level) => levelSlug[level]).join(","));
  const q = query.q.trim();
  if (q) params.set("q", q);
  if (query.sort === "shortest") params.set("sort", "shortest");
  if (query.sort === "az") params.set("sort", "az");
  const search = params.toString();
  return search ? `/learn?${search}` : "/learn";
}

export function hasActiveFilters(query: CatalogQuery) {
  return query.categories.length > 0 || query.levels.length > 0 || query.q.trim().length > 0;
}

export function activeFilterCount(query: CatalogQuery) {
  return query.categories.length + query.levels.length + (query.q.trim() ? 1 : 0);
}

function matchesQuery(lesson: Lesson, query: CatalogQuery, ignore?: "category" | "level") {
  const q = query.q.trim().toLowerCase();
  if (q && !`${lesson.title} ${lesson.description}`.toLowerCase().includes(q)) return false;
  if (ignore !== "category" && query.categories.length > 0 && !query.categories.includes(lesson.category)) return false;
  if (ignore !== "level" && query.levels.length > 0 && !query.levels.includes(lesson.level)) return false;
  return true;
}

export function filterLessons(query: CatalogQuery, ignore?: "category" | "level") {
  return lessons.filter((lesson) => matchesQuery(lesson, query, ignore));
}

export function sortLessons(list: Lesson[], sort: SortKey) {
  if (sort === "recommended") return list;
  const copy = [...list];
  if (sort === "shortest") {
    copy.sort((a, b) => a.minutes - b.minutes || (lessonOrder.get(a.slug) ?? 0) - (lessonOrder.get(b.slug) ?? 0));
    return copy;
  }
  copy.sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }) || a.slug.localeCompare(b.slug));
  return copy;
}

export function visibleLessons(query: CatalogQuery) {
  return sortLessons(filterLessons(query), query.sort);
}

export function filterCounts(query: CatalogQuery) {
  const categoryBase = filterLessons(query, "category");
  const levelBase = filterLessons(query, "level");
  const categoryCounts: Record<string, number> = {};
  for (const category of categories) {
    categoryCounts[category.slug] = categoryBase.filter((lesson) => lesson.category === category.slug).length;
  }
  const levelCounts = {} as Record<Level, number>;
  for (const level of levels) {
    levelCounts[level] = levelBase.filter((lesson) => lesson.level === level).length;
  }
  return { categories: categoryCounts, levels: levelCounts };
}
