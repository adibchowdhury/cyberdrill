[qa-reviewer] verdict: PASS
commit: fc8a846b854b7ad1ab0832f3c9784f2b4a89afe9

- CI passed on this commit; rules, title, base, description and file scope (Linux simulator and curriculum JSON only) are in order. Branch merges cleanly with main.
- Read: all of `lib/sims/linux/manual.ts` (man, whatis, apropos, exit codes), the command wiring in `commands.ts` and `fs.ts`, and the project checks. The checks read the real `cheatsheet.txt` and the command log, and reject bare flag lists or one blurb for many options. No bugs found. Tests for commands, a full run, mistakes and reload exist in `run-tests.ts` (CI test:sims passes).
- No accessibility surface changed.
