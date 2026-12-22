import assert from "node:assert/strict";
import { distroProject as project } from "./distro-project";
import { createLab, openPage, parseLab, runOn, saveDoc, serializeLab } from "./lab";
import type { LabState, VmId } from "./lab";
import { findDesktopProject } from "./index";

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

function play(steps: [VmId, string][], start: LabState = createLab()) {
  let lab = start;
  let last = { output: "", code: 0 };
  for (const [vm, line] of steps) {
    const result = runOn(lab, vm, line);
    lab = result.lab;
    last = { output: result.output, code: result.code };
  }
  return { lab, ...last };
}

const status = (lab: LabState) => project.tasks.map((task) => task.check(lab));
const notes = (lab: LabState) => project.tasks.map((task) => task.note?.(lab) ?? null);
const RECOMMENDATION = "Ubuntu Server LTS: Debian family, apt, free support until April 2029.\nFedora Server: Red Hat family, dnf, only about 13 months of support.\nRocky Linux: Red Hat family, dnf, supported until May 2032.\nI recommend Rocky Linux 9: free, supported until 2032, and its package manager is dnf.\n";
const DO: [VmId, string][] = [
  ["ubuntu", "uname -r"],
  ["ubuntu", "systemd-detect-virt"],
  ["ubuntu", "cat /etc/os-release"],
  ["rocky", "cat /etc/os-release"],
  ["ubuntu", "sudo apt update"],
  ["ubuntu", "sudo apt install -y apache2"],
  ["rocky", "sudo dnf install -y httpd"],
];

function finish(lab: LabState, text = RECOMMENDATION) {
  let next = lab;
  for (const page of ["ubuntu", "rocky", "fedora"]) next = openPage(next, page);
  return saveDoc(next, "recommendation.txt", text);
}

test("desktop project is found and starts with nothing done", () => {
  assert.equal(findDesktopProject("linux-administration", project.module, project.slug), project);
  assert.deepEqual(status(createLab()), [false, false, false, false, false, false]);
});

test("the two machines are different distributions", () => {
  const lab = createLab();
  assert.match(runOn(lab, "ubuntu", "cat /etc/os-release").output, /ID=ubuntu\nID_LIKE=debian/);
  assert.match(runOn(lab, "rocky", "cat /etc/os-release").output, /ID="rocky"\nID_LIKE="rhel centos fedora"/);
  assert.match(runOn(lab, "rocky", "grep SUPPORT_END /etc/os-release").output, /2032-05-31/);
  assert.equal(runOn(lab, "ubuntu", "uname -r").output, "6.8.0-45-generic\n");
  assert.equal(runOn(lab, "rocky", "uname -r").output, "5.14.0-503.14.1.el9_5.x86_64\n");
  assert.match(runOn(lab, "rocky", "hostnamectl").output, /Operating System: Rocky Linux 9\.5/);
  assert.equal(runOn(lab, "rocky", "systemd-detect-virt").output, "kvm\n");
});

test("each family has its own package tools", () => {
  const lab = createLab();
  const noApt = runOn(lab, "rocky", "apt install httpd");
  assert.equal(noApt.output, "apt: command not found\n");
  assert.equal(noApt.code, 127);
  assert.equal(runOn(lab, "rocky", "dpkg -l").code, 127);
  assert.equal(runOn(lab, "ubuntu", "dnf install httpd").output, "dnf: command not found\n");
  assert.equal(runOn(lab, "ubuntu", "rpm -q httpd").code, 127);
  assert.equal(runOn(lab, "ubuntu", "dpkg -l apache2").code, 1);
  assert.equal(runOn(lab, "rocky", "rpm -q httpd").output, "package httpd is not installed\n");
  assert.equal(runOn(lab, "rocky", "dnf install httpd").code, 1);
  assert.match(runOn(lab, "rocky", "dnf install httpd").output, /superuser privileges/);
  assert.match(runOn(lab, "rocky", "sudo dnf install -y apache2").output, /No match for argument: apache2/);
  assert.equal(runOn(lab, "rocky", "sudo dnf install -y apache2").code, 1);
  assert.equal(runOn(lab, "ubuntu", "sudo apt install -y apache2").output, "E: Unable to locate package apache2\n");
});

test("installing the web server changes each machine", () => {
  const { lab, output } = play([["rocky", "sudo dnf install -y httpd"]]);
  assert.match(output, /Installed:\n  httpd-2\.4\.62-4\.el9\.x86_64/);
  assert.match(output, /Complete!\n$/);
  assert.match(runOn(lab, "rocky", "rpm -q httpd").output, /^httpd-2\.4\.62-4\.el9\.x86_64\n$/);
  assert.match(runOn(lab, "rocky", "ls /etc/httpd/conf").output, /httpd\.conf/);
  assert.match(runOn(lab, "rocky", "sudo dnf install -y httpd").output, /already installed/);
  const ubuntu = play([["ubuntu", "sudo apt update"], ["ubuntu", "sudo apt install -y apache2"]]);
  assert.equal(runOn(ubuntu.lab, "ubuntu", "dpkg -l apache2").code, 0);
  assert.match(runOn(ubuntu.lab, "ubuntu", "ls /etc/apache2").output, /apache2\.conf/);
  // The machines do not share state.
  assert.equal(runOn(lab, "ubuntu", "ls /etc/apache2").code, 2);
});

