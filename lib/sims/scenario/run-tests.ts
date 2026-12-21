import assert from "node:assert/strict";
import { checkPart, createScenarioState, isComplete, isCorrect, isProjectComplete, setAnswer, solvedCount } from "./engine";
import { parseScenario, scenarioStorageKey, serializeScenario } from "./persistence";
import { shuffleOptions } from "./shuffle";
import { allScenarioProjects, findScenarioProject } from "./projects";
import type { Answer, ScenarioPart, ScenarioProject } from "./types";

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

const unique = (ids: string[]) => new Set(ids).size === ids.length;

/** A wrong answer for a part: always different from the correct one and always complete. */
function wrongAnswer(part: ScenarioPart): Answer {
  switch (part.kind) {
    case "single":
      return part.options.find((option) => option.id !== part.answer)!.id;
    case "multi":
      return [part.options.find((option) => !part.answer.includes(option.id))!.id];
    case "order":
      return [...part.answer].reverse();
    case "table":
    case "label": {
      const keys = Object.keys(part.answer);
      const copy = { ...part.answer };
      // Swap two cells' values.
      [copy[keys[0]], copy[keys[1]]] = [copy[keys[1]], copy[keys[0]]];
      return copy;
    }
  }
}

function solveAll(project: ScenarioProject, start = createScenarioState()) {
  let state = start;
  for (const part of project.parts) {
    state = setAnswer(state, part.id, part.answer);
    state = checkPart(project, state, part.id);
  }
  return state;
}

test("every path has a scenario projects file and the registry finds the first lab", () => {
  assert.ok(findScenarioProject("network-engineering", "subnetting", "subnet-a-growing-company"));
  assert.equal(findScenarioProject("network-engineering", "subnetting", "nope"), null);
  assert.equal(findScenarioProject("linux-administration", "subnetting", "subnet-a-growing-company"), null);
  // Rebuilt as a hands-on project in the network builder, so it is no longer a scenario lab.
  assert.equal(findScenarioProject("network-engineering", "how-networks-work", "map-how-data-moves-in-an-office"), null);
});

for (const project of allScenarioProjects) {
  const label = `${project.path}/${project.slug}`;

  test(`${label}: the definition is well formed`, () => {
    assert.ok(project.parts.length > 0);
    assert.ok(unique(project.parts.map((part) => part.id)), "part ids are unique");
    assert.ok(unique(project.evidence.map((item) => item.id)), "evidence ids are unique");
    for (const part of project.parts) {
      assert.ok(part.lesson >= 1 && part.explanation.length > 20 && part.prompt.length > 5, part.id);
      if (part.kind === "single" || part.kind === "multi") {
        assert.ok(unique(part.options.map((option) => option.id)), part.id);
        const answers = part.kind === "single" ? [part.answer] : part.answer;
        assert.ok(answers.length > 0 && answers.every((id) => part.options.some((option) => option.id === id)), part.id);
        if (part.kind === "single") assert.ok(part.options.length >= 3, `${part.id} needs distractors`);
      } else if (part.kind === "order") {
        assert.ok(unique(part.items.map((item) => item.id)), part.id);
        assert.deepEqual([...part.answer].sort(), part.items.map((item) => item.id).sort(), part.id);
        assert.notDeepEqual(part.answer, part.items.map((item) => item.id), `${part.id} must not be shown already in order`);
      } else {
        assert.ok(unique(part.options.map((option) => option.id)), part.id);
        const cells = part.kind === "table" ? part.rows.flatMap((row) => row.cells.map((cell) => cell.id)) : part.diagram.spots.map((spot) => spot.id);
        assert.deepEqual(Object.keys(part.answer).sort(), [...cells].sort(), part.id);
        assert.ok(Object.values(part.answer).every((id) => part.options.some((option) => option.id === id)), part.id);
        assert.ok(Object.keys(part.answer).length >= 2, `${part.id} needs two cells to be checkable`);
        assert.ok(part.options.length >= Object.keys(part.answer).length, part.id);
      }
    }
  });

  test(`${label}: a learner completing every part finishes the project`, () => {
    let state = createScenarioState();
    assert.equal(isProjectComplete(project, state), false);
    for (const [index, part] of project.parts.entries()) {
      state = setAnswer(state, part.id, part.answer);
      assert.ok(isComplete(part, state.answers[part.id]));
      state = checkPart(project, state, part.id);
      assert.equal(state.solved[part.id], true);
      assert.equal(solvedCount(project, state), index + 1);
    }
    assert.equal(isProjectComplete(project, state), true);
  });

  test(`${label}: wrong answers are not accepted and nothing is scored`, () => {
    for (const part of project.parts) {
      const wrong = wrongAnswer(part);
      assert.equal(isCorrect(part, wrong), false, part.id);
      let state = setAnswer(createScenarioState(), part.id, wrong);
      state = checkPart(project, state, part.id);
      assert.equal(state.solved[part.id], undefined, part.id);
      assert.equal(state.wrong[part.id], true, part.id);
      assert.equal(solvedCount(project, state), 0);
      // Trying again with the right answer works, and clears the "not quite".
      state = setAnswer(state, part.id, part.answer);
      assert.equal(state.wrong[part.id], undefined);
      state = checkPart(project, state, part.id);
      assert.equal(state.solved[part.id], true);
    }
  });

  test(`${label}: one wrong part keeps the project incomplete`, () => {
    const last = project.parts[project.parts.length - 1];
    const state = solveAll({ ...project, parts: project.parts.slice(0, -1) });
    const almost = checkPart(project, setAnswer(state, last.id, wrongAnswer(last)), last.id);
    assert.equal(isProjectComplete(project, almost), false);
    assert.equal(solvedCount(project, almost), project.parts.length - 1);
  });

  test(`${label}: progress survives a reload`, () => {
    const half = project.parts.slice(0, Math.ceil(project.parts.length / 2));
    let state = solveAll({ ...project, parts: half });
    const next = project.parts[half.length];
    if (next) state = setAnswer(state, next.id, wrongAnswer(next));
    const loaded = parseScenario(serializeScenario(state));
    assert.deepEqual(loaded, state);
    const finished = solveAll(project, loaded!);
    assert.equal(isProjectComplete(project, finished), true);
  });
}

test("a part can only be solved by checking, and incomplete answers are not checked", () => {
  const project = allScenarioProjects.find((item) => item.parts.some((part) => part.kind === "order"))!;
  const order = project.parts.find((part) => part.kind === "order")!;
  assert.equal(order.kind, "order");
  const partial = setAnswer(createScenarioState(), order.id, [order.answer[0], "", "", ""]);
  assert.equal(isComplete(order, partial.answers[order.id]), false);
  assert.deepEqual(checkPart(project, partial, order.id), partial);
  // A repeated step is not a complete order.
  assert.equal(isComplete(order, [order.answer[0], order.answer[0], order.answer[1], order.answer[2]]), false);
  // Setting answers never marks anything solved.
  const set = setAnswer(createScenarioState(), project.parts[0].id, (project.parts[0] as { answer: string }).answer);
  assert.deepEqual(set.solved, {});
});

test("a solved part stays solved and cannot be changed", () => {
  const project = allScenarioProjects[0];
  const part = project.parts[0];
  let state = solveAll({ ...project, parts: [part] });
  state = setAnswer(state, part.id, wrongAnswer(part));
  state = checkPart(project, state, part.id);
  assert.equal(state.solved[part.id], true);
  assert.equal(state.wrong[part.id], undefined);
});

test("multi-select needs exactly the right set, in any order", () => {
  const part: ScenarioPart = { id: "m", kind: "multi", lesson: 1, prompt: "Pick", explanation: "Because of the lesson text.", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }], answer: ["a", "b"] };
  assert.equal(isCorrect(part, ["b", "a"]), true);
  assert.equal(isCorrect(part, ["a"]), false);
  assert.equal(isCorrect(part, ["a", "b", "c"]), false);
  assert.equal(isCorrect(part, ["a", "a"]), false);
});

test("saved state keys never share paths or learners, and bad saves are ignored", () => {
  assert.notEqual(scenarioStorageKey("u1", "network-engineering", "p"), scenarioStorageKey("u1", "linux-administration", "p"));
  assert.notEqual(scenarioStorageKey("u1", "network-engineering", "p"), scenarioStorageKey("u2", "network-engineering", "p"));
  assert.equal(parseScenario(null), null);
  assert.equal(parseScenario("not json"), null);
  assert.equal(parseScenario(JSON.stringify({ version: 99, answers: {}, solved: {}, wrong: {} })), null);
  assert.equal(parseScenario(JSON.stringify({ version: 1, answers: [], solved: {}, wrong: {} })), null);
  const odd = parseScenario(JSON.stringify({ version: 1, answers: { a: 5, b: "x" }, solved: { a: true, b: "yes" }, wrong: {} }))!;
  assert.deepEqual(odd.answers, { b: "x" });
  assert.deepEqual(odd.solved, { a: true });
});

test("firewall lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "essential-protocols-and-ports", "document-what-the-firewall-must-allow")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // UDP-only DNS, a rule on the client's ephemeral port, trusting ping, and "allow everything" are all wrong.
  assert.equal(isCorrect(part("dns"), "a"), false);
  assert.equal(isCorrect(part("direction"), "b"), false);
  assert.equal(isCorrect(part("icmp"), ["a", "b", "c", "d"]), false);
  assert.equal(isCorrect(part("rdp"), "d"), false);
  assert.equal(isCorrect(part("request"), ["a", "b", "c", "d", "e", "f"]), false);
  assert.equal(isCorrect(part("request"), ["a", "b", "c"]), false);
  // Refused and timed out are different causes.
  assert.equal(isCorrect(part("failures"), { timeout: "nolisten", refused: "drop", cert: "above" }), false);
});

test("option shuffle is stable, keeps every option, and does not change checking", () => {
  for (const project of allScenarioProjects) {
    for (const part of project.parts) {
      if (part.kind !== "single" && part.kind !== "multi") continue;
      const seed = `learner:${part.id}`;
      const first = shuffleOptions(part.options, seed);
      assert.deepEqual(first, shuffleOptions(part.options, seed), `${part.id} order changes between calls`);
      assert.deepEqual([...first.map((o) => o.id)].sort(), [...part.options.map((o) => o.id)].sort());
      // Checking uses ids, so the display order cannot matter.
      assert.equal(isCorrect(part, part.answer), true);
    }
  }
  const options = Array.from({ length: 8 }, (_, i) => ({ id: String(i), label: String(i) }));
  assert.notDeepEqual(shuffleOptions(options, "a"), shuffleOptions(options, "b"));
  const firstIds = new Set(Array.from({ length: 40 }, (_, i) => shuffleOptions(options, `seed${i}`)[0].id));
  assert.ok(firstIds.size > 3, "the first position should vary with the seed");
  assert.deepEqual(options.map((o) => o.id), ["0", "1", "2", "3", "4", "5", "6", "7"], "input is not mutated");
});

test("Wi-Fi lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "wi-fi-defence", "secure-the-office-wi-fi")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // A longer shared passphrase, TKIP "for old devices" and an open portal network are not the answer.
  assert.equal(isCorrect(part("mode"), "a"), false);
  assert.equal(isCorrect(part("mode"), "d"), false);
  // Accepting any certificate and sharing one RADIUS secret forever are rejected.
  assert.equal(isCorrect(part("radius"), ["validate", "secret", "two", "logs", "anycert"]), false);
  assert.equal(isCorrect(part("detect"), ["controller", "wips", "wired", "walk", "hide", "macs"]), false);
  // A new SSID on the staff VLAN is not a guest network, and the evil twin is not a rogue AP.
  assert.equal(isCorrect(part("guestdesign"), "a"), false);
  assert.equal(isCorrect(part("scanclass"), { a7: "rogue", c3: "twin", e0: "neighbour", n11: "approved" }), false);
});

