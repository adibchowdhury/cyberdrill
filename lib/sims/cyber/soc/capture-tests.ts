import assert from "node:assert/strict";
import { applyAction } from "./engine";
import { createMemoryStore } from "./persistence";
import { followStream, filterPackets } from "./packets";
import { runQuery } from "./query";
import { findSocProject } from "../projects";
import { BEACON_IP, BEACON_NAME, CAPTURE_PACKETS, DOWNLOAD_STREAM, HOST_IP, LAPTOP_PACKET_NOS, OUTSIDE_PACKET_NOS, OUTSIDE_SENT_NOS, PRINTER_IP, UPLOAD_IP } from "./scenarios/capture-fin-lt-03";
import type { SocAction, SocProject, SocState } from "./types";

let passed = 0;
function test(name: string, body: () => void) {
  try {
    body();
    passed += 1;
  } catch (error) {
    console.error(`FAIL suspicious capture project: ${name}`);
    throw error;
  }
}

const project = findSocProject("cybersecurity", "network-defence", "network-traffic-analysis", "analyse-a-suspicious-capture") as SocProject;
assert.ok(project, "module 26 project is registered");

const run = (actions: SocAction[], from: SocState = project.initial()) => actions.reduce((state, action) => applyAction(project, state, action), from);
const done = (state: SocState) => project.tasks.map((task) => task.check(state, project.scenario));
const filter = (value: string): SocAction => ({ type: "pcap.filter", value });
const search = (query: string): SocAction => ({ type: "search.run", query });
const set = (field: "ip" | "account" | "failures" | "control" | "zero", value: string): SocAction => ({ type: "finding.set", field, value });

const filters = [filter(`ip.addr == ${HOST_IP}`), filter(`ip.src == ${HOST_IP} && !(ip.dst == 10.0.0.0/8)`)];
const follow: SocAction[] = [{ type: "pcap.follow", stream: DOWNLOAD_STREAM }];
const flows = [search(`source=firewall src_ip=${HOST_IP} | stats count by dst_ip`), search(`source=firewall src_ip=${HOST_IP} dst_ip=${UPLOAD_IP}`)];
const report = [set("ip", BEACON_IP), set("account", BEACON_NAME), set("failures", "60"), set("zero", UPLOAD_IP), set("control", "yes")];
const everything = [...filters, ...follow, ...flows, ...report];

test("the capture holds the laptop, a printer and a second PC, and the beacon repeats about every minute", () => {
  assert.ok(CAPTURE_PACKETS.length > 40);
  assert.ok(CAPTURE_PACKETS.some((packet) => packet.src === PRINTER_IP));
  assert.ok(LAPTOP_PACKET_NOS.length < CAPTURE_PACKETS.length);
  const syns = CAPTURE_PACKETS.filter((packet) => packet.dst === BEACON_IP && packet.info.includes("[SYN]")).map((packet) => Number(packet.time));
  assert.equal(syns.length, 5);
  for (let i = 1; i < syns.length; i++) assert.ok(Math.abs(syns[i] - syns[i - 1] - 60) < 2, "near-even gaps with a little jitter");
});

test("every address is private or reserved for documentation", () => {
  for (const packet of CAPTURE_PACKETS) for (const ip of [packet.src, packet.dst]) assert.match(ip, /^(10\.|203\.0\.113\.|198\.51\.100\.|192\.0\.2\.)/, ip);
  assert.equal(new Set(CAPTURE_PACKETS.map((packet) => packet.no)).size, CAPTURE_PACKETS.length);
});

test("the display filter understands networks and negation", () => {
  const count = (text: string) => {
    const result = filterPackets(CAPTURE_PACKETS, text);
    assert.ok(result.ok, text);
    return result.ok ? result.packets.length : -1;
  };
  assert.equal(count(`ip.addr == ${HOST_IP}`), LAPTOP_PACKET_NOS.length);
  assert.equal(count(`ip.src == ${HOST_IP} && !(ip.dst == 10.0.0.0/8)`), OUTSIDE_SENT_NOS.length);
  assert.equal(count(`ip.addr == ${HOST_IP} && !(ip.addr == 10.0.0.0/8)`), 0, "ip.addr matches either end, so the laptop's own address hides everything");
  assert.ok(OUTSIDE_PACKET_NOS.length > OUTSIDE_SENT_NOS.length);
  assert.equal(count("ip.dst == 10.20.60.0/24"), CAPTURE_PACKETS.filter((packet) => packet.dst.startsWith("10.20.60.")).length);
  assert.equal(filterPackets(CAPTURE_PACKETS, "ip.addr == banana").ok, true, "an unmatched value is a valid filter that shows nothing");
  assert.equal(filterPackets(CAPTURE_PACKETS, "host 10.0.0.1").ok, false, "capture-filter syntax is not a display filter");
});

test("following the download shows what asked for it", () => {
  const text = followStream(CAPTURE_PACKETS, DOWNLOAD_STREAM).lines.map((line) => line.text).join("\n");
  assert.match(text, /python-requests/);
  assert.match(text, /viewer-update\.exe/);
});

