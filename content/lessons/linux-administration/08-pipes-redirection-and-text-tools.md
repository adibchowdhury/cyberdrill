# Module 8: Pipes, Redirection and Text Tools

The real power of the Linux command line is not any single command. It is the ability to connect small commands so that the output of one becomes the input of the next. Administrators use this every day to answer questions from logs and files: who hit the web server most, which users have failed to log in, how many lines does this report have. In this module you learn how commands read and write data, how to send that data to files, how to join commands with pipes, and how to use the core text tools. By the end you can build a one-line pipeline that turns a raw log into a ranked answer.

## Lesson 1: Standard input, output and error

Every command you run on Linux deals with data: it reads something in and writes something out. Before you can redirect that data or pipe it into another command, you need to know exactly where it comes from and where it goes. This lesson explains the three data streams that every command starts with, so that the rest of the module has something solid to build on. By the end you should be able to say which stream a piece of text on your screen came from and why it matters.

### Three streams, opened before your command starts

Picture a command as a small machine with one slot where data goes in and two slots where data comes out. Linux gives every running program exactly that arrangement. When the shell starts a program, three channels are already connected to it.

**Standard input**, shortened to **stdin**, is the channel a program reads from. By default it is connected to your keyboard. **Standard output**, or **stdout**, is the channel a program writes its normal results to, and by default it is connected to your terminal window. **Standard error**, or **stderr**, is a second output channel meant only for error messages and warnings. It is also connected to your terminal by default.

The kernel, which is the core of the operating system, tracks every open file or channel of a process with a small whole number called a **file descriptor**. The three standard streams always get the same numbers: stdin is `0`, stdout is `1` and stderr is `2`. You will see those numbers again in the next lesson, where they are used to tell the shell which stream to move.

### Why errors get their own stream

If stdout and stderr both end up on your screen, why keep them separate? Because the difference becomes important the moment you save or pass on a command's output. Imagine you ask for a listing of two paths, one of which does not exist:

```bash
ls /etc/hostname /nonexistent
```

The output looks like this:

```
ls: cannot access '/nonexistent': No such file or directory
/etc/hostname
```

Both lines appear on screen, but they travelled by different routes. The line `/etc/hostname` is the real result and went through stdout. The complaint about `/nonexistent` is a diagnostic message and went through stderr. If you later save the result to a file, you almost certainly want the file to contain `/etc/hostname` and not the error text, and you still want to see the error so you know something went wrong. With two streams you can do exactly that. With one mixed stream you could not tell results from problems.

You can also see the three descriptors for yourself. The special variable `$$` holds the process ID of your current shell, and the directory `/proc/<pid>/fd` lists the files that process has open:

```bash
ls -l /proc/$$/fd
```

On a typical terminal, entries `0`, `1` and `2` are all links to the same terminal device, such as `/dev/pts/0`. That is the whole story of the defaults: all three streams point at your terminal until you change them.

### Commands that read input

Many commands read their data in one of two ways. Given a file name as an argument, they open that file and read it. Given no file name, they read from stdin instead. The command `wc -l`, which counts lines, shows both behaviours. `wc -l /etc/passwd` opens the file and counts its lines. Typing `wc -l` on its own makes the command wait, and it counts whatever you type.

This is why a command that seems to hang may not be frozen at all. It may be quietly waiting for input on stdin. Try `cat` with no arguments: it copies each line you type back to the screen, forever. To tell a program that you have finished typing, press **Ctrl+D** on an empty line. That sends an **end of file** signal, often written EOF, meaning no more input is coming. Ctrl+C is a different key with a different job: it interrupts and kills the program. Mixing them up is a common beginner slip: Ctrl+D lets a command finish normally with what you typed, while Ctrl+C stops it.

### Putting the model to work

Everything in the rest of this module follows from the model you now have. A redirection changes where one of the three streams points. A pipe connects the stdout of one command to the stdin of another. The text tools are commands that read stdin, change it and write to stdout. When something behaves unexpectedly, ask which stream the data is on and where that stream is pointing. That question solves most puzzles about missing output, missing errors and commands that appear to hang.

### In practice

