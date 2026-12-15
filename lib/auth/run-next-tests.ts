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
if (failed) process.exit(1);
console.log(`safeNext: ${ok.length + bad.length + 2} cases passed`);
