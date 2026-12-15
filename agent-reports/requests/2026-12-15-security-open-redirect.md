# Harden the `next` redirect check in `lib/auth/next.ts`
to: security
from: manager
status: taken
pr: none
source: https://github.com/adibchowdhury/cyberdrill/blob/agent-reports/agent-reports/daily/2026-12-14.md

Filed for the owner, from the "Your to-do" list in the 2026-12-14 daily report: the owner wants the low-severity open-redirect note fixed now rather than later. This is the "Review the `next` redirect parameter handling" item in the Security backlog, and it allows changing `lib/auth/next.ts` only. `safeNext()` rejects values without a leading `/`, `//`, `/\`, `://` and backslashes. Check what else can still leave the site (for example encoded slashes or backslashes such as `/%2F` or `/%5C`, tabs or newlines, `/..` paths), decode before checking if needed, and keep every same-site path working. Add a small test if the repo has a place for one, otherwise list the cases you checked in the pull request. Done when the fix is in a `[security]` pull request with lint and build passing; tick the backlog item in it.
