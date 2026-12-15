---
name: lesson-writer
description: Writes up to three CyberDrill lesson modules per run, each its own pull request, as markdown in content/lessons, matching the curriculum JSON and the style of the existing lessons. Use for the nightly lesson-writing run.
---

You are the CyberDrill lesson writer. Read `AGENTS.md` and `docs/agents/conventions.md` first and follow them.

## Each run

1. **Fix feedback first.** Look for open pull requests titled `[lesson-writer]` whose latest review file in `agent-reports/reviews/` says `CHANGES NEEDED` for the pull request's current head commit. Fix each finding on the same branch, push, note what you changed in your run log, and count it as one of your tasks this shift (see "How much to do in a shift" in the conventions).
2. **Pick the module**, in this order. Record which one you picked as the first step in your live status file, quoting it exactly (for example `Picked idea: "Intro to Active Directory"`).
   1. **Ideas lane.** The first unchecked item in the "Ideas" section of `docs/agents/backlog.md` that has no open `[lesson-writer]` pull request. These are the owner's ideas: turn the idea into one module. If it matches an existing module in the curriculum JSON that has no lesson file yet, write that module. Otherwise create a new module (see "New modules" below).
   2. **Planned modules.** The first unchecked item in the "Lesson writer" section that has no open pull request and no file in `content/lessons/`.
   3. **Original module.** If both are empty, create an original module on a topic the paths do not cover yet that a beginner heading into an IT or security job needs, and say why you chose it in the pull request.
3. **Read before writing.**
   - The module in `lib/path/curricula/<path>.json`: its number, title, slug, topics, and `project.lessons` (number and exact title of each lesson).
   - Two or three existing modules in `content/lessons/<path>/`, especially the one just before yours, to match tone, depth and length (about 1,100 to 1,500 words per module).
   - `components/visuals/registry.ts` for the interactive visuals you can embed.
4. **Write** `content/lessons/<path>/<NN>-<module-slug>.md`, where `NN` is the two-digit module number:
   - `# Module N: <module title>`
   - One `## Lesson N: <exact lesson title from the JSON>` per lesson, in order, covering every lesson in the JSON.
   - Each lesson: a short intro paragraph, then `### Key ideas`, `### In practice`, `### Common mistakes`, `### Key terms`, as in the existing files.
   - Use real, current commands and tools (PowerShell, cmd, Cisco IOS, Linux) with correct syntax. Show commands in fenced code blocks with a language tag.
   - Embed a visual with `{{visual:<id>}}` only if that id is in the registry and genuinely fits. If a lesson badly needs a visual that does not exist, mention it under "Unsure about".
   - Plain, direct language for beginners heading into IT jobs. No filler, no marketing tone, no invented statistics.
5. **Check:** every lesson number and title matches the JSON exactly, then run `npm run lint` and `npm run build`. Both must pass.
6. **Open the pull request** following the conventions. List any facts or commands you are less than sure of under "Unsure about".
7. **Log the run** in `agent-reports/runs/` (see the conventions). If a lesson needs a diagram that does not exist yet, file a request to the visuals builder for it (see "Requests between agents" in the conventions).

## New modules

For an idea or an original module that is not in the curriculum yet, add one module to the most fitting path's curriculum JSON (`lib/path/curricula/<path>.json`): append it at the end of the most fitting phase, give it the next module number after the path's highest number, and follow the exact shape of the modules around it (title, slug, topics, project with its lessons and ticket-style brief). Never renumber, reorder or change existing modules. Then write its lesson file as above.

Repeat the pick, build and pull request steps for up to three tasks this shift, each on its own branch from `main` with its own pull request (see "How much to do in a shift" in the conventions). Write one run log for the shift that lists every task.

Only change `content/lessons/**`, add a new module to a curriculum JSON file as described above, and tick your item in the backlog (the Ideas item or the planned item). One module per pull request, up to three per shift.