test("Forest recovery lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "active-directory-forest-recovery", "recover-the-forest-after-ransomware")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // The newest backup may already hold the attacker; one reset, or two at once, is wrong.
  assert.equal(isCorrect(part("backup"), "b"), false);
  assert.equal(isCorrect(part("krbtgt"), "c"), false);
  assert.equal(isCorrect(part("krbtgt"), "d"), false);
  // A child domain does not seize the forest-wide roles.
  assert.equal(isCorrect(part("roles"), { "root-r": "five", "child-r": "five" }), false);
  // Promoting before resetting krbtgt is the wrong order.
  assert.equal(isCorrect(part("order"), ["isolate", "restore", "seize", "promote", "reset1", "wait"]), false);
  // Bringing the old holders back is wrong.
  assert.equal(isCorrect(part("after"), ["a", "b", "c", "d", "e"]), false);
});

test("Endpoint management lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "endpoint-management", "inventory-and-update-every-endpoint")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Deploying Required to All Systems, or using direct rules, is wrong.
  assert.equal(isCorrect(part("collection"), "b"), false);
  assert.equal(isCorrect(part("collection"), "d"), false);
  // Available is not forced, and untested remediation or "Compliant means secure" are wrong.
  assert.equal(isCorrect(part("vpn"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("bitlocker"), ["a", "b", "c", "d", "e", "f"]), false);
  // Deploying before the content is distributed is the wrong order.
  assert.equal(isCorrect(part("order"), ["create", "pilot", "distribute", "monitor", "widen"]), false);
  // Discovery does not give inventory.
  assert.equal(isCorrect(part("gaps"), { "pc022-f": "poweron", "pc031-f": "poweron", "pc040-f": "swinv" }), false);
});

test("Windows Firewall lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "windows-firewall", "lock-down-server-network-access")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Leaving the firewall off, or allowing everything, is wrong.
  assert.equal(isCorrect(part("fs02"), "b"), false);
  assert.equal(isCorrect(part("fs02"), "d"), false);
  // A block-all rule and an Any-address SMB rule are wrong.
  assert.equal(isCorrect(part("rules"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("rules"), ["a", "b", "c", "d", "f"]), false);
  // There is no rule order in Windows Firewall.
  assert.equal(isCorrect(part("broad"), "b"), false);
  // Requiring IPsec before clients have the policy is wrong.
  assert.equal(isCorrect(part("ipsec"), "b"), false);
  // Widening before testing is the wrong order.
  assert.equal(isCorrect(part("order"), ["export", "build", "widen", "link", "test"]), false);
});

test("Server 2025 upgrade lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "windows-server-2025-and-modern-features", "upgrade-the-domain-to-windows-server-2025")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Upgrading on top of unresolved replication errors, and raising the functional level early, are wrong.
  assert.equal(isCorrect(part("first"), "b"), false);
  assert.equal(isCorrect(part("level"), "b"), false);
  // "Hotpatching means no reboots" and a self-signed certificate with TCP 443 are wrong.
  assert.equal(isCorrect(part("hotpatch"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("quic"), ["a", "b", "c", "d", "e", "f"]), false);
  // Treating 2025 as a drop-in replacement is wrong.
  assert.equal(isCorrect(part("printer"), "b"), false);
});

test("Zeek beacon lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "network-security-monitoring-with-zeek-and-suricata", "find-the-beacon-in-the-zeek-logs")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Matching on exact intervals, blocking at once and calling the allow-listed update check a beacon are rejected.
  assert.equal(isCorrect(part("gapsize"), "exact"), false);
  assert.equal(isCorrect(part("action"), "block"), false);
  assert.equal(isCorrect(part("classify"), { pa: "lead", pb: "lead", pc: "human" }), false);
  assert.equal(isCorrect(part("fingerprint"), "proof"), false);
  assert.equal(isCorrect(part("signals"), ["age", "shape", "fp", "safe"]), false);
  assert.equal(isCorrect(part("writeup"), ["pair", "rhythm", "source", "family"]), false);
});

test("SIEM onboarding lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "siem-fundamentals", "onboard-a-log-source-to-the-siem")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // A SIEM does not prevent exports, UDP syslog is not the plan, and debug output is not a priority event.
  assert.equal(isCorrect(part("limits"), "stop"), false);
  assert.equal(isCorrect(part("method"), "udp"), false);
  assert.equal(isCorrect(part("events"), ["auth", "roles", "export", "debug"]), false);
  assert.equal(isCorrect(part("fix"), ["empty", "salary"]), false);
  assert.equal(isCorrect(part("fix"), ["empty", "salary", "zone", "raw"]), false);
  assert.equal(isCorrect(part("fields"), { user: "source.ip", ip: "user.name", result: "event.outcome", act: "event.action" }), false);
});

test("Sigma lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "detection-engineering-as-code", "convert-a-sigma-rule-and-prove-it-fires")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // contains instead of endswith, a missing pipeline blamed on the tags, and tests run on production are rejected.
  assert.equal(isCorrect(part("logic"), "contains"), false);
  assert.equal(isCorrect(part("pipeline"), "tags"), false);
  assert.equal(isCorrect(part("lab"), ["vm", "cleanup", "chain", "prod"]), false);
  assert.equal(isCorrect(part("precision"), "p80"), false);
  assert.equal(isCorrect(part("verdict"), "off"), false);
  assert.equal(isCorrect(part("results"), { r1: "tp", r2: "tp", r3: "tn", r4: "miss" }), false);
});

test("EDR lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "endpoint-detection-and-response", "investigate-a-malware-alert")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Closing the alert because powershell.exe is a normal program is wrong.
  assert.equal(isCorrect(part("verdict"), "a"), false);
  // Powering off loses memory evidence.
  assert.equal(isCorrect(part("powerdown"), "a"), false);
  // Cleaning before isolating, and deleting the file before the persistence, are wrong orders.
  assert.equal(isCorrect(part("contain"), ["package", "isolate", "creds", "tell"]), false);
  assert.equal(isCorrect(part("cleanup"), ["files", "persist", "stop", "scan"]), false);
  // Real software entries are not persistence, and one clean scan is not enough to release.
  assert.equal(isCorrect(part("persistence"), ["run", "task", "adobe"]), false);
  assert.equal(isCorrect(part("release"), ["clean", "av"]), false);
});

test("VMware lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "vmware-administration", "take-over-a-vmware-environment")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // DHCP management address, deleting delta files by hand and deleting a big snapshot on a full datastore are wrong.
  assert.equal(isCorrect(part("dhcp"), "c"), false);
  assert.equal(isCorrect(part("space"), "b"), false);
  assert.equal(isCorrect(part("space"), "c"), false);
  // Revert and Delete are different: Revert throws the new work away.
  assert.equal(isCorrect(part("delete"), "b"), false);
  // The recent snapshot is not old, and Remove from Inventory does not free space.
  assert.equal(isCorrect(part("old"), ["sql", "app", "file", "web"]), false);
  assert.equal(isCorrect(part("retire"), "b"), false);

});

test("VLAN lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "vlans", "separate-departments-with-vlans")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Same-switch is not same-VLAN, a trunk is not a voice port, and VLAN 1 is not a place for unused ports.
  assert.equal(isCorrect(part("why"), "b"), false);
  assert.equal(isCorrect(part("voice"), { pc: "dataUntagged", phone: "voiceTagged", mode: "trunk" }), false);
  assert.equal(isCorrect(part("unused"), "a"), false);
  assert.equal(isCorrect(part("wrongports"), ["a", "b", "c", "d", "e"]), false);
  // Saving comes last, not first.
  assert.equal(isCorrect(part("steps"), ["save", "vlan", "range", "access"]), false);
});

test("spanning tree lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "spanning-tree-protocol", "stop-a-network-meltdown")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // The root is the lowest MAC at equal priority, not a core switch by default.
  assert.equal(isCorrect(part("root"), "core1"), false);
  assert.equal(isCorrect(part("root"), "old"), true);
  // Blocking is normal, turning STP off or putting PortFast on a switch link is not protection.
  assert.equal(isCorrect(part("roles"), { g1: "root", g2: "broken", g5: "desg" }), false);
  assert.equal(isCorrect(part("protect"), ["portfast", "bpduguard", "rapid", "stpoff", "pfswitch"]), false);
  assert.equal(isCorrect(part("fixroot"), "b"), false);
  // Re-protecting before removing the cable is the wrong order.
  assert.equal(isCorrect(part("response"), ["protect", "why", "find", "remove"]), false);
});

test("routing lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "routing-fundamentals", "explain-why-traffic-takes-the-wrong-path")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Distance does not override longest prefix match, and OSPF's /16 loses to the /24.
  assert.equal(isCorrect(part("winner"), "a"), false);
  assert.equal(isCorrect(part("ad"), "a"), false);
  assert.equal(isCorrect(part("fix"), "b"), false);
  // Distance comes before metric, but after prefix length.
  assert.equal(isCorrect(part("order"), ["ad", "prefix", "metric", "ecmp"]), false);
  assert.equal(isCorrect(part("dests"), { d1: "static24", d2: "static24", d3: "default", d4: "local" }), false);
  assert.equal(isCorrect(part("connected"), "b"), false);
});

test("VPN lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "vpns", "connect-a-branch-with-a-site-to-site-vpn")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // QM_IDLE means phase 1 is up, so the failure is phase 2 and the traffic rule, not the key.
  assert.equal(isCorrect(part("stage"), "p1"), false);
  assert.equal(isCorrect(part("mismatch"), "key"), false);
  assert.equal(isCorrect(part("fix"), "b"), false);
  assert.equal(isCorrect(part("nat"), "off"), false);
  assert.equal(isCorrect(part("test"), "plain"), false);
  // Reachability first, routing and NAT last.
  assert.equal(isCorrect(part("order"), ["p1", "reach", "p2", "route"]), false);
  assert.equal(isCorrect(part("remote"), ["mfa", "least", "patch", "pool", "pw"]), false);
  assert.equal(isCorrect(part("ikev2"), { np: "dh", ke: "algs", auth: "id", ts: "sel" }), false);
});

test("segmentation lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "segmentation-and-zero-trust", "contain-a-breach-with-segmentation")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  assert.equal(isCorrect(part("why"), "vlan"), false);
  // A broad DMZ-to-inside rule is a common mistake.
  assert.equal(isCorrect(part("dmzrules"), ["web", "app", "jump", "any"]), false);
  assert.equal(isCorrect(part("micro"), "perimeter"), false);
  assert.equal(isCorrect(part("zt"), "vpn"), false);
  assert.equal(isCorrect(part("backup"), "anyany"), false);
  // Enforcing before monitoring is wrong.
  assert.equal(isCorrect(part("order"), ["inventory", "flows", "matrix", "enforce", "logonly", "nmap"]), false);
});

test("Database server lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "database-administration", "set-up-a-database-server-for-an-app")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Mixed mode "just in case" and a named instance claim are not the faults; a domain admin service account is wrong.
  assert.equal(isCorrect(part("install-faults"), ["a", "b", "c", "d"]), false);
  assert.equal(isCorrect(part("svc-accounts"), "b"), false);
  assert.equal(isCorrect(part("svc-accounts"), "d"), false);
  // Opening 1433 to the internet is wrong; db_owner or sysadmin for the app is wrong.
  assert.equal(isCorrect(part("svc-fixes"), ["a", "b", "c", "d"]), false);
  assert.equal(isCorrect(part("vendor-ask"), "b"), false);
  assert.equal(isCorrect(part("vendor-ask"), "c"), false);
  assert.equal(isCorrect(part("access-table"), { "app-grant": "owner", "admins-grant": "sysadmin", "sa-grant": "none" }), false);
  // Simple recovery is not point-in-time; copying files is not a backup; a backup is not proven until it is restored.
  assert.equal(isCorrect(part("recovery"), "b"), false);
  assert.equal(isCorrect(part("backup-steps"), ["take", "schedule", "retention", "verify", "restore"]), false);
  // Scheduled shrinking and nightly full rebuilds are wrong.
  assert.equal(isCorrect(part("maintenance"), ["a", "b", "c", "d", "e"]), false);
});

