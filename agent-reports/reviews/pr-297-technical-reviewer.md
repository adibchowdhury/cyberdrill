[technical-reviewer] verdict: CHANGES NEEDED
commit: 9705a553e80b876a23fc7c715d5a30de30429bbf

- Structure, file name and lesson titles match the JSON for Linux module 46, and the other commands (sed, awk, grep -E/-o/-q exit codes, pipelines) check out against the GNU grep, sed and gawk manuals. One factual error:
- content/lessons/linux-administration/46-regular-expressions-sed-and-awk.md, Lesson 2 "Common mistakes": "Using `grep -r pattern` without a path and waiting for it to read standard input." This is wrong. GNU grep documents that with -r (or -R) and no file operand it searches the working directory, it does not read standard input. The stdin hang happens with plain `grep pattern` and no file or pipe. Change the bullet to something like: "Running `grep pattern` with no file and no pipe, so it waits for standard input. (With -r and no path, GNU grep searches the current directory instead, which may be far more files than you meant.)" Source: GNU grep manual, -r option.
