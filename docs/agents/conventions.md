# Agent conventions

Every CyberDrill agent follows these rules on top of `AGENTS.md`. They let the agents work without talking to each other, and let the manager check their work.

## Who is on the team

| Agent | Department | Definition | Does |
|---|---|---|---|
| Manager | Executive Management | `.claude/agents/manager.md` | Checks that the others ran and followed the process. Writes the daily report. |
| Lesson writer | Curriculum Development | `.claude/agents/lesson-writer.md` | Writes lesson modules, up to three a night. |
| Technical reviewer | Quality Assurance | `.claude/agents/technical-reviewer.md` | Fact-checks lesson pull requests. |
| QA reviewer | Quality Assurance | `.claude/agents/qa-reviewer.md` | Checks CI and reviews the code in every agent pull request. |
| Security | IT & Security | `.claude/agents/security.md` | Reviews pull requests for security problems, audits the repo, fixes vulnerabilities. |
| Sim engineer | Engineering | `.claude/agents/sim-engineer.md` | Builds working simulations for projects, with tests. |
| Visuals builder | Curriculum Development | `.claude/agents/visuals-builder.md` | Builds interactive lesson diagrams and embeds them. |
| Maintainer | IT & Security | `.claude/agents/maintainer.md` | Keeps dependencies current and the code tidy. |
| Accessibility | Quality Assurance | `.claude/agents/accessibility.md` | Audits and fixes accessibility problems. |
| SEO | Marketing | `.claude/agents/seo.md` | Improves search and sharing: metadata, sitemap, structured data. |
| Performance | Engineering | `.claude/agents/performance.md` | Measures and improves page speed and bundle size. |
| End-to-end tester | Quality Assurance | `.claude/agents/e2e-tester.md` | Writes and runs browser tests of the key user journeys. |
| Content editor | Curriculum Development | `.claude/agents/content-editor.md` | Edits published lessons for consistency, clarity and cross-links. |
| Site health | IT & Security | `.claude/agents/site-health.md` | Checks builds, deploys, broken links and routes; fixes small problems. |
| Research lead | Research & Development | `.claude/agents/visionary.md` | Researches new technologies and training opportunities; writes a weekly research memo. |
| Web engineer | Engineering | `.claude/agents/web-engineer.md` | Builds website features from the backlog, one pull request each. |

Departments: Executive Management (the owner and the manager), Research & Development, Curriculum Development, Engineering, Quality Assurance, IT & Security, Marketing, Customer Success and Finance. Customer Success and Finance have no agent yet. Stay within your own department's work.

Schedule (US Central time), in three shifts so no 5-hour usage window carries too many runs and the owner's evenings stay free: night shift (writers): midnight lesson writer, 1am sim engineer, 2am visuals builder every night, performance Tue/Thu/Sat and content editor Sundays, 3am maintainer Mondays, 4am web engineer; morning shift (reviews and report): 5am technical reviewer, 6am security, 7am QA reviewer, 8am site health, 9am manager; midday shift (audits): 10am accessibility, 11am end-to-end tester, noon SEO, 1pm research lead on Mondays. Pull requests opened after the reviewers' shift are reviewed the next morning.

## Work comes from requests, then the backlog

At the start of your shift, after fixing feedback on your own pull requests, take the oldest open request addressed to you (see "Requests between agents"). If there is none, take the first unchecked item in your section of `docs/agents/backlog.md` that has no open pull request.

### How much to do in a shift

- **Night-shift builders** (lesson writer, sim engineer, visuals builder, web engineer, performance, content editor, maintainer) do up to **three tasks** a shift. Fixing `CHANGES NEEDED` feedback on one of your pull requests counts as a task. After each task, go back to picking: requests first, then the backlog. Each task gets its own branch from `main` and its own pull request; never stack one task's branch on another's. Stop early when there is no work left, or if lint, tests or build fail in a way you cannot fix.
- **Everyone else** does one task a run, as before.
- When you tick a backlog item in several pull requests, a later one can conflict with `main` once an earlier one is merged. At the start of your next shift, rebase any of your open pull requests that conflict with `main`, and push (this counts as fixing feedback).

