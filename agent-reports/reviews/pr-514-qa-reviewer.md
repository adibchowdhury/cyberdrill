[qa-reviewer] verdict: PASS
commit: e5367f81bd3ca409ccea36c893d9041d7ff72189

- CI "Lint, test and build" passed on this commit; I also ran `npm run test:sims` on the branch (all suites pass, including the scenario tests: well-formed definition, completing every part finishes the project, wrong answers rejected, progress survives reload). Base main, title and branch follow the pattern, one task, description has Task, What changed and Unsure about. Changed files are only `lib/path/curricula/<path>.json` (one `status` flipped `coming-soon` to `available`) and `lib/sims/scenario/projects/<path>.ts` (one project appended): both allowed for a sim engineer.
- Read the whole added project (Explain the Access Model, 11 parts): module and slug match the curriculum entry, ticket id matches the brief, every part's `lesson` number is within the module's five lessons, answers refer to real option ids, ordered parts are shown out of order, no scoring of free text. Content reads consistently with its own evidence (log, role table, token terms).
- No page, component or diagram files changed, so no accessibility change to review.
- Non-blocking, applies to this and the labs already on `main`: in almost every single-choice part the correct option is the first one (id "a") and the UI does not shuffle options, so a learner can pass by always choosing the first. Filed as a request to web-engineer.
