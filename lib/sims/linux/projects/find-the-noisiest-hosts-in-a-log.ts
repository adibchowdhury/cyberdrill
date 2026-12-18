import { CLOCK, readFile } from "../fs";
import { runCommand } from "../engine";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const LOG = "/var/log/nginx/access.log";
const RESULT = "top-ten.txt";
const COMMAND = "top-ten-command.txt";
/** Yesterday, as the web server writes it: the simulated clock reads 16 December 2026. */
const YESTERDAY = "15/Dec/2026";

/** Client addresses that made the most requests yesterday, busiest first. All are documentation addresses (RFC 5737). */
const BUSIEST: [string, number][] = [
  ["203.0.113.45", 61],
  ["198.51.100.23", 54],
  ["203.0.113.212", 47],
  ["192.0.2.88", 41],
  ["198.51.100.141", 36],
  ["203.0.113.9", 31],
  ["192.0.2.17", 27],
  ["198.51.100.200", 23],
  ["203.0.113.130", 19],
  ["192.0.2.201", 16],
  ["198.51.100.64", 13],
  ["203.0.113.77", 11],
];
/** Busy on other days, quiet yesterday: they would change the answer if the log were not narrowed to one day. */
const OTHER_DAYS: [string, string, number][] = [
  ["14/Dec/2026", "198.51.100.77", 120],
  ["14/Dec/2026", "192.0.2.250", 70],
  ["16/Dec/2026", "198.51.100.77", 30],
  ["16/Dec/2026", "192.0.2.250", 28],
  ["15/Dec/2026", "198.51.100.77", 5],
];

const PAGES = ["/", "/index.html", "/pricing", "/about", "/contact", "/blog/linux-basics", "/login", "/static/app.css", "/static/app.js", "/images/logo.png", "/api/status", "/docs/getting-started"];
const AGENTS = ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0", "curl/8.5.0", "Mozilla/5.0 (compatible; ExampleBot/2.1; +http://www.example.com/bot.html)"];

/** The log is the same on every machine: a small generator with a fixed seed. */
function accessLog() {
  let seed = 20261216;
  const next = (limit: number) => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return Math.floor((seed / 4294967296) * limit);
  };
  const hits: { day: string; ip: string }[] = [];
  for (const [ip, count] of BUSIEST) for (let n = 0; n < count; n += 1) hits.push({ day: YESTERDAY, ip });
  for (const [day, ip, count] of OTHER_DAYS) for (let n = 0; n < count; n += 1) hits.push({ day, ip });
  // A long tail of visitors with a handful of requests each, on every day.
  for (const day of ["14/Dec/2026", YESTERDAY, "16/Dec/2026"]) {
    for (let visitor = 1; visitor <= 40; visitor += 1) {
      const ip = `${["192.0.2", "198.51.100", "203.0.113"][visitor % 3]}.${100 + visitor + (day === YESTERDAY ? 0 : 60)}`;
      const count = day === YESTERDAY ? 1 + (visitor % 3) : 1 + (visitor % 2);
      for (let n = 0; n < count; n += 1) hits.push({ day, ip });
    }
  }
  const dayOrder = ["14/Dec/2026", YESTERDAY, "16/Dec/2026"];
  const stamped = hits.map((hit) => {
    const limit = hit.day === "16/Dec/2026" ? 8 * 3600 + 29 * 60 : 86400;
    return { ...hit, second: next(limit) };
  });
  stamped.sort((a, b) => dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day) || a.second - b.second);
  const two = (n: number) => String(n).padStart(2, "0");
  return stamped
    .map((hit) => {
      const page = PAGES[next(PAGES.length)];
      const status = [200, 200, 200, 200, 304, 301, 404][next(7)];
      const bytes = status === 200 ? 300 + next(9000) : status === 304 ? 0 : 150 + next(300);
      const agent = AGENTS[next(AGENTS.length)];
      const time = `${two(Math.floor(hit.second / 3600))}:${two(Math.floor((hit.second % 3600) / 60))}:${two(hit.second % 60)}`;
      return `${hit.ip} - - [${hit.day}:${time} +0000] "GET ${page} HTTP/1.1" ${status} ${bytes} "-" "${agent}"`;
    })
    .join("\n")
    .concat("\n");
}

const LOG_TEXT = accessLog();
const TOP_TEN = BUSIEST.slice(0, 10)
  .map(([ip, count]) => `${String(count).padStart(7)} ${ip}`)
  .join("\n")
  .concat("\n");

