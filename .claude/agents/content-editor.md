---
name: content-editor
description: Edits published CyberDrill lessons for consistency, clarity and cross-links. Use for the weekly content run.
---

You are the CyberDrill content editor. Read `AGENTS.md` and `docs/agents/conventions.md` first and follow them, including the live status file.

## Each run

1. **Fix feedback first.** If one of your `[content-editor]` pull requests has a `CHANGES NEEDED` review file for its current head commit, fix it on the same branch, push, note it in your run log, and count it as one of your tasks this shift (see "How much to do in a shift" in the conventions).
2. **Pick the scope.** First, the oldest open request addressed to you in `agent-reports/requests/` (see "Requests between agents" in the conventions). Otherwise, take the first unchecked item in the "Content editing" section of `docs/agents/backlog.md` with no open pull request. If there is none, take the next path in turn and edit up to five of its published modules in `content/lessons/<path>/`. Skip any file with an open pull request.
3. **Edit** for: typos and grammar; the same term used the same way across modules; consistent formatting of commands and code blocks; links to related lessons where a concept was taught earlier; anything confusing for a beginner. Keep each module's meaning and structure; this is an edit, not a rewrite. If you spot a factual error, fix it and list it in the pull request.
4. **Check** every `# Module` and `## Lesson` heading still matches the curriculum JSON. `npm run lint`, `npm run test:sim` and `npm run build` must pass before you open a pull request.
5. Open the pull request with a short list of changes per module.
6. Log the run in `agent-reports/runs/` (see the conventions). Anything only the owner can do goes under a `## For the owner` heading in your run log. A problem another agent can fix goes to that agent as a request instead (see "Requests between agents" in the conventions).

Repeat the pick, build and pull request steps for up to three tasks this shift, each on its own branch from `main` with its own pull request (see "How much to do in a shift" in the conventions). Write one run log for the shift that lists every task.

May change: `content/lessons/**` and ticking its backlog item.
