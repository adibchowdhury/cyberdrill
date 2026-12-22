# Project pilot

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
- **Concept modules** (physical security, social engineering, threats, the cloud model, how networks work) use an **interactive isometric 2.5D scene**: an angled "dollhouse" view of a real place (an office, a comms room, a data center, a street of shops) drawn with real objects. The learner clicks objects to inspect them, drags equipment into place (a badge reader onto a door, a camera onto a wall, a cable into a port), and sees the change drawn in the scene (a camera's view cone appears, an alarm light turns on, the propped door closes). Checks read what is in the scene.
- **Network Engineering** uses both: a **topology canvas** like Packet Tracer (drag routers, switches, PCs and firewalls onto a canvas, cable their ports, double-click a device to open its console or config tabs, watch packets move along the cables when testing) for design and configuration, and **isometric rack and office scenes** for physical-layer work (cabling, racks, Wi-Fi placement).
- **Cybersecurity** uses the tool that fits each module: a **SOC console** (SIEM search, alert triage, EDR process trees, host isolation), **attacker and defender desktops** (a Kali-style Linux desktop with terminal tools against lab machines, and the Windows or Linux hosts being hardened), **isometric scenes** for people- and place-based topics, and **look-alikes of real security products** (a firewall manager, an email gateway, a vulnerability scanner report).
- **Cloud Administration** uses an **Azure-style portal with a Cloud Shell**, and a live resource diagram that redraws as the learner builds.
- **Length:** no fixed length. A project is as big as its module's content needs; advanced modules get longer, more complex projects.
- **Feedback:** live. Tasks tick off as soon as they become true. When a learner seems stuck on a task for a while, the HackLynx lynx (`components/brand/mascot.tsx`) offers a hint that points the way without giving the answer. Mistakes get a gentle correction: the task stays unticked with a short note on why, no drama.
- **Deliverable:** when every task is done, the project generates a one-page report the learner can download: the ticket, what they did (taken from the simulation state, never typed in for them), and before and after views. The lynx celebrates (`<Mascot mood="celebrate" />`).
- **Never** a page of dropdowns, radio buttons or text boxes standing in for the work, and no multiple-choice project. A real product's own settings dialog or rule table is fine inside the simulated tool, because that is what the real job looks like; a form that replaces the tool is not.
- **Same honesty rules:** never fake a check, every task uses only what the module's lessons teach, no real systems, the "HackLynx simulation" label, keyboard and screen-reader access (scene objects are buttons with names, and every drag has a keyboard way to do it).

Where `docs/agents/path-simulators.md` or an agent's own file says otherwise, this file wins.

## The pilot

Only these eight projects, the first two modules of each path except Windows Administration. Each is rebuilt from scratch to the standard above, even where a "hands-on" version was already merged. Keep the project's slug; you may change its title and story in the curriculum JSON when the old one describes explaining rather than doing (for example "Explain the Cloud to the Board"), keeping it true to the module's lessons.

| Id | Path, module | Current project | Agent |
|---|---|---|---|
| N-P1 | Network Engineering, module 1: How Networks Work | Map How Data Moves in an Office | `network-sim` |
| N-P2 | Network Engineering, module 2: The OSI and TCP/IP Models | Troubleshoot Layer by Layer | `network-sim` |
| L-P1 | Linux Administration, module 1: What Linux Is and Where It Runs | Pick a Distribution for a Small Office Server | `linux-sim` |
| L-P2 | Linux Administration, module 2: Build a Linux Lab | Stand Up a Training Lab VM | `linux-sim` |
| C-P1 | Cybersecurity, module 1: What Cybersecurity Is | Explain Security to a New Hire | `cyber-sim` |
| C-P2 | Cybersecurity, module 2: Threats, Actors and the Attack Lifecycle | Map an Attack for the Board | `cyber-sim` |
| A-P1 | Cloud Administration, module 1: What Is Cloud Computing | Explain the Cloud to the Board | `cloud-sim` |
| A-P2 | Cloud Administration, module 2: Shared Responsibility and Cloud Security Basics | Map Who Secures What | `cloud-sim` |

Every other agent does no project work during the pilot.

The isometric scene kit is shared. `cyber-sim` builds it as part of C-P1, in `components/scenes/` and `lib/scenes/` (a scene of tiles, walls and placed objects, clickable and draggable objects with keyboard equivalents, and state the checks can read), and the others use it rather than making their own. Until it is merged, an agent who needs it works on its other pilot project first, or builds on the open C-P1 branch and says so in its pull request.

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
   - The report generates from the simulation state.
   - Keyboard and screen reader can complete it.
   - Screenshots looked at and linked.
7. Then mark it **ready for review**. The manager merges a pilot pull request once it is ready (not a draft), CI is green, it has no conflicts and its description has the design, the screenshots and the ticked checklist; the merge bot stays off. When one merges, the secretary adds a line to the owner's to-do: "Review <path> module <N>: <project title>" with the live project link. **The owner reviews every pilot project on the live site.** If the owner asks for changes, they come back as a request: make them in a new pilot pull request for the same item, push, and update the screenshots.
8. Status file and run log as the conventions describe.

When the owner has approved the pilot, the approved projects become the patterns for the rest of the rebuild, and this file will list the next items.