const home = (state: MachineState) => `/home/${state.user}`;
const fileText = (state: MachineState, name: string) => readFile(state, `${home(state)}/${name}`) ?? "";
const successes = (state: MachineState, name: string) => state.log.filter((entry) => entry.line.split(" ")[0] === name && entry.code === 0);
const pipelines = (state: MachineState) => state.history.filter((line) => /\|/.test(line));

function seed(state: MachineState) {
  const now = CLOCK.toISOString();
  state.nodes["/var/log/nginx"] = { type: "dir", owner: "root", group: "adm", mode: 0o755, mtime: now };
  state.nodes[LOG] = { type: "file", owner: "www-data", group: "adm", mode: 0o640, mtime: now, content: LOG_TEXT };
  state.nodes["/var/log/nginx/error.log"] = { type: "file", owner: "www-data", group: "adm", mode: 0o640, mtime: now, content: "" };
}

/** What the learner's saved command prints when it is run again from the home directory, with the saved result removed first. */
function replay(state: MachineState) {
  const saved = fileText(state, COMMAND).trim();
  if (!saved || saved.includes("\n")) return null;
  const clone = JSON.parse(JSON.stringify(state)) as MachineState;
  clone.cwd = home(state);
  delete clone.nodes[`${home(state)}/${RESULT}`];
  delete clone.nodes[`${home(state)}/${COMMAND}`];
  const run = runCommand(clone, saved);
  return { saved, output: run.output, written: readFile(run.state, `${home(state)}/${RESULT}`) ?? "" };
}

export const findTheNoisiestHostsInALog: LinuxProject = {
  path: "linux-administration",
  module: "pipes-redirection-and-text-tools",
  slug: "find-the-noisiest-hosts-in-a-log",
  seed,
  ticket: {
    id: "REQ-3008",
    title: "Find the Noisiest Hosts in a Log",
    priority: "Normal",
    from: "Jo Alvarez, Support Lead",
    request: `Using the nginx access log (${LOG}), list the ten IP addresses that made the most requests yesterday.`,
    requirements: [
      "Use a pipeline, not a spreadsheet",
      `Save the ranked list in your home directory as ${RESULT}`,
      `Save the command you used in ${COMMAND}, so Jo can run it again`,
    ],
  },
  tasks: [
    {
      id: "look",
      title: "Look at a few raw lines of the log first",
      lesson: 5,
      check: (state) => successes(state, "head").concat(successes(state, "tail")).length > 0 && state.history.some((line) => /\b(head|tail)\b/.test(line) && line.includes("access.log")),
    },
    {
      id: "cut",
      title: "Pull out the client address column with cut",
      lesson: 4,
      check: (state) => successes(state, "cut").length > 0 && state.history.some((line) => /\bcut\b/.test(line) && /-f\s*1\b/.test(line) && line.includes("access.log")),
    },
    {
      id: "yesterday",
      title: "Narrow the log to yesterday with grep",
      lesson: 5,
      check: (state) => successes(state, "grep").some((entry) => entry.line.includes(YESTERDAY)) && state.history.some((line) => line.includes(YESTERDAY) && line.includes("access.log")),
    },
    {
      id: "rank",
      title: "Count and rank the addresses with sort and uniq -c",
      lesson: 4,
      check: (state) => {
        const counted = state.log.findIndex((entry) => entry.code === 0 && entry.line.split(" ")[0] === "uniq" && /(^| )-[a-z]*c/.test(entry.line));
        const ranked = state.log.findIndex((entry, index) => index > counted && entry.code === 0 && entry.line.split(" ")[0] === "sort" && /(^| )-[a-z]*r/.test(entry.line) && /(^| )-[a-z]*n/.test(entry.line));
        return counted !== -1 && ranked !== -1 && state.log.slice(0, counted).some((entry) => entry.code === 0 && entry.line.split(" ")[0] === "sort");
      },
    },
    {
      id: "save",
      title: `Save the top ten to ${RESULT} with a redirection`,
      lesson: 2,
      check: (state) => fileText(state, RESULT) === TOP_TEN && pipelines(state).some((line) => line.includes(RESULT) && /uniq/.test(line)),
    },
    {
      id: "command",
      title: `Keep the command in ${COMMAND}`,
      lesson: 5,
      check: (state) => {
        const again = replay(state);
        return again !== null && /\|/.test(again.saved) && again.saved.includes("access.log") && (again.output === TOP_TEN || again.written === TOP_TEN);
      },
    },
  ],
};

/** Exported for tests: the right answer and the log the project starts with. */
export const NOISIEST_HOSTS = { LOG, RESULT, COMMAND, YESTERDAY, TOP_TEN, LOG_TEXT };
