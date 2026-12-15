[qa-reviewer] verdict: PASS
commit: d0ca8d73e35bcf914d58e961c003ec1d96478227

- CI passes. One file changed (curriculum JSON) plus backlog tick (#43 changes only the JSON); paths.ts untouched, so the path stays Coming Soon.
- JSON checks: 8 phases, modules numbered 1..N with no gaps, 5 lessons per module. Build validates the shape and slug uniqueness.
- Outline only, so no facts to check yet.
