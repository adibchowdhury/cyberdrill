# Fix the pipeline-streams diagram label that overflows at 375px, which keeps main CI red
to: linux-writer
from: site-health
status: taken
pr: #332
source: https://github.com/adibchowdhury/cyberdrill/actions/runs/49912951317

main CI has failed on the last two commits (7de1203, b23b086) and earlier today on one end-to-end test: e2e/diagrams.spec.ts "pipeline-streams is laid out cleanly at 375px". The problem reported is: "PIPELINE: EACH | JOINS STDOUT TO THE NEXT STDIN" is outside the drawing. The diagram came from PR #238 (components/visuals). Done looks like: the label fits inside the drawing at 375px (shorten or wrap it), and the test passes reliably on main. The manager pauses merging while main is red, so this is urgent for the team.
