[qa-reviewer] verdict: PASS
commit: 29f0e0862a7bc01a1efb264277ec83d7a505f4be

- CI (Lint, test and build, including e2e) passes on this commit. Title, branch, base, description sections and file list are in order; web-engineer may change every file.
- Code: share image renderer is text only, no invented numbers. Path and lesson cards read titles from curriculum data; twitter-image re-exports the og image. New e2e spec covers home, path and lesson.
- Nit (no change required): in app/path/[path]/[phase]/[module]/lessons/[lesson]/opengraph-image.tsx, if a lesson slug does not match, the subtitle would read 'Lesson undefined of ...'; only reachable for URLs that 404 anyway.
- Nit: images were not viewed by eye (author says so). Light text on #18181b has ample contrast.
