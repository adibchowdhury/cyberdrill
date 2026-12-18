# Module 51: Regular Expressions, sed and awk

Logs, configuration files and command output are all text, and an administrator spends much of the day finding, changing and summarising it. Regular expressions describe patterns, `grep` finds them, `sed` rewrites them and `awk` turns columns of text into reports. This module builds those four skills in order and ends by combining them into a small report from a log file.

## Lesson 1: Regular expression basics

A regular expression (regex) is a short pattern that matches a set of strings. It lets you say "a line that starts with ERROR" or "an IP-like number" instead of one exact word.

### Key ideas
- Most characters match themselves. `error` matches the letters `error`.
- `.` matches any single character. `*` means "zero or more of the previous item", so `ab*` matches `a`, `ab` and `abbb`.
- `^` anchors a match to the **start** of a line and `$` anchors it to the **end**. `^$` matches an empty line.
- A **bracket expression** matches one character from a set: `[abc]`, a range such as `[0-9]`, or a negated set such as `[^0-9]`. Classes like `[[:digit:]]`, `[[:space:]]` and `[[:alpha:]]` work in every locale.
- `\` turns a special character into a literal one, so `\.` matches a real dot. In an IP address pattern, an unescaped `.` matches any character.
- Linux tools use two flavours. **Basic** regular expressions (BRE) are the default in `grep` and `sed`, and treat `+`, `?`, `|`, `(` and `)` as ordinary characters unless escaped. **Extended** regular expressions (ERE) treat them as operators. `grep -E` and `sed -E` select ERE.
- Regex is not the same as shell globbing. In a shell, `*.log` means "any file ending in .log". In a regex, `*` repeats the previous item.

### In practice
- Lines that start with a hash, which are comments in many config files:

```bash
grep '^#' /etc/ssh/sshd_config
```

- Lines that are not blank and not comments, a common way to read a config file:

```bash
grep -Ev '^[[:space:]]*(#|$)' /etc/ssh/sshd_config
```

- Match a literal dot, such as a file ending in `.conf`:

```bash
ls /etc | grep '\.conf$'
```

- Try a pattern on sample text before using it on real data:

```bash
echo "disk sda1 at 93%" | grep -E '[0-9]+%'
```

### Common mistakes
- Forgetting to quote the pattern. Without quotes the shell may expand `*` or `$` before `grep` sees them. Use single quotes.
- Using `.` when you mean a literal dot.
- Assuming `*` works like it does in file names. `grep '*.log'` does not do what you expect.
- Using `+` or `|` in a basic expression and wondering why nothing matches.

### Key terms
- **Regular expression**: a pattern describing a set of strings.
- **Anchor**: `^` or `$`, which ties a match to the start or end of a line.
- **Bracket expression**: a set of characters in `[ ]` that matches one character.
- **BRE / ERE**: basic and extended regular expression syntax.
- **Escape**: a backslash that makes a special character literal.

## Lesson 2: grep with extended regex

`grep` prints the lines that match a pattern. With `-E` you get the full set of extended operators and can express most day-to-day searches in one command.

### Key ideas
- `grep -E 'pattern' file` uses ERE. `egrep` is an old name for the same thing; prefer `grep -E`.
- `+` means one or more, `?` means zero or one, `{n,m}` means between n and m repeats, `|` means "or", and `( )` groups items.
- Useful options: `-i` ignore case, `-v` invert (show lines that do **not** match), `-c` count matching lines, `-n` show line numbers, `-o` print only the matched part, `-r` search directories recursively, `-w` match whole words, `-l` list file names only, and `-A`, `-B`, `-C` to show lines after, before or around a match.
- `grep` exits with status 0 when it finds a match, 1 when it finds none and 2 on an error. Scripts use `grep -q` (quiet) and test the status.
- `-P` enables Perl-compatible expressions in GNU grep. It is handy but not portable, so use `-E` unless you need more.
- An unanchored pattern can match inside longer text. `-w` or anchors keep a search for `ssh` from matching `sshd`.

### In practice
- Find failed SSH logins and count them (the log is `/var/log/auth.log` on Debian and Ubuntu, `/var/log/secure` on RHEL):

```bash
grep -c 'Failed password' /var/log/auth.log
```

- Match either of two words, ignoring case:

```bash
grep -Ei 'error|critical' /var/log/syslog
```

- Pull out only the IPv4-looking strings:

```bash
grep -Eo '([0-9]{1,3}\.){3}[0-9]{1,3}' access.log | sort | uniq -c | sort -rn | head
```

- Show context around a match:

```bash
grep -n -C 2 'OOM' /var/log/kern.log
```

- Use the exit status in a script:

```bash
if grep -q '^PermitRootLogin yes' /etc/ssh/sshd_config; then
    echo "Root login over SSH is enabled"
