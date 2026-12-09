import { getCurriculum } from "@/lib/path/data";
import { hasLessonContent } from "@/lib/path/lessons";

export function curriculumStats(pathSlug: string) {
  const curriculum = getCurriculum(pathSlug);
  if (!curriculum) return { phases: 0, modules: 0, lessons: 0, published: 0 };
  let lessons = 0;
  let published = 0;
  for (const phase of curriculum.phases) {
    for (const pathModule of phase.modules) {
      for (const lesson of pathModule.project.lessons) {
        lessons += 1;
        if (hasLessonContent(pathSlug, pathModule.number, lesson.number)) published += 1;
      }
    }
  }
  return { phases: curriculum.phases.length, modules: curriculum.moduleCount, lessons, published };
}