test("Authentication failure lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "windows-authentication", "trace-an-authentication-failure")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // The correct answers are accepted.
  assert.equal(isCorrect(part("protocol"), "a"), true);
  assert.equal(isCorrect(part("step"), "a"), true);
  assert.equal(isCorrect(part("causes"), { c18: "pw", c25: "skew", c7: "spn" }), true);
  assert.equal(isCorrect(part("ruledout"), ["a", "b", "c", "e"]), true);
  assert.equal(isCorrect(part("order"), ["client", "dc", "acct", "fix", "purge"]), true);
  assert.equal(isCorrect(part("fix"), "a"), true);
  assert.equal(isCorrect(part("confirm"), "a"), true);
  // NTLM guesses, a wrong flow step, ruling out the password change and mixed-up codes are wrong.
  assert.equal(isCorrect(part("protocol"), "d"), false);
  assert.equal(isCorrect(part("step"), "c"), false);
  assert.equal(isCorrect(part("ruledout"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("causes"), { c18: "skew", c25: "pw", c7: "spn" }), false);
  // Fixing before reading the evidence, resetting again and using an IP address are wrong.
  assert.equal(isCorrect(part("order"), ["fix", "client", "dc", "acct", "purge"]), false);
  assert.equal(isCorrect(part("fix"), "b"), false);
  assert.equal(isCorrect(part("fix"), "c"), false);
  assert.equal(isCorrect(part("confirm"), "c"), false);
});

test("cluster quorum lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "software-defined-datacenter-s2d-and-azure-local", "recover-from-lost-cluster-quorum")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Blaming the drives or the mirror, and building the pool instead of adding a witness, are wrong.
  assert.equal(isCorrect(part("why"), "b"), false);
  assert.equal(isCorrect(part("witness"), "b"), false);
  // Synchronous replication over 40 ms, and treating Azure Local as an edition bought once, are wrong.
  assert.equal(isCorrect(part("replica"), "b"), false);
  assert.equal(isCorrect(part("local"), ["a", "b", "c", "d", "e"]), false);
  // Patching the second node while storage is still resyncing is wrong.
  assert.equal(isCorrect(part("resync"), "b"), false);
  assert.equal(isCorrect(part("resync"), "d"), false);
});

test("cloud backup lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "cloud-backup-and-recovery", "protect-servers-with-cloud-backup")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Treating replication as a backup, and turning soft delete off, are wrong.
  assert.equal(isCorrect(part("tool"), "b"), false);
  assert.equal(isCorrect(part("vault"), ["a", "b", "c", "d", "e"]), false);
  // A vault in another region cannot protect the East US VM.
  assert.equal(isCorrect(part("region"), "b"), false);
  // A passphrase in one notebook and an untested backup are wrong.
  assert.equal(isCorrect(part("mars"), ["a", "b", "c", "d", "e", "f"]), false);
  // Replacing backup with Site Recovery is wrong.
  assert.equal(isCorrect(part("asr"), "b"), false);
  // Cleanup before checking the application is the wrong order.
  assert.equal(isCorrect(part("test"), ["net", "start", "cleanup", "check", "record"]), false);
});

test("ATT&CK coverage lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "mitre-attandck-for-defenders", "measure-our-detection-coverage")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Mixing up tactic and technique, and crediting vendor claims, are wrong.
  assert.equal(isCorrect(part("vocab"), { ca: "tech", t1059: "tactic", t1110003: "sub", mfa: "mitigation" }), false);
  assert.equal(isCorrect(part("honest"), ["evidence", "version", "filename", "vendor"]), false);
  // Spraying and guessing are different sub-techniques, and an untested rule is not "good".
  assert.equal(isCorrect(part("mapping"), { r1: "t1110003", r2: "t1110001", r3: "t1059001", r4: "t1003001" }), false);
  assert.equal(isCorrect(part("rating"), { spray: "good", lsass: "none", ps: "partial" }), false);
  // Publishing the detailed map, and picking the costly or irrelevant gaps first, are wrong.
  assert.equal(isCorrect(part("navigator"), ["trace", "scale", "internal", "public"]), false);
  assert.equal(isCorrect(part("gaps"), ["spray", "task", "firmware"]), false);
  assert.equal(isCorrect(part("gaps"), ["spray", "task", "lsass"]), false);
});

test("Endpoint protection lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "endpoint-protection", "configure-and-verify-endpoint-protection")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // A real-time protection fix without checking afterwards, and the wrong scan day, are wrong.
  assert.equal(isCorrect(part("fix-fs"), ["rtp", "update", "status", "verify"]), false);
  assert.equal(isCorrect(part("scan-schedule"), "b"), false);
  // Excluding the same folder everywhere, and enabling tamper protection with Group Policy, are wrong.
  assert.equal(isCorrect(part("exclusions"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("tamper"), ["a", "b", "c", "e"]), false);
  // Closing the ticket after quarantine, or excluding Downloads, is wrong.
  assert.equal(isCorrect(part("respond"), ["a", "b", "c", "d", "f"]), false);
  assert.equal(isCorrect(part("respond"), ["a", "b", "c", "e", "f"]), false);
});

test("Security hardening lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "security-hardening", "harden-a-server-to-a-baseline")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Level 2 on day one, and the wrong profile, are wrong.
  assert.equal(isCorrect(part("choose-baseline"), "c"), false);
  assert.equal(isCorrect(part("choose-baseline"), "b"), false);
  // Applying before backing up or inventory, and measuring before testing, are wrong.
  assert.equal(isCorrect(part("apply"), ["pilot", "inventory", "backup", "test", "measure"]), false);
  // Editing the shared baseline, or saying nothing, is not a valid exception.
  assert.equal(isCorrect(part("exceptions"), ["a", "b", "c", "e"]), false);
  assert.equal(isCorrect(part("exceptions"), ["a", "b", "c", "d"]), false);
  // Putting the member-server baseline on domain controllers is wrong.
  assert.equal(isCorrect(part("rollout"), ["a", "b", "c", "d", "e"]), false);
});

test("Identity security lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "identity-security", "roll-out-mfa-and-conditional-access")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Enforcing before registering, or skipping report-only, is wrong.
  assert.equal(isCorrect(part("enforce-order"), ["report", "week", "review", "on", "register"]), false);
  assert.equal(isCorrect(part("enforce-order"), ["on", "register", "report", "week", "review"]), false);
  // Doubling MFA for legacy clients, or turning policies off, does not close the legacy door.
  assert.equal(isCorrect(part("legacy"), "b"), false);
  assert.equal(isCorrect(part("legacy"), "c"), false);
  // Excluding nobody, or mixing per-user MFA with Conditional Access, is wrong.
  assert.equal(isCorrect(part("policy-set"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("policy-set"), ["a", "b", "c", "d", "f"]), false);
  // Everyone eligible for Global Administrator with maximum time is wrong.
  assert.equal(isCorrect(part("pim"), "b"), false);
  // Blocking medium risk is wrong.
  assert.equal(isCorrect(part("risk"), { "signin-r": "block", "user-r": "pwd", "confirmed-r": "reset" }), false);
  // One account used for routine work, or unmonitored exclusions, is wrong.
  assert.equal(isCorrect(part("breakglass"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("breakglass"), ["a", "b", "c", "d", "f"]), false);
});

test("Incident timeline lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "forensic-timelines-and-reporting", "reconstruct-an-incident-timeline")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Collecting from one machine only, or working on originals, is wrong.
  assert.equal(isCorrect(part("sources"), ["copy", "hash", "window", "alertonly"]), false);
  assert.equal(isCorrect(part("sources"), ["copy", "hash", "open"]), false);
  // Subtracting the offset instead of adding it, and sorting local times, are wrong.
  assert.equal(isCorrect(part("utc"), { logon: "t0121", cmd: "t0829", copy: "t0833" }), false);
  assert.equal(isCorrect(part("order"), ["success", "fails", "lap", "read", "clear", "stop"]), false);
  // Linking events only because they are close in time, and blaming a person, are wrong.
  assert.equal(isCorrect(part("pivot"), "c"), false);
  assert.equal(isCorrect(part("root"), "a"), false);
  // One report for both audiences is wrong.
  assert.equal(isCorrect(part("report"), { ioc: "exec", impact: "exec", evid: "tech", limits: "both" }), false);
});

test("Security auditing lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "security-auditing", "find-out-who-changed-it")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // The session start time is not the time of the change.
  assert.equal(isCorrect(part("who"), "c"), false);
  // Events are linked by Logon ID, not by file name or event number.
  assert.equal(isCorrect(part("correlate"), "b"), false);
  assert.equal(isCorrect(part("correlate"), "c"), false);
  // Naming a culprit and clearing the log are wrong.
  assert.equal(isCorrect(part("report"), ["a", "b", "c", "d", "f"]), false);
  assert.equal(isCorrect(part("report"), ["a", "b", "c", "e", "f"]), false);
  // Turning on the subcategory last, before the backup, is wrong.
  assert.equal(isCorrect(part("turn-on"), ["sub", "rule", "test", "backup"]), false);
});

test("Compliance lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "compliance-management", "prepare-for-a-compliance-assessment")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Checking one server and assuming the rest match is wrong.
  assert.equal(isCorrect(part("scope"), "b"), false);
  // Working the easy Low finding first is wrong.
  assert.equal(isCorrect(part("priority"), ["f4", "f3", "f2", "f1"]), false);
  // Closing a finding before re-checking is wrong.
  assert.equal(isCorrect(part("verify"), ["before", "change", "close", "recheck"]), false);
  // The person who does the fix cannot approve the exception, and a password export is not evidence.
  assert.equal(isCorrect(part("exception"), ["a", "c", "d"]), false);
  assert.equal(isCorrect(part("evidence"), ["a", "b", "c", "d"]), false);
  assert.equal(isCorrect(part("compensating"), ["a", "b", "c", "d"]), false);
});

test("cluster quorum lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "software-defined-datacenter-s2d-and-azure-local", "recover-from-lost-cluster-quorum")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Blaming the drives or the mirror, and building the pool instead of adding a witness, are wrong.
  assert.equal(isCorrect(part("why"), "b"), false);
  assert.equal(isCorrect(part("witness"), "b"), false);
  // Synchronous replication over 40 ms, and treating Azure Local as an edition bought once, are wrong.
  assert.equal(isCorrect(part("replica"), "b"), false);
  assert.equal(isCorrect(part("local"), ["a", "b", "c", "d", "e"]), false);
  // Patching the second node while storage is still resyncing is wrong.
  assert.equal(isCorrect(part("resync"), "b"), false);
  assert.equal(isCorrect(part("resync"), "d"), false);
});

test("Application control lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "application-control", "block-unapproved-software")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // A user-writable path rule, a hash per version and any-publisher are wrong.
  assert.equal(isCorrect(part("rules"), ["a", "b", "c", "d"]), false);
  assert.equal(isCorrect(part("rules"), ["a", "b", "c", "e"]), false);
  assert.equal(isCorrect(part("rules"), ["a", "b", "c", "f"]), false);
  // Turning the policy off or allowing a user-writable path is not an exception process.
  assert.equal(isCorrect(part("exception"), "a"), false);
  assert.equal(isCorrect(part("exception"), "b"), false);
  // Enforcing before auditing is the wrong order.
  assert.equal(isCorrect(part("rollout"), ["build", "enforce", "audit", "review", "widen"]), false);
  // Rules are ignored until the Application Identity service runs.
  assert.equal(isCorrect(part("appid"), "c"), false);
});

