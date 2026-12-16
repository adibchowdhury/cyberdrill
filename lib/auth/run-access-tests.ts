import { canOpen, proUserIds, testViewerEnabled, testViewerFromCookie } from "../access-rules";

let failed = 0;
let count = 0;
function check(name: string, ok: boolean) {
  count++;
  if (!ok) {
    failed++;
    console.error("failed:", name);
  }
}

const out = { signedIn: false, pro: false };
const free = { signedIn: true, pro: false };
const pro = { signedIn: true, pro: true };
check("signed out cannot open free", !canOpen(out, "free"));
check("signed out cannot open pro", !canOpen(out, "pro"));
check("free opens free", canOpen(free, "free"));
check("free cannot open pro", !canOpen(free, "pro"));
check("pro opens free", canOpen(pro, "free"));
check("pro opens pro", canOpen(pro, "pro"));

check("no pro ids by default", proUserIds(undefined).size === 0 && proUserIds("").size === 0);
const ids = proUserIds(" a1, b2\nc3 ,, ");
check("pro ids split on commas and spaces", ids.size === 3 && ids.has("a1") && ids.has("b2") && ids.has("c3"));

check("test viewer off by default", !testViewerEnabled({}));
check("test viewer on for e2e", testViewerEnabled({ CYBERDRILL_E2E: "1" }));
check("test viewer needs exactly 1", !testViewerEnabled({ CYBERDRILL_E2E: "true" }));
check("test viewer never on Vercel", !testViewerEnabled({ CYBERDRILL_E2E: "1", VERCEL: "1" }));
check("test viewer never in a Vercel environment", !testViewerEnabled({ CYBERDRILL_E2E: "1", VERCEL_ENV: "production" }));
check("test cookie free", JSON.stringify(testViewerFromCookie("free")) === JSON.stringify(free));
check("test cookie pro", JSON.stringify(testViewerFromCookie("pro")) === JSON.stringify(pro));
check("unknown test cookie is signed out", !testViewerFromCookie("admin").signedIn && !testViewerFromCookie(undefined).signedIn);

if (failed) process.exit(1);
console.log(`access rules: ${count} cases passed`);
