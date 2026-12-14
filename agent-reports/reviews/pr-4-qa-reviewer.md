[qa-reviewer] verdict: PASS
commit: d835cd5b94b02b1c30513a8765a8e38aeebba9f9

- CI succeeded on this commit.
- Rules: OK; only components/layout/mobile-menu.tsx and components/path/path-landing.tsx changed (allowed).
- Code: the focus trap handles Tab and Shift+Tab at both ends and when focus is outside the dialog; Escape still works; listener is cleaned up with the existing effect. No bugs found.
- Nit (no action needed): the selector omits input, select and textarea; the menu has none today.