- You run a command and see both a result and an error. To confirm which is which, run the command in a way that shows the difference. The `ls` example above prints two lines, and the next lesson shows how to send them to different files.
- A command appears to hang. Before assuming it has crashed, look at the screen. If the cursor sits on an empty line with no prompt, the program is probably reading stdin. Press Ctrl+D if you meant to give it input and are done, or Ctrl+C to stop it.
- List what your shell has open:

```bash
ls -l /proc/$$/fd
```

Descriptors 0, 1 and 2 pointing at a terminal confirm that nothing has been redirected yet.

### Common mistakes

- Thinking error messages and normal output are the same stream. They look identical on screen, which is why this catches beginners out.
- Pressing Ctrl+C instead of Ctrl+D to finish typing input. Ctrl+C kills the command, Ctrl+D ends the input.
- Expecting a command that waits silently to be frozen. It may simply be waiting for input on stdin.

### Key ideas

- Every command starts with three streams: stdin (descriptor 0) for input, stdout (1) for normal output and stderr (2) for errors.
- By default stdin is the keyboard, and stdout and stderr both go to the terminal, so errors and results look the same on screen.
- Keeping errors on their own stream lets you save results without errors, or the reverse.
- Commands read the file named as an argument, or stdin when no file is given.
- Ctrl+D ends input normally, and Ctrl+C kills the command.

### Key terms

- **stdin**: the input stream, file descriptor 0.
- **stdout**: the normal output stream, file descriptor 1.
- **stderr**: the error output stream, file descriptor 2.
- **File descriptor**: a number that identifies an open file or stream for a process.
- **EOF (end of file)**: the signal that no more input is coming, sent from the keyboard with Ctrl+D.

## Lesson 2: Redirection: >, >>, <, 2>

Sooner or later you want a command's output somewhere other than your screen: in a file you can attach to a ticket, in a log you add to each day, or nowhere at all because it is just noise. Redirection is how you do that. In this lesson you learn the operators that point stdin, stdout and stderr at files, the order rule that trips up even experienced people, and the special file that swallows output. By the end you can send a command's results and errors exactly where you want them.

### Pointing a stream at a file

Redirection is done by the shell, not by the command. Before your command starts, the shell reads the whole line, notices the redirection operators, opens the files they name and connects the streams. The command then runs normally and never knows its output is going to a file. This is why redirection works with every command on the system.

The most common operator is `>`, which sends stdout to a file. Suppose you run a small web shop and want to keep a listing of the configuration directory:

```bash
ls /etc > listing.txt
```

Nothing appears on screen, because the output went into `listing.txt`. If the file did not exist, the shell created it. If it did exist, the shell **overwrote** it, discarding the old contents without asking. That is useful when you want a fresh result each time and dangerous when you did not mean it.

To add to a file instead of replacing it, use `>>`, which **appends**:

```bash
ls /var >> listing.txt
```

Now `listing.txt` holds the listing of `/etc` followed by the listing of `/var`. Appending is how you build up a log over time, and it is the safe choice when a file might already contain something you want to keep.

The input side has its own operator. `<` makes a command read its stdin from a file instead of the keyboard:

```bash
wc -l < /etc/passwd
```

This counts the lines of `/etc/passwd`. Compare it with `wc -l /etc/passwd`, which also prints the file name. With `<` the command only ever sees data arriving on stdin, so there is no name to print.

### Redirecting errors

`>` on its own only moves stdout. Errors keep going to the terminal. To move stderr you use the file descriptor number in front of the operator: `2>` sends stderr to a file, and `2>>` appends it. Writing `>` is really shorthand for `1>`.

This lets you split one command's output into two files:

```bash
find /etc -name "*.conf" > found.txt 2> errors.txt
```

`find` searches a directory tree. Run as an ordinary user, it prints a "Permission denied" message for each directory it may not enter. Here the matches land in `found.txt` and the complaints in `errors.txt`, and your screen stays clean.

Sometimes you want both streams in one file. The notation `2>&1` means "send stderr to wherever stdout is going right now":

```bash
ls /etc /nonexistent > all.txt 2>&1
```

In Bash there is a shorthand, `&> all.txt`, that does the same job. It is not part of the older standard shell, so scripts meant to run under `sh` should use the longer form.

### Why the order matters

The shell reads redirections from left to right, and each one takes effect at the moment it is read. Compare these two lines:

```bash
ls /etc /nonexistent > all.txt 2>&1
ls /etc /nonexistent 2>&1 > all.txt
```

