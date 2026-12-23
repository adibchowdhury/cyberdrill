import Image from "next/image";
import lights from "./room-lights.json";
import styles from "./dashboard.module.css";

type RoomName = keyof typeof lights;

function roomFor(pathSlug: string): RoomName {
  return pathSlug in lights ? (pathSlug as RoomName) : "windows-administration";
}

/** A picture of a small 3D office for a path (made by `scripts/dashboard-scenes/render.mjs`), with its server lights flashing. */
export function ProjectRoom({ pathSlug }: { pathSlug: string }) {
  const name = roomFor(pathSlug);
  return (
    <div className={styles.roomStage} aria-hidden="true">
      <div className={styles.room}>
        <Image src={`/dashboard/room-${name}.webp`} alt="" width={880} height={560} loading="eager" unoptimized className="h-full w-full" />
        {lights[name].map(({ x, y, color }, index) => (
          <span key={index} className={styles.light} style={{ left: `${x}%`, top: `${y}%`, color, animationDelay: `${-((index * 0.73) % 3.1)}s` }} />
        ))}
      </div>
    </div>
  );
}
