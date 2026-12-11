import { curriculumList, lessonPath, modulePath, projectPath, type Module } from "@/lib/path/data";
import { hasLessonContent, lessonContentStamp } from "@/lib/path/lessons";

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

export function isNavigableLesson(pathSlug: string, pathModule: Module, lessonNumber: number) {
  return pathModule.project.status === "available" || hasLessonContent(pathSlug, pathModule.number, lessonNumber);
}

function buildSequence(pathSlug: string) {
  const curriculum = curriculumList().find((item) => item.slug === pathSlug);
  const pages: SequencePage[] = [];
  if (!curriculum) return pages;
  for (const phase of curriculum.phases) {
    for (const pathModule of phase.modules) {
      const place = { phaseNumber: phase.number, phaseTitle: phase.title };
      pages.push({
        ...place,
        href: modulePath(pathSlug, phase.slug, pathModule.slug),
        label: `Module ${pathModule.number}: ${pathModule.title}`,
      });
      for (const lesson of pathModule.project.lessons) {
        if (!isNavigableLesson(pathSlug, pathModule, lesson.number)) continue;
        pages.push({
          ...place,
          href: lessonPath(pathSlug, phase.slug, pathModule.slug, lesson.slug),
          label: `Lesson ${lesson.number}: ${lesson.title}`,
        });
      }
      pages.push({
        ...place,
        href: projectPath(pathSlug, phase.slug, pathModule.slug, pathModule.project.slug),
        label: `Project: ${pathModule.project.title}`,
      });
    }
  }
  return pages;
}

let sequenceStamp = "";
let sequences = new Map<string, SequencePage[]>();

function sequenceFor(pathSlug: string) {
  const stamp = lessonContentStamp();
  if (stamp !== sequenceStamp) {
    sequences = new Map(curriculumList().map((curriculum) => [curriculum.slug, buildSequence(curriculum.slug)]));
    sequenceStamp = stamp;
  }
  return sequences.get(pathSlug) ?? [];
}

function neighbor(page: SequencePage | undefined, currentPhase: number): SequenceNeighbor | null {
  if (!page) return null;
  return {
    href: page.href,
    label: page.label,
    phaseName: page.phaseNumber === currentPhase ? null : `Phase ${page.phaseNumber}: ${page.phaseTitle}`,
  };
}

export function getNeighbors(pathSlug: string, href: string) {
  const sequence = sequenceFor(pathSlug);
  const index = sequence.findIndex((page) => page.href === href);
  if (index < 0) return { previous: null, next: null };
  const currentPhase = sequence[index].phaseNumber;
  return {
    previous: neighbor(sequence[index - 1], currentPhase),
    next: neighbor(sequence[index + 1], currentPhase),
  };
}
