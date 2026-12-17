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
  assert.equal(linuxProjects.length, 1);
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

console.log(`linux simulator: ${passed} tests passed`);
