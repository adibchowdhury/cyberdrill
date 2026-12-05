import { domains, type Domain, type Lesson, type Project } from "@/lib/path/data";

export type LessonProgress = {
  walkthroughDone: boolean;
  diyDone: boolean;
};

export type ProjectProgress = {
  projectCompleted: boolean;
  lessons: Record<string, LessonProgress>;
};

export type PathProgress = {
  projects: Record<string, ProjectProgress>;
  streakDays: number;
};

export type DomainStep =
  | { type: "lesson"; project: Project; lesson: Lesson; phase: "Walkthrough" | "Do it yourself" }
  | { type: "milestone"; project: Project };

function projectByNumber(number: string) {
  const project = domains.flatMap((domain) => domain.projects).find((item) => item.number === number);
  if (!project) {
    throw new Error(`Missing sample project ${number}`);
  }
  return project;
}

function projectProgress(
  number: string,
  apply: (lessonNumber: number) => LessonProgress | null,
  projectCompleted: boolean,
): ProjectProgress {
  const lessons: Record<string, LessonProgress> = {};
  for (const lesson of projectByNumber(number).lessons) {
    const state = apply(lesson.number);
    if (state) lessons[lesson.slug] = state;
  }
  return { projectCompleted, lessons };
}

function completedProject(number: string) {
  return projectProgress(number, () => ({ walkthroughDone: true, diyDone: true }), true);
}

/**
 * Placeholder progress for the learning path.
 * Replace this function with a Supabase read later. UI should not hard-code these values.
 * Signed-out visitors are shown with no progress and no streak by the path page.
 */
export function getPathProgress(): PathProgress {
  const projects: Record<string, ProjectProgress> = {};
  for (const number of ["1.1", "1.2", "1.3", "1.4", "1.5", "3.1"]) {
    projects[number] = completedProject(number);
  }

  projects["1.6"] = projectProgress(
    "1.6",
    (lessonNumber) => {
      if (lessonNumber <= 3) return { walkthroughDone: true, diyDone: true };
      if (lessonNumber === 4) return { walkthroughDone: true, diyDone: false };
      return { walkthroughDone: false, diyDone: false };
    },
    false,
  );

  projects["3.2"] = projectProgress(
    "3.2",
    (lessonNumber) => (lessonNumber <= 2 ? { walkthroughDone: true, diyDone: true } : null),
    false,
  );

  return { projects, streakDays: 5 };
}

export function emptyPathProgress(): PathProgress {
  return { projects: {}, streakDays: 0 };
}

export function domainStep(domain: Domain, progress: PathProgress): DomainStep | null {
  for (const project of domain.projects) {
    const record = progress.projects[project.number];
    for (const lesson of project.lessons) {
      const state = record?.lessons[lesson.slug];
      if (!state?.diyDone) {
        return {
          type: "lesson",
          project,
          lesson,
          phase: state?.walkthroughDone ? "Do it yourself" : "Walkthrough",
        };
      }
    }
    if (!record?.projectCompleted) {
      return { type: "milestone", project };
    }
  }
  return null;
}

export function progressTotals(progress: PathProgress) {
  let completedProjects = 0;
  let completedLessons = 0;
  let totalProjects = 0;
  let totalLessons = 0;

  for (const domain of domains) {
    for (const project of domain.projects) {
      totalProjects += 1;
      totalLessons += project.lessonCount;
      const record = progress.projects[project.number];
      if (record?.projectCompleted) completedProjects += 1;
      for (const lesson of project.lessons) {
        if (record?.lessons[lesson.slug]?.diyDone) completedLessons += 1;
      }
    }
  }

  return {
    completedProjects,
    totalProjects,
    completedLessons,
    totalLessons,
    streakDays: progress.streakDays,
  };
}
