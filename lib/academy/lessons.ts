import fs from "node:fs";
import path from "node:path";
import { academy } from "@/lib/academy/data";
import { lessonStorageKey } from "@/lib/path/keys";

const lessonHeading = /^## Lesson (\d+):\s*(.+)\s*$/;

function moduleByNumber(moduleNumber: number) {
  for (const stage of academy.stages) {
    const pathModule = stage.modules.find((item) => item.number === moduleNumber);
    if (pathModule) return pathModule;
  }
  return null;
}

function splitModule(source: string) {
  const intro: string[] = [];
  const lessons: { number: number; title: string; lines: string[] }[] = [];
  let current: { number: number; title: string; lines: string[] } | null = null;

  for (const line of source.split(/\r?\n/)) {
    if (/^#\s+Module\s+\d+:/.test(line)) continue;
    const heading = lessonHeading.exec(line);
    if (heading) {
      current = { number: Number(heading[1]), title: heading[2].trim(), lines: [] };
      lessons.push(current);
      continue;
    }
    if (current) current.lines.push(line);
    else intro.push(line);
  }

  return {
    intro: intro.join("\n").trim(),
    lessons: lessons.map((lesson) => ({
      number: lesson.number,
      title: lesson.title,
      markdown: lesson.lines.join("\n").trim(),
    })),
  };
}

function contentDirectory() {
  return path.join(process.cwd(), "content", "lessons", academy.slug);
}

function loadLessons() {
  const loaded = new Map<string, string>();
  const introductions = new Map<string, string>();
  const directory = contentDirectory();
  if (!fs.existsSync(directory)) return { loaded, introductions };

  for (const file of fs.readdirSync(directory)) {
    if (!file.endsWith(".md")) continue;
    const numberPrefix = /^(\d+)-/.exec(file);
    if (!numberPrefix) continue;
    const moduleNumber = Number(numberPrefix[1]);
    const pathModule = moduleByNumber(moduleNumber);
    if (!pathModule) continue;
    const split = splitModule(fs.readFileSync(path.join(directory, file), "utf8"));
    if (split.intro) introductions.set(lessonStorageKey(academy.slug, moduleNumber, 0), split.intro);
    for (const lesson of split.lessons) {
      const match = pathModule.lessons.find((item) => item.number === lesson.number);
      if (!match) continue;
      loaded.set(lessonStorageKey(academy.slug, moduleNumber, lesson.number), lesson.markdown);
    }
  }

  return { loaded, introductions };
}

function contentStamp() {
  const directory = contentDirectory();
  if (!fs.existsSync(directory)) return `${academy.slug}:missing`;
  const names = fs
    .readdirSync(directory)
    .filter((file) => file.endsWith(".md"))
    .sort();
  return `${academy.slug}:${fs.statSync(directory).mtimeMs}:${names.join(",")}`;
}

type Cache = { stamp: string; loaded: Map<string, string>; introductions: Map<string, string> };

let cache: Cache | null = null;

function lessonCache() {
  const stamp = contentStamp();
  if (cache?.stamp === stamp) return cache;
  cache = { stamp, ...loadLessons() };
  return cache;
}

export function hasAcademyLesson(moduleNumber: number, lessonNumber: number) {
  return lessonCache().loaded.has(lessonStorageKey(academy.slug, moduleNumber, lessonNumber));
}

export function getAcademyLessonMarkdown(moduleNumber: number, lessonNumber: number) {
  return lessonCache().loaded.get(lessonStorageKey(academy.slug, moduleNumber, lessonNumber)) ?? null;
}

export function getAcademyIntroduction(moduleNumber: number) {
  return lessonCache().introductions.get(lessonStorageKey(academy.slug, moduleNumber, 0)) ?? null;
}
