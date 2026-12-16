[technical-reviewer] verdict: PASS
commit: aa3987ca3ab7cd18f16c24a8fa9ef0e38dd78737

- Re-review. The lvextend wording now says it refuses rather than shrinks and points to lvreduce/lvresize; the pvmove free-extents note and the deferred snapshot merge note (deactivate and reactivate, or reboot) were added and are correct (lvextend(8), lvconvert(8)).
