import { getCurriculum, lessonPath } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";

export function firstModuleLesson() {
  for (const path of learningPaths) {
    if (path.status !== "available") continue;
    const curriculum = getCurriculum(path.slug);
    const phase = curriculum?.phases[0];
    const pathModule = phase?.modules[0];
    const lesson = pathModule?.project.lessons[0];
    if (!curriculum || !phase || !pathModule || !lesson) continue;
    return {
      href: lessonPath(path.slug, phase.slug, pathModule.slug, lesson.slug),
      label: `Lesson ${lesson.number}: ${lesson.title}`,
    };
  }
  return null;
}