In the first, stdout is pointed at the file first, then stderr is pointed at "wherever stdout is now", which is the file. Both streams end up in the file. In the second, stderr is pointed at stdout while stdout is still the terminal, so stderr goes to the terminal. Only then is stdout moved to the file. The error still appears on screen. Read `2>&1` as a copy of the current destination, not a permanent link, and the rule becomes easy to remember.

### Throwing output away

Linux has a special file, `/dev/null`, that accepts anything written to it and keeps nothing. Redirecting to it silences a stream:

```bash
ls /nonexistent 2> /dev/null
```

Use this for noise you have decided you do not need. A common form in scripts is `command > /dev/null 2>&1`, which discards both streams but still lets you check the exit status afterwards to learn whether the command worked. Be careful when troubleshooting: if you hide stderr, you also hide the message that would have told you what is wrong, so remove the redirection first when something fails mysteriously.

### A trap with reading and writing the same file

Because the shell opens the output file before the command starts, `>` empties the file first. Consider this line:

```bash
sort data.txt > data.txt
```

The shell truncates `data.txt` to zero bytes, then starts `sort`, which opens the now empty file and sorts nothing. You have lost the data. Always write to a different file, then rename it with `mv` if you want to replace the original. Some commands avoid the problem themselves: `sort -o data.txt data.txt` reads everything before it opens the output. Bash can also protect you with `set -o noclobber`, after which `>` refuses to overwrite an existing file and `>|` forces it.

### In practice

- A colleague asks for the list of configuration files on a server. Save it for them, with errors kept separate so the list stays clean:

```bash
find /etc -name "*.conf" > found.txt 2> errors.txt
wc -l found.txt
```

`wc -l found.txt` prints the number of matches followed by the file name. If `errors.txt` is large, it contains the directories you could not read, which is useful to mention in the ticket.
- Add a dated note to a running file without losing earlier notes. The `date` command prints the current date and time:

```bash
date >> maintenance-notes.txt
```

- Run a long job and keep everything it says, results and warnings, for later reading:

```bash
./backup.sh > backup.log 2>&1
```

### Common mistakes

- Using `>` when you meant `>>` and wiping out a log or a file you wanted to keep. If in doubt, redirect to a new file name.
- Writing `2>&1 > file` in the wrong order and finding errors still on screen.
- Redirecting a command's output back into the file it is reading, such as `sort data.txt > data.txt`. The shell empties the file before the command starts, so you lose the data.
- Discarding errors to `/dev/null` while troubleshooting, and then missing the message that explains the problem.

### Key ideas

- The shell sets up redirection before the command runs, so every command supports it.
- `>` overwrites a file, `>>` appends to it, and `<` feeds a file to a command's stdin.
- `2>` and `2>>` redirect stderr. `2>&1` points stderr at wherever stdout currently goes.
- Redirections are read left to right, so `> file 2>&1` captures both streams and `2>&1 > file` does not.
- `/dev/null` discards whatever is written to it.
- Never write to the file a command is still reading from.

### Key terms

- **Redirection**: changing where a command reads input from or writes output to.
- **Overwrite**: replace a file's contents, which is what `>` does.
- **Append**: add to the end of a file, which is what `>>` does.
- **/dev/null**: a special file that discards anything written to it.

## Lesson 3: Pipes: connecting commands

Redirection connects a command to a file. A **pipe** connects a command to another command, and that is what makes the Linux command line so productive. Instead of saving a result to a temporary file and then running a second command on that file, you hand the result straight over. This lesson explains how a pipe works, what travels through it and what does not, and how `tee` lets you save a copy along the way. By the end you can join several commands into one pipeline and know how it behaves.

### The problem a pipe solves

Say you want to know how many entries are in `/etc`. The `ls` command lists them, and `wc -l` counts lines. Without pipes you would do this in two steps:

```bash
ls /etc > entries.txt
wc -l < entries.txt
rm entries.txt
```

That works, but you created a file only to read it once and delete it. It is slow to type, easy to forget to clean up, and clumsy to repeat. A pipe removes the file:

```bash
ls /etc | wc -l
```

The vertical bar `|` sits between the two commands. It connects the stdout of the command on its left to the stdin of the command on its right. `ls` writes its list of names, `wc -l` reads them as if you had typed them in, and prints the count.

