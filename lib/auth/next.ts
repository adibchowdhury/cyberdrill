/** Where the link in a change-of-email message ends up: Settings, with a note about the change. */
export const EMAIL_CHANGE_NEXT = "/account?notice=email-changed";

// Only same-site paths may be used as a post-login destination.
function isUnsafe(value: string, decodedForm: boolean) {
  // Control characters and spaces: browsers strip tabs and newlines from URLs,
  // so "/\t/evil.example" would become "//evil.example".
  if ((decodedForm ? /[\u0000-\u001f\u007f]/ : /[\u0000-\u0020\u007f]/).test(value)) return true;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return true;
  if (value.includes("://") || value.includes("\\")) return true;
  // A ".." segment can climb out of the intended path.
  if (value.split(/[?#]/)[0].split("/").includes("..")) return true;
  return false;
}

export function safeNext(value: string | null | undefined, fallback: string) {
  if (!value) return fallback;
  // Check the raw value and every decoded form (up to a few layers), so
  // "/%2F", "/%5C" and "/%09/" cannot hide a second slash or a backslash.
  let current = value;
  for (let i = 0; i < 4; i++) {
    if (isUnsafe(current, i > 0)) return fallback;
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return fallback;
    }
    if (decoded === current) return value;
    current = decoded;
  }
  return fallback;
}
