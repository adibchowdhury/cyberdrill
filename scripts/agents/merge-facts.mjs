// The merge bot (.github/workflows/merge-bot.yml): merges lesson fact checks and nothing else.
//
// It is a plain script, not an AI agent. The owner approved these rules on 23 December 2026 ("Merge bot" in
// docs/agents/conventions.md). A pull request that breaks any of them is left alone and the reason is printed.
//
//   node scripts/agents/merge-facts.mjs --dry-run     say what would merge, change nothing
//   node scripts/agents/merge-facts.mjs --self-test   check the rules against made-up pull requests
//   node scripts/agents/merge-facts.mjs               merge
import { execFileSync } from "node:child_process";

const REPO = process.env.GH_REPO || "adibchowdhury/cyberdrill";
const OWNER = "adibchowdhury"; // the account the agents open pull requests with
const CI = "Lint, test and build";
const MAX_PER_RUN = 40; // the next run, ten minutes later, takes the rest
const PATHS = {
  W: "windows-administration",
  C: "cybersecurity",
  N: "network-engineering",
  A: "cloud-administration",
  L: "linux-administration",
};
const FAILED = ["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED", "STARTUP_FAILURE"];

/** Why this pull request must not be merged, or null when it may be. */
export function reasonToHold(pr) {
  if (pr.isDraft) return "it is a draft";
  if (pr.baseRefName !== "main") return "it does not target main";
  // The repository is public: anyone can open a pull request from a fork and name its branch like an agent's.
  if (pr.isCrossRepository || pr.author !== OWNER) return "it was not opened by the owner's account in this repository";
  const branch = pr.headRefName.match(/^agent\/([a-z-]+)\/teach-([WCNAL])-T([1-9]\d*)-facts$/);
  if (!branch) return "its branch is not a fact check";
  const [, agent, letter, number] = branch;
  const id = `${letter}-T${number}`;
  if (!pr.title.startsWith(`[${agent}] ${id} facts`)) return "its title does not match its branch";

  const lesson = new RegExp(`^content/lessons/${PATHS[letter]}/${number.padStart(2, "0")}-[a-z0-9-]+\\.md$`);
  const note = `docs/agents/fact-checks/${id}.md`;
  const notes = pr.files.filter((f) => f.filename === note);
  const lessons = pr.files.filter((f) => lesson.test(f.filename));
  if (pr.files.length !== notes.length + lessons.length) return "it changes other files";
  if (notes.length !== 1) return "its fact-check note is missing";
  if (lessons.length > 1 || lessons.some((f) => f.status !== "modified")) return "it does more than edit one lesson file";
  if (!["added", "modified"].includes(notes[0].status)) return "it removes or renames the note";
  if (!/pages? (I )?opened|sources/i.test(notes[0].patch || "")) return "its note does not name the pages opened";

  const boxes = [...pr.body.matchAll(/^\s*[-*] \[( |x|X)\] (.*)$/gm)].map((m) => ({ ticked: m[1] !== " ", text: m[2] }));
  const open = boxes.filter((b) => !b.ticked);
  if (boxes.length < 6) return "its checklist is not complete";
  if (open.length > 1 || open.some((b) => !/official documentation/i.test(b.text))) return "a checklist box other than the documentation one is open";

  const ci = pr.checks.filter((c) => c.name === CI);
  if (!ci.length || ci.some((c) => c.result !== "SUCCESS")) return "its checks have not passed";
  if (pr.checks.some((c) => FAILED.includes(c.result))) return "one of its checks failed";
  if (pr.mergeable !== "MERGEABLE") return `GitHub reports it as ${pr.mergeable.toLowerCase()}`;
  return null;
}

const gh = (...args) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const json = (...args) => JSON.parse(gh(...args));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const FIELDS = "number,title,body,isDraft,baseRefName,headRefName,headRefOid,isCrossRepository,author,mergeable,statusCheckRollup";
async function load(number) {
  let pr;
  for (let i = 0; i < 5; i++) {
    pr = json("pr", "view", String(number), "-R", REPO, "--json", FIELDS);
    if (pr.mergeable !== "UNKNOWN") break; // GitHub works this out again after every merge
    await wait(3000);
  }
  return {
    ...pr,
    author: pr.author.login,
    body: (pr.body || "").replace(/\r/g, ""),
    checks: pr.statusCheckRollup.map((c) => ({ name: c.name || c.context, result: c.conclusion || c.state || c.status })),
    files: json("api", `repos/${REPO}/pulls/${number}/files?per_page=100`).map(({ filename, status, patch }) => ({ filename, status, patch })),
  };
}

/** The owner's switch in Agent HQ turns the bot off too. A missing file means on. */
function switchedOff() {
  try {
    return /^state:\s*off/im.test(gh("api", `repos/${REPO}/contents/agent-reports/schedules.md?ref=agent-reports`, "-H", "Accept: application/vnd.github.raw"));
  } catch (error) {
    if (/HTTP 404/.test(String(error.stderr))) return false;
    throw error;
  }
}