### How a pipeline runs

Look at the diagram and follow the data from left to right. Each command has its own stdin, stdout and stderr, and the pipe joins the stdout of one stage to the stdin of the next. The stderr of every stage stays connected to the terminal.

{{visual:pipeline-streams}}

Two facts about running a pipeline are worth knowing. First, all the commands start at the same time and data flows through as it is produced. The second command does not wait for the first to finish. This is why pipelines handle huge files well: no stage has to hold the whole file in memory, and the first results can appear while the first command is still reading. Second, a pipe carries only stdout. If the first command prints an error, the error does not enter the pipe. It appears on your terminal as usual:

```bash
ls /etc /nonexistent | wc -l
```

The count covers only the real listing, and the error message for `/nonexistent` still shows on screen. To send errors down the pipe as well, redirect stderr into stdout first with `2>&1 |`, or use the Bash shorthand `|&`.

A command that ends in a pipe is a **filter** when it reads stdin, changes the data and writes the result to stdout. Most Linux text tools are filters, and the next lesson introduces the main ones. The design idea behind this is that each tool does one small job well, and you get complicated results by chaining small tools together instead of writing one large program.

### Saving a copy mid-pipeline with tee

Sometimes you want to see the data, keep a copy in a file and still pass it on. The command `tee` does this. It reads stdin, writes it to the file you name and also writes it to stdout, like a T-shaped plumbing joint:

```bash
ps aux | tee processes.txt | head -n 5
```

`ps aux` lists every running process. `tee` saves the full list to `processes.txt`, and `head -n 5` shows only the first five lines on screen. Afterwards you can open the file and see everything. `tee -a` appends instead of overwriting, just as `>>` does. Use `tee` when you want a record of an intermediate step, for example to attach the full data to a ticket while only displaying a summary.

### How a pipeline reports success

A pipeline ends at your terminal, or at a redirection if you finish with `> result.txt`. Every command in it produces an **exit status**, a number where `0` means success. By default the shell reports only the status of the last command. In `cat missing.txt | wc -l` the `cat` fails because the file does not exist, but `wc -l` succeeds with a count of 0, so the pipeline as a whole reports success. In Bash you can run `set -o pipefail` so the pipeline reports failure if any stage fails. Scripts that must notice problems usually turn this on.

### Building a pipeline safely

Long pipelines are best built one stage at a time. Run the first command alone and look at the output. Add the next stage and look again. If the result is wrong, you know the newest stage caused it. Writing the whole line at once and then wondering which of six commands is wrong is the most common way to waste time with pipes. For example, run `cut -d: -f7 /etc/passwd` first and check that it prints shell names. Then add `| sort`, then `| uniq -c`, and so on. When a stage produces nothing, you know exactly which one to fix.

### In practice

- Page through a long listing instead of flooding the screen. `less` shows one screen at a time, with space to go forward and `q` to quit:

```bash
ls -l /etc | less
```

- Count how many entries are in a directory:

```bash
ls /etc | wc -l
```

- Capture a full process list and view only its top:

```bash
ps aux | tee processes.txt | head -n 5
```

- Include error messages in the data passing through the pipe:

```bash
ls /etc /nonexistent 2>&1 | wc -l
```

This prints one more line than the earlier example, because the error line is now counted too.

### Common mistakes

- Expecting errors to pass through a pipe. They do not unless you redirect stderr.
- Using `cat file | command` when the command can read the file itself. It works, but `command file` or `command < file` is simpler.
- Building a long pipeline in one go and then being unable to find which stage is wrong. Add one command at a time and look at the output at each step.
- Piping into a command that does not read stdin, such as `echo`, and wondering why nothing appears.

### Key ideas

- A pipe connects the stdout of the left command to the stdin of the right command, with no temporary file.
- Pipeline stages run at the same time and pass data as it is produced.
- Only stdout travels through the pipe. Use `2>&1 |` or `|&` to include stderr.
- `tee` writes its input to a file and passes it on, so you can keep an intermediate result.
- By default the pipeline's exit status is that of the last command. `set -o pipefail` in Bash reports a failure from any stage.
- Build pipelines one stage at a time and check each result.

### Key terms

