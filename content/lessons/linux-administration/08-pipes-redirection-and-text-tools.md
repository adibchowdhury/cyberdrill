# Module 8: Pipes, Redirection and Text Tools

The real power of the Linux command line is not any single command. It is the ability to connect small commands so that the output of one becomes the input of the next. Administrators use this every day to answer questions from logs and files: who hit the web server most, which users have failed to log in, how many lines does this report have. In this module you learn how commands read and write data, how to send that data to files, how to join commands with pipes, and how to use the core text tools. By the end you can build a one-line pipeline that turns a raw log into a ranked answer.

## Lesson 1: Standard input, output and error

Every command you run starts with three data streams already open. Understanding them explains everything else in this module.

### Key ideas
- **Standard input (stdin)** is where a command reads its data from. By default that is your keyboard. It is file descriptor `0`.
- **Standard output (stdout)** is where a command writes its normal results. By default that is your terminal screen. It is file descriptor `1`.
- **Standard error (stderr)** is where a command writes error messages and warnings. It also goes to your terminal by default, but it is a separate stream. It is file descriptor `2`.
- Keeping output and errors apart lets you save the results to a file and still see the errors, or the other way around.
- Many commands read from files named as arguments, and read from stdin only when you give no file name. `cat` and `wc` both work this way.
- A **file descriptor** is just a number the kernel uses to track an open file or stream. Three are open for every process from the start.

### In practice
- Run a command that produces both kinds of output. The listing goes to stdout and the complaint about the missing path goes to stderr, yet both appear on screen:

```bash
ls /etc/hostname /nonexistent
```

- Type text into a command that reads stdin. `cat` with no arguments echoes each line you type until you press Ctrl+D, which signals end of input:

```bash
cat
```

- See the descriptors that your current shell has open:

```bash
ls -l /proc/$$/fd
```

### Common mistakes
- Thinking error messages and normal output are the same stream. They look identical on screen, which is why this catches beginners out.
- Pressing Ctrl+C instead of Ctrl+D to finish typing input. Ctrl+C kills the command, Ctrl+D ends the input.
- Expecting a command that waits silently to be frozen. It may simply be waiting for input on stdin.

### Key terms
- **stdin**: the input stream, file descriptor 0.
- **stdout**: the normal output stream, file descriptor 1.
- **stderr**: the error output stream, file descriptor 2.
- **File descriptor**: a number that identifies an open file or stream for a process.
- **EOF (end of file)**: the signal that no more input is coming, sent from the keyboard with Ctrl+D.

## Lesson 2: Redirection: >, >>, <, 2>

Redirection changes where a stream goes. The shell does the work before the command starts, so the command itself does not need to know.

### Key ideas
- `>` sends stdout to a file. If the file exists, it is **overwritten** without asking. If it does not exist, it is created.
- `>>` also sends stdout to a file, but **appends** to the end instead of replacing the contents.
- `<` reads stdin from a file instead of the keyboard.
- `2>` sends stderr to a file. `2>>` appends it. The number is the file descriptor being redirected, and `>` on its own means `1>`.
- `2>&1` sends stderr to wherever stdout is currently going. In Bash, `&>file` is a shorthand that sends both to a file.
- Order matters. `command > out.txt 2>&1` sends both streams to the file. `command 2>&1 > out.txt` does not, because stderr was pointed at the terminal before stdout moved.
- `/dev/null` is a special file that discards everything written to it. Use it to throw away output you do not want.

### In practice
- Save a listing to a file, then add a second listing to the same file:

```bash
ls /etc > listing.txt
ls /var >> listing.txt
```

- Keep errors apart from results, for example when searching a directory you cannot fully read:

```bash
find /etc -name "*.conf" > found.txt 2> errors.txt
```

- Send both streams to one file, then silence a noisy command:

```bash
ls /etc /nonexistent > all.txt 2>&1
ls /nonexistent 2> /dev/null
```

- Feed a file to a command as its input:

```bash
wc -l < /etc/passwd
```

