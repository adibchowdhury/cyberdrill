import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { applyAction, runConsole, tokenize } from "./engine";
import { acceptSaved, createMemoryStore } from "./persistence";
import { findDownloadProject } from "../projects";
import {
  DOWNLOADED_CONTENT,
  DOWNLOADED_HASHES,
  DOWNLOADED_SIZE,
  FILE_NAME,
  GENUINE_CONTENT,
  GENUINE_HASHES,
  PUBLISHED_SHA256,
  SIGNING_CHAIN,
  SITE,
} from "./scenario";
import type { DownloadAction, DownloadState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL download project: ${name}`);
    throw error;
  }
}

const project = findDownloadProject("cybersecurity", "security-foundations", "cryptography-basics", "check-a-file-download-is-genuine");
assert.ok(project, "module 5 project is registered");

function run(actions: DownloadAction[], from: DownloadState = project!.initial()) {
  return actions.reduce((state, action) => applyAction(project!, state, action), from);
}
const done = (state: DownloadState) => project!.tasks.map((task) => task.check(state));
const cmd = (input: string): DownloadAction => ({ type: "console.run", input });
const SHA = DOWNLOADED_HASHES.SHA256;

const hashTask: DownloadAction[] = [cmd(`Get-FileHash .\\${FILE_NAME} -Algorithm SHA256`), { type: "hash.set", value: SHA.toLowerCase() }, { type: "hash.verdict", value: "mismatch" }];
const sigTask: DownloadAction[] = [cmd(`Get-AuthenticodeSignature .\\${FILE_NAME}`), { type: "sig.status", value: "HashMismatch" }, { type: "sig.meaning", value: "changed" }];
const chainTask: DownloadAction[] = [
  { type: "tool.open", tool: "certificate" },
  { type: "chain.set", field: "leaf", value: "Example Software Ltd" },
  { type: "chain.set", field: "intermediate", value: "Example Code Signing CA 2" },
  { type: "chain.set", field: "root", value: "Example Root CA G2" },
  { type: "chain.set", field: "inDate", value: "yes" },
  { type: "chain.set", field: "trusted", value: "yes" },
];
const tlsTask: DownloadAction[] = [
  { type: "tool.open", tool: "site" },
  { type: "risk.toggle", id: "tls-old" },
  { type: "risk.toggle", id: "no-hsts" },
  { type: "risk.toggle", id: "mixed-content" },
];
const noteTask: DownloadAction[] = [
  { type: "decision.set", value: "reject" },
  {
    type: "note.set",
    value: `${FILE_NAME}: SHA-256 ${SHA} does not match the vendor's published value. Authenticode reports HashMismatch, so the file was changed after signing. Chain is valid but the file is not. Download page accepts TLS 1.0/1.1, has no HSTS and loads a script over HTTP. Do not approve.`,
  },
];
const everything = [...hashTask, ...sigTask, ...chainTask, ...tlsTask, ...noteTask];

test("scenario hashes are real digests of the simulated file contents", () => {
  for (const [algorithm, name] of [["MD5", "md5"], ["SHA1", "sha1"], ["SHA256", "sha256"], ["SHA384", "sha384"], ["SHA512", "sha512"]] as const) {
    assert.equal(createHash(name).update(DOWNLOADED_CONTENT).digest("hex").toUpperCase(), DOWNLOADED_HASHES[algorithm], `downloaded ${algorithm}`);
    assert.equal(createHash(name).update(GENUINE_CONTENT).digest("hex").toUpperCase(), GENUINE_HASHES[algorithm], `genuine ${algorithm}`);
  }
  assert.equal(GENUINE_HASHES.SHA256, PUBLISHED_SHA256);
  assert.notEqual(DOWNLOADED_HASHES.SHA256, PUBLISHED_SHA256);
});

test("scenario uses reserved names and a consistent chain", () => {
  assert.ok(SITE.host.endsWith(".example.com"));
  assert.equal(SIGNING_CHAIN[0].issuerName, SIGNING_CHAIN[1].commonName);
  assert.equal(SIGNING_CHAIN[1].issuerName, SIGNING_CHAIN[2].commonName);
  assert.equal(SIGNING_CHAIN[2].subject, SIGNING_CHAIN[2].issuer, "root is self-signed");
  const today = "2026-12-16";
  assert.ok(SIGNING_CHAIN.every((cert) => cert.notBefore <= today && today <= cert.notAfter), "every certificate is in date");
  assert.ok(SITE.certificate.notBefore <= today && today <= SITE.certificate.notAfter, "site certificate is in date");
});

test("a fresh project has no completed task", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false]);
});

