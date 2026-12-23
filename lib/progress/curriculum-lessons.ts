import { getCurriculum, lessonPath } from "@/lib/path/data";
import { lessonStorageKey } from "@/lib/path/keys";
import type { PublishedLesson } from "@/lib/progress/lesson-types";

/** Every lesson in a path's curriculum, in order, except the ones named in `unpublished`. Safe in the browser. */
export function curriculumLessons(pathSlug: string, unpublished: ReadonlySet<string> = new Set()): PublishedLesson[] {
  const lessons: PublishedLesson[] = [];
  for (const phase of getCurriculum(pathSlug)?.phases ?? []) {
    for (const pathModule of phase.modules) {
      for (const lesson of pathModule.project.lessons) {
        const key = lessonStorageKey(pathSlug, pathModule.number, lesson.number);
        if (unpublished.has(key)) continue;
        lessons.push({
          key,
          href: lessonPath(pathSlug, phase.slug, pathModule.slug, lesson.slug),
          label: `Lesson ${lesson.number}: ${lesson.title}`,
          title: lesson.title,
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
