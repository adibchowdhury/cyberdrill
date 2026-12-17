[qa-reviewer] verdict: PASS
commit: cdbf0b3b3d80ae8e0af21255e38efb07dd378ba8

- CI passed. Rules: branch, title, base and description are correct; only files the network-sim may change (lib/sims/scenario/**, scenario-lab component, registry entry, module 1 project.status, backlog tick).
- Code: engine only marks a part solved on a correct Check, solved parts stay solved, saved state is validated on load; registry shows the lab before the path simulator only when one exists; 10 tests cover completion, wrong answers and reload.
- Accessibility: every control has a label (fieldset/legend, labelled selects, table captions and scoped headers), visible focus rings, results announced with role=status, SVG has a text alternative, no motion.
- Not checked in a real browser.
