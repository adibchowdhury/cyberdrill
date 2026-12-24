import { Cloud, Network, Shield } from "lucide-react";
import type { CSSProperties } from "react";
import { learningPaths, type PathIllustration } from "@/lib/path/paths";

function Panes() {
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="currentColor" aria-hidden="true">
      <path d="M2.5 5.2 10.9 4v7.5H2.5zM12.1 3.8 21.5 2.5v9h-9.4zM2.5 12.6h8.4v7.5l-8.4-1.2zM12.1 12.6h9.4v9l-9.4-1.3z" />
    </svg>
  );
}

function Penguin() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
      <path d="M12 1.8c-2.9 0-4.3 2-4.3 4.6 0 2.4-.1 3.4-1.5 5.3-1.5 2-2.4 4-2.4 6 0 2.6 3.1 4 8.2 4s8.2-1.4 8.2-4c0-2-.9-4-2.4-6-1.4-1.9-1.5-2.9-1.5-5.3 0-2.6-1.4-4.6-4.3-4.6Z" fill="#0c0f16" stroke="#f6d58b" strokeWidth="1.1" />
      <path d="M12 9.4c-1.7 0-2.5 1.3-3.3 3.1-.8 1.7-1.3 3.2-1.3 4.7 0 2.2 1.9 3.3 4.6 3.3s4.6-1.1 4.6-3.3c0-1.5-.5-3-1.3-4.7-.8-1.8-1.6-3.1-3.3-3.1Z" fill="#f7f2e4" />
      <ellipse cx="10.4" cy="6.1" rx="1.15" ry="1.45" fill="#f7f2e4" />
      <ellipse cx="13.6" cy="6.1" rx="1.15" ry="1.45" fill="#f7f2e4" />
      <circle cx="10.7" cy="6.3" r=".55" fill="#0c0f16" />
      <circle cx="13.3" cy="6.3" r=".55" fill="#0c0f16" />
      <path d="M9.7 8.3Q12 6.7 14.3 8.3 12 10.3 9.7 8.3Z" fill="#fbb024" />
      <path d="M3.3 20.8c-.4-1 .9-1.5 1.7-2.7.6-.9 1.5-1 2.2 0l1.9 2.6c.8 1.2-.2 2-1.5 1.8-1.5-.2-3.9-.7-4.3-1.7ZM20.7 20.8c.4-1-.9-1.5-1.7-2.7-.6-.9-1.5-1-2.2 0l-1.9 2.6c-.8 1.2.2 2 1.5 1.8 1.5-.2 3.9-.7 4.3-1.7Z" fill="#fbb024" />
    </svg>
  );
}

const icons = {
  windows: Panes,
  linux: Penguin,
  network: () => <Network className="h-7 w-7" strokeWidth={1.9} aria-hidden="true" />,
  cybersecurity: () => <Shield className="h-7 w-7" strokeWidth={1.9} aria-hidden="true" />,
  cloud: () => <Cloud className="h-8 w-8" strokeWidth={1.7} aria-hidden="true" />,
} satisfies Record<PathIllustration, () => React.ReactNode>;

/** A learning path's icon on a tile in its color. */
export function ProjectTile({ pathSlug, small = false }: { pathSlug: string; small?: boolean }) {
  const path = learningPaths.find((item) => item.slug === pathSlug) ?? learningPaths[0];
  const Icon = icons[path.illustration];
  return (
    <span className={small ? "projects-tile projects-tile-small" : "projects-tile"} style={{ "--c": path.color } as CSSProperties} aria-hidden="true">
      <Icon />
    </span>
  );
}