- **Pipe**: the `|` symbol and the connection it makes between two commands.
- **Pipeline**: two or more commands joined by pipes.
- **tee**: a command that writes its input to both a file and stdout.
- **Filter**: a command that reads stdin, changes the data and writes to stdout.
- **Exit status**: the number a command returns when it finishes, where 0 means success.

## Lesson 4: grep, cut, sort, uniq, wc and head/tail

Pipes are only useful if you have commands worth connecting. This lesson introduces the six standard text tools that cover most day-to-day questions about a file or log. Each does one small job: pick out matching lines, extract columns, order lines, collapse duplicates, count, and show the start or end. By the end you can use each on its own and understand why they combine so well.

### Matching lines with grep

`grep` reads text and prints only the lines that contain a pattern. Its name comes from an old editor command and is not worth memorising. What matters is what it does and its handful of options. Using the `/etc/passwd` file, which lists every account on the system with one account per line, you can find the accounts that use the bash shell:

```bash
grep bash /etc/passwd
```

Useful options change what counts as a match or what is printed. `-i` ignores upper and lower case. `-v` inverts the match and prints the lines that do not contain the pattern. `-c` prints only a count of matching lines. `-n` adds the line number to each result. `-E` allows **extended regular expressions**, a small language for patterns such as "a line that starts with a digit". A pattern containing characters the shell treats specially, such as `*`, `|` or `$`, should be wrapped in single quotes, so that the shell passes it to `grep` unchanged. For example, `grep -v '^#' /etc/services` prints every line that does not start with `#`, which hides the comments in that file.

One detail catches scripts out. `grep` exits with status 1 when it finds nothing. That is not an error in the usual sense, but a script set to stop on failure will stop.

### Taking columns with cut

Many files are tables in disguise: each line is a record, and a character such as a colon or a comma separates the **fields**. `cut` extracts chosen fields. You tell it the separator, called the **delimiter**, with `-d`, and which fields you want with `-f`. In `/etc/passwd` the delimiter is a colon and the first field is the user name, so this lists every user name:

```bash
cut -d: -f1 /etc/passwd
```

You can ask for several fields, such as `-f1,7`, or a range, such as `-f1-3`. The shell field in `/etc/passwd` is the seventh, so `cut -d: -f7` extracts it. There is also `cut -c1-10`, which takes characters by position instead of by field. Note that `cut` treats every single delimiter character as a boundary, so two spaces in a row produce an empty field between them. For text aligned in columns with a varying number of spaces, `awk` is a better fit, and you meet it in the next lesson.

### Ordering lines with sort

`sort` arranges lines in order. By default it sorts as text, character by character, which has a surprising side effect for numbers: `100` comes before `20`, because the character `1` sorts before `2`. The `-n` option sorts by numeric value instead, `-r` reverses the order, and `-u` keeps only one copy of identical lines. For tables you can choose the field to sort on with `-k` and set its separator with `-t`:

```bash
sort -t: -k3 -n /etc/passwd
```

This sorts the account list by the third field, the numeric user ID. The order of text sorting also depends on your **locale**, the language and region settings. In scripts where you need plain predictable byte order, set `LC_ALL=C` in front of the command.

### Counting repeats with uniq

`uniq` collapses repeated lines, but only when they are next to each other. It does not search the whole file for duplicates. That means you almost always run `sort` first, so identical lines become neighbours. Its most useful option is `-c`, which puts a count in front of each distinct line:

```bash
cut -d: -f7 /etc/passwd | sort | uniq -c
```

The result might look like this:

```
      3 /bin/bash
      1 /bin/sync
     21 /usr/sbin/nologin
```

Each line shows how many accounts use that shell. `uniq` without a prior `sort` would produce counts for each run of equal lines, which is almost never what you want.

### Counting and trimming with wc, head and tail

`wc` stands for word count. `wc -l` counts lines, `-w` counts words and `-c` counts bytes. `head` prints the first lines of its input and `tail` prints the last lines, ten by default. `-n 5` changes the number. `tail -f` is special: it keeps the file open and prints new lines as they are added, so you can watch a log grow while a service handles requests. Press Ctrl+C to stop following. `head` and `tail` also combine to pick a slice: `head -n 20 file | tail -n 5` shows lines 16 to 20. `wc -l` is the quickest way to learn how big a file is before deciding how to read it.

### Joining the tools