test("Vulnerability management lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "vulnerability-management", "run-a-vulnerability-management-cycle")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Opening the firewall to everyone is wrong.
  assert.equal(isCorrect(part("creds"), { "fs01-f": "any", "app02-f": "reg", "db01-f": "unlock" }), false);
  // A personal or Domain Admins account is wrong for scanning.
  assert.equal(isCorrect(part("account"), "b"), false);
  assert.equal(isCorrect(part("account"), "c"), false);
  // Sorting by score alone is wrong.
  assert.equal(isCorrect(part("priority"), { "a-p": "schedule", "b-p": "first", "c-p": "soon" }), false);
  // Hiding a host is not a risk acceptance.
  assert.equal(isCorrect(part("accept"), "c"), false);
  // Closing before the rescan is the wrong order.
  assert.equal(isCorrect(part("order"), ["confirm", "approve", "apply", "close", "rescan"]), false);
  // A rescan with a different policy is not verification.
  assert.equal(isCorrect(part("verify"), "a"), false);
});

test("Group Policy troubleshooting lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "group-policy-troubleshooting", "fix-policies-that-are-not-applying")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Trusting the link view or editing first is wrong.
  assert.equal(isCorrect(part("first"), "d"), false);
  assert.equal(isCorrect(part("first"), "b"), false);
  // The user half is the wrong scope for a computer setting.
  assert.equal(isCorrect(part("scope"), "b"), false);
  // Mixing up the causes is wrong.
  assert.equal(isCorrect(part("causes"), { "pc014-c": "order", "pc031-c": "filter", "pc040-c": "container" }), false);
  // Enforced does not fix missing permissions.
  assert.equal(isCorrect(part("fix"), "b"), false);
  // A 1058 is not fixed by recreating the GPO.
  assert.equal(isCorrect(part("sysvol"), "b"), false);
  // The slow step is the drive map, not the domain controller site.
  assert.equal(isCorrect(part("slow"), "c"), false);
  // Fixing before backing up or documenting before verifying is the wrong order.
  assert.equal(isCorrect(part("order"), ["scope", "compare", "fix", "backup", "verify", "doc"]), false);
  assert.equal(isCorrect(part("order"), ["scope", "compare", "backup", "fix", "doc", "verify"]), false);
  // Closing before replication is confirmed is wrong.
  assert.equal(isCorrect(part("replication"), "c"), false);
});

test("AD attack paths lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "active-directory-attack-paths", "find-and-fix-roastable-service-accounts")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // No failed sign-ins does not mean nobody is guessing.
  assert.equal(isCorrect(part("priority"), "d"), false);
  // More delegation is not a fix.
  assert.equal(isCorrect(part("delegation"), ["a", "b", "c", "d"]), false);
  // A single or back-to-back krbtgt reset is wrong.
  assert.equal(isCorrect(part("krbtgt"), "a"), false);
  assert.equal(isCorrect(part("krbtgt"), "b"), false);
  // Deleting the old account before verifying leaves no way back.
  assert.equal(isCorrect(part("fix"), ["kds", "create", "install", "switch", "verify", "disable"]), false);
  // Working through the long low-risk list is wrong.
  assert.equal(isCorrect(part("path"), "a"), false);
});

test("Event logs lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "windows-event-logs", "find-the-cause-in-the-logs")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Calling a requested restart a crash, and clearing the log, are wrong.
  assert.equal(isCorrect(part("verdict"), "b"), false);
  assert.equal(isCorrect(part("where"), "b"), false);
  // A view filtered to errors only, or to every log, is wrong.
  assert.equal(isCorrect(part("view"), ["a", "b", "c", "e"]), false);
  assert.equal(isCorrect(part("view"), ["a", "b", "c", "d", "f"]), false);
  // Filtering after reading the whole log is the slow way.
  assert.equal(isCorrect(part("query"), "b"), false);
  // Collecting whole logs and expecting old events are wrong.
  assert.equal(isCorrect(part("collect"), ["a", "b", "c", "e"]), false);
});

test("Monitoring lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "enterprise-monitoring", "set-up-monitoring-and-alerts")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Two overlapping tools, or agents under a domain admin account, are wrong.
  assert.equal(isCorrect(part("platform"), "c"), false);
  assert.equal(isCorrect(part("platform"), "d"), false);
  // An alert nobody can act on is wrong.
  assert.equal(isCorrect(part("text"), "b"), false);
  // Testing starts on a safe target, not on a production volume.
  assert.equal(isCorrect(part("test"), ["cause", "target", "confirm", "restore"]), false);
  // Collecting everything and alerts with no action group are wrong.
  assert.equal(isCorrect(part("azure"), ["a", "b", "c", "e"]), false);
  assert.equal(isCorrect(part("azure"), ["a", "b", "c", "d", "f"]), false);
  // 85 percent used is under 15 percent free, not over 85 free.
  assert.equal(isCorrect(part("kql"), "b"), false);
});

test("Entra ID lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "microsoft-entra-id", "set-up-cloud-identity")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Per-user access, Global Administrator for the help desk and a lone phone-based emergency account are wrong.
  assert.equal(isCorrect(part("groups"), "b"), false);
  assert.equal(isCorrect(part("role"), "b"), false);
  assert.equal(isCorrect(part("app"), ["assign", "required", "all"]), false);
  assert.equal(isCorrect(part("app"), ["assign", "test"]), false);
  assert.equal(isCorrect(part("spray"), "b"), false);
  assert.equal(isCorrect(part("breakglass"), ["two", "cloud", "key", "alert", "synced"]), false);
  assert.equal(isCorrect(part("breakglass"), ["two", "cloud", "pim"]), false);
});

test("Azure environment lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "microsoft-azure-fundamentals", "set-up-an-azure-environment")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // One shared resource group is wrong.
  assert.equal(isCorrect(part("groups"), "b"), false);
  // Default region, resource group location and free cross-region traffic are wrong.
  assert.equal(isCorrect(part("region"), ["a", "b", "c", "d", "e", "f"]), false);
  // Reusing the office range and 254 usable addresses are wrong.
  assert.equal(isCorrect(part("vnet"), { "space-v": "a20", "sn1-v": "s1", "usable-v": "u254" }), false);
  // Transitive peering and default-open inbound are wrong.
  assert.equal(isCorrect(part("network"), ["a", "b", "c", "d", "e", "f"]), false);
  // Owner on the whole subscription for individuals is wrong.
  assert.equal(isCorrect(part("rbac"), { "who-c": "five", "role-c": "owner", "scope-c": "subs" }), false);
  assert.equal(isCorrect(part("rbac"), { "who-c": "grp", "role-c": "contrib", "scope-c": "subs" }), false);
  // A budget does not stop spending, and tags are not inherited.
  assert.equal(isCorrect(part("cost"), ["a", "b", "c", "d", "e", "f"]), false);
});

test("Lateral movement lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "identity-threat-detection", "triage-a-lateral-movement-alert")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Calling it benign or a false positive because it is a service account is wrong.
  assert.equal(isCorrect(part("verdict"), "b"), false);
  assert.equal(isCorrect(part("verdict"), "c"), false);
  // Containing before reading the evidence is the wrong order.
  assert.equal(isCorrect(part("contain"), ["disable", "evidence", "classify", "scope", "recover"]), false);
  // "MDI blocks attacks" and "one sensor covers everything" are wrong.
  assert.equal(isCorrect(part("sensor"), ["a", "b", "c", "d", "e", "f"]), false);
  // A password reset alone is not enough.
  assert.equal(isCorrect(part("cloud"), ["a", "b", "c", "d"]), false);
  // A subnet-wide exclusion is not narrow.
  assert.equal(isCorrect(part("tune"), "b"), false);
  assert.equal(isCorrect(part("stages"), { "pth-phase": "cred", "dns-phase": "recon", "dcsync-phase": "dominance" }), false);
});

test("Service desk queue lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "it-service-management", "work-the-service-desk-queue")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Treating everything as an incident, and the cause as a request, is rejected.
  assert.equal(isCorrect(part("classify"), { "t1-type": "incident", "t2-type": "incident", "t4-type": "incident", "t7-type": "request" }), false);
  // Making every ticket high priority is rejected.
  assert.equal(isCorrect(part("priority"), { "t1-p": "p1", "t5-p": "p1", "t7-p": "p1", "t8-p": "p1" }), false);
  // Working in arrival order is rejected.
  assert.equal(isCorrect(part("order"), ["t6", "t1", "t8", "t5"]), false);
  // A password in the ticket and a one-word closure are rejected.
  assert.equal(isCorrect(part("notes"), ["a", "b", "c", "d", "e", "f"]), false);
  assert.equal(isCorrect(part("escalate"), ["a", "b", "c", "d", "f"]), false);
  assert.equal(isCorrect(part("kb"), ["a", "b", "c", "d", "e"]), false);
});

test("Hybrid identity lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "hybrid-identity", "connect-on-premises-ad-to-the-cloud")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Federation, a non-routable suffix, a domain-controller install and syncing everything are wrong.
  assert.equal(isCorrect(part("model"), "c"), false);
  assert.equal(isCorrect(part("upn"), "b"), false);
  assert.equal(isCorrect(part("install"), ["a", "b", "c", "d", "f"]), false);
  assert.equal(isCorrect(part("cloudsync"), "b"), false);
  // A single PTA agent depends on the office link.
  assert.equal(isCorrect(part("signin"), "b"), false);
  // Fixing before reading the error, or confirming before syncing, is the wrong order.
  assert.equal(isCorrect(part("fix"), ["fix", "find", "delta", "confirm"]), false);
  assert.equal(isCorrect(part("fix"), ["find", "fix", "confirm", "delta"]), false);
});

test("Security career lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "cybersecurity-careers-and-certification", "plan-your-first-security-role")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Exam dumps and unchecked prices are wrong.
  assert.equal(isCorrect(part("study"), ["objectives", "official", "practice", "renew", "dumps"]), false);
  // Publishing a real employer's material, or a copied walkthrough, is wrong.
  assert.equal(isCorrect(part("portfolio"), { phish: "sanitise", detect: "include", copy: "include", script: "finish", ticket: "sanitise" }), false);
  // Bluffing and criticising a past employer are wrong.
  assert.equal(isCorrect(part("interview-do"), ["dontknow", "cv", "ask", "research", "bluff"]), false);
  // An entry target must not be CISSP.
  assert.equal(isCorrect(part("cert-choice"), "b"), false);
  assert.equal(isCorrect(part("cert-fit"), { secplus: "senior", cysa: "analyst", cissp: "entry", oscp: "offensive" }), false);
  // The right plan order is accepted.
  assert.equal(isCorrect(part("plan"), ["goals", "sources", "practise", "review"]), true);
});

test("Encryption lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "encryption-and-key-management", "plan-encryption-for-customer-data")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Encryption at rest is not a cure-all, internal traffic still needs TLS, and a key in a repository is exposed.
  assert.equal(isCorrect(part("safe"), "b"), false);
  assert.equal(isCorrect(part("tls"), ["dbtls", "lb", "vpn", "trusted"]), false);
  assert.equal(isCorrect(part("tls"), ["dbtls", "lb", "vpn", "tde"]), false);
  assert.equal(isCorrect(part("keyhome"), "b"), false);
  assert.equal(isCorrect(part("keyhome"), "d"), false);
  assert.equal(isCorrect(part("keyaccess"), ["separate", "mfa", "alert", "wait", "all"]), false);
  assert.equal(isCorrect(part("certs"), ["inventory", "alerts", "acme", "newkey", "selfsigned"]), false);
  assert.equal(isCorrect(part("lifecycle"), ["generate", "store", "use", "retire", "rotate", "destroy"]), false);
});

