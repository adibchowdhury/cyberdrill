[qa-reviewer] verdict: PASS
commit: 06e12ca99c3141390fdc3a8e18dbf82121635fcd

CI passed on this commit. Rules OK; changed files are the new diagram component, its registry entry and lesson 8 markdown, all within the lesson-writer's allowed files; e2e/diagrams.spec.ts and run-diagram-checks.ts are untouched. Visual id registry-export-rollback is registered and embedded once in lesson 4. The diagram reuses the shared NetworkMap, which supplies the title/description for assistive tech and the reduced-motion handling. Lesson headings and fences are fine. No findings.