test("get-childitem, get-filehash and get-authenticodesignature give realistic output", () => {
  const dir = runConsole("Get-ChildItem");
  assert.ok(dir.lines.some((line) => line.includes(FILE_NAME) && line.includes(String(DOWNLOADED_SIZE))));
  assert.equal(runConsole("dir").ran, "dir");
  const hash = runConsole(`Get-FileHash "C:\\Users\\lbarnes\\Downloads\\${FILE_NAME}"`);
  assert.ok(hash.lines.some((line) => line.startsWith("SHA256") && line.includes(SHA)));
  assert.equal(hash.ran, "hash:SHA256");
  assert.equal(runConsole(`get-filehash ${FILE_NAME.toLowerCase()} -algorithm md5`).ran, "hash:MD5");
  const sig = runConsole(`Get-AuthenticodeSignature .\\${FILE_NAME} | Format-List Status, SignerCertificate`);
  assert.equal(sig.lines[1], "Status            : HashMismatch");
  assert.ok(sig.lines.some((line) => line.includes("CN=Example Software Ltd")));
  assert.ok(sig.lines.some((line) => line.includes("CN=Example Code Signing CA 2")));
  assert.equal(sig.ran, "sig");
  assert.ok(runConsole(`Get-AuthenticodeSignature .\\${FILE_NAME}`).lines.join("\n").includes("HashMismatch"));
  assert.ok(runConsole(`Get-AuthenticodeSignature .\\${FILE_NAME} | Format-List StatusMessage`).lines.join("\n").includes("does not match the hash stored in the digital signature"));
});

test("console errors: bad algorithm, missing file, unknown command, bad pipe", () => {
  assert.ok(runConsole("Get-FileHash .\\nope.exe").error);
  assert.ok(runConsole(`Get-FileHash .\\${FILE_NAME} -Algorithm CRC32`).error);
  assert.ok(runConsole("Get-FileHash").error);
  assert.ok(runConsole("whoami").error);
  assert.ok(runConsole(`Get-AuthenticodeSignature .\\${FILE_NAME} | Select-Object Status`).error);
  assert.ok(runConsole(`Get-AuthenticodeSignature .\\${FILE_NAME} | Format-List Nope`).error);
  assert.equal(runConsole("   ").lines.length, 0);
  assert.deepEqual(tokenize(`a "b c" 'd e' f`), ["a", "b c", "d e", "f"]);
});

test("each task completes only with the learner's real findings", () => {
  assert.deepEqual(done(run(hashTask)), [true, false, false, false, false]);
  assert.deepEqual(done(run(sigTask)), [false, true, false, false, false]);
  assert.deepEqual(done(run(chainTask)), [false, false, true, false, false]);
  assert.deepEqual(done(run(tlsTask)), [false, false, false, true, false]);
  assert.deepEqual(done(run(noteTask)), [false, false, false, false, true]);
});

test("hash task: needs the command, the right SHA-256 and the right verdict", () => {
  const typedOnly = run([{ type: "hash.set", value: SHA }, { type: "hash.verdict", value: "mismatch" }]);
  assert.equal(done(typedOnly)[0], false, "typing the hash without running the command is not enough");
  const md5 = run([cmd(`Get-FileHash .\\${FILE_NAME} -Algorithm MD5`), { type: "hash.set", value: DOWNLOADED_HASHES.MD5 }, { type: "hash.verdict", value: "mismatch" }]);
  assert.equal(done(md5)[0], false, "an MD5 value is not the SHA-256");
  const published = run([cmd(`Get-FileHash .\\${FILE_NAME}`), { type: "hash.set", value: PUBLISHED_SHA256 }, { type: "hash.verdict", value: "mismatch" }]);
  assert.equal(done(published)[0], false, "copying the vendor's hash is not computing one");
  const wrongVerdict = run([cmd(`Get-FileHash .\\${FILE_NAME}`), { type: "hash.set", value: SHA }, { type: "hash.verdict", value: "match" }]);
  assert.equal(done(wrongVerdict)[0], false);
  const spaced = run([cmd(`Get-FileHash .\\${FILE_NAME}`), { type: "hash.set", value: ` ${SHA.toLowerCase()} ` }, { type: "hash.verdict", value: "mismatch" }]);
  assert.equal(done(spaced)[0], true, "case and surrounding spaces do not matter");
});

test("signature task: Valid or 'safe' is the common mistake", () => {
  assert.equal(done(run([cmd(`Get-AuthenticodeSignature .\\${FILE_NAME}`), { type: "sig.status", value: "Valid" }, { type: "sig.meaning", value: "safe" }]))[1], false);
  assert.equal(done(run([cmd(`Get-AuthenticodeSignature .\\${FILE_NAME}`), { type: "sig.status", value: "HashMismatch" }, { type: "sig.meaning", value: "untrusted" }]))[1], false);
  assert.equal(done(run([{ type: "sig.status", value: "HashMismatch" }, { type: "sig.meaning", value: "changed" }]))[1], false, "must run the check");
});

