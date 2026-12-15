[technical-reviewer] verdict: PASS
commit: d11eb6b9183239e6dc37a342bf46e683716c7e0d

Linux module 3: The Shell and Command Line (`content/lessons/linux-administration/03-the-shell-and-command-line.md`).
- Curriculum fit: file name matches `03-the-shell-and-command-line.md`; five lessons, in order, with exact titles from `linux-administration.json`. Only the one lesson file changed; no JSON or visuals touched. Fits the project "Gather a System Fact Sheet" (hostname, kernel, uptime, user, OS release).
- Structure: every lesson has intro, Key ideas, In practice, Common mistakes, Key terms. No `{{visual:}}` used.
- Accuracy (checked against bash/readline manuals, procps-ng, systemd and Ubuntu defaults): tty/`echo $0`/`/etc/shells`, `/bin/sh` is dash on Debian/Ubuntu, `uname -r/-m/-a`, `uptime -p`, `/etc/os-release`, `hostnamectl`, `timedatectl`, readline shortcuts (Ctrl+A/E/U/K/W/L/R), Ctrl+S/Ctrl+Q flow control, `!!`/`!n`/`sudo !!`, history file written at exit, Ubuntu default HISTSIZE/HISTFILESIZE/HISTCONTROL, `.bashrc` vs `.profile` behavior, exported vs shell variables (child shell demo gives `site=` empty, `region=lab`), `.`/empty PATH entry risk. All correct.
- Nit (no change required): load average on Linux also counts tasks in uninterruptible sleep, not only those wanting the CPU.
