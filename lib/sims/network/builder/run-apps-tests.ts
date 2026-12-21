import assert from "node:assert/strict";
import { createBuilder, parseBuilder, runCommand, serializeBuilder } from "./engine";
import { findBuilderProject } from "./projects";
import { diagnoseAWebsiteThatWillNotLoad as project } from "./projects/diagnose-a-website-that-will-not-load";
import type { BuilderState } from "./types";

function test(name: string, body: () => void) {
  try {
    body();
  } catch (error) {
    console.error(`FAIL apps project: ${name}`);
    throw error;
  }
}

const fresh = () => createBuilder(project.slug, project.devices, project.cables);
const done = (state: BuilderState) => project.tasks.filter((task) => task.check(state)).map((task) => task.id);
const cli = (state: BuilderState, id: string, lines: string[]) => {
  let current = state;
  let out = "";
  for (const line of lines) {
    const result = runCommand(current, id, line);
    current = result.state;
    out = result.output;
  }
  return { state: current, out };
};

const diagnose = (state: BuilderState) =>
  cli(cli(cli(state, "kiosk", ["curl -v https://portal.corp.example"]).state, "pc", ["Test-NetConnection portal.corp.example -Port 443"]).state, "pc", ["echo | openssl s_client -connect portal.corp.example:443 -servername portal.corp.example"]).state;
const fixChain = (state: BuilderState) => cli(state, "portal", ['certutil -addstore CA "C:\\Certs\\Corp-Issuing-CA-1.cer"', "iisreset"]).state;
const verify = (state: BuilderState) => cli(state, "kiosk", ["curl -I https://portal.corp.example"]).state;
const fixMail = (state: BuilderState) => cli(cli(cli(state, "mail", ["sc start msexchangefrontendtransport"]).state, "pc", ["Test-NetConnection mail.corp.example -Port 587"]).state, "pc", ["Test-NetConnection mail.corp.example -Port 993"]).state;
const fixRemote = (state: BuilderState) =>
  cli(cli(cli(state, "portal", ["sc stop tlntsvr", "sc config tlntsvr start= disabled", "sc start sshd"]).state, "pc", ["Test-NetConnection portal.corp.example -Port 22"]).state, "pc", ["Test-NetConnection portal.corp.example -Port 23"]).state;

test("registered, lessons 1 to 5, unique ids, nothing done at the start", () => {
  assert.equal(findBuilderProject("network-engineering", "application-protocols", "diagnose-a-website-that-will-not-load"), project);
  for (const task of project.tasks) assert.ok(task.lesson >= 1 && task.lesson <= 5, task.id);
  assert.equal(new Set(project.tasks.map((task) => task.id)).size, project.tasks.length);
  assert.deepEqual(done(fresh()), []);
});

test("the symptoms match the ticket: ping works, TCP 443 connects, curl fails on the certificate", () => {
  const state = fresh();
  assert.match(cli(state, "kiosk", ["ping 10.20.0.30"]).out, /Received = 4/);
  assert.match(cli(state, "pc", ["Test-NetConnection portal.corp.example -Port 443"]).out, /TcpTestSucceeded : True/);
  const curl = cli(state, "kiosk", ["curl -v https://portal.corp.example"]);
  assert.match(curl.out, /unknown CA \(560\)/);
  assert.match(curl.out, /curl: \(60\) SSL certificate problem: unable to get local issuer certificate/);
  const ssl = cli(state, "pc", ["openssl s_client -connect portal.corp.example:443 -servername portal.corp.example"]).out;
  assert.match(ssl, /verify error:num=20/);
  assert.doesNotMatch(ssl, / 1 s:CN/);
  assert.match(cli(state, "hamid", ["curl -I https://portal.corp.example"]).out, /HTTP\/2 200/);
});

test("a learner completing the project", () => {
  let state = diagnose(fresh());
  assert.deepEqual(done(state), ["reproduce", "narrow", "inspect"]);
  state = fixChain(state);
  assert.deepEqual(done(state), ["reproduce", "narrow", "inspect", "fix"]);
  state = verify(state);
  assert.deepEqual(done(state), ["reproduce", "narrow", "inspect", "fix", "verify"]);
  assert.match(cli(state, "pc", ["openssl s_client -connect portal.corp.example:443"]).out, /Verify return code: 0 \(ok\)/);
  state = fixMail(state);
  assert.deepEqual(done(state), ["reproduce", "narrow", "inspect", "fix", "verify", "mail"]);
  state = fixRemote(state);
  assert.deepEqual(done(state), project.tasks.map((task) => task.id));
});