test("chain task: decoy certificates and a wrong trust answer fail", () => {
  const wrongLeaf = run(chainTask.map((a) => (a.type === "chain.set" && a.field === "leaf" ? { ...a, value: "downloads.example.com" } : a)));
  assert.equal(done(wrongLeaf)[2], false);
  const swapped = run(chainTask.map((a) => (a.type === "chain.set" && a.field === "root" ? { ...a, value: "Example Trust Services" } : a)));
  assert.equal(done(swapped)[2], false);
  const notTrusted = run(chainTask.map((a) => (a.type === "chain.set" && a.field === "trusted" ? { ...a, value: "no" } : a)));
  assert.equal(done(notTrusted)[2], false);
  const unseen = run(chainTask.slice(1));
  assert.equal(done(unseen)[2], false, "must open the certificate viewer");
});

test("tls task: a missed or invented risk fails; padlock claim is wrong", () => {
  assert.equal(done(run(tlsTask.slice(0, 3)))[3], false, "one risk missing");
  assert.equal(done(run([...tlsTask, { type: "risk.toggle", id: "expired" }]))[3], false, "an invented risk");
  assert.equal(done(run([...tlsTask, { type: "risk.toggle", id: "padlock" }]))[3], false);
  assert.equal(done(run([...tlsTask, { type: "risk.toggle", id: "padlock" }, { type: "risk.toggle", id: "padlock" }]))[3], true, "untick restores");
  assert.deepEqual(run([{ type: "risk.toggle", id: "unknown" }]).tlsRisks, []);
  assert.ok(project.risks.filter((risk) => !risk.valid).length >= 4);
  assert.ok(SITE.resources.some((resource) => !resource.secure) && !SITE.headers.some((line) => /strict-transport-security/i.test(line)));
});

test("note task: approving, a short note or a note without the findings fails", () => {
  const note = noteTask[1];
  assert.equal(done(run([{ type: "decision.set", value: "approve" }, note]))[4], false, "approving a modified file");
  assert.equal(done(run([{ type: "decision.set", value: "reject" }, { type: "note.set", value: "Do not approve." }]))[4], false);
  assert.equal(done(run([{ type: "decision.set", value: "reject" }, { type: "note.set", value: `Rejected ${FILE_NAME} after checking it. The vendor hash did not agree and the file looks changed from what was signed.` }]))[4], false, "no hash quoted");
});

test("inputs are validated and limited", () => {
  assert.equal(run([{ type: "decision.set", value: "maybe" as never }]).decision, "");
  assert.equal(run([{ type: "chain.set", field: "inDate", value: "perhaps" }]).chain.inDate, "");
  assert.equal(run([{ type: "sig.status", value: "Fine" as never }]).sigStatus, "");
  assert.equal(run([{ type: "note.set", value: "x".repeat(9000) }]).note.length, 4000);
  assert.equal(run([{ type: "hash.set", value: "y".repeat(500) }]).computedHash.length, 200);
  assert.equal(run(Array.from({ length: 150 }, () => cmd("Get-ChildItem"))).console.length, 200);
  assert.equal(run([cmd("Get-ChildItem"), { type: "console.clear" }]).console.length, 0);
  assert.equal(run([cmd("Get-ChildItem"), cmd("clear")]).console.length, 0);
});

test("the ticket submits only when every task passes, and only once", () => {
  assert.equal(run([...hashTask, { type: "ticket.submit", at: "2026-12-16T10:00:00Z" }]).completedAt, null);
  const submitted = run([...everything, { type: "ticket.submit", at: "2026-12-16T10:00:00Z" }]);
  assert.deepEqual(done(submitted), [true, true, true, true, true]);
  assert.equal(submitted.completedAt, "2026-12-16T10:00:00Z");
  assert.equal(applyAction(project, submitted, { type: "ticket.submit", at: "later" }).completedAt, "2026-12-16T10:00:00Z");
});

test("state survives a reload, is rejected when malformed, and resets", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project.slug, state);
  const loaded = store.load(project.slug);
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(loaded!), [true, true, true, true, true]);
  store.clear(project.slug);
  assert.equal(store.load(project.slug), null);
  const good = JSON.parse(JSON.stringify(project.initial()));
  assert.ok(acceptSaved(good, project.slug));
  assert.equal(acceptSaved({ ...good, version: 99 }, project.slug), null);
  assert.equal(acceptSaved({ ...good, project: "other" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, tlsRisks: "no" }, project.slug), null);
  assert.equal(acceptSaved({ ...good, chain: null }, project.slug), null);
  assert.equal(acceptSaved(null, project.slug), null);
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`cyber download project: ${passed} tests passed`);