test("a learner who does the work completes every task", () => {
  const done = finish(play(DO).lab);
  assert.deepEqual(status(done), [true, true, true, true, true, true]);
  assert.deepEqual(notes(done), [null, null, null, null, null, null]);
  const reloaded = parseLab(serializeLab(done))!;
  assert.deepEqual(status(reloaded), [true, true, true, true, true, true]);
  assert.match(runOn(reloaded, "rocky", "rpm -q httpd").output, /^httpd-/);
  const report = project.report(done);
  assert.match(report, /sudo dnf install -y httpd/);
  assert.match(report, /ubuntu-lab web server \(apache2\): not installed -> installed with apt/);
  assert.match(report, /I recommend Rocky Linux 9/);
  const html = project.reportHtml(done);
  assert.match(html, /<table>/);
  assert.match(html, /sudo dnf install -y httpd/);
  assert.match(html, /Installed with apt/);
  assert.doesNotMatch(project.reportHtml(createLab()), /Installed with/);
});

test("each task needs its own work", () => {
  const lab = play(DO).lab;
  assert.deepEqual(status(lab), [true, true, true, true, false, false]);
  // Reading os-release on only one machine is not enough.
  assert.equal(status(play([["ubuntu", "cat /etc/os-release"]]).lab)[1], false);
  // A failed command does not count as looking.
  assert.equal(status(play([["ubuntu", "uname -r"], ["ubuntu", "systemd-detect-virt --bogus"]]).lab)[0], false);
  // Only one of the three vendor pages is not enough.
  assert.equal(status(openPage(createLab(), "ubuntu"))[4], false);
  assert.equal(status(openPage(openPage(openPage(createLab(), "ubuntu"), "rocky"), "fedora"))[4], true);
  // A recommendation typed without doing the work leaves the machines untouched.
  assert.deepEqual(status(finish(createLab())), [false, false, false, false, true, true]);
});

test("the mistakes the lessons warn about get a note and do not pass", () => {
  // Debian tools on Red Hat and the reverse.
  const wrongTool = play([["rocky", "sudo apt install -y httpd"], ["ubuntu", "sudo dnf install -y httpd"]]).lab;
  assert.deepEqual(status(wrongTool).slice(2, 4), [false, false]);
  assert.match(notes(wrongTool)[3]!, /no apt: its package manager is dnf/);
  assert.match(notes(wrongTool)[2]!, /Red Hat family/);
  // Package names are not the same across families.
  const wrongName = play([["ubuntu", "sudo apt update"], ["ubuntu", "sudo apt install -y httpd"], ["rocky", "sudo dnf install -y apache2"]]).lab;
  assert.match(notes(wrongName)[2]!, /Ubuntu the package is called apache2/);
  assert.match(notes(wrongName)[3]!, /package is called httpd/);
  assert.equal(status(wrongName)[2], false);
  // Forgetting sudo, and forgetting apt update.
  const noRoot = play([["ubuntu", "apt install apache2"], ["rocky", "dnf install httpd"]]).lab;
  assert.match(notes(noRoot)[2]!, /needs root/);
  assert.match(notes(noRoot)[3]!, /needs root/);
  const noUpdate = play([["ubuntu", "sudo apt install -y apache2"]]).lab;
  assert.match(notes(noUpdate)[2]!, /apt update/);
  // Recommending the wrong release.
  const ubuntu = finish(play(DO).lab, "I recommend Ubuntu Server LTS with apt, supported until 2029.\nRocky Linux: dnf, 2032");
  assert.equal(status(ubuntu)[5], false);
  assert.match(notes(ubuntu)[5]!, /April 2029, short of five years/);
  const fedora = finish(play(DO).lab, "I recommend Fedora Server.\nRocky Linux: dnf, 2032");
  assert.equal(status(fedora)[5], false);
  assert.match(notes(fedora)[5]!, /interim release/);
  // A recommendation that skips the package manager or the date.
  assert.equal(status(finish(play(DO).lab, "I recommend Rocky Linux, 2032"))[5], false);
  assert.equal(status(finish(play(DO).lab, "I recommend Rocky Linux, dnf"))[5], false);
});

test("lab state survives a reload and rejects damaged saves", () => {
  const lab = play(DO).lab;
  const again = parseLab(serializeLab(lab))!;
  assert.deepEqual(again, lab);
  assert.equal(parseLab(null), null);
  assert.equal(parseLab("{"), null);
  assert.equal(parseLab('{"version":0}'), null);
});

console.log(`desktop lab: ${passed} tests passed`);
