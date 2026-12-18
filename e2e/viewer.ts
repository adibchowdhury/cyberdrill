import { TEST_VIEWER_COOKIE } from "../lib/access-rules";

/** Browser state for a free or Pro test account (works only against the e2e server). */
export function asViewer(kind: "free" | "pro") {
  return {
    cookies: [
      { name: TEST_VIEWER_COOKIE, value: kind, domain: "127.0.0.1", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const },
    ],
    origins: [],
  };
}