function mainIsRed() {
  const runs = json("run", "list", "-R", REPO, "--workflow", "ci.yml", "--branch", "main", "--limit", "20", "--json", "status,conclusion");
  const last = runs.find((r) => r.status === "completed" && r.conclusion !== "cancelled");
  return !last || last.conclusion !== "success";
}

async function main(dryRun) {
  if (switchedOff()) return console.log("Agents are off (Agent HQ switch), so nothing merges.");
  if (mainIsRed()) return console.log("The last finished CI run on main did not pass, so nothing merges until it is fixed.");
  const open = json("pr", "list", "-R", REPO, "--base", "main", "--state", "open", "--limit", "500", "--json", "number,headRefName")
    .filter((p) => /\/teach-[A-Z]-T\d+-facts$/.test(p.headRefName))
    .sort((a, b) => a.number - b.number);
  console.log(`Open fact checks: ${open.length}`);
  let merged = 0;
  for (const { number } of open) {
    if (merged >= MAX_PER_RUN) {
      console.log(`Stopped at ${MAX_PER_RUN}; the next run takes the rest.`);
      break;
    }
    try {
      const pr = await load(number);
      const reason = reasonToHold(pr);
      if (reason) {
        console.log(`#${number}: held, ${reason}`);
        continue;
      }
      if (!dryRun) gh("pr", "merge", String(number), "-R", REPO, "--squash", "--delete-branch", "--match-head-commit", pr.headRefOid);
      merged++;
      console.log(`#${number}: ${dryRun ? "would merge" : "merged"} (${pr.title})`);
    } catch (error) {
      console.log(`#${number}: skipped, GitHub refused: ${String(error.stderr || error.message).trim().split("\n")[0]}`);
    }
  }
  console.log(`${dryRun ? "Would merge" : "Merged"} ${merged}.`);
  // Merges made with a workflow's token do not start CI on main by themselves.
  if (merged && !dryRun) gh("workflow", "run", "ci.yml", "-R", REPO, "--ref", "main");
}

function selfTest() {
  const good = () => ({
    isDraft: false, baseRefName: "main", isCrossRepository: false, author: OWNER, mergeable: "MERGEABLE",
    headRefName: "agent/lesson-writer/teach-W-T4-facts", title: "[lesson-writer] W-T4 facts: check Windows Administration module 4",
    body: ["read", "beginner", "terms"].map((t) => `- [x] ${t}`).join("\n") + "\n- [ ] Every command is explained and checked against official documentation\n- [x] linked\n- [x] tests",
    checks: [{ name: CI, result: "SUCCESS" }],
    files: [
      { filename: "content/lessons/windows-administration/04-windows-configuration.md", status: "modified", patch: "" },
      { filename: "docs/agents/fact-checks/W-T4.md", status: "added", patch: "+## Pages opened" },
    ],
  });
  const cases = [
    ["a good one", () => {}, true],
    ["a note alone", (p) => p.files.shift(), true],
    ["draft", (p) => (p.isDraft = true)],
    ["another base", (p) => (p.baseRefName = "agent-reports")],
    ["a fork", (p) => (p.isCrossRepository = true)],
    ["a stranger", (p) => (p.author = "someone")],
    ["a rewrite branch", (p) => (p.headRefName = "agent/lesson-writer/teach-W-T4")],
    ["an old sprint branch", (p) => (p.headRefName = "agent/lesson-writer/sprint-W-H4")],
    ["another title", (p) => (p.title = "[lesson-writer] W-T5 facts: check")],
    ["a code file", (p) => p.files.push({ filename: "lib/access-rules.ts", status: "modified" })],
    ["an agent rule", (p) => p.files.push({ filename: "docs/agents/conventions.md", status: "modified" })],
    ["another module", (p) => (p.files[0].filename = "content/lessons/windows-administration/05-x.md")],
    ["another path", (p) => (p.files[0].filename = "content/lessons/cybersecurity/04-x.md")],
    ["a deleted lesson", (p) => (p.files[0].status = "removed")],
    ["a renamed lesson", (p) => (p.files[0].status = "renamed")],
    ["no note", (p) => p.files.pop()],
    ["a note without pages", (p) => (p.files[1].patch = "+all good")],
    ["no checklist", (p) => (p.body = "")],
    ["another open box", (p) => (p.body = p.body.replace("[x] beginner", "[ ] beginner"))],
    ["CI running", (p) => (p.checks[0].result = "IN_PROGRESS")],
    ["CI failed", (p) => (p.checks[0].result = "FAILURE")],
    ["no CI", (p) => (p.checks = [])],
    ["another check failed", (p) => p.checks.push({ name: "Vercel", result: "FAILURE" })],
    ["a conflict", (p) => (p.mergeable = "CONFLICTING")],
  ];
  const wrong = cases.filter(([, change, ok = false]) => {
    const pr = good();
    change(pr);
    return (reasonToHold(pr) === null) !== ok;
  });
  if (wrong.length) throw new Error(`Rules let the wrong thing through or held a good one: ${wrong.map(([name]) => name).join(", ")}`);
  console.log(`${cases.length} rule checks pass.`);
}

if (process.argv.includes("--self-test")) selfTest();
else {
  selfTest();
  await main(process.argv.includes("--dry-run"));
}
