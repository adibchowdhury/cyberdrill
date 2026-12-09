import fs from "node:fs";
import path from "node:path";
import { getCurriculum, curriculumList } from "@/lib/path/data";
import { lessonStorageKey } from "@/lib/path/keys";

const lessonHeading = /^## Lesson (\d+):\s*(.+)\s*$/;

type LoadedLesson = {
  markdown: string;
};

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

function moduleByNumber(pathSlug: string, moduleNumber: number) {
  const curriculum = getCurriculum(pathSlug);
  if (!curriculum) return null;
  for (const phase of curriculum.phases) {
    const pathModule = phase.modules.find((item) => item.number === moduleNumber);
    if (pathModule) return pathModule;
  }
  return null;
}

function loadLessons() {
  const loaded = new Map<string, LoadedLesson>();
  const introductions = new Map<string, string>();

  for (const curriculum of curriculumList()) {
    const directory = path.join(process.cwd(), "content", "lessons", curriculum.slug);
    if (!fs.existsSync(directory)) continue;

    for (const file of fs.readdirSync(directory)) {
      if (!file.endsWith(".md")) continue;
      const numberPrefix = /^(\d+)-/.exec(file);
      if (!numberPrefix) {
        console.warn(`[lessons] ${curriculum.slug}/${file} does not start with a module number. Skipping.`);
        continue;
      }

      const moduleNumber = Number(numberPrefix[1]);
      const pathModule = moduleByNumber(curriculum.slug, moduleNumber);
      if (!pathModule) {
        console.warn(`[lessons] ${curriculum.slug}/${file} refers to module ${moduleNumber}, which is not in the curriculum. Skipping.`);
        continue;
      }

      const source = fs.readFileSync(path.join(directory, file), "utf8");
      const split = splitModule(source);
      if (split.intro) introductions.set(lessonStorageKey(curriculum.slug, moduleNumber, 0), split.intro);
      for (const lesson of split.lessons) {
        const curriculumLesson = pathModule.project.lessons.find((item) => item.number === lesson.number);
        if (!curriculumLesson) {
          console.warn(
            `[lessons] ${curriculum.slug} module ${moduleNumber} has no lesson ${lesson.number} in the curriculum (${file}). Skipping.`,
          );
          continue;
        }
        if (curriculumLesson.title !== lesson.title) {
          console.warn(
            `[lessons] ${curriculum.slug} module ${moduleNumber} lesson ${lesson.number} title differs. Markdown: "${lesson.title}". Curriculum: "${curriculumLesson.title}". Showing the curriculum title.`,
          );
        }
        loaded.set(lessonStorageKey(curriculum.slug, moduleNumber, lesson.number), { markdown: lesson.markdown });
      }
    }
  }

  return { loaded, introductions };
}

const { loaded: lessons, introductions } = loadLessons();

export function hasLessonContent(pathSlug: string, moduleNumber: number, lessonNumber: number) {
  return lessons.has(lessonStorageKey(pathSlug, moduleNumber, lessonNumber));
}

export function getLessonMarkdown(pathSlug: string, moduleNumber: number, lessonNumber: number) {
  return lessons.get(lessonStorageKey(pathSlug, moduleNumber, lessonNumber))?.markdown ?? null;
}

export function getModuleIntroduction(pathSlug: string, moduleNumber: number) {
  return introductions.get(lessonStorageKey(pathSlug, moduleNumber, 0)) ?? null;
}

export function lessonContentKeys(pathSlug?: string) {
  const keys = [...lessons.keys()];
  if (!pathSlug) return keys;
  const prefix = `${pathSlug}:`;
  return keys.filter((key) => key.startsWith(prefix));
}
