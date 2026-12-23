import { lessonContentKeys } from "@/lib/path/lessons";
import { curriculumLessons } from "@/lib/progress/curriculum-lessons";

/** Storage keys of curriculum lessons that have no text yet (usually none). Server only: it reads the lesson files. */
export function unpublishedLessonKeys(pathSlug: string): string[] {
  const written = new Set(lessonContentKeys(pathSlug));
  return curriculumLessons(pathSlug)
    .map((lesson) => lesson.key)
    .filter((key) => !written.has(key));
}
