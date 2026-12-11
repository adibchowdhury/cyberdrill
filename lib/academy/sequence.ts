import {
  academy,
  academyLessonPath,
  academyModulePath,
  interviewPath,
  visibleModules,
  type AcademyRole,
} from "@/lib/academy/data";
import { hasAcademyLesson } from "@/lib/academy/lessons";
import { withRole } from "@/lib/academy/role";
import type { SequenceNeighbor } from "@/lib/path/sequence";

type SequencePage = {
  href: string;
  label: string;
  stageNumber: number;
  stageTitle: string;
};

function buildSequence(role: AcademyRole) {
  const pages: SequencePage[] = [];
  for (const stage of academy.stages) {
    const place = { stageNumber: stage.number, stageTitle: stage.title };
    for (const pathModule of visibleModules(stage, role)) {
      pages.push({
        ...place,
        href: academyModulePath(stage.slug, pathModule.slug),
        label: `Module ${pathModule.number}: ${pathModule.title}`,
      });
      for (const lesson of pathModule.lessons) {
        if (!hasAcademyLesson(pathModule.number, lesson.number)) continue;
        pages.push({
          ...place,
          href: academyLessonPath(stage.slug, pathModule.slug, lesson.slug),
          label: `Lesson ${lesson.number}: ${lesson.title}`,
        });
      }
    }
    pages.push({
      ...place,
      href: interviewPath(stage.slug),
      label: `Interview: ${stage.interview.title}`,
    });
  }
  return pages;
}

function neighbor(page: SequencePage | undefined, currentStage: number, role: AcademyRole): SequenceNeighbor | null {
  if (!page) return null;
  return {
    href: withRole(page.href, role),
    label: page.label,
    phaseName: page.stageNumber === currentStage ? null : `Stage ${page.stageNumber}: ${page.stageTitle}`,
  };
}

export function getAcademyNeighbors(pathname: string, role: AcademyRole) {
  const sequence = buildSequence(role);
  const index = sequence.findIndex((page) => page.href === pathname);
  if (index < 0) return { previous: null, next: null };
  const currentStage = sequence[index].stageNumber;
  return {
    previous: neighbor(sequence[index - 1], currentStage, role),
    next: neighbor(sequence[index + 1], currentStage, role),
  };
}
