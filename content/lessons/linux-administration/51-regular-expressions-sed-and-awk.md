# Module 51: Regular Expressions, sed and awk

Logs, configuration files and command output are all text, and an administrator spends much of the day finding, changing and summarising it. Regular expressions describe patterns, `grep` finds them, `sed` rewrites them and `awk` turns columns of text into reports. One example runs through the module: the web server `web01`, with its SSH log in `/var/log/auth.log` (on Red Hat systems `/var/log/secure`), its web log `access.log` and its application log `app.log`, and a manager who asks "what went wrong last night, and how often?". This module builds the four skills in order and ends by combining them into a small report from a log file.

## Lesson 1: Regular expression basics

Suppose `app.log` on `web01` holds fifty thousand lines and you need every line that records an error, but only when `ERROR` begins the message, not when it appears inside a user's text. Searching for the plain word `ERROR` is not precise enough, and listing every possible line is impossible. A **regular expression**, or regex, solves this: it is a short pattern that describes a whole set of strings, so one pattern can say "a line that starts with ERROR" or "a number followed by a percent sign". This lesson teaches the pattern language that `grep`, `sed` and `awk` all share. After it you will be able to read a pattern, write simple ones and avoid the mistakes that make a search match too much or too little.

### Literal characters, the dot and repetition

The simplest pattern is plain text. Most characters match themselves, so `error` matches the letters `error` wherever they appear in a line, inside longer words included. Patterns become powerful with a few special characters, called **metacharacters**, that stand for more than themselves.

The dot `.` matches any single character: `c.t` matches `cat`, `cut` and `c3t`. The star `*` means "zero or more of the item just before it". So `ab*` matches `a`, `ab` and `abbb`, because the `b` may repeat any number of times, including none. Combine them and `.*` means "any amount of anything", which is the pattern's way of saying "and whatever follows". For example `Failed.*root` matches a line where `Failed` appears and `root` appears later on the same line.

