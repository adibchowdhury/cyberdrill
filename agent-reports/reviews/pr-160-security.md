[security] verdict: PASS
commit: 09614f3b13c902f98bc90d50266626f0c5b58f53

- Lesson markdown and curriculum JSON only: no scripts, raw HTML, links or secrets. Risky commands shown (disk, partition, filesystem changes) come with warnings or checks. Destructive commands (wipefs, mkfs, parted) are paired with confirm-the-disk-first guidance.
