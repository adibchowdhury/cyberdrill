[qa-reviewer] verdict: PASS
commit: 38709075ad011bc75628ffcbe77420bab16f5e2a

- CI passes. Allowed files: sequence-nav.tsx, a new e2e spec and the backlog tick. No change to diagram checks.
- Accessibility: the two nav landmarks now have unique names and the prev/next links name their destination; link names start with the visible text (Previous/Next), so label-in-name (WCAG 2.5.3) holds. New e2e spec checks headings, landmarks and the labelled figure.
- Minor, not blocking: the e2e spec depends on the network-engineering lesson-1 path existing.
