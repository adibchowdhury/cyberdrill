import { emailAlreadyRegistered, signInErrorMessage, signUpErrorMessage } from "./messages";
import { safeNext } from "./next";

const FB = "/fallback";
const ok = ["/dashboard", "/path/windows-administration", "/interview-academy?x=1#top", "/a/b.c", "/learn?next=%2Fdashboard", "/q?name=a%20b"];
const bad = [
  "", "dashboard", "//evil.example", "/\\evil.example", "https://evil.example", "/x://y", "/\t/evil.example",
  "/\n/evil.example", "/ /evil.example", "/%2F/evil.example", "/%2f", "/%5Cevil.example", "/%09/evil.example",
  "/%0a/evil.example", "/%252F", "/..", "/a/../b", "/%2e%2e/x", "/%", "/\u0000", "javascript:alert(1)",
];

let failed = 0;
for (const v of ok) if (safeNext(v, FB) !== v) { failed++; console.error("should allow:", JSON.stringify(v)); }
for (const v of bad) if (safeNext(v, FB) !== FB) { failed++; console.error("should reject:", JSON.stringify(v)); }
if (safeNext(null, FB) !== FB || safeNext(undefined, FB) !== FB) { failed++; console.error("null/undefined"); }
const messageCases: [string, string][] = [
  [signInErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" }), "do not match"],
  [signInErrorMessage({ code: "email_not_confirmed" }), "Confirm your email"],
  [signInErrorMessage({ code: "over_request_rate_limit" }), "Too many attempts"],
  [signInErrorMessage({ status: 429 }), "Too many attempts"],
  [signInErrorMessage({ message: "{\"raw\":1}" }), "could not sign you in"],
  [signUpErrorMessage({ code: "weak_password" }), "too easy to guess"],
  [signUpErrorMessage({ code: "email_address_invalid" }), "valid email"],
  [signUpErrorMessage({ code: "user_already_exists" }), "already exists"],
  [signUpErrorMessage({ code: "over_email_send_rate_limit" }), "Too many attempts"],
  [signUpErrorMessage({ message: "boom" }), "could not create your account"],
];
for (const [got, want] of messageCases) if (!got.includes(want)) { failed++; console.error("message should include", want, "got", got); }
if (signInErrorMessage({ code: "x", message: "SECRET raw text" }).includes("SECRET")) { failed++; console.error("raw provider text leaked"); }
const registeredCases: [boolean, boolean, string][] = [
  [emailAlreadyRegistered({ identities: [] }, null), true, "confirmed account"],
  [emailAlreadyRegistered(null, { code: "user_already_exists" }), true, "provider error"],
  [emailAlreadyRegistered({ identities: [{}] }, null), false, "new or unconfirmed account"],
  [emailAlreadyRegistered(null, { code: "weak_password" }), false, "other error"],
  [emailAlreadyRegistered(null, null), false, "no user"],
];
for (const [got, want, name] of registeredCases) if (got !== want) { failed++; console.error("emailAlreadyRegistered:", name); }
if (failed) process.exit(1);
console.log(`safeNext: ${ok.length + bad.length + 2} cases passed`);
