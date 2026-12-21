import { writeLocal } from "@/lib/progress/account";

export const academyRoleIds = ["windows-administrator", "network-engineer"] as const;

export type AcademyRole = (typeof academyRoleIds)[number];

export const academyRoleKey = "cyberdrill:academy-role:v1";
export const defaultAcademyRole: AcademyRole = "windows-administrator";

export function isAcademyRole(value: string | null | undefined): value is AcademyRole {
  return academyRoleIds.includes(value as AcademyRole);
}

export function parseAcademyRole(value: string | string[] | undefined): AcademyRole {
  const slug = Array.isArray(value) ? value[0] : value;
  return isAcademyRole(slug) ? slug : defaultAcademyRole;
}

export function readAcademyRole(): AcademyRole {
  try {
    const value = localStorage.getItem(academyRoleKey);
    if (isAcademyRole(value)) return value;
  } catch {
    return defaultAcademyRole;
  }
  return defaultAcademyRole;
}

/** Saved in the browser and, for signed-in learners, to the account (lib/progress/sync.ts). */
export function writeAcademyRole(role: AcademyRole) {
  writeLocal(academyRoleKey, role);
}

export function withRole(href: string, role: AcademyRole) {
  if (role === defaultAcademyRole) return href;
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("role", role);
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}