fi
```

### Common mistakes
- Running `grep pattern` with no file and no pipe, so it sits waiting for standard input. (With `-r` and no path, GNU grep searches the current directory instead, which can be far more files than you meant.)
- Searching for an IP address with unescaped dots, which also matches `10x1y1z1`.
- Forgetting that the IPv4 pattern above also matches `999.999.999.999`. Regex finds text shaped like an address; it does not validate it.
- Reading a log without permission and seeing `Permission denied`. Use `sudo` or the right group.

### Key terms
- **grep -E**: grep using extended regular expressions.
- **Inverted match**: `-v`, which shows non-matching lines.
- **Quantifier**: `*`, `+`, `?` or `{n,m}`, which sets how many times to repeat.
- **Alternation**: `|`, which means "this or that".
- **Context lines**: lines shown around a match with `-A`, `-B` or `-C`.

## Lesson 3: sed substitution

`sed` is a stream editor. It reads text line by line, applies commands and writes the result. Its most common command is `s`, substitute.

### Key ideas
- The form is `s/pattern/replacement/flags`. Without flags, only the **first** match on each line is replaced; the `g` flag replaces all of them.
- By default `sed` writes to standard output and leaves the file unchanged. `sed -i` edits the file **in place**. `sed -i.bak` also saves the original with a `.bak` suffix.
- `-E` selects extended regular expressions. In the replacement, `&` stands for the whole match and `\1`, `\2` stand for groups in parentheses.
- Any character can be the delimiter, which helps with paths: `s|/usr/local|/opt|`.
- An address limits where a command runs: `3s/a/b/` acts on line 3, `/^Port/s/22/2222/` acts on lines matching `^Port`, and `5,10d` deletes lines 5 to 10.
- Other commands: `d` delete, `p` print (use with `-n`, which turns off automatic printing), and `i` or `a` to insert or append text.
- `sed` does not understand file structure. It edits characters, so a pattern that is too loose changes more than you meant.

### In practice
- Preview a change before touching the file:

```bash
sed 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
```

- Apply it with a backup, then check the difference:

```bash
sudo sed -i.bak 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
diff /etc/ssh/sshd_config.bak /etc/ssh/sshd_config
```

- Delete comment and blank lines from output:

```bash
sed -E '/^[[:space:]]*(#|$)/d' /etc/fstab
```

- Print only lines 10 to 20:

```bash
sed -n '10,20p' /var/log/syslog
```

- Reorder with groups, turning `lastname,firstname` into `firstname lastname`:

```bash
echo "Khan,Amira" | sed -E 's/([^,]+),(.*)/\2 \1/'
```

### Common mistakes
- Running `sed -i` on a live config file with no backup and no preview.
- Forgetting `g`, so only the first match on each line changes.
- Using `/` as the delimiter in a pattern full of slashes, then escaping every one.
- Forgetting that `sed -i` on a symbolic link replaces the link with a regular file on some versions. Check with `ls -l` first.
- Validate edited services with their own test, such as `sshd -t`, before restarting.

### Key terms
- **Stream editor**: a tool that transforms text as it flows through.
- **Substitution**: the `s` command that replaces text.
- **In-place edit**: changing the file itself with `-i`.
- **Address**: a line number or pattern that selects lines for a command.
- **Back-reference**: `\1`, which reuses a group matched earlier.

## Lesson 4: awk fields and reports

`awk` reads text as records (lines) split into fields (columns). It is a small programming language, and it is the quickest way to turn columns of output into totals and tables.

### Key ideas
- An awk program is a list of `pattern { action }` pairs. For every line, if the pattern is true, the action runs. A missing pattern matches every line, and a missing action prints the line.
- Fields are `$1`, `$2` and so on, `$0` is the whole line and `$NF` is the last field. `NR` is the current line number and `NF` is the number of fields.
- The default separator is any run of spaces and tabs. Change it with `-F`, for example `-F:` for `/etc/passwd` or `-F,` for CSV (simple CSV only, not quoted fields containing commas).
- `BEGIN { }` runs before any input is read and `END { }` runs after the last line. Totals are usually printed in `END`.
- Variables need no declaration and start at 0 or empty. Associative arrays, like `count[$1]++`, group and count by any key.
- `printf` formats output like the C function, for example `printf "%-15s %5d\n", $1, $2`.
- Patterns can be comparisons (`$3 > 80`) or regular expressions (`/ERROR/`, or `$5 ~ /^5/` to test one field).

### In practice
- Print the user name and shell for each account:

```bash
awk -F: '{ print $1, $7 }' /etc/passwd
```

- Show file systems more than 80% full (strip the `%` first):

```bash
df -h | awk 'NR>1 { gsub("%","",$5); if ($5+0 > 80) print $6, $5"%" }'
```

- Count lines per HTTP status code from a common-format web log, where the status is field 9:

```bash
awk '{ count[$9]++ } END { for (code in count) print code, count[code] }' access.log
```

- Sum a column:

```bash
awk '{ total += $2 } END { print "Total:", total }' usage.txt
```

- Print a header, then only ordinary user accounts (UID 1000 and up on most distributions):

```bash
awk -F: 'BEGIN { print "user,uid" } $3 >= 1000 { print $1 "," $3 }' /etc/passwd
```

### Common mistakes
- Using double quotes around the whole program, so the shell expands `$1` before awk sees it. Use single quotes.
- Assuming a fixed separator when the log uses spaces inside quoted fields. Check a few real lines first.
- Printing in `END` with an associative array and expecting sorted output. The order of `for (k in array)` is not defined, so pipe to `sort`.
- Comparing text as numbers or the reverse. Adding `+0` forces a number.

### Key terms
- **Record**: one input line.
- **Field**: one column of a record, `$1`, `$2` and so on.
- **BEGIN / END**: blocks that run before the first and after the last line.
- **Associative array**: an array indexed by text, used to group and count.
- **Field separator**: the character that divides fields, set with `-F`.

## Lesson 5: Combining tools

Real tasks rarely fit in one tool. The Unix habit is to chain small tools, checking each step's output before adding the next.

### Key ideas
- Build a pipeline one stage at a time. Run the first command, look at the output, add the next stage, and repeat.
- A common division of labour: `grep` selects lines, `sed` cleans or reshapes them, `awk` extracts and totals, `sort` and `uniq -c` count and order, and `head` limits the result.
- `uniq` only collapses **adjacent** duplicates, so always `sort` first. `sort -n` sorts numerically and `sort -rn` puts the largest first.
- Write the result as CSV with a header so a spreadsheet or another script can use it.
- Save a working pipeline in a script with a comment saying what it does, then read it again next month. Long one-liners are hard to maintain.
- Know when to stop. For quoted CSV, JSON or XML, use a tool that understands the format, such as `jq` for JSON, or a Python script (module 52).

### In practice
- A report of errors per hour from an application log whose lines look like `2026-12-16 14:03:22 ERROR payment failed`:

```bash
grep ' ERROR ' app.log \
  | awk '{ split($2, t, ":"); count[$1 " " t[1]]++ }
         END { for (h in count) print h, count[h] }' \
  | sort \
  | awk 'BEGIN { print "hour,errors" } { print $1 " " $2 ":00," $3 }'
```

- Top five client addresses in a web log:

```bash
awk '{ print $1 }' access.log | sort | uniq -c | sort -rn | head -5
```

- Hosts that failed SSH logins, from the log, most first:

```bash
grep 'Failed password' /var/log/auth.log \
  | grep -Eo 'from ([0-9]{1,3}\.){3}[0-9]{1,3}' \
  | awk '{ print $2 }' | sort | uniq -c | sort -rn
```

- Redirect the final output to a file only once the output looks right:

```bash
./errors-per-hour.sh app.log > errors-per-hour.csv
```

### Common mistakes
- Writing the whole pipeline at once, getting an empty result and not knowing which stage failed.
- Forgetting `sort` before `uniq -c`.
- Matching `ERROR` anywhere in a line, including in a message about an error. Anchor to the field where the level appears.
- Assuming every log has the same format. Different services use different timestamp layouts, so test on a sample.
- Sending a report to management without spot-checking a total against a quick `grep -c`.

### Key terms
- **Pipeline**: commands connected so each one's output is the next one's input.
- **uniq -c**: collapses adjacent duplicate lines and prefixes a count.
- **One-liner**: a single command line that does a complete job.
- **CSV**: comma-separated values, a plain text table.
- **Spot check**: verifying a result a second, independent way.
