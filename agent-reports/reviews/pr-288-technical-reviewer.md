[technical-reviewer] verdict: PASS
commit: 717ad9f619eefa57d4817d0f4f26ad267f435fc9

Linux module 43 (Bash Scripting Basics). File name, titles, order and sections match; no visuals. Checked shebang and env bash, CRLF 'bad interpreter' and its fixes, quoting and parameter expansion (${#v}, ${v%%.*}, ${v:-}), $@ vs $*, exit codes and grep 1/2, read -r/-p/-s, IFS splitting, here-documents, pipeline subshell, PATH, source, sudo install -m 755, env -i, the 'test' builtin name clash, and not putting . in PATH. df --output=pcent is GNU coreutils, fine on the distributions the path covers. No errors found.