test("Cloud guardrails lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "cloud-security-posture-and-architecture", "add-guardrails-to-a-new-cloud-landing-zone")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Findings are ranked by context, an SCP grants nothing, Deny comes after Audit, and an external ID is not a shared password.
  assert.equal(isCorrect(part("rank"), "b"), false);
  assert.equal(isCorrect(part("scp"), "b"), false);
  assert.equal(isCorrect(part("rollout"), ["write", "deny", "audit", "review"]), false);
  assert.equal(isCorrect(part("extid"), "c"), false);
  assert.equal(isCorrect(part("gate"), ["fail", "pr", "plan", "drift", "global"]), false);
  assert.equal(isCorrect(part("trustreview"), ["legacy", "shared", "vendor"]), false);
  assert.equal(isCorrect(part("baseline"), ["logs", "idp", "network", "tags", "owner"]), false);
});

test("Forensics lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "digital-forensics-basics", "preserve-evidence-from-a-laptop")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Browsing the original or restarting it destroys evidence.
  assert.equal(isCorrect(part("goal"), "a"), false);
  assert.equal(isCorrect(part("goal"), "c"), false);
  assert.equal(isCorrect(part("authority"), ["who", "what", "privacy", "guess"]), false);
  // Disk before memory is the wrong order of volatility.
  assert.equal(isCorrect(part("volatility"), ["disk", "ram", "net", "cloud"]), false);
  assert.equal(isCorrect(part("scene-actions"), { power: "do", network: "do", usb: "dont", photo: "do" }), false);
  assert.equal(isCorrect(part("custody-gaps"), ["borrow", "seal", "storage"]), false);
  assert.equal(isCorrect(part("plan"), { enc: "live", mem: "trusted", disk: "wb", dest: "suspect" }), false);
  // A match does not prove who did it.
  assert.equal(isCorrect(part("hashcheck"), ["match", "mismatch", "md5", "proof"]), false);
  assert.equal(isCorrect(part("method"), "a"), false);
});


test("Incident response plan lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "the-incident-response-lifecycle", "write-the-incident-response-plan")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Declaring every alert, or waiting for a confirmed theft, is the wrong definition.
  assert.equal(isCorrect(part("definition"), "a"), false);
  assert.equal(isCorrect(part("definition"), "c"), false);
  // Spam from a phished mailbox is an incident, not just an event to watch.
  assert.equal(isCorrect(part("triage"), { block: "watch", spam: "watch", login: "watch", laptop: "declare" }), false);
  // Lessons learned is last, not first.
  assert.equal(isCorrect(part("lifecycle"), ["detect", "prep", "contain", "post"]), false);
  // Listing the managing director is not a plan problem; a missing out-of-hours legal contact is.
  assert.equal(isCorrect(part("outline-fixes"), ["backup", "offline", "oob", "legal", "title"]), false);
  assert.equal(isCorrect(part("outline-fixes"), ["backup", "offline"]), false);
  // Over-rating and under-rating the spreading ransomware are both wrong, and so is waiting 30 days.
  assert.equal(isCorrect(part("severity"), { click: "low", ws: "medium", admin: "high", ransom: "high" }), false);
  assert.equal(isCorrect(part("clock"), "b"), false);
  // Rev. 3 does not make the lifecycle wrong.
  assert.equal(isCorrect(part("framework"), ["cite", "map", "govern", "improve", "rewrite"]), false);
});

test("Hybrid identity lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "hybrid-identity-design-and-authentication", "move-off-ad-fs")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Staying federated, a single PTA agent, certificate trust and converting only one domain are wrong.
  assert.equal(isCorrect(part("method"), "b"), false);
  assert.equal(isCorrect(part("method"), "c"), false);
  assert.equal(isCorrect(part("prereq"), ["phs", "only-corp", "document"]), false);
  assert.equal(isCorrect(part("prereq"), ["phs", "both", "document", "single"]), false);
  assert.equal(isCorrect(part("hello"), "b"), false);
  assert.equal(isCorrect(part("join"), "b"), false);
  assert.equal(isCorrect(part("authority"), { "synced-user-cell": "cloud", "cloud-user-cell": "cloud", "writeback-cell": "onprem" }), false);
});

test("Microsoft 365 lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "microsoft-365-administration", "onboard-a-team-to-microsoft-365")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Buying seats for a usage-location error, assigning all six with two seats free and handing out Global Administrator are wrong.
  assert.equal(isCorrect(part("licence"), "b"), false);
  assert.equal(isCorrect(part("seats"), "b"), false);
  assert.equal(isCorrect(part("lead"), "b"), false);
  assert.equal(isCorrect(part("lead"), "c"), false);
  assert.equal(isCorrect(part("health"), "d"), false);
  // Licensing before the usage location is set is the wrong order.
  assert.equal(isCorrect(part("joiner"), ["create", "licence", "location", "groups", "mfa", "handover"]), false);
});

test("Recovery plan lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "business-continuity-and-disaster-recovery", "write-a-recovery-plan-for-one-system")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Mixing up RTO and RPO, and a backup job treated as proof, are wrong.
  assert.equal(isCorrect(part("bia"), { mtd: "3d", rto: "30m", rpo: "12h" }), false);
  assert.equal(isCorrect(part("gaps"), ["rpo", "rto", "room", "ok"]), false);
  assert.equal(isCorrect(part("gaps"), ["rpo", "rto", "room", "mtd"]), false);
  // A hot site for a 12-hour RTO, a cold site and backup alone are wrong.
  assert.equal(isCorrect(part("strategy"), "b"), false);
  assert.equal(isCorrect(part("strategy"), "c"), false);
  assert.equal(isCorrect(part("strategy"), "d"), false);
  // Replication as backup, and the standby in the same room, are faults.
  assert.equal(isCorrect(part("faults"), ["place", "backup", "later", "warm"]), false);
  assert.equal(isCorrect(part("faults"), ["place", "later"]), false);
  // Removing the quick start is not a fix.
  assert.equal(isCorrect(part("draft"), ["single", "vague", "secret", "verify", "quick"]), false);
  // Restoring before the intruder is removed, and verifying last, are wrong.
  assert.equal(isCorrect(part("order"), ["activate", "deps", "restore", "contain", "verify", "return", "review"]), false);
  assert.equal(isCorrect(part("order"), ["activate", "contain", "deps", "restore", "return", "verify", "review"]), false);
  // A passing backup job is not a test, and findings left unfixed are wrong.
  assert.equal(isCorrect(part("followup"), ["record", "list", "retest", "evidence", "pass"]), false);
  assert.equal(isCorrect(part("followup"), ["record", "file"]), false);
  assert.equal(isCorrect(part("tests"), { read: "tabletop", table: "readthrough", rest: "restore", full: "interruption" }), false);
});

test("device hardening lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "secure-network-device-management", "harden-the-network-devices")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  assert.equal(isCorrect(part("findings"), ["enable", "snmp", "http", "vty", "ssh"]), false);
  assert.equal(isCorrect(part("type7"), "strong"), false);
  // Testing in a second session comes before closing the first.
  assert.equal(isCorrect(part("aaa"), ["local", "servers", "authn", "save", "second"]), false);
  assert.equal(isCorrect(part("telnetopen"), "ssh"), false);
  assert.equal(isCorrect(part("copp"), "enforce"), false);
  // grep -L lists the files that do not contain the pattern.
  assert.equal(isCorrect(part("grep"), "L"), false);
  assert.equal(isCorrect(part("exception"), "hide"), false);
});

test("Privileged access lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "privileged-access-management", "control-administrator-access")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Service accounts are in scope, a shared spreadsheet is not a vault, and the break-glass password never lives in the vault.
  assert.equal(isCorrect(part("risks"), ["leaver", "shared", "daily", "nonhuman"]), false);
  assert.equal(isCorrect(part("vault"), "b"), false);
  assert.equal(isCorrect(part("vault"), "d"), false);
  assert.equal(isCorrect(part("adminrules"), ["nomail", "mfa", "password", "where", "same"]), false);
  assert.equal(isCorrect(part("where"), "b"), false);
  assert.equal(isCorrect(part("steps"), ["confirm", "retrieve", "use", "review", "rotate"]), false);
});

test("MPLS circuit lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "mpls-and-provider-networks", "troubleshoot-a-carrier-mpls-circuit")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  assert.equal(isCorrect(part("established"), "ping"), false);
  assert.equal(isCorrect(part("why"), "as"), false);
  // The /16 through Null0 would be announced and then filtered by the provider.
  assert.equal(isCorrect(part("fix"), "null"), false);
  assert.equal(isCorrect(part("trace"), "loss"), false);
  assert.equal(isCorrect(part("ticket"), ["id", "cmds", "adv", "down"]), false);
  assert.equal(isCorrect(part("order"), ["ping", "layer", "bgp", "advert", "ticket"]), false);
});

test("performance monitoring lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "performance-monitoring", "diagnose-a-slow-server")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Sampling everything every second, or watching only the CPU, is wrong.
  assert.equal(isCorrect(part("counters"), ["cpu", "mem", "disk", "net", "all"]), false);
  assert.equal(isCorrect(part("counters"), ["one"]), false);
  // One-second sampling for days and an expiring personal account are wrong.
  assert.equal(isCorrect(part("dcs-setup"), ["interval", "size", "drive", "schedule", "second", "user"]), false);
  // Reading CPU as abnormal because it is the usual suspect is wrong.
  assert.equal(isCorrect(part("baseline-compare"), { "cpu-v": "abnormal", "mem-v": "normal", "disk-v": "abnormal", "net-v": "normal" }), false);
  // Blaming CPU, and buying hardware before proving the cause, are wrong.
  assert.equal(isCorrect(part("bottleneck"), "b"), false);
  assert.equal(isCorrect(part("fix"), ["record", "measure", "change", "prove"]), false);
});

test("malware triage lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "malware-triage-and-safe-analysis", "triage-a-suspicious-attachment")!;
  assert.ok(project);
  assert.equal(project.ticket.id, "INC-4058");
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Every lesson in the module is covered.
  assert.deepEqual([...new Set(project.parts.map((item) => item.lesson))].sort(), [1, 2, 3, 4, 5, 6]);
  // The correct answers are accepted.
  assert.equal(isCorrect(part("lab"), ["vm", "sharing", "network", "archive", "forward"]), true);
  assert.equal(isCorrect(part("reputation"), "a"), true);
  assert.equal(isCorrect(part("packed"), "a"), true);
  assert.equal(isCorrect(part("quiet"), "a"), true);
  assert.equal(isCorrect(part("yara"), "b"), true);
  // A quick look on a connected laptop, a shared folder and the corporate network are wrong.
  assert.equal(isCorrect(part("lab"), ["vm", "sharing", "network", "archive", "forward", "laptop"]), false);
  assert.equal(isCorrect(part("lab"), ["vm", "sharing", "network", "archive", "forward", "folder"]), false);
  assert.equal(isCorrect(part("lab"), ["vm", "sharing", "archive", "forward", "corp"]), false);
  // Believing the extension and the name is wrong.
  assert.equal(isCorrect(part("filetype"), { a: "pdf", b: "zip", c: "double" }), false);
  assert.equal(isCorrect(part("filetype"), { a: "exe", b: "text", c: "pdf" }), false);
  // No result is not safe, uploading to a public service breaks policy, and nobody is asked to open it.
  assert.equal(isCorrect(part("reputation"), "b"), false);
  assert.equal(isCorrect(part("reputation"), "c"), false);
  assert.equal(isCorrect(part("reputation"), "d"), false);
  // Metadata is not proof of authorship and one string is not a verdict.
  assert.equal(isCorrect(part("strings"), ["domain", "path", "enc", "author"]), false);
  assert.equal(isCorrect(part("strings"), ["domain", "verdict"]), false);
  // A packed file with no strings is not clean, and a quiet sandbox does not prove a file harmless.
  assert.equal(isCorrect(part("packed"), "b"), false);
  assert.equal(isCorrect(part("packed"), "d"), false);
  assert.equal(isCorrect(part("quiet"), "b"), false);
  assert.equal(isCorrect(part("quiet"), "c"), false);
  // The score is not the story, and the metadata does not name the author.
  assert.equal(isCorrect(part("sandbox"), { tree: "parent", run: "persist", net: "ioc", score: "author" }), false);
  assert.equal(isCorrect(part("sandbox"), { tree: "persist", run: "parent", net: "ioc", score: "start" }), false);
  // A raw dump, every string as an indicator, and blocking only the hash are wrong.
  assert.equal(isCorrect(part("report"), ["block", "search", "iocs", "unsure", "opened", "raw"]), false);
  assert.equal(isCorrect(part("report"), ["block", "search", "iocs", "unsure", "opened", "all"]), false);
  assert.equal(isCorrect(part("report"), ["done"]), false);
  // A common string or an exact-sample rule is wrong, and deploying before testing clean files is wrong.
  assert.equal(isCorrect(part("yara"), "a"), false);
  assert.equal(isCorrect(part("yara"), "c"), false);
  assert.equal(isCorrect(part("deploy"), ["alert", "original", "variants", "clean", "block"]), false);
  assert.equal(isCorrect(part("deploy"), ["original", "variants", "alert", "clean", "block"]), false);
});

