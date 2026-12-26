<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

## HackLynx

HackLynx teaches IT and cybersecurity through lessons, a simulated Windows Server, and realistic IT tickets. The model is Learn, Practice, Projects. Homepage copy lives in `lib/home-content.ts`. Site chrome lives in `components/layout/`.

Unfinished features stay honest. Use Coming Soon, an empty state, or planned-task copy. Do not invent scores, completion, certificates, or a working simulation.

The previous Linux product lives in git tag `legacy-linux-v1`.

## Product areas

**Learning paths** (`/path`, `app/path/`, `components/path/`, `lib/path/`)
- Paths are listed in `lib/path/paths.ts`. Windows Administration and Network Engineering are available; the others are Coming Soon.
- Each curriculum is JSON in `lib/path/curricula/`: phases, then modules, then one project per module with its lessons and a ticket-style brief.
- Module numbers run across the whole path (Windows module 22 is in phase 3).
- Lesson text is markdown in `content/lessons/<path-slug>/<NN>-<module-slug>.md`, where `NN` is the module number. The file starts with `# Module N: Title`, then one `## Lesson N: Title` per lesson. Lesson numbers and titles must match the curriculum JSON; `lib/path/lessons.ts` skips anything that does not.
- Each lesson teaches its topic in full, like a textbook chapter, before the closing sections (In practice, Common mistakes, Key ideas, Key terms). The standard is `docs/agents/lesson-standard.md`; `npm run test:lessons` checks it.
- Interactive diagrams are embedded with `{{visual:<id>}}`. Ids are registered in `components/visuals/registry.ts`.

**Simulators**

Windows Server simulator (`components/sim/`, `lib/sim/`)
- A browser-based Windows Server 2025 desktop: NTFS-style file system, PowerShell and cmd, Explorer, Notepad, Server Manager and settings windows.
- `lib/sim/engine.ts` applies actions to machine state. Projects check the learner's work through the ticket panel.
- Tests live in `lib/sim/run-sim-tests.ts`. Add tests for every new command or behavior.
- Many Windows Administration projects have a working simulation: those whose `project.status` is `"available"` in `lib/path/curricula/windows-administration.json`.

Path simulators (`components/sims/<name>/`, `lib/sims/<name>/`, where the name is `network`, `linux`, `cyber` or `cloud`)
- The Network, Linux, Cybersecurity and Cloud paths each get their own simulator, built by their own sim engineer from that path's lessons (`docs/agents/path-simulators.md`).
- Every module gets a real-world project. A module that cannot be practiced in a simulator gets a scenario lab instead: an auto-checked ticket built on a realistic scenario (`lib/sims/scenario/`, `components/sims/scenario/`).
- The project page finds a path's simulator through `lib/sims/registry.ts`. Tests live in `lib/sims/<name>/run-tests.ts` and run with `npm run test:sims`.
- A project is live only when its `project.status` is `"available"`; everything else shows its brief as a planned task.

**Interview Academy** (`/interview-academy`, `components/academy/`, `lib/academy/`)
- Interview stages, modules and lessons are in `lib/path/curricula/interview-academy.json`. Some pages require sign-in (`lib/academy/access.ts`).

**Virtual Workplace** (`/workplace`, `components/workplace/`, `lib/workplace/`)
- Experimental 3D office and data center built with React Three Fiber. Changes here need a human to look at the result.

**Blog** (`/blog`, `app/blog/`, `components/blog/`, `lib/blog/`)
- Public articles for people who find HackLynx through search. Each is a markdown file in `content/blog/<slug>.md`; `lib/blog/articles.ts` describes the format. A new file appears on `/blog` and in the sitemap by itself.
- Pictures are 1600 by 900 in `public/blog/`, with a line in `docs/media-sources.md`. Link every outside fact to its source.

**Accounts**
- Supabase handles sign-in (`lib/supabase/`, `proxy.ts`, `app/auth/`). Progress is saved in the browser (localStorage and IndexedDB), keyed by user id.
- Access (`lib/access.ts`, `lib/access-rules.ts`): signed-out visitors cannot open path, module, lesson or project pages. During early access everything is free with an account (`EVERYTHING_FREE`). When that ends, a free account opens phase 1 of every path (modules marked `"tier": "free"`) and everything else needs HackLynx Pro. Agents do not change these files.

## Routes

Public pages: `/`, `/path`, `/projects`, `/learn`, `/interview-academy`, `/pricing`, `/blog`, `/workplace`, `/about`, `/contact`, `/privacy`, `/terms`. Account pages: `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/dashboard`.

`/hq` is the owner's Agent HQ: a 3D office showing the automated agents' live status, read from GitHub (`app/hq/`, `components/hq/`, `lib/hq/`). It is not linked, not in the sitemap and not indexed. Agents do not change it.

Old routes (`/careers`, `/jobs`, `/assessment`, `/training`, `/demonstrate`, `/how-it-works` and others) are redirects in `next.config.ts`.

## Rules for automated agents

- The owner can turn every agent off from Agent HQ. Before anything else in a scheduled run, read `agent-reports/schedules.md` on the `agent-reports` branch (raw.githubusercontent.com is fine). If it says `state: off`, end the run at once: write no status, run log or notification. A missing file means on.
- Work on a new branch and open a pull request. Never commit or push to `main`, and never merge. The one exception: the manager merges agent pull requests that pass every review and check, as `docs/agents/conventions.md` ("Merging") describes.
- One task per pull request. Stay in the files your task needs.
- Do not edit `.env*` files, `next.config.ts`, `vercel.json`, `proxy.ts`, `lib/supabase/`, or `app/auth/` unless the task is specifically about them.
- Agent rules (`.github/`, `.claude/`, `scripts/agents/`, `AGENTS.md`, `docs/agents/conventions.md`) change only in the owner's sessions with Claude. The manager merges pull requests with risky files (settings, packages, sign-in, payments, migrations) only after the site and security engineer has passed them.
- Agents never change how the site looks or is laid out, spend money, change prices, make legal commitments, delete user data or weaken security without the owner's yes ("What needs the owner" in `docs/agents/conventions.md`).
- Never change Supabase settings, data or policies. The one exception is the accounts and UX agent (`.claude/agents/accounts-ux.md`), which applies reviewed migrations with the Supabase connector as its definition describes.
- The repository is public. Never put financial figures, personal data or secrets in it, on the `agent-reports` branch or in mail to the owner.
- Before opening a pull request, `npm run lint` and `npm run build` must pass, plus `npm run test:lessons` and `npm run test:diagrams` for any lesson or diagram change, and `npm run test:sim` and `npm run test:sims` for any simulator change.
- Keep content technically accurate. If unsure about a command or fact, say so in the pull request instead of guessing.
