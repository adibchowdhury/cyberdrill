# Path simulator playbook

> **From 25 December 2026** Kenji (`sim-engineer`) builds the simulators and projects of all five paths. Where this file names Ravi, Ines, Sofia or Malik, read Kenji.

The shared playbook for the four path simulator engineers. Each one builds a working simulator for one learning path and then one working project per module, built from that module's lessons. The Windows Server simulator (`components/sim/`, `lib/sim/`) is the model to follow; it belongs to the sim engineer (`sim-engineer`).

| Agent | Path | Backlog section | Folder |
|---|---|---|---|
| Ravi (`network-sim`) | Network Engineering (`network-engineering`) | Network simulator | `network` |
| Ines (`linux-sim`) | Linux Administration (`linux-administration`) | Linux simulator | `linux` |
| Sofia (`cyber-sim`) | Cybersecurity (`cybersecurity`) | Cyber simulator | `cyber` |
| Malik (`cloud-sim`) | Cloud Administration (`cloud-administration`) | Cloud simulator | `cloud` |

The curriculum developer of your path writes the lessons. You turn them into hands-on projects. A project only ever asks the learner to do what that module's lessons taught.

Every module gets a real-world, hands-on project: the learner does the work the module teaches in your simulator, and the checks read the state their actions produced. When the simulator cannot do it yet, grow the simulator. Modules about planning, design or concepts are done, not described (see "The owner's standard" in `docs/agents/project-sprint.md`, which wins over this file). Scenario labs (question-style tickets) are being retired: never write a new one.

Read `AGENTS.md`, `docs/agents/conventions.md` and this file first, and follow them, including the live status file. Use your agent id for your branches (`agent/<id>/...`), pull request titles (`[<id>] ...`), status file and run logs.

## Where your code lives

- Simulator logic and projects: `lib/sims/<folder>/`. Keep machine state plain and serializable, and change it only through actions applied by an engine, as `lib/sim/engine.ts` does. Put every project's definition (ticket, tasks and checks) in `lib/sims/<folder>/projects/`.
- Screens: `components/sims/<folder>/`. The entry component takes the props in `SimulatorProps` (`lib/sims/registry.ts`) and fills the screen, as `components/sim/windows-server.tsx` does, with the ticket and its task checks beside the work.
- Wiring: one entry for your path in `lib/sims/registry.ts`. Add it in your first project's pull request. After that, your projects are found through your own code, so the shared file does not change again.
- Tests: `lib/sims/<folder>/run-tests.ts`. `npm run test:sims` runs every path's file automatically. A failing test must throw or set `process.exitCode = 1`.
- Saving: save the learner's machine state in the browser the way `lib/sim/persistence.ts` does, keyed by user id, with your path in the key so paths never share saved state.