### Common mistakes
- Using `>` when you meant `>>` and wiping out a log or a file you wanted to keep. If in doubt, redirect to a new file name.
- Writing `2>&1 > file` in the wrong order and finding errors still on screen.
- Redirecting a command's output back into the file it is reading, such as `sort data.txt > data.txt`. The shell empties the file before the command starts, so you lose the data.
- Discarding errors to `/dev/null` while troubleshooting, and then missing the message that explains the problem.

### Key terms
- **Redirection**: changing where a command reads input from or writes output to.
- **Overwrite**: replace a file's contents, which is what `>` does.
- **Append**: add to the end of a file, which is what `>>` does.
- **/dev/null**: a special file that discards anything written to it.

## Lesson 3: Pipes: connecting commands

A pipe connects the stdout of one command directly to the stdin of the next. No temporary file is needed.

{{visual:pipeline-streams}}

### Key ideas
- The pipe character `|` goes between two commands. The left command's stdout becomes the right command's stdin.
- Commands in a pipeline run at the same time, and data flows through as it is produced. This makes pipelines fast, even on large files.
- Each command does one small job. You build a larger result by chaining many of them, which is the heart of the Unix approach.
- Only stdout travels through a pipe. Stderr still goes to the terminal unless you redirect it, or use `2>&1 |` (or `|&` in Bash) to include it.
- `tee` copies its input to a file and also passes it on. It lets you save an intermediate result without breaking the chain.
- A pipeline ends at your terminal or at a redirection. You can finish one with `> result.txt`.
- The shell reports the exit status of the last command in the pipeline by default. Bash's `set -o pipefail` changes this so a failure anywhere is reported.

### In practice
- Page through a long listing instead of flooding the screen:

```bash
ls -l /etc | less
```

- Count how many entries a directory has:

```bash
ls /etc | wc -l
```

- Show the result on screen and save it to a file at the same time:

```bash
ps aux | tee processes.txt | head -n 5
```

- Include error messages in the pipe:

```bash
ls /etc /nonexistent 2>&1 | wc -l
```

### Common mistakes
- Expecting errors to pass through a pipe. They do not unless you redirect stderr.
- Using `cat file | command` when the command can read the file itself. It works, but `command file` or `command < file` is simpler.
- Building a long pipeline in one go and then being unable to find which stage is wrong. Add one command at a time and look at the output at each step.
- Piping into a command that does not read stdin, such as `echo`, and wondering why nothing appears.

### Key terms
- **Pipe**: the `|` symbol and the connection it makes between two commands.
- **Pipeline**: two or more commands joined by pipes.
- **tee**: a command that writes its input to both a file and stdout.
- **Filter**: a command that reads stdin, changes the data and writes to stdout.

## Lesson 4: grep, cut, sort, uniq, wc and head/tail

These are the standard text filters. Each is small, and together they answer most questions about a text file or log.

### Key ideas
- `grep pattern` prints only the lines that match. Useful options are `-i` (ignore case), `-v` (show lines that do not match), `-c` (count matching lines), `-n` (show line numbers) and `-E` (extended regular expressions).
- `cut` extracts columns. `-d` sets the delimiter and `-f` picks the fields, for example `cut -d: -f1` takes the first colon-separated field. `cut -c1-10` takes characters by position.
- `sort` orders lines. `-n` sorts numerically, `-r` reverses, `-k` sorts by a field and `-t` sets the field separator. `-u` removes duplicates.
- `uniq` collapses **adjacent** duplicate lines, so the input must be sorted first. `uniq -c` prefixes each line with how many times it appeared.
- `wc` counts. `-l` counts lines, `-w` counts words and `-c` counts bytes.
- `head` and `tail` show the first or last lines. The default is ten, and `-n 5` changes it. `tail -f` follows a file as it grows, which is how you watch a live log.
- Sorting depends on your locale. Set `LC_ALL=C` for plain byte order, which is faster and gives predictable results in scripts.
- `awk` and `sed` are more powerful, and you will meet them later. These six tools cover most day-to-day questions.