test("malware triage lab: progress survives a reload", () => {
  const project = findScenarioProject("cybersecurity", "malware-triage-and-safe-analysis", "triage-a-suspicious-attachment")!;
  const early = project.parts.slice(0, 4);
  let state = solveAll({ ...project, parts: early });
  state = setAnswer(state, "packed", "b");
  state = checkPart(project, state, "packed");
  const loaded = parseScenario(serializeScenario(state))!;
  assert.deepEqual(loaded, state);
  assert.equal(solvedCount(project, loaded), 4);
  assert.equal(loaded.wrong["packed"], true);
  assert.equal(isProjectComplete(project, solveAll(project, loaded)), true);
});

test("Autopilot lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "windows-autopilot", "ship-laptops-straight-to-new-hires")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Imaging, or deleting from Intune, is not registration.
  assert.equal(isCorrect(part("register"), "c"), false);
  assert.equal(isCorrect(part("register"), "d"), false);
  // A blank product ID and a group tag are fine, so selecting them is wrong.
  assert.equal(isCorrect(part("csv"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("csv"), ["a", "b", "c", "d", "f"]), false);
  // Self-driving, hybrid join and administrator are wrong for home workers.
  assert.equal(isCorrect(part("profile"), { "mode-s": "sd", "join-s": "entra", "acct-s": "std" }), false);
  assert.equal(isCorrect(part("profile"), { "mode-s": "ud", "join-s": "hybrid", "acct-s": "std" }), false);
  assert.equal(isCorrect(part("profile"), { "mode-s": "ud", "join-s": "entra", "acct-s": "admin" }), false);
  // Blocking on every app, or on an Available app, is wrong.
  assert.equal(isCorrect(part("esp"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("esp"), ["a", "b", "c", "d", "f"]), false);
  // Reimaging at the first error, and retrying blindly, are wrong.
  assert.equal(isCorrect(part("brand"), "b"), false);
  assert.equal(isCorrect(part("brand"), "c"), false);
});

test("Network troubleshooting lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "advanced-network-troubleshooting", "solve-an-intermittent-network-problem")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Blaming DNS, a missing route, hardware or a restart workaround is wrong; so is documenting only 'fixed'.
  assert.equal(isCorrect(part("dns"), "dns-bad"), false);
  assert.equal(isCorrect(part("routing"), ["gw", "route", "trace", "stars"]), false);
  assert.equal(isCorrect(part("routing"), ["ping"]), false);
  assert.equal(isCorrect(part("cause"), "cable"), false);
  assert.equal(isCorrect(part("fix"), ["exclude", "renew", "restart"]), false);
  assert.equal(isCorrect(part("fix"), ["restart"]), false);
  assert.equal(isCorrect(part("document"), ["symptom", "tests", "cause", "follow", "fixed"]), false);
  assert.equal(isCorrect(part("document"), ["fixed"]), false);
});

test("risk register lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "risk-assessment-and-management", "build-a-risk-register")!;
  assert.ok(project);
  assert.equal(project.parts.length, 10);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Calling a vulnerability a risk, and listing only servers or letting security value assets alone, are wrong.
  assert.equal(isCorrect(part("terms"), { records: "asset", crews: "threat", nomfa: "risk", chance: "vuln", after: "residual" }), false);
  assert.equal(isCorrect(part("inventory"), ["all", "owner", "evidence", "servers"]), false);
  assert.equal(isCorrect(part("inventory"), ["all", "owner", "evidence", "secalone"]), false);
  // A scanner finding, a threat or an asset alone is not a risk scenario.
  assert.equal(isCorrect(part("scenario"), "a"), false);
  assert.equal(isCorrect(part("scenario"), "b"), false);
  // Adding instead of multiplying, and a wrong band, are wrong.
  assert.equal(isCorrect(part("score"), { s01s: "p8", s01b: "high", s02s: "p16", s02b: "high", s03s: "p6", s03b: "medium", s04s: "p2", s04b: "low" }), false);
  assert.equal(isCorrect(part("score"), { s01s: "p15", s01b: "critical", s02s: "p16", s02b: "high", s03s: "p6", s03b: "medium", s04s: "p2", s04b: "low" }), false);
  // Using the asset value instead of the SLE, and buying the control on that number, are wrong.
  assert.equal(isCorrect(part("ale"), "b"), false);
  assert.equal(isCorrect(part("ale"), "c"), false);
  // Insurance is transfer, not reduce, and accepting by silence or closing a risk after buying insurance are wrong.
  assert.equal(isCorrect(part("treat"), { mfa: "reduce", ftp: "avoid", printer: "accept", insure: "reduce" }), false);
  assert.equal(isCorrect(part("decisions"), ["record", "options", "residual", "review", "quiet"]), false);
  assert.equal(isCorrect(part("decisions"), ["record", "options", "residual", "review", "insured"]), false);
  // A register built once, shared widely, and a full dump or recommendation-free pack for the board, are wrong.
  assert.equal(isCorrect(part("register"), ["fields", "current", "links", "access", "once"]), false);
  assert.equal(isCorrect(part("register"), ["fields", "current", "links", "access", "wide"]), false);
  assert.equal(isCorrect(part("board"), "b"), false);
  assert.equal(isCorrect(part("board"), "d"), false);
});

test("Compliance audit lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "compliance-and-regulations", "prepare-for-a-compliance-audit")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Believing a pass means secure, and starting the 72-hour clock at the end, are wrong.
  assert.equal(isCorrect(part("notsecure"), "a"), false);
  assert.equal(isCorrect(part("gdpr"), { clock: "h72", start: "end", map: "ropa" }), false);
  // Treating PCI DSS as a law, or keeping card data just in case, is wrong.
  assert.equal(isCorrect(part("pci"), ["any", "scope", "cvv", "law"]), false);
  assert.equal(isCorrect(part("pci"), ["any", "scope", "cvv", "justincase"]), false);
  // Calling SOC 2 a certification, or writing it ourselves, is wrong.
  assert.equal(isCorrect(part("soc2"), "a"), false);
  assert.equal(isCorrect(part("soc2"), "d"), false);
  // Back-dated approvals and undated screenshots are not evidence.
  assert.equal(isCorrect(part("evidence"), ["export", "tickets", "folder", "backdate"]), false);
  assert.equal(isCorrect(part("evidence"), ["export", "tickets", "shot"]), false);
  // Calling a 90-day log retention "met" hides a gap.
  assert.equal(isCorrect(part("gaps"), { access: "noevid", retention: "ok", training: "partial", card: "ok" }), false);
});

test("Board reporting lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "security-communication-and-reporting", "report-security-to-the-board")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // One report for every audience is wrong.
  assert.equal(isCorrect(part("audience"), { v1: "tech", v2: "manager", v3: "board" }), false);
  // A raw activity count is not one of the five measures.
  assert.equal(isCorrect(part("metrics"), ["mfa", "patch", "crit", "contain", "blocked"]), false);
  assert.equal(isCorrect(part("metrics"), ["mfa", "patch", "crit", "contain", "restore", "blocked"]), false);
  // Hiding the worst group or changing the definition is wrong.
  assert.equal(isCorrect(part("honest"), "b"), false);
  assert.equal(isCorrect(part("honest"), "d"), false);
  // Every chart, and a misleading axis, are wrong.
  assert.equal(isCorrect(part("dash"), ["target", "trend", "words", "all"]), false);
  assert.equal(isCorrect(part("dash"), ["target", "trend", "axis"]), false);
  // Claiming "fully secure", jargon and blaming a person are wrong.
  assert.equal(isCorrect(part("summary"), "a"), false);
  assert.equal(isCorrect(part("summary"), "c"), false);
  assert.equal(isCorrect(part("summary"), "d"), false);
  // Answering "yes" or guessing is wrong.
  assert.equal(isCorrect(part("qa"), { secure: "yes", mfa100: "legacy", compare: "unknown" }), false);
  assert.equal(isCorrect(part("qa"), { secure: "measure", mfa100: "legacy", compare: "guess" }), false);
  // Telling the story in time order, with the decision last, is wrong.
  assert.equal(isCorrect(part("exec"), ["head", "known", "impact", "done", "decide", "legal", "next"]), false);
});

test("Security roadmap lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "security-program-leadership-and-metrics", "build-a-three-year-security-roadmap")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Automating before the process exists, and tuning before logging, are wrong.
  assert.equal(isCorrect(part("sequence"), { mfa: "quick", logging: "foundation", detect: "foundation", soar: "quick" }), false);
  // Rating a never-tested plan as managed is wrong.
  assert.equal(isCorrect(part("ratings"), { "r-log": "managed", "r-ir": "managed", "r-vendor": "adhoc" }), false);
  // Invented statistics and fear in the business case are wrong.
  assert.equal(isCorrect(part("case"), ["problem", "costs", "assump", "benefit", "stat"]), false);
  // Asking the team to endure it, and counting tools bought, are wrong.
  assert.equal(isCorrect(part("oncall"), ["tune", "rota", "handover", "review", "endure"]), false);
  assert.equal(isCorrect(part("metrics"), ["coverage", "speed", "hygiene", "incidents", "tools"]), false);
  // Arguing with the audit finding is wrong.
  assert.equal(isCorrect(part("audit"), "b"), false);
  // The right order of work is accepted.
  assert.equal(isCorrect(part("build-steps"), ["inputs", "sequence", "owner", "review"]), true);
});

test("Network monitoring lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "network-monitoring", "set-up-monitoring-before-the-next-outage")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Ping alone, and collecting everything, are not a monitoring set.
  assert.equal(isCorrect(part("checks"), ["ping"]), false);
  assert.equal(isCorrect(part("checks"), ["ping", "util", "errors", "dns", "syslog", "everything"]), false);
  // Keeping the RW community or v2c is wrong.
  assert.equal(isCorrect(part("snmp-fix"), ["v3", "communities", "readonly", "acl", "rw"]), false);
  assert.equal(isCorrect(part("snmp-fix"), ["v2c"]), false);
  // An instant threshold with no duration or hysteresis is wrong.
  assert.equal(isCorrect(part("threshold"), "c"), false);
  // A redundant power supply is not a page, and a capacity forecast is a ticket.
  assert.equal(isCorrect(part("route"), { internet: "page", psu: "page", behind: "suppress", forecast: "ticket" }), false);
  // Planning on the physical limit is wrong.
  assert.equal(isCorrect(part("capacity"), "c"), false);
  assert.equal(isCorrect(part("capacity"), "a"), false);});

