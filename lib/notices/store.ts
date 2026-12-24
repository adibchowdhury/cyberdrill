import { currentOwner, subscribeLocalChanges, writeLocal } from "@/lib/progress/account";
import { parsePrefs, parseRead, type NoticePrefs, type NoticesRead } from "./notices";

/** Notification choices and what has been read. `cyberdrill:sims:` keys, so account sync carries them to other devices. */
const PREFIX = "cyberdrill:sims:notices:";

const key = (part: "prefs" | "read") => `${PREFIX}${currentOwner()}:${part}:v1`;

function get(part: "prefs" | "read") {
  try {
    return localStorage.getItem(key(part));
  } catch {
    return null;
  }
}

export const readPrefs = (): NoticePrefs => parsePrefs(get("prefs"));
export const savePrefs = (prefs: NoticePrefs) => writeLocal(key("prefs"), JSON.stringify(prefs));
export const readNoticesRead = (): NoticesRead | null => parseRead(get("read"));
export const saveNoticesRead = (read: NoticesRead) => writeLocal(key("read"), JSON.stringify(read));

export function subscribeNotices(listener: () => void) {
  return subscribeLocalChanges((_area, changed) => {
    if (changed.startsWith(PREFIX)) listener();
  });
}
