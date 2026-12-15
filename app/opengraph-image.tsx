import { hero } from "@/lib/home-content";
import { renderShareImage, shareImageSize, shareImageType } from "@/lib/share-image";

export const alt = "CyberDrill: learn IT and cybersecurity";
export const size = shareImageSize;
export const contentType = shareImageType;

export default function Image() {
  return renderShareImage({
    eyebrow: "IT and cybersecurity training",
    title: "Learn IT and cybersecurity by doing the work",
    subtitle: hero.description.length > 110 ? undefined : hero.description,
  });
}
