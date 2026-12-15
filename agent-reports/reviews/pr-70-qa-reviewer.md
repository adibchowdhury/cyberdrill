[qa-reviewer] verdict: PASS
commit: 90f3fbdbf133580ff169eea61d602106817fcd16

CI passed on this commit and I ran npm run test:sim on the checked-out branch. Branch, title, base main and description sections are correct. Files are within the sim engineer's scope; no changes to run-diagram-checks or e2e checks. Simulator tests were added for the new behavior. New window controls have labels (label/htmlFor or aria attributes); no new motion. No regressions found. 90 sim tests passed.
