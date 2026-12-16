[technical-reviewer] verdict: PASS
commit: 3e0552a0367c652a68f6ed7d75bcc942ee6a15fb

- components/visuals/absolute-relative-paths.tsx: correct. Tree with / above etc, home, var; absolute path walks / > home > student > notes.txt and is shown as /home/student/notes.txt; the relative path starts at student and is just notes.txt. Registered and embedded in Linux module 4 lesson 2.
