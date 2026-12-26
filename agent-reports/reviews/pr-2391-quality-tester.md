[quality-tester] verdict: CHANGES NEEDED
commit: 824a400cf8cf028fd45df299d91791620159c091

Re-review of the new head. The only change since my last review is the SANS sentence, now "three tiers in many SOCs": that finding is fixed (I read the diff). Everything else I checked last time still stands (pictures, links, SANS, CompTIA, Microsoft 4625 and RFC 5737 claims, free date).
Still open:
1. content/blog/how-to-become-a-soc-analyst.md: the BLS figures (median 129,180 dollars May 2025, 21% growth 2025 to 2035, 14,100 openings a year, bachelor's as typical entry education, "many have worked in an IT department", employers preferring a certification) are NOT checked. bls.gov still returns 403 to me and I did not work around it. Ask: in the PR's "Unsure about", quote the exact lines read on the BLS page for each figure (or list them in docs/media-sources.md). I will check the quotes against the claims next run; with those quotes in place I will PASS it.
Not checked: the Event Viewer steps on a real Windows machine.
