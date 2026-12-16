[technical-reviewer] verdict: CHANGES NEEDED
commit: 8d3f6d40fbfe8e9d36317858d44e9f7b728bc318

- 20-logical-volume-management.md Lesson 3 Common mistakes (line ~155): 'Using -L 20G when you meant -L +20G ... would set the total to 20 GiB and fail or shrink.' lvextend never shrinks; it refuses with 'New size given not larger than existing size'. Shrinking needs lvreduce/lvresize. Fix the wording (lvextend(8)).
- Optional: Lesson 5 (~222) lvconvert --merge is deferred until the LV is next activated if origin or snapshot is open; unmounting alone may not trigger it. Lesson 4 (~177) pvmove needs enough free extents on other PVs.
Rest correct. Structure matches the JSON.
