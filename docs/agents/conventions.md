# Agent conventions

Every CyberDrill agent follows these rules on top of `AGENTS.md`. They let the agents work without talking to each other, and let the manager check their work.

## Who is on the team

| Agent | Definition | Does |
|---|---|---|
| Manager | `.claude/agents/manager.md` | Checks that the others ran and followed the process. Posts the daily digest. |
| Lesson writer | `.claude/agents/lesson-writer.md` | Writes one lesson module per run. |
| Technical reviewer | `.claude/agents/technical-reviewer.md` | Fact-checks lesson pull requests. |
| QA reviewer | `.claude/agents/qa-reviewer.md` | Checks CI and reviews the code in every agent pull request. |
| Security | `.claude/agents/security.md` | Reviews pull requests for security problems, audits the repo, fixes vulnerabilities. |

## Work comes from the backlog

`docs/agents/backlog.md` is written by the owner. Take the first unchecked item in your section that has no open pull request. Never edit the backlog in your pull request except to tick off the item that pull request completes.

## Branches and pull requests

- Branch name: `agent/<agent>/<short-task>`, for example `agent/lesson-writer/win-12-local-users`.
- Pull request title starts with the agent name in brackets: `[lesson-writer] Windows module 12: Local Users & Groups`.
- Base branch is always `main`. One task per pull request.
- Never push to `main`, never merge, never close another agent's pull request.
- The pull request description has three parts: **Task** (the backlog item), **What changed**, and **Unsure about** (anything you could not verify; write "Nothing" if so).

## Reviews

Reviewers post one pull request comment per review. Its first line is exactly:

`[<agent>] verdict: PASS` or `[<agent>] verdict: CHANGES NEEDED`

Then a short list of findings, each with the file and what to change. If the pull request gets new commits after your review, review it again.

The author agent fixes `CHANGES NEEDED` findings on its next run, before starting new work, by pushing to the same branch and replying on the pull request with what it changed.

Required verdicts before the owner merges:

- Lesson pull requests: technical-reviewer, qa-reviewer, security.
- Every other pull request: qa-reviewer, security.

## Run log

At the end of every run, comment once on the GitHub issue titled **Agent run log** (the manager creates it if it does not exist):

```
[<agent>] <date> <outcome: did work | nothing to do | failed>
- what you did, with pull request links
- anything that went wrong
```

Do this even when there was nothing to do. A missing entry tells the manager the run did not happen.

## Allowed files

| Agent | May change |
|---|---|
| Lesson writer | `content/lessons/**`, and ticking its item in `docs/agents/backlog.md` |
| Security | `package.json`, `package-lock.json`, and the files a specific security fix needs |
| Reviewers and manager | Nothing. They only comment. |

Nobody changes `.env*`, Supabase settings or data, `.github/`, `.claude/`, `AGENTS.md` or `docs/agents/conventions.md`. Those belong to the owner.

## GitHub access

Use whatever GitHub tools your session has (the `gh` command or GitHub tools). If you cannot comment on an issue or pull request, put your report in your run's final message and say that commenting failed.