When you need the real character, put a backslash `\` in front of it. A backslash turns a special character into a plain one: `\.` matches an actual dot. This matters more than it looks. The pattern `10.1.1.5` is meant to find an address, but the unescaped dots match any character, so it also finds `10x1y1z5`. The pattern `10\.1\.1\.5` matches only the address itself.

### Anchors and bracket expressions

A pattern normally matches anywhere inside a line. An **anchor** ties it to a position. `^` means the start of the line and `$` the end, so `^ERROR` matches lines that begin with `ERROR`, `\.conf$` matches lines that end in `.conf`, and `^$` matches an empty line, which is a start immediately followed by an end.

A **bracket expression** matches one character out of a set written between square brackets. `[abc]` matches `a`, `b` or `c`. A range such as `[0-9]` matches any digit, and `[a-z]` any lower-case letter. A caret as the first character reverses the set, so `[^0-9]` matches any character that is not a digit. Inside brackets most metacharacters lose their special meaning, so `[.]` is a plain dot. Brackets also accept named classes written `[[:digit:]]`, `[[:alpha:]]`, `[[:space:]]` and `[[:upper:]]`. The class names look odd with their double brackets, but they work correctly in every language setting, whereas a range such as `[a-z]` can behave differently depending on the locale. Combine a set with `*` to repeat it: `[0-9]*` is a run of digits, possibly empty.

### Two flavours: basic and extended

Linux tools use two dialects of the language. The default is the **basic regular expression**, BRE, used by `grep` and `sed` unless you ask otherwise. In BRE, the characters `+`, `?`, `|`, `(` and `)` are ordinary letters; to get their operator meaning, GNU tools expect a backslash in front, as in `\+` and `\(`. The **extended regular expression**, ERE, reverses this: those characters are operators, and a backslash makes them literal. You select ERE with `grep -E` and `sed -E`, and `awk` uses it by default. Most people find ERE easier to read, so this module uses `-E` from now on. The operators themselves, such as `+` for "one or more", come in the next lesson.

Be careful not to confuse regex with the **globbing** the shell uses for file names. In the shell, `*.log` means "any file whose name ends in `.log`". In a regex, `*` repeats the item before it, so the same text, `*.log`, begins with a star that has nothing to repeat. The regex for "ends in .log" is `\.log$`. The shell also sees your command before the program does, so a pattern containing `*`, `$` or `|` must be in single quotes, or the shell will expand or interpret it first.

### Greedy matching and testing a pattern

Repetition is **greedy**: `*` takes as much as it can while still letting the whole pattern match. On the line `user=alice home=/home/alice`, the pattern `user=.*` matches everything from `user=` to the end of the line, not just `alice`, because `.*` swallows the rest. To stop at a boundary, describe what the value can contain instead of "anything": `user=[^ ]*` takes characters up to the next space. This habit of saying what the text is made of, rather than leaving a gap, makes patterns both faster and safer.

A good way to build a pattern is to test it on text you control before you trust it on a real file. Echo a few sample lines, including ones that should match and ones that should not, into `grep -E` and see which come back. Add `-o` to see exactly which part matched. Do this for every new pattern, and you will find the over-greedy or unanchored ones before they cost you a wrong count.

### In practice

Show the comment lines of the SSH server configuration, using an anchor:

```bash
grep '^#' /etc/ssh/sshd_config
```

Show only the lines that are doing something, which means they are not blank and not comments. `-E` selects extended syntax, `-v` inverts the match, and the pattern says "optional spaces, then a hash or the end of the line":

```bash
grep -Ev '^[[:space:]]*(#|$)' /etc/ssh/sshd_config
```

Match a literal dot, to list configuration files in `/etc`:

```bash
ls /etc | grep '\.conf$'
```

Try a pattern on sample text before running it on real data. This prints the line because `[0-9]+%` finds digits followed by a percent sign:

```bash
echo "disk sda1 at 93%" | grep -E '[0-9]+%'
```

### Common mistakes

- Forgetting to quote the pattern, so the shell expands `*` or `$` before `grep` sees them. Use single quotes.
- Using `.` when you mean a literal dot, as in an IP address or file name.
- Treating `*` as the file-name wildcard. `grep '*.log'` does not mean "ends in .log".
- Using `+` or `|` in a basic expression and wondering why nothing matches. Add `-E`.
- Forgetting that an unanchored pattern also matches inside longer text, such as `ssh` in `sshd`.

### Key ideas

- A regular expression is a pattern that describes a set of strings. Most characters match themselves.
- `.` matches any one character, `*` repeats the previous item zero or more times, and `\` makes a special character literal.
- `^` and `$` anchor a match to the start or end of a line.
- A bracket expression matches one character from a set, a range or a negated set. Named classes such as `[[:digit:]]` work in every locale.
- BRE is the default and treats `+ ? | ( )` as plain characters. ERE, selected with `-E`, treats them as operators. Regex is not shell globbing.

### Key terms

- **Regular expression**: a pattern describing a set of strings.
- **Anchor**: `^` or `$`, which ties a match to the start or end of a line.
- **Bracket expression**: a set of characters in `[ ]` that matches one character.
- **BRE / ERE**: basic and extended regular expression syntax.
- **Escape**: a backslash that makes a special character literal.

## Lesson 2: grep with extended regex

On `web01` the first question after an incident is usually "how many times, and from where?". How many failed SSH logins were there last night? Which clients caused the 500 errors? `grep` answers these. It reads text, prints the lines that match a pattern, and is probably the command you will type most often on a server. This lesson teaches the extended operators that make patterns expressive, the options that change what `grep` prints, how to read its exit status in a script, and the traps that give wrong counts. After it you will be able to turn a question about a log into one `grep` command.

### More operators in extended syntax

With `grep -E` you can use repetition operators that basic syntax lacks. `+` means one or more of the previous item, `?` means zero or one, and `{n,m}` means between n and m repeats: `[0-9]{1,3}` is one to three digits. The vertical bar `|` means "or", so `error|critical` matches either word. Parentheses `( )` group items so an operator applies to all of them, as in `(ab)+` for `ab`, `abab` and so on. These operators let you describe the shape of a value. An IPv4 address, four groups of one to three digits separated by dots, is `([0-9]{1,3}\.){3}[0-9]{1,3}`: the group of digits and a dot, repeated three times, followed by a last group of digits.

The older command `egrep` does the same as `grep -E`, but `grep -E` is the form to write because it is the documented option. GNU `grep` also has `-P` for Perl-style patterns, which adds more features but is not available everywhere, so use `-E` unless you really need the extra power.

### Options that change the output

By default `grep` prints every matching line in full. Its options change both what counts as a match and what is printed. `-i` ignores case. `-v` inverts the match and prints the lines that do not match, which is how you remove noise. `-c` prints only the number of matching lines, not the lines themselves. `-n` adds the line number to each result, which helps when you want to open the file at that spot. `-o` prints only the part of the line that matched, so one line with two matches gives two lines of output. `-w` requires the match to be a whole word, so a search for `ssh` does not match `sshd`. `-l` lists only the names of files that contain a match. `-r` searches a directory and everything below it.

To see what surrounds a match, use the context options: `-A 3` shows three lines after, `-B 3` three lines before, and `-C 3` three on both sides. When the log says an application was killed, the lines just before the kill usually explain why.

### Exit status and scripts

`grep` reports its result in its exit status, which you met in the scripting module: 0 when at least one line matched, 1 when nothing matched, and 2 when something went wrong, such as a missing file. A script can therefore use `grep -q`, the quiet option that prints nothing, directly as a condition in an `if`. Remember that 1 is not an error, only "no match", which matters for a script that stops on any failure. In that case you decide what no match should mean: for a check such as "is root login enabled?" it is a normal answer, and for a check such as "did the backup log its finish line?" it is a failure the script should report.

### Traps that give wrong answers

Before the traps, one habit: when you search for a word that is also part of other words, say so. A search for `ssh` finds `sshd`, `ssh-keygen` and `sshpass`, while `grep -w ssh` or a pattern with boundaries finds the word alone. Decide how exact a search must be before you count its results. Most `grep` mistakes are quiet. If you give `grep` a pattern but no file, it waits for text on standard input, and the terminal seems to hang until you press `Ctrl+D`. (GNU `grep -r` with no path searches the current directory instead, which can be far more files than you intended.) A pattern with unescaped dots matches more than you mean. And a pattern that matches the shape of an address does not check that it is one: the pattern above accepts `999.999.999.999`. A regex finds text shaped like a value; it does not validate it. Log files are also often readable only by root or a log group, and `grep` then prints `Permission denied`, which is easy to miss when you filter errors out.

### In practice

Count the failed SSH password attempts on `web01`. The log is `/var/log/auth.log` on Debian and Ubuntu and `/var/log/secure` on RHEL:

```bash
grep -c 'Failed password' /var/log/auth.log
```

Find either of two words, ignoring case, in the system log:

```bash
grep -Ei 'error|critical' /var/log/syslog
```

Extract just the addresses from the web log, then count them and show the busiest. `sort` groups equal lines together, `uniq -c` counts them and `sort -rn` puts the largest count first:

```bash
grep -Eo '([0-9]{1,3}\.){3}[0-9]{1,3}' access.log | sort | uniq -c | sort -rn | head
```

Show two lines of context around a memory-related kill in the kernel log:

```bash
grep -n -C 2 'Out of memory' /var/log/kern.log
```

Use the exit status in a script to find out whether root login over SSH is enabled:

```bash
if grep -q '^PermitRootLogin yes' /etc/ssh/sshd_config; then
    echo "Root login over SSH is enabled"
fi
```

### Common mistakes

- Running `grep pattern` with no file and no pipe, so it waits for standard input.
- Searching for an address with unescaped dots, which also matches `10x1y1z1`.
- Assuming the IPv4 pattern validates addresses. It also matches `999.999.999.999`.
- Reading a log without permission and missing the `Permission denied` message. Use `sudo` or the right group.
- Treating exit status 1 as an error when it only means "no match".

### Key ideas

- `grep -E` gives the extended operators: `+` one or more, `?` zero or one, `{n,m}` a range of repeats, `|` for "or" and `( )` for grouping.
- `-i`, `-v`, `-c`, `-n`, `-o`, `-w`, `-l` and `-r` change what counts as a match and what is printed. `-A`, `-B` and `-C` add context.
- The exit status is 0 for a match, 1 for none and 2 for an error, and `grep -q` makes it usable in an `if`.
- A regex finds text with the right shape. It does not check that a value is valid.

### Key terms

- **grep -E**: grep using extended regular expressions.
- **Inverted match**: `-v`, which shows non-matching lines.
- **Quantifier**: `*`, `+`, `?` or `{n,m}`, which sets how many times to repeat.
- **Alternation**: `|`, which means "this or that".
- **Context lines**: lines shown around a match with `-A`, `-B` or `-C`.

## Lesson 3: sed substitution

Finding text is half the job; changing it is the other half. Imagine you must set `PermitRootLogin no` in the SSH configuration on twelve servers, or remove the comments from a long file before pasting it into a ticket, or rewrite a column of names. Opening an editor on each is slow and cannot be repeated. `sed`, the **stream editor**, reads text a line at a time, applies commands you give it and writes the result. This lesson teaches its most-used command, `s` for substitute, how to limit it to certain lines, how to edit a file in place without damaging it, and how to rearrange text with groups. After it you will be able to make a precise, repeatable text change from the command line.

### The substitute command

The form is `s/pattern/replacement/flags`. `sed` looks for the pattern on each line and replaces what it matched with the replacement. For example `sed 's/http/https/'` turns `http://web01` into `https://web01`. Without a flag, only the **first** match on each line is replaced; the `g` flag (global) replaces every match on the line. The pattern is a regular expression, in basic syntax by default, so `-E` is needed if you want to use the extended operators from the last lesson.

In the replacement, `&` stands for the whole text that matched, so `sed -E 's/[0-9]+/<&>/'` wraps each number in angle marks. Parentheses in the pattern create **groups**, and `\1`, `\2` in the replacement refer to the text each group matched. That lets you rearrange text. The command `s/([^,]+),(.*)/\2 \1/` with `-E` takes `Khan,Amira` and returns `Amira Khan`: the first group is everything before the comma, the second is everything after it, and the replacement writes them in the other order.

The slash is only the usual delimiter. Any character after `s` works, and a different one saves you from escaping slashes in paths: `s|/usr/local|/opt|` is much easier to read than `s/\/usr\/local/\/opt/`.

### Choosing which lines to change

A command can be given an **address** that limits where it acts. A number selects one line, so `3s/a/b/` changes only line 3. A range such as `5,10` selects those lines. A pattern between slashes selects the lines that match it: `/^Port/s/22/2222/` changes `22` to `2222` only on lines that begin with `Port`. Other commands use the same addresses. `d` deletes the selected lines, so `sed '/^#/d'` removes comment lines. `p` prints them, and since `sed` normally prints every line already, you pair `p` with `-n`, which turns automatic printing off: `sed -n '10,20p'` prints only lines 10 to 20. Commands `i` and `a` insert or append a line of text before or after the selected line.

Bear in mind that `sed` has no idea what the file means. It sees characters, not settings. A pattern that is too loose, such as one that replaces `22` anywhere, will change a timestamp or a port number you did not mean to touch, so make the pattern as exact as the change requires and anchor it with `^` where you can.

### Editing a file safely

By default `sed` writes the result to standard output and leaves the file unchanged. This is a good thing, because it gives you a **preview**: run the command without `-i`, read the output and only then apply it. To change the file itself, add `-i`, which edits it **in place**. Give it a suffix, as in `-i.bak`, and `sed` first saves the original under that name, so you can compare or roll back. Treat `-i` on a live configuration file with respect. The safe routine is preview, apply with a backup, compare with `diff`, test the service's configuration and only then restart it.

Two details matter when editing in place. On a symbolic link, GNU `sed -i` replaces the link with a regular file unless you add `--follow-symlinks`, so check with `ls -l` first. And a service has its own idea of a valid file, so check the result with the service's own test, such as `sshd -t`, which exits silently if the SSH configuration is valid and prints the problem if not.

### Several edits, and special characters in the replacement

One `sed` run can make more than one change. Give each with `-e`, as in `sed -e 's/foo/bar/' -e '/^#/d'`, or separate the commands with a semicolon inside one quoted string. The commands are applied to each line in the order you list them, so a later command sees the result of an earlier one. This is useful when a file needs a small clean-up before it is used, such as removing comments and then trimming trailing spaces.

Watch the characters that mean something in the replacement as well as the pattern. The ampersand `&` stands for the whole match, so a literal ampersand in the replacement must be written `\&`. The delimiter must not appear in the replacement unless it is escaped, which is another reason to choose `|` or `#` when text contains paths. And because the command usually sits inside single quotes, a shell variable is not expanded there. To use a variable, close the quotes and use double quotes around that part, as in `sed "s/^Port .*/Port $newport/" file`. Check the output of such a line before you add `-i`, because an empty variable quietly produces a different change than the one you intended.

### In practice

Preview the change to the root login setting without touching the file. The pattern `^#\?PermitRootLogin.*` matches the line whether or not it is commented out (`\?` means "optional" in GNU basic syntax):

```bash
sed 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
```

Apply it with a backup, compare, then test the configuration before reloading:

```bash
sudo sed -i.bak 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
diff /etc/ssh/sshd_config.bak /etc/ssh/sshd_config
sudo sshd -t
```

Show a file without its comments and blank lines, which makes a long `/etc/fstab` readable:

```bash
sed -E '/^[[:space:]]*(#|$)/d' /etc/fstab
```

Print only lines 10 to 20 of the system log:

```bash
sed -n '10,20p' /var/log/syslog
```

Reorder text with groups:

```bash
echo "Khan,Amira" | sed -E 's/([^,]+),(.*)/\2 \1/'
```

### Common mistakes

- Running `sed -i` on a live configuration file with no preview and no backup.
- Forgetting the `g` flag, so only the first match on each line changes.
- Using `/` as the delimiter in a pattern full of slashes, and then escaping every one.
- Using `-i` on a symbolic link and replacing the link with a regular file.
- Restarting a service without testing the edited file with the service's own check, such as `sshd -t`.

### Key ideas

- `s/pattern/replacement/flags` substitutes text. Without `g` only the first match on each line changes.
- `sed` prints to standard output by default, which gives a safe preview. `-i` edits the file, and `-i.bak` keeps a backup.
- `-E` selects extended syntax. `&` is the whole match, and `\1`, `\2` refer to groups, which lets you rearrange text.
- An address (a line number, a range or a `/pattern/`) limits where a command acts. `d` deletes, and `-n` with `p` prints selected lines.
- `sed` edits characters and does not understand file structure, so patterns must be exact and the result must be tested.

### Key terms

- **Stream editor**: a tool that transforms text as it flows through.
- **Substitution**: the `s` command that replaces text.
- **In-place edit**: changing the file itself with `-i`.
- **Address**: a line number or pattern that selects lines for a command.
- **Back-reference**: `\1`, which reuses a group matched earlier.

## Lesson 4: awk fields and reports

Many files on a server are tables in disguise: `/etc/passwd` has seven fields on each line, `df` prints columns, and a web log has an address, a date, a request and a status code on every line. `grep` can find a line and `sed` can change it, but neither handles "the third column" or "the total of the second column". `awk` does. It reads text as **records** (lines) split into **fields** (columns), and it is a small programming language, which makes it the quickest way to turn columns of output into totals and tables. This lesson teaches how awk splits lines, how its patterns and actions work, how to count and total, and how to format a report. After it you will be able to answer questions such as "how many requests per status code?" in one command.

### Records, fields and the pattern-action rule

An awk program is made of one or more rules written `pattern { action }`. For every input line, awk checks each pattern, and when it is true, it runs the action. If you leave out the pattern, the action runs on every line. If you leave out the action, awk prints the line. So `awk '/ERROR/'` prints the lines containing `ERROR`, much like `grep`, and `awk '{ print $1 }'` prints the first column of every line.

Awk splits each line into fields automatically and names them `$1`, `$2` and so on. `$0` is the whole line, `$NF` is the last field and `NF` is the number of fields. `NR` is the number of the line being read. By default fields are separated by any run of spaces and tabs, so the number of spaces does not matter. For files that use another separator, set it with `-F`: `-F:` for `/etc/passwd` and `-F,` for a simple comma-separated file. (Quoted CSV with commas inside the quotes needs a tool that understands the format.)

Patterns can be a comparison, such as `$3 >= 1000`, a regular expression between slashes, such as `/ERROR/`, or a regular expression tested against one field with `~`, such as `$9 ~ /^5/`, which means "the ninth field starts with 5". Awk treats a field that looks like a number as a number when you compare it, and adding zero (`$5+0`) forces numeric treatment when the field has stray text.

### BEGIN, END and arrays

Two special patterns run once. `BEGIN { }` runs before the first line is read, which is the place to print a heading or set the field separator. `END { }` runs after the last line, which is where totals are printed. Awk variables need no declaration and begin at zero or empty, so `total += $2` in the main rule and `print total` in `END` is a complete sum.

Awk's most useful feature for log work is the **associative array**, an array indexed by text instead of numbers. `count[$9]++` uses the status code in field 9 as the key and adds one to its counter, creating the counter on first use. After the last line, `for (code in count) print code, count[code]` goes through the keys. The order of that loop is not defined, so pipe the output to `sort` if you need it ordered. This one idea, "group by a field and count or add", covers most reports you will ever want.

`print` is convenient, but `printf` gives control over layout, using format codes as in C: `printf "%-15s %5d\n", $1, $2` writes the first field left-aligned in 15 characters and the second as a number in 5. Note that `awk` is not one program: on a default Debian or Ubuntu install it is usually `mawk`, while RHEL uses `gawk`, and you can check which one you have with `ls -l /usr/bin/awk /etc/alternatives/awk`. The basics here work in both, but features such as `gensub` or `asort` belong to `gawk` only.

### Reading a real line field by field

The best way to learn awk is to count fields on a real line. Take this line from the web log on `web01`:

```
203.0.113.7 - - [16/Dec/2026:14:03:22 +0000] "GET /pay HTTP/1.1" 500 1243
```

Awk splits it at the spaces. Field 1 is the address `203.0.113.7`. Fields 2 and 3 are two dashes that stand for details this server does not record. Field 4 is `[16/Dec/2026:14:03:22` and field 5 is `+0000]`, because the date contains a space. Field 6 is `"GET`, field 7 the path `/pay`, field 8 `HTTP/1.1"`, field 9 the status `500` and field 10 the size `1243`. This is why the status code is `$9` and not `$7`. Counting once on a real line saves you from reports built on the wrong column. If a quoted part of the line sometimes contains extra spaces, as a browser name does in the combined log format, the later fields move, so pick fields that come before the variable part, or count from the end with `$NF`.

Awk can also change fields and use built-in functions. `gsub("%","",$5)` removes every percent sign from field 5 and then uses the cleaned value. `length($0)` gives a line's length, `substr($1, 1, 3)` takes the first three characters of a field and `toupper($1)` converts it to capitals. Conditions can use `if` and `else` inside an action in the same way as in a shell script. For anything much longer than a few lines, save the program in a file and run it with `awk -f report.awk access.log`, so it can be read and edited like any other script.

### In practice

Print the user name and login shell for each account, with `:` as the separator:

```bash
awk -F: '{ print $1, $7 }' /etc/passwd
```

Show file systems that are more than 80% full. `NR>1` skips the header, `gsub` removes the `%` from field 5 and `+0` makes the comparison numeric. The `-P` option makes `df` print each file system on one line:

```bash
df -hP | awk 'NR>1 { gsub("%","",$5); if ($5+0 > 80) print $6, $5"%" }'
```

Count requests per status code in a web log in common format, where field 9 is the status:

```bash
awk '{ count[$9]++ } END { for (code in count) print code, count[code] }' access.log
```

Add up a column:

```bash
awk '{ total += $2 } END { print "Total:", total }' usage.txt
```

Print a heading, then only the ordinary user accounts, which have a UID of 1000 or more on most distributions:

```bash
awk -F: 'BEGIN { print "user,uid" } $3 >= 1000 { print $1 "," $3 }' /etc/passwd
```

### Common mistakes

- Putting the awk program in double quotes, so the shell expands `$1` before awk sees it. Use single quotes.
- Assuming a fixed separator when a log has spaces inside quoted fields. Look at several real lines first.
- Expecting sorted output from `for (k in array)`. The order is not defined, so pipe to `sort`.
- Comparing text as numbers, or the reverse. Adding `+0` forces a number.
- Using a `gawk`-only feature in a script that must run on Ubuntu, where `awk` is `mawk`.

### Key ideas

- An awk program is a list of `pattern { action }` rules. A missing pattern matches every line, and a missing action prints the line.
- `$1`, `$2` are fields, `$0` is the line, `$NF` the last field, `NF` the field count and `NR` the line number. `-F` sets the separator.
- `BEGIN` runs before the input and `END` after it, which is where headings and totals go.
- Associative arrays such as `count[$9]++` group and count by any key. Their loop order is undefined.
- `printf` formats output precisely. Use single quotes around the program.

### Key terms

- **Record**: one input line.
- **Field**: one column of a record, `$1`, `$2` and so on.
- **BEGIN / END**: blocks that run before the first and after the last line.
- **Associative array**: an array indexed by text, used to group and count.
- **Field separator**: the character that divides fields, set with `-F`.

## Lesson 5: Combining tools

The manager on `web01` asks a real question: "How many errors did the application log last night, hour by hour?" No single tool answers it. `grep` can pick the error lines, `awk` can pull out the hour, and `sort` and `uniq` can count. The Unix habit is to chain small tools with pipes, so that each does one job and passes its output on. This lesson teaches how to build such a chain without getting lost, which tool is best at which stage, and when a pipeline is the wrong answer. After it you will be able to turn a question about a log into a short, checked report.

### Building a pipeline one stage at a time

The most important rule is not to write the whole pipeline at once. If you do, and the result is empty or wrong, you cannot tell which stage failed. Instead, run the first command alone and look at its output. When it is right, add a pipe and the next stage, run again and look again. The output of each stage is the input of the next, so you always know what the next tool is going to receive. Pipelines built this way are usually correct the first time, because every step was seen working.

The tools have natural roles. `grep` selects the lines you care about. `sed` cleans or reshapes text on the way through. `awk` extracts fields, groups and totals. `sort` puts lines in order and `uniq -c` counts runs of identical lines. `head` limits the result to the top few. One trap deserves care: `uniq` only collapses **adjacent** duplicates, so a list that is not sorted gives a wrong count. Always put `sort` before `uniq -c`. And `sort -n` sorts numerically, while `sort -rn` puts the largest number first, which is what you want for a "top ten" list.

### Choosing the right unit and testing your assumptions

Before writing a pipeline, look at real lines. Log formats differ: a timestamp may be `2026-12-16 14:03:22` in one service and `Dec 16 14:03:22` in another, and the level may be in the third field in one file and the fifth in another. A pipeline built on a wrong assumption produces a clean-looking but false report. Print a few lines with `head`, count the fields and check that the one you want is where you think it is.

Take care to match the right thing. Searching for `ERROR` anywhere in a line also finds a message that merely talks about an error, such as a user's comment. If the level is always the third field, test that field with awk (`$3 == "ERROR"`) instead of searching the whole line. The more exactly a pattern describes what you mean, the fewer false results you have to explain later.

### Making the result usable, and knowing when to stop

When a pipeline works, make its output easy to use. A heading and comma-separated columns can be opened in a spreadsheet or read by another script. Redirect to a file only when the output looks right, so you do not overwrite an old report with a broken one. A pipeline you will run again belongs in a script with a comment above it saying what it does, because a long one-liner that nobody can read is a trap for the next administrator, who is often you.

Finally, check the result a second, independent way. If the report says 412 errors, a quick `grep -c ' ERROR ' app.log` should give the same total. A **spot check** like this catches a wrong field number or a pattern that quietly skipped lines, before a manager reads the figure. And know the limits of the tools. For quoted CSV, JSON or XML, use a program that understands the format, such as `jq` for JSON, or a Python script, which the next module covers. Text tools are for text with a regular shape.

### What a pipeline's exit status means

A pipeline has one exit status, and by default it is the status of the last command only. If `grep` fails because the log file does not exist, but `sort` at the end succeeds, the pipeline as a whole reports success and a script carries on with an empty report. When a pipeline is part of a script, turn on `set -o pipefail`, which makes the pipeline return the status of the last command that failed. Also remember that `grep` returns 1 when it simply finds nothing. A report that is empty because there were no errors is not a failure, but a script that stops on any non-zero status will treat it as one, so decide in advance what "no matches" should mean.

Some commands in a pipeline stop early on purpose. `head -5` closes its input after five lines, and the earlier commands may be told their output is no longer wanted. This is normal and not a problem, but it explains why you sometimes see a harmless "broken pipe" message when you run a long pipeline into `head`.

### In practice

Build the hourly error report for `web01`'s `app.log`, whose lines look like `2026-12-16 14:03:22 ERROR payment failed`. The first awk takes the date from field 1 and the hour from the front of field 2 and counts each combination; `sort` orders the result; the last awk adds a heading and writes comma-separated lines:

```bash
grep ' ERROR ' app.log \
  | awk '{ split($2, t, ":"); count[$1 " " t[1]]++ }
         END { for (h in count) print h, count[h] }' \
  | sort \
  | awk 'BEGIN { print "hour,errors" } { print $1 " " $2 ":00," $3 }'
```

Find the five busiest client addresses in the web log. The first field of each line is the address:

```bash
awk '{ print $1 }' access.log | sort | uniq -c | sort -rn | head -5
```

List the hosts behind failed SSH logins, most active first. The second `grep` keeps only the words `from` and the address, and awk prints the address:

```bash
grep 'Failed password' /var/log/auth.log \
  | grep -Eo 'from ([0-9]{1,3}\.){3}[0-9]{1,3}' \
  | awk '{ print $2 }' | sort | uniq -c | sort -rn
```

Save the final output only once it looks right, and spot-check it:

```bash
./errors-per-hour.sh app.log > errors-per-hour.csv
grep -c ' ERROR ' app.log
```

### Common mistakes

- Writing the whole pipeline at once, getting an empty result and not knowing which stage failed.
- Forgetting `sort` before `uniq -c`, so the counts are wrong.
- Matching `ERROR` anywhere in a line, including in a message that only mentions an error.
- Assuming every log uses the same layout, when each service has its own timestamp and field order.
- Sending a report to someone without checking a total a second way.

### Key ideas

- Build a pipeline one stage at a time, looking at the output after each stage.
- `grep` selects, `sed` reshapes, `awk` extracts and totals, `sort` and `uniq -c` count, and `head` limits.
- `uniq` collapses only adjacent duplicates, so sort first. `sort -rn` puts the largest number first.
- Look at real lines before you rely on a field position, and match the field where the value really is.
- Save a useful pipeline as a commented script, spot-check its result, and use a format-aware tool for JSON, XML or quoted CSV.

### Key terms

- **Pipeline**: commands connected so each one's output is the next one's input.
- **uniq -c**: collapses adjacent duplicate lines and prefixes a count.
- **One-liner**: a single command line that does a complete job.
- **CSV**: comma-separated values, a plain text table.
- **Spot check**: verifying a result a second, independent way.
