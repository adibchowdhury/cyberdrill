import { ImageResponse } from "next/og";
import { brandLogoDataUri } from "@/lib/brand";

export const shareImageSize = { width: 1200, height: 630 };
export const shareImageType = "image/png";

type ShareImage = {
  /** Small label above the title, for example the path name. */
  eyebrow: string;
  title: string;
  subtitle?: string;
};

/** Renders the 1200x630 card shown when a HackLynx link is shared. Text only, no invented numbers. */
export function renderShareImage({ eyebrow, title, subtitle }: ShareImage) {
  const titleSize = title.length > 60 ? 54 : title.length > 36 ? 68 : 84;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#18181b",
          color: "#fafafa",
          borderLeft: "16px solid #60a5fa",
        }}
      >
        <div style={{ display: "flex" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img only */}
          <img src={brandLogoDataUri} alt="HackLynx" width={387} height={80} />
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 32, color: "#a1a1aa", marginBottom: 20 }}>{eyebrow}</div>
          <div style={{ display: "flex", fontSize: titleSize, fontWeight: 700, lineHeight: 1.1 }}>{title}</div>
          {subtitle ? (
            <div style={{ display: "flex", fontSize: 34, color: "#d4d4d8", marginTop: 28 }}>{subtitle}</div>
          ) : null}
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#a1a1aa" }}>Learn. Practice. Projects.</div>
      </div>
    ),
    shareImageSize,
  );
}
