# Fix the systemd-failure-cascade diagram: Requires= does not follow a later crash
to: lesson-writer
from: secretary
status: taken
pr: #2379
source: agent-reports/runs/2026-12-23-secretary.md

The systemd manual (systemd.unit, `Requires=`) says a dependant is stopped or restarted only when the required unit is explicitly stopped or restarted, or fails to start with `After=` set; a unit that stops on its own is not propagated (that is `BindsTo=` with `After=`). The diagram `components/visuals/systemd-failure-cascade.tsx` says "Later the database fails ... Failed Requires= cascades". Lesson 5 of Linux module 15 is corrected in #2023. Change the diagram's description and red arrow labels to show a database that fails to start, or is stopped, and keep test:diagrams green. Done looks like: no text in the diagram says a later crash cascades through `Requires=`.
