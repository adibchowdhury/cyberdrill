import { lessonPath, modulePath, phases, projectPath, type Module } from "@/lib/path/data";
import { hasLessonContent } from "@/lib/path/lessons";

export type SequenceNeighbor = {
  href: string;
  label: string;
  phaseName: string | null;
};

type SequencePage = {
  href: string;
  label: string;
  phaseNumber: number;
  phaseTitle: string;
};

export function isNavigableLesson(pathModule: Module, lessonNumber: number) {
  return pathModule.project.status === "available" || hasLessonContent(pathModule.number, lessonNumber);
}

function buildSequence() {
  const pages: SequencePage[] = [];
  for (const phase of phases) {
    for (const pathModule of phase.modules) {
      const place = { phaseNumber: phase.number, phaseTitle: phase.title };
      pages.push({
        ...place,
        href: modulePath(phase.slug, pathModule.slug),
        label: `Module ${pathModule.number}: ${pathModule.title}`,
      });
      for (const lesson of pathModule.project.lessons) {
        if (!isNavigableLesson(pathModule, lesson.number)) continue;
        pages.push({
          ...place,
          href: lessonPath(phase.slug, pathModule.slug, lesson.slug),
          label: `Lesson ${lesson.number}: ${lesson.title}`,
        });
      }
      if (pathModule.project.status === "available") {
        pages.push({
          ...place,
          href: projectPath(phase.slug, pathModule.slug, pathModule.project.slug),
          label: `Project: ${pathModule.project.title}`,
        });
      }
    }
  }
  return pages;
}

const sequence = buildSequence();

function neighbor(page: SequencePage | undefined, currentPhase: number): SequenceNeighbor | null {
  if (!page) return null;
  return {
    href: page.href,
    label: page.label,
    phaseName: page.phaseNumber === currentPhase ? null : `Phase ${page.phaseNumber}: ${page.phaseTitle}`,
  };
}

export function getNeighbors(href: string) {
  const index = sequence.findIndex((page) => page.href === href);
  if (index < 0) return { previous: null, next: null };
  const currentPhase = sequence[index].phaseNumber;
  return {
    previous: neighbor(sequence[index - 1], currentPhase),
    next: neighbor(sequence[index + 1], currentPhase),
  };
}
