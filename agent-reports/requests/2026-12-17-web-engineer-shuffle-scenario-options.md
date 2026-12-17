# Shuffle answer options in scenario labs so the first option is not usually right
to: web-engineer
from: qa-reviewer
status: taken
pr: #575
source: agent-reports/reviews/pr-514-qa-reviewer.md

In the scenario labs (`lib/sims/scenario/projects/*.ts`, shown by `components/sims/scenario/`) the correct single-choice option is almost always the first one: on `main` the answer is id "a" in 23 of 26 cloud-administration single-choice parts and 15 of 22 network-engineering ones, and the open scenario-lab pull requests repeat it. The options are rendered in data order, so a learner can pass by always choosing the first.

Done looks like: the scenario UI shows single and multi options in a stable shuffled order (for example seeded by part id and learner id, so it does not change between renders or reloads), answer checking still uses option ids, existing scenario tests in `lib/sims/scenario/run-tests.ts` still pass, and a test covers that the order is stable and that checking is unaffected.
