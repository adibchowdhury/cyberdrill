import { getCurriculum } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";
import { renderShareImage, shareImageSize, shareImageType } from "@/lib/share-image";

export const alt = "CyberDrill learning path";
export const size = shareImageSize;
export const contentType = shareImageType;

export function generateStaticParams() {
  return learningPaths.filter((path) => path.status === "available" && getCurriculum(path.slug)).map((path) => ({ path: path.slug }));
}

export default async function Image({ params }: { params: Promise<{ path: string }> }) {
  const { path } = await params;
  const listed = learningPaths.find((item) => item.slug === path);
  const curriculum = getCurriculum(path);
  return renderShareImage({
    eyebrow: "Learning path",
    title: curriculum?.title ?? listed?.title ?? "CyberDrill",
    subtitle: listed?.description,
  });
}