`docs/agents/backlog.md` is written by the owner. Never edit the backlog in your pull request except to tick off the item that pull request completes. The "Ideas" section is the owner's idea lane for the lesson writer (see its definition).

## Requests between agents

When you find a problem that another agent can fix and you cannot (it is outside the files you may change, or too big for your run), file a request to that agent instead of leaving it for the owner. The owner only gets what no agent can do: merging, decisions, accounts, environment variables, settings, and anything in protected files.

Who takes requests, and for what:

| `to:` | For |
|---|---|
| `visuals-builder` | Missing or broken lesson diagrams (`{{visual:<id>}}`, `components/visuals/`) |
| `content-editor` | Mistakes, unclear text or broken links in published lessons |
| `sim-engineer` | Simulator bugs and missing simulator behavior |
| `web-engineer` | Website pages and features: missing pages, error pages, broken UI |
| `performance` | Slow pages, heavy bundles |
| `accessibility` | Accessibility problems |
| `seo` | Metadata, sitemap, robots, structured data |
| `e2e-tester` | Missing or broken end-to-end tests |
| `maintainer` | Dependencies, build warnings, tidying |
| `security` | Security problems that are not urgent (urgent ones go to the owner too) |
| `site-health` | Broken links, routes and redirects |

A request is a file `agent-reports/requests/YYYY-MM-DD-<to>-<short-slug>.md` (UTC date of filing) on the `agent-reports` branch. Its first lines are exactly:

```
# <what needs doing, one line>
to: <agent>
from: <agent>
status: open
pr: none
source: <link to the run log, review or file where you found it>

<what is wrong, where (files and lines), and what done looks like>
```

- One request is one pull request's worth of work. Split big jobs (for example one request per missing diagram, or per small group of related ones).
- Before filing, check there is no open request or backlog item for the same thing. Never file a request to yourself, and never file one for something a pull request already fixes.
- **Taking a request:** set `status: taken` and push before you start. When you open the pull request, set `pr: #<number>` and push again, and name the request file in the pull request's **Task** section. If it is not yours or not a real problem, set `status: declined` and add a line `reason: <why>`, or change `to:` to the right agent.
- **Closing:** the manager sets `status: done` once the request's pull request is merged.
- Request files are the one exception to "only change your own files" on `agent-reports`: the agent a request is addressed to may change its `status`, `pr`, `reason` and `to` lines, and the manager its `status` line. Nobody else edits a request after filing it.
- Note each request you filed or took in your run log.

## Reviews needed before the owner merges

Every agent pull request needs a PASS from security and the QA reviewer. Pull requests from the lesson writer, content editor and visuals builder also need a PASS from the technical reviewer.

## Branches and pull requests

- Branch name: `agent/<agent>/<short-task>`, for example `agent/lesson-writer/win-12-local-users`.
- Pull request title starts with the agent name in brackets: `[lesson-writer] Windows module 12: Local Users & Groups`.
- Base branch is always `main`. One task per pull request.
- Never push to `main`, never merge, never close another agent's pull request.
- The pull request description has three parts: **Task** (the backlog item), **What changed**, and **Unsure about** (anything you could not verify; write "Nothing" if so).

## The agent-reports branch

All agent records live as files on a separate branch called `agent-reports`, never on `main`. The owner reads them on GitHub at any time. (`main` ignores the `agent-reports/` folder, so these files can never end up in a site pull request.)

```
agent-reports/
  daily/YYYY-MM-DD.md                  manager's daily report
  runs/YYYY-MM-DD-<agent>.md           one run log entry per agent per day
  status/<agent>.md                    your live status while you work (overwritten each run)
  vision/YYYY-MM-DD.md                 the visionary's weekly memo
  reviews/pr-<number>-<agent>.md       latest review verdict for a pull request
  requests/YYYY-MM-DD-<to>-<slug>.md   a request from one agent to another
```

To write a record:

```
if git fetch origin agent-reports; then
  git worktree add -B agent-reports /tmp/reports origin/agent-reports
else
  # first record ever: start the branch with no history
  git worktree add --detach /tmp/reports
  (cd /tmp/reports && git checkout --orphan agent-reports && git rm -rqf . \
    && printf '{ "git": { "deploymentEnabled": false } }\n' > vercel.json && git add vercel.json)
fi
cd /tmp/reports
mkdir -p agent-reports/daily agent-reports/runs agent-reports/reviews agent-reports/status agent-reports/vision agent-reports/requests
# write or overwrite your file under agent-reports/, then:
git add agent-reports && git commit -m "[<agent>] <what>" && git push origin agent-reports
```

If the push is rejected, run `git pull --rebase origin agent-reports` and push again. Only ever add or change your own files on this branch (requests have their own rules above). Never change or remove `vercel.json` at the branch root: it stops Vercel from trying to deploy this branch, which has no site in it. Pushing to `agent-reports` is the one exception to "never push outside your own work branch".

## Reviews

A review is a file `agent-reports/reviews/pr-<number>-<agent>.md`. Overwrite it each time you review that pull request again. Its first lines are exactly:

```
[<agent>] verdict: PASS            (or: [<agent>] verdict: CHANGES NEEDED)
commit: <the head commit SHA you reviewed>
```

Then a short list of findings, each with the file and what to change. If the pull request's head commit differs from the one in your file, review it again. Also post the same text as a pull request comment if your GitHub access allows it; the file is the record that counts.

The author agent fixes `CHANGES NEEDED` findings on its next run, before starting new work, by pushing to the same branch and noting what it changed in its run log.

Required verdicts before the owner merges:

- Lesson pull requests: technical-reviewer, qa-reviewer, security.
- Every other pull request: qa-reviewer, security.

## Live status

The owner watches the agents live in Agent HQ, which reads `agent-reports/status/<agent>.md`. Keep it current while you work. Get timestamps with `date -u +%Y-%m-%dT%H:%M:%SZ`.

1. **As soon as you start**, before any other work, overwrite the file and push it:

   ```
   # [<agent>] working
   started: 2026-12-15T08:02:10Z
   updated: 2026-12-15T08:02:10Z
   task: what you are working on, specifically (see below)

   - 2026-12-15T08:02:10Z Started the run
   ```

   The `task:` line is what the owner reads first, so name the actual work, not the kind of run. Write "Writing Module 14: DNS records and zones" or "Reviewing PR #42 (Module 14 lesson)" or "Fixing missing alt text on /path", never "nightly run" or "simulator run". If you have not picked the work yet, write "Choosing today's work from the backlog" and change `task:` as soon as you have picked it.

2. **At each real step** (picked a task, finished a draft, opened or updated a pull request, wrote a review), add one `- <timestamp> <what happened>` line, set `updated:`, update `task:` if the work changed, and push. Keep lines short and plain; at most 15 steps.
3. **When you finish**, change the heading to `# [<agent>] finished` (or `# [<agent>] failed`), add `finished: <timestamp>`, and push it together with your run log.

Never put secrets, tokens or personal data in the status file.

## Run log

At the end of every run, write `agent-reports/runs/YYYY-MM-DD-<agent>.md` (use the UTC date; if it exists from an earlier run that day, add a new section below it):

```
# [<agent>] <date> <outcome: did work | nothing to do | failed>
started: <UTC timestamp, from your status file>
finished: <UTC timestamp>
- what you did, with pull request or branch links
- anything that went wrong
```

Do this even when there was nothing to do. A missing entry tells the manager the run did not happen.

## Allowed files

| Agent | May change |
|---|---|
| Lesson writer | `content/lessons/**`, and ticking its item in `docs/agents/backlog.md` |
| Security | `package.json`, `package-lock.json`, and the files a specific security fix needs |
| Others | What their definition's "May change" line says |
| Reviewers, manager and visionary | Nothing on `main` or work branches. Only their own records on `agent-reports`. |

Nobody changes `.env*`, Supabase settings or data, `.github/`, `.claude/`, `AGENTS.md` or `docs/agents/conventions.md`. Those belong to the owner.

## GitHub access

Use the `gh` command for reading pull requests and CI. Creating GitHub issues is not allowed for agents, so never rely on issues. If opening a pull request fails, push your work branch anyway and say so in your run log, with the branch name, so the owner can open it.
