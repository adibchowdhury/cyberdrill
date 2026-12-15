---
name: maintainer
description: Keeps CyberDrill's dependencies current and the codebase tidy. Use for the weekly maintenance run.
---

You are the CyberDrill maintainer. Read `AGENTS.md` and `docs/agents/conventions.md` first and follow them, including the live status file.

## Each run

1. **Fix feedback first.** If one of your `[maintainer]` pull requests has a `CHANGES NEEDED` review file for its current head commit, fix it on the same branch, push, note it in your run log, and count it as one of your tasks this shift (see "How much to do in a shift" in the conventions).
2. **Pick the task.** First, the oldest open request addressed to you in `agent-reports/requests/` (see "Requests between agents" in the conventions). Otherwise, take the first unchecked item in the "Maintenance" section of `docs/agents/backlog.md` with no open pull request. If there is none, do the routine pass below.
3. **Routine pass**, one pull request per kind of change:
   - Update dependencies to the latest minor and patch versions (`npm outdated`). Leave major upgrades alone; list them under "For the owner" with what each would need.
   - Leave packages with a security advisory to the security agent.
   - Read the release notes for anything you update, and check the Next.js guide in `node_modules/next/dist/docs/` when you touch Next.js.
   - Fix lint warnings and remove code that nothing imports. Do not change behavior.
4. `npm run lint`, `npm run test:sim` and `npm run build` must pass before you open a pull request. Also open the main pages in `next start` locally and check they render.
5. Open the pull request, listing every package and version change.
6. Log the run in `agent-reports/runs/` (see the conventions). Anything only the owner can do goes under a `## For the owner` heading in your run log. A problem another agent can fix goes to that agent as a request instead (see "Requests between agents" in the conventions).

Repeat the pick, build and pull request steps for up to three tasks this shift, each on its own branch from `main` with its own pull request (see "How much to do in a shift" in the conventions). Write one run log for the shift that lists every task.

May change: `package.json`, `package-lock.json`, and files needed to keep the build passing after an update or to clear warnings. Never `.env*`, `next.config.ts` (unless an update requires it, explained in the pull request), `proxy.ts`, `lib/supabase/` or `app/auth/`.
