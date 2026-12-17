import assert from "node:assert/strict";
import { createMachine, prompt, runCommand } from "./engine";
import { parseLinux, serializeLinux } from "./persistence";
import { findLinuxProject, linuxProjects } from "./projects";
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
  assert.equal(linuxProjects.length, 2);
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
  assert.equal(out('find /etc -name "sshd_config"'), "/etc/ssh/sshd_config\n");
  assert.equal(out("find /etc -iname SSHD_CONFIG"), "/etc/ssh/sshd_config\n");
  assert.equal(out('find /var -type d -name "www"'), "/var/www\n");
  assert.equal(out("find /var /srv -type d -name html"), "/var/www/html\n");
  assert.equal(out('find /etc/ssh -name "*.conf"'), "");
  assert.equal(out('find /etc/apache2 -name "*.conf" -type f'), "/etc/apache2/apache2.conf\n/etc/apache2/sites-available/000-default.conf\n");
  assert.equal(out("find /etc -maxdepth 1 -type d"), "/etc\n/etc/apache2\n/etc/ssh\n");
  assert.equal(out("find /etc -size +1M"), "");
  assert.equal(out("find . -maxdepth 1 -name .profile"), "./.profile\n");
  assert.equal(out("find /nope"), "find: ‘/nope’: No such file or directory\n");
  assert.equal(out("find /etc -frob"), "find: unknown predicate `-frob'\n");
  assert.equal(out("find /etc -name"), "find: missing argument to `-name'\n");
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
  assert.equal(out("ls /usr/bin | head -n 2"), "awk\nbash\n");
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

console.log(`linux simulator: ${passed} tests passed`);