The real value appears when you chain these tools. To rank login shells from most to least common, you extract the field, group identical values, count them and sort the counts:

```bash
cut -d: -f7 /etc/passwd | sort | uniq -c | sort -rn
```

Read it from left to right. `cut` pulls out the shell column. The first `sort` makes identical shells adjacent. `uniq -c` counts each group. The final `sort -rn` orders those counts numerically, largest first. This five-stage shape, which you will use again in the next lesson, is the standard way to answer "what is most common" questions.

### In practice

- Count how many accounts exist and list their names:

```bash
wc -l /etc/passwd
cut -d: -f1 /etc/passwd
```

- Find accounts that use bash, ignoring case:

```bash
grep -i bash /etc/passwd
```

- Count the lines of `/etc/services` that are not comments:

```bash
grep -v '^#' /etc/services | wc -l
```

- Show the last five lines of the system log, then follow new ones. On Debian and Ubuntu the log is `/var/log/syslog`. On Red Hat family systems it is `/var/log/messages`, and systems that keep logs only in the journal use `journalctl` instead:

```bash
tail -n 5 /var/log/syslog
tail -f /var/log/syslog
```

### Common mistakes

- Running `uniq` on unsorted input and getting duplicates back. Always `sort` first.
- Sorting numbers without `-n`, so that `100` sorts before `20`.
- Forgetting to quote a pattern that contains special characters, so the shell changes it before `grep` sees it. Use single quotes.
- Using `cut` on data separated by runs of spaces. `cut` treats every single space as a delimiter, so aligned columns need `awk` instead.
- Forgetting that `grep` returns exit status 1 when nothing matches. That is not an error, but it can stop a script that expects success.

### Key ideas

- `grep` prints matching lines. `-i`, `-v`, `-c`, `-n` and `-E` change how it matches and what it prints.
- `cut` extracts fields using `-d` for the delimiter and `-f` for the field numbers.
- `sort` orders lines. Use `-n` for numbers, `-r` to reverse and `-k` with `-t` to sort by a field.
- `uniq` merges only adjacent duplicates, so sort first. `uniq -c` adds counts.
- `wc` counts lines, words and bytes. `head` and `tail` show the start and end, and `tail -f` follows a growing file.
- Chaining the tools answers questions: extract, sort, count, rank.

### Key terms

- **Regular expression**: a pattern language used to describe text to match.
- **Delimiter**: the character that separates fields in a line, such as `:` or `,`.
- **Field**: one piece of a line, as split by the delimiter.
- **Locale**: the language and region settings that control sorting and character handling.

## Lesson 5: Building one-line pipelines to answer questions

You now have streams, redirection, pipes and a set of filters. Putting them together is a skill of its own, and it is the one that lets you answer a real question from a real file in a minute. This lesson walks through a complete example: finding out which clients sent the most requests to a web server. You also learn `awk` just enough to pull out a column. By the end you can break a question into steps, build the pipeline one stage at a time and save an answer other people can check.

### Start with the question and the data

Suppose the shop's website is slow and your manager asks: who is sending the most requests? The answer is in the web server's **access log**, a file where the server records every request it receives, one per line. The first rule of any pipeline is to look at the data before you write a command for it. You cannot extract a column until you know where it is.

The location of the log depends on the server. Nginx usually writes `/var/log/nginx/access.log`. Apache uses `/var/log/apache2/access.log` on Debian and Ubuntu and `/var/log/httpd/access_log` on Red Hat family systems. Look at the first lines:

```bash
head -n 3 /var/log/nginx/access.log
```

In the widely used common log format, a line looks like this, where the values are examples:

```
203.0.113.7 - - [14/Dec/2026:10:15:32 +0000] "GET /index.html HTTP/1.1" 200 5120
```

Reading from the left: the client's IP address, two fields that are usually a dash, the time in square brackets, the request in quotes, the HTTP status code and the number of bytes sent. Not every server is configured this way, so always check your own file. If the address is the first field, you have found the piece you need.

### Extract, sort, count, rank

The task breaks down into four steps, and each one is a command you already know.

First extract the column that identifies the client. The fields are separated by single spaces, so `cut` can do it:

```bash
cut -d' ' -f1 /var/log/nginx/access.log | head
```

