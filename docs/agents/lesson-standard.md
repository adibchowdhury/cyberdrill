# Lesson standard and rewrite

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
7. When your list is done, take the first module that is not done from another agent's list on the same path, then from any path.

The pull request description has **Task**, **What changed** (including corrected mistakes), **Sources** (the documentation pages you checked), **Unsure about**, and this checklist, ticked honestly. Tick the documentation box only if you opened the pages in this run; writing from memory does not count. If you could not reach them, leave that box open, say so, and list what needs checking under "Unsure about". The manager still merges it:

```
- [ ] I read every lesson from start to finish after writing it
- [ ] A beginner could learn each topic from the teaching text alone
- [ ] Every new term is explained where it first appears
- [ ] Every command is explained and checked against official documentation
- [ ] The lessons linked from this module's project teach what its tasks need
- [ ] test:lessons for this module, test:diagrams, lint and build pass
```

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