### In practice
- List all user names on the system, which are the first field of `/etc/passwd`:

```bash
cut -d: -f1 /etc/passwd
```

- Find which accounts use the bash shell, ignoring case:

```bash
grep -i bash /etc/passwd
```

- Count how many lines contain no comment, by excluding lines that start with `#`:

```bash
grep -v '^#' /etc/services | wc -l
```

- Rank the most common login shells. `sort` groups matching lines, `uniq -c` counts them, and `sort -rn` puts the largest first:

```bash
cut -d: -f7 /etc/passwd | sort | uniq -c | sort -rn
```

- Show the last five lines of a log, and follow new ones as they arrive:

```bash
tail -n 5 /var/log/syslog
tail -f /var/log/syslog
```

On Red Hat family systems the main system log is `/var/log/messages`, and some systems keep logs only in the journal, read with `journalctl`.

### Common mistakes
- Running `uniq` on unsorted input and getting duplicates back. Always `sort` first.
- Sorting numbers without `-n`, so that `100` sorts before `20`.
- Forgetting to quote a pattern that contains special characters, so the shell changes it before `grep` sees it. Use single quotes.
- Using `cut` on data separated by runs of spaces. `cut` treats every single space as a delimiter, so aligned columns need `awk` instead.
- Forgetting that `grep` returns exit status 1 when nothing matches. That is not an error, but it can stop a script that expects success.

### Key terms
- **Regular expression**: a pattern language used to describe text to match.
- **Delimiter**: the character that separates fields in a line, such as `:` or `,`.
- **Field**: one piece of a line, as split by the delimiter.
- **Locale**: the language and region settings that control sorting and character handling.

## Lesson 5: Building one-line pipelines to answer questions

Putting the pieces together is a skill. The method is the same each time: look at the data, pick out the part you need, count it and rank it.

### Key ideas
- Start with the question and look at a few raw lines first with `head`. You cannot extract a column until you know where it is.
- Build the pipeline one stage at a time. Run it after each new stage and check the output makes sense.
- The classic pattern for "what is most common" is `extract | sort | uniq -c | sort -rn | head`.
- A web server access log in the common format starts each line with the client IP address, so field 1 split on spaces is the address. Other formats differ, so always check your own file.
- Save the final answer with `>` and keep the command you used. A result nobody can reproduce is hard to trust.
- Long pipelines can be written over several lines. A trailing `|` lets the shell continue on the next line.
- Pipelines read the whole file, so on very large logs consider `grep` first to cut the data down early.

### In practice
- Inspect the log before you build anything. The path depends on the server, and `/var/log/nginx/access.log` is common for nginx. Apache uses `/var/log/apache2/access.log` on Debian and Ubuntu and `/var/log/httpd/access_log` on Red Hat family systems:

```bash
head -n 3 /var/log/nginx/access.log
```

- Pull out the first field, the client address:

```bash
cut -d' ' -f1 /var/log/nginx/access.log | head
```

- Count and rank the ten busiest addresses and save the list:

```bash
cut -d' ' -f1 /var/log/nginx/access.log \
  | sort \
  | uniq -c \
  | sort -rn \
  | head -n 10 > top-ten.txt
```

- Narrow the question to one day by filtering first. The date format in the log decides the pattern, here for 14 December 2026:

```bash
grep '14/Dec/2026' /var/log/nginx/access.log | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10
```

- Check the saved result:

```bash
cat top-ten.txt
```

### Common mistakes
- Writing the whole pipeline at once and trusting it without looking at intermediate output.
- Assuming every log has the address in the first column. Check a few lines with `head` first.
- Forgetting the first `sort` before `uniq -c`, which produces a misleading count.
- Overwriting an earlier result file by reusing the same name with `>`.
- Sharing results without the command that produced them, so nobody can check or repeat the work.

### Key terms
- **Pipeline**: a chain of commands where each reads the previous one's output.
- **Access log**: a file in which a web server records each request it receives.
- **Ranking**: ordering results from most to least common.
- **Reproducible**: able to be repeated by someone else using the recorded steps.