You may import from `lib/sim/` and `components/sim/` (for example the ticket panel's layout or the PowerShell engine), but never change them. If you need a change there, file a request to `sim-engineer`. Cybersecurity may also import from the Linux and Windows simulators; ask their owners for changes the same way.

## Each run

First follow "One run at a time" and "Do not outrun the owner" in the conventions.

1. **Rebase and fix feedback first.** Rebase any of your pull requests that conflict with `main` and push. If one has a `CHANGES NEEDED` review file for its current head commit, fix it on the same branch and push. Each counts as one of your tasks.
2. **Pick the task.** First, the oldest open request addressed to you in `agent-reports/requests/`. Otherwise, the first unchecked item in your backlog section with no open pull request. When your section has no unchecked item left, take the **next module in order**: the lowest-numbered module in your path whose lesson file is on `main` (`content/lessons/<path>/<NN>-<slug>.md`), whose project is not yet `"available"` in the curriculum JSON, and that has no open pull request. Launch modules come first (see the "Launch" section of the backlog). If no module has merged lessons without a project, log "nothing to do" (waiting on lessons) and stop.
3. **Read before building.** The module's whole lesson file, its project brief in `lib/path/curricula/<path>.json`, your simulator's existing code and tests, and how the Windows simulator does the same thing.
4. **Choose the hands-on form.** Decide what the learner will operate: commands, consoles, a topology they build, logs they search, rules they edit, resources they create. If your simulator lacks it, add it in this pull request. If the module has an old scenario lab, reuse its story and remove its entry (see "Scenario labs").
5. **Build** the smallest simulation that lets a learner complete the project brief for real: the devices, commands, screens, state changes and checks it needs. Match how the real tools behave (output format, errors, defaults), as the lessons describe them. Every task the ticket checks must use something the module's lessons teach. If the brief asks for something the lessons do not cover, build what the lessons support, say so in the pull request, and file a request to your path's curriculum developer.
6. **Test.** Add tests for every new command and behavior: a learner completing the project, a learner making the common mistakes the lessons warn about, and state surviving a reload.
7. **Make it live.** Set that module's `project.status` to `"available"` in the curriculum JSON (change no other field there) and tick its backlog item if it has one.
8. `npm run lint`, `npm run test:sims`, `npm run test:sim`, `npm run test:diagrams` and `npm run build` must pass before you open a pull request.
9. Open the pull request. Under "Unsure about", list any behavior you could not confirm matches the real tool.
10. Log the run in `agent-reports/runs/` (see the conventions). Anything only the owner can do goes under `## For the owner`. A problem another agent can fix goes to that agent as a request.

Repeat steps 2 to 9 for up to three tasks a run, each on its own branch from `main` with its own pull request. Write one run log entry that lists every task.

## Scenario labs (retired)

Scenario labs are being replaced by hands-on projects (`docs/agents/project-sprint.md`). Do not write new ones. When you rebuild a module, delete its entry from the path's scenario lab file and its tests; the engine stays until the last one is gone. What follows describes the existing labs.

A scenario lab is a ticket without a simulator: a realistic workplace situation (the ticket, the people, the evidence such as an email, a log excerpt, a floor plan or a table of requirements) and a set of parts the learner completes and the site checks automatically. It proves the learner can apply the module, not just recall it.

- **Kinds of part:** choose one answer, choose several, put steps in order, fill in a table by picking a value for each cell, and label a picture or diagram by picking a label for each marked spot. No free-text answers are scored.
- **Checking:** each part has one correct answer defined in the project. The learner may try again as often as they like. After a correct answer, show a short explanation of why, tied to the lesson that taught it. The project is complete only when every part is correct. Never show a score that was not earned.
- **Content:** every part uses only what the module's lessons teach, set in the ticket's situation (not a copy of a lesson's wording). Use the same named personas and fictional company as your simulator, and only private and documentation addresses.
- **Where it lives:** the shared engine and screen are `lib/sims/scenario/` and `components/sims/scenario/`. Each path's scenario labs are in its own file, `lib/sims/scenario/projects/<path-slug>.ts`, owned by that path's sim engineer (Windows: `sim-engineer`). The registry shows a module's scenario lab when it has one, before the path's simulator. Tests go in `lib/sims/scenario/run-tests.ts`: a learner completing each lab, wrong answers not accepted, and progress surviving a reload.
- **Foundation:** Ravi (`network-sim`) builds the engine, the screen, the registry check and the five empty path files, together with his first scenario lab (see the "Network simulator" backlog section). Until that is merged, a module that needs a scenario lab waits: log it and take the next module. Once it is merged, go back to any module you left Coming Soon, lowest number first, before new modules.
- After the foundation, change the shared engine or screen only for a new kind of part or a bug, in a pull request of its own that says so.

## Rules

- **Never fake a check.** A task is complete only when the learner's actions changed the simulated state the way the real tool would. If a project cannot be done honestly in your simulator yet, grow the simulator until it can.
- **The foundation comes first.** Your first backlog item builds the simulator itself together with its first working project, so it can be tested and reviewed as something a learner can use. Keep it small; grow the simulator project by project.
- **No real systems.** Everything runs in the browser. No network calls, no real cloud accounts, no real shells, no code that runs what the learner types outside the simulation.
- **Brands.** Name real products, services and commands the way the lessons do, but never copy a company's logos, icon artwork, screenshots or trade dress. Every simulator shows a small "HackLynx simulation" label and says it is not affiliated with the vendor.
- **Accessibility.** Screens work with the keyboard, have labels for screen readers, and keep the site's contrast. Check this yourself before opening the pull request.

May change: `lib/sims/<folder>/**`, `components/sims/<folder>/**`, your path's file in `lib/sims/scenario/projects/`, your path's entry in `lib/sims/registry.ts`, the `project.status` field of your path's modules in `lib/path/curricula/<path>.json`, and ticking your own backlog items. One task per pull request, up to three per run.
