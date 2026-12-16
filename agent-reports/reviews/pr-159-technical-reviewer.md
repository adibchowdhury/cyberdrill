[technical-reviewer] verdict: CHANGES NEEDED
commit: fe6733a39c7f581c2df0fa84a52f043679e247a6

- 28-route-control-and-redistribution.md Lesson 2 (lines ~85-95): text says show route-map shows how many routes each statement matched, and the sample ends 'Policy routing matches: 0 packets'. That counter only counts policy-based-routing packets, not routes matched in redistribution or BGP policy; 0 would mislead a learner. Reword: show route-map displays the match/set clauses; counters mean something only for PBR; verify routing use with show ip prefix-list hit counts or show ip route.
Everything else (prefix-list ge/le, route-map logic, subnets keyword, E1/E2, EIGRP metric order, ADs 90/110/170, distribute-list behaviour, tag loop prevention, cross-refs to modules 26/27) correct. Structure matches the JSON.
