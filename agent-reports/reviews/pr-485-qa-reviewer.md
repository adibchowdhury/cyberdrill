[qa-reviewer] verdict: PASS
commit: 30cb4010df5726625ba15afc5b83f3fb314cb4fd

Network module 8 scenario lab (firewall allow list). CI succeeded on this commit; I also ran `npm run test:sims` on the branch: pass (scenario 56 tests). Rules fine: branch, title, base main, one task, description has Task, What changed and Unsure about. Files: curriculum JSON status for module 8 only, the scenario project, and one added test.
- Read the whole lab: 8 parts, each answer key matches its explanation and the lesson cited (PostgreSQL 5432, SMTP submission 587, NTP UDP 123, DNS on UDP and TCP 53, server-side destination port, refused vs timed out, ICMP statements, SYN/SYN-ACK/ACK order, decline direct RDP). Module slug, project slug and 5 lessons match the curriculum JSON; no real addresses used.
- The new test checks the wrong answers are rejected. Nothing to change.