test("well-architected review lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cloud-administration", "well-architected-design", "review-an-existing-architecture")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // A bigger single VM or an unrequested second region is not the reliability fix.
  assert.equal(isCorrect(part("reliability"), ["zones", "db", "restore", "autoscale", "bigger"]), false);
  assert.equal(isCorrect(part("reliability"), ["zones", "db", "restore", "autoscale", "tworegions"]), false);
  // Renaming the admin account and trusting the provider are not security fixes.
  assert.equal(isCorrect(part("security"), ["ips", "segment", "kv", "mfa", "rename"]), false);
  // Cutting backups to save money is not an allowed saving.
  assert.equal(isCorrect(part("cost"), "b"), false);
  // Rebuilding everything first is not the highest priority.
  assert.equal(isCorrect(part("priority"), ["iac", "ips", "db", "zones", "devshut"]), false);
});

test("Vendor assessment lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "third-party-and-vendor-risk", "assess-a-new-vendor")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Believing a big name is secure is wrong.
  assert.equal(isCorrect(part("why"), "c"), false);
  // Accepting yes answers without evidence is wrong.
  assert.equal(isCorrect(part("claims"), ["soc", "enc"]), false);
  // A report for the wrong product is a problem; Type II is not weaker.
  assert.equal(isCorrect(part("report"), ["scope", "period", "exceptions", "type"]), false);
  // Approving outright is wrong.
  assert.equal(isCorrect(part("decision"), "b"), false);
  // Vague clauses are wrong.
  assert.equal(isCorrect(part("clauses"), ["dpa", "breach", "sub", "exit", "vague"]), false);
  // Accepting the shared account, standing VPN and permanent admin is wrong.
  assert.equal(isCorrect(part("access"), { "a-account": "accept", "a-vpn": "accept", "a-rights": "accept" }), false);
  assert.equal(isCorrect(part("watch"), ["siem", "alerts", "oauth", "none"]), false);
  // The right offboarding order is accepted.
  assert.equal(isCorrect(part("offboard"), ["accounts", "export", "delete", "inventory"]), true);
  assert.equal(isCorrect(part("offboard"), ["inventory", "delete", "accounts", "export"]), false);
});

test("Monday outage lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "enterprise-troubleshooting", "resolve-the-monday-morning-outage")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Separate tickets, a restart of the file server, and blaming a person are not the way.
  assert.equal(isCorrect(part("shared"), "b"), false);
  assert.equal(isCorrect(part("shared"), "c"), false);
  assert.equal(isCorrect(part("symptoms"), { "zone-t": "cascade", "drive-t": "primary", "intra-t": "cascade" }), false);
  assert.equal(isCorrect(part("root"), ["a", "b", "c", "d"]), false);
  // Telling the business before verifying from the user's side is the wrong order.
  assert.equal(isCorrect(part("restore"), ["restore", "confirm", "notify", "verify", "record"]), false);
  assert.equal(isCorrect(part("escalate"), "b"), false);
  assert.equal(isCorrect(part("postmortem"), ["a", "b", "c", "e"]), false);
});


test("Architecture review lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cybersecurity", "security-architecture-and-zero-trust-design", "review-an-architecture-design")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Vague feedback, and a VPN with MFA called zero trust, are wrong.
  assert.equal(isCorrect(part("decision"), "c"), false);
  assert.equal(isCorrect(part("zt"), ["verify", "breach", "approach", "vpn"]), false);
  // Checking a flow that crosses no boundary first is not required, and missing flows are wrong.
  assert.equal(isCorrect(part("boundary"), ["f1", "f3", "f4", "f2"]), false);
  assert.equal(isCorrect(part("boundary"), ["f1"]), false);
  // Silent risk acceptance is wrong.
  assert.equal(isCorrect(part("tradeoff"), ["comp", "exception", "adr", "silent"]), false);
  // Keeping the flat VPN, and failing open, are wrong.
  assert.equal(isCorrect(part("remote"), "b"), false);
  assert.equal(isCorrect(part("failclosed"), ["tenant", "closed", "logs", "open"]), false);
  // A tool tied to no threat is wrong; the right STRIDE mapping is accepted.
  assert.equal(isCorrect(part("controls"), { "c-login": "tool", "c-admin": "named", "c-link": "expire", "c-key": "vault" }), false);
  assert.equal(isCorrect(part("stride"), { t1: "s", t2: "t", t3: "r", t4: "i", t5: "e" }), true);
});

test("cloud incident response lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cloud-administration", "cloud-incident-response", "respond-to-a-compromised-vm")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Deleting the VM or restarting it first destroys evidence.
  assert.equal(isCorrect(part("contain"), "b"), false);
  assert.equal(isCorrect(part("contain"), "c"), false);
  // Rebuilding before snapshots and browsing the original are not evidence handling.
  assert.equal(isCorrect(part("evidence"), ["snap", "store", "hash", "copy", "browse"]), false);
  // A password reset alone is not containment of the identity.
  assert.equal(isCorrect(part("identity"), ["rotate", "roles", "revoke", "persist", "passwordonly"]), false);
  // Blaming a person is not a good action item.
  assert.equal(isCorrect(part("action"), "c"), false);
});

test("Risky upgrade lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "change-management", "plan-a-risky-server-upgrade")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // A server upgrade is not a standard change, and "after the fact" requests are not requests.
  assert.equal(isCorrect(part("type"), "b"), false);
  assert.equal(isCorrect(part("type"), "c"), false);
  assert.equal(isCorrect(part("request"), ["a", "b", "c", "d", "e"]), false);
  // Marking the risk low to avoid review is wrong.
  assert.equal(isCorrect(part("risk"), { "impact-l": "high", "like-l": "medium", "overall-l": "low" }), false);
  assert.equal(isCorrect(part("reduce"), ["a", "b", "c", "d", "e"]), false);
  // A corridor go-ahead or self-approval is not approval.
  assert.equal(isCorrect(part("board"), "b"), false);
  assert.equal(isCorrect(part("board"), "d"), false);
  // Rolling back before the decision to roll back is the wrong order.
  assert.equal(isCorrect(part("rollback"), ["stop", "announce", "restore", "verify", "update"]), false);
});


test("migration wave lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("cloud-administration", "cloud-migration-strategies", "plan-the-first-migration-wave")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Starting without a landing zone is not acceptable.
  assert.equal(isCorrect(part("landing"), "b"), false);
  // Putting the critical order system in the pilot wave is rejected.
  assert.equal(isCorrect(part("wave"), ["test", "build", "docs", "intra", "app"]), false);
  assert.equal(isCorrect(part("wave"), ["test", "build", "docs", "intra", "report", "sql"]), false);
  // Splitting dependent servers across waves is rejected.
  assert.equal(isCorrect(part("dependency"), "b"), false);
  // Deleting the source or calling a running VM a success removes the way back.
  assert.equal(isCorrect(part("rollback"), ["keep", "decision", "accept", "copyback", "delete"]), false);
  // Copying 30 TB over the shared link is not the plan.
  assert.equal(isCorrect(part("data"), { orders: "online", reporting: "offline", archive: "network" }), false);
});

test("Server build automation lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "infrastructure-automation", "automate-server-builds")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Automating everything at once and automating what nobody understands are rejected.
  assert.equal(isCorrect(part("strategy"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("draftfix"), ["a", "b", "c", "d"]), false);
  // Silent failures and untested bulk changes are not "at scale".
  assert.equal(isCorrect(part("scale"), "c"), false);
  assert.equal(isCorrect(part("scale"), "d"), false);
  assert.equal(isCorrect(part("pwsh"), { "keep-u": "session", "preview-u": "whatif", "stop-u": "silent" }), false);
  // Plain-text passwords and win_shell everywhere are rejected.
  assert.equal(isCorrect(part("ansible"), ["a", "b", "c", "d", "e"]), false);
  // Merging before review is the wrong order.
  assert.equal(isCorrect(part("git"), ["branch", "edit", "commit", "merge", "pr"]), false);
  assert.equal(isCorrect(part("drift"), "b"), false);
});


test("AD CS security lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "ad-cs-security", "close-a-certificate-template-hole")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Deleting the template the intranet needs, or leaving the open one, is wrong.
  assert.equal(isCorrect(part("rank"), { "web-a": "unpublish", "legacy-a": "unpublish", "user-a": "leave" }), false);
  assert.equal(isCorrect(part("rank"), { "web-a": "fix", "legacy-a": "leave", "user-a": "leave" }), false);
  // Giving a broad group write permission on a template, or unticking the name setting, is wrong.
  assert.equal(isCorrect(part("web-fix"), ["a", "b", "c", "e"]), false);
  assert.equal(isCorrect(part("web-fix"), ["a", "b", "c", "d"]), false);
  // Enforcing strong mapping straight away, and trusting a clean scan, are wrong.
  assert.equal(isCorrect(part("strong-mapping"), ["a", "b", "c", "d"]), false);
  assert.equal(isCorrect(part("verify"), ["a", "b", "c", "d"]), false);
});

test("Centralized logging lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "centralized-logging", "centralize-logs-from-every-server")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Per-server lists, forwarding everything, no Sysmon configuration and a 7-day-for-everything policy are wrong.
  assert.equal(isCorrect(part("wef-type"), "collector"), false);
  assert.equal(isCorrect(part("wef-fix"), ["readers", "query", "all"]), false);
  assert.equal(isCorrect(part("wef-fix"), ["query"]), false);
  assert.equal(isCorrect(part("sysmon-config"), "none"), false);
  assert.equal(isCorrect(part("siem-design"), "all"), false);
  assert.equal(isCorrect(part("search"), "fail"), false);
  assert.equal(isCorrect(part("retention"), ["size", "index", "delete", "test", "same"]), false);
  assert.equal(isCorrect(part("retention"), ["default"]), false);
});

test("Storage lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "storage-troubleshooting", "rescue-a-failing-data-volume")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Repairing before copying, running chkdsk /r on a failing disk and deleting data are wrong.
  assert.equal(isCorrect(part("first"), "chkdsk"), false);
  assert.equal(isCorrect(part("first"), "delete"), false);
  assert.equal(isCorrect(part("capacity"), ["rotate", "owner", "alert", "winsxs"]), false);
  assert.equal(isCorrect(part("capacity"), ["ledgers"]), false);
  assert.equal(isCorrect(part("chkdsk-r"), "yes"), false);
  assert.equal(isCorrect(part("replace"), "smart"), false);
  assert.equal(isCorrect(part("recover"), ["versions", "robocopy", "verify", "install"]), false);
  assert.equal(isCorrect(part("recover"), ["heroic"]), false);
  assert.equal(isCorrect(part("perf"), "buy"), false);
});

console.log(`scenario: ${passed} tests passed`);

test("Incident response lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "incident-response", "respond-to-a-compromised-server")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Containment is not part of preparation.
  assert.equal(isCorrect(part("phases"), { "plan-p": "prep", "triage-p": "detect", "stop-p": "prep", "review-p": "post" }), false);
  // Logs are the last thing to collect, not the first.
  assert.equal(isCorrect(part("volatility"), ["logs", "disk", "network", "memory"]), false);
  // Rebooting and writing to the compromised disk destroy evidence.
  assert.equal(isCorrect(part("handling"), ["share", "evtx", "hash", "others", "reboot"]), false);
  assert.equal(isCorrect(part("handling"), ["share", "evtx", "hash", "others", "install"]), false);
  // Powering off loses memory; a password reset alone leaves the sessions open.
  assert.equal(isCorrect(part("contain"), "a"), false);
  assert.equal(isCorrect(part("contain"), "b"), false);
  assert.equal(isCorrect(part("contain"), "d"), false);
  // Genuine software entries are not persistence.
  assert.equal(isCorrect(part("persistence"), ["task", "admin", "wmi", "veeam", "onedrive"]), false);
  // The newest backup is after the compromise.
  assert.equal(isCorrect(part("restore"), "a"), false);
  assert.equal(isCorrect(part("restore"), "b"), false);
  // Reconnecting before verifying, or restoring before rebuilding, is wrong.
  assert.equal(isCorrect(part("recovery"), ["restore", "rebuild", "verify", "reconnect", "reenable"]), false);
  assert.equal(isCorrect(part("recovery"), ["rebuild", "restore", "reconnect", "verify", "reenable"]), false);
  // The root cause is not a recommendation.
  assert.equal(isCorrect(part("report"), { "t-s": "timeline", "r-s": "recs", "i-s": "scope", "f-s": "rootcause" }), false);
});

