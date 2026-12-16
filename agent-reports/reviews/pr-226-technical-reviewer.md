[technical-reviewer] verdict: PASS
commit: 1c45851d9d345152dcd69423013e513363eced3b

- Checked against docs/agents/diagram-standard.md: built on NetworkMap, two-dimensional layout, looping coloured traffic, no step text or controls, registered, lesson title and section structure unchanged, no check files touched. Cloud module 7 lesson 5. A CanNotDelete lock on a resource group blocks deletion even for an admin, and tags on resources are not inherited from the group by default: both correct per Microsoft Learn (lock resources, tag resources).
- Nit (not blocking): the test group is deleted at the start but later still sends usage to the cost report; a short note that the test group's VM remains or a different cue would remove that inconsistency.
