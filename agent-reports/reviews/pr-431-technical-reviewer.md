[technical-reviewer] verdict: CHANGES NEEDED
commit: 7a8fcf00ad2c6edfa18892a03b12e8f108e16489

File: content/lessons/linux-administration/59-linux-performance-monitoring.md (file name, lesson titles/order and sections otherwise match module 59; no visuals).

1. Lesson 4, Key ideas: "Data files are kept for about a month by default" is wrong for Debian/Ubuntu. Their default HISTORY in /etc/sysstat/sysstat is 7 days (RHEL-family defaults to 28). Change to e.g. "Debian and Ubuntu keep 7 days by default, RHEL-family about 28; set HISTORY in the sysstat config to change it". Confidence: fairly high, from memory of the distro default configs; not re-checked online.
2. Lesson 4, last Key idea: "Monitoring systems (next module)" - the next module is 60 (Performance Tuning); monitoring and alerting is module 61. Say "Module 61".

Everything else (load average semantics, top/vmstat/iostat columns, sar flags and paths, sysstat-collect.timer, ss/ip -s link, journalctl -k) is correct.
