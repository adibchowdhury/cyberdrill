[qa-reviewer] verdict: PASS
commit: a8affbac3b05910faa0ece7e513e9d7c8fa63a06

Linux module 7 project (INC-3007) with new nano/vim editors. CI "Lint, test and build" succeeded. Rules: base main, branch and title correct, one task, description has Task, What changed and Unsure about, and only Linux simulator, its component and curriculum files changed.

Read in full: `lib/sims/linux/editor.ts`, `components/sims/linux/editor-screen.tsx`, the `linux-server.tsx`, `engine.ts`, `commands.ts` and `types.ts` changes, `projects/fix-a-broken-configuration-file.ts`, the project index and the curriculum change. Read only the test names in `run-tests.ts` (17 new tests covering nano, vim, substitute, reload survival and both completion paths); I relied on CI for their result.
- Logic: no crash or broken path found. Editor state is plain data in `MachineState.editor`, so it survives the saved-state round trip (`acceptSavedLinux` keeps it); `pressKey` clones state so React updaters stay pure; exits, `:q` guards, nano's save question and the read-only `view` behave consistently. The project's checks are sound: the backup must exist before the first edit, the saved file must equal the expected text exactly (so `metrics_port` is untouched), and verify needs a reader command after the last edit with the editor closed.
- Accessibility: the editor grid is focusable with `role="application"`, a label, a visible focus ring, and a polite status line with a plain-text summary; the visual grid is `aria-hidden`; shortcut buttons are clickable and the same keys work from the keyboard; the terminal input regains focus when the editor closes.
- Notes, not blocking:
  1. Touch devices: the editor is a focusable div, so a phone or tablet shows no on-screen keyboard and the lab cannot be done there. Worth a hidden input or a note.
  2. `:s/^/# /` style substitutions report "Pattern not found" because empty matches are skipped. The lesson does not teach anchors, so the project is unaffected.
  3. The author did not view the screen in a browser (they say so); a human glance at the layout is sensible.
