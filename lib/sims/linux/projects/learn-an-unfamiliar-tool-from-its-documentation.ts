import { readFile } from "../fs";
import { runApropos } from "../manual";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const SHEET = "cheatsheet.txt";

/** Option names (short letters, or long names with no short form) the shortened man pages list, by canonical name. */
const OPTIONS: Record<"tar" | "rsync", Record<string, string[]>> = {
  tar: { c: ["c", "create"], x: ["x", "extract", "get"], t: ["t", "list"], r: ["r", "append"], v: ["v", "verbose"], f: ["f", "file"], z: ["z", "gzip"], j: ["j", "bzip2"], C: ["C", "directory"] },
  rsync: { a: ["a", "archive"], v: ["v", "verbose"], r: ["r", "recursive"], z: ["z", "compress"], n: ["n", "dry-run"], h: ["h", "human-readable"], u: ["u", "update"], P: ["P"], delete: ["delete"], exclude: ["exclude"], progress: ["progress"] },
};

function sheetText(state: MachineState) {
  return readFile(state, `/home/${state.user}/${SHEET}`) ?? "";
}

/** Operands of every successful run of `name`, as typed after alias expansion. */
const runs = (state: MachineState, name: string) =>
  state.log.filter((entry) => entry.line.split(" ")[0] === name && entry.code === 0).map((entry) => entry.line.split(" ").slice(1).map((word) => word.replace(/^["']|["']$/g, "")));

const opened = (state: MachineState, page: string) => runs(state, "man").some((args) => args.filter((arg) => !arg.startsWith("-")).includes(page) && !args.some((arg) => ["-k", "-f", "--apropos", "--whatis"].includes(arg)));

/** Canonical option names mentioned on a line, as `-c`, `-xzvf` (a bundle of short letters) or `--create`. */
function optionsOn(line: string, command: "tar" | "rsync") {
  const known = OPTIONS[command];
  const found = new Set<string>();
  for (const token of line.match(/(?<![\w-])--?[A-Za-z][\w-]*/g) ?? []) {
    if (token.startsWith("--")) {
      const name = token.slice(2);
      for (const [canonical, names] of Object.entries(known)) if (names.includes(name)) found.add(canonical);
    } else {
      for (const letter of token.slice(1)) if (known[letter]) found.add(letter);
    }
  }
  return found;
}

/** Options each command's section of the sheet explains: a line that names them and says something about them. */
function explained(text: string) {
  const result: Record<"tar" | "rsync", Set<string>> = { tar: new Set(), rsync: new Set() };
  let current: "tar" | "rsync" | null = null;
  for (const line of text.split("\n")) {
    const mentionsTar = /\btar\b/i.test(line);
    const mentionsRsync = /\brsync\b/i.test(line);
    if (mentionsRsync && !mentionsTar) current = "rsync";
    else if (mentionsTar && !mentionsRsync) current = "tar";
    if (!current) continue;
    const words = line.replace(/(?<![\w-])--?[A-Za-z][\w-]*/g, " ").split(/[^A-Za-z]+/).filter((word) => word.length > 2 && !/^(tar|rsync)$/i.test(word));
    const options = optionsOn(line, current);
    // A bare list of flags is not an explanation; neither is one blurb for a pile of them.
    if (words.length >= 3 && options.size >= 1 && options.size <= 3) for (const option of options) result[current].add(option);
  }
  return result;
}

const cites = (text: string, command: string) => new RegExp(`\\b${command}\\s*\\(1\\)|man\\s+1\\s+${command}\\b`, "i").test(text);

export const learnAnUnfamiliarToolFromItsDocumentation: LinuxProject = {
  path: "linux-administration",
  module: "getting-help-on-the-command-line",
  slug: "learn-an-unfamiliar-tool-from-its-documentation",
  ticket: {
    id: "REQ-3006",
    title: "Learn an Unfamiliar Tool From Its Documentation",
    priority: "Normal",
    from: "Sam Okafor, Senior Sysadmin",
    request: "Without searching the web, find out what the tar and rsync options we use mean and write a short cheat sheet.",
    requirements: [
      "Use only man pages and built-in help",
      "Explain at least five options per command",
      "Note the man page section where each was found, as in tar(1)",
      "Save the cheat sheet in the home directory as cheatsheet.txt",
    ],
  },
  tasks: [
    {
      id: "man",
      title: "Open the man pages for tar and rsync",
      lesson: 1,
      check: (state) => opened(state, "tar") && opened(state, "rsync"),
    },
    {
      id: "apropos",
      title: "Find a command with apropos",
      lesson: 2,
      check: (state) =>
        [...runs(state, "apropos"), ...runs(state, "man").filter((args) => ["-k", "--apropos"].includes(args[0])).map((args) => args.slice(1))].some((args) => {
          const result = runApropos(args);
          return result.code === 0 && /^(tar|rsync) \(1\)/m.test(result.out);
        }),
    },
    {
      id: "tar",
      title: "Explain tar options from its man page",
      lesson: 3,
      check: (state) => opened(state, "tar") && explained(sheetText(state)).tar.size >= 5,
    },
    {
      id: "sheet",
      title: "Write the cheat sheet",
      lesson: 4,
      check: (state) => {
        const text = sheetText(state);
        const options = explained(text);
        return opened(state, "tar") && opened(state, "rsync") && options.tar.size >= 5 && options.rsync.size >= 5 && cites(text, "tar") && cites(text, "rsync");
      },
    },
  ],
};
