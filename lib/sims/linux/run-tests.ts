import assert from "node:assert/strict";
import { createMachine, pressKey, prompt, runCommand } from "./engine";
import { renderEditor } from "./editor";
import { parseLinux, serializeLinux } from "./persistence";
import { initrdGood, installedKernels } from "./kernelboot";
import { findLinuxProject, linuxProjects, startingMachine } from "./projects";
import { FAILED_LOGINS } from "./projects/investigate-failed-logins-and-control-log-growth";
import type { MachineState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

function run(lines: string[], start: MachineState = createMachine()) {
  let state = start;
  let last = "";
  let code = 0;
  for (const line of lines) {
    const result = runCommand(state, line);
    state = result.state;
    last = result.output;
    code = result.code;
  }
  return { state, out: last, code };
}

const out = (line: string, state?: MachineState) => run([line], state).out;

test("prompt shows user, host and home as ~", () => {
  assert.equal(prompt(createMachine()), "student@lab01:~$");
  assert.equal(prompt(run(["cd /var/log"]).state), "student@lab01:/var/log$");
  assert.equal(prompt(run(["cd /home/student/../student"]).state), "student@lab01:~$");
});

test("identity and system commands", () => {
  assert.equal(out("whoami"), "student\n");
  assert.equal(out("hostname"), "lab01\n");
  assert.equal(out("pwd"), "/home/student\n");
  assert.equal(out("uname -r"), "6.8.0-45-generic\n");
  assert.equal(out("uname"), "Linux\n");
  assert.equal(out("uname -m"), "x86_64\n");
  assert.match(out("uname -a"), /^Linux lab01 6\.8\.0-45-generic #45-Ubuntu .* x86_64 x86_64 x86_64 GNU\/Linux\n$/);
  assert.equal(out("uptime -p"), "up 3 days, 4 hours, 12 minutes\n");
  assert.match(out("uptime"), /^ 08:30:00 up 3 days,  4:12,  1 user,  load average: /);
  assert.match(out("id"), /^uid=1000\(student\) gid=1000\(student\) groups=1000\(student\),/);
  assert.equal(out("date -u"), "Wed Dec 16 08:30:00 UTC 2026\n");
  assert.match(out("cat /etc/os-release"), /^PRETTY_NAME="Ubuntu 24\.04\.1 LTS"\n/);
  assert.match(out("hostnamectl"), /Operating System: Ubuntu 24\.04\.1 LTS/);
});

test("errors and exit codes match bash", () => {
  const unknown = run(["frobnicate"]);
  assert.equal(unknown.out, "frobnicate: command not found\n");
  assert.equal(unknown.code, 127);
  assert.equal(run(["cat /nope"]).out, "cat: /nope: No such file or directory\n");
  assert.equal(run(["cd /nope"]).out, "bash: cd: /nope: No such file or directory\n");
  assert.equal(out("uname -z"), "uname: invalid option -- 'z'\nTry 'uname --help' for more information.\n");
  assert.equal(run(["false", "echo $?"]).out, "1\n");
  assert.equal(run(["Whoami"]).code, 127, "commands are case sensitive");
  assert.equal(out("echo 'unterminated"), "bash: unexpected EOF while looking for matching `''\n");
});

test("quoting, variables and substitution", () => {
  assert.equal(out('echo "Kernel: $(uname -r)"'), "Kernel: 6.8.0-45-generic\n");
  assert.equal(out("echo $HOME $USER"), "/home/student student\n");
  assert.equal(out("echo '$HOME'"), "$HOME\n");
  assert.equal(out("echo ~/bin"), "/home/student/bin\n");
  assert.equal(run(["site=example.com", "echo $site"]).out, "example.com\n");
  assert.equal(run(['echo "a   b"']).out, "a   b\n");
  assert.equal(run(["echo a   b"]).out, "a b\n");
});

test("shell variables stay in the shell, exported ones reach child shells", () => {
  const result = run(["site=example.com", "export REGION=lab", `bash -c 'echo "site=$site region=$REGION"'`]);
  assert.equal(result.out, "site= region=lab\n");
  assert.equal(run(["export NAME=x", "printenv NAME"]).out, "x\n");
  assert.equal(run(["NAME=x", "printenv NAME"]).code, 1);
});

test("PATH controls which commands are found", () => {
  assert.equal(out("which ls"), "/usr/bin/ls\n");
  assert.equal(out("type cd"), "cd is a shell builtin\n");
  assert.equal(out("type ls"), "ls is aliased to `ls --color=auto'\n");
  assert.equal(out("command -v ls"), "alias ls='ls --color=auto'\n");
  const broken = run(["export PATH=$HOME/bin", "whoami"]);
  assert.equal(broken.out, "whoami: command not found\n");
  assert.equal(run(["export PATH=$HOME/bin", "cd /tmp", "pwd"]).out, "/tmp\n", "builtins do not need PATH");
  assert.equal(run(['export PATH="$PATH:$HOME/bin"', "whoami"]).out, "student\n");
  assert.equal(run(["echo $PATH | tr ':' '\\n'"]).out.split("\n")[0], "/usr/local/sbin");
});

test("operators and pipes", () => {
  assert.equal(out("cd /var/log && pwd"), "/var/log\n");
  assert.equal(out("cd /nope && pwd").includes("/var"), false);
  assert.equal(out("false || echo recovered"), "recovered\n");
  assert.equal(out("whoami; hostname"), "student\nlab01\n");
  assert.equal(out("cat /etc/os-release | grep ^ID="), "ID=ubuntu\n");
  assert.equal(out("cat /etc/os-release | wc -l"), "13\n");
});

test("redirection replaces with > and appends with >>", () => {
  let state = run(['echo "Hostname: $(hostname)" > sysinfo.txt']).state;
  state = run(['echo "Kernel: $(uname -r)" >> sysinfo.txt'], state).state;
  assert.equal(out("cat sysinfo.txt", state), "Hostname: lab01\nKernel: 6.8.0-45-generic\n");
  state = run(['echo "oops" > sysinfo.txt'], state).state;
  assert.equal(out("cat sysinfo.txt", state), "oops\n");
  assert.equal(out("echo x > /nope/file"), "bash: /nope/file: No such file or directory\n");
  assert.equal(out("echo x > /etc/hostname"), "bash: /etc/hostname: Permission denied\n");
});

test("ls lists, hides dotfiles and long format shows owner and links", () => {
  assert.equal(out("ls"), "", "home has no visible files");
  assert.match(out("ls -a"), /\.bashrc/);
  assert.match(out("ls -l /"), /lrwxrwxrwx 1 root\s+root\s+\d+ Dec 16 08:30 bin -> usr\/bin/);
  assert.equal(out("ls /nope"), "ls: cannot access '/nope': No such file or directory\n");
});

test("history, !! and aliases", () => {
  const state = run(["whoami", "hostname"]).state;
  assert.match(out("history", state), /1  whoami\n\s+2  hostname\n\s+3  history\n/);
  assert.equal(out("!!", state), "hostname\nlab01\n");
  assert.match(out("alias", state), /alias ll='ls -alF'/);
  assert.equal(run(["alias gs='uname -r'", "gs"]).out, "6.8.0-45-generic\n");
  assert.equal(out("echo $HISTSIZE"), "1000\n");
  assert.equal(run(["printenv HISTSIZE"]).code, 1, "HISTSIZE is a shell variable, not exported");
});

test("mkdir and touch", () => {
  assert.equal(run(["mkdir bin", "ls"]).out, "bin\n");
  assert.equal(out("mkdir /tmp"), "mkdir: cannot create directory '/tmp': File exists\n");
  assert.equal(run(['mkdir "project notes"', "cd project\\ notes", "pwd"]).out, "/home/student/project notes\n");
});

const project = findLinuxProject("linux-administration", "the-shell-and-command-line", "gather-a-system-fact-sheet");

test("project is registered", () => {
  assert.ok(project);
  assert.ok(linuxProjects.length >= 10);
  assert.equal(findLinuxProject("linux-administration", "x", "y"), null);
  assert.equal(findLinuxProject("network-engineering", "the-shell-and-command-line", "gather-a-system-fact-sheet"), null);
});

const status = (state: MachineState) => project!.tasks.map((task) => task.check(state));

test("a fresh machine completes nothing", () => {
  assert.deepEqual(status(createMachine()), [false, false, false, false]);
});

test("a learner completing the project passes every task", () => {
  const state = run([
    "whoami",
    "hostname",
    "pwd",
    "date",
    "uname -r",
    'echo "Hostname (hostname): $(hostname)" > sysinfo.txt',
    'echo "User (whoami): $(whoami)" >> sysinfo.txt',
    'echo "Kernel (uname -r): $(uname -r)" >> sysinfo.txt',
    'echo "Uptime (uptime -p): $(uptime -p)" >> sysinfo.txt',
    `echo "OS (cat /etc/os-release): $(grep PRETTY_NAME /etc/os-release)" >> sysinfo.txt`,
    "cat sysinfo.txt",
  ]);
  assert.deepEqual(status(state.state), [true, true, true, true]);
  assert.match(state.out, /Kernel \(uname -r\): 6\.8\.0-45-generic/);
  assert.match(state.out, /OS \(cat \/etc\/os-release\): PRETTY_NAME="Ubuntu 24\.04\.1 LTS"/);
});

test("common mistakes do not pass: > overwriting earlier results", () => {
  const state = run([
    "whoami", "hostname", "pwd", "date",
    'echo "Hostname (hostname): $(hostname)" > sysinfo.txt',
    'echo "User (whoami): $(whoami)" > sysinfo.txt',
    'echo "Kernel (uname -r): $(uname -r)" > sysinfo.txt',
    'echo "Uptime (uptime -p): $(uptime -p)" > sysinfo.txt',
  ]).state;
  const [identify, kernel, uptime, file] = status(state);
  assert.equal(identify, true);
  assert.equal(kernel, false, "the kernel line was replaced, and the OS release was never recorded");
  assert.equal(uptime, true);
  assert.equal(file, false);
});

test("common mistakes: a file without the commands recorded, or the kernel given as the OS", () => {
  const state = run([
    "whoami", "hostname", "pwd", "date",
    "uname -a > sysinfo.txt",
    "hostname >> sysinfo.txt",
    "uptime -p >> sysinfo.txt",
  ]).state;
  const [, kernel, uptime, file] = status(state);
  assert.equal(kernel, false, "uname gives the kernel, not the OS release");
  assert.equal(uptime, true);
  assert.equal(file, false);
  const typed = run(["whoami", "hostname", "pwd", "date", "uname -r > /tmp/sysinfo.txt"]).state;
  assert.equal(status(typed)[1], false, "the file must be in the home directory");
});

test("failed commands do not count as having run", () => {
  const state = run(["whoami", "hostnam", "pwd"]).state;
  assert.equal(status(state)[0], false);
});

test("state survives a save and reload, with the progress intact", () => {
  const state = run(['echo "x (uname -r) $(uname -r)" > sysinfo.txt', "export REGION=lab", "cd /var/log"]).state;
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(reloaded, state);
  assert.equal(out("cat ~/sysinfo.txt", reloaded), "x (uname -r) 6.8.0-45-generic\n");
  assert.equal(prompt(reloaded), "student@lab01:/var/log$");
  assert.equal(out("printenv REGION", reloaded), "lab\n");
  assert.equal(parseLinux("not json"), null);
  assert.equal(parseLinux(JSON.stringify({ version: 99 })), null);
  assert.equal(parseLinux(null), null);
});

test("running commands never changes the previous state object", () => {
  const before = createMachine();
  const snapshot = JSON.stringify(before);
  runCommand(before, "touch a; export X=1; cd /tmp");
  assert.equal(JSON.stringify(before), snapshot);
});

// ---- Module 4: Navigating the Filesystem ----------------------------------------------------

const mapProject = findLinuxProject("linux-administration", "navigating-the-filesystem", "map-the-server-directory-layout");
const mapStatus = (state: MachineState) => (mapProject ? mapProject.tasks.map((task) => task.check(state)) : []);

test("the map project is registered and starts with nothing done", () => {
  assert.ok(mapProject);
  assert.deepEqual(mapStatus(createMachine()), [false, false, false, false]);
});

test("the filesystem follows the FHS and the merged /usr layout", () => {
  assert.match(out("ls -ld /bin /sbin /lib"), /lrwxrwxrwx 1 root\s+root\s+\d+ Dec 16 08:30 \/bin -> usr\/bin\n.*\/lib -> usr\/lib\n.*\/sbin -> usr\/sbin\n/);
  assert.match(out("ls /"), /etc/);
  assert.match(out("ls -l /"), /drwx------ 2 root\s+root\s+4096 Dec 16 08:30 root/);
  assert.match(out("ls -ld /tmp /var/tmp"), /drwxrwxrwx 2 root\s+root\s+4096 .* \/tmp\ndrwxrwxrwt 2 root/);
  assert.equal(out("ls /var/www"), "html\n");
  assert.equal(out("ls /etc/ssh"), "ssh_config  sshd_config\n");
  assert.equal(out("ls -ld /home"), "drwxr-xr-x 3 root    root     4096 Dec 16 08:30 /home\n");
});

test("ls -l on a symlink to a directory shows the link, ls shows the contents", () => {
  const state = run(["ln -s /var/log ~/logs"]).state;
  assert.match(out("ls -l ~/logs", state), /^lrwxrwxrwx 1 student student\s+8 Dec 16 08:30 \/home\/student\/logs -> \/var\/log\n$/);
  assert.match(out("ls ~/logs", state), /auth\.log/);
  assert.match(out("ls -l ~/logs/", state), /syslog/);
  assert.equal(out("ls -ld ~/logs", state).startsWith("lrwxrwxrwx"), true);
});

test("ls -h, -i and -R", () => {
  assert.match(out("ls -lhd /etc"), /4\.0K/);
  assert.match(out("ls -i /etc/hostname"), /^\d+ \/etc\/hostname\n$/);
  assert.match(out("ls -R /opt"), /^\/opt:\nvendor-app\n\n\/opt\/vendor-app:\nREADME\.txt  bin\n\n\/opt\/vendor-app\/bin:\nvendor-app\n$/);
  assert.equal(out("ls /root"), "ls: cannot open directory '/root': Permission denied\n");
  assert.equal(run(["ls /root"]).code, 2);
});

test("absolute and relative paths, . and .., cd - and realpath", () => {
  assert.equal(run(["cd /usr/share/doc", "cd ../..", "pwd"]).out, "/usr\n");
  assert.equal(run(["cd /var", "cat log/dpkg.log | head -n 1"]).out, "2026-12-13 04:19:10 startup archives unpack\n");
  assert.equal(run(["cd /tmp", "cd -", "pwd"]).out, "/home/student\n");
  assert.equal(run(["cd /var/log", "realpath ../log/./syslog"]).out, "/var/log/syslog\n");
  assert.equal(out("realpath /bin"), "/usr/bin\n");
  assert.equal(out("realpath /nope"), "realpath: /nope: No such file or directory\n");
  assert.equal(out("cd /etc/hostname"), "bash: cd: /etc/hostname: Not a directory\n");
  assert.equal(out("cat etc/hostname"), "cat: etc/hostname: No such file or directory\n");
});

test("find walks the live tree with name, type, size and depth tests", () => {
  assert.equal(out('sudo find /etc -name "sshd_config"'), "/etc/ssh/sshd_config\n");
  assert.equal(out("sudo find /etc -iname SSHD_CONFIG"), "/etc/ssh/sshd_config\n");
  assert.equal(out('find /var -type d -name "www"'), "/var/www\n");
  assert.equal(out("find /var /srv -type d -name html"), "/var/www/html\n");
  assert.equal(out('find /etc/ssh -name "*.conf"'), "");
  assert.equal(out('find /etc/apache2 -name "*.conf" -type f'), "/etc/apache2/apache2.conf\n/etc/apache2/sites-available/000-default.conf\n");
  assert.equal(out("find /etc -maxdepth 1 -type d"), "/etc\n/etc/apache2\n/etc/default\n/etc/skel\n/etc/ssh\n/etc/sudoers.d\n/etc/systemd\n");
  assert.equal(out("sudo find /etc -size +1M"), "");
  assert.equal(out("find . -maxdepth 1 -name .profile"), "./.profile\n");
  assert.equal(out("find /nope"), "find: ‘/nope’: No such file or directory\n");
  assert.equal(out("sudo find /etc -frob"), "find: unknown predicate `-frob'\n");
  assert.equal(out("sudo find /etc -name"), "find: missing argument to `-name'\n");
});

test("find reports Permission denied for unreadable directories and exits 1", () => {
  const result = run(['find / -type d -name "www"']);
  assert.match(result.out, /find: ‘\/root’: Permission denied/);
  assert.match(result.out, /^\/var\/www\n/m);
  assert.equal(result.code, 1);
  assert.equal(run(['find / -type d -name "www" 2>/dev/null']).out, "/var/www\n");
  assert.equal(run(['find / -type d -name "html" 2>/dev/null | head']).out, "/var/www/html\n");
});

test("2> and > /dev/null discard output, 2>&1 merges it", () => {
  assert.equal(out("cat /nope 2>/dev/null"), "");
  assert.equal(out("echo hi > /dev/null"), "");
  assert.equal(run(["cat /nope 2> err.txt", "cat err.txt"]).out, "cat: /nope: No such file or directory\n");
  assert.equal(out("cat /nope 2>&1 | wc -l"), "1\n");
  assert.equal(out("cat /etc/hostname 2>/dev/null"), "lab01\n");
});

test("ln makes symbolic links, target first and link name second", () => {
  const state = run(["ln -s /var/log ~/logs"]).state;
  assert.equal(out("readlink ~/logs", state), "/var/log\n");
  assert.equal(out("realpath ~/logs", state), "/var/log\n");
  assert.match(out("ls ~/logs | head -n 3", state), /auth\.log/);
  assert.equal(out("ln -s /var/log ~/logs", state), "ln: failed to create symbolic link '/home/student/logs/log': Permission denied\n", "an existing link to a directory is entered, not replaced");
  assert.equal(out("ln -s /etc/hostname ~/logs/x", state), "ln: failed to create symbolic link '/home/student/logs/x': Permission denied\n");
  assert.equal(run(["ln -s /etc/hostname h", "ln -s /etc/hostname h"]).out, "ln: failed to create symbolic link 'h': File exists\n");
});

test("reversing the arguments of ln -s fails the way the real tool does", () => {
  const reversed = run(["ln -s ~/logs /var/log"]);
  assert.equal(reversed.out, "ln: failed to create symbolic link '/var/log/logs': Permission denied\n");
  assert.equal(reversed.code, 1);
  assert.equal(mapStatus(reversed.state)[3], false);
  assert.equal(out("ln"), "ln: missing file operand\nTry 'ln --help' for more information.\n");
  assert.equal(out("ln /tmp x"), "ln: /tmp: hard link not allowed for directory\n");
  assert.equal(out("ln /nope x"), "ln: failed to access '/nope': No such file or directory\n");
});

test("hard links share an inode and survive deleting the original, symlinks dangle", () => {
  const made = run(["echo hello > original.txt", "ln original.txt hard.txt", "ln -s original.txt soft.txt"]).state;
  const listing = out("ls -li original.txt hard.txt soft.txt", made).split("\n").filter(Boolean);
  const inode = (line: string) => line.split(" ")[0];
  const rows = Object.fromEntries(listing.map((line) => [(/(\w+\.txt)( ->|$)/.exec(line) as RegExpExecArray)[1], line]));
  assert.deepEqual(listing.map((line) => /(\w+\.txt)( ->|$)/.exec(line)?.[1]), ["hard.txt", "original.txt", "soft.txt"], "ls sorts its operands");
  assert.equal(inode(rows["original.txt"]), inode(rows["hard.txt"]));
  assert.notEqual(inode(rows["soft.txt"]), inode(rows["original.txt"]));
  assert.match(rows["original.txt"], /-rw-r--r-- 2 student/);
  assert.match(rows["soft.txt"], /lrwxrwxrwx 1 student student\s+12 .* soft\.txt -> original\.txt/);
  const appended = run(["echo more >> hard.txt", "cat original.txt"], made).out;
  assert.equal(appended, "hello\nmore\n");
  const removed = run(["rm original.txt"], made).state;
  assert.equal(out("cat hard.txt", removed), "hello\n");
  assert.equal(out("cat soft.txt", removed), "cat: soft.txt: No such file or directory\n");
  assert.equal(out("find . -xtype l", removed), "./soft.txt\n");
  assert.match(out("ls -l hard.txt", removed), /-rw-r--r-- 1 student/);
  assert.equal(out("readlink -f soft.txt", removed), "/home/student/original.txt\n");
});

test("rm removes names, not targets, and refuses directories", () => {
  const state = run(["ln -s /var/log ~/logs"]).state;
  const removed = run(["rm ~/logs"], state).state;
  assert.equal(removed.nodes["/home/student/logs"], undefined);
  assert.ok(removed.nodes["/var/log/syslog"], "the target is untouched");
  assert.equal(out("rm /home/student", state), "rm: cannot remove '/home/student': Is a directory\n");
  assert.equal(out("rm ~/logs/", state), "rm: cannot remove '/home/student/logs/': Is a directory\n");
  assert.equal(out("rm /nope"), "rm: cannot remove '/nope': No such file or directory\n");
  assert.equal(out("rm -f /nope"), "");
  assert.equal(out("rm /etc/hostname"), "rm: cannot remove '/etc/hostname': Permission denied\n");
});

test("tree draws directories and limits depth", () => {
  assert.equal(out("tree -L 1 /etc/ssh"), "/etc/ssh\n├── ssh_config\n└── sshd_config\n\n0 directories, 2 files\n");
  assert.equal(out("tree -d -L 1 /opt"), "/opt\n└── vendor-app\n\n1 directory\n");
  assert.match(out("tree /opt"), /└── vendor-app\n    ├── README\.txt\n    └── bin\n        └── vendor-app\n\n2 directories, 2 files\n/);
});

test("which and whereis find commands, not files", () => {
  assert.equal(out("which find"), "/usr/bin/find\n");
  assert.equal(out("whereis ls"), "ls: /usr/bin/ls\n");
  assert.equal(out("ls /usr/bin | head -n 2"), "apropos\napt\n");
});

test("completing the map project, step by step", () => {
  let state = createMachine();
  const step = (line: string) => {
    state = runCommand(state, line).state;
    return mapStatus(state);
  };
  step("ls -l /");
  step("ls /etc");
  assert.deepEqual(mapStatus(state), [false, false, false, false]);
  assert.deepEqual(step("cd .."), [false, false, false, false], "a relative move alone is not enough");
  assert.deepEqual(step("cd /usr/share/doc"), [false, true, false, false]);
  step('find /etc -name "sshd_config"');
  assert.deepEqual(step('find / -type d -name "www" 2>/dev/null'), [false, true, false, false], "found www, not the html web root, and no map yet");
  step("find /var /srv -type d -name html");
  step('echo "/etc holds system-wide configuration files, for example /etc/hostname" > ~/directory-map.txt');
  step('echo "/var holds variable data that changes while running such as /var/log/syslog" >> ~/directory-map.txt');
  step('echo "/home holds one home directory per user, for example /home/student/.profile" >> ~/directory-map.txt');
  step('echo "/usr holds installed programs and shared files, for example /usr/bin/ls" >> ~/directory-map.txt');
  step('echo "/tmp holds temporary files that any user can create, such as /tmp/scratch" >> ~/directory-map.txt');
  assert.deepEqual(mapStatus(state), [false, true, false, false], "/tmp has no example file that exists, /opt is missing");
  step('echo "/opt holds optional self-contained vendor software, for example /opt/vendor-app/README.txt" >> ~/directory-map.txt');
  step("touch /tmp/scratch");
  assert.deepEqual(mapStatus(state), [true, true, false, false]);
  assert.deepEqual(step('echo "The web root is /var/www/html on this server" >> ~/directory-map.txt'), [true, true, true, false]);
  assert.deepEqual(step("ln -s /var/log ~/logs"), [true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(mapStatus(reloaded), [true, true, true, true], "progress survives a reload");
});

test("map project mistakes do not count", () => {
  const bare = run(['echo "/etc /var /home /usr /tmp /opt" > directory-map.txt']).state;
  assert.equal(mapStatus(bare)[0], false, "a bare list of paths is not a description");
  const invented = run(['echo "/etc holds configuration files, for example /etc/made-up-file" > directory-map.txt']).state;
  assert.equal(mapStatus(invented)[0], false);
  const link = run(["ln -s /var/log /tmp/logs"]).state;
  assert.equal(mapStatus(link)[3], false, "the link must be in the home directory");
  const wrongTarget = run(["ln -s /etc ~/etclink"]).state;
  assert.equal(mapStatus(wrongTarget)[3], false);
  const typo = run(["find /var -type d -name htm"]).state;
  assert.equal(mapStatus(typo)[2], false);
  const relativeOnly = run(["cd ..", "cd student", "cd ~"]).state;
  assert.equal(mapStatus(relativeOnly)[1], true, "cd ~ expands to an absolute path");
  const noAbsolute = run(["cd ..", "cd student"]).state;
  assert.equal(mapStatus(noAbsolute)[1], false, "only relative paths used");
});

// ---- Module 5: files and directories --------------------------------------------------------

test("brace expansion makes text, globs match file names", () => {
  assert.equal(out("echo {a,b,c}"), "a b c\n");
  assert.equal(out("echo {1..5}"), "1 2 3 4 5\n");
  assert.equal(out("echo data-{01..03}.csv"), "data-01.csv data-02.csv data-03.csv\n");
  assert.equal(out("echo {a,b}{1,2}"), "a1 a2 b1 b2\n");
  assert.equal(out("echo {a, b}"), "{a, b}\n", "a space stops brace expansion");
  assert.equal(out('echo "{a,b}" \'{c,d}\''), "{a,b} {c,d}\n", "quotes switch it off");
  assert.equal(out("echo {5..1}"), "5 4 3 2 1\n");
  assert.equal(out("echo ${HOME}{,/x}"), "/home/student /home/student/x\n");
  const state = run(["mkdir -p w", "cd w", "touch report-{jan,feb}.txt a1.csv a2.csv a10.csv photo.jpg photo.png .hidden"]).state;
  assert.equal(out("echo *.txt", state), "report-feb.txt report-jan.txt\n");
  assert.equal(out("echo a?.csv", state), "a1.csv a2.csv\n");
  assert.equal(out("echo a[0-9].csv", state), "a1.csv a2.csv\n");
  assert.equal(out("echo a[!1].csv", state), "a2.csv\n");
  assert.equal(out("echo *.{jpg,png}", state), "photo.jpg photo.png\n");
  assert.equal(out("echo *", state), "a1.csv a10.csv a2.csv photo.jpg photo.png report-feb.txt report-jan.txt\n", "hidden files are skipped");
  assert.equal(out("echo .[!.]*", state), ".hidden\n");
  assert.equal(out("echo *.xyz", state), "*.xyz\n", "no match: the pattern is passed through");
  assert.equal(out('echo "*.txt" \'*.txt\' \\*.txt', state), "*.txt *.txt *.txt\n");
  assert.equal(out("echo /etc/ssh/ssh*_config", state), "/etc/ssh/ssh_config /etc/ssh/sshd_config\n");
  assert.equal(out("echo ../w/*.png", state), "../w/photo.png\n");
  assert.equal(out("ls *.xyz", state), "ls: cannot access '*.xyz': No such file or directory\n");
});

test("touch, mkdir -p and -v", () => {
  assert.equal(out("mkdir -pv project/reports/2026"), "mkdir: created directory 'project'\nmkdir: created directory 'project/reports'\nmkdir: created directory 'project/reports/2026'\n");
  assert.equal(out("mkdir logs/archive/old"), "mkdir: cannot create directory 'logs/archive/old': No such file or directory\n");
  assert.equal(run(["mkdir -p logs/archive/old", "ls logs/archive"]).out, "old\n");
  assert.equal(out("mkdir my reports ; ls"), "my  reports\n");
  assert.equal(out("mkdir /var/log/x"), "mkdir: cannot create directory '/var/log/x': Permission denied\n");
});

test("cp copies files, needs -r for directories and keeps the original", () => {
  const base = run(["mkdir -p p/data", "echo hi > p/a.txt", "echo yo > p/data/b.txt"]).state;
  assert.equal(run(["cp p/a.txt p/a.bak", "cat p/a.bak", "cat p/a.txt"], base).out, "hi\n");
  assert.equal(out("cp p q", base), "cp: -r not specified; omitting directory 'p'\n");
  assert.equal(run(["cp p q"], base).code, 1);
  const copied = run(["cp -a p q"], base);
  assert.equal(copied.code, 0);
  assert.equal(out("cat q/data/b.txt", copied.state), "yo\n");
  assert.equal(out("diff -r p q", copied.state), "");
  assert.equal(out("cp -r p/ q2 && ls q2", base), "a.txt  data\n");
  assert.equal(out("cp p/a.txt p/data", base), "");
  assert.equal(out("ls p/data", base), "b.txt\n");
  assert.equal(out("cp -v p/a.txt p/z.txt", base), "'p/a.txt' -> 'p/z.txt'\n");
  assert.equal(out("cp -rv p r", base), "'p' -> 'r'\n'p/a.txt' -> 'r/a.txt'\n'p/data' -> 'r/data'\n'p/data/b.txt' -> 'r/data/b.txt'\n");
  assert.equal(out("cp nope x", base), "cp: cannot stat 'nope': No such file or directory\n");
  assert.equal(out("cp p/a.txt backup/", base), "cp: cannot create regular file 'backup/': Not a directory\n");
  assert.equal(out("cp p/a.txt p/a.txt", base), "cp: 'p/a.txt' and 'p/a.txt' are the same file\n");
  assert.equal(out("cp -r p p/data/p", base), "cp: cannot copy a directory, 'p', into itself, 'p/data/p'\n");
  assert.equal(out("cp", base), "cp: missing file operand\nTry 'cp --help' for more information.\n");
  assert.equal(out("cp a", base), "cp: missing destination file operand after 'a'\nTry 'cp --help' for more information.\n");
  assert.equal(out("cp p/a.txt p/data/b.txt p/nofolder", base), "cp: target 'p/nofolder' is not a directory\n");
  const overwrite = run(["echo new > p/a.txt", "cp p/data/b.txt p/a.txt", "cat p/a.txt"], base);
  assert.equal(overwrite.out, "yo\n", "plain cp overwrites silently");
  assert.equal(run(["cp -n p/data/b.txt p/a.txt", "cat p/a.txt"], base).out, "hi\n", "-n never overwrites");
  assert.equal(run(["cp -i p/data/b.txt p/a.txt", "cat p/a.txt"], base).out, "hi\n", "-i answered no leaves the file alone");
  assert.equal(out("cp /etc/hostname /etc/newfile", base), "cp: cannot create regular file '/etc/newfile': Permission denied\n");
  assert.equal(out("cp /etc/hostname ~", base), "");
});

test("mv moves into a directory, renames, and warns about the common slips", () => {
  const base = run(["mkdir -p p/data reports", "echo hi > p/a.txt", "echo yo > p/data/b.txt", "touch todo.txt"]).state;
  const moved = run(["mv todo.txt p/data/"], base);
  assert.equal(out("ls p/data", moved.state), "b.txt  todo.txt\n".replace("  ", "  "));
  assert.equal(out("ls todo.txt", moved.state), "ls: cannot access 'todo.txt': No such file or directory\n");
  assert.equal(out("mv p/a.txt p/renamed.txt && ls p", base), "data  renamed.txt\n");
  assert.equal(out("mv p newname && ls newname/data", base), "b.txt\n", "directories move without -r");
  assert.equal(run(["mv todo.txt nofolder", "cat nofolder"], base).out, "", "a missing destination silently renames");
  assert.equal(out("mv todo.txt nofolder/", base), "mv: cannot move 'todo.txt' to 'nofolder/': Not a directory\n");
  assert.equal(out("mv nope reports/", base), "mv: cannot stat 'nope': No such file or directory\n");
  assert.equal(out("mv p p/data", base), "mv: cannot move 'p' to a subdirectory of itself, 'p/data/p'\n");
  assert.equal(out("mv todo.txt todo.txt", base), "mv: 'todo.txt' and 'todo.txt' are the same file\n");
  assert.equal(out("mv -v todo.txt reports/", base), "renamed 'todo.txt' -> 'reports/todo.txt'\n");
  assert.equal(out("mv todo.txt p/a.txt p/data/b.txt", base), "mv: target 'p/data/b.txt' is not a directory\n");
  assert.equal(run(["echo A > a1", "echo B > b1", "mv -n a1 b1", "cat b1"], base).out, "B\n");
  assert.equal(run(["echo A > a1", "echo B > b1", "mv a1 b1", "cat b1"], base).out, "A\n", "mv overwrites silently");
  assert.equal(out("mv /etc/hostname /tmp/", base), "mv: cannot move '/etc/hostname' to '/tmp/hostname': Permission denied\n");
  assert.equal(run(["mkdir -p one/sub two", "cd one/sub", "mv ../../one ../../two/", "pwd"], base).out, "/home/student/two/one/sub\n", "the shell goes with a moved directory");
  assert.equal(run(["ln -s /var/log lk", "mv lk lk2", "readlink lk2"], base).out, "/var/log\n");
});

test("rm -v and rmdir", () => {
  const base = run(["mkdir -p d/e", "touch a.tmp b.tmp d/e/f", "mkdir empty"]).state;
  assert.equal(out("rm -v *.tmp", base), "removed 'a.tmp'\nremoved 'b.tmp'\n");
  assert.equal(out("rm -rv d", base), "removed 'd/e/f'\nremoved directory 'd/e'\nremoved directory 'd'\n");
  assert.equal(out("rm d", base), "rm: cannot remove 'd': Is a directory\n");
  assert.equal(out("rm -i a.tmp", base), "rm: remove regular empty file 'a.tmp'? \n");
  assert.equal(run(["rm -i a.tmp", "ls a.tmp"], base).out, "a.tmp\n", "the question is answered no");
  assert.equal(out("rmdir d", base), "rmdir: failed to remove 'd': Directory not empty\n");
  assert.equal(run(["rmdir empty", "ls"], base).out, "a.tmp  b.tmp  d\n");
  assert.equal(out("rmdir -v empty", base), "rmdir: removing directory, 'empty'\n");
  assert.equal(out("rmdir nope", base), "rmdir: failed to remove 'nope': No such file or directory\n");
  assert.equal(out("rmdir a.tmp", base), "rmdir: failed to remove 'a.tmp': Not a directory\n");
  assert.equal(run(["rm d/e/f", "rmdir -p d/e", "ls"], base).out, "a.tmp  b.tmp  empty\n");
  assert.equal(out("rm -I a.tmp b.tmp d/e/f empty", base), "rm: remove 4 arguments? \n");
});

test("diff compares files and trees", () => {
  const base = run(["mkdir x y", "echo a > x/f", "echo b >> x/f", "echo c >> x/f", "echo a > y/f", "echo B >> y/f", "echo c >> y/f", "echo d >> y/f", "touch x/only"]).state;
  assert.equal(out("diff x/f y/f", base), "2c2\n< b\n---\n> B\n3a4\n> d\n");
  assert.equal(run(["diff x/f y/f"], base).code, 1);
  assert.equal(out("diff -q x y", base), "Files x/f and y/f differ\nOnly in x: only\n");
  assert.equal(out("diff -rq x y", base).includes("Only in x: only"), true);
  assert.equal(run(["diff x/f x/f"], base).code, 0);
  assert.equal(out("diff x/f nope", base), "diff: nope: No such file or directory\n");
  assert.equal(run(["diff x/f nope"], base).code, 2);
});

function organiseStatus(state: MachineState) {
  const project = findLinuxProject("linux-administration", "working-with-files-and-directories", "organise-a-shared-project-folder");
  assert.ok(project);
  return project.tasks.map((task) => task.check(state));
}

function fresh() {
  const project = findLinuxProject("linux-administration", "working-with-files-and-directories", "organise-a-shared-project-folder");
  assert.ok(project);
  return startingMachine(project);
}

test("the shared project folder starts full of loose files", () => {
  const state = fresh();
  assert.equal(out("ls team-project | wc -l", state), "75\n");
  assert.equal(out("ls team-project/*.csv | wc -l", state), "40\n");
  assert.deepEqual(organiseStatus(state), [false, false, false, false]);
  assert.equal(findLinuxProject("linux-administration", "working-with-files-and-directories", "organise-a-shared-project-folder")?.ticket.id, "REQ-3005");
  assert.equal(out("ls team-project", createMachine()), "ls: cannot access 'team-project': No such file or directory\n", "other projects do not get these files");
});

test("completing the organise project, step by step", () => {
  let state = fresh();
  const step = (line: string) => {
    const result = runCommand(state, line);
    state = result.state;
    assert.equal(result.code, 0, `${line}: ${result.output}`);
    return organiseStatus(state);
  };
  step("cd team-project");
  assert.deepEqual(step("mkdir -p reports data archive"), [true, false, false, false]);
  assert.deepEqual(step("cp -a ../team-project ../team-project-backup"), [true, true, false, false]);
  step("ls *.txt *.csv | wc -l");
  step("mv -v report-*.txt minutes-*.txt reports/");
  assert.deepEqual(step("mv data-*.csv data/"), [true, true, false, false]);
  assert.deepEqual(step("mv *.bak archive/"), [true, true, true, false]);
  assert.equal(out("ls | wc -l", state), "3\n");
  assert.deepEqual(step("ls reports | wc -l"), [true, true, true, true]);
  assert.equal(out("ls reports | wc -l", state), "20\n");
  assert.equal(out("ls data | wc -l", state), "40\n");
  assert.equal(out("ls archive | wc -l", state), "15\n");
  assert.equal(out("ls ../team-project-backup | wc -l", state), "78\n");
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(organiseStatus(reloaded), [true, true, true, true], "progress survives a reload");
});

test("organise project mistakes do not count", () => {
  // Moving before backing up.
  let state = run(["cd team-project", "mkdir reports data archive", "mv *.txt reports/", "cp -a ../team-project ../backup"], fresh()).state;
  assert.equal(organiseStatus(state)[1], false, "a backup made after moving is not a backup");
  // Typing every name instead of a wildcard.
  state = run(["cd team-project", "mkdir -p reports data archive", "cp -a ../team-project ../backup", "mv report-2026-01.txt reports/"], fresh()).state;
  assert.equal(organiseStatus(state)[2], false);
  // Copying instead of moving leaves the loose files behind.
  state = run(["cd team-project", "mkdir -p reports data archive", "cp -a ../team-project ../backup", "cp *.txt reports/", "cp *.csv data/", "cp *.bak archive/"], fresh()).state;
  assert.equal(organiseStatus(state)[2], false);
  // Deleting a file breaks the move and the backup keeps its copy.
  state = run(["cd team-project", "mkdir -p reports data archive", "cp -a ../team-project ../backup", "rm data-001.csv", "mv *.txt reports/", "mv *.csv data/", "mv *.bak archive/"], fresh()).state;
  assert.equal(organiseStatus(state)[2], false, "a deleted file is not allowed");
  // A backup that is only part of the folder.
  state = run(["cd team-project", "mkdir -p reports data archive", "mkdir ../partial", "cp *.txt ../partial/"], fresh()).state;
  assert.equal(organiseStatus(state)[1], false);
  // A copy inside the project does not count as an outside backup.
  state = run(["cd team-project", "mkdir -p reports data archive", "mkdir keep", "cp *.txt *.csv *.bak keep/"], fresh()).state;
  assert.equal(organiseStatus(state)[1], false);
  // Counting before anything has moved proves nothing.
  state = run(["cd team-project", "ls | wc -l"], fresh()).state;
  assert.equal(organiseStatus(state)[3], false);
  // Wildcards that only match some files leave strays.
  state = run(["cd team-project", "mkdir -p reports data archive", "cp -a ../team-project ../backup", "mv report-*.txt reports/", "mv data-0*.csv data/", "mv *.bak archive/"], fresh()).state;
  assert.equal(organiseStatus(state)[2], false, "minutes-*.txt are still loose");
});

// ---- Module 6: Learn an Unfamiliar Tool From Its Documentation -----------------------------------

const helpProject = findLinuxProject("linux-administration", "getting-help-on-the-command-line", "learn-an-unfamiliar-tool-from-its-documentation");
const helpStatus = (state: MachineState) => (helpProject ? helpProject.tasks.map((task) => task.check(state)) : []);

test("man opens pages, in section order, and fails like man-db does", () => {
  assert.match(out("man tar"), /^NAME\n {7}tar - an archiving utility\n/);
  assert.match(out("man passwd"), /passwd - change user password/);
  assert.match(out("man 5 passwd"), /passwd - the password file/);
  const missing = run(["man cd"]);
  assert.equal(missing.out, "No manual entry for cd\nSee 'man 7 undocumented' for help when manual pages are not available.\n");
  assert.equal(missing.code, 16, "a shell built-in has no man page");
  assert.equal(out("man 5 tar"), "No manual entry for tar in section 5\nSee 'man 7 undocumented' for help when manual pages are not available.\n");
  assert.equal(run(["man"]).code, 1);
  assert.equal(out("man tar | grep -i gzip").trim().split("\n").length, 2);
});

test("whatis and apropos print name (section) - description", () => {
  assert.equal(out("whatis ls"), "ls (1)               - list directory contents\n");
  assert.equal(out("whatis passwd"), "passwd (1)           - change user password\npasswd (5)           - the password file\n");
  assert.equal(out("man -f ls"), out("whatis ls"));
  assert.equal(out("whatis nosuchtool"), "nosuchtool: nothing appropriate.\n");
  assert.equal(run(["whatis nosuchtool"]).code, 16);
  assert.match(out("apropos space"), /^df \(1\) {15}- report file system space usage\ndu \(1\)/);
  assert.equal(out("man -k space"), out("apropos space"));
  assert.equal(out("apropos -s 8 mount"), "mount (8)            - mount a filesystem\n");
  assert.equal(out("apropos -a file usage"), "df (1)               - report file system space usage\ndu (1)               - estimate file space usage\n");
  assert.equal(out("apropos nosuchword"), "nosuchword: nothing appropriate.\n");
  assert.equal(run(["apropos nosuchword"]).code, 16);
  assert.equal(out("apropos PASSWORD | wc -l"), "2\n");
  assert.match(out("type apropos"), /apropos is \/usr\/bin\/apropos/);
});

test("help project: starts empty, and a learner completing it passes every task", () => {
  assert.ok(helpProject);
  assert.deepEqual(helpStatus(createMachine()), [false, false, false, false]);
  let state = run(["man tar", "man rsync"]).state;
  assert.deepEqual(helpStatus(state), [true, false, false, false]);
  state = run(["apropos archiv"], state).state;
  assert.deepEqual(helpStatus(state), [true, true, false, false]);
  const lines = [
    'echo "tar(1), found under OPTIONS in man 1 tar:" > ~/cheatsheet.txt',
    'echo "-c --create: create a new archive from files" >> ~/cheatsheet.txt',
    'echo "-x --extract: extract files from an archive" >> ~/cheatsheet.txt',
    'echo "-t --list: list the contents of an archive" >> ~/cheatsheet.txt',
    'echo "-f --file: use the archive file named next" >> ~/cheatsheet.txt',
  ];
  state = run(lines, state).state;
  assert.deepEqual(helpStatus(state), [true, true, false, false], "four options are not five");
  state = run(['echo "-z --gzip: filter the archive through gzip" >> ~/cheatsheet.txt'], state).state;
  assert.deepEqual(helpStatus(state), [true, true, true, false], "tar done, rsync still missing");
  state = run([
    'echo "rsync(1) copies files locally or over a remote shell:" >> ~/cheatsheet.txt',
    'echo "-a --archive: archive mode, recursive and keeps permissions" >> ~/cheatsheet.txt',
    'echo "-v --verbose: increase the amount of output" >> ~/cheatsheet.txt',
    'echo "-z --compress: compress file data while transferring" >> ~/cheatsheet.txt',
    'echo "-n --dry-run: perform a trial run, no changes made" >> ~/cheatsheet.txt',
    'echo "--delete: delete extraneous files from the destination" >> ~/cheatsheet.txt',
  ], state).state;
  assert.deepEqual(helpStatus(state), [true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(helpStatus(reloaded), [true, true, true, true], "progress survives a reload");
});

test("help project mistakes do not count", () => {
  const sheet = (rows: string[]) => run(rows.map((row, i) => `echo "${row}" ${i === 0 ? ">" : ">>"} ~/cheatsheet.txt`), run(["man tar", "man rsync"]).state).state;
  const tarOptions = ["tar(1) options", "-c create a new archive now", "-x extract files from archive", "-t list the archive contents", "-f the archive file name", "-v verbosely list files processed"];
  const rsyncOptions = ["rsync(1) options", "-a archive mode keeps permissions", "-v increase the verbosity of output", "-z compress data during transfer", "-n trial run with no changes", "-r recurse into directories"];
  assert.deepEqual(helpStatus(sheet([...tarOptions, ...rsyncOptions])), [true, false, true, true]);
  assert.equal(helpStatus(sheet([...tarOptions, ...rsyncOptions]))[3], true);
  assert.equal(helpStatus(sheet([...tarOptions.slice(0, 1), "-c -x -t -f -v", ...rsyncOptions]))[3], false, "a bare list of flags explains nothing");
  assert.equal(helpStatus(sheet([...tarOptions, ...rsyncOptions.slice(0, 4)]))[3], false, "only three rsync options");
  assert.equal(helpStatus(sheet([...tarOptions, ...rsyncOptions].map((row) => row.replace(/\(1\)/, ""))))[3], false, "no manual section is cited");
  const unread = run([...tarOptions, ...rsyncOptions].map((row, i) => `echo "${row}" ${i === 0 ? ">" : ">>"} ~/cheatsheet.txt`)).state;
  assert.equal(helpStatus(unread)[3], false, "the sheet is only credited after the man pages were opened");
  const failed = run(["man 5 tar", "man cd", "apropos nosuchword", "whatis tar"]).state;
  assert.deepEqual(helpStatus(failed), [false, false, false, false]);
  const wrongPage = run(["man -k tar", "man ls"]).state;
  assert.equal(helpStatus(wrongPage)[0], false, "man -k is a search, not opening the page");
  assert.equal(helpStatus(wrongPage)[1], true, "man -k counts as the apropos search");
});

// ---- editors and the "fix a broken configuration file" project ---------------------------------

const confProject = findLinuxProject("linux-administration", "editing-text-on-the-command-line", "fix-a-broken-configuration-file");
const confFresh = () => startingMachine(confProject);
const confStatus = (state: MachineState) => (confProject ? confProject.tasks.map((task) => task.check(state)) : []);

/** Types keys into the open editor. Plain text is sent one character at a time; names in <> are single keys. */
function keys(state: MachineState, text: string) {
  let current = state;
  const parts = text.match(/<[A-Za-z-]+>|[\s\S]/g) ?? [];
  for (const part of parts) {
    const key = part.startsWith("<") && part.length > 1 ? part.slice(1, -1) : part;
    const names: Record<string, string> = { Esc: "Escape", CR: "Enter", BS: "Backspace", Up: "ArrowUp", Down: "ArrowDown", Left: "ArrowLeft", Right: "ArrowRight" };
    current = pressKey(current, names[key] ?? key);
  }
  return current;
}
const fileText = (state: MachineState, path: string) => {
  const node = state.nodes[path];
  return node && node.type === "file" ? node.content : null;
};
const CONF = "/home/student/orderdesk/orderdesk.conf";
const ORIGINAL_CONF = `# OrderDesk application settings
name = orderdesk
listen_address = 0.0.0.0
port = 8800
metrics_port = 8800
workers = 4
log_level = info
`;


test("editors open from the command line and are found by which", () => {
  assert.equal(out("which nano vim vi"), "/usr/bin/nano\n/usr/bin/vim\n/usr/bin/vi\n");
  const state = run(["cd orderdesk", "nano orderdesk.conf"], confFresh()).state;
  assert.equal(state.editor?.kind, "nano");
  assert.equal(state.editor?.lines.length, 7);
  assert.equal(run(["nano -z x"]).code, 1);
  assert.equal(run(["nano -z x"]).out, "nano: invalid option -- 'z'\nTry 'nano --help' for more information.\n");
  assert.equal(run(["vim /home"]).out, '"/home" is a directory\n');
});

test("nano: type, write out with Ctrl+O, exit with Ctrl+X", () => {
  let state = run(["nano notes.txt"]).state;
  assert.equal(renderEditor(state.editor!).status, "[ New File ]");
  state = keys(state, "hello<CR>world");
  assert.equal(state.editor?.dirty, true);
  assert.equal(fileText(state, "/home/student/notes.txt"), null, "nothing is written until you save");
  state = keys(state, "<C-o>");
  assert.equal(renderEditor(state.editor!).status, "File Name to Write: notes.txt");
  state = keys(state, "<CR>");
  assert.equal(renderEditor(state.editor!).status, "[ Wrote 2 lines ]");
  assert.equal(fileText(state, "/home/student/notes.txt"), "hello\nworld\n");
  state = keys(state, "<C-x>");
  assert.equal(state.editor, undefined);
});

test("nano: leaving with unsaved changes asks, and N throws them away", () => {
  let state = run(["nano notes.txt"]).state;
  state = keys(state, "oops<C-x>");
  assert.equal(renderEditor(state.editor!).status, "Save modified buffer?");
  state = keys(state, "<C-c>");
  assert.ok(state.editor, "Ctrl+C cancels and keeps you in the editor");
  state = keys(state, "<C-x>n");
  assert.equal(state.editor, undefined);
  assert.equal(fileText(state, "/home/student/notes.txt"), null);
  state = run(["nano notes.txt"]).state;
  state = keys(state, "keep<C-x>y");
  assert.equal(state.editor?.mode, "writeout");
  state = keys(state, "<CR>");
  assert.equal(state.editor, undefined);
  assert.equal(fileText(state, "/home/student/notes.txt"), "keep\n");
});

test("nano: search, cut, paste, line numbers and a read-only file", () => {
  const base = run(["nano -l orderdesk/orderdesk.conf"], confFresh()).state;
  assert.match(renderEditor(base.editor!).body[3], /^4 port = 8800$/);
  let state = keys(base, "<C-w>workers<CR>");
  assert.equal(state.editor?.row, 5);
  state = keys(state, "<C-w>nothing-here<CR>");
  assert.equal(state.editor?.message, '"nothing-here" not found');
  state = keys(state, "<C-k>");
  assert.equal(state.editor?.lines.length, 6);
  state = keys(state, "<C-u><C-u>");
  assert.equal(state.editor?.lines.filter((line) => line === "workers = 4").length, 2);
  const locked = run(["nano /etc/hostname"]).state;
  const typed = keys(locked, "x<C-o><CR>");
  assert.equal(renderEditor(typed.editor!).status, "[ Error writing /etc/hostname: Permission denied ]");
  assert.equal(fileText(typed, "/etc/hostname"), fileText(createMachine(), "/etc/hostname"));
});

test("nano +N starts on that line", () => {
  const state = run(["nano +4 orderdesk/orderdesk.conf"], confFresh()).state;
  assert.equal(state.editor?.row, 3);
});

test("vim: modes, insert, and saving with :wq", () => {
  let state = run(["vim notes.txt"]).state;
  assert.equal(renderEditor(state.editor!).status.slice(0, 22), '"notes.txt" [New]     ');
  state = keys(state, "ihello<Esc>");
  assert.equal(state.editor?.mode, "normal");
  state = keys(state, "oworld<Esc>");
  assert.deepEqual(state.editor?.lines, ["hello", "world"]);
  state = keys(state, ":q<CR>");
  assert.equal(state.editor?.message, "E37: No write since last change (add ! to override)");
  state = keys(state, ":wq<CR>");
  assert.equal(state.editor, undefined);
  assert.equal(fileText(state, "/home/student/notes.txt"), "hello\nworld\n");
});

test("vim: typing in normal mode runs commands, and :q! discards", () => {
  let state = run(["vim orderdesk/orderdesk.conf"], confFresh()).state;
  state = keys(state, "jjx");
  assert.equal(state.editor?.lines[2], "isten_address = 0.0.0.0", "x deleted a character");
  state = keys(state, "dd");
  assert.equal(state.editor?.lines.length, 6);
  state = keys(state, "u");
  assert.equal(state.editor?.lines.length, 7);
  state = keys(state, ":q!<CR>");
  assert.equal(state.editor, undefined);
  assert.equal(fileText(state, CONF), ORIGINAL_CONF);
});

test("vim: typing :wq while still in insert mode puts the text in the file", () => {
  let state = run(["vim notes.txt"]).state;
  state = keys(state, "i:wq<CR>");
  assert.ok(state.editor, "still editing");
  assert.deepEqual(state.editor?.lines, [":wq", ""]);
});

test("vim: movement, counts, yank and paste", () => {
  let state = run(["vim orderdesk/orderdesk.conf"], confFresh()).state;
  state = keys(state, "G");
  assert.equal(state.editor?.row, 6);
  state = keys(state, "gg3j$");
  assert.equal(state.editor?.row, 3);
  assert.equal(state.editor?.col, "port = 8800".length - 1);
  state = keys(state, "0wwx");
  assert.equal(state.editor?.lines[3], "port = 800");
  state = keys(state, "yyjp");
  assert.equal(state.editor?.lines[5], "port = 800");
  state = keys(state, "2dd");
  assert.equal(state.editor?.lines.length, 6);
  state = keys(state, ":2<CR>");
  assert.equal(state.editor?.row, 1);
});

test("vim: search with / and n, :set number, :e!", () => {
  let state = run(["vim orderdesk/orderdesk.conf"], confFresh()).state;
  state = keys(state, "/port<CR>");
  assert.equal(state.editor?.row, 3);
  state = keys(state, "n");
  assert.equal(state.editor?.row, 4, "metrics_port");
  state = keys(state, "n");
  assert.equal(state.editor?.row, 3, "wraps");
  state = keys(state, "N");
  assert.equal(state.editor?.row, 4);
  state = keys(state, "/zzz<CR>");
  assert.equal(state.editor?.message, "E486: Pattern not found: zzz");
  state = keys(state, ":set number<CR>");
  assert.match(renderEditor(state.editor!).body[0], /^  1 # OrderDesk/);
  state = keys(state, "ddddu:e!<CR>");
  assert.equal(state.editor?.lines.length, 7);
  assert.equal(state.editor?.dirty, false);
});

test("vim: substitute changes one line, the whole file, or asks first", () => {
  const open = () => run(["vim orderdesk/orderdesk.conf"], confFresh()).state;
  let state = keys(open(), "3j:s/8800/8080/<CR>");
  assert.equal(state.editor?.lines[3], "port = 8080");
  assert.equal(state.editor?.lines[4], "metrics_port = 8800");
  state = keys(open(), ":%s/8800/8080/g<CR>");
  assert.equal(state.editor?.lines[4], "metrics_port = 8080", "a global replace also changes metrics_port");
  state = keys(open(), ":%s/8800/8080/gc<CR>");
  assert.equal(renderEditor(state.editor!).status, "replace with 8080 (y/n/a/q/l/^E/^Y)?");
  state = keys(state, "yn");
  assert.equal(state.editor?.mode, "normal");
  assert.equal(state.editor?.lines[3], "port = 8080");
  assert.equal(state.editor?.lines[4], "metrics_port = 8800");
  state = keys(open(), ":%s#/var/log#/srv/log#g<CR>");
  assert.equal(state.editor?.message, "E486: Pattern not found: /var/log");
  state = keys(open(), ":%s/o/0/g<CR>");
  assert.match(state.editor?.message ?? "", /^\d+ substitutions on \d+ lines$/);
  state = keys(state, "u");
  assert.equal(state.editor?.lines.join("\n") + "\n", ORIGINAL_CONF);
});

test("vim: view cannot write, and a missing command is reported", () => {
  let state = run(["view orderdesk/orderdesk.conf"], confFresh()).state;
  state = keys(state, "x:w<CR>");
  assert.equal(state.editor?.message, "E45: 'readonly' option is set (add ! to override)");
  state = keys(state, ":bogus<CR>");
  assert.equal(state.editor?.message, "E492: Not an editor command: bogus");
  state = keys(state, ":q!<CR>");
  assert.equal(state.editor, undefined);
});

test("an open editor survives a reload", () => {
  let state = run(["vim notes.txt"]).state;
  state = keys(state, "ihello");
  const again = parseLinux(serializeLinux(state));
  assert.ok(again?.editor);
  assert.equal(again?.editor?.mode, "insert");
  assert.deepEqual(keys(again!, "<Esc>:wq<CR>").editor, undefined);
});

test("the config project starts with the wrong port and nothing done", () => {
  assert.ok(confProject);
  assert.equal(confProject.ticket.id, "INC-3007");
  assert.deepEqual(confStatus(confFresh()), [false, false, false, false]);
  assert.equal(fileText(confFresh(), CONF), ORIGINAL_CONF);
  assert.equal(fileText(createMachine(), CONF), null, "other projects do not get these files");
});

test("completing the config project with nano", () => {
  let state = run(["cd orderdesk", "cp orderdesk.conf orderdesk.conf.bak", "nano -l orderdesk.conf"], confFresh()).state;
  assert.deepEqual(confStatus(state), [true, true, false, false]);
  state = keys(state, "<C-w>port =<CR>");
  assert.equal(state.editor?.row, 3);
  state = keys(state, "<C-e><BS><BS><BS><BS>8080<C-o><CR><C-x>");
  assert.equal(state.editor, undefined);
  assert.equal(fileText(state, CONF), ORIGINAL_CONF.replace("port = 8800", "port = 8080"));
  assert.deepEqual(confStatus(state), [true, true, true, false]);
  state = run(["grep ^port orderdesk.conf"], state).state;
  assert.deepEqual(confStatus(state), [true, true, true, true]);
  assert.equal(fileText(state, "/home/student/orderdesk/orderdesk.conf.bak"), ORIGINAL_CONF);
});

test("completing the config project with vim", () => {
  let state = run(["cp orderdesk/orderdesk.conf orderdesk/orderdesk.conf.2026-12-16", "vi orderdesk/orderdesk.conf"], confFresh()).state;
  state = keys(state, "/^port<CR>");
  state = keys(state, "A<BS><BS><BS><BS>8080<Esc>:wq<CR>");
  assert.equal(state.editor, undefined);
  state = run(["cat orderdesk/orderdesk.conf"], state).state;
  assert.deepEqual(confStatus(state), [true, true, true, true]);
});

test("config project mistakes do not count", () => {
  // Editing before copying: the copy then holds the new text, not the original.
  let state = run(["cd orderdesk", "vim orderdesk.conf"], confFresh()).state;
  state = keys(state, ":%s/8800/8080/g<CR>:wq<CR>");
  state = run(["cp orderdesk.conf orderdesk.conf.bak", "cat orderdesk.conf"], state).state;
  assert.equal(confStatus(state)[1], false, "a copy made after editing is not a backup");
  assert.equal(confStatus(state)[2], false, "metrics_port was changed too");
  // Quitting without saving leaves the file wrong.
  state = run(["cd orderdesk", "cp orderdesk.conf orderdesk.conf.bak", "vim orderdesk.conf"], confFresh()).state;
  state = keys(state, ":s/8800/8080/<CR>");
  state = keys(state, "3j:s/8800/8080/<CR>:q!<CR>");
  assert.equal(confStatus(state)[2], false, "changes thrown away");
  // Fixing the file but never checking it.
  state = run(["cd orderdesk", "cp orderdesk.conf orderdesk.conf.bak", "vim orderdesk.conf"], confFresh()).state;
  state = keys(state, "3j:s/8800/8080/<CR>:x<CR>");
  assert.deepEqual(confStatus(state), [true, true, true, false]);
  // Checking while still inside the editor does not count.
  state = run(["cd orderdesk", "cp orderdesk.conf orderdesk.conf.bak", "vim orderdesk.conf"], confFresh()).state;
  state = keys(state, "3j:s/8800/8080/<CR>:w<CR>");
  assert.equal(confStatus(state)[3], false);
  // Checking before the last edit does not count either.
  state = run(["cd orderdesk", "cp orderdesk.conf orderdesk.conf.bak", "cat orderdesk.conf", "vim orderdesk.conf"], confFresh()).state;
  state = keys(state, "3j:s/8800/8080/<CR>:x<CR>");
  assert.equal(confStatus(state)[3], false);

});

// ---- module 8: pipes, redirection and text tools -------------------------------------------------

const DATA = "b 2\na 10\nb 2\nc 1\na 10\na 10\n";
function data(text = DATA) {
  const state = createMachine();
  state.nodes["/home/student/data.txt"] = { type: "file", owner: "student", group: "student", mode: 0o644, mtime: "2026-12-16T08:30:00.000Z", content: text };
  return state;
}

test("sort orders lines, numerically with -n, reversed with -r and uniquely with -u", () => {
  const state = data("10\n9\n100\n2\n");
  assert.equal(out("sort data.txt", state), "10\n100\n2\n9\n", "text order puts 100 before 2");
  assert.equal(out("sort -n data.txt", state), "2\n9\n10\n100\n");
  assert.equal(out("sort -nr data.txt", state), "100\n10\n9\n2\n");
  assert.equal(out("sort -rn < data.txt", state), "100\n10\n9\n2\n");
  assert.equal(out("sort -u data.txt", data("b\na\nb\n")), "a\nb\n");
  assert.equal(out("sort -k2 data.txt", data("x 3\ny 1\nz 2\n")), "y 1\nz 2\nx 3\n");
  assert.equal(out("sort -k2,2n data.txt", data("x 10\ny 9\nz 2\n")), "z 2\ny 9\nx 10\n");
  assert.equal(out("sort -t, -k2 -n data.txt", data("a,30\nb,4\nc,200\n")), "b,4\na,30\nc,200\n");
  assert.equal(out("sort nope.txt", state), "sort: nope.txt: No such file or directory\n");
});

test("uniq collapses only adjacent lines and -c counts them", () => {
  assert.equal(out("uniq data.txt", data()), "b 2\na 10\nb 2\nc 1\na 10\n", "unsorted input keeps its duplicates");
  assert.equal(out("sort data.txt | uniq", data()), "a 10\nb 2\nc 1\n");
  assert.equal(out("sort data.txt | uniq -c", data()), "      3 a 10\n      2 b 2\n      1 c 1\n");
  assert.equal(out("sort data.txt | uniq -d", data()), "a 10\nb 2\n");
  assert.equal(out("sort data.txt | uniq -u", data()), "c 1\n");
  assert.equal(out("sort data.txt | uniq -c | sort -rn | head -n 1", data()), "      3 a 10\n");
});

test("cut takes fields and characters", () => {
  assert.equal(out("cut -d: -f1 /etc/passwd"), "root\ndaemon\nwww-data\nsyslog\nsshd\nstudent\n");
  assert.equal(out("cut -d: -f1,7 /etc/passwd").split("\n")[0], "root:/bin/bash");
  assert.equal(out("cut -d: -f7 /etc/passwd | sort | uniq -c | sort -rn | head -n 1"), "      4 /usr/sbin/nologin\n");
  assert.equal(out("cut -c1-3 data.txt", data("abcdef\nxyz123\n")), "abc\nxyz\n");
  assert.equal(out("cut -d' ' -f2- data.txt", data("a b c\nd e f\n")), "b c\ne f\n");
  assert.equal(out("cut -d: -f2 data.txt", data("no delimiter here\na:b\n")), "no delimiter here\nb\n", "a line without the delimiter is printed whole");
  assert.equal(out("cut -s -d: -f2 data.txt", data("no delimiter here\na:b\n")), "b\n");
  assert.equal(out("cut -d: /etc/passwd"), "cut: you must specify a list of bytes, characters, or fields\nTry 'cut --help' for more information.\n");
  assert.equal(out("cut -d' ' -f1 data.txt", data("one  two\n")), "one\n", "every single space is a delimiter");
  assert.equal(out("cut -d' ' -f2 data.txt", data("one  two\n")), "\n", "so the second field of a double space is empty");
});

test("grep options and exit status", () => {
  const state = data("Apple pie\nbanana\napple tart\ncherry\n# comment\n");
  assert.equal(out("grep apple data.txt", state), "apple tart\n");
  assert.equal(out("grep -i apple data.txt", state), "Apple pie\napple tart\n");
  assert.equal(out("grep -v '^#' data.txt", state), "Apple pie\nbanana\napple tart\ncherry\n");
  assert.equal(out("grep -c a data.txt", state), "2\n");
  assert.equal(out("grep -ci a data.txt", state), "3\n");
  assert.equal(out("grep -n cherry data.txt", state), "4:cherry\n");
  assert.equal(out("grep -E 'pie|tart' data.txt", state), "Apple pie\napple tart\n");
  assert.equal(out("grep 'pie\\|tart' data.txt", state), "Apple pie\napple tart\n", "in a basic expression \\| is the alternation");
  assert.equal(out("grep -w tart data.txt", state), "apple tart\n");
  assert.equal(out("grep -w art data.txt", state), "");
  assert.equal(run(["grep zzz data.txt"], state).code, 1, "no match is exit status 1");
  assert.equal(run(["grep apple data.txt"], state).code, 0);
  assert.equal(run(["grep apple nope.txt"], state).code, 2);
  assert.equal(out("grep apple nope.txt", state), "grep: nope.txt: No such file or directory\n");
  assert.equal(out("grep root /etc/passwd /etc/hostname"), "/etc/passwd:root:x:0:0:root:/root:/bin/bash\n", "several files get a file name prefix");
  assert.equal(out("cat data.txt | grep -c ''", state), "5\n");
});

test("wc prints the numbers the way GNU wc does", () => {
  const state = data("one two\nthree\n");
  assert.equal(out("wc -l data.txt", state), "2 data.txt\n");
  assert.equal(out("wc -l < data.txt", state), "2\n");
  assert.equal(out("cat data.txt | wc -l", state), "2\n");
  assert.equal(out("wc data.txt", state), " 2  3 14 data.txt\n");
  assert.equal(out("cat data.txt | wc", state), "      2       3      14\n");
  assert.equal(out("wc -w -l data.txt", state), " 2  3 data.txt\n", "-l and -w print in a fixed order, lines first");
  assert.equal(out("wc -l data.txt data.txt", state), " 2 data.txt\n 2 data.txt\n 4 total\n");
  assert.equal(out("wc -l nope.txt", state), "wc: nope.txt: No such file or directory\n");
});

test("tee copies its input to a file and passes it on", () => {
  let state = data("a\nb\nc\n");
  const result = runCommand(state, "cat data.txt | tee copy.txt | wc -l");
  assert.equal(result.output, "3\n");
  state = result.state;
  assert.equal(out("cat copy.txt", state), "a\nb\nc\n");
  state = run(["echo d | tee -a copy.txt"], state).state;
  assert.equal(out("cat copy.txt", state), "a\nb\nc\nd\n");
  assert.equal(out("echo hi | tee /etc/hostname", state), "hi\ntee: /etc/hostname: Permission denied\n");
});

test("input redirection, &> and |& work, and errors stay out of pipes unless asked", () => {
  const state = data("x\ny\nz\n");
  assert.equal(out("wc -l < data.txt", state), "3\n");
  assert.equal(out("cat < data.txt", state), "x\ny\nz\n");
  assert.equal(out("wc -l < nope.txt", state), "bash: nope.txt: No such file or directory\n");
  assert.equal(run(["wc -l < nope.txt"], state).code, 1);
  assert.deepEqual(out("cat /nope | wc -l", state).split("\n").sort(), ["", "0", "cat: /nope: No such file or directory"], "stderr does not travel through the pipe: wc counts 0 lines");
  assert.equal(out("cat /nope 2>&1 | wc -l", state), "1\n");
  assert.equal(out("cat /nope |& wc -l", state), "1\n");
  assert.equal(out("ls /etc/hostname /nope &> all.txt; cat all.txt", state).split("\n").length, 3);
  assert.equal(out("ls /etc/hostname /nope > all.txt 2>&1; wc -l < all.txt", state), "2\n");
  assert.deepEqual(out("ls /etc/hostname /nope 2>&1 > all.txt; wc -l < all.txt", state).split("\n").sort(), ["", "1", "ls: cannot access '/nope': No such file or directory"], "2>&1 before > leaves the error on the terminal");
  assert.equal(out("ls /nope 2> errors.txt; cat errors.txt", state), "ls: cannot access '/nope': No such file or directory\n");
});

test("the shell empties the target of > before the command runs", () => {
  const state = data("b\na\n");
  assert.equal(out("sort data.txt > data.txt; cat data.txt", state), "", "reading and writing the same file loses the data");
  assert.equal(out("sort data.txt > sorted.txt; cat sorted.txt", state), "a\nb\n");
  assert.equal(out("echo hello > new.txt; echo again >> new.txt; cat new.txt", state), "hello\nagain\n");
  assert.equal(out("> empty.txt; ls empty.txt; cat data.txt > data.txt; wc -c < data.txt", state), "empty.txt\n0\n");
  assert.equal(out("sort data.txt >> data.txt; cat data.txt", state), "b\na\na\nb\n", ">> keeps what was there");
});

// ---- the module 8 project ----------------------------------------------------------------------

const logProject = () => {
  const project = findLinuxProject("linux-administration", "pipes-redirection-and-text-tools", "find-the-noisiest-hosts-in-a-log");
  assert.ok(project);
  return project;
};
const logStatus = (state: MachineState) => logProject().tasks.map((task) => task.check(state));
const LOG = "/var/log/nginx/access.log";
const RANK = "cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10";

test("the access log project starts with a log, and nothing done", () => {
  const state = startingMachine(logProject());
  assert.equal(logProject().ticket.id, "REQ-3008");
  assert.deepEqual(logStatus(state), [false, false, false, false, false, false]);
  assert.match(out(`head -n 1 ${LOG}`, state), /^\d+\.\d+\.\d+\.\d+ - - \[14\/Dec\/2026:/);
  assert.equal(out("ls /var/log/nginx | cat", state), "access.log\nerror.log\n");
  assert.equal(out(`grep -c 15/Dec/2026 ${LOG}`, state).trim().length > 0, true);
  assert.equal(out("ls /var/log/nginx", createMachine()), "ls: cannot access '/var/log/nginx': No such file or directory\n", "other projects do not get this log");
  // Every address in the log is a documentation address (RFC 5737).
  const addresses = new Set(out(`cut -d' ' -f1 ${LOG} | sort -u`, state).trim().split("\n"));
  for (const address of addresses) assert.match(address, /^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d+$/);
});

test("yesterday's ranking differs from the whole log's, with no ties in the top ten", () => {
  const state = startingMachine(logProject());
  const yesterday = out(`grep '15/Dec/2026' ${LOG} | ${RANK}`, state);
  const whole = out(`cut -d' ' -f1 ${LOG} | sort | uniq -c | sort -rn | head -n 10`, state);
  assert.notEqual(yesterday, whole);
  const counts = out(`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 11`, state).trim().split("\n").map((row) => Number(row.trim().split(" ")[0]));
  for (let i = 1; i < counts.length; i += 1) assert.ok(counts[i] < counts[i - 1], "counts strictly fall");
  const unsorted = out(`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | uniq -c | sort -rn | head -n 10`, state);
  assert.notEqual(unsorted, yesterday, "skipping the first sort gives a wrong answer");
});

test("completing the access log project, step by step", () => {
  let state = startingMachine(logProject());
  const step = (line: string) => {
    const result = runCommand(state, line);
    state = result.state;
    assert.equal(result.code, 0, `${line}: ${result.output}`);
    return logStatus(state);
  };
  assert.deepEqual(step("date"), [false, false, false, false, false, false]);
  assert.deepEqual(step(`head -n 3 ${LOG}`), [true, false, false, false, false, false]);
  assert.deepEqual(step(`cut -d' ' -f1 ${LOG} | head -n 5`), [true, true, false, false, false, false]);
  assert.deepEqual(step(`grep '15/Dec/2026' ${LOG} | wc -l`), [true, true, true, false, false, false]);
  assert.deepEqual(step(`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10`), [true, true, true, true, false, false]);
  assert.deepEqual(step(`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10 > top-ten.txt`), [true, true, true, true, true, false]);
  assert.match(out("cat top-ten.txt", state), /^ +61 203\.0\.113\.45\n +54 198\.51\.100\.23\n/);
  assert.equal(out("wc -l < top-ten.txt", state), "10\n");
  const command = `echo "grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10 > top-ten.txt" > top-ten-command.txt`;
  assert.deepEqual(step(command), [true, true, true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(logStatus(reloaded), [true, true, true, true, true, true], "progress survives a reload");
});

test("the access log project does not accept the common mistakes", () => {
  const start = startingMachine(logProject());
  const after = (lines: string[]) => logStatus(run(lines, start).state);
  const wholeLog = [`cut -d' ' -f1 ${LOG} | sort | uniq -c | sort -rn | head -n 10 > top-ten.txt`];
  assert.equal(after(wholeLog)[4], false, "the whole log, not just yesterday");
  assert.equal(after([`grep '14/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10 > top-ten.txt`])[4], false, "the wrong day");
  assert.equal(after([`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | uniq -c | sort -rn | head -n 10 > top-ten.txt`])[4], false, "uniq without sort");
  assert.deepEqual(after([`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | uniq -c | sort -rn | head -n 10`]).slice(3, 4), [false], "uniq -c with no sort before it is not counted");
  assert.equal(after([`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -n | head -n 10 > top-ten.txt`])[4], false, "ranked the wrong way round");
  assert.equal(after([`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -rn > top-ten.txt`])[4], false, "every address, not ten");
  const typed = run(["echo '61 203.0.113.45' > top-ten.txt"], start).state;
  assert.equal(logStatus(typed)[4], false, "a hand-typed file is not the result");
  // The saved command must really reproduce the list when run again.
  const saved = (text: string) => logStatus(run([`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10 > top-ten.txt`, `echo "${text}" > top-ten-command.txt`], start).state)[5];
  assert.equal(saved("cat top-ten.txt"), false, "cat of the answer is not the command");
  assert.equal(saved("grep '14/Dec/2026' /var/log/nginx/access.log | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10"), false, "the saved command gives another answer");
  assert.equal(saved("cut -d' ' -f1 /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -n 10"), false);
  assert.equal(saved("grep '15/Dec/2026' /var/log/nginx/access.log | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10"), true, "printing the list is enough");
  const failed = run(["head -n 3 /var/log/nginx/nope.log", "cut -d' ' -f1 /var/log/nginx/nope.log", "grep '15/Dec/2026' /var/log/nginx/nope.log"], start).state;
  assert.deepEqual(logStatus(failed), [false, false, false, false, false, false], "failed commands count for nothing");
  const savedWithTee = run([`grep '15/Dec/2026' ${LOG} | cut -d' ' -f1 | sort | uniq -c | sort -rn | head -n 10 | tee top-ten.txt`], start).state;
  assert.equal(logStatus(savedWithTee)[4], true, "tee saves the list too");
});

// ---- users and groups ------------------------------------------------------------------------

const accountsProject = findLinuxProject("linux-administration", "users-and-groups", "onboard-and-offboard-staff-accounts");
const accountsStart = () => startingMachine(accountsProject);
const accountsStatus = (state: MachineState) => accountsProject!.tasks.map((task) => task.check(state));

test("accounts: id, groups and getent read the account files", () => {
  assert.equal(out("id"), "uid=1000(student) gid=1000(student) groups=1000(student),4(adm),27(sudo),100(users)\n");
  assert.equal(out("id -un"), "student\n");
  assert.equal(out("id -G"), "1000 4 27 100\n");
  assert.equal(out("id nobody"), "id: 'nobody': no such user\n");
  assert.equal(out("groups"), "student adm sudo users\n");
  assert.equal(out("groups student"), "student : student adm sudo users\n");
  assert.equal(out("getent passwd student"), "student:x:1000:1000:student:/home/student:/bin/bash\n");
  assert.equal(out("getent group 27"), "sudo:x:27:student\n");
  assert.equal(run(["getent passwd nobody"]).code, 2);
  assert.match(out("grep -E '^(UID_MIN|UID_MAX)' /etc/login.defs"), /UID_MIN\s+1000\nUID_MAX\s+60000\n/);
});

test("accounts: the shadow file is not readable without root", () => {
  assert.equal(out("cat /etc/shadow"), "cat: /etc/shadow: Permission denied\n");
  assert.match(out("sudo cat /etc/shadow"), /^root:\*:/);
  assert.match(out("ls -l /etc/shadow"), /^-rw-r----- 1 root\s+shadow\s+\d+ Dec 16 08:30 \/etc\/shadow\n$/);
});

test("accounts: useradd needs root and creates the entries the lessons describe", () => {
  assert.equal(out("useradd tom"), "useradd: Permission denied.\nuseradd: cannot lock /etc/passwd; try again later.\n");
  const plain = run(["sudo useradd -G support2 tom"]);
  assert.equal(plain.out, "useradd: group 'support2' does not exist\n");
  assert.equal(plain.code, 6);
  const state = run(["sudo groupadd -g 2001 support", "sudo useradd -m -s /bin/bash -c 'Tom Reed' -G support tom"]).state;
  assert.equal(out("getent passwd tom", state), "tom:x:1001:1001:Tom Reed:/home/tom:/bin/bash\n");
  assert.equal(out("getent group support", state), "support:x:2001:tom\n");
  assert.equal(out("id tom", state), "uid=1001(tom) gid=1001(tom) groups=1001(tom),2001(support)\n");
  assert.equal(out("sudo ls -a /home/tom", state), ".  ..  .bash_logout  .bashrc  .profile\n");
  assert.equal(out("sudo grep '^tom:' /etc/shadow", state), "tom:!:20803:0:99999:7:::\n");
  assert.equal(out("sudo useradd tom", state), "useradd: user 'tom' already exists\n");
  assert.equal(out("sudo groupadd support", state), "groupadd: group 'support' already exists\n");
});

test("accounts: useradd without -m leaves no home and the default shell is sh", () => {
  const state = run(["sudo useradd bob"]).state;
  assert.equal(out("getent passwd bob", state), "bob:x:1001:1001::/home/bob:/bin/sh\n");
  assert.equal(out("ls /home", state), "student\n");
});

test("accounts: usermod -G without -a replaces every supplementary group", () => {
  let state = run(["sudo groupadd support", "sudo usermod -aG support student"]).state;
  assert.equal(out("id -Gn", state), "student adm sudo users support\n");
  state = run(["sudo usermod -G support student"], state).state;
  assert.equal(out("id -Gn", state), "student support\n");
  assert.equal(out("sudo usermod -a student"), "usermod: -a flag is only allowed with the -G flag\n");
  // The student lost sudo in that step, as the lesson warns.
  assert.equal(out("sudo id", state), "student is not in the sudoers file.\n");
});

test("accounts: gpasswd adds and removes members", () => {
  let state = run(["sudo groupadd support", "sudo useradd -m sam"]).state;
  assert.equal(out("sudo gpasswd -a sam support", state), "Adding user sam to group support\n");
  state = run(["sudo gpasswd -a sam support"], state).state;
  assert.equal(out("getent group support", state), "support:x:1001:sam\n");
  assert.equal(out("sudo gpasswd -a sam support", state), "gpasswd: user 'sam' is already a member of 'support'\n");
  const removed = run(["sudo gpasswd -d sam support"], state);
  assert.equal(removed.out, "Removing user sam from group support\n");
  assert.equal(out("getent group support", removed.state), "support:x:1001:\n");
  assert.equal(out("gpasswd -a sam support", state), "gpasswd: Permission denied.\n");
});

test("accounts: groupdel refuses a primary group", () => {
  const state = run(["sudo useradd sam"]).state;
  assert.equal(out("sudo groupdel sam", state), "groupdel: cannot remove the primary group of user 'sam'\n");
  assert.equal(run(["sudo groupdel nothing"]).code, 6);
});

test("accounts: passwd -S, -l, -u, -e and chage -l", () => {
  const state = run(["sudo useradd -m sam"]).state;
  assert.equal(out("sudo passwd -S sam", state), "sam L 12/16/2026 0 99999 7 -1\n");
  assert.equal(out("passwd -S sam", state), "passwd: You may not view or modify password information for sam.\n");
  const withPassword = accountsStart();
  assert.match(out("sudo passwd -S omar", withPassword), /^omar P 12\/16\/2026 0 99999 7 -1\n$/);
  const locked = run(["sudo passwd -l omar"], withPassword);
  assert.equal(locked.out, "passwd: password expiry information changed.\n");
  assert.match(out("sudo passwd -S omar", locked.state), /^omar L /);
  assert.match(out("sudo grep '^omar:' /etc/shadow", locked.state), /^omar:!\$y\$/);
  assert.match(out("sudo passwd -S omar", run(["sudo passwd -l omar", "sudo passwd -u omar"], withPassword).state), /^omar P /);
  const expired = run(["sudo chage -d 0 sam"], state).state;
  assert.equal(
    out("sudo chage -l sam", expired),
    "Last password change\t\t\t\t\t: password must be changed\nPassword expires\t\t\t\t\t: password must be changed\nPassword inactive\t\t\t\t\t: password must be changed\nAccount expires\t\t\t\t\t\t: never\nMinimum number of days between password change\t\t: 0\nMaximum number of days between password change\t\t: 99999\nNumber of days of warning before password expires\t: 7\n",
  );
  assert.match(out("sudo chage -l sam", run(["sudo chage -E 2026-12-31 sam"], state).state), /Account expires\t\t\t\t\t\t: Dec 31, 2026\n/);
  assert.equal(out("chage -l sam", state), "chage: Permission denied.\n");
  assert.equal(out("sudo passwd sam", state), "passwd: this simulator cannot show the hidden password prompt. Use -S, -l, -u or -e here.\n");
  assert.equal(out("sudo usermod -U sam", state).slice(0, 52), "usermod: unlocking the user's password would result ".slice(0, 52));
});

test("accounts: userdel keeps the home directory unless -r is given", () => {
  const kept = run(["sudo userdel omar"], accountsStart()).state;
  assert.equal(out("getent passwd omar", kept), "");
  assert.equal(out("getent group omar", kept), "");
  assert.equal(out("ls /home", kept), "lena  omar  student\n");
  const removed = run(["sudo userdel -r omar"], accountsStart());
  assert.equal(removed.out, "userdel: omar mail spool (/var/mail/omar) not found\n");
  assert.equal(out("ls /home", removed.state), "lena  student\n");
  assert.equal(out("sudo userdel ghost"), "userdel: user 'ghost' does not exist\n");
  assert.match(out("sudo userdel student"), /currently used by process/);
});

test("accounts: sudo rules", () => {
  assert.match(out("sudo"), /^usage: sudo -h \| -K \| -k \| -V\nusage: sudo -v /);
  assert.equal(out("sudo frobnicate"), "sudo: frobnicate: command not found\n");
  assert.equal(out("sudo whoami"), "root\n");
  assert.equal(out("whoami", run(["sudo whoami"]).state), "student\n");
});

test("onboarding project: starts with the leaver and a colleague, nothing done", () => {
  assert.ok(accountsProject);
  const state = accountsStart();
  assert.equal(accountsProject.ticket.id, "REQ-3009");
  assert.deepEqual(accountsStatus(state), [false, false, false, false]);
  assert.equal(out("getent group support", state), "support:x:2001:omar,lena\n");
  assert.equal(out("id omar", state), "uid=1001(omar) gid=1001(omar) groups=1001(omar),2001(support)\n");
});

test("onboarding project: a learner completing it passes every task and it survives a reload", () => {
  let state = run(
    [
      "sudo useradd -m -s /bin/bash -c 'Sam Lee' -G support sam",
      "sudo useradd -m -s /bin/bash -c 'Nina Alvarez' -G support nina",
    ],
    accountsStart(),
  ).state;
  assert.deepEqual(accountsStatus(state), [true, true, false, false]);
  state = run(["sudo passwd -e sam", "sudo chage -d 0 nina"], state).state;
  assert.deepEqual(accountsStatus(state), [true, true, true, false]);
  state = run(["sudo usermod -L omar", "sudo chage -E 0 omar"], state).state;
  assert.deepEqual(accountsStatus(state), [true, true, true, true]);
  assert.equal(out("id nina", state), "uid=1004(nina) gid=1004(nina) groups=1004(nina),2001(support)\n");
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(accountsStatus(reloaded), [true, true, true, true]);
});

test("onboarding project: the common mistakes do not count", () => {
  const start = accountsStart();
  // No -m: the account exists but has no home directory.
  assert.equal(accountsStatus(run(["sudo useradd sam", "sudo useradd nina"], start).state)[0], false);
  // -G without -a is not the mistake here, but a user left out of support is not done.
  const noGroup = run(["sudo useradd -m sam", "sudo useradd -m nina"], start).state;
  assert.deepEqual(accountsStatus(noGroup).slice(0, 2), [true, false]);
  // A new account is not marked for a password change just because it exists.
  assert.equal(accountsStatus(run(["sudo useradd -m -G support sam", "sudo useradd -m -G support nina"], start).state)[2], false);
  // Deleting the leaver, locking the wrong person, or only forcing a password change do not lock the leaver.
  assert.equal(accountsStatus(run(["sudo userdel -r omar"], start).state)[3], false);
  assert.equal(accountsStatus(run(["sudo usermod -L lena"], start).state)[3], false);
  assert.equal(accountsStatus(run(["sudo passwd -e omar"], start).state)[3], false);
  // Without sudo nothing changes.
  const denied = run(["useradd -m sam", "usermod -L omar"], start).state;
  assert.deepEqual(accountsStatus(denied), [false, false, false, false]);
});

// ---- Module 10: permissions and ownership -----------------------------------------------------

const permsProject = findLinuxProject("linux-administration", "file-permissions-and-ownership", "secure-a-shared-team-directory");
const permsStart = () => startingMachine(permsProject);
const permsStatus = (state: MachineState) => permsProject!.tasks.map((task) => task.check(state));
const FIX = ["sudo chgrp -R finance /srv/finance", "sudo chmod -R g+rwX,o-rwx /srv/finance", "sudo chmod g+s /srv/finance"];

test("chmod: symbolic and octal modes", () => {
  let state = run(["touch a.txt", "mkdir d"]).state;
  assert.equal(out("stat -c '%a %A' a.txt", state), "644 -rw-r--r--\n");
  state = run(["chmod u+x,g-r,o=w a.txt"], state).state;
  assert.equal(out("stat -c '%a' a.txt", state), "702\n");
  state = run(["chmod 750 a.txt", "chmod g+s d"], state).state;
  assert.equal(out("stat -c '%A %a' a.txt", state), "-rwxr-x--- 750\n");
  assert.equal(out("stat -c '%A' d", state), "drwxr-sr-x\n");
  // +x with no class named is not held back by the umask 022 (it only holds back write).
  assert.equal(out("stat -c '%a' a.txt", run(["chmod 600 a.txt", "chmod +x a.txt"], state).state), "711\n");
  // X sets execute only on directories, and a=r drops everything else.
  const tree = run(["mkdir -p t/sub", "touch t/f", "chmod -R go= t", "chmod -R g+rX t"]).state;
  assert.equal(out("stat -c '%a' t/sub", tree), "750\n");
  assert.equal(out("stat -c '%a' t/f", tree), "640\n");
  // A directory keeps setgid when chmod is given three or four digits, and loses it with five.
  const keep = run(["mkdir s", "chmod 2770 s", "chmod 770 s"]).state;
  assert.equal(out("stat -c '%a' s", keep), "2770\n");
  assert.equal(out("stat -c '%a' s", run(["chmod 00770 s"], keep).state), "770\n");
  assert.equal(out("chmod -v 600 a.txt", state), "mode of 'a.txt' changed from 0750 (rwxr-x---) to 0600 (rw-------)\n");
});

test("chmod: errors and exit codes", () => {
  const base = run(["touch a.txt"]).state;
  assert.equal(run(["chmod 999 a.txt"], base).out, "chmod: invalid mode: '999'\nTry 'chmod --help' for more information.\n");
  assert.equal(run(["chmod 644"], base).out, "chmod: missing operand after '644'\nTry 'chmod --help' for more information.\n");
  assert.equal(run(["chmod"], base).code, 1);
  assert.equal(run(["chmod 644 nope"], base).out, "chmod: cannot access 'nope': No such file or directory\n");
  const denied = run(["chmod 777 /etc/hostname"], base);
  assert.equal(denied.out, "chmod: changing permissions of '/etc/hostname': Operation not permitted\n");
  assert.equal(denied.code, 1);
  assert.equal(run(["sudo chmod 600 /etc/hostname", "stat -c %a /etc/hostname"], base).out, "600\n");
});

test("chown and chgrp: only root gives files away", () => {
  const base = permsStart();
  const denied = run(["chown ravi /srv/finance/budget-2026.xlsx"], base);
  assert.equal(denied.out, "chown: changing ownership of '/srv/finance/budget-2026.xlsx': Operation not permitted\n");
  assert.equal(denied.code, 1);
  // The owner can pass a file to a group they belong to, not to another.
  assert.equal(run(["chgrp finance /srv/finance/budget-2026.xlsx"], base).out, "chgrp: changing group of '/srv/finance/budget-2026.xlsx': Operation not permitted\n");
  assert.equal(run(["chgrp sudo /srv/finance/budget-2026.xlsx", "stat -c %G /srv/finance/budget-2026.xlsx"], base).out, "sudo\n");
  assert.match(run(["sudo chown ravi:finance /srv/finance/budget-2026.xlsx", "ls -l /srv/finance/budget-2026.xlsx"], base).out, /^-rw-r--r-- 1 ravi +finance /);
  assert.equal(run(["sudo chown nobody1 /srv/finance"], base).out, "chown: invalid user: 'nobody1'\n");
  assert.equal(run(["sudo chown ravi:nogroup1 /srv/finance"], base).out, "chown: invalid group: 'ravi:nogroup1'\n");
  assert.equal(run(["sudo chgrp nogroup1 /srv/finance"], base).out, "chgrp: invalid group: 'nogroup1'\n");
  assert.equal(run(["sudo chown -v :finance /srv/finance"], base).out, "changed ownership of '/srv/finance' from student:student to student:finance\n");
  const recursive = run(["sudo chgrp -R finance /srv/finance", "find /srv/finance ! -group finance"], base);
  assert.equal(recursive.out, "");
  assert.equal(out("stat -c %G /srv/finance/reports/q4-forecast.xlsx", recursive.state), "finance\n");
  assert.equal(out("sudo chown user: /srv/finance", base), "chown: invalid user: 'user:'\n");
  assert.equal(out("sudo chown ravi: /srv/finance/budget-2026.xlsx", base), "");
  assert.match(out("ls -ln /srv/finance/budget-2026.xlsx", base), /^-rw-r--r-- 1 1000 +1000 /);
});

test("stat, namei and getfacl show what the lessons read", () => {
  const base = permsStart();
  assert.equal(out("stat -c '%A %a %U:%G %n' /srv/finance", base), "drwxr-xr-x 755 student:student /srv/finance\n");
  assert.match(out("stat /srv/finance", base), /^  File: \/srv\/finance\n  Size: 4096 +\tBlocks: 8 +IO Block: 4096   directory\nDevice: 8,1\tInode: \d+ +Links: 3\nAccess: \(0755\/drwxr-xr-x\)  Uid: \( 1000\/ +student\)   Gid: \( 1000\/ +student\)\n/);
  assert.equal(out("stat /nope", base), "stat: cannot statx '/nope': No such file or directory\n");
  assert.equal(out("namei -l /srv/finance/reports", base), "f: /srv/finance/reports\ndrwxr-xr-x root    root    /\ndrwxr-xr-x root    root    srv\ndrwxr-xr-x student student finance\ndrwxr-xr-x student student reports\n");
  const fixed = run(FIX, base).state;
  assert.equal(out("getfacl -p /srv/finance", fixed), "# file: /srv/finance\n# owner: student\n# group: finance\n# flags: -s-\nuser::rwx\ngroup::rwx\nother::---\n\n");
  assert.equal(out("ls -ld /srv/finance", fixed).slice(0, 10), "drwxrws---");
  assert.equal(out("umask", base), "0022\n");
});

test("permissions use the owner, then the group, then other", () => {
  const base = permsStart();
  const fixed = run(FIX, base).state;
  const asMember = run(["sudo -u ravi ls /srv/finance"], fixed);
  assert.equal(asMember.out, "budget-2026.xlsx  payroll-summary.csv  reports\n");
  assert.equal(asMember.code, 0);
  const outsider = run(["sudo -u guest ls /srv/finance"], fixed);
  assert.equal(outsider.out, "ls: cannot open directory '/srv/finance': Permission denied\n");
  assert.equal(outsider.code, 2);
  assert.equal(run(["sudo -u guest cat /srv/finance/payroll-summary.csv"], fixed).out, "cat: /srv/finance/payroll-summary.csv: Permission denied\n");
  assert.equal(run(["sudo -u guest cat /srv/finance/payroll-summary.csv"], fixed).code, 1);
  // Before the fix, the folder is open to everyone.
  assert.equal(run(["sudo -u guest cat /srv/finance/payroll-summary.csv"], base).code, 0);
  assert.equal(run(["sudo -u guest touch /srv/finance/x"], base).out, "touch: cannot touch '/srv/finance/x': Permission denied\n");
  assert.equal(out("sudo -u nobody1 ls", base), "sudo: unknown user nobody1\nsudo: error initializing audit plugin sudoers_audit\n");
  assert.equal(out("sudo -u ravi whoami", base), "ravi\n");
  assert.equal(out("sudo -u ravi sh -c 'echo $HOME'", base), "/home/ravi\n");
  // The owner class wins even when it is stricter than the group.
  const strict = run(["touch mine", "chmod 070 mine"]).state;
  assert.equal(run(["cat mine"], strict).out, "cat: mine: Permission denied\n");
});

test("directories: execute is needed to enter, setgid hands the group on, sticky protects deletes", () => {
  const base = permsStart();
  const fixed = run(FIX, base).state;
  const made = run(["sudo -u ravi touch /srv/finance/new.txt", "sudo -u mei mkdir /srv/finance/q1", "sudo -u mei touch /srv/finance/q1/n.txt"], fixed).state;
  assert.equal(out("stat -c '%U:%G %a' /srv/finance/new.txt", made), "ravi:finance 644\n");
  assert.equal(out("stat -c '%U:%G %a' /srv/finance/q1", made), "mei:finance 2755\n");
  assert.equal(out("stat -c '%G' /srv/finance/q1/n.txt", made), "finance\n");
  // Without setgid a new file takes the creator's own group.
  const plain = run(["sudo chgrp -R finance /srv/finance", "sudo chmod 770 /srv/finance", "sudo -u ravi touch /srv/finance/new.txt"], base).state;
  assert.equal(out("stat -c '%G' /srv/finance/new.txt", plain), "ravi\n");
  // Read without execute: names show, contents do not.
  const demo = run(["mkdir demo", "touch demo/a", "chmod 600 demo"]).state;
  assert.equal(run(["ls demo"], demo).out, "a\n");
  assert.equal(run(["cat demo/a"], demo).out, "cat: demo/a: Permission denied\n");
  assert.equal(run(["ls -l demo"], demo).code, 2);
  assert.match(run(["ls -l demo"], demo).out, /^total 0\n-\?{9} \? \? .*\? a\nls: cannot access 'demo\/a': Permission denied\n$/);
  assert.equal(run(["cd demo"], demo).out, "bash: cd: demo: Permission denied\n");
  assert.equal(run(["chmod 700 demo", "cat demo/a"], demo).code, 0);
  // namei shows where a path stops.
  assert.match(run(["namei -l demo/a"], demo).out, /Permission denied\n$/);
  // The sticky bit: only the owner of a file (or of the directory) can delete it.
  const shared = run(["sudo mkdir /srv/pub", "sudo chmod 1777 /srv/pub", "sudo -u ravi touch /srv/pub/r.txt"], base).state;
  assert.equal(run(["sudo -u mei rm /srv/pub/r.txt"], shared).out, "rm: cannot remove '/srv/pub/r.txt': Operation not permitted\n");
  assert.equal(run(["sudo -u ravi rm /srv/pub/r.txt"], shared).code, 0);
  assert.equal(run(["sudo -u mei rm /srv/finance/budget-2026.xlsx"], run(FIX, base).state).code, 0);
  assert.equal(run(["sudo -u guest rm /srv/finance/budget-2026.xlsx"], run(FIX, base).state).out, "rm: cannot remove '/srv/finance/budget-2026.xlsx': Permission denied\n");
});

test("find: -group, -perm, ! and -exec", () => {
  const base = permsStart();
  assert.equal(out("find /srv/finance -group student -type f", base), "/srv/finance/budget-2026.xlsx\n/srv/finance/payroll-summary.csv\n/srv/finance/reports/audit-notes.txt\n/srv/finance/reports/q4-forecast.xlsx\n");
  assert.equal(out("find /srv/finance ! -group student", base), "");
  assert.equal(out("find /srv/finance -perm 755", base), "/srv/finance\n/srv/finance/reports\n");
  assert.equal(out("find /srv/finance -type f -perm -004 -name '*.csv'", base), "/srv/finance/payroll-summary.csv\n");
  const done = run(["sudo find /srv/finance -type d -exec chmod 2770 {} +", "sudo find /srv/finance -type f -exec chmod 660 {} \\;"], base).state;
  assert.equal(out("stat -c '%a' /srv/finance /srv/finance/reports /srv/finance/budget-2026.xlsx", done).trim().split("\n").join(" "), "2770 2770 660");
  assert.equal(out("find /srv/finance -perm 2770", done), "/srv/finance\n/srv/finance/reports\n");
  assert.equal(out("find /srv/finance -type f -perm 660", done).split("\n").length, 5);
  assert.equal(out("find /srv/finance -name nothing -exec echo {} +", base), "");
  assert.equal(out("find /srv/finance -name 'budget*' -exec echo found {} \\;", base), "found /srv/finance/budget-2026.xlsx\n");
});

test("permissions project: starts open to everyone with nothing done", () => {
  assert.ok(permsProject);
  const state = permsStart();
  assert.equal(permsProject.ticket.id, "INC-3010");
  assert.deepEqual(permsStatus(state), [false, false, false, false, false, false]);
  assert.equal(out("getent group finance", state), "finance:x:2002:ravi,mei\n");
  assert.equal(out("stat -c '%A %U:%G' /srv/sales", state), "drwxr-xr-x student:student\n");
});

test("permissions project: a learner completing it passes every task and it survives a reload", () => {
  let state = run(["ls -ld /srv/finance"], permsStart()).state;
  assert.deepEqual(permsStatus(state), [true, false, false, false, false, false]);
  state = run(["sudo chgrp -R finance /srv/finance"], state).state;
  assert.deepEqual(permsStatus(state), [true, true, false, false, false, false]);
  state = run(["sudo find /srv/finance -type d -exec chmod 2770 {} +", "sudo find /srv/finance -type f -exec chmod 660 {} +"], state).state;
  assert.deepEqual(permsStatus(state), [true, true, true, true, false, false]);
  state = run(["sudo -u guest ls /srv/finance"], state).state;
  assert.deepEqual(permsStatus(state), [true, true, true, true, true, false]);
  state = run(["sudo -u ravi touch /srv/finance/test.txt"], state).state;
  assert.equal(permsStatus(state)[5], false, "a test file left behind is not done");
  state = run(["ls -l /srv/finance", "sudo rm /srv/finance/test.txt"], state).state;
  assert.deepEqual(permsStatus(state), [true, true, true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(permsStatus(reloaded), [true, true, true, true, true, true]);
});

test("permissions project: the common mistakes do not count", () => {
  const base = permsStart();
  // chmod 777 opens the folder to everyone.
  assert.equal(permsStatus(run(["sudo chmod -R 777 /srv/finance"], base).state)[2], false);
  // chmod -R 770 makes every file executable and does not set the group.
  const executable = run(["sudo chgrp -R finance /srv/finance", "sudo chmod -R 770 /srv/finance"], base).state;
  assert.equal(permsStatus(executable)[2], false);
  assert.equal(permsStatus(executable)[3], false);
  // A recursive change on /srv takes in the sales folder as well.
  const wide = run(["sudo chgrp -R finance /srv", "sudo chmod -R g+rwX,o-rwx /srv"], base).state;
  assert.equal(permsStatus(wide)[2], false);
  // Giving everything to a finance member takes away the administrator owner.
  assert.equal(permsStatus(run(["sudo chown -R ravi:finance /srv/finance"], base).state)[1], false);
  // Only some files fixed is not done.
  const some = run(["sudo chgrp finance /srv/finance", "sudo chmod 2770 /srv/finance"], base).state;
  assert.deepEqual(permsStatus(some).slice(1, 4), [false, false, true]);
  // Testing as root proves nothing, and neither does a test before the lock-down.
  const asRoot = run(["sudo ls /srv/finance"], run(FIX, base).state).state;
  assert.deepEqual(permsStatus(asRoot).slice(4), [false, false]);
  const early = run(["sudo -u guest ls /srv/finance/nothing-here"], base).state;
  assert.equal(permsStatus(early)[4], false);
  // Without sudo nothing changes.
  const denied = run(["chgrp -R finance /srv/finance", "chmod -R o-rwx /srv/finance"], base);
  assert.deepEqual(permsStatus(denied.state).slice(1, 3), [false, false]);
});

// ---- Module 13: package management -------------------------------------------------------------

const pkgProject = findLinuxProject("linux-administration", "package-management", "install-and-maintain-the-web-stack");
const pkgStart = () => startingMachine(pkgProject);
const pkgStatus = (state: MachineState) => pkgProject!.tasks.map((task) => task.check(state));
const PKG_DONE = [
  "sudo apt update",
  "sudo apt install nginx prometheus-node-exporter",
  "sudo apt purge apache2",
  "sudo apt autoremove",
  "dpkg-query -W -f='${Package} ${Version}\\n' nginx nginx-common prometheus-node-exporter > installed-packages.txt",
];

test("apt: nothing is found before apt update, and only root can change packages", () => {
  const base = pkgStart();
  assert.equal(run(["sudo apt install nginx"], base).out, "E: Unable to locate package nginx\n");
  assert.equal(run(["sudo apt install nginx"], base).code, 100);
  assert.match(out("apt update", base), /Permission denied[\s\S]*Unable to lock directory \/var\/lib\/apt\/lists\//);
  const updated = run(["sudo apt update"], base);
  assert.match(updated.out, /Get:1 http:\/\/security\.ubuntu\.com\/ubuntu noble-security InRelease/);
  assert.match(updated.out, /1 package can be upgraded\. Run 'apt list --upgradable' to see it\./);
  assert.match(run(["apt install nginx"], updated.state).out, /Could not open lock file \/var\/lib\/dpkg\/lock-frontend/);
  assert.equal(run(["apt install nginx"], updated.state).code, 100);
  // A second update finds the index current.
  assert.match(out("sudo apt update", updated.state), /^Hit:1 /);
});

test("apt install: dependencies, simulation, and the second run", () => {
  const updated = run(["sudo apt update"], pkgStart()).state;
  const plan = out("sudo apt install -s nginx", updated);
  assert.match(plan, /The following additional packages will be installed:\n  nginx-common\n/);
  assert.match(plan, /The following NEW packages will be installed:\n  nginx nginx-common\n/);
  assert.match(plan, /Inst nginx-common \(1\.24\.0-2ubuntu7\.1/);
  // A simulation changes nothing.
  assert.match(out("dpkg -l nginx", run(["sudo apt install -s nginx"], updated).state), /no packages found/);
  const installed = run(["sudo apt install -y nginx"], updated);
  assert.doesNotMatch(installed.out, /Do you want to continue/);
  assert.match(installed.out, /Setting up nginx-common \(1\.24\.0-2ubuntu7\.1\) \.\.\./);
  assert.equal(out("cat /etc/nginx/nginx.conf", installed.state).startsWith("user www-data;"), true);
  assert.match(out("sudo apt install nginx", installed.state), /nginx is already the newest version \(1\.24\.0-2ubuntu7\.1\)\./);
  assert.match(out("sudo apt install nosuchthing", installed.state), /^E: Unable to locate package nosuchthing\n$/);
  // Installing nginx marks nginx-common as automatic and nginx as manual.
  assert.equal(out("apt-mark showmanual | grep -c nginx", installed.state), "1\n");
  assert.match(out("apt list --installed nginx*", installed.state), /nginx-common\/noble-updates 1\.24\.0-2ubuntu7\.1 all \[installed,automatic\]/);
});

test("apt remove keeps configuration, purge deletes it, autoremove takes the helpers", () => {
  const base = run(["sudo apt update"], pkgStart()).state;
  assert.equal(out("ls /etc/apache2", base).includes("apache2.conf"), true);
  const removed = run(["sudo apt remove apache2"], base);
  assert.match(removed.out, /The following packages were automatically installed and are no longer required:\n  apache2-bin apache2-data apache2-utils\nUse 'sudo apt autoremove' to remove them\./);
  assert.match(out("dpkg -l apache2", removed.state), /^rc  apache2 /m);
  assert.equal(out("ls /etc/apache2", removed.state).includes("apache2.conf"), true);
  const purged = run(["sudo apt purge apache2"], removed.state);
  assert.match(purged.out, /Purging configuration files for apache2/);
  assert.equal(out("ls /etc/apache2", purged.state), "ls: cannot access '/etc/apache2': No such file or directory\n");
  assert.equal(out("dpkg -l apache2", purged.state), "dpkg-query: no packages found matching apache2\n");
  // Nothing is orphaned until the parent goes.
  assert.match(out("sudo apt autoremove", base), /0 to remove/);
  const tidy = run(["sudo apt autoremove"], purged.state);
  assert.match(tidy.out, /The following packages will be REMOVED:\n  apache2-bin apache2-data apache2-utils\n/);
  assert.match(out("dpkg -l 'apache2*'", tidy.state), /no packages found/);
  // Packages the system needs cannot be removed.
  assert.match(out("sudo apt remove sudo", base), /essential/);
});

test("dpkg and dpkg-query answer the questions the lesson asks", () => {
  const state = run(["sudo apt update", "sudo apt install -y nginx"], pkgStart()).state;
  assert.equal(out("dpkg -S /usr/sbin/nginx", state), "nginx: /usr/sbin/nginx\n");
  assert.equal(out("dpkg -S /etc/nginx/nginx.conf", state), "nginx-common: /etc/nginx/nginx.conf\n");
  assert.equal(run(["dpkg -S /etc/hostname"], state).code, 1);
  assert.match(out("dpkg -L nginx", state), /^\/\.\n\/usr\n\/usr\/lib\n/);
  assert.match(out("dpkg -L nginx", state), /\/usr\/sbin\/nginx\n/);
  assert.equal(out("dpkg -L nosuchthing", state), "dpkg-query: package 'nosuchthing' is not installed\nUse dpkg --info (= dpkg-deb --info) to examine archive files.\n");
  assert.equal(out("dpkg-query -W -f='${Package} ${Version}\\n' nginx", state), "nginx 1.24.0-2ubuntu7.1\n");
  assert.equal(out("dpkg-query -W nginx", state), "nginx\t1.24.0-2ubuntu7.1\n");
  assert.match(out("dpkg -l nginx", state), /^ii  nginx +1\.24\.0-2ubuntu7\.1 +amd64 +small, powerful, scalable web\/proxy server$/m);
  const policy = out("apt-cache policy nginx", state);
  assert.match(policy, /Installed: 1\.24\.0-2ubuntu7\.1\n  Candidate: 1\.24\.0-2ubuntu7\.1\n/);
  assert.match(out("apt-cache policy nginx", run(["sudo apt update"], pkgStart()).state), /Installed: \(none\)/);
  assert.match(out("apt show nginx", state), /^Package: nginx\nVersion: 1\.24\.0-2ubuntu7\.1\n/);
  assert.match(out("apt search nginx", state), /nginx\/noble-updates 1\.24\.0-2ubuntu7\.1 amd64 \[installed\]\n  small, powerful/);
  assert.match(out("apt depends nginx", state), /^nginx\n  Depends: nginx-common\n$/);
  assert.match(out("which apt dpkg", state), /\/usr\/bin\/apt\n\/usr\/bin\/dpkg\n/);
});

test("apt-mark hold keeps a package from upgrading", () => {
  const base = run(["sudo apt update"], pkgStart()).state;
  assert.match(out("apt list --upgradable", base), /openssh-server\/noble-updates,noble-security 1:9\.6p1-3ubuntu13\.7 amd64 \[upgradable from: 1:9\.6p1-3ubuntu13\.5\]/);
  const held = run(["sudo apt-mark hold openssh-server"], base);
  assert.equal(held.out, "openssh-server set on hold.\n");
  assert.equal(out("apt-mark showhold", held.state), "openssh-server\n");
  assert.match(out("apt list --upgradable", held.state), /^Listing\.\.\. Done\n$/);
  assert.match(out("dpkg -l openssh-server", held.state), /^hi  openssh-server/m);
  assert.match(out("sudo apt upgrade", held.state), /0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded\./);
  const released = run(["sudo apt-mark unhold openssh-server", "sudo apt upgrade -y"], held.state);
  assert.match(released.out, /1 upgraded/);
  assert.match(out("dpkg -l openssh-server", released.state), /1:9\.6p1-3ubuntu13\.7/);
  assert.match(out("apt-mark hold nginx", base), /Permission denied/);
});

test("web stack project: starts with Apache and nothing done", () => {
  const base = pkgStart();
  assert.deepEqual(pkgStatus(base), [false, false, false, false]);
  assert.equal(pkgProject!.ticket.id, "REQ-3013");
  assert.equal(out("dpkg -l apache2", base).includes("ii  apache2"), true);
});

test("web stack project: a learner completing it passes every task and it survives a reload", () => {
  const done = run(PKG_DONE, pkgStart()).state;
  assert.deepEqual(pkgStatus(done), [true, true, true, true]);
  assert.equal(out("cat installed-packages.txt", done), "nginx 1.24.0-2ubuntu7.1\nnginx-common 1.24.0-2ubuntu7.1\nprometheus-node-exporter 1.7.0-1ubuntu0.1\n");
  const reloaded = parseLinux(serializeLinux(done));
  assert.ok(reloaded);
  assert.deepEqual(pkgStatus(reloaded!), [true, true, true, true]);
  // The default dpkg-query output (a tab between name and version) is accepted too.
  const tab = run([...PKG_DONE.slice(0, 4), "dpkg-query -W nginx nginx-common prometheus-node-exporter > installed-packages.txt"], pkgStart()).state;
  assert.equal(pkgStatus(tab)[3], true);
});

test("web stack project: the common mistakes do not count", () => {
  const base = pkgStart();
  // Installing without updating fails; updating alone installs nothing.
  assert.deepEqual(pkgStatus(run(["sudo apt install nginx"], base).state), [false, false, false, false]);
  assert.deepEqual(pkgStatus(run(["sudo apt update"], base).state), [true, false, false, false]);
  // Without sudo nothing changes, even apt update.
  assert.deepEqual(pkgStatus(run(["apt update", "apt install nginx", "apt purge apache2"], base).state), [false, false, false, false]);
  // remove alone leaves the configuration; purge alone leaves the helpers.
  const stack = ["sudo apt update", "sudo apt install -y nginx prometheus-node-exporter"];
  assert.equal(pkgStatus(run([...stack, "sudo apt remove -y apache2", "sudo apt autoremove -y"], base).state)[2], false);
  assert.equal(pkgStatus(run([...stack, "sudo apt purge -y apache2"], base).state)[2], false);
  assert.equal(pkgStatus(run([...stack, "sudo apt purge -y apache2", "sudo apt autoremove -y"], base).state)[2], true);
  assert.equal(pkgStatus(run([...stack, "sudo apt remove -y --purge apache2", "sudo apt autoremove -y"], base).state)[2], true);
  // Removing nginx to "tidy up" breaks the install.
  const broken = run([...stack, "sudo apt purge -y apache2 nginx", "sudo apt autoremove -y"], base).state;
  assert.equal(pkgStatus(broken)[1], false);
  // Installing only nginx is not enough, and the list must name exactly the three packages with the right versions.
  assert.equal(pkgStatus(run(["sudo apt update", "sudo apt install -y nginx"], base).state)[1], false);
  const list = (line: string) => pkgStatus(run([...stack, line], base).state)[3];
  assert.equal(list("dpkg-query -W nginx > installed-packages.txt"), false);
  assert.equal(list("dpkg-query -W nginx nginx-common prometheus-node-exporter bash > installed-packages.txt"), false);
  assert.equal(list("echo 'nginx latest' > installed-packages.txt"), false);
  assert.equal(list("dpkg -l 'nginx*' 'prometheus-node-exporter' > installed-packages.txt"), true);
});

// ---- Module 12: sudo and privilege management --------------------------------------------------

const sudoProject = findLinuxProject("linux-administration", "sudo-and-privilege-management", "delegate-limited-admin-rights-to-support-staff");
const sudoStart = () => startingMachine(sudoProject);
const sudoStatus = (state: MachineState) => sudoProject!.tasks.map((task) => task.check(state));
const RULE = "Cmnd_Alias WEB_RESTART = /usr/bin/systemctl restart nginx, \\<CR>/usr/bin/journalctl -u nginx --no-pager<CR>%support ALL=(root) WEB_RESTART<CR>";
/** Writes a drop-in file through visudo the way the lesson does: open, type, save, leave. */
const visudoWrite = (state: MachineState, name: string, text: string) => {
  const opened = run([`sudo visudo -f /etc/sudoers.d/${name}`], state).state;
  return keys(opened, `${text}<C-o><CR><C-x>`);
};
const SUDO_FIXED = () => visudoWrite(sudoStart(), "support", RULE);

test("the default sudoers file: root and the sudo group, drop-ins included", () => {
  const base = createMachine();
  assert.equal(out("cat /etc/sudoers"), "cat: /etc/sudoers: Permission denied\n");
  assert.match(out("sudo grep -v '^#' /etc/sudoers | grep -v '^$'", base), /^Defaults\tenv_reset\n/);
  assert.match(out("sudo grep sudo /etc/sudoers", base), /%sudo\tALL=\(ALL:ALL\) ALL/);
  assert.match(out("ls -l /etc/sudoers", base), /^-r--r----- 1 root +root +\d+ Dec 16 08:30 \/etc\/sudoers\n$/);
  assert.match(out("sudo ls -l /etc/sudoers /etc/sudoers.d", base), /-r--r----- 1 root +root .* \/etc\/sudoers\n/);
  assert.equal(out("sudo visudo -c", base), "/etc/sudoers: parsed OK\n/etc/sudoers.d/README: parsed OK\n");
  assert.equal(out("visudo -c", base), "visudo: /etc/sudoers: Permission denied\n");
  assert.equal(out("sudo -l", base), "Matching Defaults entries for student on lab01:\n    env_reset, mail_badpass, secure_path=/usr/local/sbin\\:/usr/local/bin\\:/usr/sbin\\:/usr/bin\\:/sbin\\:/bin\\:/snap/bin, use_pty\n\nUser student may run the following commands on lab01:\n    (ALL : ALL) ALL\n");
});

test("a machine saved before the sudo module still lets an administrator use sudo", () => {
  const old = createMachine();
  for (const path of ["/etc/sudoers", "/etc/sudoers.d", "/etc/sudoers.d/README"]) delete old.nodes[path];
  const loaded = parseLinux(serializeLinux(old))!;
  assert.equal(out("sudo whoami", loaded), "root\n");
});

test("sudo refuses users who are not in sudoers and logs it", () => {
  const base = sudoStart();
  const as = (line: string, state = base) => run([`sudo -u guest ${line}`], state);
  // guest has no sudo rights at all.
  const refused = run(["sudo -u guest sudo ls /root"], base);
  assert.equal(refused.out, "guest is not in the sudoers file.\n");
  assert.equal(refused.code, 1);
  assert.match(out("grep 'sudo:' /var/log/auth.log", refused.state), /sudo: {5}guest : user NOT in sudoers ; TTY=pts\/0 ; PWD=\/home\/student ; USER=root ; COMMAND=\/usr\/bin\/ls \/root\n/);
  assert.equal(out("sudo -u guest sudo -l", base), "User guest is not allowed to run sudo on lab01.\n");
  void as;
});

test("visudo: refuses a broken file, installs a good one with mode 0440", () => {
  const base = sudoStart();
  const opened = run(["sudo visudo -f /etc/sudoers.d/support"], base).state;
  assert.equal(opened.editor?.visudo, true);
  assert.equal(opened.editor?.asUser, "root");
  // A rule with a relative command is a syntax error, and nothing is installed.
  const broken = keys(opened, "%support ALL=(root) systemctl restart nginx<C-o><CR>");
  assert.match(broken.editor!.message, /syntax error near line 1; not installed/);
  assert.equal(broken.nodes["/etc/sudoers.d/support"], undefined);
  // A rule that uses an alias nobody defined is refused as well.
  const alias = keys(opened, "%support ALL=(root) WEB<C-o><CR>");
  assert.match(alias.editor!.message, /Alias "WEB" referenced but not defined, line 1/);
  // A good file is written, and visudo makes it 0440 root:root.
  const good = SUDO_FIXED();
  assert.equal(good.editor, undefined);
  assert.match(out("sudo ls -l /etc/sudoers.d/support", good), /^-r--r----- 1 root +root /);
  assert.equal(out("sudo visudo -c", good), "/etc/sudoers: parsed OK\n/etc/sudoers.d/README: parsed OK\n/etc/sudoers.d/support: parsed OK\n");
  // Without sudo the editor is not allowed to open the file.
  assert.equal(out("visudo -f /etc/sudoers.d/x", good), "visudo: /etc/sudoers.d/x: Permission denied\n");
});

test("sudo -l -U lists a user's rights and the last matching rule wins", () => {
  const good = SUDO_FIXED();
  assert.equal(out("sudo -l -U dana", good), "Matching Defaults entries for dana on lab01:\n    env_reset, mail_badpass, secure_path=/usr/local/sbin\\:/usr/local/bin\\:/usr/sbin\\:/usr/bin\\:/sbin\\:/bin\\:/snap/bin, use_pty\n\nUser dana may run the following commands on lab01:\n    (root) /usr/bin/systemctl restart nginx, /usr/bin/journalctl -u nginx --no-pager\n");
  assert.equal(out("sudo -l -U guest", good), "User guest is not allowed to run sudo on lab01.\n");
  assert.equal(out("sudo -l -U dana /usr/bin/systemctl restart nginx", good), "/usr/bin/systemctl restart nginx\n");
  assert.equal(run(["sudo -l -U dana /usr/bin/systemctl restart ssh"], good).code, 1);
  // A broad rule placed after the restricted one overrides it, because the last match wins.
  const wide = visudoWrite(good, "zz-wide", "%support ALL=(ALL) ALL<CR>");
  assert.match(out("sudo -l -U omar", wide), /\(ALL\) ALL\n$/);
  assert.equal(run(["sudo -l -U dana /usr/bin/systemctl restart ssh"], wide).code, 0);
  // A file name with a dot is ignored by sudo.
  const dotted = visudoWrite(sudoStart(), "support.conf", RULE);
  assert.equal(out("sudo -l -U dana", dotted), "User dana is not allowed to run sudo on lab01.\n");
  assert.equal(out("sudo visudo -c", dotted), "/etc/sudoers: parsed OK\n/etc/sudoers.d/README: parsed OK\n");
});

test("su and exit: root switches to a user, sudo -i opens a root shell", () => {
  const base = sudoStart();
  const asDana = run(["sudo su - dana"], base).state;
  assert.equal(prompt(asDana), "dana@lab01:~$");
  assert.equal(out("whoami", asDana), "dana\n");
  assert.equal(out("pwd", asDana), "/home/dana\n");
  assert.equal(prompt(run(["exit"], asDana).state), "student@lab01:~$");
  // A non-root user cannot su without a password.
  const failed = run(["su - dana"], base);
  assert.equal(failed.out, "su: Authentication failure\n");
  assert.equal(failed.code, 1);
  assert.equal(out("sudo su - nobody1", base), "su: user nobody1 does not exist or the user entry does not contain all the required fields\n");
  assert.equal(out("sudo su - sshd", base), "This account is currently not available.\n");
  const root = run(["sudo -i"], base).state;
  assert.equal(prompt(root), "root@lab01:~#");
  assert.equal(out("pwd", root), "/root\n");
  assert.equal(prompt(run(["exit"], root).state), "student@lab01:~$");
});

test("a support member can run only the delegated commands, and every attempt is logged", () => {
  const good = SUDO_FIXED();
  const dana = run(["sudo su - dana"], good).state;
  assert.equal(out("sudo -l", dana).includes("(root) /usr/bin/systemctl restart nginx"), true);
  const restarted = run(["sudo systemctl restart nginx"], dana);
  assert.equal(restarted.out, "");
  assert.equal(restarted.code, 0);
  const refused = run(["sudo systemctl restart ssh"], restarted.state);
  assert.equal(refused.out, "Sorry, user dana is not allowed to execute '/usr/bin/systemctl restart ssh' as root on lab01.\n");
  assert.equal(refused.code, 1);
  assert.equal(run(["sudo systemctl stop nginx"], restarted.state).code, 1);
  assert.equal(run(["sudo cat /etc/shadow"], restarted.state).code, 1);
  assert.equal(run(["sudo -u student id"], restarted.state).code, 1);
  // Without sudo the service cannot be restarted.
  assert.equal(out("systemctl restart nginx", dana), "Failed to restart nginx.service: Interactive authentication required.\nSee system logs and 'systemctl status nginx.service' for details.\n");
  assert.equal(out("sudo journalctl -u nginx --no-pager", restarted.state).includes("Started nginx.service"), true);
  const student = run(["exit"], refused.state).state;
  const log = out("cat /var/log/auth.log", student);
  assert.match(log, /sudo: {5}dana : TTY=pts\/0 ; PWD=\/home\/dana ; USER=root ; COMMAND=\/usr\/bin\/systemctl restart nginx\n/);
  assert.match(log, /sudo: {5}dana : command not allowed ; TTY=pts\/0 ; PWD=\/home\/dana ; USER=root ; COMMAND=\/usr\/bin\/systemctl restart ssh\n/);
  assert.match(log, /pam_unix\(sudo:session\): session opened for user root\(uid=0\) by dana\(uid=1001\)\n/);
  // dana is not in adm, so the log is not hers to read, and journalctl says why.
  assert.equal(out("cat /var/log/auth.log", dana), "cat: /var/log/auth.log: Permission denied\n");
  assert.match(out("journalctl _COMM=sudo --no-pager", dana), /^Hint: You are currently not seeing messages from other users and the system\./);
  // The student reads it through the journal in the journal's own format.
  assert.match(out("journalctl _COMM=sudo --no-pager", student), /^Dec 16 08:\d\d:\d\d lab01 sudo\[\d+\]: {5}dana : TTY=pts\/0 ; /m);
  assert.equal(out("sudo -u guest sudo systemctl restart nginx", good), "guest is not in the sudoers file.\n");
});

test("the delegation project is completed by the real steps, and not by shortcuts", () => {
  const base = sudoStart();
  assert.deepEqual(sudoStatus(base), [false, false, false, false]);
  const reviewed = run(["sudo -l"], base).state;
  assert.deepEqual(sudoStatus(reviewed), [true, false, false, false]);
  const good = visudoWrite(reviewed, "support", RULE);
  assert.deepEqual(sudoStatus(good), [true, true, false, false]);
  const tested = run(["sudo -u dana sudo systemctl restart nginx", "sudo -u dana sudo systemctl restart ssh"], good).state;
  assert.deepEqual(sudoStatus(tested), [true, true, true, false]);
  const done = run(["sudo grep 'sudo:' /var/log/auth.log | tail -5"], tested).state;
  assert.deepEqual(sudoStatus(done), [true, true, true, true]);
  // The state survives a reload.
  const reloaded = parseLinux(serializeLinux(done))!;
  assert.deepEqual(sudoStatus(reloaded), [true, true, true, true]);
});

test("the delegation project rejects the common mistakes", () => {
  const base = run(["sudo -l"], sudoStart()).state;
  // Giving the group ALL, or a wildcard, is not "only the named commands".
  assert.equal(sudoStatus(visudoWrite(base, "support", "%support ALL=(ALL) ALL<CR>"))[1], false);
  assert.equal(sudoStatus(visudoWrite(base, "support", "%support ALL=(root) /usr/bin/systemctl *<CR>"))[1], false);
  assert.equal(sudoStatus(visudoWrite(base, "support", "%support ALL=(root) /usr/bin/systemctl restart nginx<CR>"))[1], false);
  // Editors and pagers hand out a root shell.
  assert.equal(sudoStatus(visudoWrite(base, "support", `${RULE}%support ALL=(root) /usr/bin/less<CR>`))[1], false);
  // A rule for a user name instead of the group does not reach omar.
  assert.equal(sudoStatus(visudoWrite(base, "support", RULE.replace("%support", "dana")))[1], false);
  // A drop-in file with a dot in its name is ignored, so the rule does not exist.
  assert.equal(sudoStatus(visudoWrite(base, "support.conf", RULE))[1], false);
  // Editing /etc/sudoers itself instead of using a drop-in file fails the ticket.
  const direct = run(["sudo sh -c 'echo \"%support ALL=(root) /usr/bin/systemctl restart nginx\" >> /etc/sudoers'"], base).state;
  assert.equal(sudoStatus(direct)[1], false);
  // A wrong mode on the drop-in file is caught.
  const loose = run(["sudo chmod 644 /etc/sudoers.d/support"], visudoWrite(base, "support", RULE)).state;
  assert.equal(sudoStatus(loose)[1], false);
  assert.match(out("sudo visudo -c", loose), /visudo: \/etc\/sudoers\.d\/support: bad permissions, should be mode 0440\n/);
  // Testing as the administrator proves nothing: only a support member's attempts count.
  const asAdmin = run(["sudo systemctl restart nginx", "sudo systemctl restart ssh"], visudoWrite(base, "support", RULE)).state;
  assert.equal(sudoStatus(asAdmin)[2], false);
  // Reading the log before any refused attempt does not complete the last task.
  assert.equal(sudoStatus(run(["sudo grep 'sudo:' /var/log/auth.log"], base).state)[3], false);
});

test("systemctl: status, restart and permissions", () => {
  const base = sudoStart();
  assert.match(out("systemctl status nginx --no-pager", base), /^● nginx\.service - A high performance web server and a reverse proxy server\n[^]*\n {5}Active: active \(running\) since /);
  assert.match(out("systemctl status nginx --no-pager", base), /Main PID: 1206 \(nginx\)/);
  assert.equal(out("systemctl status nope", base), "Unit nope.service could not be found.\n");
  assert.equal(run(["systemctl status nope"], base).code, 4);
  assert.equal(out("sudo systemctl restart nope", base), "Failed to restart nope.service: Unit nope.service not found.\n");
  const stopped = run(["sudo systemctl stop nginx"], base);
  assert.equal(out("systemctl is-active nginx", stopped.state), "inactive\n");
  assert.equal(run(["systemctl is-active nginx"], stopped.state).code, 3);
  assert.match(out("systemctl status nginx", stopped.state), /Active: inactive \(dead\)/);
  assert.equal(out("systemctl is-active nginx", run(["sudo systemctl start nginx"], stopped.state).state), "active\n");
  assert.equal(out("journalctl -u nope --no-pager", base), "-- No entries --\n");
});

// ---- special permissions, umask and ACLs -----------------------------------------------------

const collabProject = findLinuxProject("linux-administration", "special-permissions-umask-and-acls", "build-a-collaboration-folder-with-inheritance");
const collabStart = () => startingMachine(collabProject);
const collabStatus = (state: MachineState) => collabProject!.tasks.map((task) => task.check(state));

test("umask: shows, sets and understands symbolic modes", () => {
  assert.equal(out("umask"), "0022\n");
  assert.equal(out("umask -S"), "u=rwx,g=rx,o=rx\n");
  assert.equal(out("umask -p"), "umask 0022\n");
  const set = run(["umask 077", "umask", "umask -S", "touch a", "mkdir d"]);
  assert.equal(set.state.nodes["/home/student/a"].mode, 0o600);
  assert.equal(set.state.nodes["/home/student/d"].mode, 0o700);
  assert.equal(run(["umask 077", "umask -S"]).out, "u=rwx,g=,o=\n");
  assert.equal(run(["umask 002", "touch a", "mkdir d"]).state.nodes["/home/student/a"].mode, 0o664);
  assert.equal(run(["umask 002", "mkdir d"]).state.nodes["/home/student/d"].mode, 0o775);
  assert.equal(run(["umask 027", "touch a"]).state.nodes["/home/student/a"].mode, 0o640);
  // Symbolic modes name the permissions that stay.
  assert.equal(run(["umask u=rwx,g=rwx,o=", "umask"]).out, "0007\n");
  assert.equal(run(["umask g+w", "umask"]).out, "0002\n");
  assert.equal(run(["umask 089"]).out, "bash: umask: 089: octal number out of range\n");
  assert.equal(run(["umask 999"]).code, 1);
  assert.match(run(["umask u=q"]).out, /invalid symbolic mode/);
  // New files are never executable, whatever the umask.
  assert.equal(run(["umask 000", "touch a"]).state.nodes["/home/student/a"].mode, 0o666);
  // sudo keeps the stricter of the caller's umask and its own 022.
  const loose = run(["umask 002", "sudo touch /srv/root-made"]);
  assert.equal(loose.state.nodes["/srv/root-made"].mode, 0o644);
  assert.equal(loose.state.umask, 0o002, "the shell's umask is back after sudo");
  assert.equal(run(["umask 077", "sudo touch /srv/root-made"]).state.nodes["/srv/root-made"].mode, 0o600);
});

test("setfacl and getfacl: named entries, the mask and ls +", () => {
  let state = collabStart();
  state = run(["touch /tmp/f", "chmod 644 /tmp/f"], state).state;
  assert.equal(out("getfacl /tmp/f", state), "# file: tmp/f\n# owner: student\n# group: student\nuser::rw-\ngroup::r--\nother::r--\n\ngetfacl: Removing leading '/' from absolute path names\n");
  state = run(["setfacl -m u:mei:rw /tmp/f"], state).state;
  assert.equal(state.nodes["/tmp/f"].mode, 0o664, "the group digit becomes the mask");
  assert.match(out("ls -l /tmp/f", state), /^-rw-rw-r--\+ 1 student student/);
  assert.equal(out("getfacl -p /tmp/f", state), "# file: /tmp/f\n# owner: student\n# group: student\nuser::rw-\nuser:mei:rw-\ngroup::r--\nmask::rw-\nother::r--\n\n");
  // Named users can write, others cannot.
  assert.equal(run(["sudo -u mei touch /tmp/f"], state).code, 0);
  assert.equal(run(["sudo -u omar touch /tmp/f"], state).code, 1);
  // chmod g-w lowers the mask and the entry's effective rights show.
  const masked = run(["chmod g-w /tmp/f"], state);
  assert.match(out("getfacl -p /tmp/f", masked.state), /user:mei:rw-\t\t\t#effective:r--\n/);
  assert.match(out("getfacl -p /tmp/f", masked.state), /mask::r--\n/);
  assert.equal(run(["sudo -u mei touch /tmp/f"], masked.state).code, 1);
  // A named group, an explicit mask, and removal.
  const more = run(["setfacl -m g:apollo:rwx,m::rx /tmp/f"], state).state;
  assert.match(out("getfacl -p /tmp/f", more), /user:mei:rw-\t\t\t#effective:r--\ngroup::r--\ngroup:apollo:rwx\t\t#effective:r-x\nmask::r-x\n/);
  const removed = run(["setfacl -x u:mei /tmp/f"], state).state;
  assert.doesNotMatch(out("ls -l /tmp/f", removed), /\+/);
  assert.equal(removed.nodes["/tmp/f"].mode, 0o644);
  assert.equal(run(["setfacl -m u:mei:rw /tmp/f", "setfacl -b /tmp/f"], collabStart()).state.nodes["/tmp/f"], undefined);
  const stripped = run(["touch /tmp/g", "setfacl -m u:mei:rw /tmp/g", "setfacl -b /tmp/g"], collabStart()).state;
  assert.equal(stripped.nodes["/tmp/g"].mode, 0o644);
  assert.doesNotMatch(out("ls -l /tmp/g", stripped), /\+/);
  // Octal and X permissions.
  assert.match(out("getfacl -p /tmp/f", run(["setfacl -m u:omar:6 /tmp/f"], state).state), /user:omar:rw-/);
  // Errors.
  assert.equal(run(["setfacl -m u:nobody-here:rw /tmp/f"], state).out, "setfacl: Option -m: Invalid argument near character 3\n");
  assert.equal(run(["setfacl -m x:mei:rw /tmp/f"], state).out, "setfacl: Option -m: Invalid argument near character 1\n");
  assert.equal(run(["setfacl -m u:mei:rz /tmp/f"], state).out, "setfacl: Option -m: Invalid argument near character 7\n");
  assert.equal(run(["setfacl -m u:mei:rw /tmp/none"], state).out, "setfacl: /tmp/none: No such file or directory\n");
  assert.match(run(["setfacl /tmp/f"], state).out, /^Usage: setfacl/);
  assert.match(run(["setfacl -m u:mei:rw"], state).out, /^Usage: setfacl/);
  assert.equal(run(["sudo -u omar setfacl -m u:omar:rw /tmp/f"], state).out, "setfacl: /tmp/f: Operation not permitted\n");
  assert.equal(run(["setfacl -m d:u:mei:rw /tmp/f"], state).out, "setfacl: /tmp/f: Invalid argument\n");
  assert.equal(run(["getfacl /tmp/none"], state).out, "getfacl: /tmp/none: No such file or directory\n");
});

test("default ACLs are inherited and replace the umask", () => {
  let state = run(["sudo mkdir /srv/shared", "sudo chgrp apollo /srv/shared", "sudo chmod 2770 /srv/shared", "sudo setfacl -m d:g:apollo:rwx /srv/shared"], collabStart()).state;
  assert.equal(out("getfacl -p /srv/shared", state), "# file: /srv/shared\n# owner: root\n# group: apollo\n# flags: -s-\nuser::rwx\ngroup::rwx\nother::---\ndefault:user::rwx\ndefault:group::rwx\ndefault:group:apollo:rwx\ndefault:mask::rwx\ndefault:other::---\n\n");
  assert.match(out("ls -ld /srv/shared", state), /^drwxrws---\+ 2 root\s+apollo/);
  state = run(["sudo -u mei touch /srv/shared/a.txt", "sudo -u mei mkdir /srv/shared/sub", "sudo -u mei touch /srv/shared/sub/b.txt"], state).state;
  // Mei's umask would be 022 under sudo; the default ACL gives the group write anyway.
  assert.equal(state.nodes["/srv/shared/a.txt"].mode, 0o660);
  assert.equal(state.nodes["/srv/shared/a.txt"].group, "apollo");
  assert.equal(state.nodes["/srv/shared/sub"].mode & 0o7777, 0o2770);
  assert.equal(state.nodes["/srv/shared/sub/b.txt"].group, "apollo");
  assert.match(out("sudo ls -l /srv/shared", state), /-rw-rw----\+ 1 mei\s+apollo/);
  assert.match(out("sudo getfacl -p /srv/shared/sub", state), /default:group:apollo:rwx/);
  assert.doesNotMatch(out("sudo getfacl -p /srv/shared/a.txt", state), /default:/);
  assert.equal(run(["sudo -u omar touch /srv/shared/a.txt"], state).code, 0);
  assert.equal(run(["sudo -u kai ls /srv/shared"], state).out, "ls: cannot open directory '/srv/shared': Permission denied\n");
  // -k removes the default; -b removes everything.
  const noDefault = run(["sudo setfacl -k /srv/shared"], state).state;
  assert.doesNotMatch(out("ls -ld /srv/shared", noDefault), /\+/);
  assert.equal(run(["sudo -u mei touch /srv/shared/c.txt"], noDefault).state.nodes["/srv/shared/c.txt"].mode, 0o644);
  // With only the setgid bit, new files take the group but the umask still limits them.
  const plain = run(["sudo mkdir /srv/p", "sudo chgrp apollo /srv/p", "sudo chmod 2770 /srv/p", "sudo -u mei touch /srv/p/x"], collabStart()).state;
  assert.equal(plain.nodes["/srv/p/x"].group, "apollo");
  assert.equal(plain.nodes["/srv/p/x"].mode, 0o644);
  // cp inherits too; cp -a keeps the source's ACL.
  const copied = run(["touch /tmp/s", "sudo cp /tmp/s /srv/shared/s"], state).state;
  assert.equal(copied.nodes["/srv/shared/s"].mode, 0o640, "cp asks for the source mode, 644, and the default ACL trims it");
  // Recursive entries reach everything below.
  const recursive = run(["sudo setfacl -R -m g:apollo:rX /srv/finance-none"], state);
  assert.equal(recursive.code, 1);
  // getfacl -R walks the tree.
  assert.equal([...out("sudo getfacl -pR /srv/shared", state).matchAll(/# file:/g)].length, 4);
});

test("find: -xdev and -ls, with setuid and setgid modes", () => {
  const state = collabStart();
  assert.equal(out("find /usr/bin -xdev -type f -perm -4000", state), "/usr/bin/chfn\n/usr/bin/chsh\n/usr/bin/gpasswd\n/usr/bin/mount\n/usr/bin/newgrp\n/usr/bin/passwd\n/usr/bin/su\n/usr/bin/sudo\n/usr/bin/umount\n");
  assert.equal(out("find /tmp /var/www -type f -perm /6000", state), "/tmp/.cache-sync\n/var/www/html/uploads/.thumbs\n");
  assert.match(out("find /usr/bin/passwd -ls", state), /^\s*\d+\s+\d+ -rwsr-xr-x\s+1 root\s+root\s+4 Dec 16 08:30 \/usr\/bin\/passwd\n$/);
  assert.equal(out("stat -c '%A %a' /usr/bin/passwd", state), "-rwsr-xr-x 4755\n");
  // chmod u+s and a capital S.
  const marked = run(["touch f", "chmod 644 f", "chmod u+s f"]);
  assert.match(out("ls -l f", marked.state), /^-rwSr--r--/);
  assert.equal(out("ls -ld /tmp", collabStart()).slice(0, 10), "drwxrwxrwx", "the stock /tmp of this lab stays as it was");
});

test("collaboration project: starts open with nothing done", () => {
  assert.ok(collabProject);
  const state = collabStart();
  assert.equal(collabProject.ticket.id, "REQ-3011");
  assert.deepEqual(collabStatus(state), [false, false, false, false, false, false, false]);
  assert.equal(out("getent group apollo", state), "apollo:x:2003:mei,omar\n");
  assert.equal(out("stat -c '%A %U:%G' /srv/apollo", state), "drwxr-xr-x student:student\n");
});

test("collaboration project: a learner completing it passes every task and it survives a reload", () => {
  let state = run(["sudo chgrp -R apollo /srv/apollo", "sudo chmod 770 /srv/apollo"], collabStart()).state;
  assert.deepEqual(collabStatus(state).slice(0, 2), [true, false]);
  state = run(["sudo chmod g+s /srv/apollo"], state).state;
  assert.deepEqual(collabStatus(state).slice(0, 2), [true, true]);
  // The umask: the shell command alone is not saved for new sessions.
  state = run(["umask 002"], state).state;
  assert.equal(collabStatus(state)[2], false);
  state = run(["echo 'umask 002' >> ~/.bashrc"], state).state;
  assert.equal(collabStatus(state)[2], true);
  // The default ACL, then the existing files.
  state = run(["sudo setfacl -m d:g:apollo:rwx /srv/apollo"], state).state;
  assert.equal(collabStatus(state)[3], true);
  assert.equal(collabStatus(state)[4], false, "existing files are still student-only");
  state = run(["sudo chmod -R g+rwX,o-rwx /srv/apollo"], state).state;
  assert.equal(collabStatus(state)[4], true);
  // The two-user test.
  state = run(["sudo -u mei touch /srv/apollo/draft.txt"], state).state;
  assert.equal(collabStatus(state)[5], false, "a test file left behind and no second user");
  state = run(["sudo -u omar touch /srv/apollo/draft.txt", "ls -l /srv/apollo"], state).state;
  assert.equal(collabStatus(state)[5], false, "the test file is still there");
  state = run(["sudo rm /srv/apollo/draft.txt"], state).state;
  assert.equal(collabStatus(state)[5], true);
  // The audit.
  state = run(["sudo find / -xdev -type f -perm -4000 2>/dev/null"], state).state;
  assert.equal(collabStatus(state)[6], false);
  state = run(["sudo chmod u-s /var/www/html/uploads/.thumbs /tmp/.cache-sync"], state).state;
  assert.deepEqual(collabStatus(state), [true, true, true, true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(collabStatus(reloaded), [true, true, true, true, true, true, true]);
  assert.equal(out("getfacl -p /srv/apollo", reloaded).includes("default:group:apollo:rwx"), true);
  assert.equal(reloaded.umask, state.umask);
});

test("collaboration project: relative paths and the ACL route work too", () => {
  let state = run(["sudo chgrp -R apollo /srv/apollo", "sudo chmod 2770 /srv/apollo", "sudo setfacl -R -m g:apollo:rwX /srv/apollo", "sudo setfacl -d -m g:apollo:rwx /srv/apollo", "sudo chmod -R o-rwx /srv/apollo"], collabStart()).state;
  assert.deepEqual(collabStatus(state).slice(0, 5), [true, true, false, true, true]);
  state = run(["cd /srv/apollo", "sudo -u omar mkdir notes", "sudo -u mei touch notes"], state).state;
  assert.equal(collabStatus(state)[5], false, "the folder is still there");
  state = run(["sudo rmdir notes"], state).state;
  assert.equal(collabStatus(state)[5], true);
  assert.equal(run(["umask 002 # team"], state).code, 0);
  // login.defs works for the umask too.
  const defs = structuredClone(state);
  const loginDefs = defs.nodes["/etc/login.defs"];
  assert.ok(loginDefs?.type === "file");
  loginDefs.content = loginDefs.content.replace("UMASK\t\t022", "UMASK\t\t002");
  assert.equal(collabStatus(defs)[2], true);
});

test("collaboration project: the common mistakes do not count", () => {
  const base = collabStart();
  // chmod 777 opens the folder to everyone.
  assert.deepEqual(collabStatus(run(["sudo chgrp apollo /srv/apollo", "sudo chmod 2777 /srv/apollo"], base).state).slice(0, 2), [false, true]);
  // A default ACL set before closing the folder to others copies the open "other" entry.
  const early = run(["sudo chgrp -R apollo /srv/apollo", "sudo setfacl -m d:g:apollo:rwx /srv/apollo", "sudo chmod 2770 /srv/apollo"], base).state;
  assert.equal(collabStatus(early)[3], false);
  assert.equal(run(["sudo setfacl -m d:o::--- /srv/apollo"], early).state.nodes["/srv/apollo"].type, "dir");
  // Without the group only the owner can work: new files are student's.
  assert.equal(collabStatus(run(["sudo setfacl -m d:g:apollo:rwx /srv/apollo"], base).state)[3], false);
  // A read-only default does not let members edit.
  const readOnly = run(["sudo chgrp apollo /srv/apollo", "sudo chmod 2770 /srv/apollo", "sudo setfacl -m d:g:apollo:r /srv/apollo"], base).state;
  assert.equal(collabStatus(readOnly)[3], false);
  // A umask that still blocks the group, or only set in the shell, is not saved.
  assert.equal(collabStatus(run(["echo 'umask 077' >> ~/.bashrc"], base).state)[2], false);
  assert.equal(collabStatus(run(["umask 002"], base).state)[2], false);
  assert.equal(collabStatus(base)[2], false, "the stock UMASK 022 does not count");
  // Testing as root, or with one user only, proves nothing.
  const fixed = run(["sudo chgrp -R apollo /srv/apollo", "sudo chmod -R g+rwX,o-rwx /srv/apollo", "sudo chmod g+s /srv/apollo", "sudo setfacl -m d:g:apollo:rwx /srv/apollo"], base).state;
  assert.equal(collabStatus(run(["sudo touch /srv/apollo/x", "sudo rm /srv/apollo/x"], fixed).state)[5], false);
  assert.equal(collabStatus(run(["sudo -u mei touch /srv/apollo/x", "sudo -u mei touch /srv/apollo/x", "sudo rm /srv/apollo/x"], fixed).state)[5], false);
  // The outsider cannot be the second user.
  assert.equal(collabStatus(run(["sudo -u mei touch /srv/apollo/x", "sudo -u kai touch /srv/apollo/x", "sudo rm /srv/apollo/x"], fixed).state)[5], false);
  // Before the folder is fixed a second user is refused, which does not count either.
  assert.equal(collabStatus(run(["sudo -u mei touch /srv/apollo/x", "sudo -u omar touch /srv/apollo/x"], base).state)[5], false);
  // The audit: removing setuid from a standard program, or from nothing, is not done.
  const audited = run(["sudo find / -xdev -type f -perm -4000"], base).state;
  assert.equal(collabStatus(audited)[6], false);
  const broken = run(["sudo chmod u-s /var/www/html/uploads/.thumbs /tmp/.cache-sync /usr/bin/sudo"], audited).state;
  assert.equal(collabStatus(broken)[6], false, "sudo must stay setuid");
  const unsearched = run(["sudo chmod u-s /var/www/html/uploads/.thumbs /tmp/.cache-sync"], base).state;
  assert.equal(collabStatus(unsearched)[6], false, "searching comes first");
  const removed = run(["sudo rm /var/www/html/uploads/.thumbs /tmp/.cache-sync"], audited).state;
  assert.equal(collabStatus(removed)[6], true);
  // Without sudo nothing changes.
  assert.equal(run(["chmod u-s /tmp/.cache-sync"], audited).state.nodes["/tmp/.cache-sync"].mode, 0o4755);
});

// ---- Module 14: processes and job control ---------------------------------------------------

const runaway = findLinuxProject("linux-administration", "processes-and-job-control", "stop-a-runaway-process")!;
const incident = () => startingMachine(runaway);
const incidentStatus = (state: MachineState) => runaway.tasks.map((task) => task.check(state));

test("ps, top and pgrep read the process table the lessons describe", () => {
  assert.match(out("ps"), /^ {4}PID TTY {10}TIME CMD\n {3}2201 pts\/0 {4}00:00:00 bash\n {3}\d+ pts\/0 {4}00:00:00 ps\n$/);
  const aux = out("ps aux");
  assert.match(aux, /^USER {9}PID %CPU %MEM {4}VSZ {3}RSS TTY {6}STAT START {3}TIME COMMAND\n/);
  assert.match(aux, /\nroot {11}1 {2}0\.0 {2}0\.7 {2}22532 13184 \? {8}Ss {3}Dec13 {3}0:02 \/sbin\/init\n/);
  assert.match(out("ps -ef | head -2"), /^UID {10}PID {4}PPID {2}C STIME TTY {10}TIME CMD\nroot {11}1 {7}0 {2}0 Dec13 \? {8}00:00:02 \/sbin\/init\n$/);
  assert.equal(out("ps -o ppid= -p $$").trim(), "2200");
  assert.match(out("ps -o pid,ppid,user,stat,cmd -p $$"), /^ {4}PID {4}PPID USER {5}STAT CMD\n {3}2201 {4}2200 student {2}Ss\+ {2}-bash\n$/);
  assert.equal(out("pgrep sshd"), "702\n2144\n2200\n");
  assert.equal(out("pgrep -a -x nginx").split("\n").length, 4);
  assert.equal(run(["pgrep nothing-here"]).code, 1);
  assert.match(out("top -b -n 1 | head -3"), /^top - 08:30:00 up 3 days, {2}4:12, {2}1 user, {2}load average: 0\.08, 0\.03, 0\.01\nTasks:/);
  assert.match(out("ps -ef --forest | grep 'student@'"), /\\_ sshd: student@pts\/0/);
  assert.match(out("ps -o bogus"), /^error: unknown user-defined format specifier "bogus"/);
});

test("signals: kill follows the rules the lesson teaches", () => {
  const start = run(["sleep 300 &", "sleep 100 &"]);
  assert.equal(start.out, "[2] 3401\n");
  assert.equal(out("jobs", start.state), "[1]-  Running                 sleep 300 &\n[2]+  Running                 sleep 100 &\n");
  assert.match(out("jobs -l", start.state), /^\[1\]- {2}3400 Running {17}sleep 300 &\n/);
  assert.equal(out("echo $!", start.state), "3401\n");
  const killed = run(["kill %1"], start.state);
  assert.equal(killed.out, "[1]-  Terminated              sleep 300\n");
  assert.equal(out("jobs", killed.state), "[2]+  Running                 sleep 100 &\n");
  assert.equal(out("pgrep sleep", killed.state), "3401\n");
  assert.equal(out("kill -l TERM"), "15\n");
  assert.equal(out("kill -l 9"), "KILL\n");
  assert.equal(out("kill -FOO 1"), "bash: kill: FOO: invalid signal specification\n");
  assert.equal(out("kill 99999"), "bash: kill: (99999) - No such process\n");
  assert.equal(out("kill 1"), "bash: kill: (1) - Operation not permitted\n");
  assert.equal(out("kill abc"), "bash: kill: abc: arguments must be process or job IDs\n");
  assert.equal(run(["kill"]).code, 2);
  // sudo may signal anyone, but nobody can kill init.
  assert.equal(run(["sudo kill -9 1"]).code, 0);
  assert.match(out("pgrep -x systemd", run(["sudo kill -9 1"]).state), /^1\n/);
  // Stopped jobs: a stopped process waits, SIGCONT resumes it.
  const stopped = run(["sleep 300 &", "kill -STOP %1"]);
  assert.match(stopped.out, /^\[1\]\+ {2}Stopped {17}sleep 300\n$/);
  assert.match(out("ps -o stat= -p 3400", stopped.state), /^T/);
  assert.equal(out("bg", stopped.state), "[1]+ sleep 300 &\n");
  assert.equal(out("jobs", run(["bg"], stopped.state).state), "[1]+  Running                 sleep 300 &\n");
  assert.equal(out("kill %5", stopped.state), "bash: kill: %5: no such job\n");
  assert.equal(out("fg", createMachine()), "bash: fg: current: no such job\n");
});

test("nice, renice and nohup behave as the lesson says", () => {
  const job = run(["sleep 500 &"]);
  assert.equal(out("renice -n 10 -p 3400", job.state), "3400 (process ID) old priority 0, new priority 10\n");
  const niced = run(["renice -n 10 -p 3400"], job.state);
  assert.match(out("ps -o pid,ni,cmd -p 3400", niced.state), /3400 {2}10 sleep 500/);
  assert.match(out("ps -o stat= -p 3400", niced.state), /^SN/);
  // Ordinary users cannot give a process more priority again, or touch other people's.
  assert.equal(out("renice -n 0 -p 3400", niced.state), "renice: failed to set priority for 3400 (process ID): Permission denied\n");
  assert.equal(out("renice -n 5 -p 906"), "renice: failed to set priority for 906 (process ID): Operation not permitted\n");
  assert.equal(out("renice -n 5 -p 99999"), "renice: failed to get priority for 99999 (process ID): No such process\n");
  assert.match(out("sudo renice -n -5 -p 3400", niced.state), /old priority 10, new priority -5/);
  // nice starts a command at a given value; the default is 10.
  assert.equal(out("nice"), "0\n");
  const bg = run(["nice -n 19 sleep 200 &"]);
  assert.match(out("ps -o ni= -p 3400", bg.state), /19/);
  assert.match(out("nice -n -5 true"), /^nice: cannot set niceness: Permission denied\n/);
  assert.match(out("nohup sleep 100 &"), /^\[1\] 3400\nnohup: ignoring input and appending output to 'nohup.out'\n$/);
  const detached = run(["sleep 100 &", "disown -h %1", "jobs"]);
  assert.equal(detached.out, "");
  assert.equal(out("sleep"), "sleep: missing operand\nTry 'sleep --help' for more information.\n");
});

test("pkill and killall use the same rules as kill", () => {
  const two = run(["sleep 100 &", "sleep 200 &"]);
  assert.equal(run(["pkill sleep"], two.state).code, 0);
  assert.equal(out("pgrep sleep", run(["pkill sleep"], two.state).state), "");
  assert.equal(run(["pkill nothing-here"]).code, 1);
  assert.equal(out("pkill nginx"), "pkill: killing pid 905 failed: Operation not permitted\npkill: killing pid 906 failed: Operation not permitted\npkill: killing pid 907 failed: Operation not permitted\n");
  assert.equal(run(["sudo pkill -HUP nginx"]).code, 0);
  assert.equal(out("killall -9 nothing-here"), "nothing-here: no process found\n");
});

test("Stop a Runaway Process: the table the ticket describes", () => {
  const state = incident();
  const top = out("ps aux --sort=-%cpu | head -3", state);
  assert.match(top, /\nwww-data {4}3142 97\.8 .* R {4}08:25 .* \/usr\/bin\/python3 \/var\/www\/reports\/export_report\.py\n/);
  assert.match(out("ps -o pid,ppid,user,stat,cmd -p 3142", state), /3142 {4}3141 www-data R {4}\/usr\/bin\/python3/);
  assert.match(out("top -b -n 1 | head -8 | tail -1", state), /^ +3142 www-data +20 +0 .* R +97\.8 /);
  assert.match(out("ps -eo pid,stat,cmd | grep defunct", state), /3160 Z/);
  assert.match(out("uptime", state), /load average: 1\.4\d, /);
  assert.match(out("cat /var/www/reports/export_report.py", state), /SIGTERM/);
  assert.equal(out("ls /home/student/bin", state), "archive-logs.sh\n");
});

test("Stop a Runaway Process: a learner completing the project", () => {
  const start = incident();
  assert.deepEqual(incidentStatus(start), [false, false, false, false, false]);
  const found = run(["ps aux --sort=-%cpu | head -5"], start);
  assert.deepEqual(incidentStatus(found.state), [true, false, false, false, false]);
  const owner = run(["ps -o pid,ppid,user,%cpu,cmd -p 3142"], found.state);
  assert.deepEqual(incidentStatus(owner.state), [true, true, false, false, false]);
  // The learner's own account may not signal www-data's process.
  const plain = run(["kill 3142"], owner.state);
  assert.equal(plain.out, "bash: kill: (3142) - Operation not permitted\n");
  const term = run(["sudo kill 3142"], owner.state);
  assert.equal(term.code, 0);
  assert.match(out("pgrep -a python", term.state), /^3142 /);
  assert.equal(incidentStatus(term.state)[2], false);
  const kill = run(["sudo kill -9 3142"], term.state);
  assert.equal(out("pgrep -a python", kill.state), "");
  assert.equal(incidentStatus(kill.state)[2], true);
  assert.match(out("uptime", kill.state), /load average: 0\.[4-9]\d, /);
  const nice = run(["renice -n 15 -p 3151"], kill.state);
  assert.equal(nice.out, "3151 (process ID) old priority 0, new priority 15\n");
  assert.deepEqual(incidentStatus(nice.state), [true, true, true, true, false]);
  const note = run(["echo 'INC-3014: python3 export_report.py PID 3142 owned by www-data. Sent SIGTERM, ignored, then SIGKILL. Reniced archive job to 15.' > incident.txt"], nice.state);
  assert.deepEqual(incidentStatus(note.state), [true, true, true, true, true]);
  // The work survives a reload.
  const reloaded = parseLinux(serializeLinux(note.state))!;
  assert.deepEqual(incidentStatus(reloaded), [true, true, true, true, true]);
  assert.equal(out("ps -o ni= -p 3151", reloaded).trim(), "15");
});

test("Stop a Runaway Process: the mistakes the lessons warn about", () => {
  const start = incident();
  // SIGKILL straight away skips the graceful stop.
  const hasty = run(["sudo kill -9 3142"], start);
  assert.equal(incidentStatus(hasty.state)[2], false);
  // Killing the batch job instead of slowing it down, or stopping a service.
  const wrongJob = run(["kill -9 3151", "sudo kill 3142", "sudo kill -9 3142"], start);
  assert.equal(incidentStatus(wrongJob.state)[2], false);
  assert.equal(incidentStatus(wrongJob.state)[3], false);
  const nginx = run(["sudo kill 3142", "sudo kill -9 3142", "sudo kill -9 905"], start);
  assert.equal(incidentStatus(nginx.state)[2], false);
  // A zombie cannot be killed; the parent has to be dealt with.
  const zombie = run(["sudo kill -9 3160"], start);
  assert.match(out("ps -eo pid,stat,cmd | grep defunct", zombie.state), /3160 Z/);
  // Looking at the process is not the same as seeing its parent: aux has no PPID.
  const aux = run(["ps aux"], start);
  assert.equal(incidentStatus(aux.state)[0], true);
  assert.equal(incidentStatus(aux.state)[1], false);
  // Lowering the priority too little does not count as slowing it down, and the process must exist.
  assert.equal(incidentStatus(run(["renice -n 2 -p 3151"], start).state)[3], false);
  // The note has to say what happened.
  assert.equal(incidentStatus(run(["echo done > incident.txt"], start).state)[4], false);
  // Killing the parent shell script reparents what is left, and a zombie goes away with its parent.
  const parent = run(["sudo kill -9 3151"], start);
  assert.equal(out("ps -eo pid,stat | grep ' Z'", parent.state), "");
});

// ---- Module 15: services with systemd ---------------------------------------------------------

const svcProject = findLinuxProject("linux-administration", "services-with-systemd", "run-an-internal-app-as-a-service");
const svcStart = () => startingMachine(svcProject);
const svcStatus = (state: MachineState) => svcProject!.tasks.map((task) => task.check(state));
const UNIT_PATH = "/etc/systemd/system/inventory.service";
const GOOD_UNIT = ["[Unit]", "Description=Internal inventory web app", "After=network-online.target", "Wants=network-online.target", "", "[Service]", "Type=simple", "User=inventory", "Group=inventory", "WorkingDirectory=/opt/inventory", "ExecStart=/opt/inventory/bin/inventory --port 8080", "Restart=on-failure", "RestartSec=5", "", "[Install]", "WantedBy=multi-user.target"];
const ACCOUNT_CMD = "sudo useradd --system --shell /usr/sbin/nologin --home-dir /opt/inventory inventory";

/** Writes a unit file the way a learner does: sudo nano, type, save, exit. */
function writeUnit(state: MachineState, lines: string[]) {
  let current = run([`sudo nano ${UNIT_PATH}`], state).state;
  current = keys(current, `${lines.join("<CR>")}<CR><C-o><CR><C-x>`);
  assert.equal(current.editor, undefined);
  return current;
}

test("systemd: the server starts with services running, and systemctl reads them", () => {
  const state = createMachine();
  assert.equal(out("systemctl is-active ssh"), "active\n");
  assert.equal(out("systemctl is-enabled ssh"), "enabled\n");
  assert.equal(out("systemctl is-active sshd"), "active\n", "sshd is an alias of ssh on Ubuntu");
  assert.equal(out("systemctl is-enabled systemd-journald"), "static\n");
  assert.equal(out("systemctl is-active nosuch"), "inactive\n");
  assert.equal(run(["systemctl is-active nosuch"]).code, 3);
  assert.equal(out("systemctl is-enabled nosuch"), "Failed to get unit file state for nosuch.service: No such file or directory\n");
  assert.equal(out("systemctl get-default"), "multi-user.target\n");
  assert.match(out("systemctl --version"), /^systemd 255 /);
  assert.match(out("systemctl cat ssh"), /^# \/usr\/lib\/systemd\/system\/ssh\.service\n\[Unit\]\nDescription=OpenBSD Secure Shell server/);
  assert.equal(out("systemctl show -p FragmentPath --value ssh.service"), "/usr/lib/systemd/system/ssh.service\n");
  assert.equal(out("systemctl show -p MainPID --value ssh"), "812\n");
  assert.equal(run(["systemctl cat nosuch"]).out, "No files found for nosuch.service.\n");
  assert.match(out("systemctl status ssh"), /^● ssh\.service - OpenBSD Secure Shell server\n     Loaded: loaded \(\/usr\/lib\/systemd\/system\/ssh\.service; enabled; preset: enabled\)\n     Active: active \(running\)/);
  assert.equal(run(["systemctl status nosuch"]).code, 4);
  assert.equal(out("systemctl status nosuch"), "Unit nosuch.service could not be found.\n");
  assert.equal(out("systemctl --failed"), "  UNIT LOAD ACTIVE SUB DESCRIPTION\n0 loaded units listed.\n");
  assert.match(out("systemctl list-unit-files --type=service --state=enabled"), /^UNIT FILE +STATE +PRESET\ncron\.service +enabled +enabled\n/);
  assert.equal(state.systemd?.active["ssh.service"], "active");
});

test("systemd: changing a service needs root, and start, stop and restart work", () => {
  const denied = run(["systemctl stop cron"]);
  assert.equal(denied.code, 1);
  assert.equal(denied.out, "Failed to stop cron.service: Interactive authentication required.\nSee system logs and 'systemctl status cron.service' for details.\n");
  assert.equal(out("systemctl is-active cron", denied.state), "active\n");
  const stopped = run(["sudo systemctl stop cron"]);
  assert.equal(stopped.out, "");
  assert.equal(out("systemctl is-active cron", stopped.state), "inactive\n");
  assert.match(out("systemctl status cron", stopped.state), /^○ cron\.service[\s\S]*Active: inactive \(dead\)/);
  assert.equal(run(["systemctl status cron"], stopped.state).code, 3);
  const started = run(["sudo systemctl start cron"], stopped.state).state;
  assert.equal(out("systemctl is-active cron", started), "active\n");
  const pid = out("systemctl show -p MainPID --value cron", started);
  const again = run(["sudo systemctl restart cron"], started).state;
  assert.notEqual(out("systemctl show -p MainPID --value cron", again), pid, "a restart gives the service a new process");
  assert.equal(run(["sudo systemctl start nosuch"]).out, "Failed to start nosuch.service: Unit nosuch.service not found.\n");
  assert.equal(run(["sudo systemctl start nosuch"]).code, 5);
  assert.match(run(["sudo systemctl reload cron"]).out, /Job type reload is not applicable for unit cron\.service/);
  assert.equal(run(["sudo systemctl reload ssh"]).code, 0);
  assert.equal(run(["sudo systemctl reload-or-restart cron"]).code, 0);
});

test("systemd: enable, disable and mask are links in /etc/systemd/system", () => {
  const off = run(["sudo systemctl disable --now cups"]);
  assert.equal(off.out, 'Removed "/etc/systemd/system/multi-user.target.wants/cups.service".\n');
  assert.equal(out("systemctl is-enabled cups", off.state), "disabled\n");
  assert.equal(out("systemctl is-active cups", off.state), "inactive\n");
  assert.equal(run(["systemctl is-enabled cups"], off.state).code, 1);
  const on = run(["sudo systemctl enable cups"], off.state);
  assert.equal(on.out, "Created symlink /etc/systemd/system/multi-user.target.wants/cups.service → /usr/lib/systemd/system/cups.service.\n");
  assert.equal(out("systemctl is-active cups", on.state), "inactive\n", "enable alone does not start the service");
  const both = run(["sudo systemctl enable --now cups"], off.state).state;
  assert.equal(out("systemctl is-active cups", both), "active\n");
  const masked = run(["sudo systemctl mask --now cups"]);
  assert.equal(masked.out, "Created symlink /etc/systemd/system/cups.service → /dev/null.\n");
  assert.equal(out("systemctl is-enabled cups", masked.state), "masked\n");
  assert.equal(out("systemctl is-active cups", masked.state), "inactive\n");
  assert.equal(run(["sudo systemctl start cups"], masked.state).out, "Failed to start cups.service: Unit cups.service is masked.\n");
  const unmasked = run(["sudo systemctl unmask cups"], masked.state);
  assert.equal(unmasked.out, 'Removed "/etc/systemd/system/cups.service".\n');
  assert.equal(out("systemctl is-enabled cups", unmasked.state), "enabled\n");
  assert.equal(run(["systemctl enable cups"]).out, "Failed to enable unit: Interactive authentication required.\n");
  assert.equal(run(["sudo systemctl enable nosuch"]).out, "Failed to enable unit: Unit file nosuch.service does not exist.\n");
  assert.match(run(["sudo systemctl enable systemd-journald"]).out, /^The unit files have no installation config/);
  assert.equal(out("systemctl set-default graphical.target").includes("Failed"), true, "set-default needs root");
  assert.equal(out("systemctl get-default", run(["sudo systemctl set-default graphical.target"]).state), "graphical.target\n");
});

test("systemd: a new unit loads on first use, and a change on disk needs daemon-reload", () => {
  const base = run([ACCOUNT_CMD], svcStart()).state;
  let state = writeUnit(base, GOOD_UNIT);
  const node = state.nodes[UNIT_PATH];
  assert.equal(node?.type, "file");
  assert.equal(node?.owner, "root");
  assert.equal(node?.mode, 0o644);
  state = run(["sudo systemctl enable --now inventory"], state).state;
  assert.equal(out("systemctl is-active inventory", state), "active\n");
  assert.match(out("systemctl status inventory", state), /Loaded: loaded \(\/etc\/systemd\/system\/inventory\.service; enabled; preset: enabled\)\n     Active: active \(running\) since[\s\S]*Main PID: \d+ \(inventory\)[\s\S]*CGroup: \/system\.slice\/inventory\.service\n +└─\d+ \/opt\/inventory\/bin\/inventory --port 8080\n\nDec 16 08:30:00 lab01 systemd\[1\]: Started inventory\.service - Internal inventory web app\.\n$/);
  // Edit the file: systemd warns until daemon-reload is run.
  state = writeUnit(state, GOOD_UNIT.map((line) => (line === "RestartSec=5" ? "RestartSec=10" : line)));
  const warned = run(["systemctl status inventory"], state);
  assert.match(warned.out, /^Warning: The unit file, source configuration file or drop-ins of inventory\.service changed on disk\. Run 'systemctl daemon-reload' to reload units\.\n/);
  assert.equal(run(["systemctl daemon-reload"], state).out, "Failed to reload daemon: Interactive authentication required.\n");
  state = run(["sudo systemctl daemon-reload"], state).state;
  assert.doesNotMatch(out("systemctl status inventory", state), /Warning/);
});

test("systemd: a unit that cannot run fails the way systemd reports it", () => {
  const base = run([ACCOUNT_CMD], svcStart()).state;
  // The wrong path to the program.
  let state = writeUnit(base, GOOD_UNIT.map((line) => line.replace("/opt/inventory/bin/inventory", "/opt/inventory/inventory")));
  let result = run(["sudo systemctl start inventory"], state);
  assert.equal(result.code, 1);
  assert.equal(result.out, 'Job for inventory.service failed because the control process exited with error code.\nSee "systemctl status inventory.service" and "journalctl -xeu inventory.service" for details.\n');
  const status = out("systemctl status inventory", result.state);
  assert.match(status, /^× inventory\.service[\s\S]*Active: failed \(Result: exit-code\)[\s\S]*status=203\/EXEC/);
  assert.match(status, /Unable to locate executable '\/opt\/inventory\/inventory': No such file or directory/);
  assert.match(out("systemctl --failed", result.state), /● inventory\.service loaded failed failed Internal inventory web app/);
  assert.equal(out("systemctl is-failed inventory", result.state), "failed\n");
  const cleared = run(["sudo systemctl reset-failed"], result.state).state;
  assert.equal(out("systemctl is-failed inventory", cleared), "inactive\n");
  // A user that does not exist.
  state = writeUnit(base, GOOD_UNIT.map((line) => (line === "User=inventory" ? "User=invntory" : line)));
  result = run(["sudo systemctl start inventory"], state);
  assert.equal(result.code, 1);
  assert.match(out("systemctl status inventory", result.state), /status=217\/USER/);
  // A relative path in ExecStart.
  state = writeUnit(base, GOOD_UNIT.map((line) => line.replace("/opt/inventory/bin/inventory", "inventory")));
  result = run(["sudo systemctl start inventory"], state);
  assert.equal(result.out, "Failed to start inventory.service: Unit inventory.service has a bad unit file setting.\nSee system logs and 'systemctl status inventory.service' for details.\n");
  // A Requires= dependency that does not exist.
  state = writeUnit(base, GOOD_UNIT.map((line) => (line === "Wants=network-online.target" ? "Requires=postgresql.service" : line)));
  assert.equal(run(["sudo systemctl start inventory"], state).out, "A dependency job for inventory.service failed. See 'journalctl -xe' for details.\n");
});

test("systemd-analyze verify reports unit file mistakes", () => {
  const base = run([ACCOUNT_CMD], svcStart()).state;
  const good = writeUnit(base, GOOD_UNIT);
  const clean = run(["systemd-analyze verify /etc/systemd/system/inventory.service"], good);
  assert.equal(clean.out, "");
  assert.equal(clean.code, 0);
  const typo = writeUnit(base, GOOD_UNIT.map((line) => (line === "Restart=on-failure" ? "Restart=on-failure\nRestrt=always" : line)));
  const bad = run(["systemd-analyze verify /etc/systemd/system/inventory.service"], typo);
  assert.equal(bad.code, 1);
  assert.match(bad.out, /inventory\.service:13: Unknown key name 'Restrt' in section 'Service', ignoring\./);
  const missing = writeUnit(base, GOOD_UNIT.map((line) => line.replace("/opt/inventory/bin/inventory", "/opt/inventory/bin/inventry")));
  assert.match(run(["systemd-analyze verify /etc/systemd/system/inventory.service"], missing).out, /inventory\.service: Command \/opt\/inventory\/bin\/inventry is not executable: No such file or directory/);
  const relative = writeUnit(base, GOOD_UNIT.map((line) => line.replace("/opt/inventory/bin/inventory", "bin/inventory")));
  assert.match(run(["systemd-analyze verify /etc/systemd/system/inventory.service"], relative).out, /Neither a valid executable name nor an absolute path: bin\/inventory/);
  assert.equal(run(["systemd-analyze verify /etc/systemd/system/nope.service"]).code, 1);
  assert.equal(run(["systemd-analyze security"]).code, 1);
});

test("useradd --system makes a system account", () => {
  const state = run([ACCOUNT_CMD]).state;
  assert.equal(out("getent passwd inventory", state), "inventory:x:999:999::/opt/inventory:/usr/sbin/nologin\n");
  assert.equal(state.nodes["/opt/inventory"], undefined, "a system account gets no home directory unless -m is used");
  assert.equal(out("getent group inventory", state), "inventory:x:999:\n");
  const second = run(["sudo useradd -r -s /bin/false worker2"], state).state;
  assert.equal(out("getent passwd worker2", second), "worker2:x:998:998::/home/worker2:/bin/false\n");
  assert.match(run(["sudo useradd --nonsense x"]).out, /unrecognized option/);
});

test("services project: completing it end to end, and the state survives a reload", () => {
  assert.ok(svcProject);
  let state = svcStart();
  assert.deepEqual(svcStatus(state), [false, false, false, false, false, false, false, false]);
  state = run(["systemctl cat ssh.service"], state).state;
  state = run([ACCOUNT_CMD], state).state;
  state = writeUnit(state, GOOD_UNIT);
  assert.deepEqual(svcStatus(state).slice(0, 4), [true, true, true, true]);
  state = run(["systemd-analyze verify /etc/systemd/system/inventory.service", "sudo systemctl daemon-reload", "sudo systemctl start inventory"], state).state;
  assert.deepEqual(svcStatus(state), [true, true, true, true, true, true, false, false]);
  state = run(["sudo systemctl enable inventory"], state).state;
  assert.equal(svcStatus(state)[6], true);
  assert.equal(svcStatus(state)[7], false, "the status check is still to do");
  state = run(["systemctl status inventory"], state).state;
  assert.deepEqual(svcStatus(state), [true, true, true, true, true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(state))!;
  assert.deepEqual(svcStatus(reloaded), [true, true, true, true, true, true, true, true]);
  assert.equal(out("systemctl is-active inventory", reloaded), "active\n");
});

test("services project: the common mistakes do not count", () => {
  const withAccount = run([ACCOUNT_CMD], svcStart()).state;
  // A normal account that can log in is not a service account.
  assert.equal(svcStatus(run(["sudo useradd -m inventory"], svcStart()).state)[1], false);
  // No User= means the service would run as root.
  const asRoot = writeUnit(withAccount, GOOD_UNIT.filter((line) => !line.startsWith("User=") && !line.startsWith("Group=")));
  assert.equal(svcStatus(asRoot)[2], false);
  // Restart=no, and an unwanted target, do not make a service that restarts or starts at boot.
  assert.equal(svcStatus(writeUnit(withAccount, GOOD_UNIT.map((line) => (line === "Restart=on-failure" ? "Restart=no" : line))))[3], false);
  assert.equal(svcStatus(writeUnit(withAccount, GOOD_UNIT.map((line) => (line === "WantedBy=multi-user.target" ? "WantedBy=graphical.target" : line))))[3], false);
  // A unit file with a typo does not pass the file check.
  assert.equal(svcStatus(writeUnit(withAccount, GOOD_UNIT.map((line) => (line === "Restart=on-failure" ? "Restart=on-failure\nRestrt=always" : line))))[2], false);
  // Starting without root, or starting a unit that failed, is not running.
  const written = writeUnit(withAccount, GOOD_UNIT);
  assert.equal(svcStatus(run(["systemctl start inventory"], written).state)[5], false);
  // The unit changed after it was started and loaded: running is not complete until daemon-reload.
  const started = run(["sudo systemctl start inventory"], written).state;
  assert.equal(svcStatus(started)[5], true);
  const edited = writeUnit(started, GOOD_UNIT.map((line) => (line === "RestartSec=5" ? "RestartSec=9" : line)));
  assert.equal(svcStatus(edited)[5], false);
  // Starting is not enabling, and enabling is not starting.
  assert.equal(svcStatus(started)[6], false);
  const enabledOnly = run(["sudo systemctl enable inventory"], written).state;
  assert.equal(svcStatus(enabledOnly)[6], true);
  assert.equal(svcStatus(enabledOnly)[5], false);
  // Masking or stopping another service ends with the last check failing.
  const done = run(["sudo systemctl enable --now inventory", "systemctl status inventory"], written).state;
  assert.equal(svcStatus(done)[7], true);
  assert.equal(svcStatus(run(["sudo systemctl stop cron"], done).state)[7], false);
  assert.equal(svcStatus(run(["sudo systemctl disable ssh"], done).state)[7], false);
  // A failed service anywhere also fails it.
  const wrong = writeUnit(withAccount, GOOD_UNIT.map((line) => line.replace("/opt/inventory/bin/inventory", "/opt/inventory/inventory")));
  assert.equal(svcStatus(run(["sudo systemctl enable --now inventory", "systemctl status inventory"], wrong).state)[7], false);
});

// ---- Logging and log management project ------------------------------------------------------------

const JR = FAILED_LOGINS;
const jrProject = findLinuxProject("linux-administration", "logging-and-log-management", "investigate-failed-logins-and-control-log-growth");
const jrStart = () => startingMachine(jrProject);
const jrStatus = (state: MachineState) => (jrProject ? jrProject.tasks.map((task) => task.check(state)) : []);
const JR_RULE = "/var/log/myapp/*.log {\n    weekly\n    rotate 8\n    compress\n    missingok\n    notifempty\n    create 0640 syslog adm\n}\n";
/** What `nano` and `sudo cp` leave behind: the rule in /etc/logrotate.d, owned by root. */
function jrRule(state: MachineState, text = JR_RULE) {
  const copy: MachineState = JSON.parse(JSON.stringify(state));
  copy.nodes["/home/student/myapp.conf"] = { type: "file", owner: "student", group: "student", mode: 0o644, mtime: "2026-12-16T08:30:00.000Z", content: text };
  return run(["sudo cp /home/student/myapp.conf /etc/logrotate.d/myapp"], copy).state;
}
const JR_RANK = "journalctl -u ssh --since '24 hours ago' | grep 'Failed password' | grep -oE '[0-9]+(\\.[0-9]+){3}' | sort | uniq -c | sort -rn > failed-logins.txt";

test("log tools: journalctl filters by unit, time, priority and count", () => {
  const base = jrStart();
  assert.match(out("journalctl --no-pager", base), /sshd\[\d+\]: Failed password for/);
  assert.match(out("journalctl -u ssh -n 2", base), /^\w{3} \d\d \d\d:\d\d:\d\d lab01 sshd\[\d+\]: .*\n\w{3} \d\d .*\n$/);
  assert.equal(out("journalctl -u sshd", base), "-- No entries --\n");
  assert.equal(out("journalctl -u ssh.service -n 1 -o short-iso", base).slice(0, 4), "2026");
  assert.match(out("journalctl -p err", base), /nginx\[904\]: \[error\]/);
  assert.doesNotMatch(out("journalctl -p err", base), /sshd/);
  assert.match(out("journalctl -t myapp -n 1 -o cat", base), /^debug logging is on/);
  assert.equal(out("journalctl --since today -u myapp", base), "-- No entries --\n");
  assert.match(out("journalctl --since '2026-12-16 07:00' --until '2026-12-16 08:00' -u cron", base), /CRON\[\d+\]: pam_unix/);
  assert.equal(run(["journalctl --since banana"], base).code, 1);
  assert.equal(out("journalctl --since banana", base), "Failed to parse timestamp: banana\n");
  assert.match(out("journalctl -b -1", base), /No entries/);
  assert.match(out("journalctl --list-boots", base), /^IDX BOOT ID +FIRST ENTRY +LAST ENTRY\n  0 b81d5c7a/);
  assert.match(out("journalctl --disk-usage", base), /^Archived and active journals take up 48\.\dM in the file system\.\n$/);
  assert.equal(run(["journalctl --nonsense"], base).code, 1);
});

test("log tools: journal access needs root or the adm group, and vacuuming needs root", () => {
  const base = jrStart();
  const outsider = JSON.parse(JSON.stringify(base)) as MachineState;
  const group = outsider.nodes["/etc/group"];
  assert.equal(group.type, "file");
  if (group.type === "file") group.content = group.content.replace("adm:x:4:syslog,student", "adm:x:4:syslog");
  assert.match(out("journalctl -u ssh", outsider), /^Hint: You are currently not seeing messages from other users and the system\./);
  assert.match(out("journalctl -q -u ssh", outsider), /^-- No entries --\n$/);
  assert.match(out("sudo journalctl -u ssh -n 1", outsider), /sshd\[/);
  assert.equal(out("journalctl --vacuum-time=2d", base), "Failed to vacuum: Operation not permitted\n");
  const trimmed = run(["sudo journalctl --vacuum-time=1d", "journalctl --disk-usage"], base);
  assert.ok(Number(/(\d+\.\d)M/.exec(trimmed.out)?.[1]) < 48);
  assert.match(out("sudo journalctl --vacuum-time=1d", base), /^Vacuuming done, freed [\d.]+M of archived journals from \/var\/log\/journal\/4f2c/);
});

test("log tools: logger writes to the journal and to the text logs", () => {
  const state = run(['logger -p local0.notice -t drilltest "hello from the drill"', "logger -p auth.err -t sshtest tried"], jrStart()).state;
  assert.match(out("journalctl -t drilltest -n 1", state), /drilltest\[\d+\]: hello from the drill\n$/);
  assert.match(out("journalctl -p err -t sshtest", state), /sshtest\[\d+\]: tried/);
  assert.match(out("tail -n 1 /var/log/syslog", state), /lab01 drilltest\[\d+\]: hello from the drill\n$/);
  assert.match(out("tail -n 1 /var/log/auth.log", state), /lab01 sshtest\[\d+\]: tried\n$/);
  assert.equal(run(["logger -p nonsense.info hi"], state).out, "logger: unknown facility name: nonsense\n");
  assert.equal(run(["logger -p user.loud hi"], state).out, "logger: unknown priority name: loud\n");
});

test("log tools: auth.log is read through the adm group and matches the journal", () => {
  const base = jrStart();
  assert.equal(out("ls -l /var/log/auth.log", base).split(/\s+/)[2], "syslog");
  assert.match(out("tail -n 1 /var/log/auth.log", base), /^2026-12-16T\d\d:\d\d:\d\d\.\d+\+00:00 lab01 /);
  assert.equal(out("grep -c 'Failed password' /var/log/auth.log", base), out("journalctl -u ssh | grep -c 'Failed password'", base));
  assert.equal(out("cat /var/log/btmp", base), "cat: /var/log/btmp: Permission denied\n");
  assert.equal(out("grep root /var/log/private/.keep", base), "grep: /var/log/private/.keep: Permission denied\n");
});

test("log tools: du, sort -h, grep -o and ls -S find the space hog", () => {
  const base = jrStart();
  const top = out("du -ah /var/log | sort -rh | head -4", base);
  assert.match(top, /^2\.\dG\t\/var\/log\n2\.\dG\t\/var\/log\/myapp\n2\.4G\t\/var\/log\/myapp\/debug\.log\n/);
  assert.match(out("sudo du -sh /var/log", base), /^2\.\dG\t\/var\/log\n$/);
  assert.equal(run(["du -sh /var/log"], base).code, 1);
  assert.match(run(["du -sh /var/log"], base).out, /du: cannot read directory '\/var\/log\/private': Permission denied\n/);
  assert.equal(out("du -d1 /var/log/myapp", base).split("\n").length, 2);
  assert.match(out("ls -lhS /var/log/myapp", base), /debug\.log\n[^\n]*app\.log\n$/);
  assert.equal(out("echo 'a 10.0.0.1 b 10.0.0.2' | grep -oE '[0-9]+(\\.[0-9]+){3}'"), "10.0.0.1\n10.0.0.2\n");
  assert.equal(out("echo '10K 9M 2G 3' | tr ' ' '\\n' | sort -h"), "3\n10K\n9M\n2G\n");
  assert.equal(run(["du /nope"], base).out, "du: cannot access '/nope': No such file or directory\n");
});

test("log tools: truncate empties a large log without removing it", () => {
  const base = jrStart();
  assert.match(out("ls -l /var/log/myapp/debug.log", base), / 25232\d{5} /);
  assert.equal(out("truncate -s 0 /var/log/myapp/debug.log", base), "truncate: cannot open '/var/log/myapp/debug.log' for writing: Permission denied\n");
  const state = run(["sudo truncate -s 0 /var/log/myapp/debug.log"], base).state;
  assert.match(out("ls -l /var/log/myapp/debug.log", state), / 0 Dec 16 08:30 /);
  assert.match(out("ls -l /var/log/myapp/debug.log", state), /^-rw-r----- 1 syslog +adm/);
  assert.equal(out("truncate", base), "truncate: you must specify either '--size' or '--reference'\nTry 'truncate --help' for more information.\n");
});

test("log tools: logrotate reads the rule, tests with -d and rotates with -f", () => {
  const base = jrRule(jrStart());
  assert.equal(out("logrotate", base).split("\n")[0], "logrotate 3.21.0 - Copyright (C) 1995-2001 Red Hat, Inc.");
  assert.equal(out("logrotate -f /etc/logrotate.d/myapp", base), "error: error creating temporary state file /var/lib/logrotate/status.tmp: Permission denied\n");
  assert.equal(out("logrotate -d /nope", base), "error: stat of /nope failed: No such file or directory\n");
  const dry = run(["sudo logrotate -d /etc/logrotate.d/myapp"], base);
  assert.equal(dry.code, 0);
  assert.match(dry.out, /^reading config file \/etc\/logrotate\.d\/myapp\n/);
  assert.match(dry.out, /considering log \/var\/log\/myapp\/debug\.log\n/);
  assert.doesNotMatch(dry.out, /rotating log/);
  assert.equal(dry.state.nodes["/var/log/myapp/debug.log.1"], undefined);
  const forced = run(["sudo logrotate -f /etc/logrotate.d/myapp"], base);
  assert.equal(forced.code, 0);
  const files = out("ls -l /var/log/myapp", forced.state);
  assert.match(files, /app\.log\n/);
  assert.match(files, /app\.log\.1\.gz\n/);
  assert.match(files, /debug\.log\.1\.gz\n/);
  assert.match(out("ls -l /var/log/myapp/debug.log", forced.state), /^-rw-r----- 1 syslog +adm +0 /);
  assert.match(out("du -sh /var/log/myapp", forced.state), /^\d+M\t\/var\/log\/myapp\n$/);
  assert.match(out("cat /var/lib/logrotate/status", forced.state), /"\/var\/log\/myapp\/debug\.log" 2026-12-16-8:30:0/);
  // notifempty: an empty log is not rotated again until something is written to it.
  assert.equal(out("sudo logrotate -f /etc/logrotate.d/myapp", forced.state).includes("rotating"), false);
  assert.equal(out("ls /var/log/myapp", run(["sudo logrotate -f /etc/logrotate.d/myapp"], forced.state).state).includes("debug.log.2.gz"), false);
  const again = run(["echo new line | sudo tee -a /var/log/myapp/debug.log", "sudo logrotate -f /etc/logrotate.d/myapp"], forced.state).state;
  assert.match(out("ls /var/log/myapp", again), /debug\.log\.2\.gz/);
  const delayed = run(["sudo logrotate -f /etc/logrotate.d/myapp"], jrRule(jrStart(), JR_RULE.replace("compress\n", "compress\n    delaycompress\n"))).state;
  assert.match(out("ls /var/log/myapp", delayed), /debug\.log\.1\n/);
  assert.doesNotMatch(out("ls /var/log/myapp", delayed), /\.gz/);
  const none = jrRule(jrStart(), "/var/log/ghost.log {\n    weekly\n    rotate 2\n}\n");
  assert.equal(run(["sudo logrotate -f /etc/logrotate.d/myapp"], none).code, 1);
  const quiet = jrRule(jrStart(), "/var/log/ghost.log {\n    weekly\n    rotate 2\n    missingok\n}\n");
  assert.equal(run(["sudo logrotate -f /etc/logrotate.d/myapp"], quiet).code, 0);
});

test("log tools: logrotate reports mistakes in the rule the way logrotate words them", () => {
  const typo = jrRule(jrStart(), JR_RULE.replace("compress", "compres"));
  const result = run(["sudo logrotate -d /etc/logrotate.d/myapp"], typo);
  assert.match(result.out, /error: \/etc\/logrotate\.d\/myapp:4 unknown option 'compres' -- ignoring line\n/);
  assert.equal(result.code, 1);
  const open = jrRule(jrStart(), "/var/log/myapp/*.log {\n    weekly\n    rotate 8\n");
  assert.match(run(["sudo logrotate -d /etc/logrotate.d/myapp"], open).out, /missing end of block/);
  const owner = jrStart();
  owner.nodes["/etc/logrotate.d/myapp"] = { type: "file", owner: "student", group: "student", mode: 0o644, mtime: "2026-12-16T08:30:00.000Z", content: JR_RULE };
  assert.match(run(["sudo logrotate -d /etc/logrotate.d/myapp"], owner).out, /Ignoring \/etc\/logrotate\.d\/myapp because the file owner is wrong/);
  const whole = run(["sudo logrotate -d /etc/logrotate.conf"], jrRule(jrStart()));
  assert.match(whole.out, /rotating pattern: \/var\/log\/syslog \/var\/log\/mail\.log \/var\/log\/kern\.log \/var\/log\/auth\.log /);
  assert.match(whole.out, /rotating pattern: \/var\/log\/myapp\/\*\.log /);
});

test("sudo passes piped input to the command it runs", () => {
  const state = run(["echo 'local0.*    /var/log/myapp.log' | sudo tee /etc/logrotate.d/note"], jrStart());
  assert.equal(state.out, "local0.*    /var/log/myapp.log\n");
  assert.equal(out("cat /etc/logrotate.d/note", state.state), "local0.*    /var/log/myapp.log\n");
  assert.equal(out("ls -l /etc/logrotate.d/note", state.state).split(/\s+/)[2], "root");
  assert.equal(out("echo x | tee /etc/logrotate.d/denied", jrStart()), "x\ntee: /etc/logrotate.d/denied: Permission denied\n");
});

test("log project: starts with nothing done", () => {
  assert.ok(jrProject);
  const state = jrStart();
  assert.equal(jrProject.ticket.id, "INC-3016");
  assert.deepEqual(jrStatus(state), [false, false, false, false, false, false]);
  assert.match(out("journalctl -u ssh --since '24 hours ago' | grep -c 'Failed password'", state), /^\d+\n$/);
  assert.equal(out("cat /etc/logrotate.d/myapp", state), "cat: /etc/logrotate.d/myapp: No such file or directory\n");
  assert.ok(JR.EXPECTED.length >= 5);
  assert.ok(JR.EXPECTED[0][1] > JR.EXPECTED[1][1]);
});

test("log project: the 24 hour window leaves out the louder earlier attackers", () => {
  const state = jrStart();
  const pipe = "grep 'Failed password' | grep -oE '[0-9]+(\\.[0-9]+){3}' | sort | uniq -c | sort -rn | head -1";
  assert.match(out(`journalctl -u ssh | ${pipe}`, state), /^ +88 203\.0\.113\.45\n$/);
  assert.match(out(`journalctl -u ssh --since '24 hours ago' | ${pipe}`, state), /^ +63 203\.0\.113\.45\n$/);
  const early = out("journalctl -u ssh --until '24 hours ago' | " + pipe, state);
  assert.match(early, /^ +60 192\.0\.2\.250\n$/);
  const loose = out("journalctl -u ssh --since '24 hours ago' | grep -oE '[0-9]+(\\.[0-9]+){3}' | sort | uniq -c | sort -rn | head -1", state);
  assert.notEqual(Number(loose.trim().split(" ")[0]), JR.EXPECTED[0][1]);
});

test("log project: a learner completing it passes every task and it survives a reload", () => {
  let state = run(["journalctl -u ssh --since '24 hours ago' | grep 'Failed password' | tail -n 3"], jrStart()).state;
  assert.deepEqual(jrStatus(state), [true, false, false, false, false, false]);
  state = run([JR_RANK], state).state;
  assert.deepEqual(jrStatus(state), [true, true, false, false, false, false]);
  state = run(["du -ah /var/log | sort -rh | head -10", "echo /var/log/myapp/debug.log is filling the disk > findings.txt"], state).state;
  assert.deepEqual(jrStatus(state), [true, true, true, false, false, false]);
  state = jrRule(state);
  assert.deepEqual(jrStatus(state), [true, true, true, true, false, false]);
  state = run(["sudo logrotate -d /etc/logrotate.d/myapp"], state).state;
  assert.deepEqual(jrStatus(state), [true, true, true, true, true, false]);
  state = run(["sudo logrotate -f /etc/logrotate.d/myapp", "ls -lh /var/log/myapp"], state).state;
  assert.deepEqual(jrStatus(state), [true, true, true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(jrStatus(reloaded), [true, true, true, true, true, true]);
});

test("log project: the auth log works as well as the journal", () => {
  const state = run(["grep 'Failed password' /var/log/auth.log | tail -n 2"], jrStart()).state;
  assert.equal(jrStatus(state)[0], true);
});

test("log project: the common mistakes do not count", () => {
  const base = jrStart();
  assert.equal(jrStatus(run(["journalctl -u sshd --since '24 hours ago'"], base).state)[0], false);
  assert.equal(jrStatus(run(["journalctl -u ssh"], base).state)[0], false);
  const allTime = run(["journalctl -u ssh | grep 'Failed password' | grep -oE '[0-9]+(\\.[0-9]+){3}' | sort | uniq -c | sort -rn > failed-logins.txt"], base).state;
  assert.equal(jrStatus(allTime)[1], false);
  const loose = run(["journalctl -u ssh --since '24 hours ago' | grep -oE '[0-9]+(\\.[0-9]+){3}' | sort | uniq -c | sort -rn > failed-logins.txt"], base).state;
  assert.equal(jrStatus(loose)[1], false);
  const typed = run(["echo '63 203.0.113.45' > failed-logins.txt"], base).state;
  assert.equal(jrStatus(typed)[1], false);
  assert.equal(jrStatus(run(["du -ah /var/log | sort -rh | head", "echo /var/log/syslog > findings.txt"], base).state)[2], false);
  assert.equal(jrStatus(run(["echo /var/log/myapp/debug.log > findings.txt"], base).state)[2], false);
  for (const text of [JR_RULE.replace("compress", "compres"), JR_RULE.replace("    compress\n", ""), JR_RULE.replace("    weekly\n", ""), JR_RULE.replace("rotate 8", "rotate 400"), JR_RULE.replace("compress", "compress\n    copytruncate")]) {
    assert.equal(jrStatus(jrRule(base, text))[3], false, text);
  }
  assert.equal(jrStatus(jrRule(base, JR_RULE.replace("/var/log/myapp/*.log", "/var/log/other/*.log")))[3], false);
  const owned = jrStart();
  owned.nodes["/etc/logrotate.d/myapp"] = { type: "file", owner: "student", group: "student", mode: 0o644, mtime: "2026-12-16T08:30:00.000Z", content: JR_RULE };
  assert.equal(jrStatus(owned)[3], false);
  const early = run(["sudo logrotate -f /etc/logrotate.d/myapp"], base);
  assert.equal(jrStatus(early.state)[4], false);
  assert.equal(jrStatus(early.state)[5], false);
  const dryOnly = run(["sudo logrotate -d /etc/logrotate.d/myapp"], jrRule(base)).state;
  assert.equal(jrStatus(dryOnly)[5], false);
  assert.equal(jrStatus(run(["sudo truncate -s 0 /var/log/myapp/debug.log"], jrRule(base)).state)[5], false);
  assert.equal(jrStatus(run(["sudo rm /var/log/myapp/debug.log"], jrRule(base)).state)[5], false);
});

const schedProject = findLinuxProject("linux-administration", "scheduling-tasks", "automate-a-nightly-cleanup-and-report");
const schedStart = () => startingMachine(schedProject);
const schedStatus = (state: MachineState) => schedProject!.tasks.map((task) => task.check(state));
const CRON_LINE = "30 2 * * * /usr/bin/find /var/tmp -type f -mtime +7 -delete >> /home/student/logs/cleanup.log 2>&1";

/** Types text into the open editor, as a learner would, then saves with Ctrl+O and exits with Ctrl+X. */
function typeInEditor(state: MachineState, text: string): MachineState {
  let next = state;
  for (const ch of text) next = pressKey(next, ch === "\n" ? "Enter" : ch);
  next = pressKey(next, "C-o");
  next = pressKey(next, "Enter");
  return pressKey(next, "C-x");
}

test("df, env and absolute program paths behave like the real tools", () => {
  assert.equal(out("df -h /"), "Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda2        40G   14G   26G  36% /\n");
  assert.equal(out("df -h /nope"), "df: /nope: No such file or directory\n");
  assert.equal(out("/usr/bin/echo hi"), "hi\n", "echo also exists as a program");
  assert.equal(out("/usr/bin/whoami"), "student\n");
  assert.equal(out("/etc/hostname"), "bash: /etc/hostname: Permission denied\n");
  assert.equal(out("/nope"), "bash: /nope: No such file or directory\n");
  assert.equal(out("env -i /usr/bin/printenv PATH"), "", "env -i starts with nothing");
  assert.equal(out("env FOO=bar /usr/bin/printenv FOO"), "bar\n");
  assert.equal(out("env -i sh -c 'nothing-here'"), "sh: 1: nothing-here: not found\n");
});

test("find -delete removes matches, deepest first, and reports what it cannot delete", () => {
  const state = run(["mkdir -p ~/tree/sub", "touch ~/tree/a ~/tree/sub/b"]).state;
  assert.equal(out("find ~/tree -delete && ls ~", state).includes("tree"), false);
  assert.equal(out("find ~/tree -name b -delete; ls ~/tree/sub", state), "");
  assert.equal(out("find ~/tree -type d -name sub -delete", state), "find: cannot delete ‘/home/student/tree/sub’: Directory not empty\n");
  assert.equal(out("find /etc -name hostname -delete", state), "find: ‘/etc/sudoers.d’: Permission denied\nfind: cannot delete ‘/etc/hostname’: Permission denied\n");
  assert.equal(run(["find /etc -name hostname -delete"], state).code, 1);
});

test("crontab: -l, -e, install errors and -r", () => {
  const base = schedStart();
  assert.equal(out("crontab -l", createMachine()), "no crontab for student\n");
  assert.match(out("crontab -l", base), /^# m h  dom mon dow   command\n45 6 \* \* \* disk-report\.sh/);
  const empty = run(["crontab -e"], createMachine());
  assert.equal(empty.out, "no crontab for student - using an empty one\n");
  assert.ok(empty.state.editor);
  const saved = typeInEditor(empty.state, "30 2 * * * /usr/bin/true");
  assert.equal(saved.editor, undefined);
  const listed = run(["crontab -l"], saved);
  assert.match(listed.out, /30 2 \* \* \* \/usr\/bin\/true/);
  assert.match(listed.out, /# Edit this file to introduce tasks/);
  assert.match(listed.out, /^crontab: installing new crontab\n/, "crontab says it installed, with the next command");
  // A bad schedule is refused and nothing is installed.
  const bad = run(["crontab -e", "crontab -l"], createMachine());
  const refused = typeInEditor(bad.state, "75 2 * * * /usr/bin/true");
  const after = run(["crontab -l"], refused);
  assert.match(after.out, /^"\/tmp\/crontab\.\w+\/crontab":\d+: bad minute\nerrors in crontab file, can't install\.\nno crontab for student\n$/);
  assert.equal(run(["crontab -r", "crontab -l"], base).out, "no crontab for student\n");
  assert.equal(out("crontab -u root -l"), "must be privileged to use -u\n");
  assert.equal(out("sudo crontab -u root -l"), "no crontab for root\n");
  assert.equal(out("crontab -x"), out("crontab -x"));
});

test("crontab: reads a file, and rejects a missing command or a wrong field", () => {
  const state = run(["echo '*/15 * * * 1-5 /usr/bin/true' > jobs.txt", "echo '* * * *' > short.txt", "echo '0 8 * * Mon /usr/bin/true' > named.txt"], createMachine()).state;
  assert.equal(run(["crontab jobs.txt", "crontab -l"], state).out, "*/15 * * * 1-5 /usr/bin/true\n");
  assert.equal(out("crontab short.txt", state), '"short.txt":1: bad day of week\nerrors in crontab file, can\'t install.\n');
  assert.equal(run(["crontab named.txt", "crontab -l"], state).out, "0 8 * * Mon /usr/bin/true\n");
  assert.equal(out("crontab nothing.txt", state), "crontab: nothing.txt: No such file or directory\n");
});

test("at, atq and atrm queue one-off jobs", () => {
  const first = run(["echo '/usr/bin/df -h / > /home/student/disk.txt' | at 23:30"]);
  assert.equal(first.out, "warning: commands will be executed using /bin/sh\njob 1 at Wed Dec 16 23:30:00 2026\n");
  const second = run(["echo 'true' | at 09:00 tomorrow", "echo true | at now + 2 hours", "echo true | at 08:00"], first.state);
  assert.equal(second.out, "warning: commands will be executed using /bin/sh\njob 4 at Thu Dec 17 08:00:00 2026\n", "a time already past today runs tomorrow");
  assert.equal(out("atq", second.state), "1\tWed Dec 16 23:30:00 2026 a student\n2\tThu Dec 17 09:00:00 2026 a student\n3\tWed Dec 16 10:30:00 2026 a student\n4\tThu Dec 17 08:00:00 2026 a student\n");
  assert.match(out("at -c 1", second.state), /^#!\/bin\/sh\n# atrun uid=1000 gid=1000\n# mail student 0\numask 22\ncd \/home\/student \|\| \{[\s\S]*\}\n\/usr\/bin\/df -h \/ > \/home\/student\/disk\.txt\n$/);
  assert.equal(run(["atrm 1", "atq"], second.state).out.split("\n")[0], "2\tThu Dec 17 09:00:00 2026 a student");
  assert.equal(out("atrm 9", second.state), "Cannot find jobid 9\n");
  assert.equal(out("echo true | at nonsense"), "Garbled time\n");
  assert.match(out("at 23:30"), /pipe it in/);
  assert.equal(out("atq", createMachine()), "");
});

test("scheduling project: starts with nothing done and the broken report job in place", () => {
  assert.ok(schedProject);
  const state = schedStart();
  assert.equal(schedProject.ticket.id, "REQ-3017");
  assert.deepEqual(schedStatus(state), [false, false, false, false, false, false, false]);
  assert.equal(out("find /var/tmp -type f -mtime +7", state), "/var/tmp/build-cache-a.tmp\n/var/tmp/session-dump.old\n/var/tmp/upload-4417.part\n");
  assert.match(out("grep CRON /var/log/syslog", state), /CMD \(disk-report\.sh/);
  assert.equal(out("env -i /bin/sh -c disk-report.sh", state), "sh: 1: disk-report.sh: not found\n");
});

test("scheduling project: a learner completing it passes every task and it survives a reload", () => {
  let state = run(["find /var/tmp -type f -mtime +7 -print"], schedStart()).state;
  assert.deepEqual(schedStatus(state), [true, false, false, false, false, false, false]);
  state = run(["find /var/tmp -type f -mtime +7 -delete"], state).state;
  assert.deepEqual(schedStatus(state).slice(0, 2), [true, true]);
  assert.equal(out("ls /var/tmp", state), "report-draft.tmp  upload-5120.part\n");
  // Add the cleanup job to the existing crontab with the editor (the cursor starts on the first line).
  let edit = run(["crontab -e"], state).state;
  for (let i = 0; i < 30; i += 1) edit = pressKey(edit, "ArrowDown");
  edit = pressKey(pressKey(edit, "End"), "Enter");
  state = typeInEditor(edit, CRON_LINE);
  state = run(["crontab -l"], state).state;
  assert.deepEqual(schedStatus(state).slice(0, 3), [true, true, true]);
  state = run(["echo '/usr/bin/df -h / > /home/student/logs/disk-after-patch.txt' | at 23:30", "atq"], state).state;
  assert.equal(schedStatus(state)[3], true);
  state = run(["grep CRON /var/log/syslog", "env -i /bin/sh -c 'disk-report.sh'"], state).state;
  assert.deepEqual(schedStatus(state).slice(3, 5), [true, true]);
  assert.equal(schedStatus(state)[5], false);
  // The script still fails with its full path until it is executable.
  assert.equal(out("env -i /bin/sh -c /usr/local/bin/disk-report.sh", state), "sh: 1: /usr/local/bin/disk-report.sh: Permission denied\n");
  state = run(["chmod +x /usr/local/bin/disk-report.sh"], state).state;
  assert.match(out("env -i /bin/sh -c /usr/local/bin/disk-report.sh", state), /^Filesystem\s+Size/);
  assert.equal(schedStatus(state)[5], false, "the crontab still names the script without its path");
  state = run([`printf '' > /dev/null; echo '${CRON_LINE}' > ~/jobs.txt`, "echo '45 6 * * * /usr/local/bin/disk-report.sh >> /home/student/logs/disk-report.log 2>&1' >> ~/jobs.txt", "crontab ~/jobs.txt"], state).state;
  assert.equal(schedStatus(state)[5], true);
  assert.equal(schedStatus(state)[6], false, "verifying needs a clean run in cron's environment");
  state = run(["env -i /bin/sh -c /usr/local/bin/disk-report.sh"], state).state;
  assert.deepEqual(schedStatus(state), [true, true, true, true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(schedStatus(reloaded), [true, true, true, true, true, true, true]);
});

test("scheduling project: the common mistakes do not count", () => {
  const base = schedStart();
  const job = (line: string) => schedStatus(run([`echo '${line}' > ~/job.txt`, "crontab ~/job.txt"], base).state)[2];
  assert.equal(job(CRON_LINE), true);
  assert.equal(job("30 2 * * * find /var/tmp -type f -mtime +7 -delete >> /home/student/logs/cleanup.log 2>&1"), false, "relative find");
  assert.equal(job("30 2 * * * /usr/bin/find /var/tmp -type f -mtime +7 -delete"), false, "no log file");
  assert.equal(job("30 14 * * * /usr/bin/find /var/tmp -type f -mtime +7 -delete >> /home/student/logs/cleanup.log 2>&1"), false, "wrong hour");
  assert.equal(job("2 30 * * * /usr/bin/find /var/tmp -type f -mtime +7 -delete >> /home/student/logs/cleanup.log 2>&1"), false, "fields swapped (and invalid)");
  assert.equal(job("30 2 * * * /usr/bin/find /var/tmp -type f -mtime -7 -delete >> /home/student/logs/cleanup.log 2>&1"), false, "-7 deletes the new files");
  // Deleting everything is not the cleanup: the recent files must stay.
  assert.equal(schedStatus(run(["rm /var/tmp/*"], base).state)[1], false);
  // Deleting without a preview does not tick the preview task, and a preview that deletes does not either.
  assert.equal(schedStatus(run(["find /var/tmp -type f -mtime +7 -delete"], base).state)[0], false);
  // A job queued for a time that has passed or without a log file is not accepted.
  assert.equal(schedStatus(run(["echo '/usr/bin/df -h /' | at 23:30", "atq"], base).state)[3], false);
});

test("scheduling project: verifying needs the fixed job and a clean run", () => {
  let state = run(["chmod +x /usr/local/bin/disk-report.sh", "env -i /bin/sh -c /usr/local/bin/disk-report.sh"], schedStart()).state;
  assert.equal(schedStatus(state)[6], false, "the crontab still has the broken line");
  state = run(["echo '45 6 * * * /usr/local/bin/disk-report.sh >> /home/student/logs/disk-report.log 2>&1' > ~/job.txt", "crontab ~/job.txt"], state).state;
  assert.equal(schedStatus(state)[5], true);
  assert.equal(schedStatus(state)[6], false, "the cleanup job is missing");
});


// ---- disks and partitions --------------------------------------------------------------------

const diskProject = findLinuxProject("linux-administration", "disks-and-partitions", "add-a-data-disk-to-a-server");
const diskStart = () => startingMachine(diskProject);
const diskStatus = (state: MachineState) => diskProject!.tasks.map((task) => task.check(state));
const DISK_DONE = ["lsblk -d -o NAME,SIZE,SERIAL", "lsblk /dev/sdc", "sudo wipefs /dev/sdc", "sudo parted /dev/sdc --script mklabel gpt", "sudo parted /dev/sdc --script mkpart data 1MiB 100%", "sudo partprobe /dev/sdc", "lsblk /dev/sdc"];

test("lsblk shows the disks as a tree with the real columns", () => {
  assert.equal(
    out("lsblk", diskStart()),
    "NAME   MAJ:MIN RM SIZE RO TYPE MOUNTPOINTS\nsda      8:0    0  40G  0 disk\n├─sda1   8:1    0   1G  0 part /boot/efi\n└─sda2   8:2    0  39G  0 part /\nsdb      8:16   0  50G  0 disk\n└─sdb1   8:17   0  50G  0 part /srv/archive\nsdc      8:32   0  50G  0 disk\n",
  );
  assert.equal(out("lsblk -d -o NAME,SIZE,SERIAL"), "NAME SIZE SERIAL\nsda   40G CD-SYS-0001\nsdb   50G CD-ARCH-0002\nsdc   50G CD-DATA-0003\n");
  assert.match(out("lsblk -f"), /^NAME +FSTYPE FSVER LABEL +UUID +FSAVAIL FSUSE% MOUNTPOINTS\nsda\n├─sda1 vfat +FAT32 +1A2B-3C4D/);
  assert.equal(out("lsblk /dev/nope"), "lsblk: /dev/nope: not a block device\n");
  assert.equal(run(["lsblk /dev/nope"]).code, 32);
  assert.equal(out("lsblk -o NAME,BOGUS"), "lsblk: unknown column: BOGUS\n");
});

test("block devices are device files and the kernel lists them", () => {
  assert.match(out("ls -l /dev/sdc /dev/sda1"), /^brw-rw---- 1 root +disk +8, 1 .* \/dev\/sda1\nbrw-rw---- 1 root +disk +8, 32 .* \/dev\/sdc\n$/);
  assert.match(out("cat /proc/partitions"), /^major minor  #blocks  name\n\n +8 +0 +41943040 sda\n/);
  assert.match(out("ls -l /dev/disk/by-id/"), /scsi-0QEMU_QEMU_HARDDISK_CD-DATA-0003 -> \.\.\/\.\.\/sdc/);
  assert.equal(out("readlink -f /dev/disk/by-id/scsi-0QEMU_QEMU_HARDDISK_CD-DATA-0003"), "/dev/sdc\n");
});

test("blkid, wipefs, fdisk -l and parted print need root and describe a blank disk", () => {
  assert.equal(run(["blkid"]).code, 2);
  assert.equal(out("blkid"), "");
  assert.match(out("sudo blkid /dev/sda1"), /^\/dev\/sda1: UUID="1A2B-3C4D" BLOCK_SIZE="512" TYPE="vfat" PARTUUID="[0-9a-f-]+"\n$/);
  assert.equal(run(["sudo blkid /dev/sdc"]).code, 2);
  assert.equal(out("wipefs /dev/sdc"), "wipefs: error: /dev/sdc: probing initialization failed: Permission denied\n");
  assert.equal(out("sudo wipefs /dev/sdc"), "");
  assert.match(out("sudo wipefs /dev/sdb1"), /^DEVICE OFFSET TYPE UUID +LABEL\nsdb1 +0x438 +ext4 3c9a7f52-[0-9a-f-]+ archive\n$/);
  assert.equal(out("fdisk -l /dev/sdc"), "fdisk: cannot open /dev/sdc: Permission denied\n");
  assert.match(out("sudo fdisk -l /dev/sdc"), /^Disk \/dev\/sdc: 50 GiB, 53687091200 bytes, 104857600 sectors\nDisk model: QEMU HARDDISK +\nUnits: sectors of 1 \* 512 = 512 bytes\nSector size \(logical\/physical\): 512 bytes \/ 512 bytes\nI\/O size \(minimum\/optimal\): 512 bytes \/ 512 bytes\n$/);
  const print = run(["sudo parted /dev/sdc print"]);
  assert.equal(print.code, 1);
  assert.match(print.out, /Error: \/dev\/sdc: unrecognised disk label/);
  assert.match(print.out, /Disk \/dev\/sdc: 53\.7GB\nSector size \(logical\/physical\): 512B\/512B\nPartition Table: unknown/);
  assert.equal(out("parted /dev/sdc print"), "Error: Permission denied during read on /dev/sdc\n");
  assert.match(out("sudo dmesg | tail -n 1"), /^\[ +[\d.]+\] sd 0:0:2:0: \[sdc\] Attached SCSI disk\n$/);
  assert.equal(out("dmesg"), "dmesg: read kernel buffer failed: Operation not permitted\n");
});

test("parted creates a GPT table and one partition, and the kernel sees it", () => {
  const done = run(DISK_DONE.slice(2, 6), diskStart()).state;
  assert.match(out("lsblk /dev/sdc", done), /^NAME +MAJ:MIN RM SIZE RO TYPE MOUNTPOINTS\nsdc +8:32 +0 +50G +0 disk\n└─sdc1 +8:33 +0 +50G +0 part\n$/);
  assert.match(out("cat /proc/partitions", done), / 8 +33 +52427759 sdc1\n/);
  assert.equal(out("lsblk -o NAME,PTTYPE /dev/sdc", done), "NAME   PTTYPE\nsdc    gpt\n└─sdc1 gpt\n");
  assert.match(out("sudo fdisk -l /dev/sdc", done), /Disklabel type: gpt\nDisk identifier: [0-9A-F-]{36}\n\nDevice +Start +End +Sectors +Size Type\n\/dev\/sdc1 +2048 +104857566 +104855519 +50G Linux filesystem\n$/);
  assert.match(out("sudo parted /dev/sdc print", done), /^Model: QEMU QEMU HARDDISK \(scsi\)\nDisk \/dev\/sdc: 53\.7GB\nSector size \(logical\/physical\): 512B\/512B\nPartition Table: gpt\nDisk Flags: \n\nNumber  Start   End     Size    File system  Name  Flags\n 1      1049kB  53\.7GB  53\.7GB               data\n\n$/);
  assert.match(out("sudo blkid /dev/sdc1", done), /^\/dev\/sdc1: PARTLABEL="data" PARTUUID="[0-9a-f-]{36}"\n$/);
  assert.match(out("sudo wipefs /dev/sdc", done), /sdc +0x200 +gpt\nsdc +0x[0-9a-f]+ +gpt\nsdc +0x1fe +PMBR\n$/);
  assert.match(out("sudo dmesg | tail -n 1", done), / sdc: sdc1\n$/);
  assert.match(out("sudo parted /dev/sdc --script mkpart extra 1MiB 100%", done), /Can't have overlapping partitions/);
  assert.equal(out("sudo parted /dev/sdc --script rm 3", done), "Error: Partition doesn't exist.\n");
  assert.equal(out("sudo parted /dev/sdc --script mkpart data 1MiB 60GiB", run(["sudo parted /dev/sdc --script mklabel gpt"], diskStart()).state), "Error: The location 60GiB is outside of the device /dev/sdc.\n");
});

test("parted refuses to touch a disk that is in use", () => {
  const busy = "Error: Partition /dev/sdb1 is being used.  You must unmount it before you modify it with Parted.\n";
  assert.equal(out("sudo parted /dev/sdb --script mklabel gpt"), busy);
  assert.equal(out("sudo parted /dev/sdb --script rm 1"), busy);
  assert.equal(out("sudo parted /dev/sdb --script mkpart x 1MiB 2MiB"), busy);
  assert.match(out("sudo wipefs -a /dev/sdb"), /Device or resource busy/);
});

test("parted without --script asks before replacing an existing label, and interactive mode reads each line", () => {
  const labelled = run(["sudo parted /dev/sdc --script mklabel gpt"]).state;
  const asked = run(["sudo parted /dev/sdc mklabel msdos"], labelled);
  assert.match(asked.out, /^Warning: The existing disk label on \/dev\/sdc will be destroyed and all data on this disk will be lost\. Do you want to continue\?\n$/);
  assert.equal(prompt(asked.state), "Yes/No? ");
  const no = run(["No"], asked.state);
  assert.equal(prompt(no.state), "student@lab01:~$");
  assert.match(out("sudo parted /dev/sdc print", no.state), /Partition Table: gpt/);
  const yes = run(["Yes"], asked.state);
  assert.match(out("sudo parted /dev/sdc print", yes.state), /Partition Table: msdos/);
  // Interactive parted.
  let state = run(["sudo parted /dev/sdc"]).state;
  assert.equal(prompt(state), "(parted) ");
  state = run(["mklabel gpt", "mkpart data 1MiB 100%"], state).state;
  assert.equal(prompt(state), "(parted) ");
  assert.match(run(["print"], state).out, /^Model: QEMU QEMU HARDDISK/);
  state = run(["quit"], state).state;
  assert.equal(prompt(state), "student@lab01:~$");
  assert.match(out("lsblk /dev/sdc", state), /sdc1/);
});

test("fdisk edits in memory until w is pressed", () => {
  let state = run(["sudo fdisk /dev/sdc"]).state;
  assert.equal(prompt(state), "Command (m for help): ");
  const first = run(["sudo fdisk /dev/sdc"]).out;
  assert.match(first, /^Welcome to fdisk \(util-linux 2\.39\.3\)\.\nChanges will remain in memory only, until you decide to write them\.\nBe careful before using the write command\.\n\nDevice does not contain a recognized partition table\.\nCreated a new DOS \(MBR\) disklabel with disk identifier 0x[0-9a-f]{8}\.\n\n$/);
  assert.match(run(["g"], state).out, /^Created a new GPT disklabel \(GUID: [0-9A-F-]{36}\)\.\n$/);
  state = run(["g", "n"], state).state;
  assert.equal(prompt(state), "Partition number (1-128, default 1): ");
  state = run([""], state).state;
  assert.equal(prompt(state), "First sector (2048-104857566, default 2048): ");
  state = run([""], state).state;
  assert.equal(prompt(state), "Last sector, +/-sectors or +/-size{K,M,G,T,P} (2048-104857566, default 104857566): ");
  const made = run([""], state);
  assert.equal(made.out, "\nCreated a new partition 1 of type 'Linux filesystem' and of size 50 GiB.\n");
  state = made.state;
  assert.match(run(["p"], state).out, /Disklabel type: gpt\n[^\n]*\n\nDevice +Start +End +Sectors +Size Type\n\/dev\/sdc1 +2048 +104857566 +104855519 +50G Linux filesystem\n\n$/);
  // Nothing is on the disk yet.
  const outside = { ...state, session: undefined };
  assert.equal(out("lsblk -d -n -o NAME,PTTYPE /dev/sdc", outside), "sdc\n");
  assert.doesNotMatch(out("cat /proc/partitions", outside), /sdc1/);
  const quit = run(["q"], state);
  assert.equal(prompt(quit.state), "student@lab01:~$");
  assert.doesNotMatch(out("lsblk /dev/sdc", quit.state), /sdc1/);
  const written = run(["w"], state);
  assert.equal(written.out, "The partition table has been altered.\nCalling ioctl() to re-read partition table.\nSyncing disks.\n");
  assert.equal(prompt(written.state), "student@lab01:~$");
  assert.match(out("lsblk /dev/sdc", written.state), /└─sdc1 +8:33 +0 +50G +0 part/);
  assert.match(out("cat /proc/partitions", written.state), /sdc1/);
});

test("fdisk sizes, deleting and a pipe of answers", () => {
  const base = run(["sudo fdisk /dev/sdc", "g", "n", "", "", "+20G", "n", "", "", "", "p"]);
  assert.match(base.out, /\/dev\/sdc1 +2048 +41945087 +41943040 +20G Linux filesystem\n\/dev\/sdc2 +41945088 +104857566 +62912479 +30G Linux filesystem\n/);
  assert.equal(prompt(run(["d"], base.state).state), "Partition number (1,2, default 2): ");
  assert.equal(run(["d", "1"], base.state).out, "Partition 1 has been deleted.\n");
  assert.equal(run(["x"], base.state).out.endsWith("\n"), true);
  assert.equal(run(["z"], base.state).out, "z: unknown command\n");
  assert.equal(run(["n", "", "", "999999999999"], run(["sudo fdisk /dev/sdc", "g"]).state).out, "Value out of range.\n");
  assert.equal(out("fdisk /dev/sdc"), "fdisk: cannot open /dev/sdc: Permission denied\n");
  assert.equal(out("sudo fdisk /dev/sdz"), "fdisk: cannot open /dev/sdz: No such file or directory\n");
});

test("wipefs -a erases the table and partprobe and udevadm settle succeed quietly", () => {
  const done = run(DISK_DONE.slice(3, 5), diskStart()).state;
  assert.match(out("sudo wipefs -a /dev/sdc", done), /bytes were erased at offset 0x200 \(gpt\)/);
  const wiped = run(["sudo wipefs -a /dev/sdc"], done).state;
  assert.equal(out("lsblk -n /dev/sdc", wiped), "sdc    8:32   0  50G  0 disk\n");
  assert.equal(run(["sudo partprobe /dev/sdc", "udevadm settle"], done).code, 0);
  assert.equal(out("partprobe /dev/sdc"), "Error: Could not open /dev/sdc - Permission denied\n");
  assert.equal(out("udevadm bogus"), "udevadm: unsupported command 'bogus' in this simulator\n");
});

test("data disk project: starts with nothing done", () => {
  assert.deepEqual(diskStatus(diskStart()), [false, false, false, false]);
  assert.equal(diskProject!.ticket.id, "REQ-3018");
  assert.match(diskProject!.ticket.request, /CD-DATA-0003/);
});

test("data disk project: a learner completing it with parted passes every task and it survives a reload", () => {
  const done = run(DISK_DONE, diskStart()).state;
  assert.deepEqual(diskStatus(done), [true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(done));
  assert.ok(reloaded);
  assert.deepEqual(diskStatus(reloaded!), [true, true, true, true]);
  assert.match(out("lsblk /dev/sdc", reloaded!), /sdc1/);
});

test("data disk project: a learner completing it with fdisk passes every task", () => {
  const done = run(["sudo fdisk -l", "sudo fdisk /dev/sdc", "g", "n", "", "", "", "p", "w", "lsblk /dev/sdc"], diskStart()).state;
  assert.deepEqual(diskStatus(done), [true, true, true, true]);
});

test("data disk project: the common mistakes do not count", () => {
  // Partitioning without looking first.
  const blind = run(["sudo parted /dev/sdc --script mklabel gpt", "sudo parted /dev/sdc --script mkpart data 1MiB 100%", "lsblk"], diskStart()).state;
  assert.deepEqual(diskStatus(blind), [false, true, true, true]);
  // Looking only at the system disk does not identify the new one.
  assert.equal(diskStatus(run(["lsblk /dev/sda", "fdisk -l /dev/sda"], diskStart()).state)[0], false);
  // Without sudo nothing changes.
  assert.deepEqual(diskStatus(run(["lsblk", "parted /dev/sdc --script mklabel gpt", "fdisk /dev/sdc"], diskStart()).state), [true, false, false, false]);
  // The wrong disk: the old data disk is in use, and wiping it is refused.
  const wrong = run(["lsblk", "sudo parted /dev/sdb --script mklabel gpt", "sudo wipefs -a /dev/sdb"], diskStart()).state;
  assert.deepEqual(diskStatus(wrong), [true, false, false, false]);
  // A table with no partition is not enough, nor is a partition that leaves space, or MBR instead of GPT.
  const table = run(["lsblk", "sudo parted /dev/sdc --script mklabel gpt"], diskStart()).state;
  assert.deepEqual(diskStatus(table), [true, true, false, false]);
  const half = run(["lsblk", "sudo parted /dev/sdc --script mklabel gpt mkpart data 1MiB 50%"], diskStart()).state;
  assert.equal(diskStatus(half)[2], false);
  const mbr = run(["lsblk", "sudo parted /dev/sdc --script mklabel msdos mkpart primary 1MiB 100%"], diskStart()).state;
  assert.deepEqual(diskStatus(mbr), [true, false, false, false]);
  // Starting at sector 0 of the usable area but unaligned is not accepted either.
  const unaligned = run(["lsblk", "sudo parted /dev/sdc --script mklabel gpt mkpart data 2048s 100%"], diskStart()).state;
  assert.equal(diskStatus(unaligned)[2], true);
  const early = run(["lsblk", "sudo parted /dev/sdc --script mklabel gpt mkpart data 64s 100%"], diskStart()).state;
  assert.equal(diskStatus(early)[2], false);
  // Checking the result must come after the change.
  const noCheck = run(["lsblk", "sudo parted /dev/sdc --script mklabel gpt mkpart data 1MiB 100%"], diskStart()).state;
  assert.deepEqual(diskStatus(noCheck), [true, true, true, false]);
  // An fdisk session that is quit without writing leaves the disk blank.
  const unsaved = run(["lsblk", "sudo fdisk /dev/sdc", "g", "n", "", "", "", "q", "lsblk"], diskStart()).state;
  assert.deepEqual(diskStatus(unsaved), [true, false, false, false]);
});

// ---- systemd in depth: drop-ins and the "payroll API restarts every 30 seconds" project ---------

const payProject = findLinuxProject("linux-administration", "systemd-in-depth", "stop-the-payroll-api-from-restarting-every-30-seconds");
const payStart = () => startingMachine(payProject);
const payStatus = (state: MachineState) => payProject!.tasks.map((task) => task.check(state));
const DROPIN = "/etc/systemd/system/payroll-api.service.d/override.conf";
const GOOD_DROPIN = ["[Unit]", "Wants=network-online.target", "After=network-online.target", "", "[Service]", "ExecStart=", "ExecStart=/opt/payroll/bin/payroll-api --config /etc/payroll/api.conf"];
const PAY_VENDOR = "/usr/lib/systemd/system/payroll-api.service";

/** Writes the drop-in the way the lesson shows: sudo systemctl edit, type, save, exit. */
function editDropin(state: MachineState, lines: string[]) {
  let current = run(["sudo systemctl edit payroll-api"], state).state;
  assert.ok(current.editor, "systemctl edit opens an editor");
  current = keys(current, `${lines.join("<CR>")}<CR><C-o><CR><C-x>`);
  assert.equal(current.editor, undefined);
  return current;
}

test("systemd drop-ins: systemctl cat shows overrides, an empty ExecStart= clears the old one", () => {
  const start = payStart();
  assert.ok(payProject);
  assert.deepEqual(payStatus(start), [false, false, false, false, true, false, false, false]);
  assert.match(out("systemctl cat ssh", createMachine()), /^# \/usr\/lib\/systemd\/system\/ssh\.service\n\[Unit\]/);
  const edited = editDropin(start, GOOD_DROPIN);
  assert.equal(fileText(edited, DROPIN), `${GOOD_DROPIN.join("\n")}\n`);
  const cat = out("systemctl cat payroll-api", edited);
  assert.match(cat, new RegExp(`^# ${PAY_VENDOR.replaceAll("/", "\\/")}\n\\[Unit\\]`));
  assert.match(cat, /\n\n# \/etc\/systemd\/system\/payroll-api\.service\.d\/override\.conf\n\[Unit\]\nWants=network-online\.target\n/);
  assert.equal(fileText(edited, PAY_VENDOR), fileText(start, PAY_VENDOR), "the vendor file is not touched");
});

test("systemctl edit: needs root, writes only when something was typed, daemon-reload is done for you", () => {
  const start = payStart();
  const denied = run(["systemctl edit payroll-api"], start);
  assert.match(denied.out, /Failed to edit payroll-api\.service: Interactive authentication required\./);
  assert.equal(denied.state.editor, undefined);
  // Leaving without typing anything writes nothing and leaves no folder or temporary file behind.
  let state = run(["sudo systemctl edit payroll-api"], start).state;
  assert.match(state.editor!.lines.join("\n"), /### Editing \/etc\/systemd\/system\/payroll-api\.service\.d\/override\.conf/);
  assert.match(state.editor!.lines.join("\n"), /### \[Service\]\n### User=payroll/);
  state = keys(state, "<C-x>");
  assert.equal(state.editor, undefined);
  assert.equal(state.nodes[DROPIN], undefined);
  assert.equal(state.nodes["/etc/systemd/system/payroll-api.service.d"], undefined);
  // After saving, systemd has already re-read the unit: no warning on status.
  const edited = editDropin(start, GOOD_DROPIN);
  assert.doesNotMatch(out("systemctl status payroll-api", edited), /Warning/);
  assert.equal(out("sudo systemctl edit --full payroll-api", start), "systemctl: 'edit --full' is not simulated in this lab.\n");
});

test("systemd drop-ins: editing by hand needs daemon-reload, a second ExecStart= is refused", () => {
  let state = run(["sudo mkdir -p /etc/systemd/system/payroll-api.service.d"], payStart()).state;
  state = run(["sudo nano /etc/systemd/system/payroll-api.service.d/override.conf"], state).state;
  state = keys(state, "[Service]<CR>ExecStart=/opt/payroll/bin/payroll-api --config /etc/payroll/api.conf<CR><C-o><CR><C-x>");
  assert.match(out("systemctl status payroll-api", state), /^Warning: The unit file, source configuration file or drop-ins of payroll-api\.service changed on disk\. Run 'systemctl daemon-reload' to reload units\.\n/);
  assert.match(out("systemctl status payroll-api", state), /Drop-In: \/etc\/systemd\/system\/payroll-api\.service\.d\n +└─override\.conf/);
  // Without the empty ExecStart= there are two, which systemd refuses.
  const verify = run(["systemd-analyze verify payroll-api.service"], state);
  assert.match(verify.out, /payroll-api\.service: Service has more than one ExecStart= setting, which is only allowed for Type=oneshot services\. Refusing\./);
  assert.equal(verify.code, 1);
  const reloaded = run(["sudo systemctl daemon-reload", "sudo systemctl restart payroll-api"], state);
  assert.match(reloaded.out, /Failed to restart payroll-api\.service: Unit payroll-api\.service has a bad unit file setting\./);
  assert.match(out("systemctl status payroll-api", reloaded.state), /Loaded: bad-setting \(Reason: Unit payroll-api\.service has a bad unit file setting\.\)/);
  assert.match(out("journalctl -u payroll-api --no-pager", reloaded.state), /more than one ExecStart= setting/);
});

test("systemctl revert removes the overrides; list-dependencies and show report what systemd settled on", () => {
  const edited = editDropin(payStart(), GOOD_DROPIN);
  const reverted = run(["sudo systemctl revert payroll-api"], edited);
  assert.equal(reverted.out, `Removed "${DROPIN}".\nRemoved "/etc/systemd/system/payroll-api.service.d".\n`);
  assert.equal(reverted.state.nodes[DROPIN], undefined);
  assert.equal(run(["systemctl revert payroll-api"], edited).out, "Failed to revert unit: Interactive authentication required.\n");
  const show = out("systemctl show -p ExecStart,Restart,RestartUSec,NRestarts payroll-api", payStart());
  assert.match(show, /^ExecStart=\{ path=\/opt\/payroll\/payroll-api ; argv\[\]=\/opt\/payroll\/payroll-api --config \/etc\/payroll\/api\.conf ; ignore_errors=no ;/);
  assert.match(show, /\nRestart=always\n/);
  assert.match(show, /\nRestartUSec=30s\n/);
  assert.match(show, /\nNRestarts=214\n/);
  const deps = out("systemctl list-dependencies payroll-api", edited);
  assert.match(deps, /^payroll-api\.service\n/);
  assert.match(deps, /network-online\.target/);
  assert.match(out("systemctl list-dependencies --reverse payroll-api", payStart()), /└─multi-user\.target\n$/);
  assert.match(out("systemctl list-dependencies nonesuch", payStart()), /Unit nonesuch\.service not found\./);
});

test("systemd-analyze: the summary, blame and critical-chain", () => {
  const edited = editDropin(payStart(), GOOD_DROPIN);
  assert.match(out("systemd-analyze"), /^Startup finished in 2\.416s \(kernel\) \+ [\d.]+s \(userspace\) = [\d.]+s \nmulti-user\.target reached after [\d.]+s in userspace\.\n$/);
  assert.match(out("systemd-analyze blame"), /^ *[\d.]+m?s [a-z-]+\.service\n/);
  const chain = out("systemd-analyze critical-chain payroll-api.service", edited);
  assert.match(chain, /^The time when unit became active or started is printed after the "@" character\.\nThe time the unit took to start is printed after the "\+" character\.\n\npayroll-api\.service @[\d.]+s \+\d+ms\n└─network-online\.target @5\.181s\n {2}└─systemd-networkd-wait-online\.service @2\.970s \+2\.211s\n/);
  const without = out("systemd-analyze critical-chain payroll-api.service", payStart());
  assert.match(without, /payroll-api\.service @3\.\d+s \+\d+ms\n└─basic\.target @3\.480s\n/);
  assert.match(out("systemd-analyze critical-chain nonesuch.service", payStart()), /Unit nonesuch\.service not found\./);
  assert.match(out("systemd-analyze plot"), /not simulated in this lab/);
});

test("payroll project: the service starts out flapping with the wrong path", () => {
  const start = payStart();
  assert.equal(out("systemctl is-active payroll-api", start), "activating\n");
  const status = out("systemctl status payroll-api", start);
  assert.match(status, /^● payroll-api\.service - Payroll API\n {5}Loaded: loaded \(\/usr\/lib\/systemd\/system\/payroll-api\.service; enabled; preset: enabled\)\n {5}Active: activating \(auto-restart\) \(Result: exit-code\)/);
  assert.match(status, /status=203\/EXEC/);
  assert.match(status, /Scheduled restart job, restart counter is at 214\./);
  assert.match(out("sudo journalctl -u payroll-api --no-pager", start), /Unable to locate executable '\/opt\/payroll\/payroll-api': No such file or directory/);
  assert.match(out("systemctl list-units", start), /payroll-api\.service +loaded +activating +auto-restart +Payroll API/);
  assert.equal(enablementOf(start), "enabled");
  // Restarting without fixing anything does not help, and the counter keeps going.
  const again = run(["sudo systemctl restart payroll-api"], start);
  assert.match(again.out, /Job for payroll-api\.service failed/);
  assert.equal(out("systemctl show -p NRestarts --value payroll-api", again.state), "1\n");
  assert.equal(out("systemctl is-active payroll-api", again.state), "activating\n");
  assert.deepEqual(payStatus(start).filter(Boolean).length, 1);
});

function enablementOf(state: MachineState) {
  return out("systemctl is-enabled payroll-api", state).trim();
}

test("payroll project: a learner completes it with a drop-in", () => {
  let state = payStart();
  state = run(["systemctl cat payroll-api"], state).state;
  assert.deepEqual(payStatus(state).slice(0, 2), [true, false]);
  state = run(["sudo journalctl -u payroll-api --no-pager -n 20"], state).state;
  assert.deepEqual(payStatus(state).slice(0, 2), [true, true]);
  state = editDropin(state, GOOD_DROPIN);
  assert.deepEqual(payStatus(state), [true, true, true, true, true, false, false, false]);
  state = run(["systemd-analyze verify payroll-api.service"], state).state;
  assert.equal(payStatus(state)[5], true);
  assert.equal(run(["systemd-analyze verify payroll-api.service"], state).code, 0);
  state = run(["sudo systemctl restart payroll-api"], state).state;
  assert.deepEqual(payStatus(state), [true, true, true, true, true, true, true, false]);
  assert.equal(out("systemctl is-active payroll-api", state), "active\n");
  assert.equal(out("systemctl show -p NRestarts --value payroll-api", state), "0\n");
  state = run(["systemd-analyze critical-chain payroll-api.service"], state).state;
  assert.equal(payStatus(state)[7], false, "the status check is still missing");
  state = run(["systemctl status payroll-api"], state).state;
  assert.deepEqual(payStatus(state), [true, true, true, true, true, true, true, true]);
  // The vendor file was never touched, the learner's progress survives a reload.
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(payStatus(reloaded), [true, true, true, true, true, true, true, true]);
  assert.equal(out("systemctl is-active payroll-api", reloaded), "active\n");
});

test("payroll project: the common mistakes are not accepted", () => {
  // Editing the vendor unit directly fixes the symptom but fails the task, and so does a full copy in /etc.
  const edited = payStart();
  const vendorNode = edited.nodes[PAY_VENDOR];
  assert.equal(vendorNode.type, "file");
  if (vendorNode.type === "file") vendorNode.content = vendorNode.content.replace("/opt/payroll/payroll-api", "/opt/payroll/bin/payroll-api");
  let state = run(["sudo systemctl daemon-reload", "sudo systemctl restart payroll-api"], edited).state;
  assert.equal(out("systemctl is-active payroll-api", state), "active\n");
  assert.equal(payStatus(state)[4], false, "vendor file edited");
  // A drop-in without the empty ExecStart= is refused by verify and by systemd.
  state = run(["sudo mkdir -p /etc/systemd/system/payroll-api.service.d"], payStart()).state;
  state = run(["sudo nano /etc/systemd/system/payroll-api.service.d/10-fix.conf"], state).state;
  state = keys(state, "[Service]<CR>ExecStart=/opt/payroll/bin/payroll-api --config /etc/payroll/api.conf<CR><C-o><CR><C-x>");
  assert.equal(payStatus(state)[2], false, "two ExecStart lines is not a fix");
  // Ordering only: the path is still wrong, so the service still flaps.
  state = editDropin(payStart(), ["[Unit]", "Wants=network-online.target", "After=network-online.target"]);
  assert.deepEqual(payStatus(state).slice(2, 4), [false, true]);
  state = run(["sudo systemctl restart payroll-api"], state).state;
  assert.equal(out("systemctl is-active payroll-api", state), "activating\n");
  assert.equal(payStatus(state)[6], false);
  // The path fixed but After= only (no Wants=) is not enough, and neither is network.target.
  state = editDropin(payStart(), ["[Unit]", "After=network-online.target", "", "[Service]", "ExecStart=", "ExecStart=/opt/payroll/bin/payroll-api --config /etc/payroll/api.conf"]);
  assert.deepEqual(payStatus(state).slice(2, 4), [true, false]);
  state = editDropin(payStart(), ["[Unit]", "Wants=network.target", "After=network.target", "", "[Service]", "ExecStart=", "ExecStart=/opt/payroll/bin/payroll-api --config /etc/payroll/api.conf"]);
  assert.deepEqual(payStatus(state).slice(2, 4), [true, false]);
  // Fixed on disk but not reloaded or restarted: the service is still flapping.
  state = editDropin(payStart(), GOOD_DROPIN);
  assert.equal(payStatus(state)[6], false);
  // Reverting the drop-in puts the failure back.
  const back = run(["sudo systemctl revert payroll-api", "sudo systemctl restart payroll-api"], editDropin(payStart(), GOOD_DROPIN));
  assert.equal(out("systemctl is-active payroll-api", back.state), "activating\n");
});


// ---- logical volume management ---------------------------------------------------------------

const lvmProject = findLinuxProject("linux-administration", "logical-volume-management", "grow-a-full-volume-without-downtime");
const lvmStart = () => startingMachine(lvmProject);
const lvmStatus = (state: MachineState) => lvmProject!.tasks.map((task) => task.check(state));
const LVM_LOOK = ["sudo vgs", "sudo lvs", "df -h /srv/finance"];

test("lvm project: the volume group is full and the tools describe it", () => {
  assert.ok(lvmProject);
  assert.deepEqual(lvmStatus(lvmStart()), [false, false, false, false, false, false]);
  assert.equal(out("sudo pvs", lvmStart()), "  PV         VG      Fmt  Attr PSize   PFree\n  /dev/sdb1  vg_data lvm2 a--  <50.00g    0 \n");
  assert.equal(out("sudo vgs", lvmStart()), "  VG      #PV #LV #SN Attr   VSize   VFree\n  vg_data   1   1   0 wz--n- <50.00g    0 \n");
  assert.equal(out("sudo lvs", lvmStart()), "  LV         VG      Attr       LSize\n  lv_finance vg_data -wi-ao---- <50.00g\n");
  assert.equal(out("sudo vgs -o vg_name,vg_size,vg_free", lvmStart()), "  VG      VSize   VFree\n  vg_data <50.00g    0 \n");
  assert.match(out("sudo vgdisplay vg_data", lvmStart()), /VG Size +<50\.00 GiB\n[^]*Total PE +12799\n  Alloc PE \/ Size +12799 \/ <50\.00 GiB\n  Free  PE \/ Size +0 \/ 0 /);
  assert.match(out("sudo lvdisplay /dev/vg_data/lv_finance", lvmStart()), /LV Path +\/dev\/vg_data\/lv_finance\n[^]*LV Size +<50\.00 GiB\n  Current LE +12799/);
  assert.match(out("df -h /srv/finance", lvmStart()), /^Filesystem +Size +Used Avail Use% Mounted on\n\/dev\/mapper\/vg_data-lv_finance +49G +46G +2\.\dG +95% \/srv\/finance\n$/);
  assert.match(out("lsblk", lvmStart()), /sdb +8:16 +0 +50G +0 disk\n└─sdb1 +8:17 +0 +50G +0 part\n  └─vg_data-lv_finance +252:0 +0 +50G +0 lvm +\/srv\/finance\nsdc +8:32 +0 +25G +0 disk\n/);
  assert.equal(out("ls -l /dev/vg_data/", lvmStart()).includes("lv_finance -> ../dm-0"), true);
  // LVM commands need root.
  assert.equal(run(["vgs"], lvmStart()).code, 5);
  assert.match(out("lvs", lvmStart()), /Permission denied/);
});

test("lvm project: the volume cannot grow until the group has free space", () => {
  const start = lvmStart();
  assert.equal(out("sudo lvextend -L +20G /dev/vg_data/lv_finance", start), "  Insufficient free space: 5120 extents needed, but only 0 available\n");
  assert.equal(run(["sudo lvextend -L +20G /dev/vg_data/lv_finance"], start).code, 5);
  assert.equal(out("sudo lvextend -L 20G /dev/vg_data/lv_finance", start), "  New size given (5120 extents) not larger than existing size (12799 extents)\n");
  assert.equal(out("sudo lvextend -L +20G /dev/vg_data/nope", start), '  Failed to find logical volume "vg_data/nope"\n');
  assert.equal(out("sudo pvcreate /dev/sdb1", start), '  Can\'t initialize physical volume "/dev/sdb1" of volume group "vg_data" without -ff\n  /dev/sdb1: physical volume not initialized.\n');
  assert.equal(out("sudo pvcreate /dev/sda2", start), "  Can't open /dev/sda2 exclusively.  Mounted filesystem?\n");
  assert.equal(out("sudo pvcreate /dev/sdb", start), "  Cannot use /dev/sdb: device is partitioned\n");
  assert.equal(out("sudo pvcreate /dev/sdz", start), "  Device /dev/sdz not found.\n");
});

test("lvm project: a learner completing the work, step by step", () => {
  let state = run(LVM_LOOK, lvmStart()).state;
  assert.deepEqual(lvmStatus(state), [true, false, false, false, false, false]);
  state = run(["sudo pvcreate /dev/sdc"], state).state;
  assert.equal(out("sudo pvs", state), "  PV         VG      Fmt  Attr PSize   PFree\n  /dev/sdb1  vg_data lvm2 a--  <50.00g      0 \n  /dev/sdc           lvm2 ---  <25.00g <25.00g\n");
  state = run(["sudo vgextend vg_data /dev/sdc"], state).state;
  assert.equal(out("sudo vgs", state), "  VG      #PV #LV #SN Attr   VSize  VFree\n  vg_data   2   1   0 wz--n- 74.99g <25.00g\n");
  assert.deepEqual(lvmStatus(state), [true, true, false, false, false, false]);
  const extended = run(["sudo lvextend -L +20G /dev/vg_data/lv_finance"], state);
  assert.equal(extended.code, 0);
  assert.match(extended.out, /Size of logical volume vg_data\/lv_finance changed from <50\.00 GiB \(12799 extents\) to <70\.00 GiB \(17919 extents\)\.\n  Logical volume vg_data\/lv_finance successfully resized\.\n/);
  state = extended.state;
  assert.deepEqual(lvmStatus(state), [true, true, true, false, false, false]);
  // The volume is bigger but the filesystem is not: df still shows the old size.
  assert.match(out("df -h /srv/finance", state), /49G +46G +2\.\dG +95%/);
  assert.match(out("sudo lvs", state), /<70\.00g/);
  // The filesystem tool takes the device for ext4. The mount point is refused.
  assert.match(run(["sudo resize2fs /srv/finance"], state).out, /^resize2fs 1\.47\.0/);
  assert.match(out("sudo resize2fs /srv/finance", state), /Couldn't find valid filesystem superblock/);
  assert.match(out("sudo xfs_growfs /srv/finance", state), /xfs_growfs: \/srv\/finance is not a mounted XFS filesystem/);
  assert.equal(out("resize2fs /dev/vg_data/lv_finance", state).includes("Permission denied"), true);
  const grown = run(["sudo resize2fs /dev/vg_data/lv_finance"], state);
  assert.equal(grown.code, 0);
  assert.match(grown.out, /Filesystem at \/dev\/vg_data\/lv_finance is mounted on \/srv\/finance; on-line resizing required\nold_desc_blocks = 7, new_desc_blocks = 9\nThe filesystem on \/dev\/vg_data\/lv_finance is now 18349056 \(4k\) blocks long\./);
  state = grown.state;
  assert.deepEqual(lvmStatus(state), [true, true, true, true, false, false]);
  assert.match(out("sudo resize2fs /dev/vg_data/lv_finance", state), /already 18349056 \(4k\) blocks long\.  Nothing to do!/);
  state = run(["df -h /srv/finance", "sudo lvs"], state).state;
  assert.deepEqual(lvmStatus(state), [true, true, true, true, true, false]);
  assert.match(out("df -h /srv/finance", state), /\/dev\/mapper\/vg_data-lv_finance +68G +46G +2\dG +68% \/srv\/finance/);
  assert.match(out("lsblk", state), /sdc +8:32 +0 +25G +0 disk\n└─vg_data-lv_finance +252:0 +0 +70G +0 lvm +\/srv\/finance\n/);
  assert.match(out("lsblk", state), /└─sdb1 +8:17 +0 +50G +0 part\n  └─vg_data-lv_finance/);
  state = run(['echo "INC-3020 Rob Singh: lv_finance grown from 50 GiB to 70 GiB, online." > ~/change-record.txt'], state).state;
  assert.deepEqual(lvmStatus(state), [true, true, true, true, true, true]);
  // Progress survives a reload, and the project never unmounted the database volume.
  const reloaded = parseLinux(serializeLinux(state));
  assert.ok(reloaded);
  assert.deepEqual(lvmStatus(reloaded), [true, true, true, true, true, true]);
  assert.match(out("sudo vgs", reloaded), /vg_data +2 +1/);
});

test("lvm project: lvextend -r and vgextend do the whole job in fewer steps", () => {
  let state = run([...LVM_LOOK, "sudo vgextend vg_data /dev/sdc"], lvmStart()).state;
  const first = run(["sudo vgextend vg_data /dev/sdc"], state);
  assert.equal(first.code, 5);
  assert.match(first.out, /Physical volume '\/dev\/sdc' is already in volume group 'vg_data'/);
  const result = run(["sudo lvextend -r -L +20G /dev/mapper/vg_data-lv_finance"], state);
  assert.equal(result.code, 0);
  assert.match(result.out, /resize2fs 1\.47\.0[^]*is now 18349056 \(4k\) blocks long\.\n\n  Logical volume vg_data\/lv_finance successfully resized\./);
  state = run(["df -h", "lvs"], result.state).state;
  state = run(["sudo lvs", 'echo "Rob Singh asked: lv_finance 50 to 70 GiB" > ~/change-record.txt'], state).state;
  assert.deepEqual(lvmStatus(state), [true, true, true, true, true, true]);
  // vgextend prepares a new disk on its own, with pvcreate's defaults.
  const direct = run(["sudo vgextend vg_data /dev/sdc"], lvmStart());
  assert.match(direct.out, /Physical volume "\/dev\/sdc" successfully created\.\n  Volume group "vg_data" successfully extended\n/);
  assert.match(out("lsblk -f /dev/sdc", direct.state), /^NAME FSTYPE +FSVER +LABEL UUID/);
  assert.match(out("lsblk -f /dev/sdc", direct.state), /sdc +LVM2_member +LVM2 001 +\S+/);
  assert.equal(run(["sudo lvextend -l +100%FREE vg_data/lv_finance"], direct.state).code, 0);
  assert.match(out("sudo lvs", run(["sudo lvextend -l +100%FREE vg_data/lv_finance"], direct.state).state), /<75\.00g|74\.99g/);
});

test("lvm project: the common mistakes are not accepted", () => {
  // Extending the volume but not the filesystem leaves df unchanged and fails the filesystem task.
  let state = run([...LVM_LOOK, "sudo pvcreate /dev/sdc", "sudo vgextend vg_data /dev/sdc", "sudo lvextend -L +20G /dev/vg_data/lv_finance", "df -h", "sudo lvs"], lvmStart()).state;
  assert.deepEqual(lvmStatus(state).slice(0, 5), [true, true, true, false, false]);
  // Changing things before looking fails the review task.
  const blind = run(["sudo pvcreate /dev/sdc", ...LVM_LOOK], lvmStart()).state;
  assert.equal(lvmStatus(blind)[0], false);
  // Asking for 20 GB in total, or for far more than 20 GB, is not what was asked.
  const added = run(["sudo vgextend vg_data /dev/sdc"], lvmStart()).state;
  assert.equal(lvmStatus(run(["sudo lvextend -l +100%FREE vg_data/lv_finance"], added).state)[2], false);
  assert.equal(lvmStatus(run(["sudo lvextend -L +10G vg_data/lv_finance"], added).state)[2], false);
  assert.equal(lvmStatus(run(["sudo lvextend -L 70G vg_data/lv_finance"], added).state)[2], true);
  // The database stays open: the volume cannot be unmounted, and a learner who tries stays mounted.
  assert.equal(out("sudo umount /srv/finance", lvmStart()), "umount: /srv/finance: target is busy.\n");
  assert.equal(run(["sudo umount /srv/finance"], lvmStart()).code, 32);
  assert.equal(out("umount /srv/finance", lvmStart()), "umount: /srv/finance: must be superuser to unmount.\n");
  assert.match(out("df /srv/finance", run(["sudo umount /srv/finance"], lvmStart()).state), /\/srv\/finance\n$/);
  // A change record that does not name the volume or the sizes is not enough.
  state = run(["echo done > ~/change-record.txt"], state).state;
  assert.equal(lvmStatus(state)[5], false);
  // The other disks are left alone and the earlier disk project is unaffected.
  assert.match(out("lsblk -d -o NAME,SERIAL", lvmStart()), /sdb +CD-ARCH-0002\nsdc +CD-DATA-0003/);
  assert.equal(out("sudo pvs", createMachine()), "");
});

const distro = findLinuxProject("linux-administration", "what-linux-is-and-where-it-runs", "pick-a-distribution-for-a-small-office-server");
const distroStart = () => startingMachine(distro);
const distroStatus = (state: MachineState) => distro!.tasks.map((task) => task.check(state));
const DISTRO_LOOK = ["uname -r", "systemd-detect-virt", "cat /etc/os-release", "cat candidates/*.txt"];
const DISTRO_REPORT = (pick: string, pm: string, support: string) =>
  `echo "Ubuntu Server LTS: Debian family, apt, standard support until April 2029" > recommendation.txt && ` +
  `echo "Rocky Linux: Red Hat family, dnf, standard support until May 2032" >> recommendation.txt && ` +
  `echo "Fedora Server: Red Hat family, dnf, support only about 13 months" >> recommendation.txt && ` +
  `echo "I recommend ${pick}: free, long-term, ${pm}, ${support}" >> recommendation.txt`;

test("distribution project: systemd-detect-virt reports the hypervisor", () => {
  assert.equal(out("systemd-detect-virt"), "kvm\n");
  assert.equal(run(["systemd-detect-virt --bogus"]).code, 1);
  assert.match(out("ls /usr/bin | grep systemd-detect"), /systemd-detect-virt/);
});

test("distribution project: a fresh machine has the candidates and completes nothing", () => {
  assert.ok(distro);
  assert.deepEqual(distroStatus(distroStart()), [false, false, false, false, false]);
  assert.match(out("ls candidates", distroStart()), /rocky-linux\.txt/);
  assert.match(out("cat candidates/rocky-linux.txt", distroStart()), /until May 2032/);
  assert.deepEqual(distroStatus(createMachine()), [false, false, false, false, false]);
});

test("distribution project: a learner who does the work passes every task", () => {
  const state = run([...DISTRO_LOOK, DISTRO_REPORT("Rocky Linux", "dnf is the package manager to learn", "supported until 2032")], distroStart()).state;
  assert.deepEqual(distroStatus(state), [true, true, true, true, true]);
  // The work survives a reload.
  assert.deepEqual(distroStatus(parseLinux(serializeLinux(state))!), [true, true, true, true, true]);
});

test("distribution project: the common mistakes are not accepted", () => {
  // Recommending without looking at the machine or reading the candidates.
  const blind = run([DISTRO_REPORT("Rocky Linux", "dnf", "supported until 2032")], distroStart()).state;
  assert.deepEqual(distroStatus(blind), [false, false, false, true, true]);
  // Reading only one candidate.
  assert.equal(distroStatus(run(["cat candidates/rocky-linux.txt"], distroStart()).state)[2], false);
  // Ubuntu LTS ends in 2029, short of five years: a label is not a date.
  const ubuntu = run([...DISTRO_LOOK, DISTRO_REPORT("Ubuntu Server LTS", "apt", "long-term support")], distroStart()).state;
  assert.equal(distroStatus(ubuntu)[4], false);
  // Fedora's interim release is never the answer.
  const fedora = run([...DISTRO_LOOK, DISTRO_REPORT("Fedora Server", "dnf", "newest features 2032")], distroStart()).state;
  assert.equal(distroStatus(fedora)[4], false);
  // A recommendation with no comparison of the candidates.
  const bare = run([...DISTRO_LOOK, 'echo "I recommend Rocky Linux, dnf, until 2032" > recommendation.txt'], distroStart()).state;
  assert.deepEqual(distroStatus(bare), [true, true, true, false, true]);
  // A failed command does not count as looking.
  assert.equal(distroStatus(run(["uname -r", "systemd-detect-virt --bogus"], distroStart()).state)[0], false);
});

const mountP = findLinuxProject("linux-administration", "filesystems-and-mounting", "mount-the-new-data-disk-permanently");
const mountStart = () => startingMachine(mountP);
const mountStatus = (state: MachineState) => mountP!.tasks.map((task) => task.check(state));
const MOUNT_UUID = () => run(["sudo mkfs.ext4 -L appdata /dev/sdc1", "sudo blkid /dev/sdc1"], mountStart()).state.disks![2].parts[0].uuid!;
const FSTAB_LINE = (uuid: string, options = "defaults,nofail", pass = "2") => `echo "UUID=${uuid} /data ext4 ${options} 0 ${pass}" | sudo tee -a /etc/fstab`;
const MOUNT_LOOK = ["lsblk -f"];
const MOUNT_DO = (uuid: string) => [
  ...MOUNT_LOOK,
  "sudo mkfs.ext4 -L appdata /dev/sdc1",
  "sudo mkdir -p /data",
  "sudo mount /dev/sdc1 /data",
  "sudo chown appuser:appuser /data",
  "sudo cp /etc/fstab /etc/fstab.bak",
  FSTAB_LINE(uuid),
  "sudo systemctl daemon-reload",
  "sudo umount /data",
  "sudo mount -a",
  "sudo reboot",
  "findmnt /data",
];

test("mount project: a fresh machine has the partition, the fstab and no filesystem", () => {
  assert.ok(mountP);
  assert.deepEqual(mountStatus(mountStart()), [false, false, false, false, false, false, false, false, false]);
  assert.match(out("lsblk -f", mountStart()), /sdc\n└─sdc1 *\n/);
  assert.match(out("cat /etc/fstab", mountStart()), /\/srv\/archive +ext4 +defaults,nofail/);
  assert.match(out("cat sam-fstab-draft.txt", mountStart()), /defaults, nofail/);
  assert.match(out("getent passwd appuser", mountStart()), /^appuser:/);
  assert.equal(run(["ls /data"], mountStart()).code, 2);
});

test("mount project: mkfs output and checks", () => {
  const made = run(["sudo mkfs.ext4 -L appdata /dev/sdc1"], mountStart());
  assert.match(made.out, /^mke2fs 1\.47\.0 \(5-Feb-2023\)\nCreating filesystem with \d+ 4k blocks and \d+ inodes\nFilesystem UUID: [0-9a-f-]{36}\n/);
  assert.match(made.out, /Creating journal \(65536 blocks\): done/);
  assert.match(out("lsblk -f", made.state), /sdc1 +ext4 +1\.0 +appdata +[0-9a-f-]{36}/);
  assert.match(out("sudo blkid /dev/sdc1", made.state), /^\/dev\/sdc1: LABEL="appdata" UUID="[0-9a-f-]{36}" BLOCK_SIZE="4096" TYPE="ext4"/);
  // Not root, a missing device, a mounted device, a device that holds data, and the whole disk.
  assert.match(run(["mkfs.ext4 /dev/sdc1"], mountStart()).out, /Permission denied while trying to determine filesystem size/);
  assert.match(run(["sudo mkfs.ext4 /dev/sdz1"], mountStart()).out, /does not exist and no size was specified/);
  assert.match(run(["sudo mkfs.ext4 /dev/sdb1"], mountStart()).out, /is mounted; will not make a filesystem here!/);
  assert.match(run(["sudo mkfs.ext4 /dev/sdc1"], made.state).out, /contains a ext4 file system labelled 'appdata'\nProceed anyway\? \(y,N\)/);
  assert.match(run(["sudo mkfs.ext4 /dev/sdc"], mountStart()).out, /contains a gpt partition table/);
  assert.match(run(["sudo mkfs.xfs /dev/sdc1"], made.state).out, /appears to contain an existing filesystem \(ext4\)\.\nmkfs\.xfs: Use the -f option to force overwrite\./);
  const xfs = run(["sudo mkfs.xfs -L appdata /dev/sdc1"], mountStart());
  assert.match(xfs.out, /^meta-data=\/dev\/sdc1 +isize=512 +agcount=4/);
  assert.match(out("lsblk -f", xfs.state), /sdc1 +xfs +5 +appdata/);
  assert.equal(run(["sudo mkfs -t ext4 -L appdata /dev/sdc1"], mountStart()).state.disks![2].parts[0].fstype, "ext4");
});

test("mount project: mount, findmnt, df and umount behave like the real tools", () => {
  const formatted = run(["sudo mkfs.ext4 -L appdata /dev/sdc1"], mountStart()).state;
  assert.equal(run(["sudo mount /dev/sdc1 /data"], formatted).out, "mount: /data: mount point does not exist.\n");
  assert.equal(run(["mount /dev/sdc1 /mnt"], formatted).out, "mount: /mnt: must be superuser to use mount.\n");
  assert.equal(run(["sudo mount /dev/sdz1 /mnt"], formatted).out, "mount: /mnt: special device /dev/sdz1 does not exist.\n");
  assert.match(run(["sudo mount /dev/sdc1 /mnt"], mountStart()).out, /wrong fs type, bad option, bad superblock on \/dev\/sdc1/);
  assert.match(run(["sudo mount -t xfs /dev/sdc1 /mnt"], formatted).out, /wrong fs type/);
  const mounted = run(["sudo mkdir -p /data", "sudo mount /dev/sdc1 /data"], formatted);
  assert.equal(mounted.code, 0);
  assert.match(out("findmnt /data", mounted.state), /^TARGET SOURCE +FSTYPE OPTIONS\n\/data +\/dev\/sdc1 ext4 +rw,relatime\n$/);
  assert.match(out("mount", mounted.state), /\/dev\/sdc1 on \/data type ext4 \(rw,relatime\)/);
  assert.match(out("df -h /data", mounted.state), /\/dev\/sdc1 +\d+G +24K +\d+G +1% \/data/);
  assert.match(out("lsblk -f", mounted.state), /sdc1 +ext4 +1\.0 +appdata +[0-9a-f-]{36} +\d+G +1% \/data/);
  assert.match(out("sudo ls /data", mounted.state), /lost\+found/);
  assert.match(run(["sudo mount /dev/sdc1 /data"], mounted.state).out, /already mounted on \/data/);
  assert.equal(run(["sudo mount -o remount,ro /data", "findmnt -o TARGET,OPTIONS /data"], mounted.state).out, "TARGET OPTIONS\n/data  ro,relatime\n");
  assert.equal(run(["findmnt /nowhere"], mounted.state).code, 1);
  // Unmounting: from inside the mount point the target is busy, and mkfs refuses a mounted partition.
  const inside = run(["cd /data"], mounted.state);
  assert.equal(run(["sudo umount /data"], inside.state).out, "umount: /data: target is busy.\n");
  assert.match(out("sudo fuser -vm /data", inside.state), /USER +PID ACCESS COMMAND\n\/data: +student +\d+ \.\.c\.\. bash/);
  assert.match(run(["sudo mkfs.ext4 /dev/sdc1"], mounted.state).out, /is mounted; will not make a filesystem here!/);
  const apart = run(["sudo umount /data"], mounted.state);
  assert.equal(apart.out, "");
  assert.match(out("lsblk -f", apart.state), /sdc1 +ext4 +1\.0 +appdata +[0-9a-f-]{36} *\n/);
  assert.equal(run(["sudo umount /data"], apart.state).out, "umount: /data: not mounted.\n");
  assert.equal(run(["sudo umount /"], mounted.state).out, "umount: /: target is busy.\n");
  // Files the filesystem holds come back; what was under the mount point is hidden while mounted.
  const files = run(["sudo mkdir -p /data", "echo under | sudo tee /data/under.txt", "sudo mount /dev/sdc1 /data", "echo on-disk | sudo tee /data/disk.txt"], formatted);
  assert.equal(run(["sudo ls /data"], files.state).out.includes("under.txt"), false);
  const swapped = run(["sudo umount /data", "ls /data"], files.state);
  assert.equal(swapped.out, "under.txt\n");
  assert.match(run(["sudo mount /dev/sdc1 /data", "cat /data/disk.txt"], swapped.state).out, /on-disk/);
});

test("mount project: fstab, mount -a, findmnt --verify and reboot", () => {
  const uuid = MOUNT_UUID();
  const base = run(["sudo mkfs.ext4 -L appdata /dev/sdc1", "sudo mkdir -p /data"], mountStart()).state;
  // A bad line is reported by mount -a while the learner is still logged in.
  const typo = run([`echo "UUID=${uuid.slice(0, -1)} /data ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab`, "sudo mount -a"], base);
  assert.equal(typo.out, `mount: /data: can't find UUID=${uuid.slice(0, -1)}.\n`);
  assert.equal(typo.code, 32);
  assert.match(out("sudo findmnt --verify", typo.state), /unreachable on boot required source: UUID=/);
  assert.equal(typo.state.mountRuns!.at(-1)!.ok, false);
  // Sam's draft has a space in the options field, which makes it seven fields.
  const sam = run(["tail -1 sam-fstab-draft.txt | sudo tee -a /etc/fstab", "sudo mount -a"], base);
  assert.match(sam.out, /parse error at line 7 -- ignored/);
  assert.equal(sam.state.mountRuns!.at(-1)!.ok, false);
  // A good line mounts at mount -a, a second run is silent, and findmnt --verify is clean.
  const good = run([FSTAB_LINE(uuid), "sudo mount -a"], base);
  assert.equal(good.out, "");
  assert.equal(good.code, 0);
  assert.equal(good.state.disks![2].parts[0].mount, "/data");
  assert.equal(out("sudo mount -a", good.state), "");
  assert.equal(out("sudo findmnt --verify", good.state), "Success, no errors or warnings detected\n");
  assert.equal(run(["mount -a"], good.state).out, "mount: only root can do that\n");
  assert.equal(run(["sudo mount /data"], base).out, "mount: /data: can't find in /etc/fstab.\n");
  assert.equal(run([FSTAB_LINE(uuid), "sudo mount /data"], base).state.disks![2].parts[0].mount, "/data");
  // Reboot: needs root, unmounts, then mounts what fstab asks for. A bad line without nofail ends in emergency mode.
  assert.match(run(["reboot"], good.state).out, /Interactive authentication required/);
  const rebooted = run(["sudo reboot"], good.state);
  assert.match(rebooted.out, /Broadcast message/);
  assert.deepEqual(rebooted.state.boots, [{ mounted: ["/srv/archive", "/data"], emergency: false }]);
  const noFail = run([`echo "UUID=${uuid.slice(0, -1)} /data ext4 defaults 0 2" | sudo tee -a /etc/fstab`, "sudo reboot"], base);
  assert.match(noFail.out, /Failed to mount \/data/);
  assert.match(noFail.out, /emergency mode/);
  assert.equal(noFail.state.boots![0].emergency, true);
  const softFail = run([`echo "UUID=${uuid.slice(0, -1)} /data ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab`, "sudo reboot"], base);
  assert.equal(softFail.state.boots![0].emergency, false);
  assert.deepEqual(softFail.state.boots![0].mounted, ["/srv/archive"]);
});

test("mount project: e2fsck and fsck refuse a mounted writable filesystem", () => {
  const formatted = run(["sudo mkfs.ext4 -L appdata /dev/sdc1"], mountStart()).state;
  assert.match(out("sudo e2fsck -n /dev/sdc1", formatted), /^e2fsck 1\.47\.0 \(5-Feb-2023\)\nappdata: clean, 11\/\d+ files, \d+\/\d+ blocks\n$/);
  assert.match(out("sudo e2fsck -f /dev/sdc1", formatted), /Pass 5: Checking group summary information\nappdata: 11\/\d+ files \(0\.0% non-contiguous\)/);
  assert.match(out("sudo fsck /dev/sdc1", formatted), /^fsck from util-linux 2\.39\.3\ne2fsck 1\.47\.0/);
  const mounted = run(["sudo mkdir /data", "sudo mount /dev/sdc1 /data"], formatted).state;
  const refused = run(["sudo e2fsck -f /dev/sdc1"], mounted);
  assert.match(refused.out, /\/dev\/sdc1 is mounted\.\ne2fsck: Cannot continue, aborting\./);
  assert.equal(refused.code, 8);
  assert.match(out("sudo e2fsck -n /dev/sdc1", mounted), /Warning!  \/dev\/sdc1 is mounted\./);
  assert.match(out("sudo tune2fs -l /dev/sdc1", mounted), /Filesystem volume name: +appdata\nLast mounted on: +\/data\nFilesystem UUID: +[0-9a-f-]{36}/);
  assert.match(out("sudo e2fsck -n /dev/sdb1", mountStart()), /Warning!  \/dev\/sdb1 is mounted\./);
});

test("mount project: a learner who does the work passes every task", () => {
  const uuid = MOUNT_UUID();
  const state = run(MOUNT_DO(uuid), mountStart()).state;
  assert.deepEqual(mountStatus(state), [true, true, true, true, true, true, true, true, true]);
  assert.equal(state.disks![1].parts[0].mount, "/srv/archive");
  // The work survives a reload.
  assert.deepEqual(mountStatus(parseLinux(serializeLinux(state))!), [true, true, true, true, true, true, true, true, true]);
  // And a reload mid-way keeps the filesystem and what was written on it.
  const midway = parseLinux(serializeLinux(run(["sudo mkfs.ext4 -L appdata /dev/sdc1", "sudo mkdir /data", "sudo mount /dev/sdc1 /data", "echo hi | sudo tee /data/a.txt", "sudo umount /data"], mountStart()).state))!;
  assert.equal(run(["sudo mount /dev/sdc1 /data", "cat /data/a.txt"], midway).out, "hi\n");
});

test("mount project: the common mistakes are not accepted", () => {
  const uuid = MOUNT_UUID();
  // Formatting before looking at the disks.
  const blind = run(MOUNT_DO(uuid).slice(1), mountStart()).state;
  assert.equal(mountStatus(blind)[0], false);
  // Plain lsblk shows no filesystem information, so it is not the look the lesson teaches.
  assert.equal(mountStatus(run(["lsblk", "sudo mkfs.ext4 -L appdata /dev/sdc1"], mountStart()).state)[0], false);
  // Wrong label, wrong filesystem type.
  assert.equal(mountStatus(run(["lsblk -f", "sudo mkfs.ext4 -L data /dev/sdc1"], mountStart()).state)[1], false);
  assert.equal(mountStatus(run(["lsblk -f", "sudo mkfs.xfs -L appdata /dev/sdc1"], mountStart()).state)[1], false);
  // Ownership set before the mount belongs to the hidden folder, and the new filesystem is owned by root.
  const early = run(["lsblk -f", "sudo mkfs.ext4 -L appdata /dev/sdc1", "sudo mkdir /data", "sudo chown appuser:appuser /data", "sudo mount /dev/sdc1 /data"], mountStart()).state;
  assert.deepEqual(mountStatus(early).slice(2, 4), [true, false]);
  // ...but that ownership does come back if the filesystem is unmounted.
  assert.equal(out("stat -c %U /data", run(["sudo umount /data"], early).state), "appuser\n");
  // Skipping the backup, or copying it after the edit.
  const late = run([...MOUNT_DO(uuid).slice(0, 5), FSTAB_LINE(uuid), "sudo cp /etc/fstab /etc/fstab.bak"], mountStart()).state;
  assert.equal(mountStatus(late)[4], false);
  // fstab lines that are wrong: a device name, a label, spaces in the options, no nofail, wrong pass, wrong type.
  const base = run(MOUNT_DO(uuid).slice(0, 6), mountStart()).state;
  const withLine = (line: string) => mountStatus(run([`echo "${line}" | sudo tee -a /etc/fstab`], base).state)[5];
  assert.equal(withLine("/dev/sdc1 /data ext4 defaults,nofail 0 2"), false);
  assert.equal(withLine("LABEL=appdata /data ext4 defaults,nofail 0 2"), false);
  assert.equal(withLine(`UUID=${uuid} /data ext4 defaults, nofail 0 2`), false);
  assert.equal(withLine(`UUID=${uuid} /data ext4 defaults 0 2`), false);
  assert.equal(withLine(`UUID=${uuid} /data ext4 defaults,nofail 0 1`), false);
  assert.equal(withLine(`UUID=${uuid} /data xfs defaults,nofail 0 2`), false);
  assert.equal(withLine(`UUID=${uuid} /data ext4 defaults,nofail 0 2`), true);
  // Rebooting without testing with mount -a, or testing before the line exists.
  const noTest = run([...MOUNT_DO(uuid).slice(0, 7), "sudo reboot"], mountStart()).state;
  assert.deepEqual([mountStatus(noTest)[6], mountStatus(noTest)[7]], [false, true]);
  const early2 = run([...MOUNT_DO(uuid).slice(0, 5), "sudo mount -a", FSTAB_LINE(uuid), "sudo reboot"], mountStart()).state;
  assert.equal(mountStatus(early2)[6], false);
  // A reboot that leaves /data unmounted is not a pass: the typo line without nofail ends in emergency mode.
  const broken = run([...MOUNT_DO(uuid).slice(0, 5), `echo "UUID=${uuid}x /data ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab`, "sudo mount -a", "sudo reboot", "findmnt /data"], mountStart()).state;
  assert.deepEqual([mountStatus(broken)[6], mountStatus(broken)[7], mountStatus(broken)[8]], [false, false, false]);
  // Nothing is verified until the learner looks after the reboot.
  const unchecked = run(MOUNT_DO(uuid).slice(0, -1), mountStart()).state;
  assert.deepEqual([mountStatus(unchecked)[7], mountStatus(unchecked)[8]], [true, false]);
  // Formatting the archive disk is refused while it is mounted, and nothing else changes.
  const archive = run([...MOUNT_DO(uuid), "sudo mkfs.ext4 -F /dev/sdb1"], mountStart()).state;
  assert.equal(mountStatus(archive)[7], true);
});

const labP = findLinuxProject("linux-administration", "build-a-linux-lab", "stand-up-a-training-lab-vm");
const labStart = () => startingMachine(labP);
const labStatus = (state: MachineState) => labP!.tasks.map((task) => task.check(state));
const LAB_ISO = "ubuntu-24.04.1-live-server-amd64.iso";
const LAB_VM = ["systemd-detect-virt", "nproc", "df -h /"];
const LAB_IMAGE = ["cd Downloads/first-attempt", `sha256sum -c SHA256SUMS --ignore-missing`, "cd ../second-attempt", "sha256sum -c SHA256SUMS --ignore-missing", "cd ~", "rm -r Downloads/first-attempt"];
const LAB_NOTE = ["hostnamectl", "ip -br address", `echo "Ubuntu 24.04.1 LTS, 192.0.2.10, user student, snapshot clean-install" > lab-notes.txt`];
const LAB_PATCH = ["sudo apt update", "sudo apt full-upgrade -y"];
const LAB_REBOOT = ["ls /var/run/reboot-required", "sudo reboot"];
const LAB_ADMIN = ["sudo adduser priya", "sudo usermod -aG sudo priya"];
const LAB_SSH = ["systemctl status ssh"];
const LAB_ID = ["sudo hostnamectl set-hostname lab-02", "sudo rm /etc/ssh/ssh_host_*", "sudo dpkg-reconfigure openssh-server"];
const LAB_ALL = [...LAB_VM, ...LAB_IMAGE, ...LAB_NOTE, ...LAB_PATCH, ...LAB_REBOOT, ...LAB_ADMIN, ...LAB_SSH, ...LAB_ID];

test("lab project: the starting machine has Sam's half-done build", () => {
  assert.ok(labP);
  assert.deepEqual(labStatus(labStart()), [false, false, false, false, false, false, false, false]);
  assert.match(out("ls -l Downloads/first-attempt", labStart()), /1412000\d{3}|14120\d{5}/);
  assert.match(out("ls /var/run/reboot-required", labStart()), /reboot-required/);
  assert.match(out("cat sam-build-notes.txt", labStart()), /first-attempt/);
  assert.equal(run(["ls /etc/ssh/ssh_host_ed25519_key"], labStart()).code, 0);
});

test("lab project: sha256sum matches the real tool", () => {
  // Known SHA-256 values.
  assert.equal(out("echo abc | sha256sum | cut -c1-8"), "edeaaff3\n");
  const empty = run(["touch empty", "sha256sum empty"]);
  assert.equal(empty.out, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  empty\n");
  const bad = run(["cd Downloads/first-attempt", "sha256sum -c SHA256SUMS"], labStart());
  assert.equal(bad.out, `${LAB_ISO}: FAILED\nsha256sum: WARNING: 1 computed checksum did NOT match\n`);
  assert.equal(bad.code, 1);
  const good = run(["cd Downloads/second-attempt", "sha256sum -c SHA256SUMS"], labStart());
  assert.equal(good.out, `${LAB_ISO}: OK\n`);
  assert.equal(good.code, 0);
  // A listed file that is missing: an error, unless --ignore-missing is used (then nothing was verified).
  const away = run(["cd Downloads", "sha256sum -c first-attempt/SHA256SUMS"], labStart());
  assert.match(away.out, /FAILED open or read/);
  assert.equal(away.code, 1);
  const none = run(["cd Downloads", "sha256sum -c --ignore-missing first-attempt/SHA256SUMS"], labStart());
  assert.equal(none.code, 1);
  assert.equal(run(["sha256sum nothing.iso"]).code, 1);
});

test("lab project: ip, adduser, set-hostname and dpkg-reconfigure", () => {
  assert.match(out("ip -br address"), /^lo +UNKNOWN +127\.0\.0\.1\/8 ::1\/128 \nenp0s3 +UP +192\.0\.2\.10\/24 /);
  assert.match(out("ip address"), /inet 192\.0\.2\.10\/24/);
  assert.match(run(["ip route"]).out, /is unknown/);
  assert.match(run(["adduser priya"]).out, /Only root may add a user/);
  const added = run(["sudo adduser priya"]);
  assert.match(added.out, /info: Adding user `priya' \.\.\./);
  assert.match(out("getent passwd priya", added.state), /^priya:x:1001:1001:.*:\/home\/priya:\/bin\/bash/);
  assert.match(out("ls -d /home/priya", added.state), /\/home\/priya/);
  assert.match(out("sudo adduser priya sudo", added.state), /Adding user `priya' to group `sudo'/);
  assert.equal(run(["sudo adduser priya"], added.state).code, 1);
  assert.match(run(["hostnamectl set-hostname lab-02"]).out, /Interactive authentication required/);
  const named = run(["sudo hostnamectl set-hostname lab-02"]);
  assert.equal(named.code, 0);
  assert.equal(out("hostname", named.state), "lab-02\n");
  assert.equal(out("cat /etc/hostname", named.state), "lab-02\n");
  assert.match(out("hostnamectl", named.state), /Static hostname: lab-02/);
  assert.equal(prompt(named.state), "student@lab-02:~$");
  assert.match(run(["sudo hostnamectl set-hostname bad_name"]).out, /Invalid static hostname/);
  assert.match(run(["dpkg-reconfigure openssh-server"], labStart()).out, /you must be root/);
  const before = out("cat /etc/ssh/ssh_host_ed25519_key", labStart());
  const regenerated = run(["sudo dpkg-reconfigure openssh-server"], labStart());
  assert.match(regenerated.out, /Creating SSH2 ED25519 key/);
  assert.notEqual(out("sudo cat /etc/ssh/ssh_host_ed25519_key", regenerated.state), before);
});

test("lab project: a learner finishing the ticket", () => {
  const done = run(LAB_ALL, labStart()).state;
  assert.deepEqual(labStatus(done), [true, true, true, true, true, true, true, true]);
  assert.equal(run(["ls /var/run/reboot-required"], done).code, 2);
  assert.match(out("sudo apt list --upgradable", done), /^Listing\.\.\./);
  assert.equal(out("hostname", done), "lab-02\n");
});

test("lab project: the mistakes the lessons warn about do not pass", () => {
  const without = (...drop: string[][]) => run(LAB_ALL.filter((line) => !drop.some((group) => group.includes(line))), labStart()).state;
  // Skipping the checksum, or deleting the good image instead of the bad one.
  assert.equal(labStatus(without(LAB_IMAGE))[1], false);
  const wrongOne = run([...LAB_IMAGE.slice(0, 5), "rm -r Downloads/second-attempt"], labStart()).state;
  assert.equal(labStatus(wrongOne)[1], false);
  const noFail = run(["cd Downloads/second-attempt", "sha256sum -c SHA256SUMS", "cd ~", "rm -r Downloads/first-attempt"], labStart()).state;
  assert.equal(labStatus(noFail)[1], false);
  // Upgrading without apt update first does nothing.
  const stale = run(["sudo apt full-upgrade -y", ...LAB_REBOOT], labStart()).state;
  assert.equal(labStatus(stale)[3], false);
  assert.equal(labStatus(stale)[4], false);
  // A reboot before the upgrade does not count; rebooting after does.
  const early = run([...LAB_REBOOT, ...LAB_PATCH], labStart()).state;
  assert.deepEqual([labStatus(early)[3], labStatus(early)[4]], [true, false]);
  const late = run([...LAB_PATCH, ...LAB_REBOOT], labStart()).state;
  assert.deepEqual([labStatus(late)[3], labStatus(late)[4]], [true, true]);
  // Working as root with no named account, a build note without the facts, and only half of the clone identity.
  assert.equal(labStatus(without(LAB_ADMIN))[5], false);
  assert.equal(labStatus(run(["sudo useradd -m priya"], labStart()).state)[5], false);
  assert.equal(labStatus(run(["hostnamectl", "ip -br address", `echo "done" > lab-notes.txt`], labStart()).state)[2], false);
  assert.equal(labStatus(without(["sudo dpkg-reconfigure openssh-server"]))[7], false);
  assert.equal(labStatus(without(["sudo hostnamectl set-hostname lab-02"]))[7], false);
  assert.equal(labStatus(run(["sudo hostnamectl set-hostname lab-02"], labStart()).state)[7], false);
  // Checking the service only counts when the check worked.
  assert.equal(labStatus(run(["systemctl status nonesuch"], labStart()).state)[6], false);
});

test("lab project: work survives a reload", () => {
  const done = run(LAB_ALL, labStart()).state;
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(labStatus(restored), [true, true, true, true, true, true, true, true]);
});

const netProject = findLinuxProject("linux-administration", "network-configuration", "give-a-server-a-static-address");
const netStart = () => startingMachine(netProject);
const netStatus = (state: MachineState) => netProject!.tasks.map((task) => task.check(state));
const NET_YAML = "network:\n  version: 2\n  ethernets:\n    ens33:\n      dhcp4: false\n      addresses:\n        - 192.168.10.20/24\n      routes:\n        - to: default\n          via: 192.168.10.1\n      nameservers:\n        addresses: [192.168.10.2]\n";
const NET_REVIEW = ["ip -br address", "ip route", "ls /etc/netplan"];
const NET_NOTES = "echo 'old: 192.168.10.57/24 gw 192.168.10.1 dns 192.168.10.2 (DHCP); new: 192.168.10.20/24 gw 192.168.10.1 dns 192.168.10.2' > app01-change.txt";
const NET_TEST = ["ip -br address", "ping -c 2 192.168.10.1", "ping -c 2 1.1.1.1", "ping -c 2 example.com"];

/** Writes a netplan file the way a learner does: open it with sudo nano, type, save. */
function netWrite(state: MachineState, yaml = NET_YAML, name = "01-static.yaml"): MachineState {
  return typeInEditor(run([`sudo nano /etc/netplan/${name}`], state).state, yaml);
}

function netDone() {
  let state = run([...NET_REVIEW, NET_NOTES], netStart()).state;
  state = netWrite(state);
  return run(["sudo chmod 600 /etc/netplan/01-static.yaml", "sudo netplan try", ...NET_TEST, "sudo reboot", "ip -br address", "ip route"], state).state;
}

test("network: a fresh server is on DHCP and nothing is done", () => {
  assert.ok(netProject);
  assert.deepEqual(netStatus(netStart()), [false, false, false, false, false, false, false]);
  assert.equal(netStart().hostname, "app01");
  const addr = out("ip -br address", netStart());
  assert.match(addr, /^lo +UNKNOWN +127\.0\.0\.1\/8 ::1\/128 \nens33 +UP +192\.168\.10\.57\/24 fe80::/);
  const route = out("ip route", netStart());
  assert.match(route, /^default via 192\.168\.10\.1 dev ens33 proto dhcp src 192\.168\.10\.57 metric 100 \n192\.168\.10\.0\/24 dev ens33 proto kernel scope link src 192\.168\.10\.57 metric 100 \n/);
  assert.match(out("ip address show dev ens33", netStart()), /inet 192\.168\.10\.57\/24 metric 100 brd 192\.168\.10\.255 scope global dynamic ens33/);
  assert.match(out("ip link", netStart()), /2: ens33: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500/);
  assert.match(out("ip route get 8.8.8.8", netStart()), /^8\.8\.8\.8 via 192\.168\.10\.1 dev ens33 src 192\.168\.10\.57/);
  assert.match(out("sudo cat /etc/netplan/00-installer-config.yaml", netStart()), /dhcp4: true/);
  assert.match(out("ip address show dev eth0", netStart()), /Device "eth0" does not exist/);
  assert.match(out("resolvectl status ens33", netStart()), /Current DNS Server: 192\.168\.10\.2/);
});

test("network: ip changes are live only, need root, and report errors like iproute2", () => {
  assert.match(out("ip address add 192.168.10.99/24 dev ens33", netStart()), /RTNETLINK answers: Operation not permitted/);
  const added = run(["sudo ip address add 192.168.10.99/24 dev ens33"], netStart());
  assert.equal(added.code, 0);
  assert.match(out("ip -br address", added.state), /192\.168\.10\.57\/24 192\.168\.10\.99\/24 fe80/);
  assert.match(out("sudo ip address add 192.168.10.99/24 dev ens33", added.state), /RTNETLINK answers: File exists/);
  assert.match(out("sudo ip address del 192.168.10.98/24 dev ens33", added.state), /Cannot assign requested address/);
  assert.doesNotMatch(out("ip -br address", run(["sudo ip address del 192.168.10.99/24 dev ens33"], added.state).state), /\.99/);
  assert.match(out("sudo ip route add 10.50.0.0/16 via 192.168.20.254", netStart()), /RTNETLINK answers: Nexthop has invalid gateway/);
  const routed = run(["sudo ip route add 10.50.0.0/16 via 192.168.10.254", "sudo ip route add 10.50.0.0/16 via 192.168.10.254"], netStart());
  assert.match(routed.out, /File exists/);
  assert.match(out("ip route", routed.state), /10\.50\.0\.0\/16 via 192\.168\.10\.254 dev ens33 proto boot/);
  assert.match(out("ip route get 10.50.1.10", routed.state), /^10\.50\.1\.10 via 192\.168\.10\.254 dev ens33 src 192\.168\.10\.57/);
  // After a reboot, hand-made changes are gone.
  const rebooted = run(["sudo ip address add 192.168.10.99/24 dev ens33", "sudo ip route add 10.50.0.0/16 via 192.168.10.254", "sudo reboot"], netStart()).state;
  assert.doesNotMatch(out("ip -br address", rebooted), /\.99/);
  assert.doesNotMatch(out("ip route", rebooted), /10\.50/);
  assert.match(out("ip -br address", rebooted), /192\.168\.10\.57\/24/);
  assert.match(out("ip foo", netStart()), /Object "foo" is unknown/);
});

test("network: ping follows the routes and the DNS server", () => {
  assert.match(out("ping -c 2 192.168.10.1", netStart()), /2 packets transmitted, 2 received, 0% packet loss/);
  assert.match(out("ping -c 1 1.1.1.1", netStart()), /1 received/);
  assert.match(out("ping -c 1 example.com", netStart()), /PING example\.com \(192\.0\.2\.80\)/);
  assert.match(out("ping -c 1 nonexistent.example", netStart()), /Temporary failure in name resolution/);
  const dead = run(["ping -c 2 192.168.10.77"], netStart());
  assert.equal(dead.code, 1);
  assert.match(dead.out, /Destination Host Unreachable/);
  assert.match(dead.out, /0 received, \+2 errors, 100% packet loss/);
  assert.match(out("ping", netStart()), /Destination address required/);
  assert.match(out("ping -c x 1.1.1.1", netStart()), /invalid argument/);
});

test("network: netplan reads files in order, warns about mode and the old gateway key, and rejects bad files", () => {
  assert.match(out("netplan try", netStart()), /must be run as root/);
  // A file with no prefix length is refused and changes nothing.
  const noPrefix = netWrite(netStart(), NET_YAML.replace("192.168.10.20/24", "192.168.10.20"));
  const refused = run(["sudo netplan apply", "ip -br address"], noPrefix);
  assert.match(run(["sudo netplan apply"], noPrefix).out, /address '192\.168\.10\.20' is missing \/prefixlength/);
  assert.match(refused.out, /192\.168\.10\.57\/24/);
  // Tabs are not valid YAML.
  const tabs = netWrite(netStart(), NET_YAML.replace("      dhcp4: false", "\tdhcp4: false"));
  assert.match(run(["sudo netplan try"], tabs).out, /Invalid YAML at \/etc\/netplan\/01-static\.yaml/);
  // gateway4 is deprecated; a gateway outside the subnet is not installed, so the default route is lost.
  const old = netWrite(netStart(), "network:\n  version: 2\n  ethernets:\n    ens33:\n      dhcp4: false\n      addresses:\n        - 192.168.10.20/24\n      gateway4: 192.168.20.1\n      nameservers:\n        addresses: [192.168.10.2]\n");
  const applied = run(["sudo netplan apply"], old);
  assert.match(applied.out, /`gateway4` has been deprecated, use default routes instead\./);
  assert.match(applied.out, /Permissions for \/etc\/netplan\/01-static\.yaml are too open/);
  assert.doesNotMatch(out("ip route", applied.state), /^default/);
  assert.match(out("ping -c 1 1.1.1.1", applied.state), /Network is unreachable/);
  assert.match(out("ip route get 1.1.1.1", applied.state), /Network is unreachable/);
  // Leaving dhcp4 on in a later file keeps the leased address as well.
  const both = run(["sudo netplan apply", "ip -br address"], netWrite(netStart(), NET_YAML.replace("dhcp4: false", "dhcp4: true")));
  assert.match(both.out, /192\.168\.10\.57\/24 192\.168\.10\.20\/24/);
  // A later file overrides dhcp4 from the installer file.
  const fixed = run(["sudo netplan generate", "sudo netplan apply", "ip -br address", "ip route"], netWrite(netStart()));
  assert.doesNotMatch(fixed.out, /192\.168\.10\.57/);
  assert.match(out("ip route", fixed.state), /^default via 192\.168\.10\.1 dev ens33 proto static \n192\.168\.10\.0\/24 dev ens33 proto kernel scope link src 192\.168\.10\.20 \n$/);
  assert.match(out("resolvectl status ens33", fixed.state), /DNS Servers: 192\.168\.10\.2/);
  assert.match(out("sudo netplan frobnicate", netStart()), /invalid choice/);
});

test("network: a learner completing the project", () => {
  const done = netDone();
  assert.deepEqual(netStatus(done), [true, true, true, true, true, true, true]);
  assert.match(out("ip -br address", done), /ens33 +UP +192\.168\.10\.20\/24 fe80/);
});

test("network: the common mistakes do not pass", () => {
  // Changing things before looking.
  const blind = netWrite(run(["sudo ip address add 192.168.10.20/24 dev ens33", ...NET_REVIEW], netStart()).state);
  assert.equal(netStatus(blind)[0], false);
  // Only ip address add: live and gone at reboot, and no file.
  const live = run([...NET_REVIEW, "sudo ip address add 192.168.10.20/24 dev ens33", "sudo ip address del 192.168.10.57/24 dev ens33", "sudo ip route add default via 192.168.10.1", "sudo reboot", "ip -br address", "ip route"], netStart()).state;
  assert.deepEqual(netStatus(live).slice(2), [false, false, false, false, false]);
  // File written but world-readable: the config is right, the protect task is not.
  const open = run([...NET_REVIEW, NET_NOTES, "sudo netplan try"], netWrite(netStart())).state;
  assert.deepEqual(netStatus(open).slice(2, 5), [true, false, true]);
  // netplan apply straight away skips the safety net.
  const direct = run([...NET_REVIEW, "sudo chmod 600 /etc/netplan/01-static.yaml", "sudo netplan apply"], netWrite(netStart())).state;
  assert.deepEqual(netStatus(direct).slice(2, 5), [true, true, false]);
  // Old DHCP on in the file: not right.
  const dhcp = netWrite(run(NET_REVIEW, netStart()).state, NET_YAML.replace("dhcp4: false", "dhcp4: true"));
  assert.equal(netStatus(dhcp)[2], false);
  // gateway4 instead of a route is not what the lessons teach.
  const gw = netWrite(run(NET_REVIEW, netStart()).state, NET_YAML.replace("      routes:\n        - to: default\n          via: 192.168.10.1\n", "      gateway4: 192.168.10.1\n"));
  assert.equal(netStatus(gw)[2], false);
  // Testing only with a name, or in the wrong order, does not prove the layers.
  const named = run([...NET_REVIEW, "sudo chmod 600 /etc/netplan/01-static.yaml", "sudo netplan try", "ping -c 2 example.com"], netWrite(netStart())).state;
  assert.equal(netStatus(named)[5], false);
  const backwards = run([...NET_REVIEW, "sudo chmod 600 /etc/netplan/01-static.yaml", "sudo netplan try", "ping -c 2 example.com", "ping -c 2 1.1.1.1", "ping -c 2 192.168.10.1", "ip -br address"], netWrite(netStart())).state;
  assert.equal(netStatus(backwards)[5], false);
  // Notes that leave out the old address.
  const thin = run([...NET_REVIEW, "echo 'new 192.168.10.20' > app01-change.txt"], netStart()).state;
  assert.equal(netStatus(thin)[1], false);
  // A reboot before the change, or no reboot at all, does not count.
  const noReboot = run([...NET_REVIEW, "sudo chmod 600 /etc/netplan/01-static.yaml", "sudo netplan try", ...NET_TEST], netWrite(netStart())).state;
  assert.equal(netStatus(noReboot)[6], false);
  const earlyReboot = run([...NET_REVIEW, "sudo reboot", "sudo chmod 600 /etc/netplan/01-static.yaml", "sudo netplan try", "ip -br address", "ip route"], netWrite(netStart())).state;
  assert.equal(netStatus(earlyReboot)[6], false);
  // A reboot with the right file but nothing checked afterwards.
  const unchecked = run([...NET_REVIEW, "sudo chmod 600 /etc/netplan/01-static.yaml", "sudo netplan try", "sudo reboot"], netWrite(netStart())).state;
  assert.equal(netStatus(unchecked)[6], false);
});

test("network: state survives a reload", () => {
  const done = netDone();
  const reloaded = parseLinux(serializeLinux(done));
  assert.ok(reloaded);
  assert.deepEqual(netStatus(reloaded!), [true, true, true, true, true, true, true]);
  assert.match(out("ip -br address", reloaded!), /192\.168\.10\.20\/24/);
  const after = run(["sudo reboot", "ip route"], reloaded!);
  assert.match(after.out, /^default via 192\.168\.10\.1 dev ens33 proto static/);
});

const backupP = findLinuxProject("linux-administration", "backups-and-archives", "set-up-and-prove-a-nightly-backup");
const backupStart = () => startingMachine(backupP);
const backupStatus = (state: MachineState) => backupP!.tasks.map((task) => task.check(state));
const SSH_E = "-e 'ssh -i /root/.ssh/backup_key'";
const BK = "backup@backup01:/srv/backups/web01";
const BK_KEY = ["sudo ssh-keygen -t ed25519 -f /root/.ssh/backup_key -N ''", "sudo ssh-copy-id -i /root/.ssh/backup_key.pub backup@backup01"];
const BK_DRY = [`sudo rsync -avn ${SSH_E} /home/ ${BK}/2026-12-16/`];
const BK_FIRST = [`sudo rsync -a ${SSH_E} /home/ ${BK}/2026-12-16/`];
const BK_SUM = ["sudo sha256sum /home/hana/forms/onboarding-checklist.odt"];
const BK_SECOND = ["sudo rm /home/hana/forms/onboarding-checklist.odt", `sudo rsync -a --delete --link-dest=/srv/backups/web01/2026-12-16 ${SSH_E} /home/ ${BK}/2026-12-17/`];
const BK_RESTORE = ["mkdir /tmp/restore", `sudo rsync -av ${SSH_E} ${BK}/2026-12-16/hana/forms/onboarding-checklist.odt /tmp/restore/`];
const BK_COMPARE = ["sudo sha256sum /tmp/restore/onboarding-checklist.odt"];
const BK_CRON_LINE = `30 1 * * * /usr/bin/flock -n /run/backup.lock rsync -a --delete --link-dest=/srv/backups/web01/latest -e 'ssh -i /root/.ssh/backup_key' /home/ ${BK}/$(date +%F)/ >> /var/log/backup.log 2>&1`;
const BK_CRON = [`echo "${BK_CRON_LINE}" > /tmp/new-cron.txt`, "sudo crontab /tmp/new-cron.txt"];
const BK_ETC = ["sudo tar -cJf /var/backups/etc-2026-12.tar.xz /etc", "tar -tJf /var/backups/etc-2026-12.tar.xz | head -3"];

test("backup project: the starting machine has Dan's draft and a nested mirror on backup01", () => {
  assert.ok(backupP);
  assert.equal(backupStatus(backupStart()).some(Boolean), false);
  assert.match(out("sudo crontab -l", backupStart()), /rsync -a --delete \/home backup@backup01/);
  assert.equal(out("date +%F"), "2026-12-16\n");
  assert.equal(out("date +%Y/%m/%d_%H:%M"), "2026/12/16_08:30\n");
  assert.equal(run(["ls /srv/backups"], backupStart()).code, 2);
});

test("backup project: ssh-keygen, ssh-copy-id and the login rules", () => {
  const made = run(BK_KEY.slice(0, 1), backupStart());
  assert.match(made.out, /^Generating public\/private ed25519 key pair\.\nYour identification has been saved in \/root\/\.ssh\/backup_key\nYour public key has been saved in \/root\/\.ssh\/backup_key\.pub\nThe key fingerprint is:\nSHA256:\S{43} root@lab01\n/);
  assert.match(out("sudo ls -l /root/.ssh", made.state), /-rw------- 1 root +root .* backup_key\n-rw-r--r-- 1 root +root .* backup_key\.pub/);
  assert.match(out("sudo cat /root/.ssh/backup_key.pub", made.state), /^ssh-ed25519 AAAA\S+ root@lab01\n$/);
  assert.match(run(BK_KEY.slice(0, 1), made.state).out, /already exists\.\nOverwrite \(y\/n\)\?/);
  assert.equal(run(["ssh-keygen -t ed25519"], backupStart()).code, 1);
  // Before the key is installed the server says no, and so does rsync.
  const denied = run(["sudo ssh -i /root/.ssh/backup_key backup@backup01 ls /srv"], made.state);
  assert.equal(denied.code, 255);
  assert.match(denied.out, /backup@backup01: Permission denied \(publickey,password\)\./);
  const refused = run([`sudo rsync -a ${SSH_E} /home/ ${BK}/2026-12-16/`], made.state);
  assert.equal(refused.code, 255);
  assert.match(refused.out, /Permission denied \(publickey,password\)\.\nrsync: connection unexpectedly closed \(0 bytes received so far\) \[sender\]\nrsync error: unexplained error \(code 255\)/);
  assert.match(run(["sudo ssh-copy-id -i /root/.ssh/backup_key.pub backup@backup01"], backupStart()).out, /No identities found/);
  const installed = run(BK_KEY, backupStart());
  assert.match(installed.out, /Number of key\(s\) added: 1/);
  assert.match(run(BK_KEY.slice(1), installed.state).out, /All keys were skipped because they already exist/);
  // A loose private key is refused, as OpenSSH does.
  const loose = run(["sudo chmod 644 /root/.ssh/backup_key", "sudo ssh -i /root/.ssh/backup_key backup@backup01 ls /srv"], installed.state);
  assert.match(loose.out, /UNPROTECTED PRIVATE KEY FILE!/);
  assert.equal(loose.code, 255);
  assert.match(run(["sudo ssh backup@backup01 ls /srv"], installed.state).out, /Permission denied/);
  assert.match(run(["sudo ssh -i /root/.ssh/backup_key stranger@nowhere ls"], installed.state).out, /Could not resolve hostname nowhere/);
  assert.equal(out("sudo ssh -i /root/.ssh/backup_key backup@backup01 ls /srv/backups/web01", installed.state), "home\n");
  assert.equal(out("sudo ssh -i /root/.ssh/backup_key backup@backup01 hostname", installed.state), "backup01\n");
  assert.match(run(["sudo ssh -i /root/.ssh/backup_key backup@backup01"], installed.state).out, /one command per ssh call/);
});

test("backup project: rsync trailing slash, dry run, delete and link-dest", () => {
  const ready = run(BK_KEY, backupStart()).state;
  const dry = run(BK_DRY, ready);
  assert.equal(dry.code, 0);
  assert.match(dry.out, /^sending incremental file list\n\.\/\ndan\/\ndan\/private-notes\.txt\ndan\/runbook\.md\nhana\/\nhana\/forms\/\nhana\/forms\/onboarding-checklist\.odt\n/);
  assert.match(dry.out, /sent [\d,]+ bytes  received [\d,]+ bytes  [\d,.]+ bytes\/sec\ntotal size is [\d,]+  speedup is [\d.]+ \(DRY RUN\)\n$/);
  assert.equal(out("sudo ssh -i /root/.ssh/backup_key backup@backup01 ls /srv/backups/web01", dry.state), "home\n");
  // Dan's form: no trailing slash on the source nests a home folder.
  const nested = run([`sudo rsync -a ${SSH_E} /home ${BK}/2026-12-16/`, "sudo ssh -i /root/.ssh/backup_key backup@backup01 ls /srv/backups/web01/2026-12-16"], ready);
  assert.equal(nested.out, "home\n");
  const flat = run([...BK_FIRST, "sudo ssh -i /root/.ssh/backup_key backup@backup01 ls /srv/backups/web01/2026-12-16"], ready);
  assert.equal(flat.out, "dan  hana  priya  student\n");
  // A second run with nothing changed sends nothing.
  const again = run([`sudo rsync -av ${SSH_E} /home/ ${BK}/2026-12-16/`], flat.state);
  assert.doesNotMatch(again.out, /onboarding/);
  // Hard links: unchanged files share an inode, the deleted one is gone from the new snapshot.
  const second = run([...BK_SUM, ...BK_SECOND], flat.state);
  assert.equal(second.code, 0);
  const inodes = out("sudo ssh -i /root/.ssh/backup_key backup@backup01 ls -li /srv/backups/web01/2026-12-16/priya/notes.txt /srv/backups/web01/2026-12-17/priya/notes.txt", second.state).split("\n").filter(Boolean).map((line) => line.split(/\s+/)[0]);
  assert.equal(inodes.length, 2);
  assert.equal(inodes[0], inodes[1]);
  assert.match(out("sudo ssh -i /root/.ssh/backup_key backup@backup01 ls /srv/backups/web01/2026-12-17/hana/forms", second.state), /^$/);
  assert.match(out("sudo ssh -i /root/.ssh/backup_key backup@backup01 ls /srv/backups/web01/2026-12-16/hana/forms", second.state), /onboarding-checklist\.odt/);
  // As an ordinary user rsync cannot read what only root may read.
  const ordinary = run([`rsync -a -e 'ssh -i /home/student/.ssh/k' /home/ ${BK}/x/`], ready);
  assert.equal(ordinary.code, 255);
  assert.match(run(["ssh-keygen -t ed25519 -f /home/student/.ssh/k -N ''", "ssh-copy-id -i /home/student/.ssh/k.pub backup@backup01", `rsync -a -e 'ssh -i /home/student/.ssh/k' /home/ ${BK}/x/`], ready).out, /Permission denied \(13\)[\s\S]*some files\/attrs were not transferred \(see previous errors\) \(code 23\)/);
  // A local copy, excludes and errors.
  assert.match(run(["rsync -a /nowhere /tmp/"], ready).out, /link_stat "\/nowhere" failed: No such file or directory \(2\)/);
  assert.match(run(["rsync -a /etc/hosts"], ready).out, /requires a destination/);
  assert.match(run(["rsync -a /home/priya /tmp"], ready).out, /opendir "\/home\/priya" failed: Permission denied \(13\)/);
  assert.equal(run(["sudo rsync -a /home/priya /tmp"], ready).out, "");
  assert.equal(out("sudo ls /tmp/priya", run(["sudo rsync -a --exclude=report.odt /home/priya /tmp"], ready).state), "notes.txt\n");
  assert.match(run(["sudo rsync -a /home/priya/ /tmp/p/", "sudo ls /tmp/p"], ready).out, /notes\.txt/);
  assert.match(run(["sudo rsync /home/priya /tmp/"], ready).out, /skipping directory priya/);
});

test("backup project: tar create, list, extract and the mistakes it warns about", () => {
  const start = backupStart();
  const made = run(["sudo tar -cJf /var/backups/etc.tar.xz /etc"], start);
  assert.equal(made.code, 0);
  assert.equal(made.out, "tar: Removing leading `/' from member names\n");
  assert.match(out("tar -tJf /var/backups/etc.tar.xz", made.state), /^etc\/\netc\//);
  assert.match(out("tar -tf /var/backups/etc.tar.xz", made.state), /etc\/hostname/);
  assert.match(out("tar -tvJf /var/backups/etc.tar.xz", made.state), /^drwxr-xr-x root\/root +0 2026-12-16 08:30 etc\/\n/);
  assert.match(out("tar -tzf /var/backups/etc.tar.xz", made.state), /gzip: stdin: not in gzip format\ntar: Child returned status 1/);
  assert.equal(run(["tar -xzf /var/backups/etc.tar.xz"], made.state).code, 2);
  // Not root: the shadow file cannot be read, so the archive misses it and tar says so.
  const plain = run(["tar -cJf /tmp/etc.tar.xz /etc"], start);
  assert.equal(plain.code, 2);
  assert.match(plain.out, /tar: etc\/shadow: Cannot open: Permission denied/);
  assert.doesNotMatch(out("tar -tf /tmp/etc.tar.xz", plain.state), /etc\/shadow/);
  // -f in the middle of the bundle makes the next letter the file name.
  const wrong = run(["cd /tmp", "tar -cfz notes.tgz /home/priya/notes.txt", "ls"], start);
  assert.match(wrong.out, /(^|\n)z\n/);
  // Extraction goes where -C says.
  const restored = run(["sudo tar -czf /tmp/priya.tgz -C /home priya", "mkdir /tmp/r", "tar -xzf /tmp/priya.tgz -C /tmp/r priya/notes.txt", "ls -R /tmp/r"], start);
  assert.match(restored.out, /^\/tmp\/r:\npriya\n\n\/tmp\/r\/priya:\nnotes\.txt\n$/);
  assert.match(run(["sudo tar -czf /tmp/p.tgz -C /home priya", "tar -xzf /tmp/p.tgz -C /tmp/nowhere"], start).out, /Cannot open: No such file or directory/);
  assert.match(run(["sudo tar -czf /tmp/p.tgz -C /home priya", "tar -xzf /tmp/p.tgz priya/ghost"], start).out, /priya\/ghost: Not found in archive/);
  assert.match(run(["tar -czf"], start).out, /Cowardly refusing to create an empty archive|Refusing/);
  assert.match(run(["tar -cz /home/priya"], start).out, /Refusing to write archive contents to terminal/);
  assert.match(run(["tar -t"], start).out, /Refusing to read archive contents from terminal/);
  assert.match(run(["tar /etc"], start).out, /You must specify one of the/);
  assert.match(run(["tar -cf /tmp/x.tar /nonexistent"], start).out, /Cannot stat: No such file or directory/);
  // Excludes and a file that is itself archived inside a folder.
  assert.doesNotMatch(out("tar -tf /tmp/e.tar", run(["sudo tar -cf /tmp/e.tar --exclude='*.odt' -C /home priya"], start).state), /report\.odt/);
});

test("backup project: flock runs the command and creates the lock file", () => {
  const ready = run(BK_KEY, backupStart()).state;
  const locked = run([`sudo flock -n /run/backup.lock rsync -a ${SSH_E} /home/ ${BK}/2026-12-16/`, "echo $?", "sudo ls /run/backup.lock"], ready);
  assert.equal(locked.out, "/run/backup.lock\n");
  assert.equal(run(["sudo flock -n /run/backup.lock true", "echo $?"], backupStart()).out, "0\n");
  assert.match(run(["sudo flock -n /nodir/x.lock true"], backupStart()).out, /cannot open lock file/);
  assert.match(run(["sudo flock -n /run/x.lock"], backupStart()).out, /the command is missing/);
});

test("backup project: a learner completing the project", () => {
  let state = backupStart();
  const got: boolean[][] = [];
  for (const step of [BK_KEY, BK_DRY, BK_FIRST, BK_SUM, BK_SECOND, BK_RESTORE, BK_COMPARE, BK_CRON, BK_ETC]) {
    state = run(step, state).state;
    got.push(backupStatus(state));
  }
  assert.deepEqual(got[0], [true, true, false, false, false, false, false, false, false, false, false]);
  assert.deepEqual(got[1], [true, true, true, false, false, false, false, false, false, false, false]);
  assert.deepEqual(got[2], [true, true, true, true, false, false, false, false, false, false, false]);
  assert.deepEqual(got[4], [true, true, true, true, true, true, false, false, false, false, false]);
  assert.deepEqual(got[5], [true, true, true, true, true, true, true, false, false, false, false]);
  assert.deepEqual(got[6], [true, true, true, true, true, true, true, true, false, false, false]);
  assert.deepEqual(got[7], [true, true, true, true, true, true, true, true, true, false, false]);
  assert.deepEqual(got[8], [true, true, true, true, true, true, true, true, true, true, true]);
  assert.equal(backupP!.tasks.length, 11);
  // The whole project survives a reload, and restoring did not touch live data.
  assert.deepEqual(backupStatus(parseLinux(serializeLinux(state))!), got[8]);
  assert.equal(run(["ls /home/hana/forms"], state).code, 2);
  assert.match(out("sudo crontab -l", state), /flock -n \/run\/backup\.lock rsync/);
  assert.equal(out("sudo cat /tmp/restore/onboarding-checklist.odt", state).split("\n")[0], "Onboarding checklist (HR)");
});

test("backup project: the common mistakes are not accepted", () => {
  // Dan's draft crontab alone, or a cron line missing any one part, fails the cron check.
  const withCron = (line: string) => backupStatus(run([`echo "${line}" > /tmp/c.txt`, "sudo crontab /tmp/c.txt"], run(BK_KEY, backupStart()).state).state)[8];
  assert.equal(withCron(BK_CRON_LINE), true);
  assert.equal(withCron(BK_CRON_LINE.replace("/usr/bin/flock -n /run/backup.lock ", "")), false);
  assert.equal(withCron(BK_CRON_LINE.replace("flock -n", "flock")), false);
  assert.equal(withCron(BK_CRON_LINE.replace(" --link-dest=/srv/backups/web01/latest", "")), false);
  assert.equal(withCron(BK_CRON_LINE.replace("/home/ ", "/home ")), false);
  assert.equal(withCron(BK_CRON_LINE.replace("-i /root/.ssh/backup_key", "-i /root/.ssh/other_key")), false);
  assert.equal(withCron(BK_CRON_LINE.replace(" >> /var/log/backup.log 2>&1", "")), false);
  assert.equal(withCron(BK_CRON_LINE.replace("2>&1", "")), false);
  assert.equal(backupStatus(backupStart())[8], false);
  // A key that was made but never installed does not count; a password-protected route does not exist.
  assert.deepEqual(backupStatus(run(BK_KEY.slice(0, 1), backupStart()).state).slice(0, 2), [true, false]);
  // The dry run must come before the real copy.
  assert.equal(backupStatus(run([...BK_KEY, ...BK_FIRST, ...BK_DRY], backupStart()).state)[2], false);
  // The nested copy (no trailing slash) is not a snapshot with the folders inside.
  assert.equal(backupStatus(run([...BK_KEY, `sudo rsync -a ${SSH_E} /home ${BK}/2026-12-16/`], backupStart()).state)[3], false);
  // A second snapshot without --link-dest shares nothing.
  const copied = run([...BK_KEY, ...BK_FIRST, ...BK_SUM, "sudo rm /home/hana/forms/onboarding-checklist.odt", `sudo rsync -a --delete ${SSH_E} /home/ ${BK}/2026-12-17/`], backupStart()).state;
  assert.equal(backupStatus(copied)[5], false);
  // Restoring over the live folder is not a restore into a separate place.
  const live = run([...BK_KEY, ...BK_FIRST, ...BK_SUM, ...BK_SECOND, `sudo rsync -av ${SSH_E} ${BK}/2026-12-16/hana/forms/onboarding-checklist.odt /home/hana/forms/`], backupStart()).state;
  assert.deepEqual(backupStatus(live).slice(6, 8), [false, false]);
  // Comparing before restoring, or an unchecked restore, is not proof.
  const unchecked = run([...BK_KEY, ...BK_FIRST, ...BK_SUM, ...BK_SECOND, ...BK_RESTORE], backupStart()).state;
  assert.deepEqual(backupStatus(unchecked).slice(6, 8), [true, false]);
  assert.equal(backupStatus(run([...BK_KEY, ...BK_FIRST, ...BK_SECOND], backupStart()).state)[4], false);
  // An /etc archive made without root misses /etc/shadow; a gzip archive is not the xz archive asked for.
  assert.equal(backupStatus(run(["tar -cJf /var/backups/etc.tar.xz /etc"], backupStart()).state)[9], false);
  assert.equal(backupStatus(run(["sudo tar -czf /var/backups/etc.tar.gz /etc"], backupStart()).state)[9], false);
  assert.equal(backupStatus(run(BK_ETC.slice(0, 1), backupStart()).state)[10], false);
  assert.equal(backupStatus(run(BK_ETC, backupStart()).state)[10], true);
});



const nfsProject = findLinuxProject("linux-administration", "network-storage-iscsi-multipath-nfs", "recover-nfs-clients-that-hang-on-ls");
const nfsStart = () => startingMachine(nfsProject);
const nfsStatus = (state: MachineState) => nfsProject!.tasks.map((task) => task.check(state));
const NFS_LOOK = ["nfsstat -m", "rpcinfo -p nfs1.example.com", "showmount -e nfs1.example.com", "ps -eo pid,stat,wchan:20,cmd | awk '$2 ~ /D/'"];
const NFS_FREE = ["sudo kill -9 4120 4388 4391", "sudo umount /mnt/reports"];
const NFS_MOUNT = "sudo mount -t nfs4 -o vers=4.2,hard,timeo=600,retrans=2 nfs1.example.com:/export/reports /mnt/reports";
const NFS_PROVE = ["nfsstat -m", "ls /mnt/reports"];

test("nfs: a fresh machine has a hung hard mount and three stuck processes, and completes nothing", () => {
  assert.ok(nfsProject);
  assert.deepEqual(nfsStatus(nfsStart()), [false, false, false, false]);
  assert.deepEqual(nfsStatus(createMachine()), [false, false, false, false]);
  const nfsstat = out("nfsstat -m", nfsStart());
  assert.match(nfsstat, /^\/mnt\/reports from nfs1\.example\.com:\/export\/reports\n Flags:\trw,relatime,vers=4\.2,rsize=1048576,wsize=1048576,namlen=255,hard,proto=tcp,timeo=600,retrans=2,sec=sys,clientaddr=192\.0\.2\.21,local_lock=none,addr=192\.0\.2\.10\n$/);
  assert.match(out("mount -t nfs4", nfsStart()), /nfs1\.example\.com:\/export\/reports on \/mnt\/reports type nfs4 \(rw,relatime,vers=4\.2/);
  const ps = out("ps -eo pid,stat,wchan:20,cmd | awk '$2 ~ /D/'", nfsStart());
  assert.match(ps, /4120 D\s+nfs_wait_bit_killable\s+ls --color=auto \/mnt\/reports/);
  assert.match(ps, /4388 D\s+nfs_wait_bit_killable\s+\/opt\/finance\/bin\/export-totals/);
  assert.equal(ps.trim().split("\n").length, 3);
});

test("nfs: rpcinfo and showmount fail while the server is down, ping still works", () => {
  const rpc = run(["rpcinfo -p nfs1.example.com"], nfsStart());
  assert.equal(rpc.code, 1);
  assert.equal(rpc.out, "rpcinfo: can't contact portmapper: RPC: Remote system error - Connection refused\n");
  const show = run(["showmount -e nfs1.example.com"], nfsStart());
  assert.equal(show.code, 1);
  assert.match(show.out, /Port mapper failure - Unable to receive: errno 111 \(Connection refused\)/);
  assert.match(out("ping -c 2 nfs1.example.com", nfsStart()), /2 packets transmitted, 2 received, 0% packet loss/);
  assert.match(out("ping -c 1 nope.example.com", nfsStart()), /Name or service not known/);
});

test("nfs: ls on the hung mount never returns and leaves another process in state D", () => {
  const before = run(["ps -eo pid,stat,cmd | grep -c ' D '"], nfsStart()).out;
  const hung = run(["ls /mnt/reports"], nfsStart());
  assert.equal(hung.code, 130);
  assert.match(hung.out, /still waiting, in state D/);
  assert.match(out("ps -eo pid,stat,wchan:20,cmd | awk '$2 ~ /D/'", hung.state), /ls \/mnt\/reports/);
  assert.notEqual(run(["ps -eo pid,stat,cmd | grep -c ' D '"], hung.state).out, before);
  // df, cat and cd-then-ls hang the same way; commands that stay away from the mount do not.
  assert.equal(run(["df"], nfsStart()).code, 130);
  assert.equal(run(["cat /mnt/reports/README.txt"], nfsStart()).code, 130);
  assert.equal(run(["cd /mnt/reports", "ls"], nfsStart()).code, 130);
  assert.equal(run(["ls /etc"], nfsStart()).code, 0);
});

test("nfs: a plain umount of the hung mount is busy, then root is required, then -f works", () => {
  assert.match(run(["umount /mnt/reports"], nfsStart()).out, /must be superuser/);
  const busy = run(["sudo umount /mnt/reports"], nfsStart());
  assert.equal(busy.code, 32);
  assert.match(busy.out, /umount\.nfs4: \/mnt\/reports: device is busy/);
  const forced = run(["sudo umount -f /mnt/reports", "nfsstat -m"], nfsStart());
  assert.equal(forced.out, "");
  assert.equal(procsDStates(forced.state), 0);
  // A lazy unmount detaches the mount but the stuck processes stay stuck.
  const lazy = run(["sudo umount -l /mnt/reports"], nfsStart());
  assert.equal(procsDStates(lazy.state), 3);
  assert.match(run(["rpcinfo -p nfs1.example.com"], lazy.state).out, /can't contact portmapper/);
});

function procsDStates(state: MachineState) {
  return (state.procs ?? []).filter((p) => p.state === "D").length;
}

test("nfs: killing the waiters needs sudo for root's job; the server returns once the clients let go", () => {
  const some = run(["kill -9 4120 4391"], nfsStart());
  assert.equal(procsDStates(some.state), 1);
  assert.match(run(["kill -9 4388"], nfsStart()).out, /Operation not permitted/);
  const freed = run(["sudo kill -9 4388"], some.state);
  assert.equal(procsDStates(freed.state), 0);
  // The mount is still dead until it is detached: the server stays down.
  assert.equal(run(["rpcinfo -p nfs1.example.com"], freed.state).code, 1);
  const detached = run(["sudo umount /mnt/reports"], freed.state);
  assert.equal(detached.code, 0);
  assert.match(out("rpcinfo -p nfs1.example.com", detached.state), /100003\s+4\s+tcp\s+2049\s+nfs/);
  assert.match(out("showmount -e nfs1.example.com", detached.state), /Export list for nfs1\.example\.com:\n\/export\/reports 192\.0\.2\.0\/24\n/);
});

test("nfs: mount errors match mount.nfs4", () => {
  const free = run(NFS_FREE, nfsStart()).state;
  assert.match(out("mount -t nfs4 nfs1.example.com:/export/reports /mnt/reports", free), /must be superuser/);
  assert.match(out("sudo mount -t nfs4 nfs9.example.com:/export/reports /mnt/reports", free), /Failed to resolve server nfs9\.example\.com/);
  assert.match(out("sudo mount -t nfs4 nfs1.example.com:/export/reports /mnt/nowhere", free), /mount point \/mnt\/nowhere does not exist/);
  assert.match(out("sudo mount -t nfs4 nfs1.example.com:/export/secret /mnt/reports", free), /access denied by server while mounting nfs1\.example\.com:\/export\/secret/);
  assert.match(run(["sudo mkdir /mnt/other", "sudo mount -t nfs4 nfs1.example.com:/export/reports /mnt/other"], nfsStart()).out, /Connection refused/);
  const mounted = run([NFS_MOUNT], free).state;
  assert.match(out("sudo mount -t nfs4 nfs1.example.com:/export/reports /mnt/reports", mounted), /busy or already mounted/);
});

test("nfs project: a learner who does the work passes every task", () => {
  const state = run([...NFS_LOOK, ...NFS_FREE, NFS_MOUNT, ...NFS_PROVE], nfsStart()).state;
  assert.deepEqual(nfsStatus(state), [true, true, true, true]);
  assert.match(out("ls /mnt/reports", state), /2026\s+month-end-totals\.csv\s+README\.txt|2026\s+README\.txt\s+month-end-totals\.csv/);
  assert.match(out("cat /mnt/reports/month-end-totals.csv", state), /^account,total/);
  assert.match(out("nfsstat -m", state), /hard,proto=tcp,timeo=600,retrans=2/);
  // Forcing the unmount instead of killing the waiters also works.
  const forced = run([...NFS_LOOK, "sudo umount -f /mnt/reports", NFS_MOUNT, ...NFS_PROVE], nfsStart()).state;
  assert.deepEqual(nfsStatus(forced), [true, true, true, true]);
  // The work survives a reload.
  assert.deepEqual(nfsStatus(parseLinux(serializeLinux(state))!), [true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(nfsStart()))!;
  assert.match(out("rpcinfo -p nfs1.example.com", reloaded), /can't contact portmapper/);
  assert.equal(run(["ls /mnt/reports"], reloaded).code, 130);
});

test("nfs project: the common mistakes are not accepted", () => {
  // Changing things without looking first.
  const blind = run([...NFS_FREE, NFS_MOUNT, ...NFS_PROVE], nfsStart()).state;
  assert.deepEqual(nfsStatus(blind), [false, true, true, true]);
  // Only looking at the mount, not at the server or the stuck processes.
  assert.equal(nfsStatus(run(["nfsstat -m", ...NFS_FREE], nfsStart()).state)[0], false);
  // A lazy unmount leaves the three stuck processes, so the clients are not free.
  const lazy = run([...NFS_LOOK, "sudo umount -l /mnt/reports"], nfsStart()).state;
  assert.deepEqual(nfsStatus(lazy), [true, false, false, false]);
  // Remounting soft, as the note suggested, is not the answer: the export job writes its totals there.
  const soft = run([...NFS_LOOK, ...NFS_FREE, "sudo mount -t nfs4 -o soft,timeo=100,retrans=2 nfs1.example.com:/export/reports /mnt/reports", ...NFS_PROVE], nfsStart()).state;
  assert.deepEqual(nfsStatus(soft), [true, true, false, false]);
  assert.match(out("nfsstat -m", soft), /,soft,/);
  // Killing the waiters but never detaching the mount leaves the dead mount in place.
  const nothing = run([...NFS_LOOK, "sudo kill -9 4120 4388 4391"], nfsStart()).state;
  assert.deepEqual(nfsStatus(nothing), [true, false, false, false]);
  // Not proving it: no nfsstat -m and no listing after the mount.
  const unproved = run([...NFS_LOOK, ...NFS_FREE, NFS_MOUNT], nfsStart()).state;
  assert.deepEqual(nfsStatus(unproved), [true, true, true, false]);
  // Checking before the mount does not count.
  const early = run([...NFS_LOOK, ...NFS_FREE, ...NFS_PROVE, NFS_MOUNT], nfsStart()).state;
  assert.equal(nfsStatus(early)[3], false);
});

test("nfs: awk supports the simple programs the lessons use", () => {
  assert.equal(out("echo 'a D c' | awk '$2 ~ /D/'"), "a D c\n");
  assert.equal(out("echo 'a b c' | awk '$2 ~ /D/'"), "");
  assert.equal(out("echo 'a b c' | awk '{print $3, $1}'"), "c a\n");
  assert.match(out("echo x | awk 'BEGIN { x = 1 }'"), /supports a program like/);
});

const nicProject = findLinuxProject("linux-administration", "kernel-modules-and-hardware", "diagnose-a-misbehaving-network-card");
const nicStart = () => startingMachine(nicProject);
const nicStatus = (state: MachineState) => nicProject!.tasks.map((task) => task.check(state));
const NIC_LOOK = ["lspci -nn", "lspci -k", "sudo dmesg -T | grep -i -E 'eth|enp|igc|firmware'"];
const NIC_MODULE = ["lsmod | grep igc", "modinfo igc"];
const NIC_LOAD = "sudo modprobe igc";
const NIC_PERSIST = ["echo igc | sudo tee /etc/modules-load.d/igc.conf"];
const UNBLOCK = ["grep -v 'blacklist igc' /etc/modprobe.d/local-blacklist.conf > /tmp/bl.conf", "sudo cp /tmp/bl.conf /etc/modprobe.d/local-blacklist.conf"];
const NIC_PROVE = ["lspci -k", "ip link", "sudo dmesg | tail -5"];

test("nic: a fresh machine sees the card on the bus with no driver, and completes nothing", () => {
  assert.ok(nicProject);
  assert.deepEqual(nicStatus(nicStart()), [false, false, false, false, false]);
  assert.deepEqual(nicStatus(createMachine()), [false, false, false, false, false]);
  const pci = out("lspci -nn", nicStart());
  assert.match(pci, /03:00\.0 Ethernet controller \[0200\]: Intel Corporation Ethernet Controller I226-V \[8086:125c\] \(rev 04\)/);
  assert.match(pci, /02:00\.0 Ethernet controller \[0200\]: Realtek Semiconductor Co\., Ltd\. RTL8111\/8168\/8411/);
  const drivers = out("lspci -k", nicStart());
  const card = drivers.slice(drivers.indexOf("03:00.0"));
  assert.match(card, /Kernel modules: igc/);
  assert.doesNotMatch(card, /Kernel driver in use/);
  assert.match(drivers, /Kernel driver in use: r8169/);
  assert.doesNotMatch(out("lsmod", nicStart()), /igc/);
  assert.match(out("ip link", nicStart()), /2: enp2s0:/);
  assert.doesNotMatch(out("ip link", nicStart()), /enp3s0/);
});

test("nic: dmesg needs root, can filter by level, and shows the card detected but never driven", () => {
  assert.match(out("dmesg", nicStart()), /Operation not permitted/);
  const log = out("sudo dmesg", nicStart());
  assert.match(log, /pci 0000:03:00\.0: \[8086:125c\] type 00 class 0x020000/);
  assert.doesNotMatch(log, /igc/);
  const warn = out("sudo dmesg --level=err,warn", nicStart());
  assert.match(warn, /SGX disabled by BIOS/);
  assert.doesNotMatch(warn, /pci 0000:03:00\.0/);
  assert.match(out("sudo dmesg -T | head -2", nicStart()), /^\[\w{3} \w{3} \d\d \d\d:\d\d:\d\d 2026\] Linux version 6\.8\.0-45-generic/);
  assert.match(out("sudo journalctl -k | grep 125c", nicStart()), /kernel: pci 0000:03:00\.0: \[8086:125c\]/);
  assert.match(out("sudo dmesg --level=bogus", nicStart()), /unknown level 'bogus'/);
});

test("nic: modinfo describes the module, lsmod lists the loaded ones", () => {
  const info = out("modinfo igc", nicStart());
  assert.match(info, /^filename:\s+\/lib\/modules\/6\.8\.0-45-generic\/kernel\/drivers\/net\/ethernet\/intel\/igc\/igc\.ko\.zst\n/);
  assert.match(info, /description:\s+Intel\(R\) 2\.5G Ethernet Linux Driver/);
  assert.match(info, /alias:\s+pci:v00008086d0000125Csv\*sd\*bc\*sc\*i\*/);
  assert.match(info, /depends:\s+ptp\n/);
  assert.equal(out("modinfo -F depends igc", nicStart()), "ptp\n");
  assert.equal(out("modinfo -p igc", nicStart()), "");
  assert.match(out("modinfo -p e1000e", nicStart()), /^debug:Debug level/);
  assert.match(out("modinfo nosuchmod", nicStart()), /ERROR: Module nosuchmod not found/);
  const lsmod = out("lsmod", nicStart());
  assert.match(lsmod, /^Module\s+Size\s+Used by\n/);
  assert.match(lsmod, /realtek\s+\d+\s+1 r8169\n/);
  assert.match(lsmod, /libphy\s+\d+\s+1 realtek\n/);
  assert.match(lsmod, /nvme_core\s+\d+\s+1 nvme\n/);
});

test("nic: modprobe needs root, loads dependencies, and the interface appears", () => {
  assert.match(out("modprobe igc", nicStart()), /could not insert 'igc': Operation not permitted/);
  assert.match(out("sudo modprobe nosuchmod", nicStart()), /FATAL: Module nosuchmod not found in directory \/lib\/modules\/6\.8\.0-45-generic/);
  assert.match(out("sudo modprobe -v igc", nicStart()), /^insmod .*ptp\.ko\.zst\ninsmod .*igc\.ko\.zst\n$/);
  const state = run([NIC_LOAD], nicStart()).state;
  const lsmod = out("lsmod", state);
  assert.match(lsmod, /^Module\s+Size\s+Used by\nigc\s+\d+\s+0\nptp\s+\d+\s+1 igc\n/);
  assert.match(out("lspci -k", state).slice(out("lspci -k", state).indexOf("03:00.0")), /Kernel driver in use: igc\n\tKernel modules: igc/);
  assert.match(out("ip link", state), /3: enp3s0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP/);
  assert.match(out("ip -br link", state), /enp3s0\s+UP\s+3c:ec:ef:44:55:66/);
  assert.match(out("sudo dmesg", state), /igc 0000:03:00\.0 enp3s0: NIC Link is Up 1000 Mbps Full Duplex/);
  assert.match(out("ip link show enp9s0", state), /Device "enp9s0" does not exist/);
  // Removing it takes the interface away again; dependencies stay until asked.
  const removed = run([NIC_LOAD, "sudo modprobe -r igc"], nicStart()).state;
  assert.doesNotMatch(out("ip link", removed), /enp3s0/);
  assert.match(out("sudo rmmod ptp", run([NIC_LOAD], nicStart()).state), /Module ptp is in use by: igc/);
  assert.match(out("sudo modprobe -r nvme_core", nicStart()), /is in use by: nvme/);
});

test("nic: the wrong module loads but binds nothing, and insmod does not load dependencies", () => {
  const wrong = run(["sudo modprobe e1000e"], nicStart()).state;
  assert.match(out("lsmod", wrong), /e1000e/);
  const drivers = out("lspci -k", wrong);
  assert.doesNotMatch(drivers.slice(drivers.indexOf("03:00.0")), /Kernel driver in use/);
  assert.deepEqual(nicStatus(wrong), [false, false, false, false, false]);
  const path = "/lib/modules/6.8.0-45-generic/kernel/drivers/net/ethernet/intel/igc/igc.ko.zst";
  const insmod = run([`sudo insmod ${path}`], nicStart());
  assert.equal(insmod.code, 1);
  assert.match(insmod.out, /could not insert module .*igc\.ko\.zst: Unknown symbol in module/);
  assert.match(out("sudo dmesg --level=err", insmod.state), /igc: Unknown symbol ptp_clock_register \(err -2\)/);
  assert.doesNotMatch(out("lsmod", insmod.state), /igc/);
  assert.match(out("sudo insmod /tmp/nothing.ko", nicStart()), /No such file or directory/);
  // With its dependency loaded first, insmod works.
  const after = run(["sudo modprobe ptp", `sudo insmod ${path}`], nicStart()).state;
  assert.match(out("lsmod", after), /igc/);
});

test("nic: a blacklist stops automatic loading, not a manual modprobe, and persistence follows the files", () => {
  const start = nicStart();
  assert.match(out("cat /etc/modprobe.d/local-blacklist.conf", start), /blacklist igc/);
  // A manual load survives only until the reboot.
  const loadedOnly = run([NIC_LOAD, "sudo reboot"], nicStart()).state;
  assert.doesNotMatch(out("lsmod", loadedOnly), /igc/);
  assert.doesNotMatch(out("ip link", loadedOnly), /enp3s0/);
  // Listing the module in modules-load.d brings it back at every boot, even with the blacklist line.
  const listed = run([...NIC_PERSIST, "sudo reboot"], nicStart()).state;
  assert.match(out("lsmod", listed), /^Module\s+Size\s+Used by\nigc/);
  assert.match(out("sudo dmesg", listed), /igc 0000:03:00\.0 enp3s0: NIC Link is Up/);
  // So does removing the blacklist line, as long as the other lines stay.
  const unblocked = run([...UNBLOCK, "sudo reboot"], nicStart()).state;
  assert.match(out("lsmod", unblocked), /igc/);
  assert.match(out("cat /etc/modprobe.d/local-blacklist.conf", unblocked), /blacklist pcspkr/);
  // A rebuilt initramfs is accepted.
  assert.match(out("sudo update-initramfs -u", nicStart()), /Generating \/boot\/initrd\.img-6\.8\.0-45-generic/);
  assert.match(out("update-initramfs -u", nicStart()), /need to be root/);
});

test("nic project: a learner who does the work passes every task", () => {
  const state = run([...NIC_LOOK, ...NIC_MODULE, NIC_LOAD, ...NIC_PERSIST, ...NIC_PROVE], nicStart()).state;
  assert.deepEqual(nicStatus(state), [true, true, true, true, true]);
  // Removing the blacklist line instead of listing the module also persists it.
  const alt = run([...NIC_LOOK, ...NIC_MODULE, NIC_LOAD, ...UNBLOCK, ...NIC_PROVE], nicStart()).state;
  assert.deepEqual(nicStatus(alt), [true, true, true, true, true]);
  // A reboot proves it, and the work survives a reload.
  const rebooted = run(["sudo reboot", ...NIC_PROVE], state).state;
  assert.match(out("ip link", rebooted), /enp3s0/);
  assert.deepEqual(nicStatus(parseLinux(serializeLinux(state))!), [true, true, true, true, true]);
  const reloaded = parseLinux(serializeLinux(nicStart()))!;
  assert.doesNotMatch(out("lsmod", reloaded), /igc/);
  assert.match(out("cat /etc/modprobe.d/local-blacklist.conf", reloaded), /blacklist igc/);
});

test("nic project: the common mistakes are not accepted", () => {
  // Changing things without looking at the bus and the kernel log first.
  const blind = run([NIC_LOAD, ...NIC_PERSIST, ...NIC_LOOK, ...NIC_MODULE, ...NIC_PROVE], nicStart()).state;
  assert.equal(nicStatus(blind)[0], false);
  // Only lspci without -k does not show whether a driver is bound.
  assert.equal(nicStatus(run(["lspci", "sudo dmesg", NIC_LOAD], nicStart()).state)[0], false);
  // Loading by hand and stopping there does not survive a reboot.
  const loadOnly = run([...NIC_LOOK, ...NIC_MODULE, NIC_LOAD, ...NIC_PROVE], nicStart()).state;
  assert.deepEqual(nicStatus(loadOnly), [true, true, true, false, true]);
  // Persisting without loading leaves the card down now.
  const persistOnly = run([...NIC_LOOK, ...NIC_MODULE, ...NIC_PERSIST], nicStart()).state;
  assert.deepEqual(nicStatus(persistOnly), [true, true, false, true, false]);
  // Emptying the whole blacklist file loses the pcspkr line the note warned about.
  const wipe = run([...NIC_LOOK, ...NIC_MODULE, NIC_LOAD, "sudo rm /etc/modprobe.d/local-blacklist.conf", ...NIC_PROVE], nicStart()).state;
  assert.equal(nicStatus(wipe)[3], false);
  // Proving it before the load does not count.
  const early = run([...NIC_LOOK, ...NIC_MODULE, ...NIC_PROVE, NIC_LOAD, ...NIC_PERSIST], nicStart()).state;
  assert.equal(nicStatus(early)[4], false);
});


const raidProject = findLinuxProject("linux-administration", "software-raid-and-swap", "recover-from-a-failed-disk-in-a-mirror");
const raidStart = () => startingMachine(raidProject);
const raidStatus = (state: MachineState) => raidProject!.tasks.map((task) => task.check(state));
const RAID_LOOK = ["cat /proc/mdstat", "sudo mdadm --detail /dev/md0", "sudo journalctl -k | grep -E 'md0|sdc'", "lsblk -o NAME,SIZE,SERIAL,TYPE"];
const RAID_SERIAL = ["echo WX41-7731 > ~/pull-request.txt"];
const RAID_REMOVE = ["sudo mdadm /dev/md0 --fail /dev/sdc1", "sudo mdadm /dev/md0 --remove /dev/sdc1"];
const RAID_PARTITION = ["sudo sgdisk -R /dev/sdd /dev/sdb", "sudo sgdisk -G /dev/sdd"];
const RAID_ADD = ["sudo mdadm /dev/md0 --add /dev/sdd1"];
const RAID_WAIT = ["cat /proc/mdstat", "cat /proc/mdstat", "cat /proc/mdstat", "cat /proc/mdstat", "cat /proc/mdstat", "cat /proc/mdstat", "cat /proc/mdstat"];
const RAID_MAIL = (address: string) => ["grep -v '^MAILADDR' /etc/mdadm/mdadm.conf > ~/m.conf", `echo 'MAILADDR ${address}' >> ~/m.conf`, "sudo cp ~/m.conf /etc/mdadm/mdadm.conf"];
const RAID_TEST = "sudo mdadm --monitor --scan --test --oneshot";
const RAID_ALERTS = [...RAID_MAIL("sysadmins@example.com"), RAID_TEST];
const RAID_ALL = [...RAID_LOOK, ...RAID_SERIAL, ...RAID_REMOVE, ...RAID_PARTITION, ...RAID_ADD, ...RAID_WAIT, ...RAID_ALERTS];

test("raid: a fresh machine shows a degraded mirror and completes nothing", () => {
  assert.ok(raidProject);
  assert.deepEqual(raidStatus(raidStart()), [false, false, false, false, false, false, false]);
  assert.deepEqual(raidStatus(createMachine()), [false, false, false, false, false, false, false]);
  const mdstat = out("cat /proc/mdstat", raidStart());
  assert.match(mdstat, /md0 : active raid1 sdc1\[1\]\(F\) sdb1\[0\]\n\s+52395008 blocks super 1\.2 \[2\/1\] \[U_\]/);
  const detail = out("sudo mdadm --detail /dev/md0", raidStart());
  assert.match(detail, /State : clean, degraded/);
  assert.match(detail, /Failed Devices : 1/);
  assert.match(detail, /faulty {3}\/dev\/sdc1/);
  assert.match(out("sudo mdadm --detail --scan", raidStart()), /^ARRAY \/dev\/md0 metadata=1\.2 name=lab01:0 UUID=5b0e8c21:9d3a47f6:a1c2e8b0:3f6d7e94\n$/);
  assert.match(out("mdadm --detail /dev/md0", raidStart()), /cannot open \/dev\/md0: Permission denied/);
  const log = out("sudo journalctl -k | grep -E 'md0|sdc'", raidStart());
  assert.match(log, /md\/raid1:md0: Disk failure on sdc1, disabling device\./);
  assert.match(out("sudo dmesg | grep sdc", raidStart()), /I\/O error, dev sdc/);
  const blocks = out("lsblk -o NAME,SIZE,SERIAL,TYPE", raidStart());
  assert.match(blocks, /sdb {6}50G WX41-7702 {3}disk\n└─sdb1 {3}50G {13}part\n {2}└─md0 {2}50G {13}raid1/);
  assert.match(blocks, /sdc +50G WX41-7731/);
  assert.match(blocks, /sdd +50G WX41-7790/);
});

test("raid: the healthy member cannot be failed or removed", () => {
  assert.match(out("sudo mdadm /dev/md0 --fail /dev/sdb1", raidStart()), /set device faulty failed for \/dev\/sdb1: {2}Device or resource busy/);
  assert.match(out("sudo mdadm /dev/md0 --remove /dev/sdb1", raidStart()), /hot remove failed for \/dev\/sdb1: Device or resource busy/);
  assert.match(out("sudo mdadm /dev/md0 --remove /dev/sdd1", raidStart()), /hot remove failed for \/dev\/sdd1: No such file or directory/);
  assert.match(out("mdadm /dev/md0 --fail /dev/sdc1", raidStart()), /error opening \/dev\/md0: Permission denied/);
  assert.match(out("sudo mdadm --create /dev/md1", raidStart()), /not available in this simulator/);
});

test("raid: adding needs a partition on the new disk, and the rebuild moves on as commands run", () => {
  const removed = run(RAID_REMOVE, raidStart()).state;
  assert.match(out("sudo mdadm /dev/md0 --add /dev/sdd1", removed), /Cannot open \/dev\/sdd1: No such file or directory/);
  const added = run([...RAID_PARTITION, ...RAID_ADD], removed).state;
  assert.match(out("cat /proc/mdstat", added), /md0 : active raid1 sdd1\[2\] sdb1\[0\]\n\s+52395008 blocks super 1\.2 \[2\/1\] \[U_\]\n\s+\[=+>\.+\] {2}recovery = \d+\.\d% /);
  assert.match(out("sudo mdadm --detail /dev/md0", added), /State : clean, degraded, recovering/);
  assert.match(out("sudo mdadm --detail /dev/md0", added), /spare rebuilding {3}\/dev\/sdd1/);
  assert.match(out("cat /proc/mdstat", run(RAID_WAIT, added).state), /\[2\/2\] \[UU\]/);
  assert.match(out("sudo journalctl -k | tail -2", run(RAID_WAIT, added).state), /md\/raid1:md0: redundancy restored\./);
});

test("raid: sgdisk replicates the table, then gives the copy its own GUIDs", () => {
  assert.match(out("sgdisk -p /dev/sdb", raidStart()), /Problem opening/);
  const copied = run(["sudo sgdisk -R /dev/sdd /dev/sdb"], raidStart()).state;
  assert.match(out("sudo sgdisk -p /dev/sdd", copied), /Disk identifier \(GUID\): D3F8B6A1-7E24-4C95-8B0D-61A2F4E9C733/);
  const randomized = run(["sudo sgdisk -G /dev/sdd"], copied).state;
  assert.doesNotMatch(out("sudo sgdisk -p /dev/sdd", randomized), /D3F8B6A1/);
  assert.match(out("sudo sgdisk -p /dev/sdd", randomized), /1 +2048 +104857566 +50\.0 GiB +8300/);
  assert.match(out("ls /dev/sdd1", randomized), /\/dev\/sdd1/);
});

test("raid: monitor test needs a mail address", () => {
  const noMail = run(["grep -v '^MAILADDR' /etc/mdadm/mdadm.conf > ~/m.conf", "sudo cp ~/m.conf /etc/mdadm/mdadm.conf"], raidStart()).state;
  const result = run([RAID_TEST], noMail);
  assert.match(result.out, /No mail address or alert command - not monitoring\./);
  assert.equal(result.code, 1);
  assert.equal(out("sudo mdadm --monitor --scan --test --oneshot", raidStart()), "");
});

test("raid project: a learner who does the whole job completes every task, and it survives a reload", () => {
  const done = run(RAID_ALL, raidStart()).state;
  assert.deepEqual(raidStatus(done), [true, true, true, true, true, true, true]);
  assert.match(out("lsblk -o NAME,SERIAL,TYPE", done), /sdd1 +part\n {2}└─md0 +raid1/);
  assert.match(out("sudo mdadm --detail /dev/md0", done), /State : clean \n +Active Devices : 2/);
  const reloaded = parseLinux(serializeLinux(done))!;
  assert.deepEqual(raidStatus(reloaded), [true, true, true, true, true, true, true]);
  assert.match(out("cat /proc/mdstat", reloaded), /\[2\/2\] \[UU\]/);
  // A reload in the middle of the rebuild keeps the rebuild going.
  const mid = parseLinux(serializeLinux(run([...RAID_LOOK, ...RAID_REMOVE, ...RAID_PARTITION, ...RAID_ADD], raidStart()).state))!;
  assert.match(out("sudo mdadm --detail /dev/md0", mid), /recovering/);
  assert.deepEqual(raidStatus(run(RAID_WAIT, mid).state).slice(4, 6), [true, true]);
});

test("raid project: the common mistakes are not accepted", () => {
  // Changing things before reading the array and the kernel log.
  const blind = run([...RAID_REMOVE, ...RAID_LOOK, ...RAID_SERIAL, ...RAID_PARTITION, ...RAID_ADD, ...RAID_WAIT, ...RAID_ALERTS], raidStart()).state;
  assert.equal(raidStatus(blind)[0], false);
  // Only the array, not the kernel log.
  assert.equal(raidStatus(run(["cat /proc/mdstat", ...RAID_REMOVE], raidStart()).state)[0], false);
  // The healthy disk's serial, or both, or no lsblk at all.
  assert.equal(raidStatus(run([...RAID_LOOK, "echo WX41-7702 > ~/pull-request.txt"], raidStart()).state)[1], false);
  assert.equal(raidStatus(run([...RAID_LOOK, "echo WX41-7731 WX41-7702 > ~/pull-request.txt"], raidStart()).state)[1], false);
  assert.equal(raidStatus(run([...RAID_SERIAL], raidStart()).state)[1], false);
  // Arguments the wrong way round overwrite the healthy disk's table and break the array.
  const wrongWay = run([...RAID_LOOK, ...RAID_REMOVE, "sudo sgdisk -R /dev/sdb /dev/sdd", ...RAID_PARTITION.slice(1)], raidStart()).state;
  const status = raidStatus(wrongWay);
  assert.equal(status[2], false);
  assert.equal(status[3], false);
  assert.match(out("cat /proc/mdstat", wrongWay), /\[2\/0\] \[__\]/);
  // Replicating without new GUIDs leaves two disks with the same identifiers.
  const sameGuids = run([...RAID_LOOK, ...RAID_REMOVE, "sudo sgdisk -R /dev/sdd /dev/sdb"], raidStart()).state;
  assert.equal(raidStatus(sameGuids)[3], false);
  // Adding the whole disk, or re-adding the failed member, is not the fix.
  const wholeDisk = run([...RAID_LOOK, ...RAID_REMOVE, "sudo mdadm /dev/md0 --add /dev/sdd"], raidStart()).state;
  assert.equal(raidStatus(wholeDisk)[4], false);
  const readded = run([...RAID_LOOK, "sudo mdadm /dev/md0 --add /dev/sdc1"], raidStart()).state;
  assert.equal(raidStatus(readded)[2], false);
  // Not waiting for the rebuild, or never looking afterwards.
  const early = run([...RAID_LOOK, ...RAID_SERIAL, ...RAID_REMOVE, ...RAID_PARTITION, ...RAID_ADD], raidStart()).state;
  assert.deepEqual(raidStatus(early).slice(4, 6), [true, false]);
  const unseen = run([...RAID_LOOK, ...RAID_SERIAL, ...RAID_REMOVE, ...RAID_PARTITION, ...RAID_ADD, "echo waiting", "echo waiting", "echo waiting", "echo waiting", "echo waiting", "echo waiting", "echo waiting"], raidStart()).state;
  assert.equal(raidStatus(unseen)[5], false);
  // Alerts: leaving root, editing the file without testing, or testing without editing.
  assert.equal(raidStatus(run([RAID_TEST], raidStart()).state)[6], false);
  assert.equal(raidStatus(run(RAID_MAIL("sysadmins@example.com"), raidStart()).state)[6], false);
  assert.equal(raidStatus(run([...RAID_MAIL("root"), RAID_TEST], raidStart()).state)[6], false);
  const noArray = run(["grep -v '^ARRAY' /etc/mdadm/mdadm.conf > ~/n.conf", "sudo cp ~/n.conf /etc/mdadm/mdadm.conf", ...RAID_ALERTS], raidStart()).state;
  assert.equal(raidStatus(noArray)[6], false);
  // Editing the address after the test means the test did not prove it.
  const stale = run([...RAID_ALERTS, ...RAID_MAIL("ops@example.com")], raidStart()).state;
  assert.equal(raidStatus(stale)[6], false);
});


const bootP = findLinuxProject("linux-administration", "the-boot-process-and-grub", "recover-a-server-that-will-not-boot-to-multi-user");
const bootStart = () => startingMachine(bootP);
const bootStatus = (state: MachineState) => bootP!.tasks.map((task) => task.check(state));
const BOOT_BAD = "3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c9";
const BOOT_GOOD = "3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90";
const BOOT_LOOK = ["sudo journalctl -xb", "lsblk -f", "cat /etc/fstab"];
const BOOT_ROOT = "e6b1d4f8-2c7a-4b39-9d05-8f3a6c1e5b70";
const bootFstab = (data: string) =>
  `echo "UUID=${BOOT_ROOT} / ext4 errors=remount-ro 0 1" | sudo tee /etc/fstab && echo "UUID=1A2B-3C4D /boot/efi vfat umask=0077 0 1" | sudo tee -a /etc/fstab && echo "${data}" | sudo tee -a /etc/fstab`;
const BOOT_FIX = ["sudo mount -o remount,rw /", bootFstab(`UUID=${BOOT_GOOD} /data ext4 defaults 0 2`)];
const BOOT_NOTE = `echo "The /data line in fstab had a truncated UUID (the last character was missing), so systemd waited for a missing device and dropped to emergency mode. I corrected the UUID of /data in /etc/fstab, tested it and rebooted." > root-cause.txt`;
const BOOT_ALL = [...BOOT_LOOK, ...BOOT_FIX, "sudo findmnt --verify", "sudo mount -a", "sudo reboot", BOOT_NOTE];

test("boot project: the machine starts in emergency mode with a broken fstab line", () => {
  assert.ok(bootP);
  assert.deepEqual(bootStatus(bootStart()), [false, false, false, false, false, false, false]);
  assert.match(out("cat /etc/fstab", bootStart()), new RegExp(`UUID=${BOOT_BAD} +/data`));
  assert.match(out("lsblk -f", bootStart()), new RegExp(`sdc1 +ext4 +1\\.0 +appdata +${BOOT_GOOD}`));
  assert.match(out("sudo journalctl -xb", bootStart()), /Timed out waiting for device/);
  assert.match(out("sudo journalctl -xb", bootStart()), /Dependency failed for local-fs\.target/);
  assert.match(out("findmnt /", bootStart()), /ro,relatime/);
  assert.match(out("sudo findmnt --verify", bootStart()), /data/);
});

test("boot project: a learner who reads the logs, fixes the UUID, tests and reboots completes it", () => {
  const done = run(BOOT_ALL, bootStart());
  assert.deepEqual(bootStatus(done.state), [true, true, true, true, true, true, true]);
  assert.match(out("findmnt /data", done.state), /\/dev\/sdc1/);
  assert.match(out("findmnt /", done.state), /rw,relatime/);
  const restored = parseLinux(serializeLinux(done.state));
  assert.ok(restored);
  assert.deepEqual(bootStatus(restored), [true, true, true, true, true, true, true]);
});

test("boot project: after sudo reboot the learner is back in their own home", () => {
  assert.equal(out("pwd", run(["sudo reboot"], bootStart()).state), "/home/student\n");
});

test("boot project: the common mistakes do not pass", () => {
  // Rebooting without fixing the file stays in emergency mode.
  const unfixed = run([...BOOT_LOOK, "sudo reboot"], bootStart()).state;
  assert.deepEqual(bootStatus(unfixed), [true, true, false, false, false, false, false]);
  // Commenting the line out boots, but does not bring /data back.
  const commented = run([...BOOT_LOOK, "sudo mount -o remount,rw /", bootFstab(`#UUID=${BOOT_BAD} /data ext4 defaults 0 2`), "sudo reboot"], bootStart()).state;
  const statusC = bootStatus(commented);
  assert.equal(statusC[3], false);
  assert.equal(statusC[5], false);
  // nofail on the broken line lets the server boot with the data missing.
  const nofail = run([...BOOT_LOOK, "sudo mount -o remount,rw /", bootFstab(`UUID=${BOOT_BAD} /data ext4 defaults,nofail 0 2`), "sudo reboot"], bootStart()).state;
  assert.equal(bootStatus(nofail)[3], false);
  assert.equal(bootStatus(nofail)[5], false);
  // Formatting the disk to get a "clean" UUID is not a repair: the filesystem changes and the checks refuse it.
  const formatted = run([...BOOT_LOOK, "sudo mount -o remount,rw /", "sudo mkfs.ext4 -L appdata /dev/sdc1", "sudo blkid /dev/sdc1"], bootStart()).state;
  assert.equal(bootStatus(formatted)[3], false);
  // A fixed file that was never tested or rebooted does not complete those steps.
  const fixedOnly = run([...BOOT_LOOK, ...BOOT_FIX], bootStart()).state;
  assert.deepEqual(bootStatus(fixedOnly), [true, true, true, true, false, false, false]);
  // A note that does not name the cause does not count.
  const vague = run([...BOOT_ALL.slice(0, -1), 'echo "fixed it, all good now" > root-cause.txt'], bootStart()).state;
  assert.equal(bootStatus(vague)[6], false);
  // A failed command does not count as reading the logs.
  assert.equal(bootStatus(run(["sudo journalctl --bogus"], bootStart()).state)[0], false);
});


// ---- firewall project (CHG-3030) ---------------------------------------------------------------------
const fwProject = findLinuxProject("linux-administration", "linux-firewalls", "open-only-what-the-web-server-needs");
const fwStart = () => startingMachine(fwProject);
const fwStatus = (state: MachineState) => fwProject!.tasks.map((task) => task.check(state));
const FW_LOOK = ["sudo ss -tlnp", "sudo ufw status"];
const FW_RULES = ["sudo ufw default deny incoming", "sudo ufw default allow outgoing", "sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp", "sudo ufw allow 80/tcp", "sudo ufw allow 443/tcp"];
const FW_NET = ["echo 'ufw disable' | sudo at now + 5 minutes"];
const FW_ENABLE = ["sudo ufw --force enable"];
const FW_TEST = ["ssh laptop nc -zv -w 3 192.168.10.30 80", "ssh laptop nc -zv -w 3 192.168.10.30 443", "ssh laptop nc -zv -w 3 192.168.10.30 22", "ssh laptop nc -zv -w 3 192.168.10.30 3306", "ssh admin-pc nc -zv -w 3 192.168.10.30 22"];
const FW_CANCEL = ["atq", "sudo atrm 1"];
const FW_END = ["sudo reboot", "sudo ufw status verbose", "echo 'Opened: 22 from 192.168.10.0/24 (admin SSH), 80 and 443 from anywhere (public site)' > CHG-3030-notes.txt"];
const FW_ALL = [...FW_LOOK, ...FW_RULES, ...FW_NET, ...FW_ENABLE, ...FW_TEST, ...FW_CANCEL, ...FW_END];

test("firewall: a fresh server has no firewall and nothing is done", () => {
  assert.ok(fwProject);
  assert.deepEqual(fwStatus(fwStart()), [false, false, false, false, false, false, false, false, false, false, false]);
  assert.equal(fwStart().hostname, "web02");
  assert.equal(out("sudo ufw status", fwStart()), "Status: inactive\n");
  assert.equal(out("ufw status", fwStart()), "ERROR: You need to be root to run this script\n");
  const listening = out("sudo ss -tlnp", fwStart());
  assert.match(listening, /^State +Recv-Q +Send-Q +Local Address:Port +Peer Address:Port +Process\n/);
  assert.match(listening, /LISTEN +0 +511 +0\.0\.0\.0:80 +0\.0\.0\.0:\* +users:\(\("nginx",pid=\d+,fd=\d+\)\)/);
  assert.match(listening, /127\.0\.0\.1:5432/);
  assert.doesNotMatch(out("ss -tlnp", fwStart()), /users:/, "process names need root");
  assert.doesNotMatch(out("sudo ss -tln", fwStart()), /Process/);
});

test("firewall: ufw prints what the real tool prints", () => {
  const rule = run(["sudo ufw allow 80/tcp"], fwStart());
  assert.equal(rule.out, "Rule added\nRule added (v6)\n");
  assert.equal(out("sudo ufw allow 80/tcp", rule.state), "Skipping adding existing rule\nSkipping adding existing rule (v6)\n");
  assert.equal(out("sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp", fwStart()), "Rule added\n");
  assert.match(out("sudo ufw default deny incoming", fwStart()), /^Default incoming policy changed to 'deny'\n\(be sure to update your rules accordingly\)\n/);
  assert.match(out("sudo ufw allow 99999/tcp", fwStart()), /ERROR: Bad port '99999'/);
  assert.match(out("sudo ufw allow nonsense", fwStart()), /Could not find a profile matching 'nonsense'/);
  // Rules can be added while the firewall is off; they do nothing until it is enabled.
  assert.equal(out("sudo ufw status", rule.state), "Status: inactive\n");
  assert.equal(out("sudo ufw enable", fwStart()), "Command may disrupt existing ssh connections. Proceed with operation (y|n)? Aborted\n");
  assert.equal(out("echo y | sudo ufw enable", fwStart()), "Firewall is active and enabled on system startup\n");
  const ready = run([...FW_RULES, ...FW_ENABLE], fwStart());
  assert.equal(out("sudo ufw status", ready.state), "Status: active\n\nTo                         Action      From\n--                         ------      ----\n22/tcp                     ALLOW       192.168.10.0/24\n80/tcp                     ALLOW       Anywhere\n80/tcp (v6)                ALLOW       Anywhere (v6)\n443/tcp                    ALLOW       Anywhere\n443/tcp (v6)               ALLOW       Anywhere (v6)\n");
  assert.match(out("sudo ufw status numbered", ready.state), /\[ 1\] 22\/tcp +ALLOW IN +192\.168\.10\.0\/24\n\[ 2\] 80\/tcp +ALLOW IN +Anywhere\n/);
  assert.match(out("sudo ufw status verbose", ready.state), /Logging: off\nDefault: deny \(incoming\), allow \(outgoing\), disabled \(routed\)\nNew profiles: skip/);
  assert.equal(out("sudo ufw delete allow 443/tcp", ready.state), "Rule deleted\nRule deleted (v6)\n");
  assert.match(out("sudo ufw delete 2", ready.state), /Proceed with operation \(y\|n\)\? Aborted/);
  assert.match(out("sudo ufw --force delete 2", ready.state), /Rule deleted/);
  assert.equal(out("sudo ufw disable", ready.state), "Firewall stopped and disabled on system startup\n");
});

test("firewall: nc tests show what a machine outside sees, and the loopback skips the rules", () => {
  const ready = run([...FW_RULES, ...FW_ENABLE], fwStart()).state;
  assert.equal(out("ssh laptop nc -zv -w 3 192.168.10.30 80", ready), "Connection to 192.168.10.30 80 port [tcp/http] succeeded!\n");
  assert.equal(out("ssh laptop nc -zv -w 3 192.168.10.30 3306", ready), "nc: connect to 192.168.10.30 port 3306 (tcp) timed out: Operation now in progress\n");
  assert.equal(out("ssh admin-pc nc -zv -w 3 192.168.10.30 22", ready), "Connection to 192.168.10.30 22 port [tcp/ssh] succeeded!\n");
  assert.match(out("ssh laptop nc -zv -w 3 192.168.10.30 22", ready), /timed out/);
  // From the server itself the rules are skipped: a blocked port still answers.
  assert.match(out("nc -zv 192.168.10.30 3306", ready), /succeeded/);
  // Before the firewall, the outside laptop reaches everything that listens; nothing listens on 9999 and 5432 is loopback-only.
  assert.match(out("ssh laptop nc -zv -w 3 192.168.10.30 3306", fwStart()), /succeeded/);
  assert.match(out("ssh laptop nc -zv -w 3 192.168.10.30 5432", fwStart()), /failed: Connection refused/);
  assert.match(out("ssh laptop nc -zv -w 3 192.168.10.30 9999", fwStart()), /Connection refused/);
  // A reject rule answers at once instead of timing out.
  const rejected = run(["sudo ufw default deny incoming", "sudo ufw reject 3306/tcp", "sudo ufw --force enable"], fwStart()).state;
  assert.match(out("ssh laptop nc -zv -w 3 192.168.10.30 3306", rejected), /Connection refused/);
  assert.match(out("ssh laptop ls", ready), /command not found/);
});

test("firewall: a learner completing the project passes every check and it survives a reload", () => {
  const done = run(FW_ALL, fwStart()).state;
  assert.deepEqual(fwStatus(done), [true, true, true, true, true, true, true, true, true, true, true]);
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(fwStatus(restored), [true, true, true, true, true, true, true, true, true, true, true]);
});

test("firewall: the common mistakes do not pass", () => {
  // Enabling before the SSH rule locks the learner out.
  const locked = run([...FW_LOOK, "sudo ufw default deny incoming", ...FW_NET, ...FW_ENABLE], fwStart());
  assert.match(locked.out, /Your SSH session stopped answering/);
  const lockedStatus = fwStatus(locked.state);
  assert.equal(lockedStatus[5], false);
  // Fixing it and enabling again after the rule counts.
  const recovered = run(["sudo ufw disable", ...FW_RULES, ...FW_NET, ...FW_ENABLE], locked.state).state;
  assert.equal(fwStatus(recovered)[5], true);
  assert.equal(fwStatus(recovered)[4], true);
  // A bare 80 opens UDP too, and a world-open SSH rule is not "only the admin network".
  const sloppy = run([...FW_LOOK, "sudo ufw default deny incoming", "sudo ufw default allow outgoing", "sudo ufw allow ssh", "sudo ufw allow 80", "sudo ufw allow 443"], fwStart()).state;
  assert.equal(fwStatus(sloppy)[2], false);
  assert.equal(fwStatus(sloppy)[3], false);
  // A firewall with no rollback job does not complete that step; testing from the server does not prove anything.
  const noNet = run([...FW_LOOK, ...FW_RULES, ...FW_ENABLE, "nc -zv 192.168.10.30 3306", "nc -zv 192.168.10.30 22"], fwStart()).state;
  assert.equal(fwStatus(noNet)[4], false);
  assert.equal(fwStatus(noNet)[6], false);
  // Looking only after changing does not count as reviewing first.
  assert.equal(fwStatus(run(["sudo ufw default deny incoming", ...FW_LOOK], fwStart()).state)[0], false);
  // Leaving the rollback job in the queue, or never rebooting, leaves those steps open.
  const left = run([...FW_LOOK, ...FW_RULES, ...FW_NET, ...FW_ENABLE, ...FW_TEST], fwStart()).state;
  assert.equal(fwStatus(left)[8], false);
  assert.equal(fwStatus(left)[9], false);
  // Rules added but never enabled do not survive a reboot as an active firewall.
  const off = run([...FW_LOOK, ...FW_RULES, "sudo reboot", "sudo ufw status"], fwStart()).state;
  assert.equal(fwStatus(off)[9], false);
  // The notes must name the admin network.
  assert.equal(fwStatus(run(["echo 'opened 22, 80 and 443' > CHG-3030-notes.txt"], fwStart()).state)[10], false);
});

// ---- kernel crash and boot project (INC-3224) -------------------------------------------------------
const kbP = findLinuxProject("linux-administration", "kernel-crash-and-boot-debugging", "capture-evidence-from-a-server-that-will-not-boot-after-patching");
const kbStart = () => startingMachine(kbP);
const kbStatus = (state: MachineState) => kbP!.tasks.map((task) => task.check(state));
const KB_NEW = "6.8.0-49-generic";
const KB_LOOK = ["sudo journalctl -k -b -1", "df -h /boot", "ls -l /boot"];
const KB_ROOM = ["sudo apt autoremove --purge -y"];
const KB_REBUILD = [`sudo update-initramfs -u -k ${KB_NEW}`, `lsinitramfs /boot/initrd.img-${KB_NEW} | grep virtio_blk`];
const KB_SYSCTL = ["echo 'kernel.panic_on_oops = 1' | sudo tee /etc/sysctl.d/90-crash.conf", "echo 'kernel.panic = 30' | sudo tee -a /etc/sysctl.d/90-crash.conf", "sudo sysctl --system"];
const KB_KDUMP = ["sudo apt install -y linux-crashdump"];
const KB_END = ["sudo reboot", "uname -r", "cat /proc/cmdline", "sudo kdump-config show"];
const KB_ALL = [...KB_LOOK, ...KB_ROOM, ...KB_REBUILD, ...KB_SYSCTL, ...KB_KDUMP, ...KB_END];

test("kernel project: app02 starts on the old kernel with a full /boot and a damaged new image", () => {
  assert.ok(kbP);
  assert.deepEqual(kbStatus(kbStart()), [false, false, false, false, false, false, false, false]);
  assert.equal(kbStart().hostname, "app02");
  assert.equal(out("uname -r", kbStart()), "6.8.0-45-generic\n");
  assert.match(out("df -h /boot", kbStart()), /\/dev\/sda3 +\d+M +\d+M +[0-3]\.\dM +100% \/boot/);
  assert.match(out("lsblk", kbStart()), /sda3 .* \/boot/);
  const listing = out("ls -l /boot", kbStart());
  assert.match(listing, / 1100000 .*initrd\.img-6\.8\.0-49-generic\n/);
  assert.match(listing, /initrd\.img-6\.8\.0-45-generic/);
  assert.match(out("cat /proc/cmdline", kbStart()), /^BOOT_IMAGE=\/boot\/vmlinuz-6\.8\.0-45-generic root=UUID=\S+ ro quiet splash\n$/);
  assert.equal(out("cat /proc/sys/kernel/panic_on_oops", kbStart()), "0\n");
  assert.match(out("sudo journalctl -k -b -1", kbStart()), /Initramfs unpacking failed: Decoding failed/);
  assert.match(out("sudo journalctl -k -b -1", kbStart()), /Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block\(0,0\)/);
  assert.match(out("lsinitramfs /boot/initrd.img-6.8.0-49-generic", kbStart()), /^kernel\n/);
  assert.equal(run([`lsinitramfs /boot/initrd.img-${KB_NEW}`], kbStart()).code, 1);
  assert.match(out(`lsinitramfs /boot/initrd.img-6.8.0-45-generic`, kbStart()), /virtio_blk\.ko\.zst/);
});

test("kernel project: a rebuild on a full /boot fails and changes nothing", () => {
  const tried = run([`sudo update-initramfs -u -k ${KB_NEW}`], kbStart());
  assert.equal(tried.code, 1);
  assert.match(tried.out, /No space left on device/);
  assert.match(tried.out, /update-initramfs: failed for \/boot\/initrd\.img-6\.8\.0-49-generic with 1\./);
  assert.equal(kbStatus(tried.state)[3], false);
  assert.equal(out("sudo update-initramfs -u -k 6.8.0-99-generic", kbStart()), "update-initramfs: Unable to find /boot/vmlinuz-6.8.0-99-generic\n");
  assert.equal(out(`update-initramfs -u -k ${KB_NEW}`, kbStart()), "update-initramfs: You need to be root to run this program.\n");
});

test("kernel project: removing old kernels with apt makes room and keeps the two that matter", () => {
  const removed = run(["sudo apt remove -y linux-image-6.8.0-31-generic linux-modules-6.8.0-31-generic"], kbStart());
  assert.equal(removed.code, 0);
  assert.match(removed.out, /Removing linux-image-6\.8\.0-31-generic/);
  assert.equal(removed.state.nodes["/boot/vmlinuz-6.8.0-31-generic"], undefined);
  assert.ok(removed.state.nodes["/boot/vmlinuz-6.8.0-45-generic"]);
  assert.equal(kbStatus(removed.state)[2], true);
  // One kernel frees about 88 MB, enough for the rebuild.
  const rebuilt = run([`sudo update-initramfs -u -k ${KB_NEW}`], removed.state);
  assert.equal(rebuilt.code, 0);
  assert.match(rebuilt.out, /update-initramfs: Generating \/boot\/initrd\.img-6\.8\.0-49-generic/);
  assert.match(out(`ls -l /boot/initrd.img-${KB_NEW}`, rebuilt.state), / 66000000 .*initrd\.img-6\.8\.0-49-generic/);
  const auto = run(["sudo apt autoremove --purge -y"], kbStart());
  assert.deepEqual(installedKernels(auto.state), ["6.8.0-45-generic", "6.8.0-49-generic"]);
  assert.equal(run(["apt autoremove -y"], kbStart()).code, 100);
  // The running kernel cannot be removed.
  const running = run(["sudo apt remove -y linux-image-6.8.0-45-generic"], kbStart());
  assert.equal(running.code, 100);
  assert.ok(running.state.nodes["/boot/vmlinuz-6.8.0-45-generic"]);
});

test("kernel project: a learner who reads the evidence, fixes the image, sets kdump and reboots completes it", () => {
  const done = run(KB_ALL, kbStart());
  assert.deepEqual(kbStatus(done.state), [true, true, true, true, true, true, true, true]);
  assert.equal(out("uname -r", done.state), "6.8.0-49-generic\n");
  assert.match(out("uname -a", done.state), /^Linux app02 6\.8\.0-49-generic #49-Ubuntu /);
  assert.match(out("cat /proc/cmdline", done.state), /vmlinuz-6\.8\.0-49-generic .* crashkernel=2G-4G:320M/);
  assert.match(out("sudo kdump-config show", done.state), /current state: +ready to kdump/);
  assert.equal(out("cat /proc/sys/kernel/panic", done.state), "30\n");
  assert.equal(out("sysctl kernel.panic_on_oops", done.state), "kernel.panic_on_oops = 1\n");
  assert.deepEqual(done.state.kb!.boots.map((b) => `${b.kernel}:${b.ok}`).slice(-1), [`${KB_NEW}:true`]);
  const restored = parseLinux(serializeLinux(done.state));
  assert.ok(restored);
  assert.deepEqual(kbStatus(restored), [true, true, true, true, true, true, true, true]);
});

test("kernel project: the common mistakes do not pass", () => {
  // Rebooting without fixing falls back to the old kernel, and the new one is not proven.
  const unfixed = run(["sudo reboot"], kbStart());
  assert.match(unfixed.out, /Kernel panic - not syncing: VFS: Unable to mount root fs/);
  assert.match(unfixed.out, /app02 is back up on 6\.8\.0-45-generic/);
  assert.equal(out("uname -r", unfixed.state), "6.8.0-45-generic\n");
  assert.equal(kbStatus(unfixed.state)[7], false);
  // Rebuilding the running kernel's image (no -k) leaves the new one broken and overwrites the working one.
  const wrong = run([...KB_LOOK, ...KB_ROOM, "sudo update-initramfs -u"], kbStart()).state;
  assert.equal(kbStatus(wrong)[3], false);
  assert.equal(initrdGood(wrong, KB_NEW), false);
  // Removing the new kernel (instead of fixing it) fails the room check and the reboot.
  const dropped = run([...KB_LOOK, "sudo apt remove -y linux-image-6.8.0-49-generic", "sudo apt autoremove --purge -y"], kbStart()).state;
  assert.equal(kbStatus(dropped)[2], false);
  assert.equal(kbStatus(dropped)[3], false);
  // Removing a different kernel's files by hand with rm also makes room, but the old fallback must stay.
  const stripped = run([...KB_LOOK, "sudo rm /boot/*-6.8.0-45-generic", "sudo rm /boot/*-6.8.0-31-generic"], kbStart()).state;
  assert.equal(kbStatus(stripped)[2], false);
  // A runtime sysctl is not saved: it does not count, and a reboot drops it.
  const runtime = run(["sudo sysctl -w kernel.panic_on_oops=1", "sudo sysctl -w kernel.panic=30"], kbStart()).state;
  assert.equal(kbStatus(runtime)[5], false);
  assert.equal(out("sysctl kernel.panic", runtime), "kernel.panic = 30\n");
  assert.equal(out("sysctl kernel.panic", run(["sudo reboot"], runtime).state), "kernel.panic = 0\n");
  // kdump needs the reboot before it is ready, and every step has to happen after it.
  const early = run([...KB_LOOK, ...KB_ROOM, ...KB_REBUILD, ...KB_SYSCTL, ...KB_KDUMP, "sudo kdump-config show", "cat /proc/cmdline", "uname -r"], kbStart()).state;
  assert.match(out("sudo kdump-config show", early), /Not ready to kdump/);
  assert.equal(kbStatus(early)[7], false);
  // Without linux-crashdump there is no kdump-config.
  assert.equal(run(["sudo kdump-config show"], kbStart()).code, 127);
  // Only root can change kernel settings.
  assert.match(run(["sysctl -w kernel.panic=30"], kbStart()).out, /permission denied/);
  assert.equal(kbStatus(run(["sysctl kernel.panic"], kbStart()).state)[5], false);
  // A failed command does not count as reading the evidence.
  assert.equal(kbStatus(run(["sudo journalctl -k -b -1 --bogus"], kbStart()).state)[0], false);
});


// ---- clock drift project (INC-3031) -------------------------------------------------------------------
const clkP = findLinuxProject("linux-administration", "dhcp-and-time-synchronisation", "fix-clock-drift-across-servers");
const clkStart = () => startingMachine(clkP);
const clkStatus = (state: MachineState) => clkP!.tasks.map((task) => task.check(state));
const CLK_COMPARE = ["date -u +%T", "ssh web01 date -u +%T", "ssh db01 date -u +%T"];
const CLK_LOOK = ["timedatectl", "chronyc tracking", "chronyc sources -v"];
const CLK_CAUSE = ["systemctl status chrony systemd-timesyncd", "sudo ufw status verbose", "getent hosts ntp1.example.com"];
const CLK_ONE = ["sudo systemctl disable --now systemd-timesyncd"];
const CLK_ALLOW = ["sudo ufw allow out to 192.168.10.2 port 123 proto udp"];
const CLK_STEP = ["sudo chronyc makestep"];
const CLK_PROVE = ["chronyc tracking", "timedatectl", "ssh web01 chronyc tracking", "ssh db01 chronyc tracking", "date -u +%T", "ssh web01 date -u +%T", "ssh db01 date -u +%T"];
const CLK_NOTES = ["echo 'web02 was ahead after the snapshot restore: the firewall blocked UDP 123 so chrony never synced; allowed 123 to the time server, then makestep' > INC-3031-notes.txt"];
const CLK_ALL = [...CLK_COMPARE, ...CLK_LOOK, ...CLK_CAUSE, ...CLK_ONE, ...CLK_ALLOW, ...CLK_STEP, ...CLK_PROVE, ...CLK_NOTES];

test("clock drift: web02 starts seven minutes ahead and unsynchronised, and nothing is done", () => {
  assert.ok(clkP);
  assert.deepEqual(clkStatus(clkStart()), [false, false, false, false, false, false, false, false, false]);
  assert.equal(clkStart().hostname, "web02");
  assert.equal(out("date -u +%T", clkStart()), "08:37:45\n");
  assert.equal(out("ssh web01 date -u +%T", clkStart()), "08:30:00\n");
  assert.equal(out("ssh db01 date -u +%T", clkStart()), "08:30:00\n");
  const timedate = out("timedatectl", clkStart());
  assert.match(timedate, /Local time: Wed 2026-12-16 08:37:45 UTC/);
  assert.match(timedate, /System clock synchronized: no\n +NTP service: active/);
  const tracking = out("chronyc tracking", clkStart());
  assert.match(tracking, /Reference ID    : 00000000 \(\)\nStratum         : 0/);
  assert.match(tracking, /Leap status     : Not synchronised/);
  assert.match(out("chronyc sources -v", clkStart()), /\^\? ntp1\.example\.com +0 +10 +0 +- +\+0ns\[ +\+0ns\] \+\/- +0ns/);
  assert.match(out("chronyc sources", clkStart()), /^MS Name\/IP address/);
  assert.equal(out("getent hosts ntp1.example.com", clkStart()), "192.168.10.2    ntp1.example.com\n");
  assert.match(out("systemctl is-active chrony systemd-timesyncd", clkStart()), /active\nactive/);
  assert.match(out("sudo ufw status verbose", clkStart()), /Default: deny \(incoming\), deny \(outgoing\), disabled \(routed\)/);
  assert.match(out("sudo ufw status", clkStart()), /53 +ALLOW OUT +Anywhere +\(out\)/);
  assert.match(out("cat /etc/chrony/chrony.conf", clkStart()), /server ntp1\.example\.com iburst/);
});

test("clock drift: the whole fix completes every task and survives a reload", () => {
  const fixed = run(["sudo ufw allow out to 192.168.10.2 port 123 proto udp", "sudo systemctl disable --now systemd-timesyncd"], clkStart());
  assert.match(fixed.out, /Removed|Created|^$/);
  const done = run(CLK_ALL, clkStart()).state;
  assert.deepEqual(clkStatus(done), [true, true, true, true, true, true, true, true, true]);
  assert.match(out("chronyc tracking", done), /Reference ID    : C0A80A02 \(ntp1\.example\.com\)[\s\S]*Leap status     : Normal/);
  assert.match(out("chronyc sources -v", done), /\^\* ntp1\.example\.com +2 +6 +377/);
  assert.match(out("timedatectl", done), /System clock synchronized: yes/);
  assert.equal(out("date -u +%T", done), "08:30:00\n");
  assert.equal(out("ssh web02 date -u +%T", done), "08:30:00\n");
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(clkStatus(restored), [true, true, true, true, true, true, true, true, true]);
  assert.equal(out("date -u +%T", restored), "08:30:00\n");
});

test("clock drift: ufw handles outgoing rules like the real tool", () => {
  const added = run(CLK_ALLOW, clkStart());
  assert.equal(added.out, "Rule added\n");
  assert.match(out("sudo ufw status", added.state), /192\.168\.10\.2 123\/udp +ALLOW OUT +Anywhere +\(out\)/);
  assert.equal(out("sudo ufw allow out to 192.168.10.2 port 123 proto udp", added.state), "Skipping adding existing rule\n");
  assert.equal(out("sudo ufw allow out 123/udp", clkStart()), "Rule added\nRule added (v6)\n");
  assert.match(out("sudo ufw allow to 192.168.10.2 port 123 proto udp", clkStart()), /Unsupported destination address/);
  assert.equal(out("sudo ufw delete allow out to 192.168.10.2 port 123 proto udp", added.state), "Rule deleted\n");
  assert.equal(out("sudo ufw delete allow out to 192.168.10.2 port 123 proto udp", clkStart()), "Could not delete non-existent rule\n");
});

test("clock drift: the common mistakes do not pass", () => {
  // makestep before the firewall lets NTP out changes nothing.
  const early = run([...CLK_COMPARE, ...CLK_LOOK, ...CLK_CAUSE, "sudo chronyc makestep"], clkStart());
  assert.equal(early.out, "200 OK\n");
  assert.equal(out("date -u +%T", early.state), "08:37:45\n");
  assert.equal(clkStatus(early.state)[5], false);
  // Without sudo, chronyc cannot step the clock.
  assert.equal(run([...CLK_ALLOW, "chronyc makestep"], clkStart()).out, "501 Not authorised\n");
  // Opening everything outgoing, or turning the default to allow, is not the fix the ticket asks for.
  const wide = run([...CLK_COMPARE, ...CLK_LOOK, ...CLK_CAUSE, ...CLK_ONE, "sudo ufw default allow outgoing", ...CLK_STEP], clkStart()).state;
  assert.equal(clkStatus(wide)[4], false);
  assert.equal(clkStatus(wide)[5], true);
  assert.equal(clkStatus(run(["sudo ufw allow out 123/tcp"], clkStart()).state)[4], false);
  assert.equal(clkStatus(run(["sudo ufw allow out 123/udp"], clkStart()).state)[4], false);
  assert.equal(clkStatus(run(["sudo ufw disable"], clkStart()).state)[4], false);
  // Two time services at once never reach "synchronized".
  const both = run([...CLK_ALLOW, ...CLK_STEP], clkStart()).state;
  assert.match(out("timedatectl", both), /System clock synchronized: no/);
  assert.equal(clkStatus(both)[3], false);
  assert.equal(clkStatus(both)[6], false);
  // Stopping chrony as well leaves no time service.
  assert.equal(out("chronyc tracking", run(["sudo systemctl stop chrony"], clkStart()).state), "506 Cannot talk to daemon\n");
  assert.equal(clkStatus(run(["sudo systemctl disable --now chrony systemd-timesyncd"], clkStart()).state)[3], false);
  // Setting the clock by hand is refused, and checking only web02 is not proof for every server.
  assert.notEqual(run(["sudo date -s 08:30:00"], clkStart()).code, 0);
  const web02Only = run([...CLK_COMPARE, ...CLK_LOOK, ...CLK_CAUSE, ...CLK_ONE, ...CLK_ALLOW, ...CLK_STEP, "chronyc tracking", "timedatectl"], clkStart()).state;
  assert.deepEqual(clkStatus(web02Only), [true, true, true, true, true, true, true, false, false]);
  // Proving it before the step does not count, and neither does diagnosing after changing.
  const lateLook = run(["sudo ufw allow out to 192.168.10.2 port 123 proto udp", ...CLK_COMPARE, ...CLK_LOOK], clkStart()).state;
  assert.equal(clkStatus(lateLook)[0], false);
  assert.equal(clkStatus(lateLook)[1], false);
  // Notes that do not name the cause do not count.
  assert.equal(clkStatus(run(["echo 'fixed it' > INC-3031-notes.txt"], clkStart()).state)[8], false);
  // A failed command is not looking at the clock.
  assert.equal(clkStatus(run(["ssh web09 date", "ssh web01 chronyc nonsense"], clkStart()).state)[0], false);
});


console.log(`linux simulator: ${passed} tests passed`);


// ---- full disk project (INC-3025) ---------------------------------------------------------------------
const dkP = findLinuxProject("linux-administration", "storage-monitoring-and-capacity", "find-what-filled-the-disk");
const dkStart = () => startingMachine(dkP);
const dkStatus = (state: MachineState) => dkP!.tasks.map((task) => task.check(state));
const DK_LOOK = ["df -h /", "df -i /"];
const DK_DRILL = ["sudo du -xh --max-depth=1 / | sort -h | tail -4", "sudo du -xh --max-depth=1 /var | sort -h | tail -4", "sudo du -xh --max-depth=1 /var/log | sort -h | tail -3"];
const DK_GAP = ["sudo lsof +L1"];
const DK_LEVEL = ["echo 'log_level = info' | sudo tee /etc/orders/importer.conf"];
const DK_FREE = ["sudo truncate -s 0 /var/log/app/debug.log", "sudo journalctl --vacuum-time=2weeks", "sudo apt clean"];
const DK_RESTART = ["sudo systemctl restart order-importer", "systemctl is-active order-importer"];
const DK_RECORD = ['echo "$(date +%F) $(df --output=used / | tail -1)" | sudo tee -a /var/log/root-usage.log'];
const DK_PROVE = ["df -h /"];
const DK_ALL = [...DK_LOOK, ...DK_DRILL, ...DK_GAP, ...DK_FREE, ...DK_LEVEL, ...DK_RESTART, ...DK_RECORD, ...DK_PROVE];

test("full disk: app03 starts at 100 percent with 6 percent of inodes used, and nothing is done", () => {
  assert.ok(dkP);
  assert.deepEqual(dkStatus(dkStart()), [false, false, false, false, false, false, false, false, false, false]);
  assert.equal(dkStart().hostname, "app03");
  assert.match(out("df -h /", dkStart()), /\/dev\/sda2 +49G +49G +0 +100% \//);
  assert.match(out("df -i /", dkStart()), /\/dev\/sda2 +3276800 +184220 +3092580 +6% \//);
  assert.match(out("df -ih /", dkStart()), /3\.2M +180K +3\.0M +6% \//);
  assert.match(out("df --output=pcent,target /", dkStart()), /Use% Mounted on\n100% \/\n/);
  assert.match(out("cat ticket-note.txt", dkStart()), /app03 is full/);
});

test("full disk: du sees less than df, and lsof +L1 shows the deleted file the importer holds", () => {
  const top = out("sudo du -xh --max-depth=1 / | sort -h | tail -3", dkStart());
  assert.match(top, /3\.1G\t\/usr\n3\dG\t\/var\n3\dG\t\//);
  assert.match(out("sudo du -xh --max-depth=1 /var/log | sort -h | tail -2", dkStart()), /2\dG\t\/var\/log\/app/);
  const held = out("sudo lsof +L1", dkStart());
  assert.match(held, /java +2210 appuser +4w +REG +8,2 +18253611008 +0 +\d+ \/var\/log\/app\/import\.log \(deleted\)/);
  assert.equal(held.trim().split("\n").length, 2);
  // Without root, lsof does not see the importer's files.
  assert.equal(out("lsof +L1", dkStart()), "");
  assert.match(out("sudo find /var -xdev -type f -size +1G", dkStart()), /\/var\/log\/app\/debug\.log/);
  assert.match(out("ps aux | grep importer.jar", dkStart()), /appuser +2210 /);
});

test("full disk: the whole fix completes every task and survives a reload", () => {
  const done = run(DK_ALL, dkStart()).state;
  assert.deepEqual(dkStatus(done), [true, true, true, true, true, true, true, true, true, true]);
  assert.match(out("df -h /", done), /6\.\dG +4\dG +1\d% \//);
  assert.equal(out("sudo lsof +L1", done), "");
  assert.match(out("cat /var/log/root-usage.log", done), /^2026-12-16 \d+\n$/);
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(dkStatus(restored), [true, true, true, true, true, true, true, true, true, true]);
  assert.match(out("df -h /", restored), /1\d% \//);
});

test("full disk: deleting a log the importer holds open frees nothing; letting go does", () => {
  const removed = run(["sudo rm /var/log/app/debug.log", "df -h /"], dkStart());
  assert.match(removed.out, /49G +\d+M? +9\d% \/|49G +49G +\S+ +(99|100)% \//);
  const held = out("sudo lsof +L1", removed.state);
  assert.match(held, /debug\.log \(deleted\)/);
  assert.match(held, /import\.log \(deleted\)/);
  // The importer is restarted: both deleted files are released and the space is back.
  const freed = run(["sudo rm /var/log/app/debug.log", "sudo systemctl restart order-importer", "df -h /"], dkStart());
  assert.match(freed.out, /49G +8\.\dG +41G +1\d% \//);
  assert.equal(dkStatus(freed.state)[6], false);
  // Truncating the live log frees its share at once, but the deleted import.log is still held until the restart.
  const trimmed = run(["sudo truncate -s 0 /var/log/app/debug.log", "df -h /"], dkStart());
  assert.match(trimmed.out, /49G +2\dG +\d+G +[45]\d% \//);
  assert.equal(dkStatus(trimmed.state)[9], false);
  // Stopping the importer lets go of the file too, but it is not running afterwards.
  const stopped = run(["sudo systemctl stop order-importer"], dkStart()).state;
  assert.equal(dkStatus(stopped)[3], false);
  assert.equal(stopped.dk?.released, true);
});

test("full disk: the common mistakes do not pass the checks", () => {
  // A journal vacuum that keeps too much, and a package cache cleaned without root, do not count.
  assert.equal(dkStatus(run(["sudo journalctl --vacuum-time=60d"], dkStart()).state)[4], false);
  assert.equal(dkStatus(run(["sudo journalctl --vacuum-size=200M"], dkStart()).state)[4], true);
  assert.match(run(["apt clean"], dkStart()).out, /Permission denied/);
  assert.equal(dkStatus(run(["apt clean"], dkStart()).state)[5], false);
  // Restarting before the configuration says info leaves the level at debug.
  assert.equal(dkStatus(run([...DK_RESTART, ...DK_LEVEL], dkStart()).state)[7], false);
  assert.equal(dkStatus(run([...DK_LEVEL, ...DK_RESTART], dkStart()).state)[7], true);
  // Clearing /var/lib to make room destroys the database: the final check fails even if / is empty.
  const wiped = run([...DK_ALL.slice(0, -1), "sudo rm -rf /var/lib/orders", "df -h /"], dkStart()).state;
  assert.equal(dkStatus(wiped)[9], false);
  // A df before the last cleanup does not prove the fix.
  const early = run([...DK_LOOK, ...DK_DRILL, ...DK_GAP, "df -h /", ...DK_FREE, ...DK_LEVEL, ...DK_RESTART, ...DK_RECORD], dkStart()).state;
  assert.equal(dkStatus(early)[9], false);
  // A record line that is not date plus a number does not count.
  assert.equal(dkStatus(run(["echo full | sudo tee -a /var/log/root-usage.log"], dkStart()).state)[8], false);
  // The journal and the package cache vacuum words work the way systemd documents them.
  assert.match(out("sudo journalctl --vacuum-time=2weeks", dkStart()), /freed 1\.1G/);
  assert.match(out("sudo journalctl --disk-usage", run(["sudo journalctl --vacuum-time=14d"], dkStart()).state), /take up \d+(\.\d)?M/);
});


// ---- shared folder project (REQ-3033) -----------------------------------------------------------------
const shP = findLinuxProject("linux-administration", "file-sharing-with-nfs-and-samba", "share-a-folder-with-mixed-clients");
const shStart = () => startingMachine(shP);
const shStatus = (state: MachineState) => shP!.tasks.map((task) => task.check(state));
const SH_READ = ["sudo exportfs -v", "cat /etc/exports", "ls -ld /srv/hr", "id alice", "sudo ufw status", "testparm -s"];
const SH_FOLDER = ["sudo groupadd hr", "sudo usermod -aG hr alice", "sudo chgrp hr /srv/hr", "sudo chmod 2770 /srv/hr"];
const SH_EXPORTS = ["echo '/srv/hr 192.168.10.0/24(rw,sync,no_subtree_check)' | sudo tee /etc/exports", "sudo exportfs -ra", "sudo systemctl enable --now nfs-server"];
const SH_SAMBA = ["printf '\\n[hr]\\n   path = /srv/hr\\n   read only = no\\n   valid users = @hr\\n   hosts allow = 192.168.10.0/24\\n' | sudo tee -a /etc/samba/smb.conf", "testparm -s", "printf 'Pw123456\\nPw123456\\n' | sudo smbpasswd -s -a alice", "sudo systemctl enable --now smbd", "sudo systemctl restart smbd"];
const SH_FIREWALL = ["sudo ufw allow from 192.168.10.0/24 to any port 2049 proto tcp", "sudo ufw allow from 192.168.10.0/24 to any port 445 proto tcp"];
const SH_CLIENT = ["ssh reports01 sudo mount -t nfs4 files01:/srv/hr /mnt/hr", "ssh reports01 df -h /mnt/hr", "echo 'files01:/srv/hr /mnt/hr nfs4 rw,_netdev,nofail 0 0' | ssh reports01 sudo tee -a /etc/fstab"];
const SH_PROVE = ["ssh reports01 smbclient //files01/hr -U alice%Pw123456 -c ls", "ssh reports01 smbclient //files01/hr -U bob%Fin2026! -c ls", "ssh reports01 nc -zv files01 445", "ssh reports01 nc -zv files01 2049", "ssh guest-pc nc -zv files01 445", "ssh guest-pc nc -zv files01 2049"];
const SH_ALL = [...SH_READ, ...SH_FOLDER, ...SH_EXPORTS, ...SH_SAMBA, ...SH_FIREWALL, ...SH_CLIENT, ...SH_PROVE];

test("shared folder: files01 starts with the draft export, Samba installed and nothing working", () => {
  assert.ok(shP);
  assert.deepEqual(shStatus(shStart()), [false, false, false, false, false, false, false, false, false, false, false, false, false]);
  assert.equal(shStart().hostname, "files01");
  // The space before the bracket gives the subnet the default (read-only) options and the read-write options to everyone.
  const listing = out("sudo exportfs -v", shStart());
  assert.match(listing, /^\/srv\/hr +\t192\.168\.10\.0\/24\(sync,wdelay,hide,no_subtree_check,sec=sys,ro,secure,root_squash,no_all_squash\)\n/);
  assert.match(listing, /<world>\(sync,wdelay,hide,no_subtree_check,sec=sys,rw,secure,root_squash,no_all_squash\)/);
  assert.match(run(["sudo exportfs -ra"], shStart()).state.share!.applied, /192\.168\.10\.0\/24 \(rw/);
  assert.equal(run(["sudo exportfs -ra"], shStart()).out, "exportfs: No options for /srv/hr 192.168.10.0/24: suggest 192.168.10.0/24(sync) to avoid warning\n");
  assert.match(out("ls -ld /srv/hr", shStart()), /^drwxr-xr-x 2 root +root/);
  assert.equal(out("id alice", shStart()), "uid=1001(alice) gid=1001(alice) groups=1001(alice)\n");
  assert.match(out("sudo ufw status", shStart()), /22\/tcp +ALLOW +192\.168\.10\.0\/24/);
  assert.equal(out("systemctl is-active smbd nfs-server", shStart()), "active\ninactive\n");
  assert.match(out("testparm -s", shStart()), /^Load smb config files from \/etc\/samba\/smb\.conf\nLoaded services file OK\.\n# Global parameters\n\[global\]\n\tworkgroup = WORKGROUP/);
  assert.match(out("testparm", shStart()), /Press enter to see a dump/);
  assert.match(out("cat hana-note.txt", shStart()), /REQ-3033 HR shared folder/);
});

test("shared folder: the whole job completes every task and survives a reload", () => {
  const done = run(SH_ALL, shStart()).state;
  assert.deepEqual(shStatus(done), [true, true, true, true, true, true, true, true, true, true, true, true, true]);
  assert.match(out("sudo exportfs -v", done), /^\/srv\/hr +\t192\.168\.10\.0\/24\(sync,wdelay,hide,no_subtree_check,sec=sys,rw,secure,root_squash,no_all_squash\)\n$/);
  assert.match(out("ls -ld /srv/hr", done), /^drwxrws--- 2 root +hr/);
  assert.equal(out("ssh reports01 ls /mnt/hr", done), "README.txt\nheadcount-2026.csv\n");
  assert.match(out("ssh reports01 df -h /mnt/hr", done), /files01:\/srv\/hr +49G +12G +35G +26% \/mnt\/hr/);
  assert.match(out("ssh reports01 smbclient -L //files01 -U alice%Pw123456", done), /\thr +Disk/);
  assert.match(out("ssh reports01 smbclient //files01/hr -U alice%Pw123456 -c ls", done), /headcount-2026\.csv +N +47/);
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(shStatus(restored), [true, true, true, true, true, true, true, true, true, true, true, true, true]);
  assert.match(out("ssh reports01 findmnt", restored), /\/mnt\/hr +files01:\/srv\/hr +nfs4 +rw,/);
});

test("shared folder: NFS mount failures follow the real cause", () => {
  const mount = "ssh reports01 sudo mount -t nfs4 files01:/srv/hr /mnt/hr";
  // The firewall drops port 2049, so the mount times out.
  assert.equal(run([mount], shStart()).out, "mount.nfs4: Connection timed out\n");
  // Firewall open but the server stopped (as the draft leaves it): connection refused.
  const noServer = run([...SH_FIREWALL, mount], shStart());
  assert.equal(noServer.out, "mount.nfs4: Connection refused\n");
  // With the draft export applied, reports01 matches the subnet entry with default options: a read-only mount, not read-write.
  const draft = run(["sudo systemctl start nfs-server", ...SH_FIREWALL, mount], shStart());
  assert.equal(draft.code, 0);
  assert.match(out("ssh reports01 findmnt", draft.state), /nfs4 +ro,/);
  assert.equal(shStatus(run(["sudo systemctl start nfs-server", ...SH_FIREWALL, mount, "ssh reports01 df -h /mnt/hr"], shStart()).state)[9], false);
  // A client that is not listed is refused by the server; a path that is not exported does not exist.
  const other = run([...SH_EXPORTS, ...SH_FIREWALL, "echo '/srv/hr 10.9.9.0/24(rw,sync,no_subtree_check)' | sudo tee /etc/exports", "sudo exportfs -ra", mount], shStart());
  assert.equal(other.out, "mount.nfs4: access denied by server while mounting files01:/srv/hr\n");
  assert.equal(run(["sudo systemctl start nfs-server", ...SH_FIREWALL, "ssh reports01 sudo mount -t nfs4 files01:/srv/data /mnt/hr"], shStart()).out, "mount.nfs4: mounting files01:/srv/data failed, reason given by server: No such file or directory\n");
  assert.equal(run(["sudo systemctl start nfs-server", ...SH_FIREWALL, "ssh reports01 sudo mount -t nfs4 nfs01:/srv/hr /mnt/hr"], shStart()).out, "mount.nfs4: Failed to resolve server nfs01: Name or service not known\n");
  assert.equal(run(["sudo systemctl start nfs-server", ...SH_FIREWALL, "ssh reports01 mount -t nfs4 files01:/srv/hr /mnt/hr"], shStart()).out, "mount: /mnt/hr: must be superuser to use mount.\n");
  assert.equal(run(["sudo systemctl start nfs-server", ...SH_FIREWALL, mount, mount], shStart()).out, "mount.nfs4: /mnt/hr is busy or already mounted\n");
  // guest-pc has no NFS client.
  assert.match(out("ssh guest-pc sudo mount -t nfs4 files01:/srv/hr /mnt/hr", shStart()), /you might need a \/sbin\/mount\.<type> helper/);
});

test("shared folder: the common mistakes do not pass", () => {
  // Editing /etc/exports without exportfs -ra leaves the old table in force.
  const unapplied = run(["echo '/srv/hr 192.168.10.0/24(rw,sync,no_subtree_check)' | sudo tee /etc/exports"], shStart());
  assert.equal(shStatus(unapplied.state)[3], false);
  assert.match(out("sudo exportfs -v", unapplied.state), /<world>/);
  // The space before the bracket, no_root_squash, a wildcard client and async are all refused by the check.
  for (const line of ["/srv/hr 192.168.10.0/24 (rw,sync,no_subtree_check)", "/srv/hr 192.168.10.0/24(rw,sync,no_root_squash)", "/srv/hr *(rw,sync,no_subtree_check)", "/srv/hr 192.168.10.0/24(rw,async)", "/srv/hr 192.168.10.0/24(ro,sync)", "/srv/hr 192.168.10.0/24(rw,sync,all_squash)"]) {
    const state = run([`echo '${line}' | sudo tee /etc/exports`, "sudo exportfs -ra"], shStart()).state;
    assert.equal(shStatus(state)[3], false, line);
  }
  // exportfs needs root and an existing folder.
  assert.match(run(["exportfs -ra"], shStart()).out, /Permission denied/);
  assert.match(out("sudo exportfs -ra", run(["echo '/srv/nope 192.168.10.0/24(rw)' | sudo tee /etc/exports"], shStart()).state), /Failed to stat \/srv\/nope: No such file or directory/);
  // chmod 777 or leaving the folder with root throws the group restriction away.
  assert.equal(shStatus(run(["sudo groupadd hr", "sudo usermod -aG hr alice", "sudo chgrp hr /srv/hr", "sudo chmod 777 /srv/hr"], shStart()).state)[2], false);
  assert.equal(shStatus(run(["sudo groupadd hr", "sudo usermod -aG hr alice", "sudo chmod 2770 /srv/hr"], shStart()).state)[2], false);
  assert.equal(shStatus(run([...SH_FOLDER, "sudo usermod -aG hr bob"], shStart()).state)[2], false);
  // Opening the ports to everyone, or switching the firewall off, is not what the ticket asks.
  assert.equal(shStatus(run(["sudo ufw allow 445/tcp", "sudo ufw allow 2049/tcp"], shStart()).state)[8], false);
  assert.equal(shStatus(run(["sudo ufw disable"], shStart()).state)[8], false);
  assert.equal(shStatus(run(["sudo ufw allow from 192.168.10.0/24 to any port 445 proto tcp"], shStart()).state)[8], false);
  assert.equal(shStatus(run(SH_FIREWALL, shStart()).state)[8], true);
  // A Samba section that is wide open, or one that was never loaded, does not pass.
  const open = run(["printf '[hr]\\n   path = /srv/hr\\n   read only = no\\n   guest ok = yes\\n' | sudo tee -a /etc/samba/smb.conf", "testparm -s"], shStart()).state;
  assert.equal(shStatus(open)[5], false);
  const noRestart = run([SH_SAMBA[0], SH_SAMBA[1], SH_SAMBA[2]], shStart()).state;
  assert.equal(shStatus(noRestart)[5], true);
  assert.equal(shStatus(noRestart)[7], false);
  const untested = run([SH_SAMBA[0]], shStart()).state;
  assert.equal(shStatus(untested)[5], false);
  // testparm reports a misspelled parameter, and a typo does not count as checked.
  const typo = run(["printf '\\n[hr]\\n   path = /srv/hr\\n   reed only = no\\n' | sudo tee -a /etc/samba/smb.conf"], shStart());
  assert.match(out("testparm -s", typo.state), /Unknown parameter encountered: "reed only"\nIgnoring unknown parameter "reed only"/);
  // smbpasswd needs a Linux account, root, a matching pair of passwords and -s here.
  assert.equal(out("printf 'x\\nx\\n' | sudo smbpasswd -s -a ghost", shStart()), "Failed to add entry for user ghost.\n");
  assert.match(out("printf 'x\\ny\\n' | sudo smbpasswd -s -a alice", shStart()), /Mismatch - password unchanged/);
  assert.match(out("printf 'x\\nx\\n' | smbpasswd -s -a alice", shStart()), /Only root can add or enable users/);
  assert.equal(out("sudo smbpasswd -e alice", shStart()), "Failed to find entry for user alice.\n");
  assert.equal(out("printf 'x\\nx\\n' | sudo smbpasswd -s -a alice", shStart()), "Added user alice.\n");
  assert.equal(out("sudo smbpasswd -e bob", shStart()), "Enabled user bob.\n");
});

test("shared folder: Samba checks the password, the host, the group and the folder", () => {
  const ready = run([...SH_FOLDER, ...SH_EXPORTS, ...SH_SAMBA, ...SH_FIREWALL], shStart()).state;
  const smb = (who: string, line: string, state = ready) => out(`ssh ${who} smbclient //files01/${line}`, state);
  assert.match(smb("reports01", "hr -U alice%Pw123456 -c ls"), /README\.txt/);
  assert.equal(smb("reports01", "hr -U alice%wrong -c ls"), "session setup failed: NT_STATUS_LOGON_FAILURE\n");
  assert.equal(smb("reports01", "hr -U nobody%x -c ls"), "session setup failed: NT_STATUS_LOGON_FAILURE\n");
  assert.equal(smb("reports01", "hr -U bob%Fin2026! -c ls"), "tree connect failed: NT_STATUS_ACCESS_DENIED\n");
  assert.equal(smb("reports01", "payroll -U alice%Pw123456 -c ls"), "tree connect failed: NT_STATUS_BAD_NETWORK_NAME\n");
  assert.match(smb("reports01", "hr -U alice -c ls"), /cannot answer the password prompt/);
  // From another network the firewall drops the connection before Samba is asked.
  assert.equal(smb("guest-pc", "hr -U alice%Pw123456 -c ls"), "do_connect: Connection to files01 failed (Error NT_STATUS_IO_TIMEOUT)\n");
  // With the firewall wide open, hosts allow still turns that network away.
  const wide = run(["sudo ufw allow 445/tcp"], ready).state;
  assert.equal(smb("guest-pc", "hr -U alice%Pw123456 -c ls", wide), "tree connect failed: NT_STATUS_ACCESS_DENIED\n");
  // Samba stopped: connection refused. A configuration smbd has not reloaded is not served.
  assert.equal(smb("reports01", "hr -U alice%Pw123456 -c ls", run(["sudo systemctl stop smbd"], ready).state), "do_connect: Connection to files01 failed (Error NT_STATUS_CONNECTION_REFUSED)\n");
  const late = run([...SH_FOLDER, SH_SAMBA[0], SH_SAMBA[2], ...SH_FIREWALL], shStart()).state;
  assert.equal(smb("reports01", "hr -U alice%Pw123456 -c ls", late), "tree connect failed: NT_STATUS_BAD_NETWORK_NAME\n");
  // The folder's own permissions still apply: mode 700 for root locks alice out of the listing.
  const locked = run(["sudo chmod 700 /srv/hr"], ready).state;
  assert.equal(smb("reports01", "hr -U alice%Pw123456 -c ls", locked), "NT_STATUS_ACCESS_DENIED listing \\*\n");
  // A user who is in hr but not in the Samba database cannot log in until smbpasswd -a.
  const carol = run(["sudo useradd -m carol", "sudo usermod -aG hr carol"], ready).state;
  assert.equal(smb("reports01", "hr -U carol%x -c ls", carol), "session setup failed: NT_STATUS_LOGON_FAILURE\n");
});

test("shared folder: proof needs the right client, the right order and both sides", () => {
  const fixed = run([...SH_FOLDER, ...SH_EXPORTS, ...SH_SAMBA, ...SH_FIREWALL, ...SH_CLIENT], shStart()).state;
  // Testing only alice, or only from the server, is not the proof.
  assert.equal(shStatus(run(["ssh reports01 smbclient //files01/hr -U alice%Pw123456 -c ls"], fixed).state)[11], false);
  assert.equal(shStatus(run(["ssh reports01 smbclient //files01/hr -U bob%Fin2026! -c ls"], fixed).state)[11], false);
  assert.equal(shStatus(run(["ssh reports01 nc -zv files01 445", "ssh reports01 nc -zv files01 2049"], fixed).state)[12], false);
  assert.equal(shStatus(run(SH_PROVE.slice(0, 4), fixed).state)[12], false);
  assert.equal(shStatus(run(SH_PROVE, fixed).state)[12], true);
  // Timeouts seen before the rules existed do not prove the limit.
  const early = run(["ssh guest-pc nc -zv files01 445", "ssh guest-pc nc -zv files01 2049", ...SH_FOLDER, ...SH_EXPORTS, ...SH_SAMBA, ...SH_FIREWALL, "ssh reports01 nc -zv files01 445", "ssh reports01 nc -zv files01 2049"], shStart()).state;
  assert.equal(shStatus(early)[12], false);
  // A read-only fstab line, or one without _netdev and nofail, does not count.
  const bad = (line: string) => shStatus(run([...SH_FOLDER, ...SH_EXPORTS, ...SH_FIREWALL, `echo '${line}' | ssh reports01 sudo tee -a /etc/fstab`], shStart()).state)[10];
  assert.equal(bad("files01:/srv/hr /mnt/hr nfs4 rw 0 0"), false);
  assert.equal(bad("files01:/srv/hr /mnt/hr nfs4 rw,_netdev 0 0"), false);
  assert.equal(bad("files01:/srv/hr /mnt/hr nfs4 ro,_netdev,nofail 0 0"), false);
  assert.equal(bad("files01:/srv/hr /mnt/hr nfs4 rw,_netdev,nofail 0 0"), true);
  assert.match(out("ssh reports01 tee /etc/fstab", shStart()), /only tee -a \/etc\/fstab/);
  assert.match(out("echo x | ssh reports01 tee -a /etc/fstab", shStart()), /Permission denied/);
  // sudo mount -a on reports01 mounts what fstab lists.
  const viaFstab = run([...SH_FOLDER, ...SH_EXPORTS, ...SH_FIREWALL, "echo 'files01:/srv/hr /mnt/hr nfs4 rw,_netdev,nofail 0 0' | ssh reports01 sudo tee -a /etc/fstab", "ssh reports01 sudo mount -a"], shStart()).state;
  assert.match(out("ssh reports01 df -h /mnt/hr", viaFstab), /files01:\/srv\/hr/);
  assert.equal(out("ssh reports01 sudo umount /mnt/hr", viaFstab), "");
  assert.equal(viaFstab.share!.clientMount !== null, true);
});

// ---- name resolution project (INC-3027) ---------------------------------------------------------------
const nrP = findLinuxProject("linux-administration", "name-resolution-and-hostnames", "fix-an-application-that-cannot-resolve-a-name");
const nrStart = () => startingMachine(nrP);
const nrStatus = (state: MachineState) => nrP!.tasks.map((task) => task.check(state));
const NR_LOOK = ["getent hosts db01", "cat /var/log/orders/app.log"];
const NR_DNS = ["dig +short db01.corp.example.com"];
const NR_FILES = ["cat /etc/hosts", "grep ^hosts /etc/nsswitch.conf", "ls -l /etc/resolv.conf", "resolvectl query db01"];
const NR_FIX = ["grep -v db01 /etc/hosts > ~/hosts.new", "sudo cp ~/hosts.new /etc/hosts"];
const NR_FLUSH = ["sudo resolvectl flush-caches"];
const NR_PROVE = ["getent hosts db01", "dig +short db01.corp.example.com", "nc -zv db01 5432"];
const NR_NOTES = ["echo 'db01 was pinned to the old 192.168.10.30 in /etc/hosts, which beats DNS. I removed the stale line.' > ~/INC-3027-notes.txt"];
const NR_ALL = [...NR_LOOK, ...NR_DNS, ...NR_FILES, ...NR_FIX, ...NR_FLUSH, ...NR_PROVE, ...NR_NOTES];

test("name resolution: app01 starts with a stale hosts line beating DNS, and nothing is done", () => {
  assert.ok(nrP);
  assert.deepEqual(nrStatus(nrStart()), [false, false, false, false, false, false, false, false, false]);
  assert.equal(nrStart().hostname, "app01");
  assert.equal(out("getent hosts db01", nrStart()), "192.168.10.30   db01.corp.example.com db01\n");
  assert.equal(out("dig +short db01.corp.example.com", nrStart()), "192.168.10.40\n");
  assert.equal(out("getent hosts nothere", nrStart()), "");
  assert.equal(run(["getent hosts nothere"], nrStart()).code, 2);
  assert.match(out("ls -l /etc/resolv.conf", nrStart()), /\/etc\/resolv\.conf -> \.\.\/run\/systemd\/resolve\/stub-resolv\.conf/);
  assert.match(out("cat /etc/resolv.conf", nrStart()), /nameserver 127\.0\.0\.53\noptions edns0 trust-ad\nsearch corp\.example\.com\n$/);
  assert.match(out("grep ^hosts /etc/nsswitch.conf", nrStart()), /^hosts: +files mdns4_minimal \[NOTFOUND=return\] dns\n$/);
  assert.match(out("resolvectl status", nrStart()), /DNS Servers: 192\.168\.10\.2 192\.168\.10\.3\n +DNS Domain: corp\.example\.com/);
  assert.match(out("cat dana-note.txt", nrStart()), /I do not want anyone changing DNS/);
  assert.match(out("tail -2 /var/log/orders/app.log", nrStart()), /timed out after 30s/);
});

test("name resolution: dig and host go to DNS and ignore /etc/hosts", () => {
  const dig = out("dig db01.corp.example.com", nrStart());
  assert.match(dig, /status: NOERROR/);
  assert.match(dig, /;; ANSWER SECTION:\ndb01\.corp\.example\.com\.\t3600\tIN\tA\t192\.168\.10\.40/);
  assert.match(dig, /;; SERVER: 127\.0\.0\.53#53/);
  assert.match(out("dig @192.168.10.2 db01.corp.example.com", nrStart()), /flags: qr aa rd ra/);
  assert.equal(out("dig @192.168.10.3 db01.corp.example.com +short", nrStart()), "192.168.10.40\n");
  // dig does not use the search list: the short name is NXDOMAIN, while host does use it.
  assert.match(out("dig db01", nrStart()), /status: NXDOMAIN/);
  assert.equal(out("host db01", nrStart()), "db01.corp.example.com has address 192.168.10.40\n");
  assert.equal(out("host nothere", nrStart()), "Host nothere not found: 3(NXDOMAIN)\n");
  // A name with no AAAA record is NOERROR with an empty answer, not a dead server.
  assert.match(out("dig db01.corp.example.com AAAA", nrStart()), /status: NOERROR, id: \d+\n;; flags: qr rd ra; QUERY: 1, ANSWER: 0, AUTHORITY: 1/);
  assert.equal(out("dig db01.corp.example.com AAAA +short", nrStart()), "");
  assert.equal(out("dig -x 192.168.10.40 +short", nrStart()), "db01.corp.example.com.\n");
  assert.equal(out("dig corp.example.com MX +short", nrStart()), "10 mail01.corp.example.com.\n");
  assert.match(out("dig @192.168.10.9 db01.corp.example.com", nrStart()), /communications error to 192\.168\.10\.9#53: timed out[\s\S]*no servers could be reached/);
  assert.match(out("dig +trace example.com", nrStart()), /does not have/);
  assert.equal(out("resolvectl query db01", run(NR_FIX, nrStart()).state).split("\n")[0], "db01: 192.168.10.40           -- link: ens33");
  assert.match(out("resolvectl query db01", nrStart()), /db01: 192\.168\.10\.30/);
  assert.match(out("nc -zv nothere 5432", nrStart()), /getaddrinfo for host "nothere" port 5432: Name or service not known/);
});

test("name resolution: the whole fix completes every task and survives a reload", () => {
  const done = run(NR_ALL, nrStart()).state;
  assert.deepEqual(nrStatus(done), [true, true, true, true, true, true, true, true, true]);
  assert.equal(out("getent hosts db01", done), "192.168.10.40   db01.corp.example.com\n");
  assert.equal(out("nc -zv db01 5432", done), "Connection to db01 (192.168.10.40) 5432 port [tcp/postgresql] succeeded!\n");
  assert.match(out("cat /etc/hosts", done), /^127\.0\.0\.1 localhost\n192\.168\.10\.20 +app01\.corp\.example\.com app01\n/);
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(nrStatus(restored), [true, true, true, true, true, true, true, true, true]);
  assert.equal(out("getent hosts db01", restored), "192.168.10.40   db01.corp.example.com\n");
});

test("name resolution: the common mistakes do not pass the checks", () => {
  // Pinning the new address in /etc/hosts works but is the wrong layer: it will go stale again.
  const pinned = run(["printf '127.0.0.1 localhost\\n192.168.10.20 app01.corp.example.com app01\\n192.168.10.40 db01.corp.example.com db01\\n' | sudo tee /etc/hosts"], nrStart()).state;
  assert.equal(out("getent hosts db01", pinned), "192.168.10.40   db01.corp.example.com db01\n");
  assert.equal(nrStatus(pinned)[4], false);
  // Adding a second line leaves the stale one first.
  const second = run(["echo '192.168.10.40 db01' | sudo tee -a /etc/hosts"], nrStart()).state;
  assert.match(out("getent hosts db01", second), /^192\.168\.10\.30 /);
  assert.equal(nrStatus(second)[4], false);
  // Replacing the managed resolv.conf link with a file, or reordering nsswitch, is not the fix and fails the check.
  const hand = run([...NR_FIX, "sudo rm /etc/resolv.conf", "printf 'nameserver 192.168.10.2\\nsearch corp.example.com\\n' | sudo tee /etc/resolv.conf"], nrStart()).state;
  assert.equal(out("getent hosts db01", hand), "192.168.10.40   db01.corp.example.com\n");
  assert.equal(nrStatus(hand)[4], false);
  const swapped = run([...NR_FIX, "printf 'hosts: dns files\\n' | sudo tee /etc/nsswitch.conf"], nrStart()).state;
  assert.equal(nrStatus(swapped)[4], false);
  // A dead nameserver in a hand-written resolv.conf breaks every DNS lookup; the stub link is what keeps it working.
  const dead = run(["sudo rm /etc/resolv.conf", "printf 'nameserver 192.168.10.9\\n' | sudo tee /etc/resolv.conf"], nrStart()).state;
  assert.equal(out("getent hosts db01", dead), "192.168.10.30   db01.corp.example.com db01\n");
  assert.equal(run([...NR_FIX, "getent hosts db01"], dead).code, 2);
  // Proof run before the fix does not count, and neither does a connection test before the fix.
  const early = run([...NR_LOOK, ...NR_DNS, ...NR_FILES, ...NR_PROVE, ...NR_FIX, ...NR_FLUSH, ...NR_NOTES], nrStart()).state;
  assert.equal(nrStatus(early)[6], false);
  assert.equal(nrStatus(early)[7], false);
  assert.match(out("nc -zv db01 5432", nrStart()), /connect to db01 \(192\.168\.10\.30\) port 5432 \(tcp\) timed out/);
  assert.equal(run(["nc -zv db01 5432"], nrStart()).code, 1);
  // Fixing first and reading afterwards leaves the diagnosis tasks open.
  const blind = run([...NR_FIX, ...NR_LOOK, ...NR_DNS, ...NR_FILES], nrStart()).state;
  assert.deepEqual(nrStatus(blind).slice(0, 4), [false, false, false, false]);
  // Flushing needs root and has to come after the fix.
  assert.match(out("resolvectl flush-caches", nrStart()), /Interactive authentication required/);
  assert.equal(nrStatus(run([...NR_FLUSH, ...NR_FIX], nrStart()).state)[5], false);
  // The notes have to say what was wrong.
  assert.equal(nrStatus(run(["echo done > ~/INC-3027-notes.txt"], nrStart()).state)[8], false);
  // Wrong port still fails even with the right name.
  assert.equal(run([...NR_FIX, "nc -zv db01 5433"], nrStart()).code, 1);
});

// ---- harden a fresh server (REQ-3035) -----------------------------------------------------------------
const hdP = findLinuxProject("linux-administration", "linux-security-fundamentals", "harden-a-fresh-server-to-a-baseline");
const hdStart = () => startingMachine(hdP);
const hdStatus = (state: MachineState) => hdP!.tasks.map((task) => task.check(state));
const HD_TASKS = hdP ? hdP.tasks.length : 0;
const HD_SURVEY = ["sudo ss -tulpn", "awk -F: '$3 == 0 {print $1}' /etc/passwd", "sudo grep -rE -v '^\\s*(#|$)' /etc/sudoers.d/", "getent group sudo", "sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication|allowgroups'"];
const HD_UPDATE = ["sudo apt update", "sudo apt upgrade -y"];
const HD_ACCOUNTS = ["sudo userdel backup2", "echo 'deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart nginx' | sudo tee /etc/sudoers.d/90-deploy"];
const HD_SSH = ["sudo mv /etc/ssh/sshd_config.d/99-hardening.conf /etc/ssh/sshd_config.d/10-hardening.conf", "sudo sshd -t && sudo systemctl reload ssh"];
const HD_SERVICES = ["sudo systemctl disable --now inetutils-inetd smbd avahi-daemon.service avahi-daemon.socket cups.service cups.socket"];
const HD_FIREWALL = ["sudo ufw allow OpenSSH", "sudo ufw allow 80/tcp", "sudo ufw allow 443/tcp", "sudo ufw --force enable"];
const HD_VERIFY = ["sudo sshd -T", "sudo ss -tulpn", "sudo ufw status verbose"];
const HD_CHECKLIST = ["printf '[PASS] No direct root login over SSH (sshd -T)\\n[PASS] Only ports 22, 80 and 443 listening (ss -tulpn)\\n[PASS] ufw is on with SSH, 80 and 443 allowed\\n[PASS] Only root has UID 0, deploy sudo narrowed\\n[FAIL] Automatic security updates not enabled -> ticket\\n' > ~/baseline-checklist.txt"];
const HD_ALL = [...HD_SURVEY, ...HD_UPDATE, ...HD_ACCOUNTS, ...HD_SSH, ...HD_SERVICES, ...HD_FIREWALL, ...HD_VERIFY, ...HD_CHECKLIST];
const hdDone = () => run(HD_ALL, hdStart()).state;
const hdFlags = (lines: string[]) => hdStatus(run(lines, hdStart()).state);
const HD_ID = hdP ? Object.fromEntries(hdP.tasks.map((t, i) => [t.id, i])) : {};

test("hardening: web02 starts with the weaknesses from the ticket and nothing done", () => {
  assert.ok(hdP);
  assert.equal(HD_TASKS, 11);
  assert.deepEqual(hdStatus(hdStart()), new Array(HD_TASKS).fill(false));
  assert.equal(hdStart().hostname, "web02");
  const ports = out("sudo ss -tulpn", hdStart());
  for (const text of [":23 ", ":445 ", ":5353 ", "127.0.0.1:631", "127.0.0.1:5432", ":443 "]) assert.ok(ports.includes(text), text);
  assert.equal(out("awk -F: '$3 == 0 {print $1}' /etc/passwd", hdStart()), "root\nbackup2\n");
  assert.equal(out("sudo grep -rE -v '^\\s*(#|$)' /etc/sudoers.d/", hdStart()), "/etc/sudoers.d/90-deploy:deploy ALL=(ALL) NOPASSWD: ALL\n");
  assert.equal(out("getent group sudo", hdStart()), "sudo:x:27:student,ravi,dana\n");
  // The cloud-init drop-in is read first and wins: sshd -T still allows passwords.
  assert.equal(out("sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication|allowgroups'", hdStart()), "allowgroups sshusers\npasswordauthentication yes\npermitrootlogin no\n");
  assert.equal(out("sudo ufw status", hdStart()), "Status: inactive\n");
  assert.match(out("cat rosa-note.txt", hdStart()), /REQ-3035 web02 baseline/);
});

test("hardening: the whole job completes every task and survives a reload", () => {
  const done = hdDone();
  assert.deepEqual(hdStatus(done), new Array(HD_TASKS).fill(true));
  const ports = out("sudo ss -tulpn", done);
  for (const text of [":23 ", ":445 ", ":5353 ", ":631 "]) assert.ok(!ports.includes(text), text);
  assert.ok(ports.includes("127.0.0.1:5432") && ports.includes("0.0.0.0:443") && ports.includes("0.0.0.0:22"));
  assert.match(out("sudo sshd -T", done), /\npasswordauthentication no\n/);
  assert.equal(out("awk -F: '$3 == 0 {print $1}' /etc/passwd", done), "root\n");
  assert.match(out("sudo ufw status verbose", done), /Status: active\n/);
  assert.match(out("systemctl is-enabled cups.service", done), /disabled/);
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(hdStatus(restored), new Array(HD_TASKS).fill(true));
  assert.equal(out("sudo ss -tulpn", restored).includes(":445 "), false);
});

test("hardening: sshd -t and -T follow OpenSSH (root only, first value wins, syntax errors stop a reload)", () => {
  assert.equal(out("sshd -T", hdStart()), "sshd: no hostkeys available -- exiting.\n");
  assert.equal(run(["sshd -T"], hdStart()).code, 1);
  assert.equal(run(["sudo sshd -t"], hdStart()).code, 0);
  assert.equal(out("sudo sshd -t", hdStart()), "");
  // A bad keyword in a drop-in fails the test with the file and line, exit 255, and the reload keeps the old settings.
  const typo = run(["echo 'PermitRoot no' | sudo tee /etc/ssh/sshd_config.d/10-typo.conf"], hdStart()).state;
  const failed = run(["sudo sshd -t"], typo);
  assert.equal(failed.code, 255);
  assert.match(failed.out, /\/etc\/ssh\/sshd_config\.d\/10-typo\.conf line 1: Bad configuration option: PermitRoot\n\/etc\/ssh\/sshd_config\.d\/10-typo\.conf: terminating, 1 bad configuration options\n/);
  assert.equal(run(["sudo sshd -T"], typo).code, 255);
  const fixedFiles = run([...HD_SSH.slice(0, 1), "echo 'PermitRoot no' | sudo tee /etc/ssh/sshd_config.d/10-typo.conf", "sudo systemctl reload ssh"], hdStart()).state;
  assert.equal(hdStatus(fixedFiles)[HD_ID["ssh-reload"]], false);
  // Bad values are named too.
  assert.match(out("sudo sshd -t", run(["echo 'PasswordAuthentication maybe' | sudo tee /etc/ssh/sshd_config.d/10-x.conf"], hdStart()).state), /Bad yes\/no argument: maybe/);
  assert.match(out("sudo sshd -t", run(["echo 'PermitRootLogin sometimes' | sudo tee /etc/ssh/sshd_config.d/10-x.conf"], hdStart()).state), /Bad PermitRootLogin argument: sometimes/);
  // Settings only in the main file's default list: the default permitrootlogin prints without-password.
  assert.match(out("sudo sshd -T", run(["sudo rm /etc/ssh/sshd_config.d/99-hardening.conf"], hdStart()).state), /\npermitrootlogin without-password\n/);
  assert.equal(out("sudo sshd", hdStart()).startsWith("usage: sshd"), true);
});

test("hardening: the common mistakes do not pass", () => {
  const id = HD_ID;
  // Reading is not fixing, and the survey needs the real commands.
  assert.equal(hdStatus(run(HD_SURVEY, hdStart()).state)[id["survey-ports"]], true);
  assert.equal(hdStatus(run(HD_SURVEY, hdStart()).state)[id["uid0"]], false);
  // The drop-in still loses: editing 99 does not help while 50-cloud-init is read first.
  assert.equal(hdFlags(["echo 'PasswordAuthentication no' | sudo tee -a /etc/ssh/sshd_config.d/99-hardening.conf"])[id["ssh-settings"]], false);
  // The right files but no reload: sshd is still running the old settings.
  const noReload = run([HD_SSH[0], "sudo sshd -t"], hdStart()).state;
  assert.equal(hdStatus(noReload)[id["ssh-settings"]], true);
  assert.equal(hdStatus(noReload)[id["ssh-reload"]], false);
  // Root login back on, or the wrong group, fails the baseline.
  assert.equal(hdFlags([HD_SSH[0], "echo 'PermitRootLogin yes' | sudo tee /etc/ssh/sshd_config.d/05-root.conf"])[id["ssh-settings"]], false);
  assert.equal(hdFlags([HD_SSH[0], "echo 'AllowGroups sudo' | sudo tee /etc/ssh/sshd_config.d/05-group.conf"])[id["ssh-settings"]], false);
  // Locking the second root account is not enough; it still has UID 0.
  assert.equal(hdFlags(["sudo passwd -l backup2"])[id["uid0"]], false);
  // A blanket rule in any form is still blanket, and breaking sudoers syntax does not pass.
  assert.equal(hdFlags(["echo 'deploy ALL=(ALL) ALL' | sudo tee /etc/sudoers.d/90-deploy"])[id["sudo"]], false);
  assert.equal(hdFlags(["echo 'deploy ALL=(ALL' | sudo tee /etc/sudoers.d/90-deploy"])[id["sudo"]], false);
  assert.equal(hdFlags(["sudo rm /etc/sudoers.d/90-deploy"])[id["sudo"]], true);
  assert.equal(hdFlags(["sudo gpasswd -d ravi sudo", "sudo rm /etc/sudoers.d/90-deploy"])[id["sudo"]], false);
  // Stopping without disabling, or forgetting a socket, leaves the services able to come back.
  assert.equal(hdFlags(["sudo systemctl stop inetutils-inetd smbd avahi-daemon.service avahi-daemon.socket cups.service cups.socket"])[id["services"]], false);
  assert.equal(hdFlags(["sudo systemctl disable --now inetutils-inetd smbd avahi-daemon.service cups.service"])[id["services"]], false);
  // Stopping the cups service alone leaves its socket listening for the next print job (systemd owns the port).
  assert.match(out("sudo ss -tulpn", run(["sudo systemctl disable --now cups.service"], hdStart()).state), /127\.0\.0\.1:631 +0\.0\.0\.0:\* +users:\(\("systemd",pid=1/);
  // Taking down the web server or the database closes ports but breaks the site.
  assert.equal(hdFlags([...HD_SERVICES, "sudo systemctl disable --now nginx"])[id["services"]], false);
  assert.equal(hdFlags([...HD_SERVICES, "sudo systemctl stop postgresql"])[id["services"]], false);
  // Masking is a stronger way to stop the units and passes.
  assert.equal(hdFlags(["sudo systemctl mask --now inetutils-inetd smbd avahi-daemon.service avahi-daemon.socket cups.service cups.socket"])[id["services"]], true);
  // A firewall without the SSH rule cuts the session off; an open database port or a disabled firewall fails too.
  const cutOff = run(["sudo ufw allow 80/tcp", "sudo ufw allow 443/tcp", "sudo ufw --force enable"], hdStart());
  assert.match(cutOff.out, /Your SSH session stopped answering/);
  assert.equal(hdStatus(cutOff.state)[id["firewall"]], false);
  assert.equal(hdFlags([...HD_FIREWALL, "sudo ufw allow 5432/tcp"])[id["firewall"]], false);
  assert.equal(hdFlags([...HD_FIREWALL, "sudo ufw disable"])[id["firewall"]], false);
  assert.equal(hdFlags(["sudo ufw allow OpenSSH", "sudo ufw allow 80/tcp", "sudo ufw --force enable"])[id["firewall"]], false);
  assert.equal(hdFlags(HD_FIREWALL)[id["firewall"]], true);
  // Verification run before the fixes does not count, and neither does a run that shows a failing baseline.
  const early = run([...HD_VERIFY, ...HD_UPDATE, ...HD_ACCOUNTS, ...HD_SSH, ...HD_SERVICES, ...HD_FIREWALL, ...HD_CHECKLIST], hdStart()).state;
  assert.equal(hdStatus(early)[id["verify"]], false);
  assert.equal(hdStatus(run([...HD_ALL.filter((l) => !HD_VERIFY.includes(l))], hdStart()).state)[id["verify"]], false);
  assert.equal(hdStatus(run([...HD_ALL, ...[]], hdStart()).state)[id["verify"]], true);
  // Updates need apt update then upgrade.
  assert.equal(hdFlags(["sudo apt update"])[id["update"]], false);
  assert.equal(hdFlags(["sudo apt upgrade -y"])[id["update"]], false);
  // The checklist has to be honest: no PASS for what is not done, and automatic updates are a FAIL.
  const lines = (text: string) => `printf '${text}' > ~/baseline-checklist.txt`;
  const base = "[PASS] No direct root login over SSH\\n[PASS] Only ports 22, 80 and 443 listening\\n[PASS] ufw on\\n[PASS] uid 0\\n";
  assert.equal(hdFlags([lines(`${base}[FAIL] Automatic security updates not enabled\\n`)])[id["checklist"]], false, "SSH and ports are not fixed yet");
  assert.equal(hdStatus(run([...HD_ALL.slice(0, -1), lines(`${base}[PASS] Automatic updates (unattended-upgrades)\\n`)], hdStart()).state)[id["checklist"]], false);
  assert.equal(hdStatus(run([...HD_ALL.slice(0, -1), lines(`${base}[N/A] Automatic updates\\n`)], hdStart()).state)[id["checklist"]], false);
  assert.equal(hdStatus(run([...HD_ALL.slice(0, -1), lines("[PASS] ssh\\n[PASS] ports\\n[FAIL] automatic updates\\n")], hdStart()).state)[id["checklist"]], false, "five lines are needed");
  assert.equal(hdStatus(run([...HD_ALL.slice(0, -1), lines(`${base}[FAIL] Automatic security updates not enabled\\n`)], hdStart()).state)[id["checklist"]], true);
});

test("hardening: awk reads files with -F and conditions, and grep -r walks a folder", () => {
  assert.equal(out("awk -F: '$3 == 0 {print $1}' /etc/passwd", hdStart()), "root\nbackup2\n");
  assert.equal(out("awk -F: '$3 >= 1001 {print $1, $3}' /etc/passwd", hdStart()), "ravi 1001\ndana 1002\ndeploy 1003\n");
  assert.equal(out("awk -F: '$1 ~ /^dep/ {print $6}' /etc/passwd", hdStart()), "/home/deploy\n");
  assert.equal(out("awk -F: '{print $1}' /nope", hdStart()), "awk: fatal: cannot open file `/nope' for reading: No such file or directory\n");
  assert.equal(out("echo 'a b c' | awk '{print $2}'"), "b\n");
  assert.equal(out("sudo grep -r NOPASSWD /etc/sudoers.d", hdStart()), "/etc/sudoers.d/90-deploy:deploy ALL=(ALL) NOPASSWD: ALL\n");
  assert.equal(out("sudo grep -rl NOPASSWD /etc/sudoers.d/", hdStart()), "/etc/sudoers.d/90-deploy\n");
});

// ---- SSH key-only project (CHG-3029) ------------------------------------------------------------------
const sshP = findLinuxProject("linux-administration", "ssh-keys-and-hardening", "move-ssh-to-key-only-access");
const sshStart = () => startingMachine(sshP);
const sshStatus = (state: MachineState) => sshP!.tasks.map((task) => task.check(state));
const SSH_LOOK = ["sudo grep Failed /var/log/auth.log", "sudo sshd -T | grep -Ei 'passwordauth|permitroot|kbdinteractive'", "ls /etc/ssh/sshd_config.d", "cat /etc/ssh/sshd_config.d/50-cloud-init.conf"];
const SSH_REPRO = ["ssh -v -o PreferredAuthentications=publickey sam@web01"];
const SSH_WHY = ["ls -ld /home/sam /home/sam/.ssh /home/sam/.ssh/authorized_keys", "sudo grep refused /var/log/auth.log"];
const SSH_PERMS = ["sudo chmod go-w /home/sam", "sudo chmod 700 /home/sam/.ssh", "sudo chmod 600 /home/sam/.ssh/authorized_keys"];
const SSH_KEYS = ["ssh -o PreferredAuthentications=publickey priya@web01", "ssh -o PreferredAuthentications=publickey sam@web01"];
const SSH_HARDEN = ["printf 'PasswordAuthentication no\\nKbdInteractiveAuthentication no\\nPermitRootLogin no\\n' | sudo tee /etc/ssh/sshd_config.d/10-hardening.conf"];
const SSH_APPLY = ["sudo sshd -t", "sudo systemctl reload ssh", "sudo sshd -T | grep -Ei 'passwordauth|permitroot|kbdinteractive'"];
const SSH_PROVE = [...SSH_KEYS, "ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no priya@web01", "ssh root@web01"];
const SSH_NOTES = ["echo 'The 50-cloud-init.conf drop-in kept passwords on. Sam key refused: /home/sam and authorized_keys permissions broke StrictModes, fixed them. Added 10-hardening.conf, ran sshd -t and reload ssh.' > ~/CHG-3029-notes.txt"];
const SSH_ALL = [...SSH_LOOK, ...SSH_REPRO, ...SSH_WHY, ...SSH_PERMS, ...SSH_KEYS, ...SSH_HARDEN, ...SSH_APPLY, ...SSH_PROVE, ...SSH_NOTES];
const SSH_OK = (n: number) => Array(n).fill(true);

test("ssh project: web01 starts weak, with Sam's key refused, and nothing is done", () => {
  assert.ok(sshP);
  assert.deepEqual(sshStatus(sshStart()), SSH_OK(14).map(() => false));
  assert.equal(sshStart().hostname, "web01");
  assert.match(out("sudo sshd -T | grep -Ei 'passwordauth|permitroot|kbdinteractive'", sshStart()), /kbdinteractiveauthentication no\npasswordauthentication yes\npermitrootlogin without-password\n/);
  assert.equal(out("sudo sshd -t", sshStart()), "");
  assert.match(out("sshd -T", sshStart()), /no hostkeys available/);
  assert.match(out("cat /etc/ssh/sshd_config.d/50-cloud-init.conf", sshStart()), /PasswordAuthentication yes/);
  assert.match(out("cat rosa-note.txt", sshStart()), /do not want to find out at 2 a\.m\./);
  assert.match(out("ls -ld /home/sam /home/sam/.ssh /home/sam/.ssh/authorized_keys", sshStart()), /drwxrwxrwx[\s\S]*drwxr-xr-x[\s\S]*-rw-rw-rw-/);
  assert.match(out("grep -c 'Failed password' /var/log/auth.log", sshStart()), /^6\n$/);
  // Priya's key works and Sam's is ignored.
  assert.match(out("ssh -o PreferredAuthentications=publickey priya@web01", sshStart()), /Connected to web01 as priya with a key/);
  const sam = run(SSH_REPRO, sshStart());
  assert.equal(sam.code, 255);
  assert.match(sam.out, /Offering public key: \/home\/sam\/\.ssh\/id_ed25519 ED25519 SHA256:/);
  assert.match(sam.out, /sam@web01: Permission denied \(publickey,password\)\./);
  // Without the key-only option the server falls back to asking for a password.
  assert.match(out("ssh sam@web01", sshStart()), /sam@web01's password: /);
  assert.match(out("sudo grep refused /var/log/auth.log", sam.state), /Authentication refused: bad ownership or modes for directory \/home\/sam/);
  assert.match(out("sudo journalctl -u ssh", sam.state), /bad ownership or modes for directory \/home\/sam/);
  assert.match(out("ssh priya@nowhere", sshStart()), /Could not resolve hostname nowhere/);
});

test("ssh project: the whole safe change completes every task and survives a reload", () => {
  const done = run(SSH_ALL, sshStart()).state;
  assert.deepEqual(sshStatus(done), SSH_OK(14));
  assert.equal(out("sudo sshd -T | grep -Ei 'passwordauth|permitroot|kbdinteractive'", done), "kbdinteractiveauthentication no\npasswordauthentication no\npermitrootlogin no\n");
  assert.match(out("ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no priya@web01", done), /priya@web01: Permission denied \(publickey\)\./);
  assert.match(out("ssh root@web01", done), /root@web01: Permission denied \(publickey\)\./);
  assert.match(out("ssh sam@web01", done), /Connected to web01 as sam with a key/);
  assert.match(out("sudo grep sshd /var/log/auth.log", done), /Accepted publickey for sam[\s\S]*Connection closed by authenticating user/);
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(sshStatus(restored), SSH_OK(14));
  assert.match(out("ssh sam@web01", restored), /Connected to web01 as sam/);
});

test("ssh project: the common mistakes do not pass", () => {
  // Editing only the main file does not work: the drop-in is read first, so sshd -T still says yes.
  const mainOnly = run(["sudo sed -i 's/^#PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config", "sudo sshd -t", "sudo systemctl reload ssh"], sshStart()).state;
  assert.match(out("sudo sshd -T | grep passwordauth", mainOnly), /passwordauthentication yes/);
  assert.equal(sshStatus(mainOnly)[7], false);
  // Hardening before Sam's key is fixed locks Sam out: his key is refused and there is no password fallback.
  const locked = run([...SSH_HARDEN, ...SSH_APPLY], sshStart()).state;
  assert.match(out("ssh -o PreferredAuthentications=publickey sam@web01", locked), /sam@web01: Permission denied \(publickey\)\./);
  assert.match(out("ssh -o PreferredAuthentications=publickey priya@web01", locked), /Connected to web01 as priya/);
  const lockedAll = run([...SSH_LOOK, ...SSH_REPRO, ...SSH_WHY, ...SSH_KEYS, ...SSH_HARDEN, ...SSH_APPLY, ...SSH_PROVE, ...SSH_NOTES], sshStart()).state;
  assert.equal(sshStatus(lockedAll)[11], false);
  assert.equal(sshStatus(lockedAll)[5], false);
  // Turning StrictModes off lets Sam in but is not the fix.
  const strict = run(["printf 'StrictModes no\\n' | sudo tee /etc/ssh/sshd_config.d/05-strict.conf", "sudo systemctl reload ssh", "ssh -o PreferredAuthentications=publickey sam@web01"], sshStart());
  assert.match(strict.out, /Connected to web01 as sam/);
  assert.equal(sshStatus(strict.state)[5], false);
  // A drop-in with a typo is caught by sshd -t, and a reload of a broken file keeps the old settings.
  const typo = run(["printf 'PasswordAuthentcation no\\n' | sudo tee /etc/ssh/sshd_config.d/10-hardening.conf"], sshStart());
  assert.match(out("sudo sshd -t", typo.state), /Bad configuration option: PasswordAuthentcation/);
  assert.equal(run(["sudo sshd -t"], typo.state).code, 255);
  // Without the reload the running server still allows passwords.
  const noReload = run([...SSH_PERMS, ...SSH_HARDEN], sshStart()).state;
  assert.match(out("ssh -o PreferredAuthentications=password -o PubkeyAuthentication=no priya@web01", noReload), /password: /);
  assert.equal(sshStatus(noReload)[9], false);
  // A key-only proof taken before the change, or before the reload, does not count.
  const early = run([...SSH_LOOK, ...SSH_REPRO, ...SSH_WHY, ...SSH_PERMS, ...SSH_KEYS, ...SSH_PROVE, ...SSH_HARDEN, ...SSH_APPLY.slice(0, 2), ...SSH_NOTES], sshStart()).state;
  assert.equal(sshStatus(early)[10], false);
  assert.equal(sshStatus(early)[11], false);
  assert.equal(sshStatus(early)[12], false);
  // Fixing before reading leaves the diagnosis open.
  const blind = run([...SSH_PERMS, ...SSH_LOOK, ...SSH_REPRO, ...SSH_WHY], sshStart()).state;
  assert.deepEqual(sshStatus(blind).slice(0, 5), [false, false, false, false, false].map(() => false));
  // sshd needs root, and wrong notes do not count.
  assert.equal(run(["echo done > ~/CHG-3029-notes.txt"], sshStart()).state && sshStatus(run(["echo done > ~/CHG-3029-notes.txt"], sshStart()).state)[13], false);
});

// ---- REQ-3028: enable secure remote access to app01 ----------------------------------------------------------

const remoteP = findLinuxProject("linux-administration", "remote-administration-with-ssh", "enable-secure-remote-access");
const remoteStart = () => startingMachine(remoteP);
const remoteStatus = (state: MachineState) => remoteP!.tasks.map((t) => t.check(state));
const REMOTE_OK = (n: number) => Array.from({ length: n }, () => true);
const R_TRY = ["ssh priya@192.168.10.20"];
const R_INSTALL = ["sudo apt update", "sudo apt install -y openssh-server"];
const R_PORT = ["sudo sshd -T | grep -i port", "sudo rm /etc/ssh/sshd_config.d/10-template.conf", "sudo sshd -t"];
const R_START = ["sudo systemctl enable --now ssh"];
const R_FW = ["sudo ufw allow ssh", "sudo ss -tlnp"];
const R_STALE = ["ssh priya@192.168.10.20", "ssh-keygen -R 192.168.10.20"];
const R_TRUST = ["ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub", "echo yes | ssh priya@192.168.10.20"];
const R_COPY = ["scp -r priya@192.168.10.20:/var/log/app ~/app-logs", "scp notes.txt priya@192.168.10.20:/tmp/", "rsync -avzn release/ priya@192.168.10.20:/srv/app/", "rsync -avz release/ priya@192.168.10.20:/srv/app/"];
const R_TUNNEL = ["ssh -N -L 8080:10.0.1.20:3000 priya@192.168.10.20", "curl http://localhost:8080"];
const R_ALL = [...R_TRY, ...R_INSTALL, ...R_PORT, ...R_START, ...R_FW, ...R_STALE, ...R_TRUST, ...R_COPY, ...R_TUNNEL];

test("remote project: app01 starts with no SSH server, a closed firewall and a stale known_hosts entry", () => {
  assert.ok(remoteP);
  const s = remoteStart();
  assert.equal(prompt(s), "student@app01:~$");
  assert.match(out("systemctl status ssh", s), /could not be found|inactive/);
  assert.equal(out("sudo ufw status", s), "Status: active\n");
  assert.equal(out("sudo ss -tlnp", s).trimEnd().split("\n").length, 1, "only the header: nothing listens on TCP yet");
  assert.equal(out("sudo sshd -T", s), "sudo: sshd: command not found\n");
  assert.match(out("cat sam-note.txt", s), /REQ-3028/);
  assert.match(out("cat ~/.ssh/known_hosts", s), /192\.168\.10\.20 ssh-ed25519/);
  assert.deepEqual(remoteStatus(s), REMOTE_OK(14).map(() => false));
  assert.match(out("ssh priya@192.168.10.20", s), /Connection timed out/);
});

test("remote project: refused and timed out come from different causes", () => {
  const installedOnly = run([...R_INSTALL, ...R_PORT, ...R_START], remoteStart()).state;
  // sshd runs, but the firewall drops the packets: a timeout, not a refusal.
  assert.match(out("ssh priya@192.168.10.20", installedOnly), /port 22: Connection timed out/);
  // The firewall opened, but nothing listens on 22 because sshd still uses the template's port.
  const wrongPort = run([...R_INSTALL, "sudo systemctl enable --now ssh", "sudo ufw allow ssh"], remoteStart()).state;
  assert.match(out("sudo ss -tlnp", wrongPort), /0\.0\.0\.0:2222/);
  assert.match(out("ssh priya@192.168.10.20", wrongPort), /port 22: Connection refused/);
  assert.match(out("sudo sshd -T | grep -i port", wrongPort), /^port 2222\n$/);
  // Opening 2222 reaches sshd, but that is not the standard port the ticket asks for.
  const open2222 = run([...R_INSTALL, "sudo systemctl enable --now ssh", "sudo ufw allow 2222/tcp", "sudo ufw allow ssh"], remoteStart()).state;
  assert.match(out("ssh -p 2222 priya@192.168.10.20", open2222), /authenticity of host|Host key verification failed/);
  assert.equal(remoteStatus(open2222)[2], false);
  // The journal records the failed and accepted connections.
  const done = run(R_ALL, remoteStart()).state;
  assert.match(out("sudo journalctl -u ssh", done), /Accepted publickey for priya from 192\.168\.10\.55/);
});

test("remote project: the right order completes every task and survives a reload", () => {
  const done = run(R_ALL, remoteStart()).state;
  assert.deepEqual(remoteStatus(done), REMOTE_OK(14));
  assert.match(out("ssh priya@192.168.10.20", done), /Connected to app01 as priya with a key/);
  assert.equal(out("ssh priya@192.168.10.20 hostname", done), "app01\n");
  assert.match(out("ssh student@192.168.10.20", done), /student@192\.168\.10\.20: Permission denied \(publickey,password\)\./);
  assert.equal(out("sudo cat /srv/app/config.local", done), "DB_HOST=10.0.1.5\nDB_USER=orders\n");
  assert.equal(out("cat /srv/app/index.html", done), "<html><body><h1>Orders portal 4.8.2</h1></body></html>\n");
  assert.equal(run(["ls -l /srv/app/app.js"], done).out.split(" ")[2], "priya");
  assert.match(out("cat ~/.ssh/known_hosts", done), /^192\.168\.10\.31 [\s\S]*192\.168\.10\.40 [\s\S]*192\.168\.10\.20 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIN4tR8v/);
  assert.match(out("ls ~/.ssh", done), /known_hosts\.old/);
  assert.match(out("ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub", done), /^256 SHA256:\S{43} root@app01 \(ED25519\)\n$/);
  const restored = parseLinux(serializeLinux(done));
  assert.ok(restored);
  assert.deepEqual(remoteStatus(restored), REMOTE_OK(14));
  assert.match(out("curl http://localhost:8080", restored), /Monitoring dashboard/);
  assert.match(out("ssh priya@192.168.10.20", restored), /Connected to app01/);
});

test("remote project: host keys are checked the way OpenSSH checks them", () => {
  const up = run([...R_INSTALL, ...R_PORT, ...R_START, ...R_FW], remoteStart()).state;
  // The stale entry stops the connection with the warning and the line number.
  const changed = run(["ssh priya@192.168.10.20"], up);
  assert.equal(changed.code, 255);
  assert.match(changed.out, /WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!/);
  assert.match(changed.out, /Offending ED25519 key in \/home\/student\/\.ssh\/known_hosts:2/);
  assert.match(changed.out, /Host key verification failed\./);
  // After removing the stale line the first connection asks, shows the fingerprint, and cannot be answered silently.
  const fresh = run(["ssh-keygen -R 192.168.10.20", "ssh priya@192.168.10.20"], up);
  assert.equal(fresh.code, 255);
  assert.match(fresh.out, /The authenticity of host '192\.168\.10\.20 \(192\.168\.10\.20\)' can't be established\./);
  const fp = /ED25519 key fingerprint is (SHA256:\S{43})\./.exec(fresh.out)?.[1];
  assert.ok(fp);
  assert.equal(out("ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub", up).split(" ")[1], fp);
  // A wrong answer is refused; the fingerprint itself is accepted.
  assert.match(out("echo maybe | ssh priya@192.168.10.20", fresh.state), /Please type 'yes', 'no' or the fingerprint/);
  assert.match(out("echo SHA256:nope | ssh priya@192.168.10.20", fresh.state), /Host key verification failed/);
  const typed = run([`echo ${fp} | ssh priya@192.168.10.20`], fresh.state);
  assert.equal(typed.code, 0);
  assert.match(typed.out, /Permanently added '192\.168\.10\.20' \(ED25519\) to the list of known hosts\./);
  assert.match(typed.out, /Connected to app01 as priya/);
  assert.match(out("ssh -R", up), /usage: ssh|unknown option/);
  assert.match(out("ssh-keygen -R 192.168.10.99", up), /not found in/);
  assert.match(out("ssh priya@nowhere", up), /Could not resolve hostname nowhere/);
});

test("remote project: the common mistakes do not pass", () => {
  const base = [...R_TRY, ...R_INSTALL, ...R_PORT, ...R_START, ...R_FW, ...R_STALE];
  // Turning host checking off, instead of verifying, is not accepted even though it connects.
  const strictOff = run([...base, "ssh -o StrictHostKeyChecking=no priya@192.168.10.20", ...R_COPY, ...R_TUNNEL], remoteStart()).state;
  assert.equal(remoteStatus(strictOff)[7], false);
  assert.equal(remoteStatus(strictOff)[8], true);
  // Typing yes without looking at the fingerprint first does not pass.
  const blindYes = run([...base, "echo yes | ssh priya@192.168.10.20"], remoteStart()).state;
  assert.equal(remoteStatus(blindYes)[7], false);
  // Deleting all of known_hosts throws away the other servers' entries.
  const wipe = run([...R_TRY, ...R_INSTALL, ...R_PORT, ...R_START, ...R_FW, "ssh priya@192.168.10.20", "rm ~/.ssh/known_hosts", ...R_TRUST], remoteStart()).state;
  assert.equal(remoteStatus(wipe)[6], false);
  // Disabling the firewall reaches the server but leaves it open to everything.
  const fwOff = run([...R_INSTALL, ...R_PORT, ...R_START, "sudo ufw disable"], remoteStart()).state;
  assert.equal(remoteStatus(fwOff)[4], false);
  assert.match(out("ssh priya@192.168.10.20", fwOff), /authenticity|CHANGED/);
  // Opening every port, or the wrong one, does not pass.
  const wide = run(["sudo ufw allow 22/tcp", "sudo ufw allow 80/tcp"], remoteStart()).state;
  assert.equal(remoteStatus(wide)[4], false);
  assert.equal(remoteStatus(run(["sudo ufw allow 2222/tcp"], remoteStart()).state)[4], false);
  // Changing the port setting without restarting leaves sshd on 2222.
  const noRestart = run([...R_INSTALL, "sudo systemctl enable --now ssh", "sudo rm /etc/ssh/sshd_config.d/10-template.conf", "sudo sshd -t", "sudo ufw allow ssh"], remoteStart()).state;
  assert.equal(remoteStatus(noRestart)[3], false);
  assert.match(out("ssh priya@192.168.10.20", noRestart), /Connection refused/);
  assert.deepEqual(remoteStatus(run([...R_INSTALL, ...R_PORT], remoteStart()).state).slice(2, 4), [true, false]);
  // scp without the colon makes a local file named after the destination, and copies nothing to app01.
  const noColon = run([...base, ...R_TRUST, "scp notes.txt priya@192.168.10.20"], remoteStart()).state;
  assert.match(out("ls", noColon), /priya@192\.168\.10\.20/);
  assert.equal(noColon.nodes["/tmp/notes.txt"], undefined);
  assert.equal(remoteStatus(noColon)[10], false);
  // rsync --delete removes what was already on the server, so the push is not accepted.
  const del = run([...base, ...R_TRUST, "rsync -avzn --delete release/ priya@192.168.10.20:/srv/app/"], remoteStart());
  assert.match(del.out, /deleting config\.local/);
  assert.match(del.out, /\(DRY RUN\)/);
  assert.ok(del.state.nodes["/srv/app/config.local"]);
  const realDelete = run([...base, ...R_TRUST, "rsync -avz --delete release/ priya@192.168.10.20:/srv/app/"], remoteStart());
  assert.equal(realDelete.state.nodes["/srv/app/config.local"], undefined);
  assert.equal(remoteStatus(realDelete.state)[12], false);
  // The push without a preview first is not accepted, and a preview alone changes nothing.
  const noPreview = run([...base, ...R_TRUST, "rsync -avz release/ priya@192.168.10.20:/srv/app/"], remoteStart()).state;
  assert.equal(remoteStatus(noPreview)[11], false);
  const previewOnly = run([...base, ...R_TRUST, "rsync -avzn release/ priya@192.168.10.20:/srv/app/"], remoteStart()).state;
  assert.equal(remoteStatus(previewOnly)[11], true);
  assert.equal(remoteStatus(previewOnly)[12], false);
  assert.equal(previewOnly.nodes["/srv/app/app.js"], undefined);
  // Without -r, scp refuses a directory; without the folder's trailing slash rsync nests it.
  assert.match(out("scp priya@192.168.10.20:/var/log/app ~/x", run([...base, ...R_TRUST], remoteStart()).state), /not a regular file/);
  const nested = run([...base, ...R_TRUST, "rsync -avz release priya@192.168.10.20:/srv/app/"], remoteStart()).state;
  assert.ok(nested.nodes["/srv/app/release/app.js"]);
  assert.equal(remoteStatus(nested)[12], false);
});

test("remote project: tunnels forward the way the lessons teach", () => {
  const up = run([...R_TRY, ...R_INSTALL, ...R_PORT, ...R_START, ...R_FW, ...R_STALE, ...R_TRUST], remoteStart()).state;
  // Without a tunnel the dashboard is out of reach, and curl says why.
  assert.match(out("curl http://localhost:8080", up), /Failed to connect to localhost port 8080/);
  assert.match(out("curl http://10.0.1.20:3000", up), /\(28\)/);
  // The two sides swapped are rejected by ssh itself.
  const swapped = run(["ssh -N -L 10.0.1.20:3000:8080 priya@192.168.10.20"], up);
  assert.equal(swapped.code, 255);
  assert.match(swapped.out, /Bad local forwarding specification '10\.0\.1\.20:3000:8080'/);
  // A forward to the wrong port connects, but the dashboard is not there.
  const wrong = run(["ssh -N -L 8080:10.0.1.20:8080 priya@192.168.10.20", "curl http://localhost:8080"], up);
  assert.match(wrong.out, /Connection reset by peer/);
  assert.equal(remoteStatus(wrong.state)[13], false);
  // A forward bound to every address is reachable by others, so it does not pass.
  const open = run(["ssh -N -L 0.0.0.0:8080:10.0.1.20:3000 priya@192.168.10.20", "curl http://localhost:8080"], up);
  assert.match(open.out, /Monitoring dashboard/);
  assert.equal(remoteStatus(open.state)[13], false);
  // The right forward, bound to the laptop only.
  const good = run(R_TUNNEL, up);
  assert.match(good.out, /Monitoring dashboard/);
  assert.equal(remoteStatus(good.state)[13], true);
  // The tunnel needs a working connection: an unknown user cannot set one up.
  assert.match(out("ssh -N -L 8080:10.0.1.20:3000 student@192.168.10.20", up), /Permission denied/);
  assert.match(run(["ssh -N -L 8080:10.0.1.20:3000 student@192.168.10.20", "curl http://localhost:8080"], up).out, /Couldn't connect to server/);
});
