[security] verdict: PASS
commit: 1ea8ee2f3a934381c62ef19027c812f9f541625a

Adds /hq to robots.txt disallow plus a robots/sitemap test; no auth or data changes. Note, not blocking: robots.txt is public, so this lists the unlinked /hq path to anyone who reads it. robots.txt is not access control; /hq must rely on its own noindex and access handling (outside this PR).
