# Agent conventions

Every CyberDrill agent follows these rules on top of `AGENTS.md`. They let the agents work without talking to each other, and let the manager check their work.

## Who is on the team

| Agent | Definition | Does |
|---|---|---|
| Manager | `.claude/agents/manager.md` | Checks that the others ran and followed the process. Writes the daily report. |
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

## The agent-reports branch

All agent records live as files on a separate branch called `agent-reports`, never on `main`. The owner reads them on GitHub at any time. (`main` ignores the `agent-reports/` folder, so these files can never end up in a site pull request.)

```
agent-reports/
  daily/YYYY-MM-DD.md                  manager's daily report
  runs/YYYY-MM-DD-<agent>.md           one run log entry per agent per day
  reviews/pr-<number>-<agent>.md       latest review verdict for a pull request
```

To write a record:

```
if git fetch origin agent-reports; then
  git worktree add -B agent-reports /tmp/reports origin/agent-reports
else
  # first record ever: start the branch with no history
  git worktree add --detach /tmp/reports
  (cd /tmp/reports && git checkout --orphan agent-reports && git rm -rqf .)
fi
cd /tmp/reports
mkdir -p agent-reports/daily agent-reports/runs agent-reports/reviews
# write or overwrite your file under agent-reports/, then:
git add agent-reports && git commit -m "[<agent>] <what>" && git push origin agent-reports
```

If the push is rejected, run `git pull --rebase origin agent-reports` and push again. Only ever add or change your own files on this branch. Pushing to `agent-reports` is the one exception to "never push outside your own work branch".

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

## Run log

At the end of every run, write `agent-reports/runs/YYYY-MM-DD-<agent>.md` (use the UTC date; if it exists from an earlier run that day, add a new section below it):

```
# [<agent>] <date> <outcome: did work | nothing to do | failed>
- what you did, with pull request or branch links
- anything that went wrong
```

Do this even when there was nothing to do. A missing entry tells the manager the run did not happen.

## Allowed files

| Agent | May change |
|---|---|
| Lesson writer | `content/lessons/**`, and ticking its item in `docs/agents/backlog.md` |
| Security | `package.json`, `package-lock.json`, and the files a specific security fix needs |
| Reviewers and manager | Nothing on `main` or work branches. Only their own records on `agent-reports`. |

Nobody changes `.env*`, Supabase settings or data, `.github/`, `.claude/`, `AGENTS.md` or `docs/agents/conventions.md`. Those belong to the owner.

## GitHub access

Use the `gh` command for reading pull requests and CI. Creating GitHub issues is not allowed for agents, so never rely on issues. If opening a pull request fails, push your work branch anyway and say so in your run log, with the branch name, so the owner can open it.
