import type { MetadataRoute } from "next";
import { getCurriculum, lessonPath, pathHref } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";
import { isNavigableLesson } from "@/lib/path/sequence";
import { siteUrl } from "@/lib/site";

const pages = ["/", "/path", "/projects", "/learn", "/interview-academy", "/pricing", "/about", "/contact", "/privacy", "/terms"];

function lessonPaths() {
  return learningPaths
    .filter((path) => path.status === "available")
    .flatMap((path) => {
      const curriculum = getCurriculum(path.slug);
      if (!curriculum) return [];
      return [
        pathHref(path.slug),
        ...curriculum.phases.flatMap((phase) =>
          phase.modules.flatMap((pathModule) =>
            pathModule.project.lessons
              .filter((lesson) => isNavigableLesson(path.slug, pathModule, lesson.number))
              .map((lesson) => lessonPath(path.slug, phase.slug, pathModule.slug, lesson.slug)),
          ),
        ),
      ];
    });
}

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [...pages, ...lessonPaths()].map((path) => ({
    url: path === "/" ? `${base}/` : `${base}${path}`,
  }));
}
