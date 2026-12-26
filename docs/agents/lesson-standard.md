# Lesson standard and rewrite

> **From 25 December 2026** the rewrite and the first fact check of every module are done. Maya (`lesson-writer`) owns all lessons in all five paths; the lists of who does what below are history. The standard itself, and the way a fact check is done, still apply.

The owner's verdict on the published lessons (23 December 2026): each one is a diagram, key ideas, examples and terms, which are all supporting material. **The main teaching text is missing.** Every lesson in all five paths is rewritten so that it teaches its topic the way a good textbook chapter or course does. A beginner who reads only our lesson must understand the topic, not just recognise its vocabulary.

The example to match is lesson 1 of `content/lessons/cloud-administration/01-what-is-cloud-computing.md`. Read it before you write.

## What a lesson contains, in this order

1. **Opening paragraph.** What this is about, why it matters at work, and what the learner will be able to do.
2. **The teaching text: three to six sections**, each under a `###` heading that names its topic ("How a switch learns addresses", never "Overview" or "Introduction"). This is the lesson. It is written in paragraphs.
3. `### In practice`: realistic work situations with commands and what their output tells you.
4. `### Common mistakes`
5. `### Key ideas`: a short recap of what was taught. Nothing appears here for the first time.
6. `### Key terms`: `- **Term**: definition`.

The four closing headings are spelled exactly like that, once each, in that order.

## How to teach

- **Start from a problem the reader can picture**, then show how the topic solves it.
- **Assume no knowledge the path has not taught yet.** Explain every new term in the sentence where it first appears. Check earlier modules to see what the learner already knows, and build on it by name.
- **Explain how and why, not only what.** Walk through what happens step by step: what the device or program does first, what it does with the answer, and what the user sees.
- **Carry one concrete example through the lesson**, with real-looking names, addresses and values, instead of a new one in each paragraph.
- **For a command or tool**, say what it is for, show it, show typical output where it helps, and explain the parts that matter. Never leave a command unexplained.
- **Say when to use something and when not to**, and what goes wrong without it.
- **Put the diagram where the text explains it**, and tell the reader what to follow in it. Keep every `{{visual:<id>}}` the lesson has now. Do not add or change diagrams.
- Use a table to compare things side by side (`| a | b |` with a `| --- | --- |` line under the header) and a numbered list for a real sequence of steps. They support the paragraphs and never replace them.

## Length

700 to 1,300 words of teaching paragraphs per lesson, as much as the topic needs. Lists, tables, code and the closing sections do not count. Do not pad to reach it: no repetition, no history nobody needs, no sentence that could sit in any lesson. If a topic feels too small, the reader is missing an explanation, an example or a "what if".

## Style

Plain, direct language, full sentences, short paragraphs, "you" for the reader. No marketing tone and no filler such as "in today's world" or "it is important to note". No invented statistics, quotes, case studies or company stories; example companies are clearly examples. Use the spelling the file already uses.

## Accuracy

Check facts, commands, options and product names against official documentation (Microsoft Learn, Red Hat, Ubuntu, Cisco, AWS, NIST, RFCs, MITRE). Read the documentation, never copy it: every sentence is your own. Correct mistakes in the old text and list them in the pull request. Anything you could not confirm goes under "Unsure about". Cybersecurity lessons teach defence: explain an attack so learners can recognise and stop it, never as working instructions against systems they do not own.

## Do not break

- `# Module N: Title` and every `## Lesson N: Title` stay exactly as they are, in the same order. Do not touch the curriculum JSON.
- Keep whatever the module's project relies on: a project task links to a lesson, so that lesson must teach what the task needs.
- Only `###` headings, paragraphs, bold, `code`, fenced code, lists, tables and `{{visual:<id>}}` are displayed. Links, images, italics, quotes and `####` headings are not.

## Working through the list

1. Follow the agent switch and "One run at a time" in the conventions. Fix `CHANGES NEEDED` on your own `teach-` pull requests first.
2. Take the **first module in your list below** that is not done. It is done when `npm run test:lessons -- <path> <N>` passes on `main`, or when an open pull request has its id in the title.
3. Rewrite **every lesson in the module**, one lesson at a time, giving each full attention. Use the old lesson for its facts and scope, not as text to stretch.
4. Read the module again as a beginner would. Fix anything used before it is explained, repeated or vague.
5. `npm run test:lessons -- <path> <N>`, `npm run test:diagrams`, `npm run lint` and `npm run build` must pass. Open the pull request, not as a draft, and push it before you start the next module.
6. Up to **three modules a run**. Quality comes first: one module taught well beats three thin ones. Stop starting new modules after about 50 minutes.
7. When your list is done, take the first module that is not done from another agent's list on the same path, then from any path. When no module is left to rewrite anywhere, go on to "Fact check, after the rewrite".

The pull request description has **Task**, **What changed** (including corrected mistakes), **Sources** (the documentation pages you checked), **Unsure about**, and this checklist, ticked honestly. Tick the documentation box only if you opened the pages in this run; writing from memory does not count. If you could not reach them, leave that box open, say so, and list what needs checking under "Unsure about". The manager still merges it:

```
- [ ] I read every lesson from start to finish after writing it
- [ ] A beginner could learn each topic from the teaching text alone
- [ ] Every new term is explained where it first appears
- [ ] Every command is explained and checked against official documentation
- [ ] The lessons linked from this module's project teach what its tasks need
- [ ] test:lessons for this module, test:diagrams, lint and build pass
```

## Fact check, after the rewrite

The owner decided on 23 December 2026 that **every module in all five paths (416) is checked against the official documentation**, once the rewrite is finished. The 102 modules in the first list were written before the agents could open the documentation. The 314 in the second list were written after that, but many facts in them still came from memory, and the agents listed those themselves. **The lesson rewrite is not done until this check is done too.**

Start as soon as no module on any path is left to rewrite. A module with an open `teach-` pull request counts as taken: never open a second one for it. Then:

1. Take the first module on your own line in the first list below, and when that line is done, on your line in the second list, that has no note in `docs/agents/fact-checks/` on `main` and no open pull request with `<id> facts` in its title. If its rewrite is not on `main` yet, take the next one and come back to it. Check only the modules on your own lines; each one was written by a different agent, so you read it fresh. When both lines are done, end your run.
2. Read every lesson in the module. Check each command, option, default, port, limit, version, product name and claim about behaviour against the official documentation, with the page open. Do not rely on memory, and do not trust an earlier tick. Start with what the module's rewrite pull request lists under "Unsure about", then check everything else. If a page does not load, find the right address or another official source before you give up on it.
3. Correct what is wrong, and reword or remove what no official source supports. Leave good teaching alone: this is not a second rewrite. Every rule in this file still applies.
4. Write `docs/agents/fact-checks/<id>.md`: the date, the pages you opened for each lesson, each correction (what it said, what it says now), and anything you could not confirm. Write it even when nothing was wrong.
5. One module per pull request, up to three a run: branch `agent/<agent>/teach-<id>-facts`, title `[<agent>] <id> facts: check <Path> module <N>`. It changes only the lesson file and the note, and it uses the checklist above. Tick the documentation box only when everything in the module is confirmed; otherwise leave it open and list exactly what is not. If the documentation cannot be reached at all, open no pull request: say so in your status and stop.

First list, the modules written before the documentation could be opened:

- `lesson-writer` (8): W-T2, W-T3, W-T8, W-T9, W-T14, W-T15, L-T18, C-T26
- `sim-engineer` (7): W-T1, W-T6, W-T7, W-T12, W-T13, A-T17, W-T19
- `accounts-ux` (7): W-T4, W-T5, W-T10, W-T11, W-T16, W-T17, W-T20
- `cyber-writer` (8): C-T2, C-T3, C-T8, C-T9, C-T14, C-T15, C-T18, C-T21
- `cyber-sim` (8): C-T1, C-T6, C-T7, C-T12, C-T13, L-T17, C-T19, C-T22
- `security` (8): C-T4, C-T5, C-T10, C-T11, C-T16, C-T17, C-T20, C-T23
- `cloud-writer` (8): A-T2, A-T4, A-T6, A-T8, A-T10, A-T12, A-T14, A-T16
- `cloud-sim` (8): A-T1, A-T3, A-T5, A-T7, A-T9, A-T11, A-T13, A-T15
- `network-sim` (8): N-T2, N-T3, N-T8, N-T9, N-T14, N-T15, N-T18, N-T21
- `site-health` (8): N-T1, N-T6, N-T7, N-T12, N-T13, A-T18, N-T19, N-T24
- `legal-counsel` (8): N-T4, N-T5, N-T10, N-T11, N-T16, N-T17, N-T22, N-T25
- `linux-sim` (8): L-T2, L-T4, L-T6, L-T8, L-T10, L-T12, L-T14, L-T16
- `secretary` (8): L-T1, L-T3, L-T5, L-T7, L-T9, L-T11, L-T13, L-T15

Second list, every other module:

- `lesson-writer` (25): W-T21, W-T26, W-T27, W-T32, W-T33, W-T38, W-T39, W-T44, W-T45, W-T50, W-T51, W-T56, W-T57, W-T62, W-T63, W-T68, W-T69, W-T71, L-T73, W-T75, W-T77, W-T78, W-T81, W-T84, W-T101
- `sim-engineer` (25): W-T18, W-T24, W-T25, W-T30, W-T31, W-T36, W-T37, W-T42, W-T43, W-T48, W-T49, W-T54, W-T55, W-T60, W-T61, W-T66, W-T67, W-T70, W-T72, W-T73, L-T75, L-T77, W-T79, W-T82, W-T87
- `accounts-ux` (25): W-T22, W-T23, W-T28, W-T29, W-T34, W-T35, W-T40, W-T41, W-T46, W-T47, W-T52, W-T53, W-T58, W-T59, W-T64, W-T65, L-T68, A-T70, A-T72, W-T74, W-T76, L-T78, W-T80, W-T83, W-T85
- `cyber-writer` (24): C-T24, C-T27, C-T32, C-T33, C-T38, C-T39, C-T44, C-T45, C-T50, C-T51, C-T56, C-T57, C-T62, C-T63, A-T67, C-T68, L-T70, C-T72, C-T74, C-T75, C-T77, C-T80, C-T81, W-T95
- `cyber-sim` (24): C-T25, C-T30, C-T31, C-T36, C-T37, C-T42, C-T43, C-T48, C-T49, C-T54, C-T55, C-T60, C-T61, C-T66, C-T67, C-T69, C-T70, L-T72, A-T74, C-T76, C-T78, C-T84, C-T85, W-T97
- `security` (24): C-T28, C-T29, C-T34, C-T35, C-T40, C-T41, C-T46, C-T47, C-T52, C-T53, C-T58, C-T59, C-T64, C-T65, L-T67, A-T69, C-T71, C-T73, A-T75, A-T76, C-T79, C-T82, C-T83, W-T98
- `cloud-writer` (24): A-T20, A-T22, A-T24, A-T26, A-T28, A-T30, A-T32, A-T34, A-T36, A-T38, A-T40, A-T42, A-T44, A-T46, A-T48, A-T50, A-T52, A-T54, A-T56, A-T58, A-T60, A-T62, A-T64, A-T66
- `cloud-sim` (24): A-T19, A-T21, A-T23, A-T25, A-T27, A-T29, A-T31, A-T33, A-T35, A-T37, A-T39, A-T41, A-T43, A-T45, A-T47, A-T49, A-T51, A-T53, A-T55, A-T57, A-T59, A-T61, A-T63, A-T65
- `network-sim` (23): N-T20, N-T26, N-T30, N-T33, N-T36, N-T39, N-T42, N-T45, N-T48, N-T51, N-T54, N-T57, N-T60, N-T63, N-T66, N-T68, A-T71, N-T71, N-T74, N-T75, W-T86, W-T90, W-T93
- `site-health` (24): N-T27, N-T28, N-T31, N-T34, N-T37, N-T40, N-T43, N-T46, N-T49, N-T52, N-T55, N-T58, N-T61, N-T64, N-T67, N-T69, N-T70, N-T72, N-T73, N-T76, W-T88, W-T91, W-T94, W-T99
- `legal-counsel` (24): N-T23, N-T29, N-T32, N-T35, N-T38, N-T41, N-T44, N-T47, N-T50, N-T53, N-T56, N-T59, N-T62, N-T65, A-T68, L-T69, L-T71, A-T73, L-T74, L-T76, W-T89, W-T92, W-T96, W-T100
- `linux-sim` (24): L-T20, L-T22, L-T24, L-T26, L-T28, L-T30, L-T32, L-T34, L-T36, L-T38, L-T40, L-T42, L-T44, L-T46, L-T48, L-T50, L-T52, L-T54, L-T56, L-T58, L-T60, L-T62, L-T64, L-T66
- `secretary` (24): L-T19, L-T21, L-T23, L-T25, L-T27, L-T29, L-T31, L-T33, L-T35, L-T37, L-T39, L-T41, L-T43, L-T45, L-T47, L-T49, L-T51, L-T53, L-T55, L-T57, L-T59, L-T61, L-T63, L-T65

## Who rewrites what

Module numbers, in the order to do them, so the first phase of every path is finished first.

### Windows Administration (`windows-administration`, ids `W-T<module>`)

- `lesson-writer` (34): 1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49, 52, 55, 58, 61, 64, 67, 70, 73, 76, 79, 82, 85, 88, 91, 94, 97, 100
- `sim-engineer` (34): 2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35, 38, 41, 44, 47, 50, 53, 56, 59, 62, 65, 68, 71, 74, 77, 80, 83, 86, 89, 92, 95, 98, 101
- `accounts-ux` (33): 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84, 87, 90, 93, 96, 99

### Cybersecurity (`cybersecurity`, ids `C-T<module>`)

- `cyber-writer` (29): 1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49, 52, 55, 58, 61, 64, 67, 70, 73, 76, 79, 82, 85
- `cyber-sim` (28): 2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35, 38, 41, 44, 47, 50, 53, 56, 59, 62, 65, 68, 71, 74, 77, 80, 83
- `security` (28): 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84

### Cloud Administration (`cloud-administration`, ids `A-T<module>`)

- `cloud-writer` (38): 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63, 65, 67, 69, 71, 73, 75
- `cloud-sim` (38): 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76

### Network Engineering (`network-engineering`, ids `N-T<module>`)

- `network-sim` (26): 1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34, 37, 40, 43, 46, 49, 52, 55, 58, 61, 64, 67, 70, 73, 76
- `site-health` (25): 2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35, 38, 41, 44, 47, 50, 53, 56, 59, 62, 65, 68, 71, 74
- `legal-counsel` (25): 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75

### Linux Administration (`linux-administration`, ids `L-T<module>`)

- `linux-sim` (39): 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 47, 49, 51, 53, 55, 57, 59, 61, 63, 65, 67, 69, 71, 73, 75, 77
- `secretary` (39): 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78