Adding `| head` while you test keeps the output short. Run this and confirm that you see a list of addresses and nothing else.

Second, group identical addresses together with `sort`. Third, count each group with `uniq -c`. Fourth, order the counts from largest to smallest with `sort -rn` and keep the top ten with `head`. The complete pipeline is:

```bash
cut -d' ' -f1 /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -n 10
```

The output might look like this:

```
   4821 203.0.113.7
    977 198.51.100.24
    312 192.0.2.15
```

The number is how many requests that address made. One address with thousands of requests stands out immediately, and that is your answer to the manager's question, along with a lead worth investigating.

### Narrowing the question

Real questions are rarely about the whole file. Maybe the slowness began yesterday, or you care only about failed requests. Put a filter early in the pipeline to reduce the data before the counting stages. To restrict the answer to one day, use `grep` on the date text as it appears in the log:

```bash
grep '14/Dec/2026' /var/log/nginx/access.log | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10
```

To count how often each HTTP status code appears, you need field 9. Counting to field 9 in this format means counting through the quoted request, which is three words of its own. `cut -d' ' -f9` would give the same answer on a well-formed line, but `awk` is more forgiving, because it splits on runs of spaces and does not mind uneven spacing. `awk` is a small programming language for text, and its simplest use is `awk '{print $9}'`, which prints the ninth whitespace-separated field of each line. So you can count status codes like this:

```bash
awk '{print $9}' /var/log/nginx/access.log | sort | uniq -c | sort -rn
```

A result full of `404` or `500` codes tells you something very different from a result full of `200`.

### Making the answer repeatable

When the result matters, save it, and keep the command that produced it. Use `>` to write the final output to a file:

```bash
cut -d' ' -f1 /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -n 10 > top-ten.txt
```

Long pipelines are easier to read when split across lines. A backslash at the end of a line tells the shell the command continues, and a trailing `|` does the same without a backslash. Paste the command, the date and the result into your ticket. A number nobody can reproduce is hard to trust, and the command is what lets a colleague repeat your work. It also lets you run the same command next week and compare the two results, which is how you notice that something has changed.

One caution about size. A pipeline reads the whole file, and the first stages do the most work. Rotated logs add a wrinkle: servers archive old logs under names such as `access.log.1`, so a question about last week may need those files too. On a very large log, put `grep` first to throw away most of the lines early.

### In practice

- The helpdesk reports that someone keeps failing to sign in to a server over SSH. On Debian and Ubuntu the authentication log is `/var/log/auth.log`, and on Red Hat family systems it is `/var/log/secure`. A first look at the failures by account name, assuming lines of the form `Failed password for invalid user admin from 203.0.113.9 port 4022 ssh2`:

```bash
grep 'Failed password' /var/log/auth.log | wc -l
```

That gives the total number of failures. Break it down by address with `awk`, whose `$(NF-3)` expression picks the field four from the end, the address in that format:

```bash
grep 'Failed password' /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head
```

Counting from the end works here because the text after the address has a fixed shape, `port <number> ssh2`, whether or not the account exists. Check a few real lines first, because log formats vary between systems.
- Check the saved report before you attach it:

```bash
cat top-ten.txt
```

### Common mistakes

- Writing the whole pipeline at once and trusting it without looking at intermediate output.
- Assuming every log has the address in the first column. Check a few lines with `head` first.
- Forgetting the first `sort` before `uniq -c`, which produces a misleading count.
- Overwriting an earlier result file by reusing the same name with `>`.
- Sharing results without the command that produced them, so nobody can check or repeat the work.

### Key ideas

- Start with the question, then look at a few raw lines with `head` to find where the data is.
- Build the pipeline one stage at a time and read the output of each stage.
- The pattern for "what is most common" is extract, `sort`, `uniq -c`, `sort -rn`, `head`.
- Filter with `grep` first to narrow the question or shrink large files, and use `awk '{print $N}'` when columns are separated by varying spaces.
- Save the result with `>` and record the command, so the answer can be repeated and checked.

### Key terms

- **Pipeline**: a chain of commands where each reads the previous one's output.
- **Access log**: a file in which a web server records each request it receives.
- **Ranking**: ordering results from most to least common.
- **Reproducible**: able to be repeated by someone else using the recorded steps.
- **awk**: a small text-processing language, often used to print chosen fields of each line.
