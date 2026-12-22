import { distroProject } from "./distro-project";
import type { DesktopProject } from "./distro-project";

/** Linux projects that run on the lab desktop (windows, terminals on several machines, a browser, an editor) instead of one terminal. */
export const desktopProjects: DesktopProject[] = [distroProject];

export function findDesktopProject(path: string, module: string, project: string) {
  if (path !== "linux-administration") return null;
  return desktopProjects.find((item) => item.module === module && item.slug === project) ?? null;
}
