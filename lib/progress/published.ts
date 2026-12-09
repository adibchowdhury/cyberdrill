import { getCurriculum, lessonPath } from "@/lib/path/data";
import { lessonStorageKey } from "@/lib/path/keys";
import { lessonContentKeys } from "@/lib/path/lessons";
import type { PublishedLesson } from "@/lib/progress/lesson-types";

export type { PublishedLesson };

export function publishedLessons(pathSlug: string): PublishedLesson[] {
  const curriculum = getCurriculum(pathSlug);
  if (!curriculum) return [];
  const keys = new Set(lessonContentKeys(pathSlug));
  const lessons: PublishedLesson[] = [];
  for (const phase of curriculum.phases) {
    for (const pathModule of phase.modules) {
      for (const lesson of pathModule.project.lessons) {
        const key = lessonStorageKey(pathSlug, pathModule.number, lesson.number);
        if (!keys.has(key)) continue;
        lessons.push({
          key,
          href: lessonPath(pathSlug, phase.slug, pathModule.slug, lesson.slug),
          label: `Lesson ${lesson.number}: ${lesson.title}`,
          pathSlug,
          moduleNumber: pathModule.number,
          lessonNumber: lesson.number,
          moduleTitle: pathModule.title,
          phaseNumber: phase.number,
          phaseTitle: phase.title,
          phaseSlug: phase.slug,
        });
      }
    }
  }
  return lessons;
}