test("the mistakes the lessons warn about do not pass", () => {
  // Installing the certificate without restarting the web server: the old chain is still served.
  let state = cli(diagnose(fresh()), "portal", ['certutil -addstore CA C:\\Certs\\Corp-Issuing-CA-1.cer']).state;
  assert.ok(!done(state).includes("fix"));
  assert.match(cli(state, "kiosk", ["curl https://portal.corp.example"]).out, /curl: \(60\)/);
  state = cli(state, "portal", ["iisreset"]).state;
  assert.ok(done(state).includes("fix"));
  // Restarting without the intermediate fixes nothing.
  const restartOnly = cli(diagnose(fresh()), "portal", ["iisreset"]).state;
  assert.ok(!done(restartOnly).includes("fix"));
  // Skipping verification with -k loads the page but is not a fix and is not a verified 200.
  const insecure = cli(diagnose(fresh()), "kiosk", ["curl -k -I https://portal.corp.example"]);
  assert.match(insecure.out, /HTTP\/2 200/);
  assert.ok(!done(insecure.state).includes("verify"));
  // A wrong file name does not install anything.
  assert.match(cli(fresh(), "portal", ["certutil -addstore CA C:\\Certs\\other.cer"]).out, /FAILED/);
  // Stopping Telnet without disabling it, or without testing the ports, is not enough.
  const stopped = cli(fresh(), "portal", ["sc stop tlntsvr", "sc start sshd"]).state;
  assert.ok(!done(stopped).includes("remote"));
  const noSsh = cli(cli(fresh(), "portal", ["sc stop tlntsvr", "sc config tlntsvr start= disabled"]).state, "pc", ["Test-NetConnection portal.corp.example -Port 23"]).state;
  assert.ok(!done(noSsh).includes("remote"));
  // Testing 993 alone, or starting the wrong mail service, does not restore submission.
  const wrong = cli(fresh(), "mail", ["sc start msexchangeimap4"]).state;
  assert.ok(!done(wrong).includes("mail"));
  assert.match(cli(wrong, "pc", ["Test-NetConnection mail.corp.example -Port 587"]).out, /TcpTestSucceeded : False/);
});

test("commands behave like the real tools", () => {
  const state = fresh();
  assert.match(cli(state, "kiosk", ["curl https://nope.corp.example"]).out, /Could not resolve host/);
  assert.match(cli(state, "pc", ["Test-NetConnection portal.corp.example -Port 3389"]).out, /WARNING: TCP connect to \(10\.20\.0\.30 : 3389\) failed/);
  assert.match(cli(state, "portal", ["sc query tlntsvr"]).out, /STATE\s+: 4  RUNNING/);
  assert.match(cli(state, "portal", ["sc query nothing"]).out, /1060/);
  assert.match(cli(state, "portal", ["sc query state= all"]).out, /DISPLAY_NAME: OpenSSH SSH Server/);
  assert.match(cli(state, "portal", ["sc config sshd start= banana"]).out, /FAILED 87/);
  assert.match(cli(cli(state, "portal", ["sc config sshd start= disabled"]).state, "portal", ["sc start sshd"]).out, /FAILED 1058/);
  assert.match(cli(state, "portal", ["net stop Telnet"]).out, /service was stopped successfully/);
  assert.match(cli(state, "portal", ["certutil -store CA"]).out, /completed successfully/);
  assert.doesNotMatch(cli(state, "portal", ["certutil -store CA"]).out, /Corp Issuing CA 1/);
  assert.match(cli(fixChain(state), "portal", ["certutil -store CA"]).out, /Subject: CN=Corp Issuing CA 1/);
  assert.match(cli(state, "kiosk", ["curl -I http://portal.corp.example"]).out, /HTTP\/1\.1 301 Moved Permanently[\s\S]*location: https:\/\/portal\.corp\.example\//);
  assert.match(cli(state, "pc", ["sc query tlntsvr"]).out, /1060/);
});

test("a cable pulled between the user network and the servers breaks the path", () => {
  const broken = { ...fresh(), cables: fresh().cables.filter((cable) => !(cable.a.device === "r1" && cable.b.device === "swsrv")) };
  assert.match(cli(broken, "kiosk", ["curl https://portal.corp.example"]).out, /curl: \(28\)/);
  assert.match(cli(broken, "pc", ["Test-NetConnection portal.corp.example -Port 443"]).out, /TcpTestSucceeded : False/);
});

test("state survives a reload", () => {
  const state = fixRemote(fixMail(verify(fixChain(diagnose(fresh())))));
  const back = parseBuilder(serializeBuilder(state));
  assert.ok(back);
  assert.deepEqual(done(back!), project.tasks.map((task) => task.id));
  assert.equal(done(parseBuilder(serializeBuilder(fresh()))!).length, 0);
});

console.log("network apps project tests passed");
