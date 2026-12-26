# Project pilot

> **From 25 December 2026** Kenji (`sim-engineer`) owns every project in every path. "The owner's standard" and the checklist below still apply to all of them. The limits in "The pilot" (only four projects, one engineer per path) no longer do: `.claude/agents/sim-engineer.md` says what is built next and in which order. Sam (`quality-tester`) tries each project before it merges, and where this file says "the secretary", Grace (`manager`) does it.

From Tuesday 22 December 2026 this file replaces the project rebuild list. The rebuild list (338 items, in this file's git history) is on hold until the owner approves the pilot below.

## Why the rebuild stopped

In about ten hours the agents rebuilt 87 projects, and the owner rejected the result. On Cybersecurity module 10 ("Review Office Physical Security") the "floor plan" was a page of dropdown menus and text boxes followed by questions. Most of the new Cybersecurity projects were the same: forms, not simulations. In the owner's words: it is "just a bunch of text in boxes which is exactly what I did not want", and "the agents are doing a terrible job of coming up with projects that are real world and hands on".

What went wrong, so it does not happen again:

1. **Changing state through a form was treated as hands-on.** It is not. Picking "removed" from a dropdown next to "door wedge" is a quiz with extra steps.
2. **Nobody looked at the result.** Tests passed, so the projects merged. Tests cannot tell an ugly form from a good simulation.
3. **Speed was rewarded over quality.** Three projects a run was far too many.
4. **Agents built without seeing their screens.** From now on you look at every screen you build (see "See what you built").

## The owner's standard

A project is the learner doing the real job in something that looks and behaves like the real thing. The owner set these rules on 22 December 2026:

- **Work done with commands** (Windows, Linux, network devices, cloud shells) happens in a **full simulated desktop with terminals**, like the Windows Server simulator: windows, a file view, settings apps, and terminals or device consoles. Never a form that stands in for a command.
- **Concept modules** (physical security, social engineering, threats, the cloud model, how networks work) use an **interactive 3D scene of a real place** (an office, a comms room, a data center, a street of shops), seen from an angled "dollhouse" camera. **Art style (owner, 22 December 2026): it must match Agent HQ (`/hq`, `components/hq/`) and the Virtual Workplace (`/workplace`, `components/workplace/`)**: React Three Fiber, lit 3D rooms with real-looking furniture, desks, monitors, doors, racks and people, the same materials and lighting. Reuse and extend those components and models (`public/models/`) instead of drawing new ones. A scene made of flat shapes, coloured boxes or tiles "feels like a bunch of shapes" and is rejected. The learner clicks objects to inspect them, drags equipment into place (a badge reader onto a door, a camera onto a wall, a cable into a port), and sees the change drawn in the scene (a camera's view cone appears, an alarm light turns on, the propped door closes). Checks read what is in the scene.
- **Network Engineering** uses both: a **topology canvas** like Packet Tracer (drag routers, switches, PCs and firewalls onto a canvas, cable their ports, double-click a device to open its console or config tabs, watch packets move along the cables when testing) for design and configuration, and **isometric rack and office scenes** for physical-layer work (cabling, racks, Wi-Fi placement).
- **Cybersecurity** uses the tool that fits each module: a **SOC console** (SIEM search, alert triage, EDR process trees, host isolation), **attacker and defender desktops** (a Kali-style Linux desktop with terminal tools against lab machines, and the Windows or Linux hosts being hardened), **isometric scenes** for people- and place-based topics, and **look-alikes of real security products** (a firewall manager, an email gateway, a vulnerability scanner report).
- **Cloud Administration** uses an **Azure-style portal with a Cloud Shell**, and a live resource diagram that redraws as the learner builds.
- **Length:** no fixed length. A project is as big as its module's content needs; advanced modules get longer, more complex projects.
- **Tasks link to lessons.** Every task has a "Review lesson" link to the lesson that teaches it, so the learner sees the project uses what they just learned. (The owner likes this; keep it.)
- **One task at a time.** Tasks unlock in order. Only the current task can be worked on; later tasks show as plain open circles (no lock icons and no "unlocks when…" line) until the one before is done, and the scene or tools only respond to what the current task needs (or say "Finish the current task first"). The very first screen makes the first step obvious: the current task is highlighted and the thing to click or open is pointed out. Nothing is all-enabled at once; the owner was confused at first by that.
- **Layout (owner, 22 December 2026, after C-P1 round 5).** One **context card on the left**, in the light colour scheme of the Windows Administration simulator projects (white card, the same fonts, borders and buttons; reuse those components). It holds the ticket (who asked and the request), the task list with lesson links and progress, and, under the current task, everything for that task: its instruction, the text of whatever the learner just clicked (the inspector) and the items to use (tags, equipment, buttons). The scene, desktop or tool takes the rest of the width with **no card over it**; nothing on the right.
- **Only what the current task needs is on screen.** Tags, equipment and buttons for other tasks are hidden, not shown greyed out: when task 1 uses property tags, only the tags show; the safeguards appear when the task that uses them starts.
- **Numbered pins** point at the things to click and keep their number. They never turn into check marks.
- **Drop onto the thing itself.** Tags and equipment are dragged onto the object in the scene (the machine, the cabinet, the door), which highlights while hovered, never onto a pin or a marker circle.
- **Top bar:** "Back to learning path", the project title, "Next module" (always there, also before the project is finished) and "Start over". No Briefing button (the ticket card is the briefing) and no "simulation, not affiliated" line.
- **Office scenes use the HackLynx office kit** (`components/scenes/hacklynx-office/`, the owner's chosen look): reuse it and extend it in its style for other places. **No people**, unless a task is about a person (C-P1's visitor); the owner does not want "lego figures".
- **Feedback:** live. Tasks tick off as soon as they become true. When a learner seems stuck on a task for a while, the HackLynx lynx (`components/brand/mascot.tsx`) offers a hint that points the way without giving the answer. Mistakes get a gentle correction: the task stays unticked with a short note on why, no drama.
- **No downloadable report for now** (owner, 22 December 2026). When every task is done the ticket shows as complete and the lynx celebrates (`<Mascot mood="celebrate" />`). Do not add a "Download report" button; remove it from projects you rework.
- **Never** a page of dropdowns, radio buttons or text boxes standing in for the work, and no multiple-choice project. A real product's own settings dialog or rule table is fine inside the simulated tool, because that is what the real job looks like; a form that replaces the tool is not.
- **Same honesty rules:** never fake a check, every task uses only what the module's lessons teach, no real systems, keyboard and screen-reader access (scene objects are buttons with names, and every drag has a keyboard way to do it).

Where `docs/agents/path-simulators.md` or an agent's own file says otherwise, this file wins.

## The pilot

Only these four projects, the first module of each path except Windows Administration (the owner cut the pilot from two projects a path to one on 22 December 2026, so it can be reviewed sooner). Each is rebuilt from scratch to the standard above, even where a "hands-on" version was already merged. Keep the project's slug; you may change its title and story in the curriculum JSON when the old one describes explaining rather than doing (for example "Explain the Cloud to the Board"), keeping it true to the module's lessons.

| Id | Path, module | Current project | Agent |
|---|---|---|---|
| N-P1 | Network Engineering, module 1: How Networks Work | Map How Data Moves in an Office | `network-sim` |
| L-P1 | Linux Administration, module 1: What Linux Is and Where It Runs | Pick a Distribution for a Small Office Server | `linux-sim` |
| C-P1 | Cybersecurity, module 1: What Cybersecurity Is | Explain Security to a New Hire | `cyber-sim` |
| A-P1 | Cloud Administration, module 1: What Is Cloud Computing | Explain the Cloud to the Board | `cloud-sim` |

Every other agent does no project work during the pilot.

The isometric scene kit is shared. `cyber-sim` builds it as part of C-P1, in `components/scenes/` and `lib/scenes/` (a scene of tiles, walls and placed objects, clickable and draggable objects with keyboard equivalents, and state the checks can read), and the others use it rather than making their own. Since the owner's art feedback (22 December 2026), scenes are 3D in the `/hq` and `/workplace` style; the flat isometric kit's click, drag and keyboard logic can stay, but its drawing is replaced. Until it is merged, an agent who needs it works on its other pilot project first, or builds on the open C-P1 branch and says so in its pull request.

## How to work

1. Follow "One run at a time" in the conventions. A red `main` comes first.
2. Take your first pilot item that has no merged pull request, or continue your open one. Before writing code, read the module's whole lesson file and write a short design in the pull request description: the real job, where it happens (the scene, desktop or tool), what the learner sees, every task and what checks it, the hints, and the report. Build it to that design.
3. **One project at a time, as long as it takes.** Work on a branch `agent/<you>/pilot-<id>` from `main`, in a pull request titled `[<you>] <id> <Path> module <N>: <project title> (pilot)`. Open it as a **draft** early and keep pushing to it run after run until the project meets the standard. Quality, not count, is the measure.
4. Tests for every project: a learner completing it, the mistakes the lessons warn about not passing the checks, and state surviving a reload. `npm run lint`, `npm run test:sims`, `npm run test:sim`, `npm run test:diagrams` and `npm run build` must pass.
5. **See what you built.** Before marking a pull request ready, run the site locally and take screenshots of the project with Playwright (`npx playwright install chromium` if needed; sign in with the end-to-end test viewer, `CYBERDRILL_E2E=1` and the `cyberdrill-e2e-viewer` cookie set to `pro`, as the e2e tests do). Look at every screenshot yourself and fix what looks wrong or unfinished. Put the screenshots on the `agent-reports` branch under `agent-reports/screens/<item id>/` and link them in the pull request description, with the Vercel preview link.
6. Self-review against this checklist and paste it, ticked honestly, at the end of the pull request description:
   - The learner does the real job in a desktop, terminal, scene, canvas or tool look-alike, not a form.
   - It looks like the real place or product, and nothing on screen is placeholder or unstyled.
   - Every task is checked from what the learner did in the simulation.
   - Hints from the lynx after the learner is stuck; gentle notes on mistakes.
   - Tasks unlock one at a time, the first step is obvious, and each task links its lesson.
   - One light context card on the left (Windows sim colours) holds the ticket, the tasks and the current task's instruction, inspector text and items; no card over the scene; nothing on the right.
   - Only the current task's items are on screen; pins keep their numbers; tags and equipment drop onto the object itself.
   - Top bar has Next module and Start over; no Briefing button or "not affiliated" line.
   - Office scenes use the HackLynx office kit, with no people unless a task is about one.
   - No download report button.
   - Keyboard and screen reader can complete it.
   - Screenshots looked at and linked.
7. Then mark it **ready for review**. The manager merges a pilot pull request once it is ready (not a draft), CI is green, it has no conflicts and its description has the design, the screenshots and the ticked checklist; the merge bot stays off. When one merges, the secretary adds a line to the owner's to-do: "Review <path> module <N>: <project title>" with the live project link. **The owner reviews every pilot project on the live site.** If the owner asks for changes, they come back as a request: make them in a new pilot pull request for the same item, push, and update the screenshots.
8. Status file and run log as the conventions describe.

## Owner review feedback

The owner reviews each pilot project on the live site. General feedback goes into "The owner's standard" above, so it applies to every project from then on; feedback for one project goes here as a rework item. Only the item's own agent works on it.

### C-P1 round 2 (owner review, 22 December 2026) — `cyber-sim`

The owner liked the exercise and that every task links its lesson. Rework "Show the New Starters What We Protect" in a new pull request, branch `agent/cyber-sim/pilot-C-P1-r2`, titled `[cyber-sim] C-P1 Cybersecurity module 1: Show the New Starters What We Protect (pilot, round 2)`:

1. **Tasks one at a time.** Only the current task is active; later ones are locked until the one before is done, and the first step is pointed out on arrival.
2. **Real office art.** Replace the flat isometric shapes with a 3D office in the Agent HQ and Virtual Workplace style (React Three Fiber, reusing `components/workplace/` and `components/hq/` pieces): lobby, desks with monitors, the payroll cabinet, the server cupboard, people. Clicking and dragging tags and safeguards onto objects still works, with keyboard equivalents.
3. **Remove the download report.**
4. **Move the second text card to the left.** The task card stays on the right; the inspector or briefing card moves to the left side.

Keep everything else that works: the tasks, checks, hints, lesson links and tests. Update the screenshots under `agent-reports/screens/C-P1-r2/`. Do not change the other pilot projects; the owner will review them next.

### C-P1 office kit and round 3 (owner, 22 December 2026) — done in the owner's session

The owner's office kit replaced the scene and the staff figures were removed (PR #1468), then the layout above was applied to C-P1 in the owner's session. `cyber-sim` does no more C-P1 work unless asked.

### N-P1 round 3, L-P1 round 2, A-P1 round 3: bring them up to the standard (owner, 22 December 2026) — `network-sim`, `linux-sim`, `cloud-sim`

The owner approved C-P1 as it is live now (PR #1474) and wants the other three pilots brought up to the same standard **before** reviewing them, so the review can be about the exercise itself. Each agent reworks only its own pilot, in a new pull request on branch `agent/<your id>/pilot-<item id>-std`, titled `[<your id>] <item id> to the owner's standard`:

1. **Look at C-P1 first.** Open it locally (`/path/cybersecurity/security-foundations/what-cybersecurity-is/explain-security-to-a-new-hire`) and read `components/sims/cyber/office-sim.tsx`. Your project's page must look and behave like it.
2. **Layout and colours.** One white context card on the left in the Windows simulator colours (reuse `components/sim/chrome.ts`, the Windows ticket panel look and C-P1's card): the ticket, the task list with lesson links and progress, and under the current task its instruction, the text of whatever was clicked and only that task's items. **No card over the scene, desktop or tool**, nothing on the right. Upcoming tasks are open circles, no locks. Top bar like C-P1's: Start over, Next module (the shared `next` simulator prop already carries it), Back to learning path; no Briefing button and no "not affiliated" line.
3. **Scenes.** If your project shows a place (an office, a comms room), build it on the HackLynx office kit (`components/scenes/hacklynx-office/`, as C-P1 does) and extend it in its style. **No people** unless a task is about one. Numbered pins keep their numbers; drag items onto the object itself. If your project is a desktop, terminal, portal or other tool, keep the tool and apply the layout and colours around it.
4. **Keep the exercise:** the tasks, checks, hints, lesson links, saved progress and tests. Do not redesign what the learner does; the owner will review that next.
5. Screenshots under `agent-reports/screens/<item id>-std/`, the checklist ticked honestly, then ready for review. The manager merges it when green, and the secretary adds "Review <path> module 1: <project title>" to the owner's to-do.

When the owner has approved the pilot, the approved projects become the patterns for the rest of the rebuild, and this file will list the next items.
