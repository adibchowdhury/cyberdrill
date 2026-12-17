[qa-reviewer] verdict: CHANGES NEEDED
commit: 13b705c5e4119fc55cd0f596e95afc324bd021c1

Scenario lab INC-3005. CI succeeded and the code is fine; one rule problem.
- Pull request description: it has no "Task", "What changed" or "Unsure about" sections. It is free-form prose with an inline "Unsure about:" sentence. Rewrite it with the three headings as in the conventions (Task: Cloud module 5 scenario lab as the next module in order; What changed: the 10 parts, module 5 status set to available, why a scenario lab; Unsure about: the illustrative `UbuntuServer` offer name).
- Checked and fine: only the curriculum JSON and `lib/sims/scenario/projects/cloud-administration.ts` changed; the status change is `coming-soon` to `available` only; `path`, `module` and `slug` match the curriculum; all 10 parts have keyed answers that are among their options; lesson references are 1 to 5; answers and explanations agree (private 10.0.0.0/8 versus public address, SSH on port 22 for the Ubuntu image, a /32 rule, A record).
- No page, component or diagram files changed.
