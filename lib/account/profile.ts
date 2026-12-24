/** What a learner tells us about themselves. Kept with their sign-in account (Supabase user metadata); only they see it. */
export type Profile = { name: string; occupation: string; goal: string };

export const PROFILE_MAX = 60;

/** One line of plain text: no control or invisible formatting characters, single spaces, not too long. */
export function cleanLine(value: unknown, max = PROFILE_MAX) {
  if (typeof value !== "string") return "";
  const plain = value.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ").replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, "");
  return [...plain.replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();
}

export function readProfile(metadata: unknown): Profile {
  const { name, occupation, goal } = (metadata && typeof metadata === "object" ? metadata : {}) as Record<string, unknown>;
  return { name: cleanLine(name), occupation: cleanLine(occupation), goal: cleanLine(goal) };
}

/** The name to greet someone with: theirs, or the start of their email until they add one. */
export function displayName(profile: Profile, email: string | null) {
  return profile.name || email?.split("@")[0]?.trim() || "";
}