test("Lock down Domain Admins lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "privileged-access-and-enterprise-access-model", "lock-down-domain-admins")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // The sync server is control plane, and the database is not.
  assert.equal(isCorrect(part("planes"), { "dc-p": "control", "sync-p": "workload", "mgmt-p": "management", "sql-p": "workload" }), false);
  // Renaming or grouping the one account does not separate everyday and admin use.
  assert.equal(isCorrect(part("accounts"), "c"), false);
  assert.equal(isCorrect(part("accounts"), "d"), false);
  // A shortcut, a PAW hosted on the everyday workstation and email on the PAW are rejected.
  assert.equal(isCorrect(part("paw"), ["dedicated", "harden", "logon", "jump", "mail"]), false);
  assert.equal(isCorrect(part("paw"), ["dedicated", "harden", "shortcut", "vm"]), false);
  // Permanent plus day-long eligibility is standing access; Protected Users is not just-in-time.
  assert.equal(isCorrect(part("jit"), "a"), false);
  assert.equal(isCorrect(part("jit"), "d"), false);
  // Service and computer accounts must not go into Protected Users.
  assert.equal(isCorrect(part("protected"), { "adm-d": "add", "dc-d": "add", "sql-d": "add" }), false);
  // Enforcing before the audit run is the wrong order.
  assert.equal(isCorrect(part("silo"), ["enforce", "create", "grant", "events"]), false);
  // Credential Guard does not protect local accounts and UEFI lock is not the first step.
  assert.equal(isCorrect(part("guard"), ["vbs", "dc", "live", "rcg", "all"]), false);
  assert.equal(isCorrect(part("guard"), ["vbs", "dc", "live", "rcg", "lock"]), false);
});

test("Azure VM lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "azure-virtual-machines", "move-a-server-to-azure")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Shutting down inside Windows does not stop billing.
  assert.equal(isCorrect(part("billing"), "a"), false);
  // Report files on the temporary disk and disk replication as a backup are wrong.
  assert.equal(isCorrect(part("disks"), { "os-w": "osdisk", "files-w": "temp", "scratch-w": "temp", "ransom-w": "backup" }), false);
  assert.equal(isCorrect(part("disks"), { "os-w": "osdisk", "files-w": "datadisk", "scratch-w": "temp", "ransom-w": "datadisk" }), false);
  // Moving RDP to another port or deleting the app rule is not least privilege.
  assert.equal(isCorrect(part("nsgfix"), ["rdp", "everything", "pip", "keep", "port"]), false);
  assert.equal(isCorrect(part("nsgfix"), ["rdp", "everything", "pip", "app"]), false);
  // An availability set does not survive a datacentre outage, and a backup is not availability.
  assert.equal(isCorrect(part("options"), { "rack-o": "zones", "dc-o": "aset", "oops-o": "backup", "region-o": "asr" }), false);
  assert.equal(isCorrect(part("design"), "a"), false);
  assert.equal(isCorrect(part("design"), "b"), false);
  assert.equal(isCorrect(part("design"), "d"), false);
  // Public RDP with a changed port is wrong, and closing the old route before testing the new one locks you out.
  assert.equal(isCorrect(part("secure"), "b"), false);
  assert.equal(isCorrect(part("cutover"), ["removerule", "removeip", "bastion", "test", "verify"]), false);
});

test("incident lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "incident-leadership-and-major-outages", "run-the-bridge-call-headquarters-is-down")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // The commander does not debug.
  assert.equal(isCorrect(part("declare"), "c"), false);
  // Roles swapped: the commander is not the technical lead.
  assert.equal(isCorrect(part("roles"), { priya: "tech", sam: "ic", alex: "comms", jo: "scribe" }), false);
  // Evidence is saved before mitigation; the carrier is not chased before service is restored.
  assert.equal(isCorrect(part("triage"), ["backup", "logs", "changes", "carrier", "review"]), false);
  // A guessed cause with a promised fix time is wrong.
  assert.equal(isCorrect(part("update"), "b"), false);
  assert.equal(isCorrect(part("update"), "c"), false);
  // Simultaneous changes and a bare restart are wrong.
  assert.equal(isCorrect(part("restart"), "a"), false);
  assert.equal(isCorrect(part("restart"), "c"), false);
  // A guess is not scope.
  assert.equal(isCorrect(part("scope"), ["a", "b", "c", "d"]), false);
  // Blame on a carrier call is wrong.
  assert.equal(isCorrect(part("carrier"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("review"), { single: "action", backup: "well", test: "action", alert: "factor" }), false);
});


test("Troubleshooting methodology lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "troubleshooting-methodology", "work-a-network-outage-ticket")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // "The network is down" and a theory stated as fact are not problem statements.
  assert.equal(isCorrect(part("statement"), "a"), false);
  assert.equal(isCorrect(part("statement"), "c"), false);
  // Testing by name hides a DNS fault inside a connectivity test.
  assert.equal(isCorrect(part("method"), "d"), false);
  // A bare VLAN list replaces the allowed list, and changing before saving is wrong.
  assert.equal(isCorrect(part("fix"), "a"), false);
  assert.equal(isCorrect(part("steps"), ["define", "change", "readonly", "save", "verify", "document"]), false);
  assert.equal(isCorrect(part("steps"), ["define", "readonly", "change", "save", "verify", "document"]), false);
  // Mixing up cause and fix in the closing note is wrong.
  assert.equal(isCorrect(part("note"), { cause: "fix", fix: "cause", checked: "checked", follow: "follow" }), false);
});


test("Azure Arc lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "azure-arc", "manage-on-premises-servers-from-azure")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Arc does not move servers, and it needs no inbound rule.
  assert.equal(isCorrect(part("what"), "b"), false);
  assert.equal(isCorrect(part("what"), "d"), false);
  // An Azure VM does not use Arc.
  assert.equal(isCorrect(part("which"), { "fs-a": "yes", "app-a": "yes", "web-a": "yes" }), false);
  // Connecting before checking outbound access is the wrong order.
  assert.equal(isCorrect(part("onboard"), ["providers", "connect", "check", "show"]), false);
  // Opening inbound access, or sharing a secret, is wrong.
  assert.equal(isCorrect(part("fail"), "b"), false);
  assert.equal(isCorrect(part("fail"), "d"), false);
  // Collecting everything, or skipping the association, is wrong.
  assert.equal(isCorrect(part("monitor"), ["a", "b", "c", "d", "e"]), false);
  assert.equal(isCorrect(part("monitor"), ["a", "b", "c", "d", "f"]), false);
  // Deny or deploy before reading the audit is wrong.
  assert.equal(isCorrect(part("policy"), "b"), false);
  assert.equal(isCorrect(part("policy"), "c"), false);
  // Assessment installs nothing.
  assert.equal(isCorrect(part("updates"), { "assess-d": "schedule", "maint-d": "schedule", "dyn-d": "tags" }), false);
});

test("Blue screen lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "system-corruption-and-crashes", "stop-the-blue-screens")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // SFC needs an elevated window, and /verifyonly does not repair.
  assert.equal(isCorrect(part("sfcrun"), "b"), false);
  assert.equal(isCorrect(part("sfcrun"), "c"), false);
  // DISM comes before the second SFC run.
  assert.equal(isCorrect(part("repair"), ["sfc2", "scan", "restore", "restart"]), false);
  // A complete dump on a small disk and a disabled page file are wrong.
  assert.equal(isCorrect(part("dumpset"), ["a", "b", "c", "e"]), false);
  assert.equal(isCorrect(part("dumpset"), ["a", "c", "d", "f"]), false);
  // Blaming RAM or reinstalling before reading the dumps is wrong.
  assert.equal(isCorrect(part("pattern"), "b"), false);
  assert.equal(isCorrect(part("pattern"), "c"), false);
  // Closing early and emailing dumps are wrong.
  assert.equal(isCorrect(part("close"), ["a", "b", "c", "e"]), false);
  assert.equal(isCorrect(part("close"), ["a", "b", "c", "d", "f"]), false);
});

test("Network documentation lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("network-engineering", "network-documentation", "document-an-inherited-network")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Physical and logical questions are not interchangeable.
  assert.equal(isCorrect(part("diagrams"), { port: "logical", gateway: "physical", move: "physical" }), false);
  // Private ranges are not a plan problem, and the real problems cannot be skipped.
  assert.equal(isCorrect(part("plan-problems"), ["overlap", "dup", "size", "owner", "private"]), false);
  assert.equal(isCorrect(part("plan-problems"), ["dup"]), false);
  // An unanswered ping alone, or assigning from memory, is wrong.
  assert.equal(isCorrect(part("assign"), "a"), false);
  assert.equal(isCorrect(part("assign"), "c"), false);
  // The matching domain name is not drift.
  assert.equal(isCorrect(part("drift"), ["name", "telnet", "http", "ntp", "domain"]), false);
  // A runbook is one job, not one long manual, and "later" is not a documentation habit.
  assert.equal(isCorrect(part("runbook"), ["trigger", "steps", "verify", "vault", "escalate", "manual"]), false);
  assert.equal(isCorrect(part("current"), ["checklist", "owner", "audit", "offline", "later"]), false);
});


test("Asset inventory lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "asset-management", "build-an-asset-inventory")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // One source, a one-off collection and hostname-only identity are rejected.
  assert.equal(isCorrect(part("hardware"), ["a", "b", "c", "d", "e"]), false);
  // Deleting stale devices before asking is rejected.
  assert.equal(isCorrect(part("differences"), { "lt377-a": "delete", "old2-a": "find", "vm9-a": "record" }), false);
  // Win32_Product is not the answer.
  assert.equal(isCorrect(part("software"), "b"), false);
  // Spare licences and shortfalls are not the same finding.
  assert.equal(isCorrect(part("licenses"), { "visio-f": "shelf", "acro-f": "short", "win-f": "check", "m365-f": "reclaim" }), false);
  assert.equal(isCorrect(part("cmdb"), ["a", "b", "c", "d", "f"]), false);
  // Disposing before wiping is rejected.
  assert.equal(isCorrect(part("retire"), ["confirm", "remove", "dispose", "wipe", "status"]), false);
});



test("File server migration lab: the mistakes the lessons warn about are rejected", () => {
  const project = findScenarioProject("windows-administration", "enterprise-migrations", "migrate-a-file-server")!;
  assert.ok(project);
  const part = (id: string) => project.parts.find((item) => item.id === id)!;
  // Copying first and agreeing the scope later is rejected.
  assert.equal(isCorrect(part("plan"), ["a", "b", "c", "d", "e"]), false);
  // A snapshot is not a backup, and an unchecked in-place upgrade is not the safe route.
  assert.equal(isCorrect(part("strategy"), "b"), false);
  assert.equal(isCorrect(part("strategy"), "c"), false);
  // Raising the functional level during the cutover is rejected.
  assert.equal(isCorrect(part("domain"), { "dcdiag-p": "health", "level-p": "now", "trust-p": "way" }), false);
  assert.equal(isCorrect(part("app"), ["a", "b", "c", "d", "e"]), false);
  // Switching users before the final sync is the wrong order.
  assert.equal(isCorrect(part("cutover"), ["preseed", "switch", "readonly", "final", "verify", "gonogo"]), false);
  // Calling the copy command fine, or robocopy unable to keep permissions, is rejected.
  assert.equal(isCorrect(part("copy"), ["a", "b", "c", "d", "f"]), false);
  assert.equal(isCorrect(part("consolidate"), { "ident-a": "map", "mail-a": "coexist", "old-a": "close" }), false);
});


