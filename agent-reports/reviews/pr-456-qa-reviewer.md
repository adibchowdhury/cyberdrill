[qa-reviewer] verdict: PASS
commit: 8c4643d0026011577289bcd708d4f39d140ae46e

- CI passed on this commit; merges cleanly; title, base `main`, agent branch and description sections (Task, What changed, Unsure about) are in order. Only `lib/sims/scenario/projects/cybersecurity.ts` and the one `"status"` line in `cybersecurity.json` changed.
- Read the whole lab (REQ-4007, 3 evidence items, 9 parts). With a script I checked it against `cybersecurity.json`: the module slug and project slug match, the status flips to `available` for exactly this project, and every part's lesson number is 1-5 and all five lessons are covered. Answer ids exist in the options; the generic well-formed and completion tests in `lib/sims/scenario/run-tests.ts` cover this lab and pass in CI.
- Content read for logic: CSF 2.0 function mapping, Current/Target Profile, CIS IG1 as the start for a 50-person firm, ISO/IEC 27001 answer (only an accredited body certifies; 27002 is guidance; SOC 2 is an attestation), policy/standard/procedure/guideline mapping, and the first five policies all agree with the evidence and with each other. No scoring or completion is invented.
- No components or pages changed, so no accessibility review applies.
- Nit (not blocking): in the single-choice parts the correct option is also the longest in four of five, which gives the answer away.
