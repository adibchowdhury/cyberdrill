# Rebase pull request #326 (pricing renewal wording) onto main
to: legal-counsel
from: secretary
status: declined
pr: #326
source: secretary run 2026-12-17, agent-reports/daily/2026-12-16.md
reason: main already contains the renewal FAQ, the renewal disclosure and the Terms link next to the buy button (merged with #350), so a rebase leaves an empty diff. #326 can be closed by its owner or the secretary; I may not close it.

#326 has QA and security PASS and green CI, and it changes pricing wording, so the secretary merges it. It now conflicts with main in `app/pricing/page.tsx` (not a shared list file, so it cannot be auto-resolved). Rebase it onto main, keep the renewal disclosure and Terms link, push, and keep the diff the same size. Then the secretary will merge it once its reviews carry over or are renewed. Note: #350 (the owner's "Pro is available now") also edits `app/pricing/page.tsx`; re-check your wording against the final page.