test("the flow records show three destinations outside the baseline, and the upload size", () => {
  const result = runQuery(project.scenario, `source=firewall src_ip=${HOST_IP} | stats count by dst_ip`);
  assert.ok(result.ok && result.kind === "table");
  const rows = result.ok && result.kind === "table" ? Object.fromEntries(result.rows) : {};
  assert.deepEqual(Object.keys(rows).sort(), ["10.20.30.40", "10.20.30.5", "192.0.2.77", "198.51.100.9", "203.0.113.200", "203.0.113.45"].sort());
  assert.equal(rows[UPLOAD_IP], "3");
  const raw = runQuery(project.scenario, `source=firewall dst_ip=${UPLOAD_IP}`);
  assert.ok(raw.ok && raw.kind === "events" && raw.events.map((event) => event.raw).join(" ").match(/bytes=58M.*bytes=61M.*bytes=61M/));
});

test("a learner completing the project passes every task and can submit", () => {
  const state = run(everything);
  assert.deepEqual(done(state), [true, true, true, true, true, true, true]);
  assert.equal(run([{ type: "ticket.submit", at: "2026-12-22T00:00:00Z" }], state).completedAt, "2026-12-22T00:00:00Z");
  assert.equal(run([{ type: "ticket.submit", at: "x" }], run([...filters, ...follow, ...flows])).completedAt, null);
});

test("a fresh ticket has nothing done and opens on the packet capture", () => {
  assert.deepEqual(done(project.initial()), [false, false, false, false, false, false, false]);
  assert.equal(project.initial().tab, "packets");
});

test("filters and followed streams stay done after the learner clears the filter", () => {
  const state = run([...filters, filter(""), { type: "pcap.follow", stream: null }]);
  assert.deepEqual([done(state)[0], done(state)[1], done(state)[2]], [true, true, false]);
  assert.deepEqual(done(run([...follow, { type: "pcap.follow", stream: null }]))[2], true);
});

test("mistake: a filter that is not the laptop alone, or invalid syntax, does not pass", () => {
  assert.equal(done(run([filter("tcp")]))[0], false);
  assert.equal(done(run([filter(`ip.src == ${HOST_IP}`)]))[0], false, "only one direction");
  assert.equal(done(run([filter(`host ${HOST_IP}`)]))[0], false, "capture-filter syntax");
  assert.equal(done(run([filter(`ip.addr == ${HOST_IP} && dns`)]))[0], false);
  assert.equal(done(run([filter(`ip.addr == ${HOST_IP}`)]))[1], false, "internal traffic is still showing");
  assert.equal(done(run([filter(`ip.addr == ${HOST_IP} && tls`)]))[1], false, "that drops the unencrypted download and the DNS");
});

test("mistake: following the wrong stream, or one that is not in the capture, does not pass", () => {
  assert.equal(done(run([{ type: "pcap.follow", stream: 10 }]))[2], false);
  assert.equal(done(run([{ type: "pcap.follow", stream: 999 }]))[2], false);
});

test("mistake: searches for the wrong host or grouping do not pass the flow tasks", () => {
  assert.equal(done(run([search("source=firewall | stats count by dst_ip")]))[3], false, "not the laptop");
  assert.equal(done(run([search(`source=firewall src_ip=${HOST_IP} | stats count by dst_port`)]))[3], false);
  assert.equal(done(run([search(`source=dns src_ip=${HOST_IP}`), set("zero", UPLOAD_IP)]))[5], false, "the flow records must be searched");
  assert.equal(done(run([search(`source=firewall dst_ip=${UPLOAD_IP}`)]))[5], false, "the address must also be reported");
  assert.equal(done(run([search(`source=firewall dst_ip=${UPLOAD_IP}`), set("zero", BEACON_IP)]))[5], false, "the beacon address is not the upload");
});

test("mistake: the wrong address, name or timing does not pass the beacon task", () => {
  const base = [{ type: "tab.open", tab: "packets" } as SocAction];
  const ok = [set("ip", BEACON_IP), set("account", BEACON_NAME), set("failures", "60")];
  assert.equal(done(run([...base, ...ok]))[4], true);
  assert.equal(done(run([...base, set("ip", UPLOAD_IP), set("account", BEACON_NAME), set("failures", "60")]))[4], false);
  assert.equal(done(run([...base, set("ip", BEACON_IP), set("account", "files-share.example.org"), set("failures", "60")]))[4], false);
  assert.equal(done(run([...base, set("ip", BEACON_IP), set("account", BEACON_NAME), set("failures", "300")]))[4], false);
  assert.equal(done(run([...base, set("ip", BEACON_IP), set("account", BEACON_NAME), set("failures", "")]))[4], false);
});

test("mistake: the lesson's warned-about conclusions are not accepted", () => {
  for (const choice of ["no-encrypted", "no-beacon", "unknown", ""]) assert.equal(done(run([set("control", choice)]))[6], false);
});

test("state survives a reload, including older saved work without filter history", () => {
  const state = run(everything);
  const store = createMemoryStore();
  store.save(project.slug, state);
  assert.deepEqual(store.load(project.slug), JSON.parse(JSON.stringify(state)));
  assert.deepEqual(done(store.load(project.slug)!), [true, true, true, true, true, true, true]);
  const old = JSON.parse(JSON.stringify(project.initial()));
  delete old.filters;
  delete old.followedStreams;
  store.save(project.slug, old);
  assert.ok(store.load(project.slug));
  assert.deepEqual(done(store.load(project.slug)!)[0], false);
});

test("start over returns to the beginning", () => {
  assert.deepEqual(run([...everything, { type: "reset" }]), project.initial());
});

console.log(`suspicious capture project: ${passed} tests passed`);
