import { findModule, getCurriculum } from "@/lib/path/data";
import { renderShareImage, shareImageSize, shareImageType } from "@/lib/share-image";

export const alt = "CyberDrill lesson";
export const size = shareImageSize;
export const contentType = shareImageType;

type Params = { path: string; phase: string; module: string; lesson: string };

export default async function Image({ params }: { params: Promise<Params> }) {
  const { path, phase, module: moduleSlug, lesson: lessonSlug } = await params;
  const found = findModule(path, phase, moduleSlug);
  const lesson = found?.module.project.lessons.find((item) => item.slug === lessonSlug);
  return renderShareImage({
    eyebrow: `${getCurriculum(path)?.title ?? "CyberDrill"} · Module ${found?.module.number ?? ""}`.trim(),
    title: lesson?.title ?? "CyberDrill lesson",
    subtitle: found ? `Lesson ${lesson?.number} of ${found.module.project.lessons.length}: ${found.module.title}` : undefined,
  });
}
